import {
    act,
    cleanup,
    fireEvent,
    render,
    renderHook,
    screen,
    waitFor,
} from "@testing-library/react"
import { deflateRaw } from "pako"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import ChatPanel from "../../components/chat-panel"
import { DiagramProvider, useDiagram } from "../../contexts/diagram-context"
import { useSessionManager } from "../../hooks/use-session-manager"
import { saveExport } from "../../lib/nimi/files"

const state = vi.hoisted(() => ({
    docs: new Map<string, any>(),
    writes: [] as any[],
    query: "",
    listeners: new Set<() => void>(),
    signal: new AbortController().signal,
    delay: undefined as Promise<void> | undefined,
    draft: undefined as string | undefined,
    draftOwners: new Map<string, string>(),
    writeBarrier: undefined as Promise<void> | undefined,
    writeStarted: false,
    writeFailure: undefined as Error | undefined,
    diagram: undefined as ReturnType<typeof useDiagram> | undefined,
}))
vi.mock("next/navigation", async () => {
    const { useSyncExternalStore } = await import("react")
    return {
        usePathname: () => "/en",
        useSearchParams: () =>
            new URLSearchParams(
                useSyncExternalStore(
                    (fn) => {
                        state.listeners.add(fn)
                        return () => state.listeners.delete(fn)
                    },
                    () => state.query,
                ),
            ),
    }
})
vi.mock("@/hooks/use-dictionary", async () => {
    const dictionary = (await import("../../lib/i18n/dictionaries/en.json"))
        .default
    return { useDictionary: () => dictionary }
})
vi.mock("@/lib/nimi/client", () => ({
    currentNimiSessionSignal: () => state.signal,
    currentNimiIdentityKey: () => "test-identity",
    isNimiRuntimeConnected: () => true,
}))
vi.mock("@/lib/nimi/remote-workspace", () => ({
    readDrawingDraft: (key: string) =>
        key === "diagram" ? state.draft : undefined,
    writeDrawingDraft: (key: string, value: string) => {
        if (key === "diagram")
            state.draftOwners.set(
                new URLSearchParams(window.location.search).get("session") ||
                    "new",
                value,
            )
    },
    currentDrawingWorkspace: () => undefined,
}))
vi.mock("@/lib/nimi/documents", () => ({
    listDocuments: async (collection: string) => {
        if (state.delay) await state.delay
        return collection === "sessions"
            ? [...state.docs.values()].map((value) => structuredClone(value))
            : []
    },
    readDocument: async (collection: string, id: string) =>
        collection === "sessions"
            ? structuredClone(state.docs.get(id) || null)
            : null,
    writeDocument: async (collection: string, id: string, value: any) => {
        if (collection === "sessions") {
            state.writeStarted = true
            if (state.writeBarrier) await state.writeBarrier
            if (state.writeFailure) throw state.writeFailure
            state.writes.push(structuredClone(value))
            state.docs.set(id, structuredClone(value))
        }
    },
    removeDocument: async (_collection: string, id: string) =>
        state.docs.delete(id),
}))
vi.mock("@/components/chat-message-display", () => ({
    ChatMessageDisplay: ({ messages, sessions, onSelectSession }: any) => (
        <div>
            {sessions.map((session: any) => (
                <button
                    type="button"
                    key={session.id}
                    onClick={() => onSelectSession(session.id)}
                >
                    Open {session.id}
                </button>
            ))}
            <output data-testid="messages">{JSON.stringify(messages)}</output>
        </div>
    ),
}))
vi.mock("@/components/chat-input", () => ({ ChatInput: () => null }))
vi.mock("@/components/settings-dialog", () => ({ SettingsDialog: () => null }))
vi.mock("@/components/nimi-model-config", () => ({
    NimiModelConfig: () => null,
}))
vi.mock("@/components/image-with-basepath", () => ({ default: () => null }))
vi.mock("@/components/button-with-tooltip", () => ({
    ButtonWithTooltip: ({ onClick, children }: any) => (
        <button type="button" onClick={onClick}>
            {children}
        </button>
    ),
}))
vi.mock("@/hooks/use-diagram-tool-handlers", () => ({
    useDiagramToolHandlers: () => ({ handleToolCall: vi.fn() }),
}))
vi.mock("@/hooks/use-validate-diagram", () => ({
    useValidateDiagram: () => ({ validate: vi.fn(), stop: vi.fn() }),
}))
vi.mock("@/lib/nimi/files", () => ({ saveExport: vi.fn() }))
vi.mock("sonner", () => ({
    Toaster: () => null,
    toast: { error: vi.fn(), success: vi.fn() },
}))

const xml =
    '<mxfile><diagram id="page" name="Page-1"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="a" value="Original" vertex="1" parent="1"><mxGeometry x="10" y="10" width="100" height="40" as="geometry"/></mxCell><mxCell id="b" value="Second node" vertex="1" parent="1"><mxGeometry x="160" y="10" width="100" height="40" as="geometry"/></mxCell></root></mxGraphModel></diagram></mxfile>'
beforeEach(() => {
    state.docs.clear()
    state.writes = []
    state.query = ""
    state.listeners.clear()
    state.delay = undefined
    state.draft = undefined
    state.draftOwners.clear()
    state.writeBarrier = undefined
    state.writeStarted = false
    state.writeFailure = undefined
    state.diagram = undefined
    vi.mocked(saveExport).mockReset()
    window.history.replaceState(null, "", "/en")
    const replace = window.history.replaceState.bind(window.history)
    // Keep the real DOM URL and the mocked Next query subscription aligned.
    vi.spyOn(window.history, "replaceState").mockImplementation(
        (data, title, url) => {
            replace(data, title, url)
            state.query = window.location.search.slice(1)
            for (const listener of state.listeners) listener()
        },
    )
    state.docs.set("original", {
        id: "original",
        title: "Original question",
        createdAt: 1,
        updatedAt: 1,
        messages: [
            {
                id: "user-1",
                role: "user",
                parts: [{ type: "text", text: "Original question" }],
            },
            {
                id: "assistant-1",
                role: "assistant",
                parts: [{ type: "text", text: "Original answer" }],
            },
        ],
        xmlSnapshots: [],
        diagramXml: xml,
    })
})
afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
})
function mount() {
    window.history.replaceState(
        null,
        "",
        `/en${state.query ? `?${state.query}` : ""}`,
    )
    return render(
        <DiagramProvider>
            <CaptureDiagram />
            <ChatPanel
                isVisible
                onToggleVisibility={() => {}}
                drawioUi="kennedy"
                onDrawioUiChange={() => {}}
                darkMode={false}
                onToggleDarkMode={() => {}}
            />
        </DiagramProvider>,
    )
}

function CaptureDiagram() {
    state.diagram = useDiagram()
    return null
}
function diagram() {
    if (!state.diagram) throw new Error("Diagram is not mounted")
    return state.diagram
}

const pageModel = (label: string) =>
    `<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="2" value="${label}" vertex="1" parent="1"><mxGeometry x="10" y="10" width="120" height="50" as="geometry"/></mxCell></root></mxGraphModel>`
function completeExport() {
    const encoded = (value: string) =>
        btoa(String.fromCharCode(...deflateRaw(encodeURIComponent(value))))
    return `<mxfile><diagram id="first" name="第一页">${encoded(pageModel("手工编辑"))}</diagram><diagram id="second" name="Second">${encoded(pageModel("Keep second page"))}</diagram></mxfile>`
}

function thumbnail(xml: string) {
    const encoded = btoa(
        String.fromCharCode(...deflateRaw(encodeURIComponent(xml))),
    )
    const content =
        `<mxfile><diagram name="Page-1">${encoded}</diagram></mxfile>`
            .replace(/&/g, "&amp;")
            .replace(/"/g, "&quot;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
    return `data:image/svg+xml;base64,${btoa(`<svg xmlns="http://www.w3.org/2000/svg" content="${content}"/>`)}`
}

it("does not let an in-flight thumbnail autosave overwrite a newer explicit save in the same session", async () => {
    state.query = "session=original"
    mount()
    await waitFor(() =>
        expect(screen.getByTestId("messages").textContent).toContain(
            "Original answer",
        ),
    )
    const exportDiagram = vi.fn()
    diagram().drawioRef.current = { load: vi.fn(), exportDiagram } as any
    act(() => {
        diagram().onDrawioLoad()
    })
    const earlier = xml.replace("Original", "Earlier manual value")
    act(() => {
        diagram().handleDiagramAutoSave({ xml: earlier })
    })
    await waitFor(() => expect(exportDiagram).toHaveBeenCalled(), {
        timeout: 1800,
    })
    const oldThumbnailRequest = exportDiagram.mock.calls[0][0]
    expect(oldThumbnailRequest.message).toBeUndefined()
    const currentXml = completeExport()
    act(() => {
        diagram().saveDiagramToFile("latest", "drawio")
    })
    const fileRequest = exportDiagram.mock.calls.at(-1)?.[0]
    act(() => {
        diagram().handleDiagramExport({
            event: "export",
            format: "xmlsvg",
            message: fileRequest,
            data: "unused SVG",
            xml: currentXml,
        })
    })
    await waitFor(() => expect(saveExport).toHaveBeenCalledTimes(1))
    expect(state.docs.get("original").diagramXml).toContain("手工编辑")
    await act(async () => {
        diagram().handleDiagramExport({
            event: "export",
            format: "xmlsvg",
            message: oldThumbnailRequest,
            data: thumbnail(earlier),
            xml: earlier,
        })
        await Promise.resolve()
    })
    expect(state.docs.get("original").diagramXml).toContain("手工编辑")
    expect(state.docs.get("original").diagramXml).not.toContain(
        "Earlier manual value",
    )
    expect(state.docs.get("original").messages).toHaveLength(2)
})

it("keeps the editor's autosave enabled on generated and restored loads", async () => {
    mount()
    await screen.findByRole("button", { name: "Open original" })
    const load = vi.fn()
    diagram().drawioRef.current = { load } as any
    act(() => {
        diagram().loadDiagram(xml, true)
    })
    expect(load).toHaveBeenLastCalledWith({ xml, autosave: true })
    act(() => {
        diagram().onDrawioLoad()
    })
    expect(load).toHaveBeenLastCalledWith({ xml, autosave: true })
    expect(load).toHaveBeenCalledTimes(2)
})

it.each(["png", "drawio"] as const)(
    "persists the exact complete %s export before opening a file destination",
    async (format) => {
        state.query = "session=original"
        mount()
        await waitFor(() =>
            expect(screen.getByTestId("messages").textContent).toContain(
                "Original answer",
            ),
        )
        const exportDiagram = vi.fn()
        diagram().drawioRef.current = { exportDiagram } as any
        let release = () => {}
        state.writeBarrier = new Promise<void>((resolve) => {
            release = resolve
        })
        act(() => {
            diagram().saveDiagramToFile("complete", format)
        })
        const message = exportDiagram.mock.calls[0][0]
        const fullXml = completeExport()
        act(() => {
            diagram().handleDiagramExport({
                event: "export",
                format: message.format,
                message,
                data: "data:image/png;base64,iVBORw0KGgo=",
                xml: fullXml,
            })
        })
        await waitFor(() => expect(state.writeStarted).toBe(true))
        expect(saveExport).not.toHaveBeenCalled()
        await act(async () => {
            release()
            await state.writeBarrier
        })
        await waitFor(() => expect(saveExport).toHaveBeenCalledTimes(1))
        const saved = state.docs.get("original")
        const document = new DOMParser().parseFromString(
            saved.diagramXml,
            "text/xml",
        )
        expect(
            Array.from(document.querySelectorAll("diagram")).map((page) =>
                page.getAttribute("name"),
            ),
        ).toEqual(["第一页", "Second"])
        expect(
            document
                .querySelector('diagram[id="first"] mxCell[id="2"]')
                ?.getAttribute("value"),
        ).toBe("手工编辑")
        expect(
            document
                .querySelector('diagram[id="second"] mxCell[id="2"]')
                ?.getAttribute("value"),
        ).toBe("Keep second page")
        expect(saved.messages).toHaveLength(2)
        expect(saveExport).toHaveBeenCalledWith(
            `complete.${format}`,
            format === "png" ? "data:image/png;base64,iVBORw0KGgo=" : fullXml,
        )
    },
)

it("does not open file saving when the protected conversation write fails", async () => {
    state.query = "session=original"
    mount()
    await waitFor(() =>
        expect(screen.getByTestId("messages").textContent).toContain(
            "Original answer",
        ),
    )
    const exportDiagram = vi.fn()
    diagram().drawioRef.current = { exportDiagram } as any
    state.writeFailure = new Error("Storage is unavailable")
    act(() => {
        diagram().saveDiagramToFile("refused", "drawio")
    })
    await act(async () => {
        diagram().handleDiagramExport({
            event: "export",
            format: "xmlsvg",
            message: exportDiagram.mock.calls[0][0],
            data: "not-used-on-failure",
            xml: completeExport(),
        })
        await Promise.resolve()
    })
    await waitFor(() => expect(state.writeStarted).toBe(true))
    expect(saveExport).not.toHaveBeenCalled()
    expect(state.docs.get("original").diagramXml).toBe(xml)
})

it("restores a saved transcript without creating a new chat or erasing messages", async () => {
    mount()
    fireEvent.click(
        await screen.findByRole("button", { name: "Open original" }),
    )
    await waitFor(() =>
        expect(screen.getByTestId("messages").textContent).toContain(
            "Original answer",
        ),
    )
    await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 1300))
    })
    expect([...state.docs.keys()]).toEqual(["original"])
    expect(state.docs.get("original").messages).toHaveLength(2)
})

it("does not persist a retained drawing while the original session is still loading", async () => {
    state.query = "session=original"
    state.draft = xml
    let release = () => {}
    state.delay = new Promise<void>((resolve) => {
        release = resolve
    })
    mount()
    await act(async () => {
        await Promise.resolve()
    })
    Object.defineProperty(document, "visibilityState", {
        configurable: true,
        value: "hidden",
    })
    await act(async () => {
        document.dispatchEvent(new Event("visibilitychange"))
        await Promise.resolve()
    })
    expect(state.writes).toHaveLength(0)
    await act(async () => {
        release()
        await state.delay
    })
    await waitFor(() =>
        expect(screen.getByTestId("messages").textContent).toContain(
            "Original answer",
        ),
    )
    expect(state.docs.get("original").messages).toHaveLength(2)
    expect([...state.docs.keys()]).toEqual(["original"])
})

it("rejects a save callback captured before the user switches to a saved session", async () => {
    const hook = renderHook(() => useSessionManager())
    await waitFor(() => expect(hook.result.current.isAvailable).toBe(true))
    const staleSave = hook.result.current.saveCurrentSession
    await act(async () => {
        await hook.result.current.switchSession("original")
    })
    await act(async () => {
        await staleSave(
            { messages: [], xmlSnapshots: [], diagramXml: xml },
            null,
        )
    })
    expect(state.writes).toHaveLength(0)
    expect([...state.docs.keys()]).toEqual(["original"])
    expect(hook.result.current.currentSessionId).toBe("original")
})

it("clears the saved route when starting a separate empty conversation", async () => {
    state.query = "session=original&nimi-document=1"
    mount()
    await waitFor(() =>
        expect(screen.getByTestId("messages").textContent).toContain(
            "Original answer",
        ),
    )
    fireEvent.click(screen.getByRole("button", { name: "Next AI Drawio" }))
    await waitFor(() => expect(state.query).toBe(""))
    expect(window.location.search).toBe("")
    expect(screen.getByTestId("messages").textContent).toBe("[]")
    expect(state.docs.get("original").messages).toHaveLength(2)
    expect(state.draftOwners.get("original")).toContain('value="Original"')
    expect(state.draftOwners.get("new")).not.toContain('value="Original"')
})
