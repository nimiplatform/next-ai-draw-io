import {
    Info,
    Monitor,
    Moon,
    PenTool,
    Settings2,
    Sparkles,
    Sun,
    Terminal,
} from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import type React from "react"
import { useChatEngine } from "@/components/chat/chat-engine"
import { GitHubIcon } from "@/components/icons/github"
import { NimiModelConfigPanel } from "@/components/nimi-model-config"
import { SettingsHeader } from "@/components/settings/settings-header"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { BrandMark } from "@/components/workspace/brand-mark"
import { useDictionary } from "@/hooks/use-dictionary"
import { i18n, type Locale } from "@/lib/i18n/config"
import { formatMessage } from "@/lib/i18n/utils"
import { STORAGE_KEYS } from "@/lib/storage"
import { noteAction } from "@/lib/user-actions"
import { cn } from "@/lib/utils"
import {
    type SendShortcut,
    type ThemePreference,
    useSettingsStore,
} from "@/stores/settings-store"
import { type SettingsTab, useUiStore } from "@/stores/ui-store"

const LANGUAGE_LABELS: Record<Locale, string> = {
    en: "English",
    zh: "中文",
    ja: "日本語",
    "zh-Hant": "繁體中文",
}

function Row({
    label,
    description,
    note,
    htmlFor,
    children,
    stacked = false,
}: {
    label: string
    description?: string
    note?: string
    htmlFor?: string
    children: React.ReactNode
    stacked?: boolean
}) {
    return (
        <div
            className={cn(
                "py-4 first:pt-1",
                stacked
                    ? "space-y-3"
                    : "flex items-center justify-between gap-6",
            )}
        >
            <div className="min-w-0 space-y-0.5">
                <label
                    htmlFor={htmlFor}
                    className="block text-[13px] font-medium text-foreground"
                >
                    {label}
                </label>
                {description && (
                    <p className="max-w-[34em] text-xs text-muted-foreground">
                        {description}
                    </p>
                )}
                {note && (
                    <p className="max-w-[34em] text-xs text-amber-700 dark:text-amber-400">
                        {note}
                    </p>
                )}
            </div>
            <div className={cn(!stacked && "shrink-0")}>{children}</div>
        </div>
    )
}

function Segmented<T extends string>({
    value,
    options,
    onChange,
    label,
}: {
    value: T
    options: { value: T; label: string; icon?: React.ReactNode }[]
    onChange: (value: T) => void
    label: string
}) {
    return (
        <div
            role="radiogroup"
            aria-label={label}
            className="inline-flex rounded-lg bg-muted p-0.5"
        >
            {options.map((option) => (
                // biome-ignore lint/a11y/useSemanticElements: styled segmented control
                <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={value === option.value}
                    onClick={() => onChange(option.value)}
                    className={cn(
                        "inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs text-muted-foreground transition-colors [&_svg]:size-3.5",
                        value === option.value &&
                            "bg-card font-medium text-foreground shadow-float",
                    )}
                >
                    {option.icon}
                    {option.label}
                </button>
            ))}
        </div>
    )
}

function SectionHeading({ children }: { children: React.ReactNode }) {
    return (
        <h3 className="pt-6 pb-1 text-[11px] font-medium text-muted-foreground first:pt-0">
            {children}
        </h3>
    )
}

function GeneralTab() {
    const dict = useDictionary()
    const t = dict.settings
    const engine = useChatEngine()
    const router = useRouter()
    const pathname = usePathname()
    const search = useSearchParams()
    const theme = useSettingsStore((s) => s.theme)
    const setTheme = useSettingsStore((s) => s.setTheme)
    const sendShortcut = useSettingsStore((s) => s.sendShortcut)
    const setSendShortcut = useSettingsStore((s) => s.setSendShortcut)
    const preferencesReady = useSettingsStore((s) => s.preferencesReady)
    const currentLang =
        (pathname.split("/").filter(Boolean)[0] as Locale) || i18n.defaultLocale
    const trailingSlash =
        process.env.NEXT_PUBLIC_NIMI_DRAWIO_STATIC_EXPORT === "1"

    const changeLanguage = (lang: string) =>
        engine.leavePage((sessionId) => {
            noteAction("change language")
            localStorage.setItem(STORAGE_KEYS.locale, lang)
            const parts = pathname.split("/").filter(Boolean)
            if (parts.length > 0 && i18n.locales.includes(parts[0] as Locale)) {
                parts[0] = lang
            } else {
                parts.unshift(lang)
            }
            const nextPath = `/${parts.join("/")}${trailingSlash ? "/" : ""}`
            const params = new URLSearchParams(search.toString())
            if (sessionId) params.set("session", sessionId)
            const query = params.toString() ? `?${params.toString()}` : ""
            useUiStore.getState().setSettingsOpen(false)
            // The signed-in Web editor owns a separate document. Replacing it
            // also releases modal focus and pointer capture in the old locale.
            if (window.parent !== window)
                window.location.replace(`${nextPath}${query}`)
            else router.replace(`${nextPath}${query}`)
        })

    return (
        <div>
            <SectionHeading>{t.sectionInterface}</SectionHeading>
            <div className="divide-y divide-border">
                <Row label={t.theme} description={t.themeDescription}>
                    <Segmented<ThemePreference>
                        label={t.theme}
                        value={theme}
                        onChange={(nextTheme) => {
                            noteAction("change theme")
                            setTheme(nextTheme)
                        }}
                        options={[
                            {
                                value: "light",
                                label: t.themeLight,
                                icon: <Sun />,
                            },
                            {
                                value: "dark",
                                label: t.themeDarkMode,
                                icon: <Moon />,
                            },
                            {
                                value: "system",
                                label: t.themeSystem,
                                icon: <Monitor />,
                            },
                        ]}
                    />
                </Row>
                <Row
                    label={t.language}
                    description={
                        engine.isBusy
                            ? dict.sessionHistory.busyHint
                            : t.languageDescription
                    }
                    htmlFor="language-select"
                >
                    <Select
                        value={currentLang}
                        onValueChange={changeLanguage}
                        disabled={engine.isBusy}
                    >
                        <SelectTrigger
                            id="language-select"
                            className="h-8 w-[132px] rounded-lg"
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {i18n.locales.map((locale) => (
                                <SelectItem key={locale} value={locale}>
                                    {LANGUAGE_LABELS[locale]}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </Row>
                <Row
                    label={t.sendShortcut}
                    description={t.sendShortcutDescription}
                    htmlFor="send-shortcut-select"
                >
                    <Select
                        value={sendShortcut}
                        onValueChange={(value) =>
                            setSendShortcut(value as SendShortcut)
                        }
                        disabled={!preferencesReady}
                    >
                        <SelectTrigger
                            id="send-shortcut-select"
                            className="h-8 w-auto rounded-lg"
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="enter">
                                {t.enterToSend}
                            </SelectItem>
                            <SelectItem value="ctrl-enter">
                                {t.ctrlEnterToSend}
                            </SelectItem>
                        </SelectContent>
                    </Select>
                </Row>
            </div>
        </div>
    )
}

function DrawingTab() {
    const dict = useDictionary()
    const t = dict.settings
    const settings = useSettingsStore()
    const maxAllowed = 200000
    const tokens = Number(settings.maxOutputTokens)
    const tokensNote = !settings.maxOutputTokens
        ? undefined
        : tokens < 1 || tokens > maxAllowed
          ? formatMessage(t.maxOutputTokensIgnored, { max: maxAllowed })
          : undefined

    return (
        <div className="divide-y divide-border">
            <Row label={t.diagramStyle} description={t.diagramStyleDescription}>
                <Segmented<"styled" | "minimal">
                    label={t.diagramStyle}
                    value={settings.minimalStyle ? "minimal" : "styled"}
                    onChange={(value) => {
                        if (!settings.preferencesReady) return
                        noteAction("change diagram style")
                        settings.setMinimalStyle(value === "minimal")
                    }}
                    options={[
                        { value: "styled", label: dict.chat.styledMode },
                        { value: "minimal", label: dict.chat.minimalStyle },
                    ]}
                />
            </Row>
            <Row
                label={t.customSystemMessage}
                description={t.customSystemMessageDescription}
                htmlFor="custom-system-message"
                stacked
            >
                <Textarea
                    id="custom-system-message"
                    value={settings.customSystemMessage}
                    disabled={!settings.preferencesReady}
                    onChange={(e) =>
                        settings.setCustomSystemMessage(e.target.value)
                    }
                    placeholder={t.customSystemMessagePlaceholder}
                    className="max-h-[180px] min-h-[96px] text-sm"
                    maxLength={5000}
                />
            </Row>
            <Row
                label={t.diagramValidation}
                description={t.diagramValidationDescription}
                htmlFor="vlm-validation"
            >
                <Switch
                    id="vlm-validation"
                    disabled={!settings.preferencesReady}
                    checked={settings.vlmValidationEnabled}
                    onCheckedChange={settings.setVlmValidationEnabled}
                />
            </Row>
            <Row
                label={t.maxOutputTokens}
                description={t.maxOutputTokensDescription}
                note={tokensNote}
                htmlFor="max-output-tokens"
            >
                <Input
                    id="max-output-tokens"
                    type="text"
                    inputMode="numeric"
                    disabled={!settings.preferencesReady}
                    value={settings.maxOutputTokens}
                    onChange={(e) =>
                        settings.setMaxOutputTokens(e.target.value)
                    }
                    placeholder=""
                    className="h-8 w-28 text-sm"
                />
            </Row>
        </div>
    )
}

function AboutTab() {
    const dict = useDictionary()
    const pathname = usePathname()
    const lang = pathname.split("/").filter(Boolean)[0] || i18n.defaultLocale
    const trailingSlash =
        process.env.NEXT_PUBLIC_NIMI_DRAWIO_STATIC_EXPORT === "1"
    const aboutPath = `/${lang}/about${trailingSlash ? "/" : ""}`
    const mcpPath = `/${lang}/mcp${trailingSlash ? "/" : ""}`

    return (
        <div className="space-y-5">
            <div className="flex items-center gap-3">
                <BrandMark className="size-10 rounded-xl" />
                <div>
                    <div className="text-[15px] font-semibold">
                        Next AI Draw.io
                    </div>
                    <div className="text-xs text-muted-foreground">
                        {process.env.APP_VERSION
                            ? `v${process.env.APP_VERSION}`
                            : ""}{" "}
                        · Apache-2.0
                    </div>
                </div>
            </div>
            <p className="max-w-[38em] text-xs leading-relaxed text-muted-foreground">
                {dict.lobby.lede}
            </p>
            <Link
                href={mcpPath}
                target="_blank"
                prefetch={false}
                className="flex items-start gap-3 rounded-xl border border-border p-3.5 transition-colors hover:bg-accent"
            >
                <Terminal className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 space-y-0.5">
                    <div className="text-[13px] font-medium text-foreground">
                        {dict.examples.mcpServer}
                    </div>
                    <p className="text-xs text-muted-foreground">
                        {dict.examples.mcpDescription}
                    </p>
                </div>
            </Link>
            <div className="flex flex-wrap gap-2">
                <a
                    href="https://github.com/DayuanJiang/next-ai-draw-io"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-xs text-muted-foreground hover:text-foreground"
                >
                    <GitHubIcon className="size-3.5" />
                    DayuanJiang/next-ai-draw-io
                </a>
                <a
                    href="https://github.com/nimiplatform/next-ai-draw-io"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-xs text-muted-foreground hover:text-foreground"
                >
                    <GitHubIcon className="size-3.5" />
                    nimiplatform/next-ai-draw-io
                </a>
                <Link
                    href={aboutPath}
                    target="_blank"
                    prefetch={false}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-3 text-xs text-muted-foreground hover:text-foreground"
                >
                    <Info className="size-3.5" />
                    {dict.settings.projectWebsite}
                </Link>
            </div>
        </div>
    )
}

export function SettingsDialog() {
    const dict = useDictionary()
    const t = dict.settings
    const open = useUiStore((s) => s.settingsOpen)
    const setOpen = useUiStore((s) => s.setSettingsOpen)
    const tab = useUiStore((s) => s.settingsTab)
    const setTab = useUiStore((s) => s.setSettingsTab)
    const preferencesError = useSettingsStore((s) => s.preferencesError)
    const retryPreferences = useSettingsStore((s) => s.retryPreferences)

    const tabs: { id: SettingsTab; label: string; icon: React.ReactNode }[] = [
        { id: "models", label: t.tabModels, icon: <Sparkles /> },
        { id: "general", label: t.tabGeneral, icon: <Settings2 /> },
        { id: "drawing", label: t.tabDrawing, icon: <PenTool /> },
        { id: "about", label: t.tabAbout, icon: <Info /> },
    ]
    const current = tabs.find((item) => item.id === tab) ?? tabs[0]

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent className="flex h-[min(640px,88vh)] max-w-[calc(100%-1.5rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl md:flex-row">
                <nav className="flex shrink-0 gap-1 overflow-x-auto border-b border-border bg-surface-1 p-2 md:w-48 md:flex-col md:overflow-visible md:border-r md:border-b-0 md:p-3">
                    <DialogTitle className="hidden px-2 pt-1 pb-3 text-[15px] md:block">
                        {t.title}
                    </DialogTitle>
                    {tabs.map((item) => (
                        <button
                            key={item.id}
                            type="button"
                            onClick={() => setTab(item.id)}
                            className={cn(
                                "flex h-8 shrink-0 items-center gap-2 rounded-lg px-2.5 text-[13px] text-muted-foreground hover:text-foreground [&_svg]:size-4",
                                current.id === item.id &&
                                    "bg-card font-medium text-foreground shadow-float",
                            )}
                            aria-current={
                                current.id === item.id ? "page" : undefined
                            }
                            data-testid={`settings-tab-${item.id}`}
                        >
                            {item.icon}
                            {item.label}
                        </button>
                    ))}
                </nav>
                <section className="flex min-h-0 min-w-0 flex-1 flex-col">
                    <DialogDescription className="sr-only">
                        {t.description}
                    </DialogDescription>
                    {current.id === "models" ? (
                        <NimiModelConfigPanel open={open} />
                    ) : (
                        <>
                            <SettingsHeader>
                                <h2 className="font-semibold">
                                    {current.label}
                                </h2>
                            </SettingsHeader>
                            <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6 scrollbar-thin">
                                {preferencesError && (
                                    <div
                                        role="alert"
                                        className="mb-3 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                                    >
                                        {preferencesError}{" "}
                                        <button
                                            type="button"
                                            className="font-medium underline"
                                            onClick={() => {
                                                void retryPreferences()
                                            }}
                                        >
                                            Retry preferences
                                        </button>
                                    </div>
                                )}
                                {current.id === "general" && <GeneralTab />}
                                {current.id === "drawing" && <DrawingTab />}
                                {current.id === "about" && <AboutTab />}
                            </div>
                        </>
                    )}
                </section>
            </DialogContent>
        </Dialog>
    )
}
