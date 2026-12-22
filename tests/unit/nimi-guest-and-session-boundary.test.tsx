import {
    act,
    cleanup,
    fireEvent,
    render,
    renderHook,
    screen,
    waitFor,
} from "@testing-library/react"
import { useState } from "react"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { LocaleProvider } from "../../components/canvas/locale-context"
import {
    ChatEngineProvider,
    useChatEngine,
} from "../../components/chat/chat-engine"
import { LobbyHero } from "../../components/chat/lobby-hero"
import { RemoteDrawingWorkspace } from "../../components/nimi-remote-workspace"
import { NimiSessionBoundary } from "../../components/nimi-session-boundary"
import { DiagramProvider, useDiagram } from "../../contexts/diagram-context"
import { useSessionManager } from "../../hooks/use-session-manager"
import * as documents from "../../lib/nimi/documents"
import { readGuestDraft, writeGuestDraft } from "../../lib/nimi/guest-draft"
import * as sessionStorageModule from "../../lib/session-storage"
import { useCanvasStore } from "../../stores/canvas-store"
import { useSettingsStore } from "../../stores/settings-store"
import { useUiStore } from "../../stores/ui-store"
import { useVersionsStore } from "../../stores/versions-store"

const state = vi.hoisted(() => ({
    signedIn: false,
    connected: false,
    signal: new AbortController().signal,
    docs: new Map<string, any>(),
    writes: [] as any[],
    writeError: null as Error | null,
    listError: null as Error | null,
    onWrite: null as (() => Promise<void>) | null,
    onList: null as (() => Promise<void>) | null,
    query: "",
    pathname: "/en",
    requireRuntimeCalls: [] as any[],
    requireRuntimeResult: {
        ok: false,
        reason: "signed-out",
        reasonCode: "NIMI_CONNECTION_REQUIRED",
        prompted: true,
    } as any,
    shell: null as any,
    desktopSession: null as any,
    diagram: undefined as ReturnType<typeof useDiagram> | undefined,
    engine: undefined as ReturnType<typeof useChatEngine> | undefined,
}))

vi.mock("next/navigation", () => ({
    usePathname: () => state.pathname,
    useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
    useSearchParams: () => new URLSearchParams(state.query),
}))

vi.mock("@/hooks/use-dictionary", async () => {
    const dictionary = (await import("../../lib/i18n/dictionaries/en.json"))
        .default
    return { useDictionary: () => dictionary }
})

vi.mock("@nimiplatform/app-shell", () => ({
    getNimiShell: () => state.shell,
    isNimiSlotReady: () => false,
    requireNimiRuntime: vi.fn(async (options: any) => {
        state.requireRuntimeCalls.push(options)
        return state.requireRuntimeResult
    }),
}))

vi.mock("@/lib/nimi/client", () => ({
    bindNimiSession: () => () => {},
    currentNimiSessionSignal: () => state.signal,
    availableNimiScope: () =>
        state.connected ? { signal: state.signal } : null,
    subscribeNimiScope: () => () => {},
    currentNimiIdentityKey: () => {
        if (!state.signedIn) {
            throw new Error("A verified Nimi identity is required.")
        }
        return "identity-1"
    },
    isNimiRuntimeConnected: () => state.connected,
}))

vi.mock("@/lib/nimi/session-connector", () => ({
    connectNimiSession: vi.fn(async () => ({
        session: state.desktopSession,
        android: false,
        start: async () => {},
        dispose: () => {},
    })),
}))

vi.mock("@/lib/nimi/remote-workspace", () => ({
    attachDrawingDocument: vi.fn(),
    watchDrawingFileInputs: () => () => {},
    readDrawingDraft: () => undefined,
    writeDrawingDraft: vi.fn(),
    currentDrawingWorkspace: () => undefined,
}))

vi.mock("@/lib/nimi/documents", () => ({
    listDocuments: async (collection: string) => {
        if (collection === "sessions" && state.onList) {
            await state.onList()
        }
        if (collection === "sessions" && state.listError) {
            throw state.listError
        }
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
            if (state.onWrite) {
                await state.onWrite()
            }
            if (state.writeError) {
                throw state.writeError
            }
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
    useValidateDiagram: () => ({ validate: vi.fn(), cancel: vi.fn() }),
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

const sampleEditedXml =
    '<mxfile><diagram id="page-1" name="Page-1"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="2" value="Edited Guest Node" vertex="1" parent="1"><mxGeometry x="20" y="20" width="140" height="50" as="geometry"/></mxCell></root></mxGraphModel></diagram></mxfile>'
const sampleEditedXml2 =
    '<mxfile><diagram id="page-1" name="Page-1"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="2" value="Updated Offline Node" vertex="1" parent="1"><mxGeometry x="20" y="20" width="140" height="50" as="geometry"/></mxCell></root></mxGraphModel></diagram></mxfile>'
const privateSecretXml =
    '<mxfile><diagram id="page-1" name="Page-1"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="2" value="Private Account Secret Node" vertex="1" parent="1"><mxGeometry x="20" y="20" width="140" height="50" as="geometry"/></mxCell></root></mxGraphModel></diagram></mxfile>'
const privateBlipXml =
    '<mxfile><diagram id="page-1" name="Page-1"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="2" value="Private Secret During Blip" vertex="1" parent="1"><mxGeometry x="20" y="20" width="140" height="50" as="geometry"/></mxCell></root></mxGraphModel></diagram></mxfile>'

function StatefulChild() {
    const [token] = useState(() => Math.random().toString(36).slice(2))
    return <div data-testid="workspace-child">{token}</div>
}

function GuestLobby() {
    const diagram = useDiagram()
    return (
        <>
            <LobbyHero onOpenFile={vi.fn()} onDrawYourself={vi.fn()} />
            <output>{diagram.chartXML}</output>
        </>
    )
}

function Harness() {
    state.diagram = useDiagram()
    const engine = useChatEngine()
    state.engine = engine
    return (
        <div>
            <output data-testid="chart-xml">{state.diagram.chartXML}</output>
            <output data-testid="draft-pending">
                {engine.pendingGuestDraft ? engine.pendingGuestDraft.title : ""}
            </output>
            <output data-testid="draft-error">
                {engine.guestDraftImportError ?? ""}
            </output>
            <input
                aria-label="Prompt"
                value={engine.input}
                onChange={(e) => engine.setInput(e.target.value)}
            />
            <button type="button" onClick={() => void engine.submit()}>
                Send
            </button>
            <button
                type="button"
                onClick={() => void engine.importGuestDraft()}
            >
                Send to workspace
            </button>
            <button type="button" onClick={() => engine.dismissGuestDraft()}>
                Discard
            </button>
        </div>
    )
}

function createMockSession(
    initialSnapshot: any,
    kind: "app-session" | "home-managed" = "app-session",
) {
    let current = initialSnapshot
    const listeners = new Set<() => void>()
    return {
        account: { kind },
        getSnapshot: () => current,
        subscribe: (listener: () => void) => {
            listeners.add(listener)
            return () => listeners.delete(listener)
        },
        emit(next: any) {
            current = next
            for (const listener of listeners) listener()
        },
    }
}

beforeEach(() => {
    state.signedIn = false
    state.connected = false
    state.signal = new AbortController().signal
    state.docs.clear()
    state.writes = []
    state.writeError = null
    state.listError = null
    state.onWrite = null
    state.onList = null
    state.query = ""
    state.pathname = "/en"
    state.requireRuntimeCalls = []
    state.requireRuntimeResult = {
        ok: false,
        reason: "signed-out",
        reasonCode: "NIMI_CONNECTION_REQUIRED",
        prompted: true,
    }
    state.shell = null
    state.desktopSession = null
    state.diagram = undefined
    state.engine = undefined
    vi.mocked(toast.error).mockClear()
    vi.mocked(toast.success).mockClear()
    vi.mocked(toast.info).mockClear()
    vi.mocked(toast.dismiss).mockClear()
    sessionStorage.clear()
    localStorage.clear()
    useVersionsStore.getState().clear()
    useSettingsStore.getState().resetPrivatePreferences()
    useCanvasStore.getState().set({
        currentPageId: null,
        selection: [],
        selectionRect: null,
        isBusy: false,
    })
    window.history.replaceState(null, "", "/en")
})

afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
})

describe("background session limit", () => {
    beforeEach(() => {
        state.connected = true
        for (let i = 0; i < sessionStorageModule.MAX_SESSIONS; i++) {
            const id = `D${i}`
            state.docs.set(id, {
                ...sessionStorageModule.createEmptySession(),
                id,
                title: id,
                updatedAt: i,
            })
        }
    })

    it.each([
        ["D0", "D1"],
        ["D1", "D0"],
    ])(
        "keeps current %s and opening %s when they change during the eviction read",
        async (current, opening) => {
            const { result } = renderHook(() => useSessionManager())
            await waitFor(() => expect(result.current.isAvailable).toBe(true))
            const listing = Promise.withResolvers<void>()
            const pending = Promise.withResolvers<void>()
            let lists = 0
            state.onList = async () => {
                if (++lists === 2) await listing.promise
            }
            await act(async () => {
                expect(
                    await result.current.saveCurrentSession({
                        messages: [],
                        xmlSnapshots: [],
                        diagramXml: sampleEditedXml,
                    }),
                ).toBe(true)
            })
            expect(lists).toBe(2)
            await act(async () => {
                await result.current.switchSession(current)
            })
            const open = result.current.whileOpening(
                opening,
                () => pending.promise,
            )
            await act(async () => listing.resolve())
            pending.resolve()
            await open

            expect(state.docs.has(current)).toBe(true)
            expect(state.docs.has(opening)).toBe(true)
            expect(state.docs.has("D2")).toBe(false)
            expect(state.docs.size).toBe(sessionStorageModule.MAX_SESSIONS)
            expect(toast.info).toHaveBeenCalledOnce()
        },
    )

    it("does not spend the same excess twice across overlapping cleanups", async () => {
        const extra = sessionStorageModule.createEmptySession()
        state.docs.set(extra.id, extra)
        const listing = Promise.withResolvers<void>()
        let lists = 0
        state.onList = async () => {
            if (++lists === 2) await listing.promise
        }
        const first = sessionStorageModule.enforceSessionLimit()
        await waitFor(() => expect(lists).toBe(2))
        const second = sessionStorageModule.enforceSessionLimit()
        // Let a competing cleanup run while the first read is blocked.
        await new Promise((resolve) => setTimeout(resolve, 0))
        listing.resolve()
        expect((await Promise.all([first, second])).flat()).toEqual(["D0"])
        expect(state.docs.size).toBe(sessionStorageModule.MAX_SESSIONS)
    })

    it("stops when a manual deletion already made room during the eviction read", async () => {
        const extra = sessionStorageModule.createEmptySession()
        state.docs.set(extra.id, extra)
        let lists = 0
        state.onList = async () => {
            if (++lists === 2) await sessionStorageModule.deleteSession("D4")
        }
        expect(await sessionStorageModule.enforceSessionLimit()).toEqual([])
        expect(state.docs.size).toBe(sessionStorageModule.MAX_SESSIONS)
    })

    it.each(["URL", "switchSession"])(
        "protects a pending %s read before the diagram loads",
        async (via) => {
            const { result, rerender } = renderHook(
                (id: string | null) =>
                    useSessionManager({ initialSessionId: id }),
                { initialProps: null as string | null },
            )
            await waitFor(() => expect(result.current.isAvailable).toBe(true))
            const listing = Promise.withResolvers<void>()
            const loading = Promise.withResolvers<void>()
            state.onList = () => listing.promise
            await act(async () => {
                await result.current.saveCurrentSession({
                    messages: [],
                    xmlSnapshots: [],
                    diagramXml: sampleEditedXml,
                })
            })
            const read = documents.readDocument
            vi.spyOn(documents, "readDocument").mockImplementationOnce(
                async (collection, id) => {
                    await loading.promise
                    return read(collection, id)
                },
            )
            if (via === "URL") rerender("D0")
            else void result.current.switchSession("D0")
            expect(documents.readDocument).toHaveBeenCalledWith(
                "sessions",
                "D0",
            )
            await act(async () => listing.resolve())
            await act(async () => loading.resolve())
            expect(result.current.currentSessionId).toBe("D0")
            expect(state.docs.has("D1")).toBe(false)
        },
    )
})

describe("P04 guest/Web editing, on-demand runtime, and session boundary isolation", () => {
    it("waits for the selected example file before sending the saved AWS answer", async () => {
        const stale = Promise.withResolvers<Response>()
        const aws = Promise.withResolvers<Response>()
        vi.spyOn(globalThis, "fetch")
            .mockReturnValueOnce(stale.promise)
            .mockReturnValueOnce(aws.promise)
        vi.stubGlobal(
            "URL",
            class extends URL {
                static createObjectURL = () => "blob:preview"
                static revokeObjectURL = vi.fn()
            },
        )
        render(
            <LocaleProvider locale="en">
                <DiagramProvider>
                    <ChatEngineProvider>
                        <GuestLobby />
                    </ChatEngineProvider>
                </DiagramProvider>
            </LocaleProvider>,
        )

        fireEvent.click(screen.getByTestId("example-flowchart"))
        fireEvent.click(screen.getByTestId("example-aws"))
        const input = screen.getByRole<HTMLTextAreaElement>("textbox")
        if (input.form) input.form.scrollIntoView = vi.fn()
        const send = screen.getByRole<HTMLButtonElement>("button", {
            name: "Send",
        })
        const prompt = "Replicate this in aws style"
        expect(input.value).toBe(prompt)
        expect(input.disabled).toBe(false)
        expect(send.disabled).toBe(true)
        await act(async () => stale.resolve(new Response("older example")))
        expect(send.disabled).toBe(true)
        fireEvent.click(send)
        fireEvent.keyDown(input, { key: "Enter" })
        expect(state.requireRuntimeCalls).toHaveLength(0)

        fireEvent.change(input, { target: { value: `${prompt} with labels` } })
        await act(async () => aws.resolve(new Response("AWS image")))
        expect(input.value).toBe(`${prompt} with labels`)
        expect(screen.getByTitle("architecture.png")).toBeTruthy()
        fireEvent.change(input, { target: { value: prompt } })
        expect(send.disabled).toBe(false)
        fireEvent.click(send)
        await waitFor(() =>
            expect(screen.getByRole("status").textContent).toContain("EC2"),
        )
        expect(state.requireRuntimeCalls).toHaveLength(0)
    })

    it("opens guest workspace on Web without login and preserves mounted editor across cancelled sign-in", () => {
        const mockSession = createMockSession({
            identity: { status: "signed-out" },
            runtime: { status: "disconnected" },
            busy: "none",
            issue: null,
            pendingRevocation: false,
            revoked: false,
            view: null,
            webView: null,
        }) as any

        const view = render(
            <RemoteDrawingWorkspace
                session={mockSession}
                snapshot={mockSession.getSnapshot()}
                android={false}
                language="en"
            >
                <StatefulChild />
            </RemoteDrawingWorkspace>,
        )

        const token = screen.getByTestId("workspace-child").textContent
        expect(token).toBeTruthy()

        // Guest starts sign-in then cancels: editor stays mounted with exact same state
        view.rerender(
            <RemoteDrawingWorkspace
                session={mockSession}
                snapshot={{
                    ...mockSession.getSnapshot(),
                    busy: "sign-in",
                }}
                android={false}
                language="en"
            >
                <StatefulChild />
            </RemoteDrawingWorkspace>,
        )
        expect(screen.getByTestId("workspace-child").textContent).toBe(token)

        view.rerender(
            <RemoteDrawingWorkspace
                session={mockSession}
                snapshot={{
                    ...mockSession.getSnapshot(),
                    busy: "none",
                }}
                android={false}
                language="en"
            >
                <StatefulChild />
            </RemoteDrawingWorkspace>,
        )
        expect(screen.getByTestId("workspace-child").textContent).toBe(token)
    })

    it("loads a public ?sample= diagram directly in guest mode, gates AI on demand, and preserves edits on cancel", async () => {
        state.shell = Object.assign(new EventTarget(), {
            ready: true,
            ownerDocument: document,
            scope: null,
            getSlotState: () => null,
            requireRuntime: () => state.requireRuntimeResult,
        })
        state.query = "sample=flowchart"
        window.history.replaceState(null, "", "/en?sample=flowchart")

        render(
            <LocaleProvider locale="en">
                <DiagramProvider>
                    <ChatEngineProvider>
                        <Harness />
                    </ChatEngineProvider>
                </DiagramProvider>
            </LocaleProvider>,
        )

        await waitFor(() =>
            expect(screen.getByTestId("chart-xml").textContent).toContain(
                "Lamp doesn't work",
            ),
        )
        expect(window.location.search).toBe("")
        expect(state.writes).toHaveLength(0)

        // Guest edits the canvas and types an AI prompt
        act(() => {
            state.diagram?.loadDiagram(sampleEditedXml, true)
        })
        const input = screen.getByLabelText("Prompt") as HTMLInputElement
        fireEvent.change(input, { target: { value: "Add a retry branch" } })

        await waitFor(() => {
            const draft = readGuestDraft()
            expect(draft?.xml).toContain("Edited Guest Node")
            expect(draft?.prompt).toBe("Add a retry branch")
        })

        // Triggering AI calls requireNimiRuntime on demand and preserves work on cancel
        await act(async () => {
            fireEvent.click(screen.getByRole("button", { name: "Send" }))
        })
        expect(state.requireRuntimeCalls).toHaveLength(1)
        expect(state.requireRuntimeCalls[0]).toMatchObject({
            action: "ai",
            slotId: "main",
        })
        expect(input.value).toBe("Add a retry branch")
        expect(screen.getByTestId("chart-xml").textContent).toContain(
            "Edited Guest Node",
        )
        expect(state.writes).toHaveLength(0)
    })

    it("does NOT auto-upload guest draft on sign-in, and imports it as Version 1 only on explicit user choice", async () => {
        writeGuestDraft({
            xml: sampleEditedXml,
            title: "Guest Flowchart",
            prompt: "Add monitoring step",
        })

        // Now user signs in and connects to Nimi
        state.signedIn = true
        state.connected = true
        state.signal = new AbortController().signal

        render(
            <LocaleProvider locale="en">
                <DiagramProvider>
                    <ChatEngineProvider>
                        <Harness />
                    </ChatEngineProvider>
                </DiagramProvider>
            </LocaleProvider>,
        )

        await waitFor(() =>
            expect(screen.getByTestId("draft-pending").textContent).toBe(
                "Guest Flowchart",
            ),
        )
        // Must NOT auto-upload before explicit user confirmation
        expect(state.writes).toHaveLength(0)
        expect(readGuestDraft()).not.toBeNull()

        // Explicit user choice: "Send to workspace"
        await act(async () => {
            fireEvent.click(
                screen.getByRole("button", { name: "Send to workspace" }),
            )
        })

        await waitFor(() => expect(state.writes).toHaveLength(1))
        expect(state.writes[0].diagramXml).toContain("Edited Guest Node")
        expect(state.writes[0].title).toBe("Guest Flowchart")
        expect(readGuestDraft()).toBeNull()
        // Prompt restored in composer without auto-submitting
        expect(
            (screen.getByLabelText("Prompt") as HTMLInputElement).value,
        ).toBe("Add monitoring step")
        // Base Version 1 recorded for version comparison after subsequent AI edits
        expect(useVersionsStore.getState().versions).toHaveLength(1)
        expect(useVersionsStore.getState().versions[0].xml).toContain(
            "Edited Guest Node",
        )
    })

    it("isolates and clears private workspace state on revocation, unexpected sign-out, and manual sign-out while preserving transient disconnects", () => {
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
        const connectedSnapshot = {
            identity,
            runtime: { status: "connected" as const, scope: scope1 },
            busy: "none" as const,
            issue: null,
            pendingRevocation: false,
            revoked: false,
            view: { viewKey: "web-1-1", scope: scope1 },
        } as any
        const mockSession = createMockSession(connectedSnapshot) as any

        // Seed private account state in stores + URL
        window.history.replaceState(null, "", "/en?session=private-session-1")
        useVersionsStore.getState().addVersion({
            xml: sampleEditedXml,
            turnIndex: 0,
            summary: {
                shapesAdded: 1,
                shapesRemoved: 0,
                shapesChanged: 0,
                edgesAdded: 0,
                edgesRemoved: 0,
                edgesChanged: 0,
            },
            touchedIds: ["2"],
            svg: "",
        })
        useSettingsStore.setState({
            customSystemMessage: "Account A private system prompt",
            maxOutputTokens: "4096",
        })
        useCanvasStore.getState().set({
            selection: [{ id: "2", label: "Secret Node", isEdge: false }],
        })

        const view = render(
            <RemoteDrawingWorkspace
                session={mockSession}
                snapshot={connectedSnapshot}
                android={false}
                language="en"
            >
                <StatefulChild />
            </RemoteDrawingWorkspace>,
        )
        const token = screen.getByTestId("workspace-child").textContent

        // Transient disconnect (retained: true via view.viewKey): preserve mounted view & state
        view.rerender(
            <RemoteDrawingWorkspace
                session={mockSession}
                snapshot={{
                    ...connectedSnapshot,
                    runtime: { status: "recovering" as const },
                    view: { viewKey: "web-1-1", scope: null },
                }}
                android={false}
                language="en"
            >
                <StatefulChild />
            </RemoteDrawingWorkspace>,
        )
        expect(screen.getByTestId("workspace-child").textContent).toBe(token)
        expect(useVersionsStore.getState().versions).toHaveLength(1)
        expect(useCanvasStore.getState().selection).toHaveLength(1)
        expect(useSettingsStore.getState().customSystemMessage).toBe(
            "Account A private system prompt",
        )

        // Real invalidation: source paused (even if pendingRevocation is false)
        view.rerender(
            <RemoteDrawingWorkspace
                session={mockSession}
                snapshot={{
                    ...connectedSnapshot,
                    runtime: { status: "unavailable" as const },
                    view: null,
                    webView: null,
                    revoked: true,
                    issue: {
                        area: "runtime",
                        message: "Paused",
                        reasonCode: "RUNTIME_CLIENT_SOURCE_PAUSED",
                    },
                }}
                android={false}
                language="en"
            >
                <StatefulChild />
            </RemoteDrawingWorkspace>,
        )
        expect(screen.queryByTestId("workspace-child")).toBeNull()
        expect(useVersionsStore.getState().versions).toHaveLength(0)
        expect(useSettingsStore.getState().customSystemMessage).toBe("")
        expect(useCanvasStore.getState().selection).toHaveLength(0)
        expect(window.location.search).toBe("")
    })

    it("mounts fresh clean guest workspace after manual sign-out without leaking private state", () => {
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
        const connectedSnapshot = {
            identity,
            runtime: { status: "connected" as const, scope: scope1 },
            busy: "none" as const,
            issue: null,
            pendingRevocation: false,
            revoked: false,
            view: { viewKey: "web-1-1", scope: scope1 },
        } as any
        const mockSession = createMockSession(connectedSnapshot) as any

        const view = render(
            <RemoteDrawingWorkspace
                session={mockSession}
                snapshot={connectedSnapshot}
                android={false}
                language="en"
            >
                <StatefulChild />
            </RemoteDrawingWorkspace>,
        )
        const privateToken = screen.getByTestId("workspace-child").textContent

        useVersionsStore.getState().addVersion({
            xml: sampleEditedXml,
            turnIndex: 0,
            summary: {
                shapesAdded: 1,
                shapesRemoved: 0,
                shapesChanged: 0,
                edgesAdded: 0,
                edgesRemoved: 0,
                edgesChanged: 0,
            },
            touchedIds: ["2"],
            svg: "",
        })
        useSettingsStore.setState({
            customSystemMessage: "Private instruction",
        })

        // Clean manual sign-out
        view.rerender(
            <RemoteDrawingWorkspace
                session={mockSession}
                snapshot={{
                    identity: { status: "signed-out" as const },
                    runtime: {
                        status: "disconnected" as const,
                        reason: "signed-out" as const,
                    },
                    busy: "none" as const,
                    issue: null,
                    pendingRevocation: false,
                    revoked: false,
                    view: null,
                    webView: null,
                }}
                android={false}
                language="en"
            >
                <StatefulChild />
            </RemoteDrawingWorkspace>,
        )

        // Fresh guest workspace mounted with new instance and zero private state
        const guestToken = screen.getByTestId("workspace-child").textContent
        expect(guestToken).toBeTruthy()
        expect(guestToken).not.toBe(privateToken)
        expect(useVersionsStore.getState().versions).toHaveLength(0)
        expect(useSettingsStore.getState().customSystemMessage).toBe("")
    })

    it("isolates Desktop home-managed session immediately when session becomes invalid", async () => {
        const scope1 = {
            viewKey: "desktop-1",
            signal: new AbortController().signal,
            client: {},
        }
        const desktopSession = createMockSession(
            {
                identity: {
                    status: "signed-in" as const,
                    user: { displayName: "Desktop User" },
                    viewKey: "id-desktop",
                    signal: new AbortController().signal,
                },
                runtime: { status: "connected" as const, scope: scope1 },
                busy: "none" as const,
                issue: null,
                pendingRevocation: false,
                revoked: false,
                view: { viewKey: scope1.viewKey, scope: scope1 },
            },
            "home-managed",
        )
        state.desktopSession = desktopSession

        render(
            <NimiSessionBoundary>
                <StatefulChild />
            </NimiSessionBoundary>,
        )

        await waitFor(() =>
            expect(screen.getByTestId("workspace-child")).toBeTruthy(),
        )
        useVersionsStore.getState().addVersion({
            xml: sampleEditedXml,
            turnIndex: 0,
            summary: {
                shapesAdded: 1,
                shapesRemoved: 0,
                shapesChanged: 0,
                edgesAdded: 0,
                edgesRemoved: 0,
                edgesChanged: 0,
            },
            touchedIds: ["2"],
            svg: "",
        })
        useSettingsStore.setState({
            customSystemMessage: "Desktop private prompt",
        })

        // Desktop session invalidated (e.g. Home signed out / revoked)
        act(() => {
            desktopSession.emit({
                identity: { status: "signed-out" as const },
                runtime: { status: "unavailable" as const },
                busy: "none" as const,
                issue: {
                    area: "runtime",
                    message: "Signed out",
                    reasonCode: "RUNTIME_CLIENT_CONTEXT_INVALID",
                },
                pendingRevocation: false,
                revoked: true,
                view: null,
                webView: null,
            })
        })

        await waitFor(() =>
            expect(screen.queryByTestId("workspace-child")).toBeNull(),
        )
        expect(useVersionsStore.getState().versions).toHaveLength(0)
        expect(useSettingsStore.getState().customSystemMessage).toBe("")
    })

    it("keeps guest draft intact when transfer save fails (returns false) and clears it only after retry succeeds", async () => {
        const originalDraft = writeGuestDraft({
            xml: sampleEditedXml,
            title: "Guest Flowchart",
            prompt: "Add retry monitoring",
        })
        expect(originalDraft).not.toBeNull()

        state.signedIn = true
        state.connected = true
        state.signal = new AbortController().signal

        render(
            <LocaleProvider locale="en">
                <DiagramProvider workspaceMode="private">
                    <ChatEngineProvider>
                        <Harness />
                    </ChatEngineProvider>
                </DiagramProvider>
            </LocaleProvider>,
        )

        await waitFor(() =>
            expect(screen.getByTestId("draft-pending").textContent).toBe(
                "Guest Flowchart",
            ),
        )

        // First transfer attempt fails (writeDocument throws -> saveSession returns false)
        state.writeError = new Error("Storage write failed")
        await act(async () => {
            fireEvent.click(
                screen.getByRole("button", { name: "Send to workspace" }),
            )
        })

        expect(state.writes).toHaveLength(0)
        // Draft MUST stay intact in storage and in pendingGuestDraft for retry or download
        expect(readGuestDraft()).toEqual(originalDraft)
        expect(state.engine?.pendingGuestDraft).toEqual(originalDraft)
        expect(screen.getByTestId("draft-error").textContent).toContain(
            "Could not save your draft",
        )
        expect(toast.error).toHaveBeenCalledWith(
            expect.stringContaining("Could not save your draft"),
            { id: "guest-draft-import-failed" },
        )
        // Workspace canvas/versions must NOT be mutated on failed transfer
        expect(useVersionsStore.getState().versions).toHaveLength(0)
        expect(screen.getByTestId("chart-xml").textContent).toBe("")

        // Retry succeeds once storage recovers
        state.writeError = null
        await act(async () => {
            fireEvent.click(
                screen.getByRole("button", { name: "Send to workspace" }),
            )
        })

        await waitFor(() => expect(state.writes).toHaveLength(1))
        expect(state.writes[0].diagramXml).toContain("Edited Guest Node")
        expect(state.writes[0].title).toBe("Guest Flowchart")
        expect(readGuestDraft()).toBeNull()
        expect(state.engine?.pendingGuestDraft).toBeNull()
        expect(screen.getByTestId("draft-error").textContent).toBe("")
        expect(useVersionsStore.getState().versions).toHaveLength(1)
        expect(
            (screen.getByLabelText("Prompt") as HTMLInputElement).value,
        ).toBe("Add retry monitoring")
    })

    it("keeps guest draft intact when saveSession rejects, when runtime is unavailable, or when scope aborts before save confirms", async () => {
        const originalDraft = writeGuestDraft({
            xml: sampleEditedXml,
            title: "Resilient Draft",
            prompt: "Keep on failure",
        })
        expect(originalDraft).not.toBeNull()

        state.signedIn = true
        state.connected = true
        const controller = new AbortController()
        state.signal = controller.signal

        render(
            <LocaleProvider locale="en">
                <DiagramProvider workspaceMode="private">
                    <ChatEngineProvider>
                        <Harness />
                    </ChatEngineProvider>
                </DiagramProvider>
            </LocaleProvider>,
        )

        await waitFor(() =>
            expect(screen.getByTestId("draft-pending").textContent).toBe(
                "Resilient Draft",
            ),
        )

        // 1) saveSession itself throws/rejects before persistence is confirmed
        vi.spyOn(sessionStorageModule, "saveSession").mockRejectedValueOnce(
            new Error("Unexpected storage rejection"),
        )
        await act(async () => {
            fireEvent.click(
                screen.getByRole("button", { name: "Send to workspace" }),
            )
        })

        expect(readGuestDraft()).toEqual(originalDraft)
        expect(state.engine?.pendingGuestDraft).toEqual(originalDraft)
        expect(screen.getByTestId("draft-error").textContent).toContain(
            "Could not save your draft",
        )
        expect(toast.error).toHaveBeenCalled()

        // 2) requireDrawingRuntime returns null while mounted (e.g. shell not ready & runtime disconnected)
        vi.mocked(toast.error).mockClear()
        state.connected = false
        state.shell = null
        await act(async () => {
            fireEvent.click(
                screen.getByRole("button", { name: "Send to workspace" }),
            )
        })

        expect(readGuestDraft()).toEqual(originalDraft)
        expect(state.engine?.pendingGuestDraft).toEqual(originalDraft)
        expect(screen.getByTestId("draft-error").textContent).toContain(
            "Could not save your draft",
        )
        expect(toast.error).toHaveBeenCalled()

        // 3) Aborted scope returned from requireNimiRuntime exits cleanly without toast/state mutations
        vi.mocked(toast.error).mockClear()
        state.connected = true
        controller.abort()
        state.shell = Object.assign(new EventTarget(), {
            ready: true,
            ownerDocument: document,
            scope: { signal: controller.signal },
            getSlotState: () => null,
            requireRuntime: () => ({
                ok: true,
                scope: { signal: controller.signal },
            }),
        })
        state.requireRuntimeResult = {
            ok: true,
            scope: { signal: controller.signal },
        }

        await act(async () => {
            fireEvent.click(
                screen.getByRole("button", { name: "Send to workspace" }),
            )
        })

        expect(readGuestDraft()).toEqual(originalDraft)
        expect(state.engine?.pendingGuestDraft).toEqual(originalDraft)
        expect(toast.error).not.toHaveBeenCalled()

        // 4) Recover fresh scope and retry: transfer confirms and clears guest draft
        const freshController = new AbortController()
        state.signal = freshController.signal
        state.shell = null
        await act(async () => {
            fireEvent.click(
                screen.getByRole("button", { name: "Send to workspace" }),
            )
        })

        await waitFor(() => expect(readGuestDraft()).toBeNull())
        expect(state.engine?.pendingGuestDraft).toBeNull()
        expect(screen.getByTestId("chart-xml").textContent).toContain(
            "Edited Guest Node",
        )
    })

    it("completes guest draft import cleanly even if refreshSessions/enforceSessionLimit throws after writeDocument succeeds", async () => {
        writeGuestDraft({
            xml: sampleEditedXml,
            title: "Post-Write Refresh Fault",
            prompt: "Keep prompt",
        })

        state.signedIn = true
        state.connected = true
        state.signal = new AbortController().signal

        render(
            <LocaleProvider locale="en">
                <DiagramProvider workspaceMode="private">
                    <ChatEngineProvider>
                        <Harness />
                    </ChatEngineProvider>
                </DiagramProvider>
            </LocaleProvider>,
        )

        await waitFor(() =>
            expect(screen.getByTestId("draft-pending").textContent).toBe(
                "Post-Write Refresh Fault",
            ),
        )

        const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
        state.listError = new Error("Transient list RPC timeout")
        await act(async () => {
            fireEvent.click(
                screen.getByRole("button", { name: "Send to workspace" }),
            )
        })
        warn.mockRestore()

        expect(state.writes).toHaveLength(1)
        const savedId = state.writes[0].id
        expect(state.engine?.currentSessionId).toBe(savedId)
        expect(readGuestDraft()).toBeNull()
        expect(state.engine?.pendingGuestDraft).toBeNull()
        expect(screen.getByTestId("draft-error").textContent).toBe("")
        expect(toast.error).not.toHaveBeenCalled()
        expect(screen.getByTestId("chart-xml").textContent).toContain(
            "Edited Guest Node",
        )
        expect(useVersionsStore.getState().versions).toHaveLength(1)
    })

    it("cancels pending pre-import debounced and visibilitychange autosaves so they cannot clobber the imported session", async () => {
        writeGuestDraft({
            xml: sampleEditedXml,
            title: "Imported Guest Flowchart",
            prompt: "Keep imported",
        })

        state.signedIn = true
        state.connected = true
        state.signal = new AbortController().signal

        render(
            <LocaleProvider locale="en">
                <DiagramProvider workspaceMode="private">
                    <ChatEngineProvider>
                        <Harness />
                    </ChatEngineProvider>
                </DiagramProvider>
            </LocaleProvider>,
        )

        await waitFor(() =>
            expect(screen.getByTestId("draft-pending").textContent).toBe(
                "Imported Guest Flowchart",
            ),
        )

        // Pre-import edit on the blank private canvas schedules a debounced autosave and triggers visibilitychange
        act(() => {
            state.diagram?.loadDiagram(privateSecretXml, true)
        })
        await waitFor(() =>
            expect(screen.getByTestId("chart-xml").textContent).toContain(
                "Private Account Secret Node",
            ),
        )

        // Hold any write so visibilitychange and import overlap in-flight
        const releases: Array<() => void> = []
        state.onWrite = () =>
            new Promise<void>((resolve) => {
                releases.push(resolve)
            })

        Object.defineProperty(document, "visibilityState", {
            configurable: true,
            value: "hidden",
        })
        act(() => {
            document.dispatchEvent(new Event("visibilitychange"))
        })

        let importPromise: Promise<void> | undefined
        act(() => {
            importPromise = state.engine?.importGuestDraft()
        })

        // Release all queued writes cleanly
        await act(async () => {
            for (let i = 0; i < 6; i++) {
                while (releases.length > 0) {
                    releases.shift()?.()
                }
                await new Promise((r) => setTimeout(r, 10))
            }
            await importPromise
        })

        // Restore visibilityState
        Object.defineProperty(document, "visibilityState", {
            configurable: true,
            value: "visible",
        })

        const importedId = state.engine?.currentSessionId
        expect(importedId).toBeTruthy()
        if (!importedId) {
            throw new Error("Expected imported session id")
        }
        expect(state.docs.get(importedId)?.diagramXml).toContain(
            "Edited Guest Node",
        )
        expect(state.docs.get(importedId)?.title).toBe(
            "Imported Guest Flowchart",
        )
        expect(readGuestDraft()).toBeNull()
    })

    it("does not pollute Zustand stores or show late error toasts when unmounted or signed out mid-import", async () => {
        const identity = {
            status: "signed-in" as const,
            user: { displayName: "Alice", accountId: "acc-1" },
            viewKey: "id-1",
            signal: new AbortController().signal,
        }
        const scopeController = new AbortController()
        const scope1 = {
            viewKey: "conn-1",
            signal: scopeController.signal,
            client: {},
        }
        const connectedSnapshot = {
            identity,
            runtime: { status: "connected" as const, scope: scope1 },
            busy: "none" as const,
            issue: null,
            pendingRevocation: false,
            revoked: false,
            view: { viewKey: "web-1-1", scope: scope1 },
        } as any
        const mockSession = createMockSession(connectedSnapshot) as any

        // Subcase A: writeDocument succeeds right as user signs out / revokes mid-import
        writeGuestDraft({
            xml: sampleEditedXml,
            title: "Mid-Unmount Draft",
            prompt: "Should not leak into stores",
        })
        state.signedIn = true
        state.connected = true
        state.signal = scopeController.signal

        let releaseWrite!: () => void
        state.onWrite = () =>
            new Promise<void>((resolve) => {
                releaseWrite = resolve
            })

        const view = render(
            <LocaleProvider locale="en">
                <RemoteDrawingWorkspace
                    session={mockSession}
                    snapshot={connectedSnapshot}
                    android={false}
                    language="en"
                >
                    <ChatEngineProvider>
                        <Harness />
                    </ChatEngineProvider>
                </RemoteDrawingWorkspace>
            </LocaleProvider>,
        )

        await waitFor(() =>
            expect(screen.getByTestId("draft-pending").textContent).toBe(
                "Mid-Unmount Draft",
            ),
        )

        let importPromise: Promise<void> | undefined
        act(() => {
            importPromise = state.engine?.importGuestDraft()
        })
        await waitFor(() => expect(releaseWrite).toBeTypeOf("function"))

        // Revocation unmounts private workspace and runs resetPrivateWorkspaceState()
        scopeController.abort()
        state.connected = false
        view.rerender(
            <LocaleProvider locale="en">
                <RemoteDrawingWorkspace
                    session={mockSession}
                    snapshot={{
                        ...connectedSnapshot,
                        runtime: { status: "unavailable" as const },
                        view: null,
                        webView: null,
                        revoked: true,
                        pendingRevocation: true,
                    }}
                    android={false}
                    language="en"
                >
                    <ChatEngineProvider>
                        <Harness />
                    </ChatEngineProvider>
                </RemoteDrawingWorkspace>
            </LocaleProvider>,
        )
        expect(useVersionsStore.getState().versions).toHaveLength(0)
        expect(useUiStore.getState().heroDismissed).toBe(false)

        // Late write completion resolves after unmount
        await act(async () => {
            releaseWrite()
            await importPromise
        })

        // Persisted draft was cleared, AND global Zustand stores remain completely clean
        expect(readGuestDraft()).toBeNull()
        expect(useVersionsStore.getState().versions).toHaveLength(0)
        expect(useUiStore.getState().heroDismissed).toBe(false)
        expect(toast.error).not.toHaveBeenCalled()

        // Subcase B: write fails mid-unmount -> guest draft stays intact, NO late toast or store mutations
        view.unmount()
        const failedDraft = writeGuestDraft({
            xml: sampleEditedXml2,
            title: "Failed Mid-Unmount Draft",
            prompt: "",
        })
        const scopeController2 = new AbortController()
        state.signedIn = true
        state.connected = true
        state.signal = scopeController2.signal
        let releaseFailedWrite!: () => void
        state.onWrite = () =>
            new Promise<void>((resolve) => {
                releaseFailedWrite = resolve
            })
        state.writeError = new Error("Aborted on sign-out")

        const view2 = render(
            <LocaleProvider locale="en">
                <DiagramProvider workspaceMode="private">
                    <ChatEngineProvider>
                        <Harness />
                    </ChatEngineProvider>
                </DiagramProvider>
            </LocaleProvider>,
        )

        await waitFor(() =>
            expect(screen.getByTestId("draft-pending").textContent).toBe(
                "Failed Mid-Unmount Draft",
            ),
        )
        let failedImportPromise: Promise<void> | undefined
        act(() => {
            failedImportPromise = state.engine?.importGuestDraft()
        })
        await waitFor(() => expect(releaseFailedWrite).toBeTypeOf("function"))

        scopeController2.abort()
        view2.unmount()
        await act(async () => {
            releaseFailedWrite()
            await failedImportPromise
        })

        expect(readGuestDraft()).toEqual(failedDraft)
        expect(useVersionsStore.getState().versions).toHaveLength(0)
        expect(useUiStore.getState().heroDismissed).toBe(false)
        expect(toast.error).not.toHaveBeenCalled()
    })

    it("prompts explicit transfer for an offline draft even when ?session=existing-1 is in the URL without overwriting existing-1", async () => {
        const existingSession = {
            id: "existing-1",
            title: "Existing PC Session",
            createdAt: 1000,
            updatedAt: 1000,
            messages: [
                {
                    id: "m-existing",
                    role: "user",
                    parts: [{ type: "text", text: "Existing prompt" }],
                },
            ],
            xmlSnapshots: [],
            diagramXml: privateSecretXml,
            versions: [],
        }
        state.docs.set("existing-1", structuredClone(existingSession))
        state.query = "session=existing-1"
        window.history.replaceState(null, "", "/en?session=existing-1")

        const identity = {
            status: "signed-in" as const,
            user: { displayName: "Alice", accountId: "acc-1" },
            viewKey: "id-1",
            signal: new AbortController().signal,
        }
        const disconnectedSnapshot = {
            identity,
            runtime: { status: "disconnected" as const },
            busy: "none" as const,
            issue: null,
            pendingRevocation: false,
            revoked: false,
            view: null,
            webView: null,
        } as any
        const mockSession = createMockSession(disconnectedSnapshot) as any

        // User refreshes /en?session=existing-1 while PC is offline and edits offline
        state.signedIn = true
        state.connected = false
        const view = render(
            <LocaleProvider locale="en">
                <RemoteDrawingWorkspace
                    session={mockSession}
                    snapshot={disconnectedSnapshot}
                    android={false}
                    language="en"
                >
                    <ChatEngineProvider>
                        <Harness />
                    </ChatEngineProvider>
                </RemoteDrawingWorkspace>
            </LocaleProvider>,
        )

        await waitFor(() => expect(state.engine?.isRestored).toBe(true))
        act(() => {
            state.diagram?.loadDiagram(sampleEditedXml, true)
        })
        await waitFor(() =>
            expect(readGuestDraft()?.xml).toContain("Edited Guest Node"),
        )

        // PC reconnects with ?session=existing-1 still in URL
        const scope1 = {
            viewKey: "conn-1",
            signal: new AbortController().signal,
            client: {},
        }
        state.connected = true
        state.signal = scope1.signal
        view.rerender(
            <LocaleProvider locale="en">
                <RemoteDrawingWorkspace
                    session={mockSession}
                    snapshot={
                        {
                            identity,
                            runtime: {
                                status: "connected" as const,
                                scope: scope1,
                            },
                            busy: "none" as const,
                            issue: null,
                            pendingRevocation: false,
                            revoked: false,
                            view: { viewKey: "web-1-1", scope: scope1 },
                        } as any
                    }
                    android={false}
                    language="en"
                >
                    <ChatEngineProvider>
                        <Harness />
                    </ChatEngineProvider>
                </RemoteDrawingWorkspace>
            </LocaleProvider>,
        )

        // Existing session loads AND offline draft is still offered for explicit transfer
        await waitFor(() => {
            expect(state.engine?.currentSessionId).toBe("existing-1")
            expect(state.engine?.pendingGuestDraft?.xml).toContain(
                "Edited Guest Node",
            )
        })
        expect(state.writes).toHaveLength(0)

        // User sends offline draft: creates a brand-new session without overwriting existing-1
        await act(async () => {
            fireEvent.click(
                screen.getByRole("button", { name: "Send to workspace" }),
            )
        })
        await waitFor(() => expect(state.writes).toHaveLength(1))
        const importedId = state.writes[0].id
        expect(importedId).not.toBe("existing-1")
        expect(state.docs.get("existing-1")).toEqual(existingSession)
        expect(state.docs.get(importedId)?.diagramXml).toContain(
            "Edited Guest Node",
        )
        expect(readGuestDraft()).toBeNull()
        expect(state.engine?.pendingGuestDraft).toBeNull()
    })

    it("does not clobber a session navigated to via Back/Forward while guest draft import is in flight", async () => {
        const sessionB = {
            id: "session-B",
            title: "Session B",
            createdAt: 1000,
            updatedAt: 1000,
            messages: [
                {
                    id: "m-b",
                    role: "user",
                    parts: [{ type: "text", text: "Show Session B" }],
                },
            ],
            xmlSnapshots: [],
            diagramXml: privateSecretXml,
            versions: [
                {
                    id: "ver-b",
                    number: 1,
                    xml: privateSecretXml,
                    turnIndex: 0,
                    summary: {
                        shapesAdded: 1,
                        shapesRemoved: 0,
                        shapesChanged: 0,
                        edgesAdded: 0,
                        edgesRemoved: 0,
                        edgesChanged: 0,
                    },
                    touchedIds: ["2"],
                    svg: "",
                    onCanvas: true,
                },
            ],
        }
        state.docs.set("session-B", structuredClone(sessionB))
        writeGuestDraft({
            xml: sampleEditedXml,
            title: "Background Guest Import",
            prompt: "Guest prompt",
        })

        state.signedIn = true
        state.connected = true
        state.signal = new AbortController().signal

        const view = render(
            <LocaleProvider locale="en">
                <DiagramProvider workspaceMode="private">
                    <ChatEngineProvider>
                        <Harness />
                    </ChatEngineProvider>
                </DiagramProvider>
            </LocaleProvider>,
        )

        await waitFor(() =>
            expect(screen.getByTestId("draft-pending").textContent).toBe(
                "Background Guest Import",
            ),
        )

        // Pause writeDocument so we can simulate Back/Forward navigation mid-import
        let releaseWrite!: () => void
        state.onWrite = () =>
            new Promise<void>((resolve) => {
                releaseWrite = resolve
            })

        let importPromise: Promise<void> | undefined
        act(() => {
            importPromise = state.engine?.importGuestDraft()
        })
        await waitFor(() => expect(releaseWrite).toBeTypeOf("function"))

        // Browser Back/Forward navigates URL to ?session=session-B while import write is in flight
        state.query = "session=session-B"
        window.history.replaceState(null, "", "/en?session=session-B")
        view.rerender(
            <LocaleProvider locale="en">
                <DiagramProvider workspaceMode="private">
                    <ChatEngineProvider>
                        <Harness />
                    </ChatEngineProvider>
                </DiagramProvider>
            </LocaleProvider>,
        )

        await waitFor(() => {
            expect(state.engine?.currentSessionId).toBe("session-B")
            expect(screen.getByTestId("chart-xml").textContent).toContain(
                "Private Account Secret Node",
            )
        })

        // Now import write finishes in background
        await act(async () => {
            releaseWrite()
            await importPromise
        })

        // Imported draft is persisted in storage and guest draft is cleared/dismissed...
        expect(state.docs.size).toBe(2)
        expect(state.writes).toHaveLength(1)
        expect(state.writes[0].diagramXml).toContain("Edited Guest Node")
        expect(readGuestDraft()).toBeNull()
        expect(state.engine?.pendingGuestDraft).toBeNull()

        // ...AND navigated-to session-B on screen is NOT clobbered!
        expect(state.engine?.currentSessionId).toBe("session-B")
        expect(screen.getByTestId("chart-xml").textContent).toContain(
            "Private Account Secret Node",
        )
        expect(screen.getByTestId("chart-xml").textContent).not.toContain(
            "Edited Guest Node",
        )
        expect(useVersionsStore.getState().versions[0]?.id).toBe("ver-b")
    })

    it("does not clear a newer modified guest draft if storage changed while transfer save was in flight", async () => {
        writeGuestDraft({
            xml: sampleEditedXml,
            title: "Draft A",
            prompt: "Prompt A",
        })

        state.signedIn = true
        state.connected = true
        state.signal = new AbortController().signal

        render(
            <LocaleProvider locale="en">
                <DiagramProvider workspaceMode="private">
                    <ChatEngineProvider>
                        <Harness />
                    </ChatEngineProvider>
                </DiagramProvider>
            </LocaleProvider>,
        )

        await waitFor(() =>
            expect(screen.getByTestId("draft-pending").textContent).toBe(
                "Draft A",
            ),
        )

        // While writeDocument is awaiting, a newer draft replaces the stored entry
        let releaseWrite!: () => void
        state.onWrite = () =>
            new Promise<void>((resolve) => {
                releaseWrite = resolve
            })

        let importPromise: Promise<void> | undefined
        act(() => {
            importPromise = state.engine?.importGuestDraft()
        })

        await waitFor(() => expect(releaseWrite).toBeTypeOf("function"))
        const newerDraft = {
            id: "newer-draft-id",
            xml: sampleEditedXml2,
            title: "Draft B",
            prompt: "Prompt B",
            updatedAt: Date.now() + 5000,
        }
        sessionStorage.setItem(
            "next-ai-draw-io:guest-draft:v1",
            JSON.stringify(newerDraft),
        )

        await act(async () => {
            releaseWrite()
            await importPromise
        })

        expect(state.writes).toHaveLength(1)
        expect(state.writes[0].title).toBe("Draft A")
        // Newer Draft B must NOT be deleted by Draft A's completion
        expect(readGuestDraft()).toEqual(newerDraft)
        expect(state.engine?.pendingGuestDraft).toEqual(newerDraft)
    })

    it("persists edits while signed in with PC disconnected, restores on reload, and offers explicit transfer once PC connects", async () => {
        const identity = {
            status: "signed-in" as const,
            user: { displayName: "Alice", accountId: "acc-1" },
            viewKey: "id-1",
            signal: new AbortController().signal,
        }
        const disconnectedSignedInSnapshot = {
            identity,
            runtime: { status: "disconnected" as const },
            busy: "none" as const,
            issue: null,
            pendingRevocation: false,
            revoked: false,
            view: null,
            webView: null,
        } as any
        const mockSession = createMockSession(
            disconnectedSignedInSnapshot,
        ) as any

        // Signed in on Web, but PC runtime is NOT connected yet
        state.signedIn = true
        state.connected = false

        const firstView = render(
            <LocaleProvider locale="en">
                <RemoteDrawingWorkspace
                    session={mockSession}
                    snapshot={disconnectedSignedInSnapshot}
                    android={false}
                    language="en"
                >
                    <ChatEngineProvider>
                        <Harness />
                    </ChatEngineProvider>
                </RemoteDrawingWorkspace>
            </LocaleProvider>,
        )

        await waitFor(() => expect(state.engine?.isRestored).toBe(true))

        // Edit canvas and composer while signed-in + PC-disconnected
        act(() => {
            state.diagram?.loadDiagram(sampleEditedXml, true)
        })
        fireEvent.change(screen.getByLabelText("Prompt"), {
            target: { value: "Offline signed-in prompt" },
        })

        await waitFor(() => {
            const draft = readGuestDraft()
            expect(draft?.xml).toContain("Edited Guest Node")
            expect(draft?.prompt).toBe("Offline signed-in prompt")
        })
        expect(state.writes).toHaveLength(0)

        // Simulate reload while still signed-in and PC disconnected
        firstView.unmount()

        const reloadedView = render(
            <LocaleProvider locale="en">
                <RemoteDrawingWorkspace
                    session={mockSession}
                    snapshot={disconnectedSignedInSnapshot}
                    android={false}
                    language="en"
                >
                    <ChatEngineProvider>
                        <Harness />
                    </ChatEngineProvider>
                </RemoteDrawingWorkspace>
            </LocaleProvider>,
        )

        await waitFor(() =>
            expect(screen.getByTestId("chart-xml").textContent).toContain(
                "Edited Guest Node",
            ),
        )
        expect(
            (screen.getByLabelText("Prompt") as HTMLInputElement).value,
        ).toBe("Offline signed-in prompt")

        // Edit further while still offline
        act(() => {
            state.diagram?.loadDiagram(sampleEditedXml2, true)
        })
        await waitFor(() =>
            expect(readGuestDraft()?.xml).toContain("Updated Offline Node"),
        )

        // Now PC connects: RemoteDrawingWorkspace switches to private IdentityWorkspace
        const scope1 = {
            viewKey: "conn-1",
            signal: new AbortController().signal,
            client: {},
        }
        state.connected = true
        state.signal = scope1.signal
        const connectedSnapshot = {
            identity,
            runtime: { status: "connected" as const, scope: scope1 },
            busy: "none" as const,
            issue: null,
            pendingRevocation: false,
            revoked: false,
            view: { viewKey: "web-1-1", scope: scope1 },
        } as any

        reloadedView.rerender(
            <LocaleProvider locale="en">
                <RemoteDrawingWorkspace
                    session={mockSession}
                    snapshot={connectedSnapshot}
                    android={false}
                    language="en"
                >
                    <ChatEngineProvider>
                        <Harness />
                    </ChatEngineProvider>
                </RemoteDrawingWorkspace>
            </LocaleProvider>,
        )

        // Must offer explicit transfer without auto-uploading
        await waitFor(() =>
            expect(state.engine?.pendingGuestDraft?.xml).toContain(
                "Updated Offline Node",
            ),
        )
        expect(state.writes).toHaveLength(0)
        expect(readGuestDraft()?.xml).toContain("Updated Offline Node")

        // Explicit user transfer saves to PC workspace and clears guest draft
        await act(async () => {
            fireEvent.click(
                screen.getByRole("button", { name: "Send to workspace" }),
            )
        })
        await waitFor(() => expect(state.writes).toHaveLength(1))
        expect(state.writes[0].diagramXml).toContain("Updated Offline Node")
        expect(readGuestDraft()).toBeNull()
        expect(state.engine?.pendingGuestDraft).toBeNull()
    })

    it("never leaks authenticated PC edits into guest scratchpad (even during transient disconnects) and preserves un-transferred guest drafts across sign-out/revocation", async () => {
        const untouchedGuestDraft = writeGuestDraft({
            xml: sampleEditedXml,
            title: "Original Guest Draft",
            prompt: "Keep me untouched",
        })
        expect(untouchedGuestDraft).not.toBeNull()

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
        const connectedSnapshot = {
            identity,
            runtime: { status: "connected" as const, scope: scope1 },
            busy: "none" as const,
            issue: null,
            pendingRevocation: false,
            revoked: false,
            view: { viewKey: "web-1-1", scope: scope1 },
        } as any
        const mockSession = createMockSession(connectedSnapshot) as any

        state.signedIn = true
        state.connected = true
        state.signal = scope1.signal

        const view = render(
            <LocaleProvider locale="en">
                <RemoteDrawingWorkspace
                    session={mockSession}
                    snapshot={connectedSnapshot}
                    android={false}
                    language="en"
                >
                    <ChatEngineProvider>
                        <Harness />
                    </ChatEngineProvider>
                </RemoteDrawingWorkspace>
            </LocaleProvider>,
        )

        await waitFor(() =>
            expect(screen.getByTestId("draft-pending").textContent).toBe(
                "Original Guest Draft",
            ),
        )

        // Edit private PC diagram while connected -> must NEVER overwrite guest draft
        act(() => {
            state.diagram?.loadDiagram(privateSecretXml, true)
            useSettingsStore.setState({
                customSystemMessage: "Private account system prompt",
            })
        })
        await waitFor(() =>
            expect(screen.getByTestId("chart-xml").textContent).toContain(
                "Private Account Secret Node",
            ),
        )
        expect(readGuestDraft()).toEqual(untouchedGuestDraft)
        // Direct writeGuestDraft call while connected is also refused
        expect(
            writeGuestDraft({
                xml: privateSecretXml,
                title: "Leak attempt",
                prompt: "",
            }),
        ).toBeNull()
        expect(readGuestDraft()).toEqual(untouchedGuestDraft)

        // Transient disconnect inside retained private workspace -> still NEVER leaks into guest draft
        state.connected = false
        view.rerender(
            <LocaleProvider locale="en">
                <RemoteDrawingWorkspace
                    session={mockSession}
                    snapshot={{
                        ...connectedSnapshot,
                        runtime: { status: "recovering" as const },
                        view: { viewKey: "web-1-1", scope: null },
                    }}
                    android={false}
                    language="en"
                >
                    <ChatEngineProvider>
                        <Harness />
                    </ChatEngineProvider>
                </RemoteDrawingWorkspace>
            </LocaleProvider>,
        )
        act(() => {
            state.diagram?.loadDiagram(privateBlipXml, true)
        })
        await waitFor(() =>
            expect(screen.getByTestId("chart-xml").textContent).toContain(
                "Private Secret During Blip",
            ),
        )
        expect(readGuestDraft()).toEqual(untouchedGuestDraft)

        // Revocation: private workspace unmounts and clears state, while un-transferred guest draft stays byte-for-byte intact
        view.rerender(
            <LocaleProvider locale="en">
                <RemoteDrawingWorkspace
                    session={mockSession}
                    snapshot={{
                        ...connectedSnapshot,
                        runtime: { status: "unavailable" as const },
                        view: null,
                        webView: null,
                        revoked: true,
                        issue: {
                            area: "runtime",
                            message: "Paused",
                            reasonCode: "RUNTIME_CLIENT_SOURCE_PAUSED",
                        },
                    }}
                    android={false}
                    language="en"
                >
                    <ChatEngineProvider>
                        <Harness />
                    </ChatEngineProvider>
                </RemoteDrawingWorkspace>
            </LocaleProvider>,
        )
        expect(screen.queryByTestId("chart-xml")).toBeNull()
        expect(useSettingsStore.getState().customSystemMessage).toBe("")
        expect(useVersionsStore.getState().versions).toHaveLength(0)
        expect(readGuestDraft()).toEqual(untouchedGuestDraft)

        // Manual sign-out after reconnect: private workspace state clears, while un-transferred guest draft remains intact and restores cleanly
        state.signedIn = false
        state.connected = false
        view.rerender(
            <LocaleProvider locale="en">
                <RemoteDrawingWorkspace
                    session={mockSession}
                    snapshot={{
                        identity: { status: "signed-out" as const },
                        runtime: {
                            status: "disconnected" as const,
                            reason: "signed-out" as const,
                        },
                        busy: "none" as const,
                        issue: null,
                        pendingRevocation: false,
                        revoked: false,
                        view: null,
                        webView: null,
                    }}
                    android={false}
                    language="en"
                >
                    <ChatEngineProvider>
                        <Harness />
                    </ChatEngineProvider>
                </RemoteDrawingWorkspace>
            </LocaleProvider>,
        )

        expect(useSettingsStore.getState().customSystemMessage).toBe("")
        expect(useVersionsStore.getState().versions).toHaveLength(0)
        await waitFor(() =>
            expect(screen.getByTestId("chart-xml").textContent).toContain(
                "Edited Guest Node",
            ),
        )
        expect(screen.getByTestId("chart-xml").textContent).not.toContain(
            "Private",
        )
        const preservedDraft = readGuestDraft()
        expect(preservedDraft?.title).toBe("Original Guest Draft")
        expect(preservedDraft?.prompt).toBe("Keep me untouched")
        expect(preservedDraft?.xml).toContain("Edited Guest Node")
        expect(preservedDraft?.xml).not.toContain("Private")
    })

    it("leaves guest scratchpad completely empty across private PC edits, transient disconnects, and sign-out when no guest draft existed", async () => {
        expect(readGuestDraft()).toBeNull()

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
        const connectedSnapshot = {
            identity,
            runtime: { status: "connected" as const, scope: scope1 },
            busy: "none" as const,
            issue: null,
            pendingRevocation: false,
            revoked: false,
            view: { viewKey: "web-1-1", scope: scope1 },
        } as any
        const mockSession = createMockSession(connectedSnapshot) as any

        state.signedIn = true
        state.connected = true
        state.signal = scope1.signal

        const view = render(
            <LocaleProvider locale="en">
                <RemoteDrawingWorkspace
                    session={mockSession}
                    snapshot={connectedSnapshot}
                    android={false}
                    language="en"
                >
                    <ChatEngineProvider>
                        <Harness />
                    </ChatEngineProvider>
                </RemoteDrawingWorkspace>
            </LocaleProvider>,
        )

        await waitFor(() => expect(state.engine?.isRestored).toBe(true))

        act(() => {
            state.diagram?.loadDiagram(privateSecretXml, true)
        })
        await waitFor(() =>
            expect(screen.getByTestId("chart-xml").textContent).toContain(
                "Private Account Secret Node",
            ),
        )
        expect(readGuestDraft()).toBeNull()

        // Transient disconnect while editing private diagram
        state.connected = false
        view.rerender(
            <LocaleProvider locale="en">
                <RemoteDrawingWorkspace
                    session={mockSession}
                    snapshot={{
                        ...connectedSnapshot,
                        runtime: { status: "recovering" as const },
                        view: { viewKey: "web-1-1", scope: null },
                    }}
                    android={false}
                    language="en"
                >
                    <ChatEngineProvider>
                        <Harness />
                    </ChatEngineProvider>
                </RemoteDrawingWorkspace>
            </LocaleProvider>,
        )
        act(() => {
            state.diagram?.loadDiagram(privateBlipXml, true)
        })
        await waitFor(() =>
            expect(screen.getByTestId("chart-xml").textContent).toContain(
                "Private Secret During Blip",
            ),
        )
        expect(readGuestDraft()).toBeNull()

        // Manual sign-out mounts a fresh blank guest workspace with zero private leaks
        state.signedIn = false
        state.connected = false
        view.rerender(
            <LocaleProvider locale="en">
                <RemoteDrawingWorkspace
                    session={mockSession}
                    snapshot={{
                        identity: { status: "signed-out" as const },
                        runtime: {
                            status: "disconnected" as const,
                            reason: "signed-out" as const,
                        },
                        busy: "none" as const,
                        issue: null,
                        pendingRevocation: false,
                        revoked: false,
                        view: null,
                        webView: null,
                    }}
                    android={false}
                    language="en"
                >
                    <ChatEngineProvider>
                        <Harness />
                    </ChatEngineProvider>
                </RemoteDrawingWorkspace>
            </LocaleProvider>,
        )

        await waitFor(() => expect(state.engine?.isRestored).toBe(true))
        expect(readGuestDraft()).toBeNull()
        expect(screen.getByTestId("chart-xml").textContent).toBe("")
    })

    it("switches canvas to imported guest draft G without waiting for slow/failing refreshSessions and prevents visibilitychange/debounced autosave from overwriting G with Diagram A", async () => {
        const sessionA = {
            id: "session-A",
            title: "Diagram A",
            createdAt: 1000,
            updatedAt: 1000,
            messages: [
                {
                    id: "m-a",
                    role: "user",
                    parts: [{ type: "text", text: "Prompt for Diagram A" }],
                },
            ],
            xmlSnapshots: [],
            diagramXml: privateSecretXml,
            versions: [],
        }
        state.docs.set("session-A", structuredClone(sessionA))
        state.query = "session=session-A"
        window.history.replaceState(null, "", "/en?session=session-A")

        writeGuestDraft({
            xml: sampleEditedXml,
            title: "Imported Guest G",
            prompt: "Guest G prompt",
        })

        state.signedIn = true
        state.connected = true
        state.signal = new AbortController().signal

        render(
            <LocaleProvider locale="en">
                <DiagramProvider workspaceMode="private">
                    <ChatEngineProvider>
                        <Harness />
                    </ChatEngineProvider>
                </DiagramProvider>
            </LocaleProvider>,
        )

        await waitFor(() => {
            expect(state.engine?.currentSessionId).toBe("session-A")
            expect(screen.getByTestId("draft-pending").textContent).toBe(
                "Imported Guest G",
            )
            expect(screen.getByTestId("chart-xml").textContent).toContain(
                "Private Account Secret Node",
            )
        })

        // Edit Diagram A on screen so hasUnsavedChanges() is true and a debounced autosave is armed
        vi.useFakeTimers()
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
        try {
            act(() => {
                state.diagram?.loadDiagram(privateBlipXml, true)
            })
            expect(screen.getByTestId("chart-xml").textContent).toContain(
                "Private Secret During Blip",
            )

            // Block listDocuments (refreshSessions / enforceSessionLimit) and gate writeDocument
            let releaseList!: () => void
            const listGate = new Promise<void>((resolve) => {
                releaseList = resolve
            })
            state.onList = () => listGate
            state.listError = new Error("Slow refreshSessions timed out")

            let releaseWrite!: () => void
            state.onWrite = () =>
                new Promise<void>((resolve) => {
                    releaseWrite = resolve
                })

            let importPromise: Promise<void> | undefined
            act(() => {
                importPromise = state.engine?.importGuestDraft()
            })

            // Let import reach writeDocument(G)
            await act(async () => {
                await Promise.resolve()
                await Promise.resolve()
                await Promise.resolve()
            })
            expect(releaseWrite).toBeTypeOf("function")

            // While import write is in flight, fire visibilitychange AND advance past debounced autosave (1000ms)
            Object.defineProperty(document, "visibilityState", {
                configurable: true,
                value: "hidden",
            })
            await act(async () => {
                document.dispatchEvent(new Event("visibilitychange"))
                vi.advanceTimersByTime(1500)
                await Promise.resolve()
            })

            // Only G's write is in flight; no A overwrite was queued
            expect(state.writes).toHaveLength(0)

            // Confirm writeDocument(G) while refreshSessions() is STILL blocked on releaseList!
            state.onWrite = null
            await act(async () => {
                releaseWrite()
                // importGuestDraft MUST resolve on the same turn without waiting for slow refreshSessions()
                await importPromise
            })

            const importedId = state.engine?.currentSessionId
            expect(importedId).toBeTruthy()
            expect(importedId).not.toBe("session-A")
            if (!importedId) {
                throw new Error("Expected imported session id")
            }

            // Canvas, store, and storage MUST already reflect G while refreshSessions() is still pending
            expect(screen.getByTestId("chart-xml").textContent).toContain(
                "Edited Guest Node",
            )
            expect(screen.getByTestId("chart-xml").textContent).not.toContain(
                "Private",
            )
            expect(readGuestDraft()).toBeNull()
            expect(state.engine?.pendingGuestDraft).toBeNull()
            expect(state.docs.get(importedId)?.diagramXml).toContain(
                "Edited Guest Node",
            )
            expect(state.docs.get(importedId)?.messages).toEqual([])

            // Trigger visibilitychange AND debounced autosave again while refreshSessions() is still blocked
            await act(async () => {
                document.dispatchEvent(new Event("visibilitychange"))
                vi.advanceTimersByTime(1500)
                await Promise.resolve()
                await Promise.resolve()
            })

            // G stays completely intact (never overwritten with Diagram A or A's messages)
            expect(state.docs.get(importedId)?.diagramXml).toContain(
                "Edited Guest Node",
            )
            expect(state.docs.get(importedId)?.diagramXml).not.toContain(
                "Private",
            )
            expect(state.docs.get(importedId)?.messages).toEqual([])
            expect(state.docs.get(importedId)?.title).toBe("Imported Guest G")
            expect(state.docs.get("session-A")).toEqual(sessionA)

            // Let the slow refreshSessions() finally reject and verify zero corruption or error toast
            await act(async () => {
                releaseList?.()
                await Promise.resolve()
                await Promise.resolve()
                await Promise.resolve()
            })
            expect(state.engine?.currentSessionId).toBe(importedId)
            expect(screen.getByTestId("chart-xml").textContent).toContain(
                "Edited Guest Node",
            )
            expect(state.docs.get(importedId)?.diagramXml).toContain(
                "Edited Guest Node",
            )
            expect(toast.error).not.toHaveBeenCalled()
            expect(warn).toHaveBeenCalled()
        } finally {
            Object.defineProperty(document, "visibilityState", {
                configurable: true,
                value: "visible",
            })
            vi.useRealTimers()
            warn.mockRestore()
        }
    })
})
