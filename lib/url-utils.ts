import TurndownService from "turndown"
import { z } from "zod"
import { getApiEndpoint } from "@/lib/base-path"
import { isNetworkFailure } from "@/lib/client-error-report"
import type { Dictionary } from "@/lib/i18n/dictionaries"
import { formatMessage } from "@/lib/i18n/utils"

export interface UrlData {
    url: string
    title: string
    content: string
    charCount: number
    isExtracting: boolean
}

const MAX_CONTENT_LENGTH = 150000

const UrlResponseSchema = z.object({
    title: z.string().default("Untitled"),
    content: z.string(),
    charCount: z.number().int().nonnegative(),
})

function isPrivateHostname(hostname: string): boolean {
    const h = hostname.toLowerCase()
    return (
        h === "localhost" ||
        h.endsWith(".localhost") ||
        h.endsWith(".local") ||
        /^127\./.test(h) ||
        /^10\./.test(h) ||
        /^192\.168\./.test(h) ||
        /^169\.254\./.test(h) ||
        /^172\.(1[6-9]|2\d|3[01])\./.test(h) ||
        h === "[::1]"
    )
}

async function extractUrlInStaticBrowser(
    url: string,
    dict: Dictionary,
): Promise<UrlData> {
    let parsedUrl: URL
    try {
        parsedUrl = new URL(url)
    } catch {
        throw new Error(dict.url.failed)
    }
    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
        throw new Error(dict.url.failed)
    }
    const texts = dict.url.errors as Record<string, string>
    if (isPrivateHostname(parsedUrl.hostname)) {
        throw new Error(texts.private ?? dict.url.failed)
    }

    let response: Response
    try {
        response = await fetch(parsedUrl.href, {
            signal: AbortSignal.timeout(15000),
        })
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        if (isNetworkFailure(message)) {
            throw new Error(
                dict.nimi?.models.includes("模型")
                    ? "静态托管 Web 端受浏览器跨域（CORS）限制无法直接抓取此网页；请粘贴文本、上传 PDF，或在 Nimi 桌面版中使用网页提取。"
                    : "Static Web hosting cannot fetch cross-origin pages without CORS permission. Paste the text, attach a PDF, or use the Nimi Desktop app.",
            )
        }
        throw new Error(dict.url.failed)
    }

    if (!response.ok) {
        throw new Error(
            formatMessage(texts.http ?? dict.url.failed, {
                status: response.status,
            }),
        )
    }

    const contentType = response.headers.get("content-type") || ""
    const rawText = await response.text()
    let title = parsedUrl.hostname
    let markdown = ""

    if (/text\/(plain|markdown)|application\/json/i.test(contentType)) {
        markdown = rawText.trim()
    } else {
        const doc = new DOMParser().parseFromString(rawText, "text/html")
        title = doc.title?.trim() || parsedUrl.hostname
        for (const el of doc.querySelectorAll(
            "script, style, noscript, svg, nav, footer, iframe",
        )) {
            el.remove()
        }
        const root =
            doc.querySelector("article, main, [role='main']") || doc.body
        const turndown = new TurndownService({
            headingStyle: "atx",
            codeBlockStyle: "fenced",
        })
        markdown = turndown.turndown(root?.innerHTML || "").trim()
    }

    if (!markdown) {
        throw new Error(texts.empty ?? dict.url.failed)
    }
    if (markdown.length > MAX_CONTENT_LENGTH) {
        markdown = markdown.slice(0, MAX_CONTENT_LENGTH)
    }
    return {
        url,
        title,
        content: markdown,
        charCount: markdown.length,
        isExtracting: false,
    }
}

/** A failure is thrown with its text for the user, taken from `dict` */
export async function extractUrlContent(
    url: string,
    dict: Dictionary,
): Promise<UrlData> {
    if (process.env.NEXT_PUBLIC_NIMI_DRAWIO_STATIC_EXPORT === "1") {
        return extractUrlInStaticBrowser(url, dict)
    }

    const response = await fetch(getApiEndpoint("/api/parse-url"), {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({ url }),
    })

    const raw = await response
        .json()
        .catch(() => ({ error: "Unexpected non-JSON response" }))

    if (!response.ok) {
        if (response.status === 401) {
            throw new Error(dict.errors.invalidAccessCode)
        }
        const texts = dict.url.errors as Record<string, string>
        throw new Error(formatMessage(texts[raw?.code] ?? dict.url.failed, raw))
    }

    const parsed = UrlResponseSchema.safeParse(raw)
    if (!parsed.success) {
        throw new Error(dict.url.failed)
    }

    return {
        url,
        title: parsed.data.title,
        content: parsed.data.content,
        charCount: parsed.data.charCount,
        isExtracting: false,
    }
}
