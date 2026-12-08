import type { NimiAppSession, NimiShellElement } from "@nimiplatform/app-shell"
import {
    DRAWIO_APP_ID,
    ensureShellBootstrap,
    type SessionConnectContext,
    type SessionConnection,
} from "./session-connector.types"

export async function connectNimiSession({
    container,
    language,
    signal,
}: SessionConnectContext): Promise<SessionConnection> {
    const { Capacitor } = await import("@capacitor/core")
    if (signal.aborted) {
        throw signal.reason ?? new DOMException("Aborted", "AbortError")
    }
    if (Capacitor.getPlatform() !== "android") {
        throw new Error("Mobile drawing carrier requires Android.")
    }
    const rawConfig = process.env.NEXT_PUBLIC_NIMI_MOBILE_CONFIG
    if (!rawConfig) {
        throw new Error("Missing Nimi mobile configuration.")
    }

    const { createMobileNimiAppSession, registerNimiShellElements } =
        await import("@nimiplatform/app-shell/mobile")
    if (signal.aborted) {
        throw signal.reason ?? new DOMException("Aborted", "AbortError")
    }

    const created: NimiAppSession = createMobileNimiAppSession(
        JSON.parse(rawConfig),
    )
    if (signal.aborted) {
        created.dispose()
        throw signal.reason ?? new DOMException("Aborted", "AbortError")
    }

    const createdBootstrap = ensureShellBootstrap(
        document,
        language,
        created.officialWebBaseUrl,
    )
    registerNimiShellElements()

    const shell = document.createElement("nimi-shell") as NimiShellElement
    shell.setAttribute("app-id", DRAWIO_APP_ID)
    shell.setAttribute("surface-tone", "auto")
    shell.attachSession(created, { autoStart: false })
    ;(container ?? document.body).prepend(shell)

    return {
        session: created,
        android: true,
        start: () => created.start(),
        dispose: () => {
            shell.remove()
            createdBootstrap?.remove()
            created.dispose()
        },
    }
}
