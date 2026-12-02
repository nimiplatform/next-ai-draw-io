"use client"

import { AppModelConfigSurface } from "@nimiplatform/kit/features/model-config/ui"
import { Sparkles } from "lucide-react"
import { usePathname } from "next/navigation"
import { useMemo, useSyncExternalStore } from "react"
import { SettingsHeader } from "@/components/settings/settings-header"
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import { useDictionary } from "@/hooks/use-dictionary"
import {
    availableNimiScope,
    subscribeNimiScope,
    toSdkInput,
} from "@/lib/nimi/client"

export function NimiModelPill({
    onClick,
    disabled,
}: {
    onClick: () => void
    disabled?: boolean
}) {
    const dict = useDictionary()
    const label = dict.nimi.models
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            data-testid="model-selector"
            className="inline-flex h-7 max-w-[180px] items-center gap-1.5 rounded-lg px-2 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
            title={dict.nimi.modelsDescription}
        >
            <Sparkles className="size-3.5 shrink-0" />
            <span className="truncate">{label}</span>
        </button>
    )
}

export function NimiModelConfigSurface({
    active = true,
}: {
    active?: boolean
}) {
    const pathname = usePathname()
    const scope = useSyncExternalStore(
        subscribeNimiScope,
        availableNimiScope,
        () => null,
    )
    const editorScope = useMemo(() => {
        if (!scope) return null
        const config = scope.client.aiConfig
        // The isolated drawing document passes SDK request objects into its host realm.
        return {
            ...scope,
            client: {
                ...scope.client,
                aiConfig: {
                    ...config,
                    get: (input?: Parameters<typeof config.get>[0]) =>
                        config.get(input ? toSdkInput(input) : undefined),
                    listOptions: (
                        input: Parameters<typeof config.listOptions>[0],
                    ) => config.listOptions(toSdkInput(input)),
                    overwrite: (
                        input: Parameters<typeof config.overwrite>[0],
                    ) => config.overwrite(toSdkInput(input)),
                },
            },
        }
    }, [scope])
    if (!active) return null
    if (!editorScope)
        return (
            <p role="status">
                {pathname.startsWith("/zh")
                    ? "连接 Nimi 后可选择模型。"
                    : "Connect to Nimi to choose a model."}
            </p>
        )
    return (
        <AppModelConfigSurface
            scope={editorScope}
            appId="io.github.nimiplatform.next-ai-draw-io"
            capabilityContracts={["text.generate"]}
            language={pathname.split("/")[1]}
        />
    )
}

export function NimiModelConfigPanel({ open }: { open: boolean }) {
    const dict = useDictionary()
    return (
        <>
            <SettingsHeader>
                <div>
                    <h2 className="font-semibold">{dict.nimi.models}</h2>
                    <p className="text-xs text-muted-foreground">
                        {dict.nimi.modelsDescription}
                    </p>
                </div>
            </SettingsHeader>
            <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6 scrollbar-thin">
                <NimiModelConfigSurface active={open} />
            </div>
        </>
    )
}

export function NimiModelConfig({
    open,
    onOpenChange,
}: {
    open: boolean
    onOpenChange: (value: boolean) => void
}) {
    const dict = useDictionary()
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>{dict.nimi.models}</DialogTitle>
                </DialogHeader>
                <NimiModelConfigSurface active={open} />
            </DialogContent>
        </Dialog>
    )
}
