import type {
    NimiAppSession,
    NimiDeclaredAiSlot,
    NimiShellBootstrap,
} from "@nimiplatform/app-shell"

export const DRAWIO_APP_ID = "io.github.nimiplatform.next-ai-draw-io"

export const DRAWIO_AI_SLOTS: readonly NimiDeclaredAiSlot[] = [
    {
        slotId: "main",
        capabilityContract: "text.generate",
        label: "Diagram Model",
        required: true,
    },
]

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
    overrides?: Partial<NimiShellBootstrap>,
): NimiShellBootstrap {
    return {
        appId: DRAWIO_APP_ID,
        displayName: "Next AI Draw.io",
        description:
            language === "zh"
                ? "描述流程或上传文档，生成、编辑和导出流程图。"
                : "Describe a process or attach a document, then edit and export the resulting diagram.",
        iconUrl: "/favicon-512x512.png",
        introductionUrl: "/apps/next-ai-draw-io",
        surfaceTone: "auto",
        accessMode: "auth-required",
        aiSlots: DRAWIO_AI_SLOTS,
        ...overrides,
    }
}

export function ensureShellBootstrap(
    doc: Document,
    language: "zh" | "en",
    officialWebBaseUrl?: string,
): HTMLScriptElement | null {
    if (doc.getElementById("nimi-shell-bootstrap")) return null
    const bootstrap = buildDrawioShellBootstrap(
        language,
        officialWebBaseUrl ? { officialWebBaseUrl } : undefined,
    )
    const script = doc.createElement("script")
    script.id = "nimi-shell-bootstrap"
    script.type = "application/json"
    script.textContent = JSON.stringify(bootstrap)
    ;(doc.head ?? doc.documentElement).appendChild(script)
    return script
}
