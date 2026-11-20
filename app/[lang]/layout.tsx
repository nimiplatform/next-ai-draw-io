import type { Metadata, Viewport } from "next"
import localFont from "next/font/local"
import { notFound } from "next/navigation"
import Script from "next/script"
import { LocaleProvider } from "@/components/canvas/locale-context"
import { NimiSessionBoundary } from "@/components/nimi-session-boundary"
import { ProblemReports } from "@/components/problem-report"
import { AppToaster } from "@/components/workspace/app-toaster"
import { DictionaryProvider } from "@/hooks/use-dictionary"
import type { Locale } from "@/lib/i18n/config"
import { i18n } from "@/lib/i18n/config"
import { getDictionary, hasLocale } from "@/lib/i18n/dictionaries"
import {
    APP_DESCRIPTION,
    KEYWORDS,
    localeAlternates,
    OG_IMAGE,
    OG_LOCALE,
    SITE_URL,
} from "@/lib/seo"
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

export async function generateStaticParams() {
    return i18n.locales.map((locale) => ({ lang: locale }))
}

export async function generateMetadata({
    params,
}: {
    params: Promise<{ lang: string }>
}): Promise<Metadata> {
    const { lang: rawLang } = await params
    const lang: Locale = hasLocale(rawLang) ? rawLang : i18n.defaultLocale

    const titles: Record<Locale, string> = {
        en: "Next AI Draw.io - AI-Powered Diagram Generator",
        zh: "Next AI Draw.io - AI 驱动的图表生成器",
        ja: "Next AI Draw.io - AI 搭載ダイアグラム生成ツール",
        "zh-Hant": "Next AI Draw.io - AI 驅動的圖表產生器",
    }

    const descriptions: Record<Locale, string> = {
        en: "Create AWS architecture diagrams, flowcharts, and technical diagrams using AI. Free online tool integrating draw.io with AI assistance for professional diagram creation.",
        zh: "使用 AI 创建 AWS 架构图、流程图和技术图表。免费在线工具，整合 draw.io 与 AI 辅助，轻松创建专业图表。",
        ja: "AI で AWS アーキテクチャ図、フローチャート、技術図を作成。draw.io と AI アシスタントを統合した無料オンラインツールで、プロ品質の図を簡単に作成できます。",
        "zh-Hant":
            "使用 AI 建立 AWS 架構圖、流程圖和技術圖表。免費線上工具整合 draw.io 與 AI 輔助，輕鬆建立專業圖表。",
    }

    return {
        title: titles[lang],
        description: descriptions[lang],
        keywords: KEYWORDS[lang],
        authors: [{ name: "Next AI Draw.io" }],
        creator: "Next AI Draw.io",
        publisher: "Next AI Draw.io",
        metadataBase: new URL(SITE_URL),
        openGraph: {
            title: titles[lang],
            description: descriptions[lang],
            type: "website",
            url: `/${lang}`,
            siteName: "Next AI Draw.io",
            locale: OG_LOCALE[lang],
            images: [
                {
                    ...OG_IMAGE,
                    alt: titles[lang],
                },
            ],
        },
        twitter: {
            card: "summary_large_image",
            title: titles[lang],
            description: descriptions[lang],
            images: ["/architecture.png"],
        },
        robots: {
            index: true,
            follow: true,
            googleBot: {
                index: true,
                follow: true,
                "max-video-preview": -1,
                "max-image-preview": "large",
                "max-snippet": -1,
            },
        },
        icons: {
            icon: "/favicon.ico",
        },
        alternates: localeAlternates(lang, ""),
    }
}

export default async function RootLayout({
    children,
    params,
}: Readonly<{
    children: React.ReactNode
    params: Promise<{ lang: string }>
}>) {
    const { lang } = await params
    if (!hasLocale(lang)) notFound()
    const validLang = lang as Locale
    const dictionary = await getDictionary(validLang)

    const jsonLd = {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "Next AI Draw.io",
        applicationCategory: "DesignApplication",
        operatingSystem: "Web, Windows, macOS, Linux",
        description: APP_DESCRIPTION[validLang],
        url: SITE_URL,
        sameAs: [
            "https://github.com/DayuanJiang/next-ai-draw-io",
            "https://github.com/nimiplatform/next-ai-draw-io",
        ],
        inLanguage: validLang,
        offers: {
            "@type": "Offer",
            price: "0",
            priceCurrency: "USD",
        },
    }

    return (
        <html lang={validLang} suppressHydrationWarning>
            <head>
                <Script id="theme-init" strategy="beforeInteractive">
                    {THEME_INIT_SCRIPT}
                </Script>
                <Script id="translator-guard" strategy="beforeInteractive">
                    {TRANSLATOR_GUARD_SCRIPT}
                </Script>
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
                />
            </head>
            <body
                className={`${plusJakarta.variable} ${jetbrainsMono.variable} antialiased`}
            >
                <DictionaryProvider dictionary={dictionary}>
                    <LocaleProvider locale={validLang}>
                        <NimiSessionBoundary>{children}</NimiSessionBoundary>
                    </LocaleProvider>
                    <AppToaster />
                    <ProblemReports />
                </DictionaryProvider>
            </body>
        </html>
    )
}
