"use client"

/**
 * Hook for VLM-based diagram validation: one request, one JSON result.
 */

import { useCallback, useEffect, useRef } from "react"
import { useDictionary } from "@/hooks/use-dictionary"
import { getApiEndpoint } from "@/lib/base-path"
import { nimiAIFetch } from "@/lib/nimi/ai-fetch"
import { isNimiRuntimeConnected } from "@/lib/nimi/client"
import {
    type ValidationResult,
    ValidationResultSchema,
} from "@/lib/validation-schema"

export type { ValidationResult }

export function useValidateDiagram() {
    const dict = useDictionary()
    // The running check's controller; a new check or cancel() aborts it
    const controllerRef = useRef<AbortController | null>(null)

    const cancel = useCallback(() => {
        controllerRef.current?.abort()
        controllerRef.current = null
    }, [])

    useEffect(() => () => cancel(), [cancel])

    /**
     * Validate a diagram image. A check that could not run rejects with the
     * reason (the tool handler shows it on the diagram's card and goes on:
     * the diagram is drawn already); a cancelled one with its AbortError.
     */
    const validate = useCallback(
        async (
            imageData: string,
            sessionId?: string,
        ): Promise<ValidationResult> => {
            controllerRef.current?.abort()
            const controller = new AbortController()
            controllerRef.current = controller
            const requestFetch = isNimiRuntimeConnected() ? nimiAIFetch : fetch
            try {
                const res = await requestFetch(
                    getApiEndpoint("/api/validate-diagram"),
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                        },
                        body: JSON.stringify({ imageData, sessionId }),
                        signal: controller.signal,
                    },
                )
                if (!res.ok) {
                    const { error, code } =
                        (await res.json().catch(() => null)) ?? {}
                    const reason =
                        (
                            dict.validation as
                                | Record<string, string>
                                | undefined
                        )?.[code] ?? error
                    throw new Error(
                        typeof reason === "string"
                            ? reason
                            : `Validation request failed: ${res.status}`,
                    )
                }
                return ValidationResultSchema.parse(await res.json())
            } finally {
                if (controllerRef.current === controller) {
                    controllerRef.current = null
                }
            }
        },
        [dict],
    )

    return { validate, cancel, stop: cancel }
}
