import { createServer } from "node:http"
import { createRequire } from "node:module"
import path from "node:path"
import { createNimiLocalWebDevServer } from "@nimiplatform/app-tools/web"

const root = path.resolve(import.meta.dirname, "..")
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
    dev.middleware(request, response, () => handle(request, response)),
)
server.listen(dev.port, dev.host)
for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, async () => {
        server.close()
        await app.close()
        process.exit(0)
    })
