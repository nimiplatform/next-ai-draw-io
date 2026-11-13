import type {
    NimiAppScope,
    NimiAppSession,
} from "@nimiplatform/kit/core/app-session"

let activeSession: NimiAppSession | undefined

export function bindNimiSession(session: NimiAppSession) {
    activeSession = session
    return () => {
        if (activeSession === session) activeSession = undefined
    }
}

export function currentNimiScope(): NimiAppScope {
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
    const identity = activeSession?.getSnapshot().identity
    if (identity?.status !== "signed-in")
        throw new Error("A verified Nimi identity is required.")
    return identity.viewKey
}

export function isNimiRuntimeConnected(): boolean {
    return activeSession?.getSnapshot().runtime.status === "connected"
}
