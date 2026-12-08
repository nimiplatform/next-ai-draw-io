import type { NimiShellBootstrap } from "@nimiplatform/app-shell"
import { buildDrawioShellBootstrap } from "@/lib/nimi/session-connector.types"

function serializeSafeJsonForScript(value: unknown): string {
    return JSON.stringify(value)
        .replace(/</gu, "\\u003c")
        .replace(/>/gu, "\\u003e")
        .replace(/&/gu, "\\u0026")
        .replace(/\u2028/gu, "\\u2028")
        .replace(/\u2029/gu, "\\u2029")
}

export function NimiDevShellHead({ language }: { language: "zh" | "en" }) {
    if (
        process.env.NEXT_PUBLIC_NIMI_DRAWIO_CARRIER !== "web" ||
        process.env.NEXT_PUBLIC_NIMI_DRAWIO_STATIC_EXPORT === "1"
    ) {
        return null
    }

    const rawConfig = process.env.NEXT_PUBLIC_NIMI_WEB_CONFIG
    if (!rawConfig) return null

    let parsed: Partial<NimiShellBootstrap>
    try {
        parsed = JSON.parse(rawConfig) as Partial<NimiShellBootstrap>
    } catch {
        return null
    }

    const bootstrap = buildDrawioShellBootstrap(language, {
        ...parsed,
        accessMode: "auth-required",
        surfaceTone: "auto",
    })

    return (
        <>
            <script
                id="nimi-shell-bootstrap"
                type="application/json"
                dangerouslySetInnerHTML={{
                    __html: serializeSafeJsonForScript(bootstrap),
                }}
            />
            <script type="module" src="/__nimi/shell/dev/shell.js" />
        </>
    )
}
