import { spawn } from "node:child_process"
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
import { packHostedWeb } from "@nimiplatform/app-tools/web/release"
import { parse as parseYaml } from "yaml"

const appRoot = process.cwd()
const requireFromApp = createRequire(path.join(appRoot, "package.json"))

const versionPattern =
    /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/u

const manifest = parseYaml(
    await readFile(path.join(appRoot, "nimi.app.yaml"), "utf8"),
)
const appId = manifest.app_id
const slug = manifest.public_slug
if (!appId || !slug) {
    throw new Error(
        "Declare app_id and public_slug in nimi.app.yaml before building a hosted Web release.",
    )
}
const version = process.env.NIMI_WEB_VERSION ?? manifest.version
if (typeof version !== "string" || !versionPattern.test(version)) {
    throw new Error(`Invalid Web release version: ${String(version)}`)
}

const clientId = process.env.NIMI_WEB_CLIENT_ID ?? `${appId}.web`
const origin = `https://${slug}.nimi.xyz`
const redirectUri = `${origin}/`
const officialWebBaseUrl = "https://nimi.ai"
const realmEnvironmentId = "production"

for (const [key, expected] of Object.entries({
    NIMI_WEB_ORIGIN: origin,
    NIMI_WEB_CLIENT_ID: clientId,
    NIMI_WEB_REDIRECT_URI: redirectUri,
    NIMI_WEB_REALM_ENVIRONMENT_ID: realmEnvironmentId,
    NIMI_WEB_OFFICIAL_WEB_URL: officialWebBaseUrl,
})) {
    if (process.env[key] !== undefined && process.env[key] !== expected) {
        throw new Error(`${key} conflicts with hosted Web identity.`)
    }
}

const webConfig = {
    credentialMode: "same-origin-cookie",
    appId,
    clientId,
    realmEnvironmentId,
    officialWebBaseUrl,
    realmBaseUrl: origin,
    redirectUri,
}

const bundleInfo = {
    format: "nimi.web-bundle/v1",
    app_id: appId,
    slug,
    version,
    client_id: clientId,
    origin,
    redirect_uri: redirectUri,
    official_web_url: officialWebBaseUrl,
    realm_environment_id: realmEnvironmentId,
    entry: "index.html",
    app_access: manifest.app_access,
    capability_contract_refs: manifest.capability_contract_refs ?? [],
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
            return rel !== "drawio" && !rel.startsWith("drawio/")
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

    // Copy verified bundled draw.io editor under _releases/<version>/drawio
    // excluding unused third-party cloud OAuth helper pages
    const excludedDrawioHtml = new Set([
        ".version",
        "dropbox.html",
        "github.html",
        "gitlab.html",
        "onedrive3.html",
        "teams.html",
    ])
    const stagedDrawioDir = path.join(releaseDir, "drawio")
    await cp(path.join(appRoot, "public", "drawio"), stagedDrawioDir, {
        recursive: true,
        filter: (src) => !excludedDrawioHtml.has(path.basename(src)),
    })

    // Rewrite relative script/stylesheet URLs in staged draw.io HTML to versioned root paths
    for (const entry of await readdir(stagedDrawioDir, {
        withFileTypes: true,
    })) {
        if (!entry.isFile() || !entry.name.endsWith(".html")) continue
        const htmlPath = path.join(stagedDrawioDir, entry.name)
        let html = await readFile(htmlPath, "utf8")
        const drawioPrefix = `/_releases/${version}/drawio/`
        html = html.replace(
            /(<script\b[^>]*\bsrc\s*=\s*["'])(?!https?:|\/|data:)([^"']+)(["'])/giu,
            (_, pre, relUrl, post) =>
                `${pre}${drawioPrefix}${relUrl.replace(/^\.\//, "")}${post}`,
        )
        html = html.replace(
            /(<link\b[^>]*\bhref\s*=\s*["'])(?!https?:|\/|data:)([^"']+)(["'])/giu,
            (_, pre, relUrl, post) =>
                `${pre}${drawioPrefix}${relUrl.replace(/^\.\//, "")}${post}`,
        )
        await writeFile(htmlPath, html, "utf8")
    }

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

    await writeFile(
        path.join(bundleDir, "nimi-web-bundle.json"),
        `${JSON.stringify(bundleInfo, null, 2)}\n`,
        "utf8",
    )

    const entries = await verifyStaticLayout(bundleDir)
    for (const [rel, full] of entries) {
        if (!rel.endsWith(".html")) continue
        const html = await readFile(full, "utf8")
        for (const match of html.matchAll(
            /<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/giu,
        )) {
            if (
                !match[1].startsWith(`/_releases/${version}/`) ||
                !entries.has(match[1].slice(1))
            ) {
                throw new Error(
                    `Invalid HTML script entry in ${rel}: ${match[1]}`,
                )
            }
        }
    }

    await mkdir(path.dirname(archivePath), { recursive: true })
    await rm(archivePath, { force: true })
    await packHostedWeb(bundleDir, archivePath)

    // Keep unpacked copy in dist/nimi-web/static for local static-server verification
    const unpackedOut = path.join(appRoot, "dist", "nimi-web", "static")
    await rm(unpackedOut, { recursive: true, force: true })
    await cp(bundleDir, unpackedOut, { recursive: true })

    console.log(`Hosted Web release archive: ${archivePath}`)
    console.log(`Unpacked static preview: ${unpackedOut}`)
} finally {
    await rm(workRoot, { recursive: true, force: true })
}
