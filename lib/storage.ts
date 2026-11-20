// Device-local presentation preferences. Drawing data and AI editing preferences
// use the current protected Nimi storage scope.
export const STORAGE_KEYS = {
    // Appearance
    darkMode: "next-ai-draw-io-dark-mode",
    locale: "next-ai-draw-io-locale",
    minimalStyle: "next-ai-draw-io-minimal-style",
    panelWidth: "next-ai-draw-io-panel-width",

    // Chat input preferences
    sendShortcut: "next-ai-draw-io-send-shortcut",

    // Diagram validation
    vlmValidationEnabled: "next-ai-draw-io-vlm-validation-enabled",

    // Custom system message
    customSystemMessage: "next-ai-draw-io-custom-system-message",

    // Output token budget per turn (empty = Nimi default)
    maxOutputTokens: "next-ai-draw-io-max-output-tokens",

    // Session tracing id (local only)
    sessionId: "next-ai-draw-io-session-id",

    // The start screen's MCP card was closed
    mcpVideoClosed: "next-ai-draw-io-mcp-video-closed",
} as const
