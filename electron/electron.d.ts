/** Only fixed App events and platform display are exposed by the preload. */
declare global {
    interface Window {
        electronAPI?: {
            platform: NodeJS.Platform
            isElectron: boolean
            onOpenSettings: (callback: () => void) => () => void
            savePreviewAsPdf?: (defaultFilename: string) => Promise<boolean>
        }
    }
}

export {}
