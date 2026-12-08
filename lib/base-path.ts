export function getBasePath(): string {
    const basePath = process.env.NEXT_PUBLIC_BASE_PATH || ""
    if (basePath && !basePath.startsWith("/")) {
        console.warn("NEXT_PUBLIC_BASE_PATH should start with /")
    }
    return basePath
}

export function getApiEndpoint(endpoint: string): string {
    const basePath = getBasePath()
    return `${basePath}${endpoint}`
}

export function getAssetUrl(assetPath: string): string {
    const releasePrefix =
        process.env.NEXT_PUBLIC_NIMI_WEB_ASSET_PREFIX?.replace(/\/$/, "") || ""
    if (
        releasePrefix &&
        ((assetPath.startsWith("/drawio/") && !assetPath.endsWith(".html")) ||
            assetPath.startsWith("/scripts/"))
    ) {
        return `${releasePrefix}${assetPath}`
    }
    const basePath = getBasePath()
    return `${basePath}${assetPath}`
}
