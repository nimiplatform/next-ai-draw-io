import { readFileSync } from "node:fs"
import { readWebDevelopment } from "@nimiplatform/app-tools/web"
import type { NextConfig } from "next"
import { parse } from "yaml"
import packageJson from "./package.json"
import { readMobileAccess } from "./scripts/mobile-config.mjs"

const carrier = process.env.NIMI_DRAWIO_CARRIER ?? "desktop"
if (carrier !== "desktop" && carrier !== "web")
    throw new Error("Unsupported drawing carrier")
const web =
    carrier === "web"
        ? readWebDevelopment(parse(readFileSync("nimi.app.yaml", "utf8")))
        : null

const nextConfig: NextConfig = {
    /* config options here */
    output:
        web && process.env.NIMI_DRAWIO_OPTIMIZED_WEB === "1"
            ? undefined
            : "standalone",
    distDir: web ? ".next-web" : ".next",
    outputFileTracingRoot: process.cwd(),
    // Native assets are already local. Serve their original bytes without writing
    // Next's image cache into the immutable installed package.
    images: { unoptimized: true },
    // Support for subdirectory deployment (e.g., https://example.com/nextaidrawio)
    // Set NEXT_PUBLIC_BASE_PATH environment variable to your subdirectory path (e.g., /nextaidrawio)
    basePath: process.env.NEXT_PUBLIC_BASE_PATH || "",
    env: {
        APP_VERSION: packageJson.version,
        NEXT_PUBLIC_NIMI_DRAWIO_CARRIER: carrier,
        NEXT_PUBLIC_NIMI_WEB_CONFIG: web ? JSON.stringify(web.config) : "",
        NEXT_PUBLIC_NIMI_MOBILE_CONFIG:
            web && process.env.NIMI_DEV_REALM === "local"
                ? JSON.stringify(readMobileAccess("local"))
                : "",
    },
    // Include instrumentation.ts in standalone build for Langfuse telemetry
    outputFileTracingIncludes: {
        "*": ["./docs/shape-libraries/**/*.md"],
    },
}

export default nextConfig
