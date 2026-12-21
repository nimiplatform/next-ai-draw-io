import { isRealDiagram } from "@/lib/utils"
import { hasAuthenticatedNimiIdentity } from "./runtime-guard"

const GUEST_DRAFT_STORAGE_KEY = "next-ai-draw-io:guest-draft:v1"

export interface GuestDrawingDraft {
    xml: string
    title: string | null
    prompt: string
    updatedAt: number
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
            xml: parsed.xml,
            title: typeof parsed.title === "string" ? parsed.title : null,
            prompt: typeof parsed.prompt === "string" ? parsed.prompt : "",
            updatedAt:
                typeof parsed.updatedAt === "number"
                    ? parsed.updatedAt
                    : Date.now(),
        }
    } catch {
        return null
    }
}

export function writeGuestDraft(
    draft: Omit<GuestDrawingDraft, "updatedAt">,
): void {
    if (typeof window === "undefined") return
    // Never write an authenticated account's private diagram into guest draft storage.
    if (hasAuthenticatedNimiIdentity()) return
    try {
        if (!isRealDiagram(draft.xml)) {
            window.sessionStorage.removeItem(GUEST_DRAFT_STORAGE_KEY)
            return
        }
        const record: GuestDrawingDraft = {
            xml: draft.xml,
            title: draft.title,
            prompt: draft.prompt,
            updatedAt: Date.now(),
        }
        window.sessionStorage.setItem(
            GUEST_DRAFT_STORAGE_KEY,
            JSON.stringify(record),
        )
    } catch {
        // Ignore browser storage quota or privacy-mode errors
    }
}

export function clearGuestDraft(): void {
    if (typeof window === "undefined") return
    try {
        window.sessionStorage.removeItem(GUEST_DRAFT_STORAGE_KEY)
    } catch {
        // Ignore browser storage errors
    }
}
