import { readFileSync } from "node:fs"
import path from "node:path"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { parse } from "yaml"
import { buildDrawioShellBootstrap } from "@/lib/nimi/session-connector.types"

const waitForNimiShellMock = vi.hoisted(() => vi.fn())

vi.mock("@nimiplatform/app-shell", () => ({
    waitForNimiShell: waitForNimiShellMock,
}))

import { connectNimiSession } from "@/lib/nimi/session-connector.web"

describe("Nimi session connector and carrier isolation", () => {
    beforeEach(() => {
        waitForNimiShellMock.mockReset()
    })

    it("projects the manifest into the desktop shell in each language", async () => {
        vi.stubEnv("NIMI_DRAWIO_CARRIER", "desktop")
        const { default: config } = await import("../../next.config")
        vi.stubEnv(
            "NEXT_PUBLIC_NIMI_SHELL_BOOTSTRAPS",
            config.env?.NEXT_PUBLIC_NIMI_SHELL_BOOTSTRAPS,
        )
        const manifest = parse(readFileSync("nimi.app.yaml", "utf8"))
        const localized = buildDrawioShellBootstrap("zh", "https://nimi.ai")
        expect(localized.description).toBe(manifest.locales.zh.summary)
        expect(localized.officialWebBaseUrl).toBe("https://nimi.ai")
        const bootstrap = buildDrawioShellBootstrap("en")
        expect(bootstrap.appId).toBe(manifest.app_id)
        expect(bootstrap.description).toBe(manifest.locales.en.summary)
        expect(bootstrap.carrier).toBe("native")
        expect(bootstrap.accessMode).toBe("auth-required")
        expect(bootstrap.surfaceTone).toBe("auto")
        expect(bootstrap.aiSlots).toEqual([
            {
                slotId: "main",
                capabilityContract: "text.generate",
                label: "Diagram Model",
                required: true,
            },
        ])
    })

    it("resolves host-injected session on Web without importing runtime or mobile", async () => {
        const mockSession = {
            account: { kind: "app-session" },
        }
        waitForNimiShellMock.mockResolvedValue({ session: mockSession })

        const connection = await connectNimiSession({
            container: null,
            language: "en",
            signal: new AbortController().signal,
        })

        expect(connection.session).toBe(mockSession)
        expect(connection.android).toBe(false)

        const webConnectorSource = readFileSync(
            path.resolve(process.cwd(), "lib/nimi/session-connector.web.ts"),
            "utf8",
        )
        expect(webConnectorSource).not.toContain(
            "@nimiplatform/app-shell/runtime",
        )
        expect(webConnectorSource).not.toContain(
            "@nimiplatform/app-shell/mobile",
        )
    })

    it("fails closed on Web if host shell did not initialize a session", async () => {
        waitForNimiShellMock.mockResolvedValue({ session: null })

        await expect(
            connectNimiSession({
                container: null,
                language: "en",
                signal: new AbortController().signal,
            }),
        ).rejects.toThrow("Nimi host shell did not initialize a Web session")
    })

    it("declares valid build targets in nimi.app.yaml matching package.json scripts", () => {
        const manifest = parse(
            readFileSync(path.resolve(process.cwd(), "nimi.app.yaml"), "utf8"),
        )
        const pkg = JSON.parse(
            readFileSync(path.resolve(process.cwd(), "package.json"), "utf8"),
        )

        expect(manifest.access_mode).toBe("auth-required")
        expect(manifest.build.output_dir).toBe("dist/nimi-web/static")
        expect(manifest.build.test_command).toBe("pnpm run test:app")
        expect(pkg.scripts["test:app"]).toBeTruthy()

        for (const targetId of ["windows-x86_64", "macos-aarch64", "web"]) {
            const target = manifest.build.targets[targetId]
            expect(target).toBeTruthy()
            expect(target.runtime_entry.startsWith("payload/")).toBe(true)
            const scriptMatch = /^pnpm run ([^\s]+)$/.exec(target.build_command)
            expect(scriptMatch).toBeTruthy()
            expect(scriptMatch?.[1] && pkg.scripts[scriptMatch[1]]).toBeTruthy()
        }
    })
})
