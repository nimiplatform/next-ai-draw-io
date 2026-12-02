"use client"

import { Capacitor } from "@capacitor/core"
import {
    NimiAccountControl,
    NimiAppAccessGate,
    NimiAppSessionProvider,
} from "@nimiplatform/kit/auth/app"
import type { NimiAppSession } from "@nimiplatform/kit/core/app-session"
import { usePathname } from "next/navigation"
import { type ReactNode, useEffect, useState } from "react"
import { DiagramProvider } from "@/contexts/diagram-context"
import { useDictionary } from "@/hooks/use-dictionary"
import { bindNimiSession } from "@/lib/nimi/client"
import {
    DrawingDocument,
    RemoteDrawingWorkspace,
} from "./nimi-remote-workspace"

async function createSession(): Promise<NimiAppSession> {
    if (process.env.NEXT_PUBLIC_NIMI_DRAWIO_CARRIER === "web") {
        if (Capacitor.getPlatform() === "android") {
            const { createMobileNimiAppSession } = await import(
                "@nimiplatform/kit/auth/app/mobile"
            )
            return createMobileNimiAppSession(
                JSON.parse(
                    process.env.NEXT_PUBLIC_NIMI_MOBILE_CONFIG || "null",
                ),
            )
        }
        const { createWebNimiAppSession } = await import(
            "@nimiplatform/kit/auth/app/web"
        )
        return createWebNimiAppSession(
            JSON.parse(process.env.NEXT_PUBLIC_NIMI_WEB_CONFIG || "null"),
        )
    }
    const { createDesktopNimiAppSession } = await import(
        "@nimiplatform/kit/auth/app/desktop"
    )
    return createDesktopNimiAppSession()
}

export function NimiSessionBoundary({ children }: { children: ReactNode }) {
    const pathname = usePathname()
    const dict = useDictionary()
    const [session, setSession] = useState<NimiAppSession | null>(null)
    const [error, setError] = useState("")
    const [documentMode, setDocumentMode] = useState(false)
    const [android, setAndroid] = useState(false)
    const isPublicSitePage = /\/(about|docs|gallery|mcp)(?:\/|$)/.test(pathname)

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
        let created: NimiAppSession | undefined
        let unbind = () => {}
        void createSession()
            .then((value) => {
                if (stopped) {
                    value.dispose()
                    return
                }
                created = value
                unbind = bindNimiSession(value)
                setAndroid(Capacitor.getPlatform() === "android")
                setSession(value)
                return value.start()
            })
            .catch((cause) => {
                if (!stopped)
                    setError(
                        cause instanceof Error ? cause.message : String(cause),
                    )
            })
        return () => {
            stopped = true
            unbind()
            created?.dispose()
        }
    }, [isPublicSitePage])

    if (isPublicSitePage) return children
    if (documentMode) return <DrawingDocument>{children}</DrawingDocument>
    if (!session)
        return (
            <main className="flex min-h-screen items-center justify-center bg-background p-8">
                <p role="status">{error || dict.nimi.connectTitle}</p>
            </main>
        )
    const firstSegment = pathname.split("/").filter(Boolean)[0]
    const language =
        firstSegment?.startsWith("zh") ||
        (typeof navigator !== "undefined" &&
            !firstSegment &&
            navigator.language.toLowerCase().startsWith("zh"))
            ? "zh"
            : "en"
    const remote = session.account.kind === "app-session"
    return (
        <NimiAppSessionProvider session={session}>
            <div className="nimi-drawing-session">
                {remote && android && (
                    <header className="nimi-drawing-account">
                        <NimiAccountControl language={language} hideSignedOut />
                    </header>
                )}
                {remote ? (
                    <RemoteDrawingWorkspace
                        android={android}
                        language={language}
                    />
                ) : (
                    <NimiAppAccessGate
                        title="Next AI Draw.io"
                        language={language}
                        externalAccountControl={remote}
                    >
                        {(scope) => (
                            <DiagramProvider key={scope.viewKey}>
                                <div className="nimi-drawing-content">
                                    {children}
                                </div>
                            </DiagramProvider>
                        )}
                    </NimiAppAccessGate>
                )}
            </div>
        </NimiAppSessionProvider>
    )
}
