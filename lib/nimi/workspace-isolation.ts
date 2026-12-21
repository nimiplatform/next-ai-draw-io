import { resetStyleClasses } from "@/packages/mcp-server/src/style-classes.ts"
import { useCanvasStore } from "@/stores/canvas-store"
import { useSettingsStore } from "@/stores/settings-store"
import { useUiStore } from "@/stores/ui-store"
import { useVersionsStore } from "@/stores/versions-store"

/**
 * Clear all in-memory account-private workspace state on real session
 * invalidation (sign-out, revocation, or non-retained session change).
 * Must NOT be called on transient disconnects (`retained: true`).
 */
export function resetPrivateWorkspaceState(): void {
    useVersionsStore.getState().clear()
    useSettingsStore.getState().resetPrivatePreferences()
    useCanvasStore.getState().set({
        currentPageId: null,
        selection: [],
        selectionRect: null,
        isBusy: false,
    })
    const ui = useUiStore.getState()
    ui.closeCompare()
    ui.setSaveDialogOpen(false)
    ui.setSettingsOpen(false)
    ui.setHeroDismissed(false)
    resetStyleClasses()

    if (typeof window !== "undefined") {
        try {
            const url = new URL(window.location.href)
            if (url.searchParams.has("session")) {
                url.searchParams.delete("session")
                window.history.replaceState(
                    null,
                    "",
                    `${url.pathname}${url.search}${url.hash}`,
                )
            }
        } catch {
            // Ignore URL errors in synthetic test environments
        }
    }
}
