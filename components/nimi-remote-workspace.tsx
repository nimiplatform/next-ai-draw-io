"use client"

import {
    getNimiShell,
    type NimiAppScope,
    type NimiAppSession,
    type NimiAppSessionSnapshot,
} from "@nimiplatform/app-shell"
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
import {
    isRevokedSessionSnapshot,
    REVOCATION_REASON_CODES,
} from "@/lib/nimi/runtime-guard"
import { resetPrivateWorkspaceState } from "@/lib/nimi/workspace-isolation"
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
        <DiagramProvider workspaceMode="private">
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
    session,
    identity,
    owner,
    android,
}: {
    scope: NimiAppScope | null
    session: NimiAppSession
    identity: Identity
    owner: WorkspaceOwner
    android: boolean
}) {
    const frame = useRef<HTMLIFrameElement>(null)
    const [src] = useState(() => {
        const url = new URL(owner.route.current, location.origin)
        url.searchParams.set("nimi-document", "1")
        return url.href
    })
    useLayoutEffect(() => {
        const guard = () => {
            identity.signal.throwIfAborted()
            if (android) scope?.signal.throwIfAborted()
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
                    if (!scope) {
                        throw new Error("Nimi Runtime is not connected.")
                    }
                    owner.chooseFiles(input, kind, scope)
                },
                onModelChange(listener) {
                    guard()
                    const shell = getNimiShell()
                    shell?.addEventListener("nimi:slot-change", listener)
                    return () =>
                        shell?.removeEventListener("nimi:slot-change", listener)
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
    session,
    snapshot,
    identity,
    android,
    language,
    children,
}: {
    session: NimiAppSession
    snapshot: NimiAppSessionSnapshot
    identity: Identity
    android: boolean
    language: "zh" | "en"
    children?: ReactNode
}) {
    const [, setLanguage] = useState(language)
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
    const connectedScope =
        snapshot.runtime.status === "connected" ? snapshot.runtime.scope : null
    const retainedWebView =
        snapshot.webView ??
        (connectedScope
            ? { viewKey: connectedScope.viewKey, scope: connectedScope }
            : null)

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
                            ? "重连后，再次点击原来的导入或附件按钮，即可使用所选文件。"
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
                        {language === "zh" ? "关闭" : "Dismiss"}
                    </button>
                </div>
            )}
            {android ? (
                connectedScope ? (
                    <WorkspaceFrame
                        key={connectedScope.viewKey}
                        scope={connectedScope}
                        session={session}
                        identity={identity}
                        owner={owner}
                        android={android}
                    />
                ) : null
            ) : retainedWebView ? (
                <DiagramProvider
                    key={retainedWebView.viewKey}
                    workspaceMode="private"
                >
                    <div className="nimi-drawing-content">{children}</div>
                </DiagramProvider>
            ) : null}
        </>
    )
}

export function RemoteDrawingWorkspace({
    session,
    snapshot,
    android,
    language,
    children,
}: {
    session: NimiAppSession
    snapshot: NimiAppSessionSnapshot
    android: boolean
    language: "zh" | "en"
    children?: ReactNode
}) {
    const sessionRef = useRef(session)
    const hadPrivateSessionRef = useRef(false)
    const manualSignOutRef = useRef(false)
    const prevPrivateKeyRef = useRef<string | null>(null)
    const [guestEpoch, setGuestEpoch] = useState(0)

    if (sessionRef.current !== session) {
        sessionRef.current = session
        hadPrivateSessionRef.current = false
        manualSignOutRef.current = false
        prevPrivateKeyRef.current = null
    }

    if (
        snapshot.runtime.status === "disconnected" &&
        snapshot.runtime.reason === "signed-out"
    ) {
        manualSignOutRef.current = true
    } else if (
        snapshot.identity.status === "signed-in" &&
        !snapshot.pendingRevocation &&
        !REVOCATION_REASON_CODES.has(snapshot.issue?.reasonCode ?? "")
    ) {
        manualSignOutRef.current = false
    }

    const revoked = isRevokedSessionSnapshot(
        snapshot,
        hadPrivateSessionRef.current,
        manualSignOutRef.current,
    )

    const signedIn = snapshot.identity.status === "signed-in" && !revoked
    const connectedScope =
        signedIn && snapshot.runtime.status === "connected"
            ? snapshot.runtime.scope
            : null
    const retainedWebView = signedIn
        ? (snapshot.webView ??
          (connectedScope
              ? { viewKey: connectedScope.viewKey, scope: connectedScope }
              : null))
        : null

    if (signedIn && (connectedScope || retainedWebView)) {
        hadPrivateSessionRef.current = true
    }

    const activePrivateKey = signedIn
        ? android
            ? snapshot.identity.viewKey
            : retainedWebView
              ? `${snapshot.identity.viewKey}:${retainedWebView.viewKey}`
              : null
        : null

    const leavingPrivateView =
        prevPrivateKeyRef.current !== null &&
        prevPrivateKeyRef.current !== activePrivateKey

    useLayoutEffect(() => {
        if (
            prevPrivateKeyRef.current !== null &&
            prevPrivateKeyRef.current !== activePrivateKey
        ) {
            resetPrivateWorkspaceState()
            if (
                manualSignOutRef.current &&
                snapshot.identity.status === "signed-out" &&
                !revoked
            ) {
                hadPrivateSessionRef.current = false
            }
            prevPrivateKeyRef.current = activePrivateKey
            setGuestEpoch((epoch) => epoch + 1)
            return
        }
        prevPrivateKeyRef.current = activePrivateKey
    }, [activePrivateKey, snapshot.identity.status, revoked])

    if (revoked || leavingPrivateView) {
        return null
    }

    if (signedIn) {
        if (android || retainedWebView) {
            return (
                <IdentityWorkspace
                    key={snapshot.identity.viewKey}
                    session={session}
                    snapshot={snapshot}
                    identity={snapshot.identity}
                    android={android}
                    language={language}
                >
                    {children}
                </IdentityWorkspace>
            )
        }
        if (
            snapshot.runtime.status === "connecting" ||
            snapshot.runtime.status === "recovering"
        ) {
            return null
        }
        return (
            <DiagramProvider key={`guest-${guestEpoch}`} workspaceMode="guest">
                <div className="nimi-drawing-content">{children}</div>
            </DiagramProvider>
        )
    }

    if (
        android ||
        snapshot.identity.status === "checking" ||
        snapshot.busy === "sign-out"
    ) {
        return null
    }

    return (
        <DiagramProvider key={`guest-${guestEpoch}`} workspaceMode="guest">
            <div className="nimi-drawing-content">{children}</div>
        </DiagramProvider>
    )
}
