import { resolveDevelopmentRealm } from "@nimiplatform/app-tools/development"

export const MOBILE_PACKAGE = "ai.nimi.apps.drawio.dev"
export const MOBILE_UI_ORIGIN = "https://127.0.0.1:4479"
export function readMobileAccess(selection) {
    const realm = resolveDevelopmentRealm(selection)
    if (realm.name !== "local")
        throw new Error(
            "Draw.io Android currently supports the local development source only.",
        )
    return {
        appId: "io.github.nimiplatform.next-ai-draw-io",
        clientId: "io.github.nimiplatform.next-ai-draw-io.android.dev",
        realmEnvironmentId: realm.environmentId,
        realmBaseUrl: realm.apiOrigin,
        officialWebBaseUrl: realm.webOrigin,
        redirectUri: `${MOBILE_PACKAGE}:/oauth/callback`,
    }
}
