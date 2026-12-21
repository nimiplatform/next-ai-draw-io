import { create } from "zustand"
import {
    currentNimiSessionSignal,
    isNimiRuntimeConnected,
} from "@/lib/nimi/client"
import { hasAuthenticatedNimiIdentity } from "@/lib/nimi/runtime-guard"
import { STORAGE_KEYS } from "@/lib/storage"

export type ThemePreference = "light" | "dark" | "system"
export type SendShortcut = "enter" | "ctrl-enter"

export const PANEL_MIN_WIDTH = 340
export const PANEL_MAX_WIDTH = 640
export const PANEL_DEFAULT_WIDTH = 400

export interface NimiPreferencesSnapshot {
    customSystemMessage: string
    maxOutputTokens: string
    vlmValidationEnabled: boolean
    minimalStyle: boolean
    sendShortcut: SendShortcut
}

interface NimiPreferencesStorage {
    read: () => Promise<unknown>
    write: (snapshot: NimiPreferencesSnapshot) => Promise<void>
}

let preferencesStorage: NimiPreferencesStorage | null = null

export function registerNimiPreferencesStorage(
    storage: NimiPreferencesStorage | null,
) {
    preferencesStorage = storage
}

function parseNimiPreferences(raw: unknown): NimiPreferencesSnapshot {
    if (raw === null || raw === undefined) {
        return {
            customSystemMessage: "",
            maxOutputTokens: "",
            vlmValidationEnabled: false,
            minimalStyle: false,
            sendShortcut: "enter",
        }
    }
    if (typeof raw !== "object" || Array.isArray(raw)) {
        throw new Error("Invalid drawing preferences record.")
    }
    const obj = raw as Record<string, unknown>
    const customSystemMessage =
        obj.customSystemMessage === undefined ? "" : obj.customSystemMessage
    if (
        typeof customSystemMessage !== "string" ||
        customSystemMessage.length > 5000
    ) {
        throw new Error("Invalid custom system message preference.")
    }
    const maxOutputTokens =
        obj.maxOutputTokens === undefined ? "" : obj.maxOutputTokens
    if (typeof maxOutputTokens !== "string" || !/^\d*$/.test(maxOutputTokens)) {
        throw new Error("Invalid max output tokens preference.")
    }
    const vlmValidationEnabled =
        obj.vlmValidationEnabled === undefined
            ? false
            : obj.vlmValidationEnabled
    if (typeof vlmValidationEnabled !== "boolean") {
        throw new Error("Invalid diagram validation preference.")
    }
    const minimalStyle =
        obj.minimalStyle === undefined ? false : obj.minimalStyle
    if (typeof minimalStyle !== "boolean") {
        throw new Error("Invalid minimal style preference.")
    }
    const sendShortcut =
        obj.sendShortcut === undefined ? "enter" : obj.sendShortcut
    if (sendShortcut !== "enter" && sendShortcut !== "ctrl-enter") {
        throw new Error("Invalid send shortcut preference.")
    }
    return {
        customSystemMessage,
        maxOutputTokens,
        vlmValidationEnabled,
        minimalStyle,
        sendShortcut,
    }
}

interface SettingsState {
    hydrated: boolean
    theme: ThemePreference
    /** Effective dark state, resolved against the OS when theme === "system" */
    isDark: boolean
    sendShortcut: SendShortcut
    minimalStyle: boolean
    vlmValidationEnabled: boolean
    customSystemMessage: string
    /** Digits only, or "" for the Nimi default */
    maxOutputTokens: string
    panelWidth: number
    preferencesReady: boolean
    preferencesError: string | null

    hydrate: () => void
    resetPrivatePreferences: () => void
    retryPreferences: () => Promise<void>
    setTheme: (theme: ThemePreference) => void
    setSendShortcut: (value: SendShortcut) => void
    setMinimalStyle: (value: boolean) => void
    setVlmValidationEnabled: (value: boolean) => void
    setCustomSystemMessage: (value: string) => void
    setMaxOutputTokens: (value: string) => void
    setPanelWidth: (value: number) => void
}

function read(key: string): string | null {
    try {
        return localStorage.getItem(key)
    } catch {
        return null
    }
}

function write(key: string, value: string | null) {
    try {
        if (value === null) localStorage.removeItem(key)
        else localStorage.setItem(key, value)
    } catch {
        // Storage can be unavailable
    }
}

function systemPrefersDark(): boolean {
    return window.matchMedia("(prefers-color-scheme: dark)").matches
}

function applyDarkClass(isDark: boolean) {
    document.documentElement.classList.toggle("dark", isDark)
}

export function clampPanelWidth(width: number): number {
    return Math.min(PANEL_MAX_WIDTH, Math.max(PANEL_MIN_WIDTH, width))
}

export function isSendKey(
    event: Pick<KeyboardEvent, "key" | "shiftKey" | "ctrlKey" | "metaKey">,
    shortcut: SendShortcut,
): boolean {
    if (event.key !== "Enter") return false
    if (event.metaKey || event.ctrlKey) return true
    return shortcut === "enter" && !event.shiftKey
}

let activePreferencesSignal: AbortSignal | null = null
let saveTimer: ReturnType<typeof setTimeout> | null = null
let saveTail: Promise<void> = Promise.resolve()
let mediaListenerRegistered = false

function currentEditableValues(state: SettingsState) {
    return {
        customSystemMessage: state.customSystemMessage,
        maxOutputTokens: state.maxOutputTokens,
        vlmValidationEnabled: state.vlmValidationEnabled,
        minimalStyle: state.minimalStyle,
        sendShortcut: state.sendShortcut,
    }
}

function scheduleNimiPreferencesSave(get: () => SettingsState, set: any) {
    if (!isNimiRuntimeConnected() || !preferencesStorage) return
    const storage = preferencesStorage
    const signal = currentNimiSessionSignal()
    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = setTimeout(() => {
        const snapshot = parseNimiPreferences(currentEditableValues(get()))
        const next = saveTail.then(async () => {
            signal.throwIfAborted()
            await storage.write(snapshot)
            signal.throwIfAborted()
            set({ preferencesError: null })
        })
        saveTail = next.catch((error) => {
            if (!signal.aborted) {
                set({
                    preferencesError:
                        error instanceof Error
                            ? error.message
                            : "Could not save drawing preferences.",
                })
            }
        })
    }, 400)
}

async function loadNimiPreferences(set: any) {
    if (!isNimiRuntimeConnected() || !preferencesStorage) {
        set({ preferencesReady: true, preferencesError: null })
        return
    }
    const storage = preferencesStorage
    const signal = currentNimiSessionSignal()
    activePreferencesSignal = signal
    try {
        const doc = await storage.read()
        signal.throwIfAborted()
        const parsed = parseNimiPreferences(doc)
        set({
            ...parsed,
            preferencesReady: true,
            preferencesError: null,
        })
    } catch (error) {
        if (!signal.aborted) {
            set({
                preferencesError:
                    error instanceof Error
                        ? error.message
                        : "Could not load drawing preferences.",
            })
        }
    }
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
    hydrated: false,
    theme: "system",
    isDark: false,
    sendShortcut: "enter",
    minimalStyle: false,
    vlmValidationEnabled: false,
    customSystemMessage: "",
    maxOutputTokens: "",
    panelWidth: PANEL_DEFAULT_WIDTH,
    preferencesReady: true,
    preferencesError: null,

    hydrate: () => {
        const connected = isNimiRuntimeConnected()
        const currentSignal = connected ? currentNimiSessionSignal() : null

        if (get().hydrated) {
            applyDarkClass(get().isDark)
            if (connected && activePreferencesSignal !== currentSignal) {
                set({
                    sendShortcut: "enter",
                    minimalStyle: false,
                    vlmValidationEnabled: false,
                    customSystemMessage: "",
                    maxOutputTokens: "",
                    preferencesReady: false,
                    preferencesError: null,
                })
                void loadNimiPreferences(set)
            }
            return
        }

        const storedDark = read(STORAGE_KEYS.darkMode)
        const theme: ThemePreference =
            storedDark === "true"
                ? "dark"
                : storedDark === "false"
                  ? "light"
                  : "system"
        const isDark =
            theme === "system" ? systemPrefersDark() : theme === "dark"
        const width = Number(read(STORAGE_KEYS.panelWidth))

        if (connected) {
            set({
                hydrated: true,
                theme,
                isDark,
                sendShortcut: "enter",
                minimalStyle: false,
                vlmValidationEnabled: false,
                customSystemMessage: "",
                maxOutputTokens: "",
                panelWidth: width
                    ? clampPanelWidth(width)
                    : PANEL_DEFAULT_WIDTH,
                preferencesReady: false,
                preferencesError: null,
            })
            applyDarkClass(isDark)
            void loadNimiPreferences(set)
        } else if (hasAuthenticatedNimiIdentity()) {
            set({
                hydrated: true,
                theme,
                isDark,
                panelWidth: width
                    ? clampPanelWidth(width)
                    : PANEL_DEFAULT_WIDTH,
                preferencesReady: true,
                preferencesError: null,
            })
            applyDarkClass(isDark)
        } else {
            set({
                hydrated: true,
                theme,
                isDark,
                sendShortcut:
                    read(STORAGE_KEYS.sendShortcut) === "ctrl-enter"
                        ? "ctrl-enter"
                        : "enter",
                minimalStyle: read(STORAGE_KEYS.minimalStyle) === "true",
                vlmValidationEnabled:
                    read(STORAGE_KEYS.vlmValidationEnabled) === "true",
                customSystemMessage:
                    read(STORAGE_KEYS.customSystemMessage) ?? "",
                maxOutputTokens: read(STORAGE_KEYS.maxOutputTokens) ?? "",
                panelWidth: width
                    ? clampPanelWidth(width)
                    : PANEL_DEFAULT_WIDTH,
                preferencesReady: true,
                preferencesError: null,
            })
            applyDarkClass(isDark)
        }

        if (!mediaListenerRegistered) {
            mediaListenerRegistered = true
            window
                .matchMedia("(prefers-color-scheme: dark)")
                .addEventListener("change", (event) => {
                    if (get().theme !== "system") return
                    set({ isDark: event.matches })
                    applyDarkClass(event.matches)
                })
        }
    },

    resetPrivatePreferences: () => {
        if (saveTimer) {
            clearTimeout(saveTimer)
            saveTimer = null
        }
        activePreferencesSignal = null
        set({
            hydrated: false,
            sendShortcut: "enter",
            minimalStyle: false,
            vlmValidationEnabled: false,
            customSystemMessage: "",
            maxOutputTokens: "",
            preferencesReady: true,
            preferencesError: null,
        })
    },

    retryPreferences: async () => {
        if (!isNimiRuntimeConnected() || !preferencesStorage) return
        if (!get().preferencesReady) {
            await loadNimiPreferences(set)
            return
        }
        const storage = preferencesStorage
        const signal = currentNimiSessionSignal()
        const snapshot = parseNimiPreferences(currentEditableValues(get()))
        try {
            await storage.write(snapshot)
            signal.throwIfAborted()
            set({ preferencesError: null })
        } catch (error) {
            if (!signal.aborted) {
                set({
                    preferencesError:
                        error instanceof Error
                            ? error.message
                            : "Could not save drawing preferences.",
                })
            }
        }
    },

    setTheme: (theme) => {
        write(
            STORAGE_KEYS.darkMode,
            theme === "system" ? null : String(theme === "dark"),
        )
        const isDark =
            theme === "system" ? systemPrefersDark() : theme === "dark"
        set({ theme, isDark })
        applyDarkClass(isDark)
    },
    setSendShortcut: (value) => {
        set({ sendShortcut: value })
        if (isNimiRuntimeConnected()) scheduleNimiPreferencesSave(get, set)
        else if (!hasAuthenticatedNimiIdentity())
            write(STORAGE_KEYS.sendShortcut, value)
    },
    setMinimalStyle: (value) => {
        set({ minimalStyle: value })
        if (isNimiRuntimeConnected()) scheduleNimiPreferencesSave(get, set)
        else if (!hasAuthenticatedNimiIdentity())
            write(STORAGE_KEYS.minimalStyle, String(value))
    },
    setVlmValidationEnabled: (value) => {
        set({ vlmValidationEnabled: value })
        if (isNimiRuntimeConnected()) scheduleNimiPreferencesSave(get, set)
        else if (!hasAuthenticatedNimiIdentity())
            write(STORAGE_KEYS.vlmValidationEnabled, String(value))
    },
    setCustomSystemMessage: (value) => {
        set({ customSystemMessage: value })
        if (isNimiRuntimeConnected()) scheduleNimiPreferencesSave(get, set)
        else if (!hasAuthenticatedNimiIdentity())
            write(STORAGE_KEYS.customSystemMessage, value)
    },
    setMaxOutputTokens: (value) => {
        const digitsOnly = value.replace(/\D/g, "")
        set({ maxOutputTokens: digitsOnly })
        if (isNimiRuntimeConnected()) scheduleNimiPreferencesSave(get, set)
        else if (!hasAuthenticatedNimiIdentity())
            write(STORAGE_KEYS.maxOutputTokens, digitsOnly)
    },
    setPanelWidth: (value) => {
        const width = clampPanelWidth(Math.round(value))
        write(STORAGE_KEYS.panelWidth, String(width))
        set({ panelWidth: width })
    },
}))

export const THEME_INIT_SCRIPT = `(function(){try{var v=localStorage.getItem(${JSON.stringify(
    STORAGE_KEYS.darkMode,
)});var d=v==="true"||(v===null&&window.matchMedia("(prefers-color-scheme: dark)").matches);if(d)document.documentElement.classList.add("dark")}catch(e){}})()`
