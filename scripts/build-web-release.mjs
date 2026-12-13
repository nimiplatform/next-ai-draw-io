import { spawn } from "node:child_process"
import { createHash } from "node:crypto"
import {
    cp,
    mkdir,
    readdir,
    readFile,
    rename,
    rm,
    symlink,
    writeFile,
} from "node:fs/promises"
import { createRequire } from "node:module"
import path from "node:path"
import {
    hostedWebViteConfig,
    packHostedWeb,
} from "@nimiplatform/app-tools/web/release"

const appRoot = process.cwd()
const requireFromApp = createRequire(path.join(appRoot, "package.json"))

const manifestSource = await readFile(
    path.join(appRoot, "nimi.app.yaml"),
    "utf8",
)
const packageJson = JSON.parse(
    await readFile(path.join(appRoot, "package.json"), "utf8"),
)
const version = process.env.NIMI_WEB_VERSION ?? packageJson.version
const isLocal =
    process.argv.includes("--local") ||
    process.env.NIMI_WEB_LOCAL_STATIC === "1"
const hostedConfig = hostedWebViteConfig(
    manifestSource,
    process.env,
    "same-origin-cookie",
    { root: appRoot, version, production: !isLocal },
)
const webConfig = JSON.parse(hostedConfig.define.__NIMI_APP_WEB_CONFIG__)
const hostedAssets = new Map()
hostedConfig.plugins[0].generateBundle.call({
    emitFile({ fileName, source }) {
        hostedAssets.set(fileName, source)
    },
})
if (!hostedAssets.has("nimi-web-bundle.json")) {
    throw new Error("Hosted Web release did not emit nimi-web-bundle.json.")
}

const archivePath = path.resolve(
    appRoot,
    process.env.NIMI_WEB_ARCHIVE ??
        path.join("dist", "nimi-web", `nimi-web-${version}.zip`),
)

function runNode(scriptPath, args, cwd, extraEnv = {}) {
    return new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [scriptPath, ...args], {
            cwd,
            stdio: "inherit",
            windowsHide: true,
            env: {
                ...process.env,
                ...extraEnv,
            },
        })
        child.once("error", reject)
        child.once("exit", (code, signal) =>
            code === 0
                ? resolve()
                : reject(
                      new Error(
                          `Command failed (${signal || code}): ${path.basename(scriptPath)}`,
                      ),
                  ),
        )
    })
}

await runNode(path.join(appRoot, "scripts", "prepare-drawio.mjs"), [], appRoot)

const workRoot = path.join(appRoot, ".nimi", "local", "web-release-stage")
const stageDir = path.join(workRoot, "project")
const exportRel = "out-static"
const bundleDir = path.join(stageDir, exportRel)

await rm(workRoot, { recursive: true, force: true })
await mkdir(stageDir, { recursive: true })

try {
    // Link node_modules (junction on Windows, symlink on Unix) so Next builds without reinstalling
    await symlink(
        path.join(appRoot, "node_modules"),
        path.join(stageDir, "node_modules"),
        process.platform === "win32" ? "junction" : "dir",
    )

    for (const item of [
        "package.json",
        "pnpm-workspace.yaml",
        "tsconfig.json",
        "next.config.ts",
        "postcss.config.mjs",
        "nimi.app.yaml",
        "LICENSE",
    ]) {
        await cp(path.join(appRoot, item), path.join(stageDir, item)).catch(
            (err) => {
                if (err.code !== "ENOENT") throw err
            },
        )
    }

    await mkdir(path.join(stageDir, "electron"), { recursive: true })
    await cp(
        path.join(appRoot, "electron", "electron.d.ts"),
        path.join(stageDir, "electron", "electron.d.ts"),
    )

    for (const dir of [
        "components",
        "contexts",
        "hooks",
        "lib",
        "stores",
        "docs",
        "scripts",
        "packages",
    ]) {
        await cp(path.join(appRoot, dir), path.join(stageDir, dir), {
            recursive: true,
        })
    }

    // Stage app/ without Node-only API routes, catch-all server 404, or dynamic sitemap/robots
    await cp(path.join(appRoot, "app"), path.join(stageDir, "app"), {
        recursive: true,
        filter: (src) => {
            const rel = path
                .relative(path.join(appRoot, "app"), src)
                .split(path.sep)
                .join("/")
            if (
                rel === "api" ||
                rel.startsWith("api/") ||
                rel.includes("[...rest]") ||
                rel === "robots.ts" ||
                rel === "sitemap.ts" ||
                rel === "manifest.ts"
            ) {
                return false
            }
            return true
        },
    })

    // Stage public/ without drawio (drawio is placed directly under _releases/<version>/drawio)
    // and without platform-routing files rejected by Nimi Web Hosting verification
    const excludedPublicRootFiles = new Set([
        "_headers",
        "_redirects",
        "_routes.json",
        "_worker.js",
        "ceb7fe43b07da888ab10a0390fdd428d.txt",
    ])
    await cp(path.join(appRoot, "public"), path.join(stageDir, "public"), {
        recursive: true,
        filter: (src) => {
            const rel = path
                .relative(path.join(appRoot, "public"), src)
                .split(path.sep)
                .join("/")
            if (excludedPublicRootFiles.has(rel)) return false
            return (
                rel !== "drawio" &&
                !rel.startsWith("drawio/") &&
                rel !== "scripts" &&
                !rel.startsWith("scripts/")
            )
        },
    })

    const nextBin = requireFromApp.resolve("next/dist/bin/next")
    await runNode(nextBin, ["build", "--webpack"], stageDir, {
        NODE_ENV: "production",
        NIMI_DRAWIO_CARRIER: "web",
        NIMI_DRAWIO_STATIC_EXPORT: "1",
        NIMI_WEB_RELEASE_VERSION: version,
        NIMI_WEB_EXPORT_DIR: exportRel,
        NIMI_HOSTED_WEB_CONFIG_JSON: JSON.stringify(webConfig),
    })

    const releaseDir = path.join(bundleDir, "_releases", version)
    await mkdir(releaseDir, { recursive: true })

    // Move _next under _releases/<version>/_next to match assetPrefix
    await rename(path.join(bundleDir, "_next"), path.join(releaseDir, "_next"))

    // Normalize bracket/parenthesis directory & file segments inside _next/static
    // so HTML <script src="..."> paths match archive entry names without URL-encoding drift.
    const replacements = []
    async function normalizeTree(dir) {
        const entries = await readdir(dir, { withFileTypes: true })
        for (const entry of entries) {
            const oldPath = path.join(dir, entry.name)
            const safeName = entry.name.replace(/[()[\]]/g, "_")
            let currentPath = oldPath
            if (safeName !== entry.name) {
                const newPath = path.join(dir, safeName)
                await rename(oldPath, newPath)
                const relOld = path
                    .relative(bundleDir, oldPath)
                    .split(path.sep)
                    .join("/")
                const relNew = path
                    .relative(bundleDir, newPath)
                    .split(path.sep)
                    .join("/")
                replacements.push([relOld, relNew])
                replacements.push([encodeURI(relOld), relNew])
                replacements.push([
                    relOld
                        .replaceAll("(", "%28")
                        .replaceAll(")", "%29")
                        .replaceAll("[", "%5B")
                        .replaceAll("]", "%5D"),
                    relNew,
                ])
                // Also relative inside _next/static/
                const shortOld = relOld.replace(
                    `_releases/${version}/_next/`,
                    "",
                )
                const shortNew = relNew.replace(
                    `_releases/${version}/_next/`,
                    "",
                )
                replacements.push([shortOld, shortNew])
                replacements.push([
                    shortOld
                        .replaceAll("(", "%28")
                        .replaceAll(")", "%29")
                        .replaceAll("[", "%5B")
                        .replaceAll("]", "%5D"),
                    shortNew,
                ])
                currentPath = newPath
            }
            if (entry.isDirectory()) {
                await normalizeTree(currentPath)
            }
        }
    }
    await normalizeTree(path.join(releaseDir, "_next"))

    async function rewriteReferences(dir) {
        for (const entry of await readdir(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name)
            if (entry.isDirectory()) {
                await rewriteReferences(full)
            } else if (/\.(?:html|[cm]?js|json|txt)$/iu.test(entry.name)) {
                let text = await readFile(full, "utf8")
                let changed = false
                for (const [from, to] of replacements) {
                    if (from !== to && text.includes(from)) {
                        text = text.replaceAll(from, to)
                        changed = true
                    }
                }
                if (changed) await writeFile(full, text, "utf8")
            }
        }
    }
    if (replacements.length > 0) {
        // Sort longest-first so nested path replacements are exact
        replacements.sort((a, b) => b[0].length - a[0].length)
        await rewriteReferences(bundleDir)
    }

    // Copy verified bundled draw.io static assets under _releases/<version>/drawio
    // (HTML pages must NOT live under _releases/ per hosted-web bundle policy).
    const stagedDrawioDir = path.join(releaseDir, "drawio")
    await cp(path.join(appRoot, "public", "drawio"), stagedDrawioDir, {
        recursive: true,
        filter: (src) => {
            const name = path.basename(src)
            return name !== ".version" && !name.endsWith(".html")
        },
    })

    // Stage static bootstrap scripts under _releases/<version>/scripts so HTML
    // <script src="/_releases/<version>/scripts/*.js"> passes strict CSP & layout checks.
    await cp(
        path.join(appRoot, "public", "scripts"),
        path.join(releaseDir, "scripts"),
        { recursive: true },
    )

    // Place the draw.io HTML entry at /drawio/index.html outside _releases/,
    // pointing its <base>, scripts, and stylesheets to /_releases/<version>/drawio/.
    const drawioHtmlDir = path.join(bundleDir, "drawio")
    await mkdir(drawioHtmlDir, { recursive: true })
    const drawioPrefix = `/_releases/${version}/drawio/`
    let drawioHtml = await readFile(
        path.join(appRoot, "public", "drawio", "index.html"),
        "utf8",
    )
    drawioHtml = drawioHtml.replace(
        /<head>/iu,
        `<head>\n    <base href="${drawioPrefix}">`,
    )
    drawioHtml = drawioHtml.replace(
        /(<script\b[^>]*\bsrc\s*=\s*["'])(?!https?:|\/|data:)([^"']+)(["'])/giu,
        (_, pre, relUrl, post) =>
            `${pre}${drawioPrefix}${relUrl.replace(/^\.\//, "")}${post}`,
    )
    drawioHtml = drawioHtml.replace(
        /(<link\b[^>]*\bhref\s*=\s*["'])(?!https?:|\/|data:)([^"']+)(["'])/giu,
        (_, pre, relUrl, post) =>
            `${pre}${drawioPrefix}${relUrl.replace(/^\.\//, "")}${post}`,
    )
    await writeFile(path.join(drawioHtmlDir, "index.html"), drawioHtml, "utf8")

    // Externalize executable inline <script> blocks (such as Next.js RSC bootstrap
    // `self.__next_f.push(...)` chunks) into content-addressed same-origin files under
    // `_releases/<version>/inline/` so every HTML entry runs cleanly under the Hosted Web
    // Worker's strict `script-src 'self' 'wasm-unsafe-eval'` CSP without `'unsafe-inline'`.
    const inlineDir = path.join(releaseDir, "inline")
    async function externalizeInlineScripts(dir) {
        for (const entry of await readdir(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name)
            if (entry.isDirectory()) {
                if (entry.name === "_releases") continue
                await externalizeInlineScripts(full)
                continue
            }
            if (!entry.isFile() || !entry.name.endsWith(".html")) continue
            const html = await readFile(full, "utf8")
            let changed = false
            const rewritten = []
            let lastIndex = 0
            const scriptRe = /<script\b([^>]*)>([\s\S]*?)<\/script>/giu
            for (const match of html.matchAll(scriptRe)) {
                const start = match.index ?? 0
                const attrs = match[1] ?? ""
                const body = match[2] ?? ""
                const hasSrc = /\bsrc\s*=/iu.test(attrs)
                const typeMatch =
                    /\btype\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/iu.exec(
                        attrs,
                    )
                const rawType = (
                    typeMatch?.[1] ??
                    typeMatch?.[2] ??
                    typeMatch?.[3] ??
                    ""
                )
                    .trim()
                    .toLowerCase()
                const isDataScript =
                    rawType === "application/json" ||
                    rawType === "application/ld+json" ||
                    rawType === "importmap"
                if (hasSrc || isDataScript || !body.trim()) {
                    continue
                }
                if (/\b__next_s\b[\s\S]*?"children"\s*:/u.test(body)) {
                    throw new Error(
                        `Inline Next <Script> payload detected in ${full} (blocked by Hosted Web CSP script-src 'self')`,
                    )
                }
                await mkdir(inlineDir, { recursive: true })
                const digest = createHash("sha256")
                    .update(body, "utf8")
                    .digest("hex")
                    .slice(0, 16)
                const scriptRel = `_releases/${version}/inline/${digest}.js`
                await writeFile(path.join(bundleDir, scriptRel), body, "utf8")
                rewritten.push(html.slice(lastIndex, start))
                rewritten.push(`<script${attrs} src="/${scriptRel}"></script>`)
                lastIndex = start + match[0].length
                changed = true
            }
            if (changed) {
                rewritten.push(html.slice(lastIndex))
                await writeFile(full, rewritten.join(""), "utf8")
            }
        }
    }
    await externalizeInlineScripts(bundleDir)

    // Remove any Next RSC .txt metadata files outside _releases if desired? Keep static HTML & public assets clean;
    // ensure no stray root .js/.css/.wasm exists outside _releases/<version>/
    async function verifyStaticLayout(dir, relPrefix = "") {
        const map = new Map()
        for (const entry of await readdir(dir, { withFileTypes: true })) {
            const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name
            const full = path.join(dir, entry.name)
            if (entry.isDirectory()) {
                for (const [k, v] of await verifyStaticLayout(full, rel)) {
                    map.set(k, v)
                }
            } else if (entry.isFile()) {
                const expectedPrefix = `_releases/${version}/`
                if (
                    (rel.startsWith("_releases/") ||
                        /\.(?:[cm]?js|css|wasm)$/iu.test(rel)) &&
                    !rel.startsWith(expectedPrefix)
                ) {
                    throw new Error(
                        `Executable asset outside release directory: ${rel}`,
                    )
                }
                map.set(rel, full)
            }
        }
        return map
    }

    for (const [fileName, source] of hostedAssets) {
        const destination = path.join(bundleDir, fileName)
        await mkdir(path.dirname(destination), { recursive: true })
        await writeFile(destination, source)
    }

    const entries = await verifyStaticLayout(bundleDir)
    for (const [rel, full] of entries) {
        if (!rel.endsWith(".html")) continue
        const html = await readFile(full, "utf8")
        for (const match of html.matchAll(
            /<script\b([^>]*)>([\s\S]*?)<\/script>/giu,
        )) {
            const attrs = match[1] ?? ""
            const body = match[2] ?? ""
            const srcMatch = /\bsrc\s*=\s*["']([^"']+)["']/iu.exec(attrs)
            if (srcMatch) {
                if (
                    !srcMatch[1].startsWith(`/_releases/${version}/`) ||
                    !entries.has(srcMatch[1].slice(1))
                ) {
                    throw new Error(
                        `Invalid HTML script entry in ${rel}: ${srcMatch[1]}`,
                    )
                }
                continue
            }
            const typeMatch =
                /\btype\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/iu.exec(
                    attrs,
                )
            const rawType = (
                typeMatch?.[1] ??
                typeMatch?.[2] ??
                typeMatch?.[3] ??
                ""
            )
                .trim()
                .toLowerCase()
            const isDataScript =
                rawType === "application/json" ||
                rawType === "application/ld+json" ||
                rawType === "importmap"
            if (!isDataScript && body.trim()) {
                throw new Error(
                    `Executable inline <script> remaining in ${rel} (blocked by Hosted Web CSP script-src 'self')`,
                )
            }
        }
    }

    if (!isLocal) {
        await mkdir(path.dirname(archivePath), { recursive: true })
        await rm(archivePath, { force: true })
        await packHostedWeb(bundleDir, archivePath, { root: appRoot })
    }

    // Keep unpacked copy in dist/nimi-web/static for local static-server verification
    const unpackedOut = path.join(appRoot, "dist", "nimi-web", "static")
    await rm(unpackedOut, { recursive: true, force: true })
    await cp(bundleDir, unpackedOut, { recursive: true })

    if (!isLocal) {
        console.log(`Hosted Web release archive: ${archivePath}`)
    }
    console.log(`Unpacked static preview: ${unpackedOut}`)
} finally {
    await rm(workRoot, { recursive: true, force: true })
}
