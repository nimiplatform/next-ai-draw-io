import { act, cleanup, render, screen, waitFor } from "@testing-library/react"
import { createRef, useEffect } from "react"
import { afterEach, expect, it, vi } from "vitest"
import type {
    DrawioFrame,
    DrawioFrameHandle,
} from "../../components/canvas/drawio-frame"
import { LocaleProvider } from "../../components/canvas/locale-context"
import { Workspace } from "../../components/workspace/workspace"
import { DiagramProvider } from "../../contexts/diagram-context"

const state = vi.hoisted(() => ({
    mobile: false,
    mediaListeners: new Set<(event?: { matches: boolean }) => void>(),
    mounts: 0,
}))

vi.mock("next/navigation", () => ({
    usePathname: () => "/en",
    useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
    useSearchParams: () => new URLSearchParams(),
}))

vi.mock("@nimiplatform/kit/ui", () => ({
    applyNimiThemeAttributes: vi.fn(),
}))

vi.mock("@/hooks/use-dictionary", async () => {
    const dictionary = (await import("../../lib/i18n/dictionaries/en.json"))
        .default
    return { useDictionary: () => dictionary }
})

vi.mock("@/components/chat/chat-panel", () => ({
    ChatPanel: () => <div data-testid="chat-panel">Chat</div>,
}))

vi.mock("@/components/chat/lobby-hero", () => ({
    LobbyHero: () => <div data-testid="lobby-hero">Lobby</div>,
}))

vi.mock("@/components/settings-dialog", () => ({
    SettingsDialog: () => null,
}))

vi.mock("@/components/canvas/drawio-frame", async (importOriginal) => {
    const actual =
        await importOriginal<
            typeof import("../../components/canvas/drawio-frame")
        >()
    const MockedFrame = ({
        onLoad,
        onEditorAccess,
    }: {
        onLoad?: () => void
        onEditorAccess?: (ok: boolean) => void
    }) => {
        useEffect(() => {
            state.mounts += 1
            const timer = setTimeout(() => {
                onEditorAccess?.(true)
                onLoad?.()
            }, 0)
            return () => clearTimeout(timer)
        }, [])
        return <iframe title="Editor frame" />
    }
    return {
        ...actual,
        DrawioFrame: MockedFrame,
        RealDrawioFrame: actual.DrawioFrame,
    }
})

afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    state.mobile = false
    state.mediaListeners.clear()
    state.mounts = 0
})

it("enables bundled-editor autosave on both init and imperative load messages", async () => {
    const mod = (await import("../../components/canvas/drawio-frame")) as any
    const RealFrame = mod.RealDrawioFrame as typeof DrawioFrame
    const ref = createRef<DrawioFrameHandle>()
    const { container } = render(
        <RealFrame
            ref={ref}
            src="http://localhost:3000/drawio/?embed=1&proto=json"
            css=""
            dark={false}
        />,
    )
    const iframe = container.querySelector("iframe")
    if (!iframe) throw new Error("Missing iframe")
    const postMessage = vi.fn()
    Object.defineProperty(iframe, "contentWindow", {
        configurable: true,
        value: {
            location: { href: "about:blank" },
            postMessage,
        },
    })

    act(() => {
        window.dispatchEvent(
            new MessageEvent("message", {
                origin: "http://localhost:3000",
                source: iframe.contentWindow,
                data: JSON.stringify({ event: "init" }),
            }),
        )
    })
    expect(postMessage).toHaveBeenCalledTimes(1)
    expect(JSON.parse(postMessage.mock.calls[0][0])).toMatchObject({
        action: "load",
        autosave: 1,
    })

    act(() => {
        ref.current?.load({ xml: "<mxfile/>" })
    })
    expect(postMessage).toHaveBeenCalledTimes(2)
    expect(JSON.parse(postMessage.mock.calls[1][0])).toEqual({
        action: "load",
        xml: "<mxfile/>",
        autosave: 1,
    })
})

it("keeps the ready editor mounted and switches cleanly to the compact mobile layout", async () => {
    vi.stubGlobal("localStorage", {
        getItem: () => null,
        setItem: vi.fn(),
        removeItem: vi.fn(),
    })
    vi.stubGlobal(
        "ResizeObserver",
        class {
            observe() {}
            unobserve() {}
            disconnect() {}
        },
    )
    Object.defineProperty(window, "matchMedia", {
        configurable: true,
        value: (query: string) => ({
            matches: query.includes("max-width") ? state.mobile : false,
            addEventListener: (
                _event: string,
                fn: (event?: { matches: boolean }) => void,
            ) => {
                if (query.includes("max-width")) state.mediaListeners.add(fn)
            },
            removeEventListener: (
                _event: string,
                fn: (event?: { matches: boolean }) => void,
            ) => state.mediaListeners.delete(fn),
        }),
    })

    render(
        <LocaleProvider locale="en">
            <DiagramProvider>
                <Workspace />
            </DiagramProvider>
        </LocaleProvider>,
    )

    await waitFor(() =>
        expect(screen.queryByTestId("canvas-loading")).toBeNull(),
    )
    expect(state.mounts).toBe(1)

    act(() => {
        state.mobile = true
        for (const fn of state.mediaListeners) fn()
    })

    await waitFor(() =>
        expect(screen.queryByTestId("canvas-loading")).toBeNull(),
    )
    expect(screen.getByTitle("Editor frame")).toBeTruthy()
    expect(state.mounts).toBe(1)
})
