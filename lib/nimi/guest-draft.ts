import { nanoid } from "nanoid"
import { isRealDiagram } from "@/lib/utils"
import { isNimiRuntimeConnected } from "./client"

const GUEST_DRAFT_STORAGE_KEY = "next-ai-draw-io:guest-draft:v1"

export interface GuestDrawingDraft {
    id: string
    xml: string
    title: string | null
    prompt: string
    updatedAt: number
}

export function isSameGuestDraft(
    a: GuestDrawingDraft,
    b: GuestDrawingDraft,
): boolean {
    return (
        a.id === b.id &&
        a.xml === b.xml &&
        a.title === b.title &&
        a.prompt === b.prompt &&
        a.updatedAt === b.updatedAt
    )
}

export function readGuestDraft(): GuestDrawingDraft | null {
    if (typeof window === "undefined") return null
    try {
        const raw = window.sessionStorage.getItem(GUEST_DRAFT_STORAGE_KEY)
        if (!raw) return null
        const parsed = JSON.parse(raw) as Partial<GuestDrawingDraft> | null
        if (
            !parsed ||
            typeof parsed.xml !== "string" ||
            !isRealDiagram(parsed.xml)
        ) {
            return null
        }
        return {
            id: typeof parsed.id === "string" ? parsed.id : "",
            xml: parsed.xml,
            title: typeof parsed.title === "string" ? parsed.title : null,
            prompt: typeof parsed.prompt === "string" ? parsed.prompt : "",
            updatedAt:
                typeof parsed.updatedAt === "number" ? parsed.updatedAt : 0,
        }
    } catch {
        return null
    }
}

export function writeGuestDraft(
    draft: Omit<GuestDrawingDraft, "id" | "updatedAt">,
): GuestDrawingDraft | null {
    if (typeof window === "undefined") return null
    // Never write a connected Nimi runtime's private diagram into guest draft storage.
    if (isNimiRuntimeConnected()) return null
    try {
        if (!isRealDiagram(draft.xml)) {
            window.sessionStorage.removeItem(GUEST_DRAFT_STORAGE_KEY)
            return null
        }
        const existing = readGuestDraft()
        if (
            existing?.id &&
            existing.xml === draft.xml &&
            existing.title === draft.title &&
            existing.prompt === draft.prompt
        ) {
            return existing
        }
        const record: GuestDrawingDraft = {
            id: nanoid(),
            xml: draft.xml,
            title: draft.title,
            prompt: draft.prompt,
            updatedAt: Date.now(),
        }
        window.sessionStorage.setItem(
            GUEST_DRAFT_STORAGE_KEY,
            JSON.stringify(record),
        )
        return record
    } catch {
        // Ignore browser storage quota or privacy-mode errors
        return null
    }
}

export function clearMatchingGuestDraft(expected: GuestDrawingDraft): boolean {
    if (typeof window === "undefined") return false
    const current = readGuestDraft()
    if (!current || !isSameGuestDraft(current, expected)) return false
    clearGuestDraft()
    return true
}

export function clearGuestDraft(): void {
    if (typeof window === "undefined") return
    try {
        window.sessionStorage.removeItem(GUEST_DRAFT_STORAGE_KEY)
    } catch {
        // Ignore browser storage errors
    }
}
