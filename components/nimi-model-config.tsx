"use client"

import { getNimiShell, type NimiShellSlotState } from "@nimiplatform/app-shell"
import { Sparkles } from "lucide-react"
import { usePathname } from "next/navigation"
import { useEffect, useState, useSyncExternalStore } from "react"
import { SettingsHeader } from "@/components/settings/settings-header"
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"
import { useDictionary } from "@/hooks/use-dictionary"
import { availableNimiScope, subscribeNimiScope } from "@/lib/nimi/client"
import { currentDrawingWorkspace } from "@/lib/nimi/remote-workspace"

const MAIN_SLOT_ID = "main"

function isIframeWorkspace(): boolean {
    if (typeof window === "undefined") return false
    try {
        return Boolean(currentDrawingWorkspace())
    } catch {
        return false
    }
}

function readSlotState(slotId: string): NimiShellSlotState | null {
    if (typeof window === "undefined") return null
    try {
        const workspace = currentDrawingWorkspace()
        if (workspace?.getSlotState) {
            return workspace.getSlotState(slotId)
        }
    } catch {
        return null
    }
    return getNimiShell()?.getSlotState(slotId) ?? null
}

function openSlotDrawer(slotId: string): boolean {
    if (typeof window === "undefined") return false
    try {
        const workspace = currentDrawingWorkspace()
        if (workspace?.openModelDrawer) {
            workspace.openModelDrawer(slotId)
            return true
        }
    } catch {
        return false
    }
    const shell = getNimiShell()
    if (shell) {
        shell.openModelDrawer(slotId)
        return true
    }
    return false
}

function useMainSlotState(): NimiShellSlotState | null {
    const [slotState, setSlotState] = useState<NimiShellSlotState | null>(() =>
        readSlotState(MAIN_SLOT_ID),
    )

    useEffect(() => {
        const refresh = () => setSlotState(readSlotState(MAIN_SLOT_ID))
        refresh()

        try {
            const workspace = currentDrawingWorkspace()
            if (workspace?.subscribeShell) {
                return workspace.subscribeShell(refresh)
            }
        } catch {
            return undefined
        }

        const shell = getNimiShell()
        if (!shell) return undefined
        shell.addEventListener("nimi:slot-change", refresh)
        shell.addEventListener("nimi:state-change", refresh)
        shell.addEventListener("nimi:ready", refresh)
        return () => {
            shell.removeEventListener("nimi:slot-change", refresh)
            shell.removeEventListener("nimi:state-change", refresh)
            shell.removeEventListener("nimi:ready", refresh)
        }
    }, [])

    return slotState
}

function sourceLabel(
    source: NimiShellSlotState["source"] | undefined,
    isZh: boolean,
): string | null {
    if (source === "local") return isZh ? "本地" : "Local"
    if (source === "local-service") return isZh ? "本地服务" : "Local Service"
    if (source === "cloud") return isZh ? "云端" : "Cloud"
    return null
}

export function NimiModelPill({
    onClick,
    disabled,
}: {
    onClick?: () => void
    disabled?: boolean
}) {
    const dict = useDictionary()
    const slotState = useMainSlotState()
    const inIframe = isIframeWorkspace()

    if (!inIframe) {
        return (
            <span
                data-testid="model-selector"
                className={
                    disabled ? "pointer-events-none opacity-50" : undefined
                }
            >
                <nimi-model-pill slot-id="main" />
            </span>
        )
    }

    const label = slotState?.modelName || dict.nimi.models
    return (
        <button
            type="button"
            onClick={() => {
                if (!openSlotDrawer(MAIN_SLOT_ID)) {
                    onClick?.()
                }
            }}
            disabled={disabled}
            data-testid="model-selector"
            className="inline-flex h-7 max-w-[200px] items-center gap-1.5 rounded-lg px-2 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-50"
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
    const isZh = pathname.startsWith("/zh")
    const scope = useSyncExternalStore(
        subscribeNimiScope,
        availableNimiScope,
        () => null,
    )
    const slotState = useMainSlotState()
    const inIframe = isIframeWorkspace()

    if (!active) return null
    if (!scope)
        return (
            <p role="status">
                {isZh
                    ? "连接 Nimi 后可选择模型。"
                    : "Connect to Nimi to choose a model."}
            </p>
        )

    const activeSource = sourceLabel(slotState?.source, isZh)
    const activeModel =
        slotState?.modelName || (isZh ? "未选择模型" : "No model selected")

    return (
        <div className="space-y-4">
            <div className="rounded-xl border border-border bg-surface-1 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                        <div className="text-xs font-medium text-muted-foreground">
                            {slotState?.label ||
                                (isZh ? "绘图模型" : "Diagram Model")}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-sm font-medium text-foreground">
                                {activeModel}
                            </span>
                            {activeSource && (
                                <span className="rounded-full border border-border bg-card px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                                    {activeSource}
                                </span>
                            )}
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        {!inIframe && <nimi-model-pill slot-id="main" />}
                        <button
                            type="button"
                            onClick={() => {
                                openSlotDrawer(MAIN_SLOT_ID)
                            }}
                            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
                        >
                            <Sparkles className="size-3.5" />
                            <span>
                                {isZh ? "在 Nimi 中选择模型" : "Choose Model"}
                            </span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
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
