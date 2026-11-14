import type {
    NimiAppScope,
    NimiAppSession,
} from "@nimiplatform/kit/core/app-session"

let activeSession: NimiAppSession | undefined
let documentScope: NimiAppScope | undefined
let documentIdentity: string | undefined
let documentWasBound = false
let inputToClientRealm: <T>(input: T) => T = (input) => input

/** A remote business document can capture exactly one public scope in its lifetime. */
export function bindNimiDocument(
    scope: NimiAppScope,
    identityKey: string,
    sdkInput: <T>(input: T) => T,
) {
    if (
        documentWasBound &&
        (documentScope !== scope || documentIdentity !== identityKey)
    )
        throw new Error("A drawing document cannot change its Nimi scope.")
    scope.signal.throwIfAborted()
    documentWasBound = true
    documentScope = scope
    documentIdentity = identityKey
    inputToClientRealm = sdkInput
}

export function toSdkInput<T>(input: T): T {
    currentNimiScope()
    return inputToClientRealm(input)
}

/** Explicit input conversion for the three AI surfaces used by the existing adapter. */
export function drawingAI(scope: NimiAppScope): NimiAppScope["client"]["ai"] {
    const convert = inputToClientRealm
    const guard = <T>(input: T): T => {
        scope.signal.throwIfAborted()
        return convert(input)
    }
    const ai = scope.client.ai
    return {
        ...ai,
        text: {
            ...ai.text,
            async streamTurn(input) {
                const stream = await ai.text.streamTurn(guard(input))
                return {
                    cancel: () => stream.cancel(),
                    async *[Symbol.asyncIterator]() {
                        for await (const event of stream)
                            yield structuredClone(event)
                    },
                }
            },
        },
        scenario: {
            async execute(input, options) {
                const result = await ai.scenario.execute(
                    guard(input),
                    options
                        ? Object.assign(Object.create(null), options)
                        : undefined,
                )
                return structuredClone(result)
            },
        },
        artifacts: {
            ...ai.artifacts,
            upload: (input) => ai.artifacts.upload(guard(input)),
        },
    }
}

export function bindNimiSession(session: NimiAppSession) {
    activeSession = session
    return () => {
        if (activeSession === session) activeSession = undefined
    }
}

export function currentNimiScope(): NimiAppScope {
    if (documentScope) {
        documentScope.signal.throwIfAborted()
        return documentScope
    }
    const snapshot = activeSession?.getSnapshot()
    if (snapshot?.runtime.status !== "connected")
        throw new Error("Nimi Runtime is not connected.")
    return snapshot.runtime.scope
}

export function getNimiClient(): NimiAppScope["client"] {
    return currentNimiScope().client
}

export function currentNimiSessionSignal(): AbortSignal {
    return currentNimiScope().signal
}

export function currentNimiIdentityKey(): string {
    if (documentIdentity) {
        currentNimiScope()
        return documentIdentity
    }
    const identity = activeSession?.getSnapshot().identity
    if (identity?.status !== "signed-in")
        throw new Error("A verified Nimi identity is required.")
    return identity.viewKey
}

export function isNimiRuntimeConnected(): boolean {
    if (documentScope) return !documentScope.signal.aborted
    return activeSession?.getSnapshot().runtime.status === "connected"
}
