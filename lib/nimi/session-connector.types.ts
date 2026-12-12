import type {
    NimiAppSession,
    NimiShellBootstrap,
} from "@nimiplatform/app-shell"

export interface SessionConnectContext {
    container: HTMLDivElement | null
    language: "zh" | "en"
    signal: AbortSignal
}

export interface SessionConnection {
    session: NimiAppSession
    android: boolean
    start(): Promise<void>
    dispose(): void
}

export function buildDrawioShellBootstrap(
    language: "zh" | "en",
    officialWebBaseUrl?: string,
): NimiShellBootstrap {
    const raw = process.env.NEXT_PUBLIC_NIMI_SHELL_BOOTSTRAPS
    if (!raw) throw new Error("Missing drawing shell configuration.")
    const projected: Record<string, NimiShellBootstrap> = JSON.parse(raw)
    return {
        ...projected[language],
        ...(officialWebBaseUrl ? { officialWebBaseUrl } : {}),
    }
}

export function ensureShellBootstrap(
    doc: Document,
    language: "zh" | "en",
    officialWebBaseUrl?: string,
): HTMLScriptElement | null {
    if (doc.getElementById("nimi-shell-bootstrap")) return null
    const bootstrap = buildDrawioShellBootstrap(language, officialWebBaseUrl)
    const script = doc.createElement("script")
    script.id = "nimi-shell-bootstrap"
    script.type = "application/json"
    script.textContent = JSON.stringify(bootstrap)
    ;(doc.head ?? doc.documentElement).appendChild(script)
    return script
}
