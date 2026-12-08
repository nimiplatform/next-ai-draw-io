import { invokeShell } from "@nimiplatform/kit/shell/renderer/bridge"
import { asNimiError } from "@nimiplatform/sdk"
import { currentNimiSessionSignal } from "./client"
import { currentDrawingWorkspace } from "./remote-workspace"

export type ExportResult = "saved" | "download-started" | "cancelled"

export async function saveExport(
    filename: string,
    content: string | Blob,
): Promise<ExportResult> {
    const signal = currentNimiSessionSignal()
    if (
        process.env.NEXT_PUBLIC_NIMI_DRAWIO_CARRIER === "web" ||
        process.env.NEXT_PUBLIC_NIMI_DRAWIO_CARRIER === "mobile"
    ) {
        const blob =
            content instanceof Blob
                ? content
                : content.startsWith("data:")
                  ? await (await fetch(content, { signal })).blob()
                  : new Blob([content], {
                        type: filename.endsWith(".json")
                            ? "application/json"
                            : "application/xml",
                    })
        signal.throwIfAborted()
        const workspace = currentDrawingWorkspace()
        if (workspace?.android) return workspace.saveFile(blob, filename)
        const url = URL.createObjectURL(blob)
        const link = document.createElement("a")
        link.href = url
        link.download = filename.replace(/[\\/:*?"<>|\0]/g, "-")
        link.click()
        setTimeout(() => URL.revokeObjectURL(url), 1500)
        return "download-started"
    }
    let encoding: "utf8" | "base64" = "utf8"
    let data: string
    if (content instanceof Blob) data = await content.text()
    else if (content.startsWith("data:")) {
        const comma = content.indexOf(",")
        if (comma < 0) throw new Error("Invalid exported image.")
        const header = content.slice(0, comma)
        if (header.endsWith(";base64")) {
            encoding = "base64"
            data = content.slice(comma + 1)
        } else data = decodeURIComponent(content.slice(comma + 1))
    } else data = content
    try {
        signal.throwIfAborted()
        const result = await invokeShell<{ saved: boolean }>(
            "drawio.file.save",
            { filename, content: data, encoding },
        )
        signal.throwIfAborted()
        return result.saved ? "saved" : "cancelled"
    } catch (error) {
        throw asNimiError(error)
    }
}
