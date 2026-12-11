import { create } from "zustand"
import type { ErrorReport } from "@/lib/client-error-report"
import { noteAction } from "@/lib/user-actions"

export type SettingsTab = "general" | "drawing" | "about"
export type MobileView = "canvas" | "chat"

interface UiState {
    /** Desktop: the floating chat panel is open */
    panelOpen: boolean
    /** The start screen was put away (drawing by hand, an opened file) */
    heroDismissed: boolean
    /** Phones: which half of the app is visible */
    mobileView: MobileView
    settingsOpen: boolean
    settingsTab: SettingsTab
    /** Version shown in the compare dialog, or null when closed */
    compareVersionId: string | null
    saveDialogOpen: boolean
    /** The error the report dialog is open for, or null when closed */
    problemReport: ErrorReport | null
    /** Bumped to ask the composer to take focus */
    focusComposerToken: number
    setPanelOpen: (open: boolean) => void
    setHeroDismissed: (dismissed: boolean) => void
    togglePanel: () => void
    setMobileView: (view: MobileView) => void
    openSettings: (tab?: SettingsTab) => void
    setSettingsOpen: (open: boolean) => void
    setSettingsTab: (tab: SettingsTab) => void
    openCompare: (versionId: string) => void
    closeCompare: () => void
    setSaveDialogOpen: (open: boolean) => void
    openProblemReport: (report: ErrorReport) => void
    closeProblemReport: () => void
    focusComposer: () => void
}

export const useUiStore = create<UiState>((set, get) => ({
    panelOpen: true,
    heroDismissed: false,
    mobileView: "chat",
    settingsOpen: false,
    settingsTab: "general",
    compareVersionId: null,
    saveDialogOpen: false,
    problemReport: null,
    focusComposerToken: 0,
    setPanelOpen: (open) => set({ panelOpen: open }),
    setHeroDismissed: (dismissed) => set({ heroDismissed: dismissed }),
    togglePanel: () => set((state) => ({ panelOpen: !state.panelOpen })),
    setMobileView: (view) => set({ mobileView: view }),
    openSettings: (tab) => {
        const settingsTab = tab ?? get().settingsTab
        noteAction(`open settings ${settingsTab}`)
        set({ settingsOpen: true, settingsTab })
    },
    setSettingsOpen: (open) => set({ settingsOpen: open }),
    setSettingsTab: (tab) => {
        noteAction(`settings tab ${tab}`)
        set({ settingsTab: tab })
    },
    openCompare: (versionId) => {
        // The dialog's previous and next buttons come here too
        if (!get().compareVersionId) noteAction("compare versions")
        set({ compareVersionId: versionId })
    },
    closeCompare: () => set({ compareVersionId: null }),
    setSaveDialogOpen: (open) => {
        if (open) noteAction("open save dialog")
        set({ saveDialogOpen: open })
    },
    openProblemReport: (report) => set({ problemReport: report }),
    closeProblemReport: () => set({ problemReport: null }),
    focusComposer: () =>
        set((state) => ({
            panelOpen: true,
            mobileView: "chat",
            focusComposerToken: state.focusComposerToken + 1,
        })),
}))
