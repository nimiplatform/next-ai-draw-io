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
    const { createDesktopNimiAppSession, registerNimiShellElements } =
        await import("@nimiplatform/app-shell/runtime")
    if (signal.aborted) {
        throw signal.reason ?? new DOMException("Aborted", "AbortError")
    }

    const created: NimiAppSession = createDesktopNimiAppSession()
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
        android: false,
        start: () => created.start(),
        dispose: () => {
            shell.remove()
            createdBootstrap?.remove()
            created.dispose()
        },
    }
}
