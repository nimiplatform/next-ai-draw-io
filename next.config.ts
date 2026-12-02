import { readFileSync } from "node:fs"
import { readWebDevelopment } from "@nimiplatform/app-tools/web"
import type { NextConfig } from "next"
import { parse } from "yaml"
import packageJson from "./package.json"
import { readMobileAccess } from "./scripts/mobile-config.mjs"

const carrier = process.env.NIMI_DRAWIO_CARRIER ?? "desktop"
if (carrier !== "desktop" && carrier !== "web") {
    throw new Error("Unsupported drawing carrier")
}

const staticExport =
    carrier === "web" && process.env.NIMI_DRAWIO_STATIC_EXPORT === "1"
const releaseVersion =
    process.env.NIMI_WEB_RELEASE_VERSION || packageJson.version
const releasePrefix = staticExport ? `/_releases/${releaseVersion}` : ""

const web =
    carrier === "web" && !staticExport
        ? process.env.NIMI_WEB_LOCAL_DEV === "1"
            ? { config: JSON.parse(process.env.NIMI_DRAWIO_LOCAL_CONFIG!) }
            : readWebDevelopment(parse(readFileSync("nimi.app.yaml", "utf8")))
        : null

const webConfigJson = staticExport
    ? process.env.NIMI_HOSTED_WEB_CONFIG_JSON || ""
    : web
      ? JSON.stringify(web.config)
      : ""

const nextConfig: NextConfig = {
    devIndicators: false,
    output: staticExport
        ? "export"
        : web && process.env.NIMI_DRAWIO_OPTIMIZED_WEB === "1"
          ? undefined
          : "standalone",
    distDir: staticExport
        ? process.env.NIMI_WEB_EXPORT_DIR || "out-web"
        : web
          ? ".next-web"
          : ".next",
    ...(staticExport
        ? {
              trailingSlash: true,
              assetPrefix: releasePrefix,
          }
        : {
              outputFileTracingRoot: process.cwd(),
          }),
    images: { unoptimized: true },
    basePath: process.env.NEXT_PUBLIC_BASE_PATH || "",
    env: {
        APP_VERSION: packageJson.version,
        NEXT_PUBLIC_NIMI_DRAWIO_CARRIER: carrier,
        NEXT_PUBLIC_NIMI_DRAWIO_STATIC_EXPORT: staticExport ? "1" : "",
        NEXT_PUBLIC_NIMI_WEB_ASSET_PREFIX: releasePrefix,
        NEXT_PUBLIC_NIMI_WEB_CONFIG: webConfigJson,
        NEXT_PUBLIC_NIMI_MOBILE_CONFIG:
            web && process.env.NIMI_DEV_REALM === "local"
                ? JSON.stringify(readMobileAccess("local"))
                : "",
    },
    ...(!staticExport
        ? {
              experimental: {
                  proxyClientMaxBodySize: "32mb",
              },
              outputFileTracingIncludes: {
                  "*": ["./docs/shape-libraries/**/*.md"],
                  "/[lang]/docs/[[...slug]]": [
                      "./docs/en/*.md",
                      "./docs/cn/*.md",
                      "./docs/ja/*.md",
                      "./docs/tw/*.md",
                  ],
              },
              async headers() {
                  return [
                      {
                          source: "/drawio/:path*",
                          headers: [
                              {
                                  key: "Cache-Control",
                                  value: "public, max-age=14400",
                              },
                          ],
                      },
                  ]
              },
              async redirects() {
                  return [
                      {
                          source: "/about/cn",
                          destination: "/zh/about",
                          permanent: true,
                      },
                      {
                          source: "/about/ja",
                          destination: "/ja/about",
                          permanent: true,
                      },
                      {
                          source: "/:lang/about/cn",
                          destination: "/zh/about",
                          permanent: true,
                      },
                      {
                          source: "/:lang/about/ja",
                          destination: "/ja/about",
                          permanent: true,
                      },
                  ]
              },
          }
        : {}),
}

export default nextConfig
