import type { NimiAppScope, NimiShellSlotState } from "@nimiplatform/app-shell"
import { bindNimiDocument } from "./client"

export interface DrawingWorkspace {
    getScope(): NimiAppScope | null
    subscribe(listener: () => void): () => void
    identitySignal: AbortSignal
    identityKey: string
    android: boolean
    sdkInput<T>(input: T): T
    rememberRoute(route: string): void
    readDraft(key: string): unknown
    writeDraft(key: string, value: unknown): void
    chooseFiles(input: HTMLInputElement, kind: string): void
    saveFile(blob: Blob, filename: string): Promise<"saved" | "cancelled">
    getSlotState?(slotId: string): NimiShellSlotState | null
    openModelDrawer?(slotId?: string): void
    subscribeShell?(listener: () => void): () => void
}

declare global {
    interface Window {
        nimiDrawingDocument?: (source: Window) => DrawingWorkspace
    }
}

let workspace: DrawingWorkspace | undefined
export function attachDrawingDocument() {
    if (workspace) return workspace
    if (
        window.parent === window ||
        window.parent.location.origin !== location.origin
    )
        throw new Error("Open the drawing through its Nimi entry.")
    const bound = window.parent.nimiDrawingDocument?.(window)
    if (!bound) throw new Error("The original drawing connection has ended.")
    bindNimiDocument(
        bound.getScope,
        bound.identityKey,
        bound.sdkInput,
        bound.subscribe,
    )
    workspace = bound
    return bound
}

export function currentDrawingWorkspace() {
    workspace?.identitySignal.throwIfAborted()
    return workspace
}
const draftKey = (key: string) =>
    `${location.pathname}?session=${new URLSearchParams(location.search).get("session") || ""}:${key}`
export function readDrawingDraft<T>(key: string): T | undefined {
    return currentDrawingWorkspace()?.readDraft(draftKey(key)) as T | undefined
}
export function writeDrawingDraft(key: string, value: unknown) {
    if (!workspace || workspace.identitySignal.aborted) return
    workspace.writeDraft(draftKey(key), value)
}

/** Main-frame file selection also covers the bundled editor's attached file inputs. */
export function watchDrawingFileInputs(bound: DrawingWorkspace) {
    if (!bound.android) return () => {}
    const cleanup: Array<() => void> = []
    const observed = new WeakSet<Document>()
    const frames = new WeakSet<HTMLIFrameElement>()
    function observe(doc: Document, kind: string) {
        if (observed.has(doc)) return
        observed.add(doc)
        const click = (event: Event) => {
            const input = event.target as HTMLInputElement
            if (
                input?.tagName !== "INPUT" ||
                input.type !== "file" ||
                input.disabled
            )
                return
            event.preventDefault()
            event.stopImmediatePropagation()
            bound.identitySignal.throwIfAborted()
            bound.chooseFiles(input, input.dataset.nimiFileKind || kind)
        }
        doc.addEventListener("click", click, true)
        cleanup.push(() => doc.removeEventListener("click", click, true))
        const scan = () => {
            for (const frame of doc.querySelectorAll("iframe")) {
                if (frames.has(frame)) continue
                const url = new URL(frame.src, location.href)
                if (
                    url.origin !== location.origin ||
                    url.pathname !== "/drawio/index.html"
                )
                    continue
                frames.add(frame)
                const load = () => {
                    if (frame.contentDocument)
                        observe(frame.contentDocument, "drawing-import")
                }
                frame.addEventListener("load", load)
                cleanup.push(() => frame.removeEventListener("load", load))
                if (frame.contentDocument?.readyState === "complete") load()
            }
        }
        const observer = new MutationObserver(scan)
        observer.observe(doc, { childList: true, subtree: true })
        cleanup.push(() => observer.disconnect())
        scan()
    }
    observe(document, "attachment")
    return () => {
        for (const dispose of cleanup) dispose()
    }
}
