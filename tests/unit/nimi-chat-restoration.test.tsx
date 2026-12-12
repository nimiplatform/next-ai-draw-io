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
import { LocaleProvider } from "../../components/canvas/locale-context"
import {
    ChatEngineProvider,
    useChatEngine,
} from "../../components/chat/chat-engine"
import { DiagramProvider, useDiagram } from "../../contexts/diagram-context"
import { useSessionManager } from "../../hooks/use-session-manager"
import { saveExport } from "../../lib/nimi/files"
import { useVersionsStore } from "../../stores/versions-store"

const state = vi.hoisted(() => ({
    docs: new Map<string, any>(),
    writes: [] as any[],
    query: "",
    listeners: new Set<() => void>(),
    signal: new AbortController().signal,
    connected: true,
    delay: undefined as Promise<void> | undefined,
    draft: undefined as string | undefined,
    inputDraft: undefined as string | undefined,
    draftOwners: new Map<string, string>(),
    writeBarrier: undefined as Promise<void> | undefined,
    writeStarted: false,
    writeFailure: undefined as Error | undefined,
    diagram: undefined as ReturnType<typeof useDiagram> | undefined,
    engine: undefined as ReturnType<typeof useChatEngine> | undefined,
}))

vi.mock("next/navigation", async () => {
    const { useSyncExternalStore } = await import("react")
    return {
        usePathname: () => "/en",
        useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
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
    availableNimiScope: () =>
        state.connected ? { signal: state.signal } : null,
    subscribeNimiScope: () => () => {},
    currentNimiIdentityKey: () => "test-identity",
    isNimiRuntimeConnected: () => state.connected,
}))

vi.mock("@/lib/nimi/remote-workspace", () => ({
    readDrawingDraft: (key: string) =>
        key === "diagram"
            ? state.draft
            : key === "input"
              ? state.inputDraft
              : undefined,
    writeDrawingDraft: (key: string, value: string | undefined) => {
        if (key === "diagram" && typeof value === "string") {
            state.draftOwners.set(
                new URLSearchParams(window.location.search).get("session") ||
                    "new",
                value,
            )
        }
        if (key === "input") {
            state.inputDraft = value
        }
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
    readDocument: async (collection: string, id: string) => {
        if (state.delay) await state.delay
        return collection === "sessions"
            ? structuredClone(state.docs.get(id) || null)
            : null
    },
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

vi.mock("@/hooks/use-diagram-tool-handlers", () => ({
    useDiagramToolHandlers: () => ({ handleToolCall: vi.fn() }),
}))
vi.mock("@/hooks/use-validate-diagram", () => ({
    useValidateDiagram: () => ({ validate: vi.fn(), stop: vi.fn() }),
}))
vi.mock("@/lib/nimi/files", () => ({ saveExport: vi.fn() }))
vi.mock("sonner", () => ({
    Toaster: () => null,
    toast: {
        error: vi.fn(),
        success: vi.fn(),
        info: vi.fn(),
        dismiss: vi.fn(),
    },
}))

const xml =
    '<mxfile><diagram id="page" name="Page-1"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="a" value="Original" vertex="1" parent="1"><mxGeometry x="10" y="10" width="100" height="40" as="geometry"/></mxCell><mxCell id="b" value="Second node" vertex="1" parent="1"><mxGeometry x="160" y="10" width="100" height="40" as="geometry"/></mxCell></root></mxGraphModel></diagram></mxfile>'

beforeEach(() => {
    state.connected = true
    state.signal = new AbortController().signal
    state.docs.clear()
    state.writes = []
    state.query = ""
    state.listeners.clear()
    state.delay = undefined
    state.draft = undefined
    state.inputDraft = undefined
    state.draftOwners.clear()
    sessionStorage.clear()
    state.writeBarrier = undefined
    state.writeStarted = false
    state.writeFailure = undefined
    state.diagram = undefined
    vi.mocked(saveExport).mockReset()
    window.history.replaceState(null, "", "/en")
    const replace = window.history.replaceState.bind(window.history)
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
        versions: [],
    })
})

afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
})

function EngineHarness() {
    state.diagram = useDiagram()
    const engine = useChatEngine()
    state.engine = engine
    return (
        <div>
            <button type="button" onClick={() => void engine.submit()}>
                Send prompt
            </button>
            <button type="button" onClick={() => void engine.newChat()}>
                Next AI Drawio
            </button>
            {engine.sessions.map((session) => (
                <button
                    type="button"
                    key={session.id}
                    onClick={() => void engine.selectSession(session.id)}
                >
                    Open {session.id}
                </button>
            ))}
            <output data-testid="messages">
                {JSON.stringify(engine.messages)}
            </output>
            <input
                aria-label="Prompt"
                value={engine.input}
                onChange={(event) => engine.setInput(event.target.value)}
            />
        </div>
    )
}

function mount() {
    window.history.replaceState(
        null,
        "",
        `/en${state.query ? `?${state.query}` : ""}`,
    )
    return render(
        <LocaleProvider locale="en">
            <DiagramProvider>
                <ChatEngineProvider>
                    <EngineHarness />
                </ChatEngineProvider>
            </DiagramProvider>
        </LocaleProvider>,
    )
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

function thumbnail(rawXml: string) {
    const encoded = btoa(
        String.fromCharCode(...deflateRaw(encodeURIComponent(rawXml))),
    )
    const content =
        `<mxfile><diagram name="Page-1">${encoded}</diagram></mxfile>`
            .replace(/&/g, "&amp;")
            .replace(/"/g, "&quot;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
    return `data:image/svg+xml;base64,${btoa(`<svg xmlns="http://www.w3.org/2000/svg" content="${content}"/>`)}`
}

it("keeps a typed prompt when the connection drops before submit", async () => {
    mount()
    const input = screen.getByLabelText("Prompt") as HTMLInputElement
    fireEvent.change(input, { target: { value: "Keep this sketch" } })
    state.connected = false
    await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: "Send prompt" }))
    })
    expect(input.value).toBe("Keep this sketch")
    expect(state.inputDraft).toBe("Keep this sketch")
})

it.each(["regenerate", "edit", "retry"] as const)(
    "keeps the canvas and history when %s loses its original connection during export",
    async (action) => {
        state.query = "session=original"
        const saved = state.docs.get("original")
        saved.xmlSnapshots = [[0, xml.replace("Original", "Before answer")]]
        saved.versions = [
            { id: "answer", number: 1, turnIndex: 0, xml, svg: "" },
        ]
        saved.diagramXml = xml.replace("Original", "Manual edit")
        const original = new AbortController()
        state.signal = original.signal
        mount()
        await waitFor(() =>
            expect(screen.getByTestId("messages").textContent).toContain(
                "Original answer",
            ),
        )
        const load = vi.fn()
        const exportDiagram = vi.fn()
        diagram().drawioRef.current = { load, exportDiagram } as any
        act(() => {
            diagram().onDrawioLoad()
            diagram().onDrawioLoad()
        })
        load.mockClear()
        const versions = useVersionsStore.getState().versions
        const invoke = () => {
            const engine = state.engine
            if (!engine) throw new Error("Missing chat engine")
            if (action === "edit") return engine.editMessage(0, "New draft")
            if (action === "retry") return engine.retryLastMessage()
            return engine.regenerate(1)
        }
        state.connected = false
        await act(async () => {
            await invoke()
        })
        expect(exportDiagram).not.toHaveBeenCalled()
        state.connected = true
        await act(async () => {
            const pending = invoke()
            const message = exportDiagram.mock.calls[0][0]
            original.abort()
            state.signal = new AbortController().signal
            diagram().handleDiagramExport({
                event: "export",
                format: message.format,
                message,
                data: thumbnail(saved.diagramXml),
                xml: saved.diagramXml,
            })
            const result = await pending
            if (action === "edit") expect(result).toBe(false)
        })
        expect(load).not.toHaveBeenCalled()
        expect(useVersionsStore.getState().versions).toBe(versions)
        expect(screen.getByTestId("messages").textContent).toContain(
            "Original answer",
        )
        expect(screen.getByTestId("messages").textContent).not.toContain(
            "New draft",
        )
    },
)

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
        // Acknowledge the restored diagram fullLoad sent during first onDrawioLoad
        diagram().onDrawioLoad()
    })
    const earlier = xml.replace("Original", "Earlier manual value")
    act(() => {
        diagram().handleDiagramAutoSave({ xml: earlier })
    })
    await waitFor(() => expect(exportDiagram).toHaveBeenCalled(), {
        timeout: 2200,
    })
    const oldThumbnailRequest = exportDiagram.mock.calls[0][0]
    expect(oldThumbnailRequest.message).toMatch(/^thumbnail-/)
    const currentXml = completeExport()
    act(() => {
        void diagram().saveDiagramToFile("latest", "drawio")
    })
    const fileRequest = exportDiagram.mock.calls.at(-1)?.[0]
    expect(fileRequest.message).toMatch(/^export-/)
    act(() => {
        diagram().handleDiagramExport({
            event: "export",
            format: fileRequest.format,
            message: fileRequest,
            data: "",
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

it("sends full loads to the draw.io frame on generated and restored loads", async () => {
    mount()
    await screen.findByRole("button", { name: "Open original" })
    const load = vi.fn()
    diagram().drawioRef.current = { load, exportDiagram: vi.fn() } as any
    act(() => {
        diagram().loadDiagram(xml, true)
    })
    expect(load).toHaveBeenCalledTimes(1)
    expect(load.mock.calls[0][0].xml).toContain('value="Original"')
    act(() => {
        diagram().onDrawioLoad()
    })
    expect(load).toHaveBeenCalledTimes(2)
    expect(load.mock.calls[1][0].xml).toContain('value="Original"')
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
        diagram().drawioRef.current = { load: vi.fn(), exportDiagram } as any
        let release = () => {}
        state.writeBarrier = new Promise<void>((resolve) => {
            release = resolve
        })
        act(() => {
            void diagram().saveDiagramToFile("complete", format)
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
        const parsedDoc = new DOMParser().parseFromString(
            saved.diagramXml,
            "text/xml",
        )
        expect(
            Array.from(parsedDoc.querySelectorAll("diagram")).map((page) =>
                page.getAttribute("name"),
            ),
        ).toEqual(["第一页", "Second"])
        expect(
            parsedDoc
                .querySelector('diagram[id="first"] mxCell[id="2"]')
                ?.getAttribute("value"),
        ).toBe("手工编辑")
        expect(
            parsedDoc
                .querySelector('diagram[id="second"] mxCell[id="2"]')
                ?.getAttribute("value"),
        ).toBe("Keep second page")
        expect(saved.messages).toHaveLength(2)
        expect(saveExport).toHaveBeenCalledWith(
            `complete.${format}`,
            format === "png"
                ? "data:image/png;base64,iVBORw0KGgo="
                : saved.diagramXml,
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
    diagram().drawioRef.current = { load: vi.fn(), exportDiagram } as any
    state.writeFailure = new Error("Storage is unavailable")
    act(() => {
        void diagram().saveDiagramToFile("refused", "drawio")
    })
    await act(async () => {
        diagram().handleDiagramExport({
            event: "export",
            format: "xml",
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
            { messages: [], xmlSnapshots: [], diagramXml: xml, versions: [] },
            { generation: 0, seq: 0 },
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
    await waitFor(() =>
        expect(screen.getByTestId("messages").textContent).toBe("[]"),
    )
    expect(state.docs.get("original").messages).toHaveLength(2)
    expect(state.draftOwners.get("original")).toContain('value="Original"')
    expect(state.draftOwners.get("new")).not.toContain('value="Original"')
})

it("does not leak Account A's unsent prompt across an account-switch reload while preserving ?prompt= handoff", async () => {
    // Seed a stale legacy sessionStorage entry under restarted viewKey identity-1.
    sessionStorage.setItem(
        "next-ai-draw-io-input:identity-1",
        "Stale legacy secret",
    )
    sessionStorage.setItem("next-ai-draw-io-input", "Stale global secret")

    // Account A types an unsent prompt.
    const accountA = mount()
    const inputA = screen.getByLabelText("Prompt") as HTMLInputElement
    expect(inputA.value).toBe("")
    fireEvent.change(inputA, {
        target: { value: "Account A confidential draft" },
    })
    expect(inputA.value).toBe("Account A confidential draft")
    expect(state.inputDraft).toBe("Account A confidential draft")
    // Unsent prompt must never be persisted to sessionStorage.
    expect(sessionStorage.getItem("next-ai-draw-io-input:test-identity")).toBe(
        null,
    )
    accountA.unmount()

    // Account-switch reload clears in-memory identity drafts while sessionStorage survives.
    state.inputDraft = undefined
    const accountB = mount()
    const inputB = screen.getByLabelText("Prompt") as HTMLInputElement
    expect(inputB.value).toBe("")
    accountB.unmount()

    // ?prompt= query handoff still populates the input and removes itself from the URL.
    state.query = "prompt=Draw%20a%20sequence%20diagram"
    const galleryView = mount()
    await waitFor(() =>
        expect(
            (screen.getByLabelText("Prompt") as HTMLInputElement).value,
        ).toBe("Draw a sequence diagram"),
    )
    expect(window.location.search).toBe("")
    galleryView.unmount()
})
