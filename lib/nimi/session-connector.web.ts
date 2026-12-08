import { waitForNimiShell } from "@nimiplatform/app-shell"
import type {
    SessionConnectContext,
    SessionConnection,
} from "./session-connector.types"

export async function connectNimiSession({
    signal,
}: SessionConnectContext): Promise<SessionConnection> {
    const hostShell = await waitForNimiShell({ signal })
    if (signal.aborted) {
        throw signal.reason ?? new DOMException("Aborted", "AbortError")
    }
    const session = hostShell.session
    if (!session) {
        throw new Error(
            "Nimi host shell did not initialize a Web session. Open this App through Nimi Web Hosting or nimi-app dev --platform web.",
        )
    }
    return {
        session,
        android: false,
        start: async () => {},
        dispose: () => {},
    }
}
