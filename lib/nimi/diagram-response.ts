import { extractNimiErrorFields } from "@nimiplatform/sdk"
import {
    convertToModelMessages,
    generateObject,
    InvalidToolInputError,
    isStepCount,
    isToolUIPart,
    type LanguageModel,
    pruneMessages,
    type StreamTextTransform,
    streamText,
} from "ai"
import { jsonrepair } from "jsonrepair"
import {
    diagramContextText,
    dropInvalidToolCalls,
    fixToolInputJson,
    formatSelectionContext,
    parseStringifiedArrays,
    validateFileParts,
} from "@/lib/chat-helpers"
import type { ChatUIMessage, MessageSelection } from "@/lib/chat-message"
import { chatTools } from "@/lib/chat-tools"
import { diagramOf } from "@/lib/diagram-context"
import { getSystemPrompt } from "@/lib/system-prompts"
import { VALIDATION_SYSTEM_PROMPT } from "@/lib/validation-prompts"
import { ValidationResultSchema } from "@/lib/validation-schema"

const openMissingReasoning: StreamTextTransform<typeof chatTools> = () => {
    const open = new Set<string>()
    return new TransformStream({
        transform(part, controller) {
            if (part.type === "reasoning-start") open.add(part.id)
            if (part.type === "reasoning-end") open.delete(part.id)
            if (part.type === "reasoning-delta" && !open.has(part.id)) {
                open.add(part.id)
                controller.enqueue({ type: "reasoning-start", id: part.id })
            }
            if (part.type === "finish-step") {
                for (const id of open) {
                    controller.enqueue({ type: "reasoning-end", id })
                }
                open.clear()
            }
            controller.enqueue(part)
        },
    })
}

export function drawingChatError(error: unknown) {
    const { reasonCode } = extractNimiErrorFields(error)
    const message =
        error instanceof Error ? error.message : "The drawing request failed."
    if (
        reasonCode === "ai-config-not-found" ||
        reasonCode === "ai-config-invalid"
    ) {
        return { type: "model-configuration", code: reasonCode, error: message }
    }
    return { error: message }
}

// Old provider continuations belong to their original model. Project a new
// request without mutating the saved chat, diagram snapshots or tool results.
export function drawingHistoryForRevision(
    messages: ChatUIMessage[],
    revision: string,
): ChatUIMessage[] {
    return messages.map((message) => {
        if (
            message.role !== "assistant" ||
            message.metadata?.nimiModelRevision === revision
        ) {
            return message
        }
        const parts = message.parts
            .filter((part) => part.type !== "reasoning")
            .map((part) => {
                const copy = { ...part }
                if ("providerMetadata" in copy) delete copy.providerMetadata
                if ("callProviderMetadata" in copy)
                    delete copy.callProviderMetadata
                if ("resultProviderMetadata" in copy)
                    delete copy.resultProviderMetadata
                return copy
            })
        return { ...message, parts }
    })
}

export async function createDiagramChatResponse(
    request: Request,
    model: LanguageModel,
    sessionSignal: AbortSignal,
    revision: string,
): Promise<Response> {
    const body = (await request.json()) as {
        messages: ChatUIMessage[]
        xml?: string
        previousXml?: string
        customSystemMessage?: string
        selectedCells?: MessageSelection
    }
    if (!Array.isArray(body.messages))
        return Response.json(
            { error: "Messages are required." },
            { status: 400 },
        )
    const validation = validateFileParts(body.messages)
    if (!validation.valid)
        return Response.json({ error: validation.error }, { status: 400 })
    const signal = AbortSignal.any([request.signal, sessionSignal])
    signal.throwIfAborted()

    const minimalStyle = request.headers.get("x-minimal-style") === "true"
    const customSystemMessage =
        typeof body.customSystemMessage === "string"
            ? body.customSystemMessage.slice(0, 5000)
            : ""
    const instructions = getSystemPrompt("Nimi", minimalStyle)
    const system = `${instructions}${customSystemMessage ? `\n\n## Custom Instructions\n${customSystemMessage}` : ""}\n\nWrite your reply in the language of the user's own words in their latest message, not in the language of the diagram, attached files or the canvas notes in square brackets.`

    // Filter App status/error system rows and cancelled partial tool inputs
    const cleaned = drawingHistoryForRevision(body.messages, revision)
        .filter((message) => (message.role as string) !== "system")
        .map((message) => ({
            ...message,
            parts: message.parts.filter(
                (part) =>
                    !(
                        isToolUIPart(part) &&
                        part.state === "output-error" &&
                        part.errorText === "Stopped by user" &&
                        part.input == null
                    ),
            ),
        }))
        .filter((message) => message.parts.length > 0)

    const newestUser = cleaned.findLastIndex((m) => m.role === "user")
    const withNotes = cleaned.map((message, i) => {
        if (message.role !== "user") return message
        const isNewest = i === newestUser
        const diagram = diagramOf(message)
        const notes = [
            diagram
                ? diagramContextText(diagram)
                : isNewest
                  ? diagramContextText({ xml: body.xml || "", pageId: null })
                  : "",
            formatSelectionContext(
                message.metadata?.selectedCells ??
                    (isNewest ? body.selectedCells : undefined),
            ),
        ].filter(Boolean)
        if (notes.length === 0) return message
        return {
            ...message,
            parts: [
                ...message.parts,
                ...notes.map((text) => ({
                    type: "text" as const,
                    text: `\n\n${text}`,
                })),
            ],
        }
    })

    const modelMessages = pruneMessages({
        messages: await convertToModelMessages(withNotes, {
            ignoreIncompleteToolCalls: true,
        }),
    })
    const messages = dropInvalidToolCalls(modelMessages)

    const requestedBudget = request.headers.get("x-max-output-tokens")
    const maxOutputTokens = requestedBudget
        ? Number(requestedBudget)
        : undefined
    if (
        maxOutputTokens !== undefined &&
        (!Number.isSafeInteger(maxOutputTokens) ||
            maxOutputTokens < 1 ||
            maxOutputTokens > 200000)
    ) {
        return Response.json(
            {
                error: "Output token budget must be a positive integer no greater than 200000.",
            },
            { status: 400 },
        )
    }

    const result = streamText({
        model,
        instructions: system,
        messages,
        ...(maxOutputTokens === undefined ? {} : { maxOutputTokens }),
        abortSignal: signal,
        stopWhen: isStepCount(5),
        experimental_transform: openMissingReasoning,
        tools: chatTools,
        experimental_repairToolCall: async ({ toolCall, error }) => {
            if (
                !(error instanceof InvalidToolInputError) &&
                error.name !== "AI_InvalidToolInputError"
            )
                return null
            try {
                const repairedInput = parseStringifiedArrays(
                    jsonrepair(fixToolInputJson(toolCall.input)),
                )
                return { ...toolCall, input: repairedInput }
            } catch {
                return null
            }
        },
    })
    return result.toUIMessageStreamResponse({
        sendReasoning: true,
        messageMetadata: ({ part }) =>
            part.type === "start" ? { nimiModelRevision: revision } : undefined,
        onError: (error) => JSON.stringify(drawingChatError(error)),
    })
}

export async function createDiagramValidationResponse(
    request: Request,
    model: LanguageModel,
    sessionSignal: AbortSignal,
): Promise<Response> {
    const { imageData } = (await request.json()) as { imageData?: string }
    if (
        typeof imageData !== "string" ||
        !/^data:image\/(png|jpeg|webp);base64,/.test(imageData)
    ) {
        return Response.json(
            {
                error: "A PNG, JPEG or WebP image is required for visual validation.",
            },
            { status: 400 },
        )
    }
    const result = await generateObject({
        model,
        schema: ValidationResultSchema,
        instructions: VALIDATION_SYSTEM_PROMPT,
        messages: [
            {
                role: "user",
                content: [
                    { type: "image", image: imageData },
                    {
                        type: "text",
                        text: "Analyze this drawing for visual quality issues.",
                    },
                ],
            },
        ],
        abortSignal: AbortSignal.any([
            request.signal,
            sessionSignal,
            AbortSignal.timeout(60000),
        ]),
    })
    return Response.json(result.object)
}
