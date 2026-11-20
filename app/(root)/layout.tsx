import type { Metadata, Viewport } from "next"
import localFont from "next/font/local"
import Script from "next/script"
import { LocaleProvider } from "@/components/canvas/locale-context"
import { NimiSessionBoundary } from "@/components/nimi-session-boundary"
import { ProblemReports } from "@/components/problem-report"
import { AppToaster } from "@/components/workspace/app-toaster"
import { DictionaryProvider } from "@/hooks/use-dictionary"
import { getDictionary } from "@/lib/i18n/dictionaries"
import { THEME_INIT_SCRIPT } from "@/stores/settings-store"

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

const TRANSLATOR_GUARD_SCRIPT = `(function(){var p=Node.prototype,r=p.removeChild,i=p.insertBefore;p.removeChild=function(c){return c.parentNode===this?r.apply(this,arguments):c};p.insertBefore=function(n,b){return !b||b.parentNode===this?i.apply(this,arguments):n}})()`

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
                <Script id="theme-init" strategy="beforeInteractive">
                    {THEME_INIT_SCRIPT}
                </Script>
                <Script id="translator-guard" strategy="beforeInteractive">
                    {TRANSLATOR_GUARD_SCRIPT}
                </Script>
            </head>
            <body
                className={`${plusJakarta.variable} ${jetbrainsMono.variable} antialiased`}
            >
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
