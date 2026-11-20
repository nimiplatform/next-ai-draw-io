"use client"

import { ModelConfigAIConfigSurface } from "@nimiplatform/kit/features/model-config/ui"
import { asNimiError, type NimiAIConfigSnapshot } from "@nimiplatform/sdk"
import { Sparkles } from "lucide-react"
import { usePathname } from "next/navigation"
import { useCallback, useEffect, useState } from "react"
import { SettingsHeader } from "@/components/settings/settings-header"
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import { useDictionary } from "@/hooks/use-dictionary"
import {
    currentNimiSessionSignal,
    getNimiClient,
    isNimiRuntimeConnected,
    toSdkInput,
} from "@/lib/nimi/client"

const modelRefreshListeners = new Set<() => void>()
function notifyModelChanged() {
    for (const listener of modelRefreshListeners) listener()
}

function summarizeEffectiveSelection(
    snapshot: NimiAIConfigSnapshot | null,
): string | null {
    if (!snapshot) return null
    const selection = (
        snapshot.effectiveSelections as Record<string, any> | undefined
    )?.["text.generate"]
    if (!selection) return null
    const label =
        selection.displayName ||
        selection.modelLabel ||
        selection.modelId ||
        selection.model ||
        selection.profileName
    if (typeof label === "string" && label.trim()) {
        return label.trim()
    }
    return null
}

export function useNimiActiveModelLabel(fallback: string): string {
    const [label, setLabel] = useState<string | null>(null)
    const load = useCallback(async () => {
        if (!isNimiRuntimeConnected()) return
        const signal = currentNimiSessionSignal()
        try {
            const snapshot = await getNimiClient().aiConfig.get()
            signal.throwIfAborted()
            setLabel(summarizeEffectiveSelection(snapshot))
        } catch {
            // Leave fallback label when AIConfig is not yet configured
        }
    }, [])

    useEffect(() => {
        void load()
        const onChange = () => void load()
        modelRefreshListeners.add(onChange)
        return () => {
            modelRefreshListeners.delete(onChange)
        }
    }, [load])

    return label || fallback
}

export function NimiModelPill({
    onClick,
    disabled,
}: {
    onClick: () => void
    disabled?: boolean
}) {
    const dict = useDictionary()
    const label = useNimiActiveModelLabel(dict.nimi.models)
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
    const [snapshot, setSnapshot] = useState<NimiAIConfigSnapshot | null>(null)
    const [error, setError] = useState<string | null>(null)
    const [loading, setLoading] = useState(false)

    const refresh = useCallback(async () => {
        if (!isNimiRuntimeConnected()) return
        const signal = currentNimiSessionSignal()
        setLoading(true)
        setError(null)
        try {
            const result = await getNimiClient().aiConfig.get()
            signal.throwIfAborted()
            setSnapshot(result)
            notifyModelChanged()
        } catch (err) {
            if (!signal.aborted) {
                setError(err instanceof Error ? err.message : String(err))
            }
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        if (active) void refresh()
    }, [active, refresh])

    return (
        <ModelConfigAIConfigSurface
            context={{
                owner: "app-ai-config",
                appId: "io.github.nimiplatform.next-ai-draw-io",
            }}
            capabilityContracts={["text.generate"]}
            language={pathname.split("/")[1]}
            initialCapabilityContract="text.generate"
            capabilities={
                snapshot?.config
                    ? snapshot.config.capabilities
                    : snapshot
                      ? null
                      : undefined
            }
            revision={snapshot?.revision}
            effectiveSelections={snapshot?.effectiveSelections}
            listOptions={async (query) => {
                try {
                    return await getNimiClient().aiConfig.listOptions(
                        toSdkInput(query),
                    )
                } catch (err) {
                    const detail = asNimiError(err)
                    setError(`${detail.message} (${detail.reasonCode})`)
                    console.error("Nimi model options failed", {
                        kind: query.kind,
                        reasonCode: detail.reasonCode,
                        message: detail.message,
                        actionHint: detail.actionHint,
                    })
                    throw err
                }
            }}
            loading={loading}
            loadError={error}
            onRetry={() => {
                void refresh()
            }}
            onOverwrite={async (input) => {
                const signal = currentNimiSessionSignal()
                const result = await getNimiClient().aiConfig.overwrite(
                    toSdkInput(input),
                )
                signal.throwIfAborted()
                await refresh()
                return result
            }}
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
