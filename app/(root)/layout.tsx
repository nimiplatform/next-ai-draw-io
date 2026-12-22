import type { Metadata, Viewport } from "next"
import localFont from "next/font/local"
import { LocaleProvider } from "@/components/canvas/locale-context"
import { NimiDevShellHead } from "@/components/nimi-dev-shell-head"
import { NimiSessionBoundary } from "@/components/nimi-session-boundary"
import { ProblemReports } from "@/components/problem-report"
import { AppToaster } from "@/components/workspace/app-toaster"
import { DictionaryProvider } from "@/hooks/use-dictionary"
import { getAssetUrl } from "@/lib/base-path"
import { getDictionary } from "@/lib/i18n/dictionaries"

import "../globals.css"

const plusJakarta = localFont({
    src: "../../public/fonts/PlusJakartaSans.ttf",
    variable: "--font-latin",
    weight: "400 700",
    display: "swap",
    fallback: [],
})

const jetbrainsMono = localFont({
    src: "../../public/fonts/JetBrainsMono.ttf",
    variable: "--font-mono",
    weight: "400 500",
    display: "swap",
})

export const viewport: Viewport = {
    width: "device-width",
    initialScale: 1,
}

export const metadata: Metadata = {
    title: "Next AI Draw.io",
    description:
        "Create and edit draw.io diagrams with natural language, images and documents through Nimi.",
    icons: { icon: "/favicon.ico" },
}

export default async function HostedRootLayout({
    children,
}: Readonly<{
    children: React.ReactNode
}>) {
    const dictionary = await getDictionary("en")
    return (
        <html lang="en" suppressHydrationWarning>
            <head>
                <NimiDevShellHead language="en" />
            </head>
            <body
                className={`${plusJakarta.variable} ${jetbrainsMono.variable} antialiased`}
            >
                {/* The host injects Shell scripts into head before hydration. */}
                <script src={getAssetUrl("/scripts/theme-init.js")} />
                <script src={getAssetUrl("/scripts/translator-guard.js")} />
                <DictionaryProvider dictionary={dictionary}>
                    <LocaleProvider locale="en">
                        <NimiSessionBoundary>{children}</NimiSessionBoundary>
                    </LocaleProvider>
                    <AppToaster />
                    <ProblemReports />
                </DictionaryProvider>
            </body>
        </html>
    )
}
