import { spawn } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { createRequire } from "node:module"
import path from "node:path"
import { resolveDevelopmentRealm } from "@nimiplatform/app-tools/development"
import { readWebDevelopment } from "@nimiplatform/app-tools/web"
import { parse } from "yaml"
import { nextServerEnvironment } from "../electron/main/nimi-launch.ts"

const mode = process.argv[2]
if (mode !== "dev" && mode !== "build") throw new Error("Expected dev or build")
const root = path.resolve(import.meta.dirname, "..")
if (mode === "dev" && process.env.NIMI_WEB_LOCAL_DEV === "1") {
    await import("./nimi-web-local.mjs")
} else {
    runDeclaredWeb()
}

function runDeclaredWeb() {
    const envPath = path.join(root, ".env.web.local")
    if (existsSync(envPath)) process.loadEnvFile(envPath)
    const { site } = readWebDevelopment(
        parse(readFileSync(path.join(root, "nimi.app.yaml"), "utf8")),
    )
    const selectedRealm = resolveDevelopmentRealm()
    const optimized = process.env.NIMI_DRAWIO_OPTIMIZED_WEB === "1"
    const args =
        mode === "build"
            ? ["build", "--webpack"]
            : [
                  "dev",
                  "--webpack",
                  "--hostname",
                  "127.0.0.1",
                  "--port",
                  site.port,
                  "--experimental-https",
                  "--experimental-https-key",
                  required("NIMI_WEB_TLS_KEY"),
                  "--experimental-https-cert",
                  required("NIMI_WEB_TLS_CERT"),
              ]
    function required(key) {
        const value = process.env[key]
        if (!value)
            throw new Error(
                `Set ${key} in .env.web.local to a browser-trusted certificate file`,
            )
        return path.resolve(root, value)
    }
    const require = createRequire(import.meta.url)
    const child = spawn(
        process.execPath,
        optimized && mode === "dev"
            ? [path.join(root, "scripts/serve-web.mjs")]
            : [require.resolve("next/dist/bin/next"), ...args],
        {
            cwd: root,
            stdio: "inherit",
            windowsHide: true,
            env: {
                ...nextServerEnvironment(Number(site.port), process.env),
                NODE_ENV:
                    mode === "dev" && !optimized ? "development" : "production",
                NIMI_DRAWIO_CARRIER:
                    process.env.NIMI_DRAWIO_CARRIER === "mobile"
                        ? "mobile"
                        : "web",
                NIMI_DEV_REALM: selectedRealm.name,
                ...(optimized ? { NIMI_DRAWIO_OPTIMIZED_WEB: "1" } : {}),
                ...(mode === "dev"
                    ? {
                          NIMI_WEB_TLS_KEY: required("NIMI_WEB_TLS_KEY"),
                          NIMI_WEB_TLS_CERT: required("NIMI_WEB_TLS_CERT"),
                      }
                    : {}),
            },
        },
    )
    for (const signal of ["SIGINT", "SIGTERM"])
        process.once(signal, () => child.kill(signal))
    child.once("error", (error) => {
        console.error(error.message)
        process.exitCode = 1
    })
    child.once("exit", (code) => {
        process.exitCode = code ?? 1
    })
}
