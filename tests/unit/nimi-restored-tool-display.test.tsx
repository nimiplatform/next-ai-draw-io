import { cleanup, render, screen, waitFor } from "@testing-library/react"
import type { UIMessage } from "ai"
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { ChatMessageDisplay } from "../../components/chat-message-display"
import { DiagramProvider, useDiagram } from "../../contexts/diagram-context"

const state = vi.hoisted(() => ({ initial: "" }))
vi.mock("@/hooks/use-dictionary", async () => {
    const dictionary = (await import("../../lib/i18n/dictionaries/en.json"))
        .default
    return { useDictionary: () => dictionary }
})
vi.mock("@/lib/nimi/remote-workspace", () => ({
    readDrawingDraft: () => state.initial,
    writeDrawingDraft: () => {},
}))
vi.mock("@/lib/nimi/files", () => ({ saveExport: vi.fn() }))
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }))

const cell = (label: string) =>
    `<mxCell id="2" value="${label}" style="rounded=0;whiteSpace=wrap;html=1;" vertex="1" parent="1"><mxGeometry x="50" y="100" width="140" height="60" as="geometry"/></mxCell>`
const snapshot = (label: string) =>
    `<mxfile><diagram name="Page-1" id="page-1"><mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${cell(label)}</root></mxGraphModel></diagram></mxfile>`

function CurrentDrawing() {
    const { chartXML } = useDiagram()
    return <output data-testid="drawing">{chartXML}</output>
}

beforeEach(() => {
    state.initial = snapshot("User edited after generation")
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

function mount(loaded: boolean, streaming = false) {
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
            <CurrentDrawing />
            <ChatMessageDisplay
                messages={messages}
                setInput={() => {}}
                setFiles={() => {}}
                processedToolCallsRef={{ current: new Set() }}
                editDiagramOriginalXmlRef={{ current: new Map() }}
                loadedMessageIdsRef={{
                    current: new Set(loaded ? ["assistant-result"] : []),
                }}
                isRestored
                status="ready"
            />
        </DiagramProvider>,
    )
}

it("shows a restored completed tool without replaying it over the saved drawing", async () => {
    mount(true)
    expect(await screen.findByText("Generate Diagram")).toBeTruthy()
    expect(screen.getByText("Complete")).toBeTruthy()
    expect(screen.getByTestId("drawing").textContent).toContain(
        "User edited after generation",
    )
    expect(screen.getByTestId("drawing").textContent).not.toContain(
        "Original model label",
    )
})

it("still applies a newly completed live tool to the current drawing", async () => {
    mount(false)
    await waitFor(() =>
        expect(screen.getByTestId("drawing").textContent).toContain(
            "Original model label",
        ),
    )
    expect(screen.getByText("Generate Diagram")).toBeTruthy()
    expect(screen.getByText("Complete")).toBeTruthy()
})

it("still previews a new live streaming tool", async () => {
    mount(false, true)
    await waitFor(() =>
        expect(screen.getByTestId("drawing").textContent).toContain(
            "Original model label",
        ),
    )
    expect(screen.getByText("Generate Diagram")).toBeTruthy()
})
