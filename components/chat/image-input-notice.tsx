import { getNimiShell } from "@nimiplatform/app-shell"
import { useEffect, useState, useSyncExternalStore } from "react"
import { useDictionary } from "@/hooks/use-dictionary"
import { formatMessage } from "@/lib/i18n/utils"
import {
    availableNimiScope,
    subscribeNimiScope,
    toSdkInput,
} from "@/lib/nimi/client"
import { currentDrawingWorkspace } from "@/lib/nimi/remote-workspace"
import { isTextFile } from "@/lib/pdf-utils"

export function ImageInputNotice({ files }: { files: File[] }) {
    const dict = useDictionary()
    const scope = useSyncExternalStore(
        subscribeNimiScope,
        availableNimiScope,
        () => null,
    )
    const [accepted, setAccepted] = useState<readonly string[]>()

    useEffect(() => {
        if (!scope) {
            setAccepted(undefined)
            return
        }
        let revision = 0
        const refresh = async () => {
            const current = ++revision
            setAccepted(undefined)
            try {
                const snapshot = await scope.client.aiConfig.get(
                    toSdkInput({ slotId: "main" }),
                )
                if (current !== revision || scope.signal.aborted) return
                const selected = snapshot.effectiveSelections.find(
                    (item) =>
                        item.capabilityContract === "text.generate" &&
                        item.state === "ready",
                )
                const resource = selected?.resource
                const profile =
                    selected?.capabilityProfile ??
                    (resource?.oneofKind === "local"
                        ? resource.local.capabilityProfile
                        : resource?.oneofKind === "cloud"
                          ? resource.cloud.target.capabilityProfile
                          : resource?.oneofKind === "external"
                            ? resource.external.target.capabilityProfile
                            : undefined)
                const detail = profile?.detail
                if (detail?.oneofKind === "text")
                    setAccepted(detail.text.acceptedAttachmentMimes)
            } catch {
                // This hint is advisory. A missing profile says nothing about the image.
            }
        }
        const workspace = currentDrawingWorkspace()
        const shell = getNimiShell()
        const unsubscribe = workspace?.onModelChange(refresh)
        if (!workspace) shell?.addEventListener("nimi:slot-change", refresh)
        void refresh()
        return () => {
            revision++
            unsubscribe?.()
            shell?.removeEventListener("nimi:slot-change", refresh)
        }
    }, [scope])

    if (!accepted || accepted.includes("image/*")) return null
    const names = files
        .filter(
            (file) =>
                file.type.startsWith("image/") &&
                !isTextFile(file) &&
                !accepted.includes(file.type),
        )
        .map((file) => file.name)
    if (!names.length) return null
    return (
        <p role="status" className="px-2 py-1 text-xs text-muted-foreground">
            {formatMessage(dict.nimi.imageInput, { names: names.join(", ") })}
        </p>
    )
}
