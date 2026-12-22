"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { useDictionary } from "@/hooks/use-dictionary"
import { toastUnexpectedError } from "@/lib/client-error-report"
import type { Dictionary } from "@/lib/i18n/dictionaries"
import { formatMessage } from "@/lib/i18n/utils"
import {
    type ChatSession,
    createEmptySession,
    deleteSession as deleteSessionFromDB,
    enforceSessionLimit,
    extractTitle,
    getAllSessionMetadata,
    getSession,
    isIndexedDBAvailable,
    lastSaveError,
    MAX_SESSIONS,
    renameSession as renameSessionInDB,
    type SessionMetadata,
    type StoredMessage,
    saveSession,
} from "@/lib/session-storage"
import type { DiagramVersion } from "@/stores/versions-store"

export interface SessionData {
    messages: StoredMessage[]
    xmlSnapshots: [number, string][]
    diagramXml: string
    thumbnailDataUrl?: string
    versions?: DiagramVersion[]
    /** Title for a session created by this save (default: first message) */
    title?: string
}

// Taken right before a save's data is read: the chat on screen then, and
// the order of the reads
export interface SaveTicket {
    generation: number
    seq: number
}

export interface SaveSessionOptions {
    /** Always create a new stored session instead of overwriting currentSession */
    createNew?: boolean
    /** Skip the generic failure toast when the caller displays a contextual error */
    silentError?: boolean
    /** Optional caller guard before making a newly created session active on screen */
    canBecomeCurrent?: () => boolean
    /** Reports the newly created session id and whether it became the active session on screen */
    onCreated?: (result: { sessionId: string; becameCurrent: boolean }) => void
}

export interface UseSessionManagerReturn {
    // State
    sessions: SessionMetadata[]
    currentSessionId: string | null
    currentSession: ChatSession | null
    isLoading: boolean
    isAvailable: boolean

    // Actions
    switchSession: (id: string) => Promise<SessionData | null>
    deleteSession: (id: string) => Promise<{ wasCurrentSession: boolean }>
    // ticket: getSaveTicket() before the data was read (by default, now).
    // The save is dropped if another chat is on screen when its turn comes,
    // or if a copy of this chat read later was saved already.
    // Resolves to false when the save failed (the user was told)
    saveCurrentSession: (
        data: SessionData,
        ticket?: SaveTicket,
        options?: SaveSessionOptions,
    ) => Promise<boolean>
    refreshSessions: () => Promise<void>
    clearCurrentSession: () => void
    getChatGeneration: () => number
    /** The chat on screen now, also right after a save created it */
    getCurrentSessionId: () => string | null
    getSaveTicket: () => SaveTicket
    renameSession: (id: string, title: string) => Promise<void>
    /**
     * Run before the URL (browser back or forward) puts another chat on
     * screen: the chat on screen is saved first, which the app's own ways
     * of leaving it do themselves
     */
    setBeforeUrlSwitch: (handler: (() => Promise<void>) | null) => void
    /**
     * Runs fn while the chat with this id is about to be put on screen: a
     * save meanwhile that creates a session (over the chat limit) does not
     * delete it as the oldest one
     */
    whileOpening: <T>(id: string, fn: () => Promise<T>) => Promise<T>
}

// Reading the session list loads every stored session in full, and window
// focus also fires each time the user clicks back from the draw.io iframe
const FOCUS_REFRESH_INTERVAL_MS = 30_000

// The order of the stored list: the chat saved last comes first
const newestFirst = (a: SessionMetadata, b: SessionMetadata) =>
    b.updatedAt - a.updatedAt

function notifySaveFailed(dict: Dictionary) {
    // Same id, so repeated failures update one toast instead of stacking.
    // The storage error goes into the record.
    toastUnexpectedError(
        dict.errors.sessionSaveFailed,
        dict.report.button,
        lastSaveError(),
        {
            id: "session-save-failed",
        },
    )
}

interface UseSessionManagerOptions {
    /** Session ID from URL param - if provided, load this session; if null, start blank */
    initialSessionId?: string | null
}

export function useSessionManager(
    options: UseSessionManagerOptions = {},
): UseSessionManagerReturn {
    const { initialSessionId } = options
    const dict = useDictionary()
    const [sessions, setSessions] = useState<SessionMetadata[]>([])
    const [currentSessionId, setCurrentSessionId] = useState<string | null>(
        null,
    )
    const [currentSession, setCurrentSession] = useState<ChatSession | null>(
        null,
    )
    const [isLoading, setIsLoading] = useState(true)
    const [isAvailable, setIsAvailable] = useState(false)

    const isInitializedRef = useRef(false)
    // Sequence guard for URL changes - prevents out-of-order async resolution
    const urlChangeSequenceRef = useRef(0)
    // The chat on screen, read by saves that run after a render or a wait
    const currentSessionRef = useRef<ChatSession | null>(null)
    // Goes up each time another chat is put on screen (creating the
    // session of the chat on screen does not count)
    const chatGenerationRef = useRef(0)
    // Saves run one at a time, so two saves of a new chat create it once
    const saveQueueRef = useRef<Promise<unknown>>(Promise.resolve())
    // The last ticket number, and that of the newest data saved
    const saveSeqRef = useRef(0)
    const savedSeqRef = useRef(0)

    const beforeUrlSwitchRef = useRef<(() => Promise<void>) | null>(null)
    // The chat about to be put on screen, while the one on screen is saved
    const openingSessionRef = useRef<{ id: string } | null>(null)
    const whileOpening = useCallback(
        async <T>(id: string, fn: () => Promise<T>): Promise<T> => {
            // Its own: another one opened meanwhile sets another
            const opening = { id }
            openingSessionRef.current = opening
            try {
                return await fn()
            } finally {
                if (openingSessionRef.current === opening) {
                    openingSessionRef.current = null
                }
            }
        },
        [],
    )
    const setBeforeUrlSwitch = useCallback(
        (handler: (() => Promise<void>) | null) => {
            beforeUrlSwitchRef.current = handler
        },
        [],
    )

    const changeChat = useCallback((session: ChatSession | null) => {
        chatGenerationRef.current++
        currentSessionRef.current = session
        setCurrentSession(session)
        setCurrentSessionId(session?.id ?? null)
    }, [])

    // Load sessions list
    const refreshSessions = useCallback(async () => {
        setSessions(await getAllSessionMetadata())
    }, [])

    // Initialize on mount
    useEffect(() => {
        if (isInitializedRef.current) return
        isInitializedRef.current = true

        async function init() {
            setIsLoading(true)

            if (!isIndexedDBAvailable()) {
                setIsAvailable(false)
                setIsLoading(false)
                return
            }

            try {
                // Load sessions list
                const metadata = await getAllSessionMetadata()
                setSessions(metadata)

                // Only load a session if initialSessionId is provided (from URL param)
                if (initialSessionId) {
                    const session = await getSession(initialSessionId)
                    if (session) changeChat(session)
                    // If session not found, stay in blank state (URL has invalid session ID)
                }
                // If no initialSessionId, start with blank state (no auto-restore)
            } finally {
                // Publish storage availability only after initial restoration completes
                setIsAvailable(true)
                setIsLoading(false)
            }
        }

        init()
    }, [initialSessionId, changeChat])

    // Handle URL session ID changes after initialization
    // Note: intentionally NOT including currentSessionId in deps to avoid race conditions
    // when clearCurrentSession() is called before URL updates
    useEffect(() => {
        if (!isAvailable) return

        // Increment sequence to invalidate any pending async operations
        urlChangeSequenceRef.current++
        const currentSequence = urlChangeSequenceRef.current

        async function handleSessionIdChange() {
            if (initialSessionId) {
                const generation = chatGenerationRef.current
                // URL has session ID - load it
                const session = await getSession(initialSessionId)

                // Check if this request is still the latest (sequence guard)
                // If not, a newer URL change happened while we were loading
                if (currentSequence !== urlChangeSequenceRef.current) {
                    return
                }
                // Another chat was put on screen meanwhile (New Chat right
                // after this one got its session id in the URL): keep it
                if (generation !== chatGenerationRef.current) return

                // Only update if the session is different from current
                if (session && currentSessionRef.current?.id !== session.id) {
                    // The chat on screen is saved first. Meanwhile the URL
                    // may change again, or another chat come on screen.
                    await whileOpening(session.id, async () => {
                        try {
                            await beforeUrlSwitchRef.current?.()
                        } catch (error) {
                            console.warn("Failed to save the chat left:", error)
                        }
                    })
                    if (currentSequence !== urlChangeSequenceRef.current) {
                        return
                    }
                    if (generation !== chatGenerationRef.current) return
                    changeChat(session)
                }
            }
            // Removed: else clause that clears session
            // Clearing is now handled explicitly by clearCurrentSession()
            // This prevents race conditions when URL update is async
        }

        handleSessionIdChange()
    }, [initialSessionId, isAvailable, changeChat])

    // Refresh sessions on window focus (multi-tab sync), at most once per interval
    const lastFocusRefreshRef = useRef(0)
    useEffect(() => {
        const handleFocus = () => {
            const now = Date.now()
            if (now - lastFocusRefreshRef.current < FOCUS_REFRESH_INTERVAL_MS) {
                return
            }
            lastFocusRefreshRef.current = now
            refreshSessions()
        }
        window.addEventListener("focus", handleFocus)
        return () => window.removeEventListener("focus", handleFocus)
    }, [refreshSessions])

    // Switch to a different session
    const switchSession = useCallback(
        async (id: string): Promise<SessionData | null> => {
            if (id === currentSessionId) return null

            // The caller saved the chat on screen if it had changes

            // Load the target session
            const session = await getSession(id)
            if (!session) {
                console.error("Session not found:", id)
                return null
            }

            changeChat(session)

            return {
                messages: session.messages,
                xmlSnapshots: session.xmlSnapshots,
                diagramXml: session.diagramXml,
                thumbnailDataUrl: session.thumbnailDataUrl,
                versions: session.versions,
            }
        },
        [currentSessionId, changeChat],
    )

    // Delete a session
    const deleteSession = useCallback(
        async (id: string): Promise<{ wasCurrentSession: boolean }> => {
            const wasCurrentSession = id === currentSessionId
            await deleteSessionFromDB(id)

            // If deleting current session, clear state (caller will show new empty session)
            if (wasCurrentSession) changeChat(null)

            await refreshSessions()

            return { wasCurrentSession }
        },
        [currentSessionId, refreshSessions, changeChat],
    )

    // Save current session data (debounced externally by caller)
    const saveCurrentSession = useCallback(
        (
            data: SessionData,
            ticket?: SaveTicket,
            options?: SaveSessionOptions,
        ): Promise<boolean> => {
            // The data is of the chat on screen when it was read
            const { generation, seq } = ticket ?? {
                generation: chatGenerationRef.current,
                seq: ++saveSeqRef.current,
            }
            const createNew = options?.createNew === true
            const silentError = options?.silentError === true
            const run = async (): Promise<boolean> => {
                // That chat is no longer on screen (leaving it saved it)
                if (generation !== chatGenerationRef.current) return !createNew
                // A copy read later was saved already (one that waited for
                // its thumbnail must not undo it)
                if (!createNew && seq < savedSeqRef.current) return true
                // The user may put another chat on screen while this one is
                // written; the stored copy is still right, the state is not
                const stillOnScreen = () =>
                    chatGenerationRef.current === generation
                const currentSession = createNew
                    ? null
                    : currentSessionRef.current

                if (!currentSession) {
                    // Create a new session if none exists
                    const newSession: ChatSession = {
                        ...createEmptySession(),
                        messages: data.messages,
                        xmlSnapshots: data.xmlSnapshots,
                        diagramXml: data.diagramXml,
                        thumbnailDataUrl: data.thumbnailDataUrl,
                        versions: data.versions,
                        title: data.title || extractTitle(data.messages),
                    }
                    // Without a stored session, keep no session id (it would end
                    // up in the URL and point to nothing after a reload)
                    if (!(await saveSession(newSession))) {
                        if (!silentError) notifySaveFailed(dict)
                        return false
                    }
                    savedSeqRef.current = seq
                    const becameCurrent =
                        stillOnScreen() &&
                        (options?.canBecomeCurrent?.() ?? true)
                    if (becameCurrent) {
                        if (createNew) {
                            chatGenerationRef.current++
                        }
                        currentSessionRef.current = newSession
                        setCurrentSession(newSession)
                        setCurrentSessionId(newSession.id)
                    }
                    options?.onCreated?.({
                        sessionId: newSession.id,
                        becameCurrent,
                    })
                    // Run limit pruning and list refresh after returning so callers
                    // (e.g. guest draft import) switch the canvas on the same turn
                    // without an async window where currentSessionRef diverges.
                    void (async () => {
                        try {
                            const deleted = await enforceSessionLimit(
                                () =>
                                    openingSessionRef.current?.id ??
                                    currentSessionRef.current?.id,
                            )
                            // The oldest diagram made room for this one and is gone
                            // for good: name it, and the limit behind it
                            for (const title of deleted) {
                                toast.info(
                                    formatMessage(
                                        dict.sessionHistory.limitDeleted,
                                        {
                                            max: MAX_SESSIONS,
                                            title:
                                                title === "New Chat"
                                                    ? dict.workspace.untitled
                                                    : title,
                                        },
                                    ),
                                    { duration: 10000 },
                                )
                            }
                        } catch (error) {
                            console.warn(
                                "Failed to enforce session limit after save:",
                                error,
                            )
                        }
                        try {
                            await refreshSessions()
                        } catch (error) {
                            console.warn(
                                "Failed to refresh sessions after save:",
                                error,
                            )
                        }
                    })()
                    return true
                }

                // Update existing session
                const updatedSession: ChatSession = {
                    ...currentSession,
                    messages: data.messages,
                    xmlSnapshots: data.xmlSnapshots,
                    diagramXml: data.diagramXml,
                    thumbnailDataUrl:
                        data.thumbnailDataUrl ??
                        currentSession.thumbnailDataUrl,
                    versions: data.versions ?? currentSession.versions ?? [],
                    updatedAt: Date.now(),
                    // Update title if it's still default and we have messages
                    title:
                        currentSession.title === "New Chat" &&
                        data.messages.length > 0
                            ? extractTitle(data.messages)
                            : currentSession.title,
                }

                if (!(await saveSession(updatedSession))) {
                    if (!silentError) notifySaveFailed(dict)
                    return false
                }
                savedSeqRef.current = seq
                if (stillOnScreen()) {
                    currentSessionRef.current = updatedSession
                    setCurrentSession(updatedSession)
                }

                // Update sessions list metadata
                setSessions((prev) =>
                    prev
                        .map((s) =>
                            s.id === updatedSession.id
                                ? {
                                      ...s,
                                      title: updatedSession.title,
                                      updatedAt: updatedSession.updatedAt,
                                      messageCount:
                                          updatedSession.messages.length,
                                      hasDiagram:
                                          !!updatedSession.diagramXml &&
                                          updatedSession.diagramXml.trim()
                                              .length > 0,
                                      thumbnailDataUrl:
                                          updatedSession.thumbnailDataUrl,
                                  }
                                : s,
                        )
                        .sort(newestFirst),
                )
                return true
            }
            const result = saveQueueRef.current.then(run)
            saveQueueRef.current = result.catch(() => {})
            return result
        },
        [refreshSessions, dict],
    )

    // Clear current session state (for starting fresh without loading another session)
    const clearCurrentSession = useCallback(() => {
        changeChat(null)
    }, [changeChat])

    const getChatGeneration = useCallback(() => chatGenerationRef.current, [])
    const getCurrentSessionId = useCallback(
        () => currentSessionRef.current?.id ?? null,
        [],
    )

    const getSaveTicket = useCallback(
        (): SaveTicket => ({
            generation: chatGenerationRef.current,
            seq: ++saveSeqRef.current,
        }),
        [],
    )

    const renameSession = useCallback(
        (id: string, title: string): Promise<void> => {
            const trimmed = title.trim().slice(0, 100)
            if (!trimmed) return Promise.resolve()
            // In the save queue, so a save running now cannot put the old
            // title back
            const run = async () => {
                const updated = await renameSessionInDB(id, trimmed)
                const current = currentSessionRef.current
                const renamed =
                    current?.id === id ? { ...current, title: trimmed } : null
                if (renamed) {
                    currentSessionRef.current = renamed
                    setCurrentSession(renamed)
                }
                if (!updated) {
                    // The chat on screen is gone from storage (site data
                    // was cleared, or another tab deleted it): it is
                    // written again as this page saved it last, under its
                    // new title, and the list is read again. What changed
                    // since goes in with the next save. Not after a write
                    // that failed (storage full): the chat is still in
                    // storage, where another tab may have saved a newer
                    // copy than this page's.
                    if (
                        updated === null &&
                        renamed &&
                        (await saveSession(renamed))
                    ) {
                        await refreshSessions()
                    } else {
                        notifySaveFailed(dict)
                    }
                    return
                }
                // Storage counts a rename as a change: the list shows the
                // same time, and the chat first
                setSessions((prev) =>
                    prev
                        .map((s) =>
                            s.id === id
                                ? {
                                      ...s,
                                      title: trimmed,
                                      updatedAt: updated.updatedAt,
                                  }
                                : s,
                        )
                        .sort(newestFirst),
                )
            }
            const result = saveQueueRef.current.then(run)
            saveQueueRef.current = result.catch(() => {})
            return result
        },
        [dict, refreshSessions],
    )

    return {
        sessions,
        currentSessionId,
        currentSession,
        isLoading,
        isAvailable,
        switchSession,
        deleteSession,
        saveCurrentSession,
        refreshSessions,
        clearCurrentSession,
        getChatGeneration,
        getCurrentSessionId,
        getSaveTicket,
        renameSession,
        setBeforeUrlSwitch,
        whileOpening,
    }
}
