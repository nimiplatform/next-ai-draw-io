"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"
import { currentNimiSessionSignal } from "@/lib/nimi/client"
import {
    type ChatSession,
    createEmptySession,
    deleteSession as deleteSessionFromDB,
    enforceSessionLimit,
    extractTitle,
    getAllSessionMetadata,
    getSession,
    isStorageAvailable,
    type SessionMetadata,
    type StoredMessage,
    saveSession,
} from "@/lib/session-storage"

export interface SessionData {
    messages: StoredMessage[]
    xmlSnapshots: [number, string][]
    diagramXml: string
    thumbnailDataUrl?: string
    diagramHistory?: { svg: string; xml: string }[]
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
    // forSessionId: optional session ID to verify save targets correct session (prevents stale debounce writes)
    saveCurrentSession: (
        data: SessionData,
        forSessionId?: string | null,
    ) => Promise<string | null>
    refreshSessions: () => Promise<void>
    clearCurrentSession: () => void
}

interface UseSessionManagerOptions {
    /** Session ID from URL param - if provided, load this session; if null, start blank */
    initialSessionId?: string | null
}

export function useSessionManager(
    options: UseSessionManagerOptions = {},
): UseSessionManagerReturn {
    const { initialSessionId } = options
    const sessionSignal = useRef(currentNimiSessionSignal()).current
    const [sessions, setSessions] = useState<SessionMetadata[]>([])
    const [currentSessionId, setCurrentSessionId] = useState<string | null>(
        null,
    )
    const [currentSession, setCurrentSession] = useState<ChatSession | null>(
        null,
    )
    const currentRecord = useRef<ChatSession | null>(null)
    const selectRecord = useCallback((record: ChatSession | null) => {
        // Pending callbacks must compare against the current owner immediately,
        // including the interval before React commits the new view.
        currentRecord.current = record
        setCurrentSession(record)
        setCurrentSessionId(record?.id ?? null)
    }, [])
    const [isLoading, setIsLoading] = useState(true)
    const [isAvailable, setIsAvailable] = useState(false)

    const isInitializedRef = useRef(false)
    // Sequence guard for URL changes - prevents out-of-order async resolution
    const urlChangeSequenceRef = useRef(0)

    // Load sessions list
    const refreshSessions = useCallback(async () => {
        if (!isStorageAvailable()) return
        try {
            const metadata = await getAllSessionMetadata()
            setSessions(metadata)
        } catch (error) {
            console.error("Failed to refresh sessions:", error)
        }
    }, [])

    // Initialize on mount
    useEffect(() => {
        if (isInitializedRef.current) return
        isInitializedRef.current = true

        async function init() {
            setIsLoading(true)

            if (!isStorageAvailable()) {
                setIsAvailable(false)
                setIsLoading(false)
                return
            }

            try {
                // Load sessions list
                const metadata = await getAllSessionMetadata()
                sessionSignal.throwIfAborted()
                setSessions(metadata)

                // Only load a session if initialSessionId is provided (from URL param)
                if (initialSessionId) {
                    const session = await getSession(initialSessionId)
                    sessionSignal.throwIfAborted()
                    if (session) {
                        selectRecord(session)
                    }
                    // If session not found, stay in blank state (URL has invalid session ID)
                }
                // If no initialSessionId, start with blank state (no auto-restore)
                // Availability includes the requested record, not just an open
                // storage connection. Saving before this point can erase its transcript.
                setIsAvailable(true)
            } catch (error) {
                setIsAvailable(false)
                toast.error(
                    error instanceof Error
                        ? error.message
                        : "Could not load Nimi history.",
                )
            } finally {
                setIsLoading(false)
            }
        }

        init()
    }, [initialSessionId])

    // Handle URL session ID changes after initialization
    // Note: intentionally NOT including currentSessionId in deps to avoid race conditions
    // when clearCurrentSession() is called before URL updates
    useEffect(() => {
        if (!isInitializedRef.current) return // Wait for initial load
        if (!isAvailable || isLoading) return
        if (initialSessionId === currentSessionId) return

        // Increment sequence to invalidate any pending async operations
        urlChangeSequenceRef.current++
        const currentSequence = urlChangeSequenceRef.current

        async function handleSessionIdChange() {
            if (initialSessionId) {
                // URL has session ID - load it
                const session = await getSession(initialSessionId)

                // Check if this request is still the latest (sequence guard)
                // If not, a newer URL change happened while we were loading
                if (currentSequence !== urlChangeSequenceRef.current) {
                    return
                }

                if (session) {
                    // Only update if the session is different from current
                    if (currentRecord.current?.id !== session.id)
                        selectRecord(session)
                }
            }
            // Removed: else clause that clears session
            // Clearing is now handled explicitly by clearCurrentSession()
            // This prevents race conditions when URL update is async
        }

        handleSessionIdChange()
    }, [initialSessionId, isAvailable, isLoading])

    // Refresh sessions on window focus (multi-tab sync)
    useEffect(() => {
        const handleFocus = () => {
            refreshSessions()
        }
        window.addEventListener("focus", handleFocus)
        return () => window.removeEventListener("focus", handleFocus)
    }, [refreshSessions])

    // Switch to a different session
    const switchSession = useCallback(
        async (id: string): Promise<SessionData | null> => {
            if (id === currentRecord.current?.id) return null
            // The UI saves its current drawing/transcript before switching.
            // Re-saving this hook's older snapshot would overwrite newer edits.
            const sequence = ++urlChangeSequenceRef.current

            // Load the target session
            sessionSignal.throwIfAborted()
            const session = await getSession(id)
            sessionSignal.throwIfAborted()
            if (sequence !== urlChangeSequenceRef.current) return null
            if (!session) {
                console.error("Session not found:", id)
                return null
            }

            // Update state
            selectRecord(session)

            return {
                messages: session.messages,
                xmlSnapshots: session.xmlSnapshots,
                diagramXml: session.diagramXml,
                thumbnailDataUrl: session.thumbnailDataUrl,
                diagramHistory: session.diagramHistory,
            }
        },
        [selectRecord, sessionSignal],
    )

    // Delete a session
    const deleteSession = useCallback(
        async (id: string): Promise<{ wasCurrentSession: boolean }> => {
            const wasCurrentSession = id === currentSessionId
            sessionSignal.throwIfAborted()
            await deleteSessionFromDB(id)
            sessionSignal.throwIfAborted()

            // If deleting current session, clear state (caller will show new empty session)
            if (wasCurrentSession) {
                selectRecord(null)
            }

            await refreshSessions()

            return { wasCurrentSession }
        },
        [currentSessionId, refreshSessions],
    )

    // Save current session data (debounced externally by caller)
    // forSessionId: if provided, verify save targets correct session (prevents stale debounce writes)
    const saveCurrentSession = useCallback(
        async (
            data: SessionData,
            forSessionId?: string | null,
        ): Promise<string | null> => {
            sessionSignal.throwIfAborted()
            if (!isAvailable) return null
            const currentSession = currentRecord.current
            const currentSessionId = currentSession?.id ?? null
            // If forSessionId is provided, verify it matches current session
            // This prevents stale debounced saves from overwriting a newly switched session
            if (
                forSessionId !== undefined &&
                forSessionId !== currentSessionId
            ) {
                return null
            }

            if (!currentSession) {
                // Create a new session if none exists
                const newSession: ChatSession = {
                    ...createEmptySession(),
                    messages: data.messages,
                    xmlSnapshots: data.xmlSnapshots,
                    diagramXml: data.diagramXml,
                    thumbnailDataUrl: data.thumbnailDataUrl,
                    diagramHistory: data.diagramHistory,
                    title: extractTitle(data.messages),
                }
                // Reserve this new document before yielding so another stale
                // null-ID save cannot create a second conversation.
                currentRecord.current = newSession
                try {
                    await saveSession(newSession)
                } catch (error) {
                    if (currentRecord.current === newSession)
                        currentRecord.current = null
                    throw error
                }
                sessionSignal.throwIfAborted()
                await enforceSessionLimit()
                sessionSignal.throwIfAborted()
                if (currentRecord.current?.id === newSession.id)
                    selectRecord(newSession)
                await refreshSessions()
                return currentRecord.current?.id === newSession.id
                    ? newSession.id
                    : null
            }

            // Update existing session
            const updatedSession: ChatSession = {
                ...currentSession,
                messages: data.messages,
                xmlSnapshots: data.xmlSnapshots,
                diagramXml: data.diagramXml,
                thumbnailDataUrl:
                    data.thumbnailDataUrl ?? currentSession.thumbnailDataUrl,
                diagramHistory:
                    data.diagramHistory ?? currentSession.diagramHistory,
                updatedAt: Date.now(),
                // Update title if it's still default and we have messages
                title:
                    currentSession.title === "New Chat" &&
                    data.messages.length > 0
                        ? extractTitle(data.messages)
                        : currentSession.title,
            }

            sessionSignal.throwIfAborted()
            await saveSession(updatedSession)
            sessionSignal.throwIfAborted()
            if (currentRecord.current?.id === updatedSession.id)
                selectRecord(updatedSession)

            // Update sessions list metadata
            setSessions((prev) =>
                prev.map((s) =>
                    s.id === updatedSession.id
                        ? {
                              ...s,
                              title: updatedSession.title,
                              updatedAt: updatedSession.updatedAt,
                              messageCount: updatedSession.messages.length,
                              hasDiagram:
                                  !!updatedSession.diagramXml &&
                                  updatedSession.diagramXml.trim().length > 0,
                              thumbnailDataUrl: updatedSession.thumbnailDataUrl,
                          }
                        : s,
                ),
            )
            return currentRecord.current?.id === updatedSession.id
                ? updatedSession.id
                : null
        },
        [isAvailable, refreshSessions, selectRecord, sessionSignal],
    )

    // Clear current session state (for starting fresh without loading another session)
    const clearCurrentSession = useCallback(() => {
        ++urlChangeSequenceRef.current
        selectRecord(null)
    }, [selectRecord])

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
    }
}
