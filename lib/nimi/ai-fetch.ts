import { createNimiLocalAppVercelLanguageModel } from "@nimiplatform/sdk-adapter-vercel-ai"
import { currentNimiScope, drawingAI, toSdkInput } from "./client"
import {
    createDiagramChatResponse,
    createDiagramValidationResponse,
    drawingChatError,
} from "./diagram-response"

/** Bridge the existing AI SDK UI protocol to the protected, request-scoped Nimi model. */
export const nimiAIFetch: typeof fetch = async (input, init) => {
    const scope = currentNimiScope()
    const source = input instanceof Request ? input.url : String(input)
    const url = new URL(source, window.location.href)
    const request = new Request(input instanceof Request ? input : url, init)
    if (url.origin !== window.location.origin || request.method !== "POST") {
        throw new Error("Unsupported drawing AI request.")
    }
    try {
        const slotId = "main"
        const { revision } = await scope.client.aiConfig.get(
            toSdkInput({ slotId }),
        )
        scope.signal.throwIfAborted()
        const model = createNimiLocalAppVercelLanguageModel({
            ai: drawingAI(scope),
            selection: { slotId, expectedRevision: revision },
            executionMode: "sync",
        })
        if (url.pathname.endsWith("/api/chat"))
            return await createDiagramChatResponse(
                request,
                model,
                scope.signal,
                revision,
            )
        if (url.pathname.endsWith("/api/validate-diagram"))
            return await createDiagramValidationResponse(
                request,
                model,
                scope.signal,
            )
        throw new Error("Unknown drawing AI operation.")
    } catch (error) {
        if (request.signal.aborted) throw error
        return Response.json(drawingChatError(error), { status: 500 })
    }
}
