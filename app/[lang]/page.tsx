import type { Viewport } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Suspense } from "react"
import { Workspace } from "@/components/workspace/workspace"
import { getDictionary, hasLocale } from "@/lib/i18n/dictionaries"

export const viewport: Viewport = {
    width: "device-width",
    initialScale: 1,
}

export default async function Home({
    params,
}: {
    params: Promise<{ lang: string }>
}) {
    const { lang } = await params
    if (!hasLocale(lang)) notFound()
    const dict = await getDictionary(lang)
    return (
        <>
            <div className="sr-only">
                <h1>Next AI Draw.io</h1>
                <p>{dict.lobby.lede}</p>
                <Link href={`/${lang}/about`} tabIndex={-1}>
                    {dict.settings.tabAbout}
                </Link>
            </div>
            <main>
                <Suspense
                    fallback={<div className="fixed inset-0 bg-canvas" />}
                >
                    <Workspace />
                </Suspense>
            </main>
        </>
    )
}
