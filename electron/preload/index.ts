import { installNimiElectronRuntimeBridge } from "@nimiplatform/kit/shell/electron/preload-cjs"
import { contextBridge, ipcRenderer } from "electron"

installNimiElectronRuntimeBridge({ contextBridge, ipcRenderer })
contextBridge.exposeInMainWorld("electronAPI", {
    platform: process.platform,
    isElectron: true,
    onOpenSettings: (callback: () => void) => {
        const handler = () => callback()
        ipcRenderer.on("drawio:open-settings", handler)
        return () => ipcRenderer.removeListener("drawio:open-settings", handler)
    },
})
