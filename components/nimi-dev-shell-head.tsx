import {
    DEV_SHELL_JS_PATH,
    serializeSafeJsonForScript,
} from "@nimiplatform/app-tools/web"
import { buildDrawioShellBootstrap } from "@/lib/nimi/session-connector.types"

export function NimiDevShellHead({ language }: { language: "zh" | "en" }) {
    if (
        process.env.NEXT_PUBLIC_NIMI_DRAWIO_CARRIER !== "web" ||
        process.env.NEXT_PUBLIC_NIMI_DRAWIO_STATIC_EXPORT === "1"
    ) {
        return null
    }

    const bootstrap = buildDrawioShellBootstrap(language)

    return (
        <>
            <script
                id="nimi-shell-bootstrap"
                type="application/json"
                dangerouslySetInnerHTML={{
                    __html: serializeSafeJsonForScript(bootstrap),
                }}
            />
            <script type="module" src={DEV_SHELL_JS_PATH} />
        </>
    )
}
