import { convertToModelMessages } from "ai"
import { expect, it } from "vitest"
import type { ChatUIMessage } from "../../lib/chat-message"
import { drawingHistoryForRevision } from "../../lib/nimi/diagram-response"

const metadata = { nimi: { transcriptVersion: 1, before: [], after: [] } }
const answer = {
    id: "a",
    role: "assistant",
    metadata: { nimiModelRevision: "7" },
    parts: [
        { type: "reasoning", text: "summary", providerMetadata: metadata },
        { type: "text", text: "Diagram ready", providerMetadata: metadata },
        {
            type: "tool-display_diagram",
            toolCallId: "draw-1",
            state: "output-available",
            input: { xml: "<mxCell/>" },
            output: "Displayed",
            callProviderMetadata: metadata,
            resultProviderMetadata: metadata,
        },
    ],
} as ChatUIMessage

it("retains the original transcript for a tool loop on the same revision", () => {
    expect(drawingHistoryForRevision([answer], "7")[0]).toBe(answer)
})

it("keeps drawing context but not the previous model's continuation after a switch", async () => {
    const edit: ChatUIMessage = {
        id: "b",
        role: "user",
        parts: [{ type: "text", text: "Add an arrow" }],
    }
    const history = drawingHistoryForRevision([answer, edit], "8")
    const model = await convertToModelMessages(history)
    expect(model.map((m) => m.role)).toEqual(["assistant", "tool", "user"])
    expect(model[0].content).toMatchObject([
        { type: "text", text: "Diagram ready" },
        {
            type: "tool-call",
            toolCallId: "draw-1",
            input: { xml: "<mxCell/>" },
        },
    ])
    expect(model[1].content).toMatchObject([
        { type: "tool-result", toolCallId: "draw-1" },
    ])
    expect(JSON.stringify(model)).not.toContain("transcriptVersion")
    expect(history[1]).toBe(edit)
    expect(answer.parts[0].type).toBe("reasoning")
    expect(answer.parts[2]).toHaveProperty("callProviderMetadata", metadata)
})
