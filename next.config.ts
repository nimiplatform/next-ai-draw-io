import { readFileSync } from "node:fs"
import path from "node:path"
import {
    parseAppManifestV2,
    projectShellBootstrapFromManifest,
} from "@nimiplatform/app-tools/vite"
import { readWebDevelopment } from "@nimiplatform/app-tools/web"
import type { NextConfig } from "next"
import packageJson from "./package.json"
import { readMobileAccess } from "./scripts/mobile-config.mjs"

const carrier = process.env.NIMI_DRAWIO_CARRIER ?? "desktop"
if (carrier !== "desktop" && carrier !== "web" && carrier !== "mobile") {
    throw new Error("Unsupported drawing carrier")
}

const isRemoteCarrier = carrier === "web" || carrier === "mobile"
const staticExport =
    carrier === "web" && process.env.NIMI_DRAWIO_STATIC_EXPORT === "1"
const releaseVersion =
    process.env.NIMI_WEB_RELEASE_VERSION || packageJson.version
const releasePrefix = staticExport ? `/_releases/${releaseVersion}` : ""

const manifest = parseAppManifestV2(readFileSync("nimi.app.yaml", "utf8"))
const web =
    isRemoteCarrier && !staticExport
        ? process.env.NIMI_WEB_LOCAL_DEV === "1"
            ? {
                  config: JSON.parse(
                      process.env.NIMI_DRAWIO_LOCAL_CONFIG ?? "null",
                  ),
              }
            : readWebDevelopment(manifest)
        : null

const webConfigJson = staticExport
    ? process.env.NIMI_HOSTED_WEB_CONFIG_JSON || ""
    : web
      ? JSON.stringify(web.config)
      : ""

const locales = manifest.locales as Record<
    string,
    { display_name: string; summary: string }
>
const shellBootstraps = Object.fromEntries(
    Object.entries(locales).map(([language, locale]) => [
        language,
        projectShellBootstrapFromManifest(
            { ...manifest, ...locale },
            {
                ...(carrier === "web" ? web?.config : {}),
                carrier:
                    carrier === "desktop"
                        ? "native"
                        : carrier === "web"
                          ? "hosted-web"
                          : "mobile",
                iconUrl: "/favicon-512x512.png",
                introductionUrl: `/apps/${manifest.public_slug}`,
            },
        ),
    ]),
)

const connectorFile =
    carrier === "desktop"
        ? "lib/nimi/session-connector.desktop.ts"
        : carrier === "mobile"
          ? "lib/nimi/session-connector.mobile.ts"
          : "lib/nimi/session-connector.web.ts"

const nextConfig: NextConfig = {
    devIndicators: false,
    output: staticExport
        ? "export"
        : web && process.env.NIMI_DRAWIO_OPTIMIZED_WEB === "1"
          ? undefined
          : "standalone",
    distDir: staticExport
        ? process.env.NIMI_WEB_EXPORT_DIR || "out-web"
        : carrier === "mobile"
          ? ".next-mobile"
          : carrier === "web"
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
        NEXT_PUBLIC_NIMI_SHELL_BOOTSTRAPS: JSON.stringify(shellBootstraps),
        NEXT_PUBLIC_NIMI_MOBILE_CONFIG:
            carrier === "mobile" && process.env.NIMI_DEV_REALM === "local"
                ? JSON.stringify(readMobileAccess("local"))
                : "",
    },
    webpack(config) {
        const connectorTarget = path.resolve(process.cwd(), connectorFile)
        const defaultConnector = path.resolve(
            process.cwd(),
            "lib/nimi/session-connector",
        )
        config.resolve = config.resolve ?? {}
        config.resolve.alias = {
            ...(config.resolve.alias ?? {}),
            "@/lib/nimi/session-connector$": connectorTarget,
            "@/lib/nimi/session-connector.ts$": connectorTarget,
            [`${defaultConnector}$`]: connectorTarget,
            [`${defaultConnector}.ts$`]: connectorTarget,
        }
        return config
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
              ...(carrier === "web"
                  ? {
                        async rewrites() {
                            return [
                                {
                                    source: "/__nimi/shell/dev/shell.js",
                                    destination: "/api/nimi-dev-shell",
                                },
                            ]
                        },
                    }
                  : {}),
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
