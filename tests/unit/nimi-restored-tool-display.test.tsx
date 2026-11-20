import { act, cleanup, render, screen, waitFor } from "@testing-library/react"
import type { UIMessage } from "ai"
import { useRef } from "react"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { ToolActivity } from "../../components/chat/tool-activity"
import type { ToolPartLike } from "../../components/chat/types"
import { useDiagramStreaming } from "../../components/chat/use-diagram-streaming"
import { DiagramProvider, useDiagram } from "../../contexts/diagram-context"
import { useDiagramToolHandlers } from "../../hooks/use-diagram-tool-handlers"

const state = vi.hoisted(() => ({
    initial: "",
    isBusy: false,
}))

vi.mock("@/hooks/use-dictionary", async () => {
    const dictionary = (await import("../../lib/i18n/dictionaries/en.json"))
        .default
    return { useDictionary: () => dictionary }
})

vi.mock("@/components/chat/chat-engine", () => ({
    useChatEngine: () => ({
        isBusy: state.isBusy,
        stoppedRef: { current: false },
        restoreVersion: vi.fn(),
        undoVersion: vi.fn(),
    }),
}))

vi.mock("@/lib/nimi/remote-workspace", () => ({
    readDrawingDraft: () => state.initial,
    writeDrawingDraft: () => {},
}))

vi.mock("@/lib/nimi/files", () => ({ saveExport: vi.fn() }))
vi.mock("sonner", () => ({
    toast: { error: vi.fn(), success: vi.fn(), dismiss: vi.fn() },
}))

const cell = (label: string) =>
    `<mxCell id="2" value="${label}" style="rounded=0;whiteSpace=wrap;html=1;" vertex="1" parent="1"><mxGeometry x="50" y="100" width="140" height="60" as="geometry"/></mxCell>`
const snapshot = (label: string) =>
    `<mxfile><diagram name="Page-1" id="page-1"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cell(label)}</root></mxGraphModel></diagram></mxfile>`

function StreamAndDisplay({
    messages,
    loaded,
    runLiveTool,
}: {
    messages: UIMessage[]
    loaded: boolean
    runLiveTool?: boolean
}) {
    const { chartXML, chartXMLRef, loadDiagram, captureValidationPng } =
        useDiagram()
    const processedToolCallsRef = useRef(new Set<string>())
    const editDiagramOriginalXmlRef = useRef(new Map<string, string>())
    const loadedMessageIdsRef = useRef(
        new Set<string>(loaded ? ["assistant-result"] : []),
    )
    const partialXmlRef = useRef("")
    const continuationOriginalRef = useRef<string | null>(null)
    const validationRetryCountRef = useRef(0)

    useDiagramStreaming({
        messages,
        processedToolCallsRef,
        editDiagramOriginalXmlRef,
        loadedMessageIdsRef,
    })

    const { handleToolCall } = useDiagramToolHandlers({
        partialXmlRef,
        continuationOriginalRef,
        editDiagramOriginalXmlRef,
        processedToolCallsRef,
        validationRetryCountRef,
        chartXMLRef,
        onDisplayChart: loadDiagram,
        onFetchChart: async () => chartXML,
        captureValidationPng,
        validateDiagram: async () => ({
            valid: true,
            issues: [],
            suggestions: [],
        }),
        enableVlmValidation: false,
        onValidationStateChange: () => {},
    })

    const part = messages[0].parts[0] as unknown as ToolPartLike

    return (
        <div>
            <output data-testid="drawing">{chartXML}</output>
            <ToolActivity part={part} isLastMessage />
            {runLiveTool && (
                <button
                    type="button"
                    data-testid="apply-live-tool"
                    onClick={() =>
                        void handleToolCall(
                            {
                                toolCall: {
                                    toolName: "display_diagram",
                                    toolCallId: part.toolCallId,
                                    input: part.input,
                                },
                            },
                            () => {},
                        )
                    }
                >
                    Apply
                </button>
            )}
        </div>
    )
}

beforeEach(() => {
    state.initial = snapshot("User edited after generation")
    state.isBusy = false
    HTMLElement.prototype.scrollIntoView = vi.fn()
    vi.stubGlobal(
        "ResizeObserver",
        class {
            observe() {}
            unobserve() {}
            disconnect() {}
        },
    )
})

afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
})

function mount({
    loaded,
    streaming = false,
    runLiveTool = false,
}: {
    loaded: boolean
    streaming?: boolean
    runLiveTool?: boolean
}) {
    state.isBusy = streaming
    const messages: UIMessage[] = [
        {
            id: "assistant-result",
            role: "assistant",
            parts: streaming
                ? [
                      {
                          type: "tool-display_diagram",
                          toolCallId: "call-original",
                          state: "input-streaming",
                          input: { xml: cell("Original model label") },
                      },
                  ]
                : [
                      {
                          type: "tool-display_diagram",
                          toolCallId: "call-original",
                          state: "output-available",
                          input: { xml: cell("Original model label") },
                          output: "Diagram displayed",
                      },
                  ],
        },
    ]
    return render(
        <DiagramProvider>
            <StreamAndDisplay
                messages={messages}
                loaded={loaded}
                runLiveTool={runLiveTool}
            />
        </DiagramProvider>,
    )
}

it("shows a restored completed tool without replaying it over the saved drawing", async () => {
    mount({ loaded: true })
    expect(await screen.findByText("Drew the diagram")).toBeTruthy()
    expect(screen.getByTestId("drawing").textContent).toContain(
        "User edited after generation",
    )
    expect(screen.getByTestId("drawing").textContent).not.toContain(
        "Original model label",
    )
})

it("still applies a newly completed live tool to the current drawing", async () => {
    mount({ loaded: false, runLiveTool: true })
    await act(async () => {
        screen.getByTestId("apply-live-tool").click()
    })
    await waitFor(() =>
        expect(screen.getByTestId("drawing").textContent).toContain(
            "Original model label",
        ),
    )
    expect(screen.getByText("Drew the diagram")).toBeTruthy()
})

it("still previews a new live streaming tool", async () => {
    mount({ loaded: false, streaming: true })
    await waitFor(() =>
        expect(screen.getByTestId("drawing").textContent).toContain(
            "Original model label",
        ),
    )
    expect(screen.getByText("Drawing the diagram…")).toBeTruthy()
})
