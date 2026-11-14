import { currentDrawingWorkspace } from "./nimi/remote-workspace"

/** Session selection changes client state on the same Next page, not its server route. */
export function replaceSessionRoute(id: string | null) {
    const url = new URL(window.location.href)
    if (id) url.searchParams.set("session", id)
    else url.searchParams.delete("session")
    url.searchParams.delete("nimi-document")
    const route = `${url.pathname}${url.search}${url.hash}`
    currentDrawingWorkspace()?.rememberRoute(route)
    // Next's public native-History integration updates useSearchParams as well.
    // Apply the URL synchronously before another scope can restore this page.
    window.history.replaceState(null, "", route)
}
