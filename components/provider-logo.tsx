import { Cloud, Server, Sparkles } from "lucide-react"
import { PROVIDERS, type ProviderName } from "@/lib/providers"
import { cn } from "@/lib/utils"

const ICONS = { cloud: Cloud, server: Server, sparkles: Sparkles }

export function ProviderLogo({
    provider,
    className,
}: {
    provider: ProviderName
    className?: string
}) {
    const { icon } = PROVIDERS[provider]
    const Icon = (icon && ICONS[icon]) || Sparkles
    return <Icon className={cn("size-4", className)} />
}
