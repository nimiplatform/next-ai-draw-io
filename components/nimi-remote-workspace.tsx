"use client"

import {
    NimiAppAccessGate,
    NimiConnectionTrigger,
    useNimiAppSession,
} from "@nimiplatform/kit/auth/app"
import type { NimiAppScope } from "@nimiplatform/kit/core/app-session"
import { usePathname, useSearchParams } from "next/navigation"
import {
    type ReactNode,
    Suspense,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from "react"
import { DiagramProvider } from "@/contexts/diagram-context"
import {
    attachDrawingDocument,
    type DrawingWorkspace,
    watchDrawingFileInputs,
} from "@/lib/nimi/remote-workspace"
import { STORAGE_KEYS } from "@/lib/storage"

function preferredDocumentLocale(): string {
    try {
        const stored = localStorage.getItem(STORAGE_KEYS.locale)
        if (stored && ["en", "zh", "ja", "zh-Hant"].includes(stored)) {
            return stored
        }
    } catch {
        // Ignore storage errors
    }
    const nav =
        typeof navigator !== "undefined"
            ? navigator.language.toLowerCase()
            : "en"
    if (/^zh-(hant|tw|hk|mo)\b/.test(nav)) return "zh-Hant"
    if (nav.startsWith("zh")) return "zh"
    if (nav.startsWith("ja")) return "ja"
    return "en"
}

function documentRoute() {
    const url = new URL(location.href)
    url.searchParams.delete("nimi-document")
    for (const oauthKey of [
        "code",
        "state",
        "iss",
        "error",
        "error_description",
    ]) {
        url.searchParams.delete(oauthKey)
    }
    if (url.pathname === "/") {
        const slash =
            process.env.NEXT_PUBLIC_NIMI_DRAWIO_STATIC_EXPORT === "1" ? "/" : ""
        url.pathname = `/${preferredDocumentLocale()}${slash}`
    }
    return `${url.pathname}${url.search}`
}

function RouteObserver({ workspace }: { workspace: DrawingWorkspace }) {
    const path = usePathname()
    const query = useSearchParams()
    useEffect(() => {
        if (!workspace.identitySignal.aborted)
            workspace.rememberRoute(documentRoute())
    }, [path, query, workspace])
    return null
}

export function DrawingDocument({ children }: { children: ReactNode }) {
    const [bound, setBound] = useState<DrawingWorkspace>()
    const [error, setError] = useState("")
    useEffect(() => {
        try {
            const workspace = attachDrawingDocument()
            setBound(workspace)
            return watchDrawingFileInputs(workspace)
        } catch (cause) {
            setError(cause instanceof Error ? cause.message : String(cause))
        }
    }, [])
    if (!bound) return <p role="status">{error || "Opening drawing…"}</p>
    return (
        <DiagramProvider>
            <div className="nimi-drawing-session">
                <Suspense fallback={null}>
                    <RouteObserver workspace={bound} />
                </Suspense>
                <div className="nimi-drawing-content">{children}</div>
            </div>
        </DiagramProvider>
    )
}

type FileTarget = { kind: string; input: HTMLInputElement; signal: AbortSignal }
type Identity = { viewKey: string; signal: AbortSignal }
type WorkspaceOwner = {
    route: { current: string }
    drafts: Map<string, unknown>
    chooseFiles(
        input: HTMLInputElement,
        kind: string,
        scope: NimiAppScope,
    ): void
    setLanguage(language: "en" | "zh"): void
    setStatus(message: string): void
}

function WorkspaceFrame({
    scope,
    identity,
    owner,
    android,
}: {
    scope: NimiAppScope | null
    identity: Identity
    owner: WorkspaceOwner
    android: boolean
}) {
    const { session } = useNimiAppSession()
    const frame = useRef<HTMLIFrameElement>(null)
    const [src] = useState(() => {
        const url = new URL(owner.route.current, location.origin)
        url.searchParams.set("nimi-document", "1")
        return url.href
    })
    useLayoutEffect(() => {
        const guard = () => {
            identity.signal.throwIfAborted()
            if (android) scope!.signal.throwIfAborted()
        }
        const bind = (source: Window): DrawingWorkspace => {
            guard()
            if (
                source !== frame.current?.contentWindow ||
                source.location.origin !== location.origin
            )
                throw new Error("Unknown drawing document.")
            return {
                getScope: () => {
                    if (identity.signal.aborted) return null
                    if (android) return scope
                    const current = session.getSnapshot()
                    return current.identity.status === "signed-in" &&
                        current.identity.viewKey === identity.viewKey &&
                        current.runtime.status === "connected"
                        ? current.runtime.scope
                        : null
                },
                subscribe: (listener) => session.subscribe(listener),
                identitySignal: identity.signal,
                identityKey: identity.viewKey,
                android,
                sdkInput: <T,>(input: T): T => {
                    guard()
                    return structuredClone(input)
                },
                rememberRoute(route) {
                    guard()
                    const url = new URL(route, location.origin)
                    if (
                        url.origin !== location.origin ||
                        !/^\/(en|zh|ja|zh-Hant)(\/about(\/(cn|ja))?)?\/?$/.test(
                            url.pathname,
                        )
                    )
                        throw new Error("Invalid drawing route.")
                    url.searchParams.delete("nimi-document")
                    owner.setLanguage(
                        url.pathname.startsWith("/zh") ? "zh" : "en",
                    )
                    owner.route.current = `${url.pathname}${url.search}`
                },
                readDraft(key) {
                    guard()
                    return owner.drafts.get(key)
                },
                writeDraft(key, value) {
                    guard()
                    owner.drafts.set(key, value)
                },
                chooseFiles(input, kind) {
                    guard()
                    owner.chooseFiles(input, kind, scope!)
                },
                async saveFile(blob, name) {
                    guard()
                    if (!android)
                        throw new Error(
                            "Android Save is unavailable in this browser.",
                        )
                    owner.setStatus("Preparing file for Android Save…")
                    try {
                        const { saveAndroidFile } = await import(
                            "@/lib/nimi/android-file"
                        )
                        guard()
                        const actualName = await saveAndroidFile(
                            blob,
                            name,
                            identity.signal,
                        )
                        identity.signal.throwIfAborted()
                        owner.setStatus(
                            actualName
                                ? `Saved ${actualName}`
                                : "File saved to the selected location.",
                        )
                        return "saved"
                    } catch (cause) {
                        if (identity.signal.aborted) throw cause
                        if (
                            (cause as { code?: string })?.code ===
                            "DRAWIO_EXPORT_CANCELED"
                        ) {
                            owner.setStatus(
                                "Saving canceled. The drawing remains available.",
                            )
                            return "cancelled"
                        }
                        owner.setStatus(
                            cause instanceof Error
                                ? cause.message
                                : String(cause),
                        )
                        throw cause
                    }
                },
            }
        }
        window.nimiDrawingDocument = bind
        return () => {
            if (window.nimiDrawingDocument === bind)
                delete window.nimiDrawingDocument
        }
    }, [scope, identity, owner, android, session])
    return (
        <iframe
            ref={frame}
            src={src}
            title="Drawing workspace"
            className="nimi-drawing-workspace"
        />
    )
}

function IdentityWorkspace({
    identity,
    android,
    language,
}: {
    identity: Identity
    android: boolean
    language: "zh" | "en"
}) {
    useNimiAppSession()
    const [documentLanguage, setLanguage] = useState(language)
    const chooser = useRef<HTMLInputElement>(null)
    const destination = useRef<FileTarget | undefined>(undefined)
    const choosingKind = useRef("")
    const route = useRef(documentRoute())
    const drafts = useRef(new Map<string, unknown>())
    const [selected, setSelected] = useState<{ kind: string; files: File[] }>()
    const selectedRef = useRef(selected)
    selectedRef.current = selected
    const [status, setStatus] = useState("")
    const [, redraw] = useState(0)
    const [owner] = useState<WorkspaceOwner>(() => ({
        route,
        drafts: drafts.current,
        setLanguage,
        setStatus,
        chooseFiles(input, kind, scope) {
            identity.signal.throwIfAborted()
            destination.current = { kind, input, signal: scope.signal }
            redraw((value) => value + 1)
            if (selectedRef.current) return
            if (!chooser.current)
                throw new Error("The system file picker is unavailable.")
            choosingKind.current = kind
            chooser.current.accept = input.accept
            chooser.current.multiple = input.multiple
            chooser.current.value = ""
            chooser.current.click()
        },
    }))
    const target = destination.current
    const canUse = Boolean(
        selected &&
            target &&
            target.kind === selected.kind &&
            target.input.isConnected &&
            !target.signal.aborted,
    )
    const applySelectedFiles = () => {
        identity.signal.throwIfAborted()
        const current = destination.current
        if (
            !selected ||
            !current ||
            current.kind !== selected.kind ||
            !current.input.isConnected
        )
            return
        current.signal.throwIfAborted()
        const view = current.input.ownerDocument.defaultView as Window &
            typeof globalThis
        const transfer = new view.DataTransfer()
        for (const file of selected.files) transfer.items.add(file)
        current.input.files = transfer.files
        current.input.dispatchEvent(new view.Event("change", { bubbles: true }))
        setSelected(undefined)
        destination.current = undefined
    }
    return (
        <>
            <input
                ref={chooser}
                type="file"
                hidden
                onChange={(event) => {
                    if (identity.signal.aborted) return
                    const files = Array.from(event.currentTarget.files || [])
                    if (files.length)
                        setSelected({ kind: choosingKind.current, files })
                }}
            />
            {selected && (
                <section
                    className="nimi-drawing-file-panel"
                    aria-label="Selected files"
                >
                    <p>{selected.files.map((file) => file.name).join(", ")}</p>
                    <p>
                        {language === "zh"
                            ? "连接恢复后，重新打开原导入或附件按钮，再明确使用文件。"
                            : "After reconnecting, reopen the intended import or attachment action, then use these files."}
                    </p>
                    <button
                        type="button"
                        disabled={!canUse}
                        onClick={applySelectedFiles}
                    >
                        {language === "zh"
                            ? "使用所选文件"
                            : "Use selected files"}
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setSelected(undefined)
                            destination.current = undefined
                        }}
                    >
                        {language === "zh" ? "取消选择" : "Discard selection"}
                    </button>
                </section>
            )}
            {status && (
                <div role="status" className="nimi-drawing-file-panel">
                    {status}
                    <button type="button" onClick={() => setStatus("")}>
                        Dismiss
                    </button>
                </div>
            )}
            {android ? (
                <NimiAppAccessGate
                    title="Next AI Draw.io"
                    language={language}
                    externalAccountControl
                >
                    {(scope) => (
                        <WorkspaceFrame
                            key={scope.viewKey}
                            scope={scope}
                            identity={identity}
                            owner={owner}
                            android={android}
                        />
                    )}
                </NimiAppAccessGate>
            ) : (
                <>
                    <header className="nimi-workspace-bar">
                        <strong>Next AI Draw.io</strong>
                        <NimiConnectionTrigger language={documentLanguage} />
                    </header>
                    <NimiAppAccessGate
                        title="Next AI Draw.io"
                        externalAccountControl
                        retainWebView
                        webApp={drawingPresentation(language)}
                        language={language}
                    >
                        {(view) => (
                            <WorkspaceFrame
                                key={view.viewKey}
                                scope={view.scope}
                                identity={identity}
                                owner={owner}
                                android={false}
                            />
                        )}
                    </NimiAppAccessGate>
                </>
            )}
        </>
    )
}

function drawingPresentation(language: "en" | "zh") {
    return {
        iconUrl: "/favicon-512x512.png",
        introductionUrl: "/apps/next-ai-draw-io",
        description:
            language === "zh"
                ? "描述流程或上传文档，生成、编辑和导出流程图。"
                : "Describe a process or attach a document, then edit and export the resulting diagram.",
    }
}

export function RemoteDrawingWorkspace({
    android,
    language,
}: {
    android: boolean
    language: "zh" | "en"
}) {
    const { snapshot } = useNimiAppSession()
    if (snapshot.identity.status !== "signed-in")
        return (
            <NimiAppAccessGate
                title="Next AI Draw.io"
                language={language}
                retainWebView
                webApp={drawingPresentation(language)}
            >
                {() => null}
            </NimiAppAccessGate>
        )
    return (
        <IdentityWorkspace
            key={snapshot.identity.viewKey}
            identity={snapshot.identity}
            android={android}
            language={language}
        />
    )
}
