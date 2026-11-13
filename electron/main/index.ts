// Nimi adaptation: keep the Next.js renderer, bind protected services in this Host.

import { configureNimiElectronAppHostProfile } from "@nimiplatform/kit/shell/electron/host-profile"
import {
    app,
    BrowserWindow,
    dialog,
    ipcMain,
    protocol,
    session,
    webContents,
} from "electron"
import { buildAppMenu } from "./app-menu"
import { startNextServer, stopNextServer } from "./next-server"
import { createAppFileCommands } from "./nimi-file-commands"
import { readDevelopmentRendererUrl } from "./nimi-launch"
import { findAvailablePort } from "./port-manager"

declare const __NIMI_ELECTRON_PRODUCTION__: boolean
try {
    configureNimiElectronAppHostProfile(app)
} catch (error) {
    process.stderr.write(
        `[nimi-app-host-profile] ${error instanceof Error ? error.message : String(error)}\n`,
    )
    app.exit(78)
    throw error
}
const {
    registerNimiElectronAppAssetProtocolScheme,
    registerNimiElectronAppBridge,
} = await import("@nimiplatform/kit/shell/electron/main")
const { createWindow, getIconPath } = await import("./window-manager")
const developmentUrl = readDevelopmentRendererUrl(
    process.argv,
    __NIMI_ELECTRON_PRODUCTION__,
)
const locales = ["en", "zh", "ja", "zh-Hant"]
let bridge: ReturnType<typeof registerNimiElectronAppBridge> | undefined
let resettingRenderer = false
let quitting = false

app.setName("Next AI Draw.io — Nimi")
app.setAppUserModelId("ai.nimi.apps.io.github.nimiplatform.next-ai-draw-io")
registerNimiElectronAppAssetProtocolScheme(protocol)

void app
    .whenReady()
    .then(async () => {
        if (process.platform === "darwin" && !app.isPackaged)
            app.dock?.setIcon(getIconPath())
        const port = developmentUrl ? undefined : await findAvailablePort()
        const origin = developmentUrl || `http://127.0.0.1:${port}`
        const allowedRendererUrls = [
            origin,
            ...locales.map((locale) => `${origin}/${locale}`),
        ]
        bridge = registerNimiElectronAppBridge({
            appId: "io.github.nimiplatform.next-ai-draw-io",
            allowedRendererUrls,
            ipcMain,
            assetMediaPlatform: {
                protocol,
                webRequest: session.defaultSession.webRequest,
                webContents,
            },
            appCommandHandlers: createAppFileCommands(),
            onSessionInvalidated: () => {
                const windows = BrowserWindow.getAllWindows()
                if (quitting || windows.length === 0) return
                const bounds = windows[0].getBounds()
                resettingRenderer = true
                try {
                    for (const window of windows) window.destroy()
                    createWindow(origin, allowedRendererUrls).setBounds(bounds)
                } finally {
                    resettingRenderer = false
                }
            },
        })
        if (!developmentUrl) await startNextServer(port)
        buildAppMenu()
        createWindow(origin, allowedRendererUrls)
        app.on("activate", () => {
            if (BrowserWindow.getAllWindows().length === 0)
                createWindow(origin, allowedRendererUrls)
        })
    })
    .catch((error: unknown) => {
        dialog.showErrorBox(
            "Next AI Draw.io could not start",
            error instanceof Error ? error.message : String(error),
        )
        app.quit()
    })

app.on("window-all-closed", () => {
    if (process.platform !== "darwin" && !resettingRenderer) app.quit()
})
app.on("before-quit", () => {
    quitting = true
    bridge?.unregister()
    void stopNextServer()
})
