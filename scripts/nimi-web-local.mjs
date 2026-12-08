import { existsSync, readFileSync } from "node:fs"
import { createServer } from "node:http"
import { createRequire } from "node:module"
import path from "node:path"
import {
    createNimiLocalWebDevServer,
    DEV_SHELL_JS_PATH,
    resolveAppShellBrowserDir,
} from "@nimiplatform/app-tools/web"

const root = path.resolve(import.meta.dirname, "..")
const shellDir = resolveAppShellBrowserDir(root)
const dev = await createNimiLocalWebDevServer({
    root,
    publicDir: path.join(root, "public"),
})
process.env.NIMI_DRAWIO_CARRIER = "web"
process.env.NIMI_DRAWIO_LOCAL_CONFIG = JSON.stringify(dev.config)
const next = createRequire(import.meta.url)("next")
const app = next({
    dev: true,
    webpack: true,
    dir: root,
    hostname: dev.host,
    port: dev.port,
})
await app.prepare()
const handle = app.getRequestHandler()
const server = createServer((request, response) =>
    dev.middleware(request, response, () => {
        const pathname = (request.url || "/").split("?")[0]
        if (pathname === DEV_SHELL_JS_PATH) {
            const shellFile = shellDir ? path.join(shellDir, "shell.js") : null
            if (!shellFile || !existsSync(shellFile)) {
                response.writeHead(404, {
                    "Content-Type": "text/plain; charset=utf-8",
                    "Cache-Control": "no-store",
                })
                response.end("Not found.")
                return
            }
            const bytes = readFileSync(shellFile)
            response.writeHead(200, {
                "Content-Type": "text/javascript; charset=utf-8",
                "Content-Length": String(bytes.byteLength),
                "Cache-Control": "no-store",
                "X-Content-Type-Options": "nosniff",
                "Cross-Origin-Resource-Policy": "same-origin",
                "X-Nimi-Shell-Version": "dev",
            })
            if (request.method === "HEAD") {
                response.end()
            } else {
                response.end(bytes)
            }
            return
        }
        return handle(request, response)
    }),
)
server.listen(dev.port, dev.host)
for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, async () => {
        server.close()
        await app.close()
        process.exit(0)
    })
