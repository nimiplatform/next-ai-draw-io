# Next AI Draw.io

Create and edit diagrams with natural language and the draw.io canvas. This Nimi adaptation is based on [DayuanJiang/next-ai-draw-io](https://github.com/DayuanJiang/next-ai-draw-io), licensed under Apache-2.0.

Open the app through Nimi Desktop, enable its requested access, and choose a text model under **Nimi AI**. The selected model must support function tools; image replication and visual validation also need image input support.

The local Web candidate uses official Nimi sign-in and your primary PC Runtime. Its source still needs local admission and first Home confirmation; it is not a public website release. Keep Home and Runtime running. This App has no verified Android package yet: its existing web-page extraction workflow also needs the companion Next service.

Type a description to create a drawing. Continue the conversation to edit it, or change shapes directly on the canvas. The next AI edit uses your current drawing. Use Stop to cancel generation.

Attach PNG/JPEG/WebP images to recreate a diagram. PDF and text attachments are read into text before generation; PDFs need a text layer. The URL input extracts readable text from a web page and needs network access to that site.

Recent chats retain the conversation and drawing. The history button restores earlier diagram versions. Templates let you save, edit, pin, import and export reusable prompts.

Use Save to export drawio XML, PNG, SVG or editable SVG. Choose a destination in the system file dialog. Cancellation does not create a file or report success.

On Web, Save starts a browser download; check the browser's download list for completion. Compact screens use the editor's minimal toolbar and keep the diagram when changing layout. Use the editor's pan and zoom for larger drawings.

Conversations, templates, custom instructions and AI editing preferences use Nimi managed storage. Desktop presentation preferences use the Host profile; Web presentation preferences stay in that browser, and unsent input is scoped to the verified identity. Different sources and Nimi data roots may have separate storage partitions. Exported files remain at the locations you choose. Reconnecting reads saved work and does not submit a new AI request on its own.

Connection or model failures are shown explicitly. Visual validation errors do not certify a drawing as valid. Configure or restore access in Nimi Desktop when prompted; a missing model capability cannot be replaced by a private provider connection.

The optional output token budget is empty by default, so Nimi uses its configured defaults. If you enter a budget, it is sent unchanged. A configuration that does not support this request control returns an error; the App keeps your setting for correction. It never retries by silently dropping the budget.
