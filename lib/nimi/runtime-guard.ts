import {
    getNimiShell,
    isNimiSlotReady,
    type NimiAppScope,
    type NimiAppSessionSnapshot,
    type NimiRequireRuntimeOptions,
    type NimiShellElement,
    requireNimiRuntime,
} from "@nimiplatform/app-shell"
import { availableNimiScope, currentNimiIdentityKey } from "./client"

export const REVOCATION_REASON_CODES = new Set([
    "RUNTIME_CLIENT_SOURCE_PAUSED",
    "RUNTIME_CLIENT_NOT_ADMITTED",
    "SOURCE_NOT_ALLOWED",
    "RUNTIME_CLIENT_CONTEXT_INVALID",
    "PRIMARY_RUNTIME_BINDING_CHANGED",
    "RUNTIME_CLIENT_SOURCE_CHANGED",
])

export function hasAuthenticatedNimiIdentity(): boolean {
    try {
        return Boolean(currentNimiIdentityKey())
    } catch {
        return false
    }
}

export function isRevokedSessionSnapshot(
    snapshot: NimiAppSessionSnapshot,
    hadPrivateSession = false,
    manualSignOut = false,
): boolean {
    const reasonCode = snapshot.issue?.reasonCode ?? ""
    const unexpectedSignOut =
        hadPrivateSession &&
        snapshot.identity.status === "signed-out" &&
        !manualSignOut
    return (
        Boolean(snapshot.pendingRevocation) ||
        REVOCATION_REASON_CODES.has(reasonCode) ||
        unexpectedSignOut
    )
}

export function getDrawingShell(): NimiShellElement | null {
    if (typeof document === "undefined") return null
    try {
        if (
            typeof window !== "undefined" &&
            window.parent !== window &&
            window.parent.location.origin === location.origin &&
            window.parent.nimiDrawingDocument
        ) {
            return getNimiShell(window.parent.document)
        }
    } catch {
        // Ignore cross-origin parent access
    }
    return getNimiShell(document)
}

export function tryDrawingRuntimeSync(
    options: Omit<NimiRequireRuntimeOptions, "root" | "timeoutMs"> = {},
): NimiAppScope | null {
    const shell = getDrawingShell()
    if (!shell?.ready) {
        const existing = availableNimiScope()
        return existing && !existing.signal.aborted ? existing : null
    }
    const slotId = options.slotId?.trim()
    if (
        slotId &&
        shell.scope?.features.modelSettings &&
        !isNimiSlotReady(shell.getSlotState(slotId))
    ) {
        return null
    }
    const result = shell.requireRuntime({ ...options, silent: true })
    return result.ok ? result.scope : null
}

export async function requireDrawingRuntime(
    options: Omit<NimiRequireRuntimeOptions, "root" | "timeoutMs"> = {},
): Promise<NimiAppScope | null> {
    const shell = getDrawingShell()
    if (!shell?.ready) {
        const existing = availableNimiScope()
        return existing && !existing.signal.aborted ? existing : null
    }
    const result = await requireNimiRuntime({
        ...options,
        root: shell.ownerDocument,
        timeoutMs: 0,
    })
    return result.ok ? result.scope : null
}
