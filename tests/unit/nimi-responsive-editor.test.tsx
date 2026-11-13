import { act, cleanup, render, screen, waitFor } from "@testing-library/react"
import { useEffect } from "react"
import { afterEach, expect, it, vi } from "vitest"
import Home from "../../app/[lang]/page"

const state = vi.hoisted(() => ({
    router: { replace: vi.fn() },
    ready: vi.fn(),
    reset: vi.fn(),
    mounts: 0,
}))
vi.mock("next/navigation", () => ({
    usePathname: () => "/en",
    useRouter: () => state.router,
}))
vi.mock("@nimiplatform/kit/ui", () => ({ applyNimiThemeAttributes: vi.fn() }))
vi.mock("@/components/chat-panel", () => ({ default: () => <div>Chat</div> }))
vi.mock("@/contexts/diagram-context", () => ({
    useDiagram: () => ({
        drawioRef: { current: null },
        handleDiagramExport: vi.fn(),
        handleDiagramAutoSave: vi.fn(),
        onDrawioLoad: state.ready,
        resetDrawioReady: state.reset,
    }),
}))
vi.mock("react-drawio", () => ({
    DrawIoEmbed: ({ onLoad }: { onLoad: () => void }) => {
        useEffect(() => {
            state.mounts += 1
            onLoad()
        }, [])
        return <iframe title="Editor frame" />
    },
}))
vi.mock("@/components/ui/resizable", () => ({
    ResizablePanelGroup: ({ children }: { children: React.ReactNode }) => (
        <div>{children}</div>
    ),
    ResizablePanel: ({ children }: { children: React.ReactNode }) => (
        <div>{children}</div>
    ),
    ResizableHandle: () => <div />,
}))

afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    state.reset.mockClear()
})

it("completes a new editor handshake when switching to the compact mobile layout", async () => {
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: vi.fn() })
    Object.defineProperty(window, "matchMedia", {
        configurable: true,
        value: () => ({ matches: false }),
    })
    Object.defineProperty(window, "innerWidth", {
        configurable: true,
        value: 1200,
    })
    render(<Home />)
    await waitFor(() =>
        expect(screen.queryByText("Draw.io panel is loading...")).toBeNull(),
    )
    const mounted = state.mounts
    act(() => {
        Object.defineProperty(window, "innerWidth", {
            configurable: true,
            value: 360,
        })
        window.dispatchEvent(new Event("resize"))
    })
    await waitFor(() =>
        expect(screen.queryByText("Draw.io panel is loading...")).toBeNull(),
    )
    expect(state.reset).toHaveBeenCalledTimes(1)
    expect(state.mounts).toBe(mounted + 1)
})
