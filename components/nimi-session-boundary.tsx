"use client"

import type {
    NimiAppSession,
    NimiAppSessionSnapshot,
} from "@nimiplatform/app-shell"
import { usePathname } from "next/navigation"
import {
    type ReactNode,
    useEffect,
    useRef,
    useState,
    useSyncExternalStore,
} from "react"
import { DiagramProvider } from "@/contexts/diagram-context"
import { useDictionary } from "@/hooks/use-dictionary"
import { bindNimiSession } from "@/lib/nimi/client"
import { connectNimiSession } from "@/lib/nimi/session-connector"
import {
    DrawingDocument,
    RemoteDrawingWorkspace,
} from "./nimi-remote-workspace"

function detectLanguage(pathname: string): "zh" | "en" {
    const firstSegment = pathname.split("/").filter(Boolean)[0]
    return firstSegment?.startsWith("zh") ||
        (typeof navigator !== "undefined" &&
            !firstSegment &&
            navigator.language.toLowerCase().startsWith("zh"))
        ? "zh"
        : "en"
}

function useNimiSessionSnapshot(
    session: NimiAppSession,
): NimiAppSessionSnapshot {
    return useSyncExternalStore(
        (listener) => session.subscribe(listener),
        () => session.getSnapshot(),
        () => session.getSnapshot(),
    )
}

function ActiveSessionContent({
    session,
    android,
    language,
    children,
}: {
    session: NimiAppSession
    android: boolean
    language: "zh" | "en"
    children: ReactNode
}) {
    const snapshot = useNimiSessionSnapshot(session)
    const remote = session.account.kind === "app-session"

    if (remote) {
        return (
            <>
                {android && snapshot.identity.status === "signed-in" && (
                    <header className="nimi-drawing-account">
                        <nimi-model-pill slot-id="main" />
                        <nimi-status-pill variant="compact" align="end" />
                    </header>
                )}
                <RemoteDrawingWorkspace
                    session={session}
                    snapshot={snapshot}
                    android={android}
                    language={language}
                >
                    {children}
                </RemoteDrawingWorkspace>
            </>
        )
    }

    const connectedScope =
        snapshot.identity.status === "signed-in" &&
        snapshot.runtime.status === "connected"
            ? snapshot.runtime.scope
            : null

    if (!connectedScope) return null

    return (
        <>
            <header className="nimi-workspace-bar">
                <strong>Next AI Draw.io</strong>
                <div className="flex items-center gap-2">
                    <nimi-model-pill slot-id="main" />
                    <nimi-status-pill variant="compact" align="end" />
                </div>
            </header>
            <DiagramProvider key={connectedScope.viewKey}>
                <div className="nimi-drawing-content">{children}</div>
            </DiagramProvider>
        </>
    )
}

export function NimiSessionBoundary({ children }: { children: ReactNode }) {
    const pathname = usePathname()
    const dict = useDictionary()
    const containerRef = useRef<HTMLDivElement | null>(null)
    const [session, setSession] = useState<NimiAppSession | null>(null)
    const [error, setError] = useState("")
    const [documentMode, setDocumentMode] = useState(false)
    const [android, setAndroid] = useState(false)
    const isPublicSitePage = /\/(about|docs|gallery|mcp)(?:\/|$)/.test(pathname)
    const language = detectLanguage(pathname)

    useEffect(() => {
        if (isPublicSitePage) return
        if (
            window.parent !== window &&
            window.parent.location.origin === location.origin &&
            window.parent.nimiDrawingDocument
        ) {
            setDocumentMode(true)
            return
        }

        let stopped = false
        const abortController = new AbortController()
        let unbind = () => {}
        let disposeConnection = () => {}

        const initialize = async () => {
            const connection = await connectNimiSession({
                container: containerRef.current,
                language,
                signal: abortController.signal,
            })
            if (stopped) {
                connection.dispose()
                return
            }
            disposeConnection = connection.dispose
            unbind = bindNimiSession(connection.session)
            setAndroid(connection.android)
            setSession(connection.session)
            await connection.start()
        }

        void initialize().catch((cause) => {
            if (!stopped) {
                setError(cause instanceof Error ? cause.message : String(cause))
            }
        })

        return () => {
            stopped = true
            abortController.abort()
            unbind()
            disposeConnection()
        }
    }, [isPublicSitePage])

    if (isPublicSitePage) return children
    if (documentMode) return <DrawingDocument>{children}</DrawingDocument>

    return (
        <div ref={containerRef} className="nimi-drawing-session">
            {session ? (
                <ActiveSessionContent
                    session={session}
                    android={android}
                    language={language}
                >
                    {children}
                </ActiveSessionContent>
            ) : (
                <main className="flex min-h-screen items-center justify-center bg-background p-8">
                    <p role="status">{error || dict.nimi.connectTitle}</p>
                </main>
            )}
        </div>
    )
}
