import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from "@testing-library/react"
import { useState } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { LocaleProvider } from "../../components/canvas/locale-context"
import {
    ChatEngineProvider,
    useChatEngine,
} from "../../components/chat/chat-engine"
import { RemoteDrawingWorkspace } from "../../components/nimi-remote-workspace"
import { NimiSessionBoundary } from "../../components/nimi-session-boundary"
import { DiagramProvider, useDiagram } from "../../contexts/diagram-context"
import { readGuestDraft, writeGuestDraft } from "../../lib/nimi/guest-draft"
import { useCanvasStore } from "../../stores/canvas-store"
import { useSettingsStore } from "../../stores/settings-store"
import { useVersionsStore } from "../../stores/versions-store"

const state = vi.hoisted(() => ({
    signedIn: false,
    connected: false,
    signal: new AbortController().signal,
    docs: new Map<string, any>(),
    writes: [] as any[],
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
    listDocuments: async (collection: string) =>
        collection === "sessions"
            ? [...state.docs.values()].map((value) => structuredClone(value))
            : [],
    readDocument: async (collection: string, id: string) =>
        collection === "sessions"
            ? structuredClone(state.docs.get(id) || null)
            : null,
    writeDocument: async (collection: string, id: string, value: any) => {
        if (collection === "sessions") {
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

function StatefulChild() {
    const [token] = useState(() => Math.random().toString(36).slice(2))
    return <div data-testid="workspace-child">{token}</div>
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
})

describe("P04 guest/Web editing, on-demand runtime, and session boundary isolation", () => {
    it("opens guest workspace on Web without login and preserves mounted editor across cancelled sign-in", () => {
        const mockSession = createMockSession({
            identity: { status: "signed-out" },
            runtime: { status: "disconnected" },
            busy: "none",
            issue: null,
            pendingRevocation: false,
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
            webView: { viewKey: "web-1-1", scope: scope1 },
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

        // Transient disconnect (retained: true via webView.viewKey): preserve mounted view & state
        view.rerender(
            <RemoteDrawingWorkspace
                session={mockSession}
                snapshot={{
                    ...connectedSnapshot,
                    runtime: { status: "recovering" as const },
                    webView: { viewKey: "web-1-1", scope: null },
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
                    webView: null,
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
            webView: { viewKey: "web-1-1", scope: scope1 },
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
                webView: null,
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
                webView: null,
            })
        })

        await waitFor(() =>
            expect(screen.queryByTestId("workspace-child")).toBeNull(),
        )
        expect(useVersionsStore.getState().versions).toHaveLength(0)
        expect(useSettingsStore.getState().customSystemMessage).toBe("")
    })
})
