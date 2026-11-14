import { readFileSync } from "node:fs"
import https from "node:https"
import { readWebDevelopment } from "@nimiplatform/app-tools/web"
import next from "next"
import { parse } from "yaml"
import { readMobileAccess } from "./mobile-config.mjs"

const { site } = readWebDevelopment(
    parse(readFileSync("nimi.app.yaml", "utf8")),
)
const build = JSON.parse(
    readFileSync(".next-web/required-server-files.json", "utf8"),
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
const server = https.createServer(
    {
        key: readFileSync(process.env.NIMI_WEB_TLS_KEY),
        cert: readFileSync(process.env.NIMI_WEB_TLS_CERT),
    },
    app.getRequestHandler(),
)
server.listen(Number(site.port), "127.0.0.1", () =>
    console.log(`Draw.io local optimized renderer: ${site.origin}`),
)
for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, () => server.close(() => void app.close()))
