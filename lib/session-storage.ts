import { nanoid } from "nanoid"
import { diffDiagrams } from "@/lib/diagram-diff"
import type { DiagramVersion } from "@/stores/versions-store"
import { currentNimiSessionSignal, isNimiRuntimeConnected } from "./nimi/client"
import {
    listDocuments,
    readDocument,
    removeDocument,
    writeDocument,
} from "./nimi/documents"

export const MAX_SESSIONS = 50

export interface ChatSession {
    id: string
    title: string
    createdAt: number
    updatedAt: number
    messages: StoredMessage[]
    xmlSnapshots: [number, string][]
    diagramXml: string
    thumbnailDataUrl?: string
    versions?: DiagramVersion[]
    diagramHistory?: { svg: string; xml: string }[]
}

export interface StoredMessage {
    id: string
    role: "user" | "assistant" | "system"
    parts: Array<{ type: string; [key: string]: unknown }>
    metadata?: unknown
}

export interface SessionMetadata {
    id: string
    title: string
    createdAt: number
    updatedAt: number
    messageCount: number
    hasDiagram: boolean
    thumbnailDataUrl?: string
}

export function isStorageAvailable(): boolean {
    return typeof window !== "undefined" && isNimiRuntimeConnected()
}

// Retained alias for upstream hooks that check storage availability.
export const isIndexedDBAvailable = isStorageAvailable

function migrateLegacyVersions(session: ChatSession): ChatSession {
    if (
        (session.versions && session.versions.length > 0) ||
        !Array.isArray(session.diagramHistory) ||
        session.diagramHistory.length === 0
    ) {
        return session
    }
    const versions: DiagramVersion[] = session.diagramHistory.map(
        (entry, index) => {
            const beforeXml =
                index === 0
                    ? ""
                    : session.diagramHistory?.[index - 1]?.xml || ""
            const diff = diffDiagrams(beforeXml, entry.xml)
            return {
                id: `legacy-${index + 1}`,
                number: index + 1,
                xml: entry.xml,
                ...(index === (session.diagramHistory?.length ?? 0) - 1 &&
                beforeXml
                    ? { beforeXml }
                    : {}),
                svg: entry.svg || "",
                summary: diff.summary,
                fromScratch: index === 0,
                touchedIds: diff.touchedIds,
                turnIndex: index,
                ...(entry.xml === session.diagramXml ? { onCanvas: true } : {}),
            }
        },
    )
    return { ...session, versions }
}

export async function getAllSessionMetadata(): Promise<SessionMetadata[]> {
    if (!isStorageAvailable()) return []
    const sessions = await listDocuments<ChatSession>("sessions")
    return sessions
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .map((s) => ({
            id: s.id,
            title: s.title,
            createdAt: s.createdAt,
            updatedAt: s.updatedAt,
            messageCount: s.messages.length,
            hasDiagram: !!s.diagramXml?.trim(),
            thumbnailDataUrl: s.thumbnailDataUrl,
        }))
}

export async function getSession(id: string): Promise<ChatSession | null> {
    if (!isStorageAvailable()) return null
    const session = await readDocument<ChatSession>("sessions", id)
    return session ? migrateLegacyVersions(session) : null
}

let saveError: unknown
export const lastSaveError = () => saveError

export async function saveSession(session: ChatSession): Promise<boolean> {
    saveError = undefined
    if (!isStorageAvailable()) return false
    try {
        await writeDocument("sessions", session.id, session)
        return true
    } catch (error) {
        console.error("Failed to save session:", error)
        saveError = error
        return false
    }
}

export async function deleteSession(id: string): Promise<void> {
    if (!isStorageAvailable()) return
    await removeDocument("sessions", id)
}

export async function readSessionCount(): Promise<number | null> {
    if (!isStorageAvailable()) return null
    try {
        return (await getAllSessionMetadata()).length
    } catch (error) {
        console.error("Failed to read session count:", error)
        return null
    }
}

export async function getSessionCount(): Promise<number> {
    return (await readSessionCount()) ?? 0
}

// Background saves can observe the same excess. Serialize only the eviction
// decisions and deletes within each workspace, never the foreground save.
const evictionQueues = new WeakMap<AbortSignal, Promise<void>>()

export async function enforceSessionLimit(
    keep?: (id: string) => boolean,
): Promise<string[]> {
    if (!isStorageAvailable()) return []
    const signal = currentNimiSessionSignal()
    const excess = (await getAllSessionMetadata()).length - MAX_SESSIONS
    if (excess <= 0) return []

    const previous = evictionQueues.get(signal) ?? Promise.resolve()
    const result = previous.then(async () => {
        const deleted: string[] = []
        while (deleted.length < excess) {
            signal.throwIfAborted()
            const sessions = await getAllSessionMetadata()
            signal.throwIfAborted()
            if (sessions.length <= MAX_SESSIONS) break
            // The user can open a different diagram while this list loads.
            const candidate = sessions.findLast(({ id }) => !keep?.(id))
            if (!candidate) break
            const removed = await removeDocument(
                "sessions",
                candidate.id,
                () => !keep?.(candidate.id),
            )
            if (removed) deleted.push(candidate.title)
        }
        return deleted
    })
    evictionQueues.set(
        signal,
        result.then(
            () => {},
            () => {},
        ),
    )
    return result
}

export async function renameSession(
    id: string,
    title: string,
): Promise<ChatSession | null | false> {
    const session = await getSession(id)
    if (!session) return null
    const updated = { ...session, title, updatedAt: Date.now() }
    return (await saveSession(updated)) && updated
}

export function createEmptySession(): ChatSession {
    return {
        id: nanoid(),
        title: "New Chat",
        createdAt: Date.now(),
        updatedAt: Date.now(),
        messages: [],
        xmlSnapshots: [],
        diagramXml: "",
    }
}

const MAX_TITLE_LENGTH = 100
const APPENDED_SECTIONS = /\n\n\[(PDF|File|URL):\s*[^\n]*\]\n[\s\S]*$/

export function extractTitle(messages: StoredMessage[]): string {
    const firstUserMessage = messages.find((m) => m.role === "user")
    if (!firstUserMessage) return "New Chat"

    const textPart = firstUserMessage.parts.find((p) => p.type === "text")
    if (!textPart || typeof textPart.text !== "string") return "New Chat"

    const text = textPart.text
        .replace(APPENDED_SECTIONS, "")
        .replace(/(?<![\w*])\*\*(\S(?:.*?\S)?)\*\*(?![\w*])/g, "$1")
        .replace(/^#+\s+/gm, "")
        .replace(/\s+/g, " ")
        .trim()
    if (!text) return "New Chat"

    if (text.length > MAX_TITLE_LENGTH) {
        return `${text.slice(0, MAX_TITLE_LENGTH).trim()}...`
    }
    return text
}

export function sanitizeMessage(message: unknown): StoredMessage | null {
    if (!message || typeof message !== "object") return null

    const msg = message as Record<string, unknown>
    if (!msg.id || !msg.role) return null

    const role = msg.role as string
    if (!["user", "assistant", "system"].includes(role)) return null

    let parts: Array<{ type: string; [key: string]: unknown }> = []
    if (Array.isArray(msg.parts)) {
        parts = msg.parts.map((part: unknown) => {
            if (!part || typeof part !== "object") return { type: "unknown" }
            const p = part as Record<string, unknown>
            const { isStreaming, streamingState, ...cleanPart } = p
            return cleanPart as { type: string; [key: string]: unknown }
        })
    }

    return {
        id: msg.id as string,
        role: role as "user" | "assistant" | "system",
        parts,
        ...(msg.metadata === undefined ? {} : { metadata: msg.metadata }),
    }
}

export function sanitizeMessages(messages: unknown[]): StoredMessage[] {
    return messages
        .map(sanitizeMessage)
        .filter((m): m is StoredMessage => m !== null)
}
