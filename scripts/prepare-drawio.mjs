import { spawnSync } from "node:child_process"
import { copyFile, readFile } from "node:fs/promises"
import path from "node:path"

const root = process.cwd()
const fetchScript = path.join(root, "scripts", "fetch-drawio.mjs")
const result = spawnSync(process.execPath, [fetchScript], {
    cwd: root,
    stdio: "inherit",
    env: {
        ...process.env,
        NEXT_PUBLIC_DRAWIO_BASE_URL: "",
    },
})
if (result.status !== 0) {
    throw new Error(
        `Draw.io bundle preparation failed (${result.status ?? "signal"})`,
    )
}

const versionInfo = JSON.parse(
    await readFile(
        path.join(root, "packages/mcp-server/src/drawio-version.json"),
        "utf8",
    ),
)
const stamp = (
    await readFile(path.join(root, "public/drawio/.version"), "utf8")
).trim()
if (stamp !== versionInfo.version) {
    throw new Error(
        `Expected bundled draw.io ${versionInfo.version}, found ${stamp}`,
    )
}
// Ensure Apache-2.0 license notice accompanies the bundled draw.io webapp
await copyFile(
    path.join(root, "LICENSE"),
    path.join(root, "public/drawio/LICENSE"),
)
console.log(`Verified bundled jgraph/drawio ${versionInfo.version}.`)
