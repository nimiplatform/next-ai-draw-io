import { cleanup, render, screen } from "@testing-library/react"
import { useState } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { RemoteDrawingWorkspace } from "../../components/nimi-remote-workspace"
import { getAssetUrl } from "../../lib/base-path"

const mockSession = {
    getSnapshot: () => ({}),
    subscribe: () => () => {},
} as any

vi.mock("@/contexts/diagram-context", () => ({
    DiagramProvider: ({ children }: any) => children,
}))

afterEach(() => {
    cleanup()
    vi.unstubAllEnvs()
})

function StatefulChild() {
    const [token] = useState(() => Math.random().toString(36).slice(2))
    return <div data-testid="workspace-child">{token}</div>
}

describe("Web RemoteDrawingWorkspace direct rendering & bootstrap scripts", () => {
    it("renders children directly without a nested iframe on Web and preserves state across transient reconnects", () => {
        const identity = {
            status: "signed-in" as const,
            user: { displayName: "Alice", accountId: "acc-1" },
            viewKey: "id-1",
            signal: new AbortController().signal,
        }
        const scope1 = {
            viewKey: "conn-1",
            signal: new AbortController().signal,
            client: {},
        }
        const snapshot1 = {
            identity,
            runtime: { status: "connected" as const, scope: scope1 },
            busy: "none" as const,
            issue: null,
            pendingRevocation: false,
            revoked: false,
            view: { viewKey: "web-1-1", scope: scope1 },
        } as any

        const view = render(
            <RemoteDrawingWorkspace
                session={mockSession}
                snapshot={snapshot1}
                android={false}
                language="en"
            >
                <StatefulChild />
            </RemoteDrawingWorkspace>,
        )

        expect(view.container.querySelector("iframe")).toBeNull()
        expect(
            view.container.querySelector("nimi-status-pill, nimi-model-pill"),
        ).toBeNull()
        const initialToken = screen.getByTestId("workspace-child").textContent
        expect(initialToken).toBeTruthy()

        // Transient reconnect: runtime drops then reconnects with conn-2 while view.viewKey stays web-1-1
        const snapshotRecovering = {
            ...snapshot1,
            runtime: { status: "recovering" as const },
            view: { viewKey: "web-1-1", scope: null },
        } as any
        view.rerender(
            <RemoteDrawingWorkspace
                session={mockSession}
                snapshot={snapshotRecovering}
                android={false}
                language="en"
            >
                <StatefulChild />
            </RemoteDrawingWorkspace>,
        )
        expect(screen.getByTestId("workspace-child").textContent).toBe(
            initialToken,
        )

        const scope2 = {
            viewKey: "conn-2",
            signal: new AbortController().signal,
            client: {},
        }
        const snapshotReconnected = {
            ...snapshot1,
            runtime: { status: "connected" as const, scope: scope2 },
            view: { viewKey: "web-1-1", scope: scope2 },
        } as any
        view.rerender(
            <RemoteDrawingWorkspace
                session={mockSession}
                snapshot={snapshotReconnected}
                android={false}
                language="en"
            >
                <StatefulChild />
            </RemoteDrawingWorkspace>,
        )
        expect(screen.getByTestId("workspace-child").textContent).toBe(
            initialToken,
        )

        // Revocation / sign-out unmounts private children
        view.rerender(
            <RemoteDrawingWorkspace
                session={mockSession}
                snapshot={{ ...snapshotReconnected, revoked: true, view: null }}
                android={false}
                language="en"
            >
                <StatefulChild />
            </RemoteDrawingWorkspace>,
        )
        expect(screen.queryByTestId("workspace-child")).toBeNull()
    })

    it("keeps a late-mounted revoked session out of both workspaces after the issue clears", () => {
        render(
            <RemoteDrawingWorkspace
                session={mockSession}
                snapshot={{
                    identity: { status: "signed-out" },
                    runtime: { status: "disconnected" },
                    busy: "none",
                    issue: null,
                    pendingRevocation: false,
                    revoked: true,
                    view: null,
                    webView: null,
                }}
                android={false}
                language="en"
            >
                <StatefulChild />
            </RemoteDrawingWorkspace>,
        )
        expect(screen.queryByTestId("workspace-child")).toBeNull()
    })

    it("resolves bootstrap script URLs under release prefix for static hosted web", () => {
        vi.stubEnv("NEXT_PUBLIC_NIMI_WEB_ASSET_PREFIX", "/_releases/0.4.24")
        expect(getAssetUrl("/scripts/theme-init.js")).toBe(
            "/_releases/0.4.24/scripts/theme-init.js",
        )
        expect(getAssetUrl("/scripts/translator-guard.js")).toBe(
            "/_releases/0.4.24/scripts/translator-guard.js",
        )

        vi.stubEnv("NEXT_PUBLIC_NIMI_WEB_ASSET_PREFIX", "")
        vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "")
        expect(getAssetUrl("/scripts/theme-init.js")).toBe(
            "/scripts/theme-init.js",
        )
    })
})
