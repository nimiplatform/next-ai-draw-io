"use client"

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

async function createSession(): Promise<NimiAppSession> {
    if (process.env.NEXT_PUBLIC_NIMI_DRAWIO_CARRIER === "web") {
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
    useEffect(() => {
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
                setSession(value)
                void value.start()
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
    }, [])

    if (pathname.includes("/about")) return children
    if (!session)
        return (
            <main className="flex min-h-screen items-center justify-center bg-background p-8">
                <p role="status">{error || dict.nimi.connectTitle}</p>
            </main>
        )
    const language = pathname.split("/")[1]?.startsWith("zh") ? "zh" : "en"
    const remote = session.account.kind === "app-session"
    return (
        <NimiAppSessionProvider session={session}>
            <div className="nimi-drawing-session">
                {remote && (
                    <header className="nimi-drawing-account">
                        <NimiAccountControl language={language} hideSignedOut />
                    </header>
                )}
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
            </div>
        </NimiAppSessionProvider>
    )
}
