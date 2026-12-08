import { readFile } from "node:fs/promises"
import path from "node:path"
import { resolveAppShellBrowserDir } from "@nimiplatform/app-tools/web"

export async function GET(): Promise<Response> {
    if (
        process.env.NIMI_DRAWIO_CARRIER !== "web" ||
        process.env.NIMI_DRAWIO_STATIC_EXPORT === "1"
    ) {
        return new Response("Not found.", {
            status: 404,
            headers: { "Cache-Control": "no-store" },
        })
    }

    const shellDir = resolveAppShellBrowserDir(process.cwd())
    if (!shellDir) {
        return new Response("App shell browser bundle unavailable.", {
            status: 404,
            headers: { "Cache-Control": "no-store" },
        })
    }

    try {
        const bytes = await readFile(path.join(shellDir, "shell.js"))
        return new Response(bytes, {
            status: 200,
            headers: {
                "Content-Type": "text/javascript; charset=utf-8",
                "Cache-Control": "no-store",
                "X-Content-Type-Options": "nosniff",
                "Cross-Origin-Resource-Policy": "same-origin",
                "X-Nimi-Shell-Version": "dev",
            },
        })
    } catch {
        return new Response("Not found.", {
            status: 404,
            headers: { "Cache-Control": "no-store" },
        })
    }
}
