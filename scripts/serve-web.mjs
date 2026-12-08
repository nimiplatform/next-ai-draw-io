import { existsSync, readFileSync } from "node:fs"
import https from "node:https"
import path from "node:path"
import {
    DEV_SHELL_JS_PATH,
    readWebDevelopment,
    resolveAppShellBrowserDir,
} from "@nimiplatform/app-tools/web"
import next from "next"
import { parse } from "yaml"
import { readMobileAccess } from "./mobile-config.mjs"

const isMobile = process.env.NIMI_DRAWIO_CARRIER === "mobile"
const distDir = isMobile ? ".next-mobile" : ".next-web"
const shellDir = resolveAppShellBrowserDir(process.cwd())
const { site } = readWebDevelopment(
    parse(readFileSync("nimi.app.yaml", "utf8")),
)
const build = JSON.parse(
    readFileSync(path.join(distDir, "required-server-files.json"), "utf8"),
)
if (
    build.config.env.NEXT_PUBLIC_NIMI_WEB_CONFIG !==
    JSON.stringify(
        readWebDevelopment(parse(readFileSync("nimi.app.yaml", "utf8"))).config,
    )
)
    throw new Error(
        "Rebuild the optimized Web renderer for this declared source.",
    )
if (
    isMobile &&
    process.env.NIMI_DEV_REALM === "local" &&
    build.config.env.NEXT_PUBLIC_NIMI_MOBILE_CONFIG !==
        JSON.stringify(readMobileAccess("local"))
)
    throw new Error("Rebuild the optimized renderer for this Android source.")
const app = next({
    dev: false,
    hostname: site.hostname,
    port: Number(site.port),
})
await app.prepare()
const handle = app.getRequestHandler()
const server = https.createServer(
    {
        key: readFileSync(process.env.NIMI_WEB_TLS_KEY),
        cert: readFileSync(process.env.NIMI_WEB_TLS_CERT),
    },
    (request, response) => {
        const pathname = (request.url || "/").split("?")[0]
        if (!isMobile && pathname === DEV_SHELL_JS_PATH) {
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
    },
)
server.listen(Number(site.port), "127.0.0.1", () =>
    console.log(`Draw.io local optimized renderer: ${site.origin}`),
)
for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, () => server.close(() => void app.close()))
