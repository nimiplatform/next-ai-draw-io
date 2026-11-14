import { inflateRaw } from "pako"

/** Expand the complete editor export for internal editing, preserving every page. */
export function expandDrawingDocument(xml: string): string {
    const parser = new DOMParser()
    const document = parser.parseFromString(xml, "text/xml")
    if (document.querySelector("parsererror"))
        throw new Error("The editor returned invalid drawing XML.")
    const root = document.documentElement
    if (root.tagName === "mxGraphModel") return xml
    if (root.tagName !== "mxfile")
        throw new Error("The editor did not return a complete drawing.")
    const pages = Array.from(root.children).filter(
        (element) => element.tagName === "diagram",
    )
    if (!pages.length) throw new Error("The drawing has no pages.")
    for (const page of pages) {
        if (
            page.children.length === 1 &&
            page.firstElementChild?.tagName === "mxGraphModel"
        )
            continue
        if (page.children.length)
            throw new Error("The editor returned an invalid drawing page.")
        const bytes = Uint8Array.from(
            atob((page.textContent || "").trim()),
            (character) => character.charCodeAt(0),
        )
        const expanded = decodeURIComponent(inflateRaw(bytes, { to: "string" }))
        const model = parser.parseFromString(expanded, "text/xml")
        if (
            model.querySelector("parsererror") ||
            model.documentElement.tagName !== "mxGraphModel"
        )
            throw new Error(
                "The editor returned invalid compressed drawing XML.",
            )
        page.replaceChildren(document.importNode(model.documentElement, true))
    }
    root.setAttribute("compressed", "false")
    return new XMLSerializer().serializeToString(document)
}
