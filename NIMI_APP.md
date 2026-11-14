# Next AI Draw.io

Create and edit diagrams with natural language and the draw.io canvas. This Nimi adaptation is based on [DayuanJiang/next-ai-draw-io](https://github.com/DayuanJiang/next-ai-draw-io), licensed under Apache-2.0.

Open the app through Nimi Desktop, enable its requested access, and choose a text model under **Nimi AI**. The selected model must support function tools; image replication and visual validation also need image input support.

The local Web candidate uses official Nimi sign-in and your primary PC Runtime. First access requires source admission and Home confirmation; it is not a public website release. Keep Home and Runtime running.

The Android development preview also needs the configured local Next service at `https://127.0.0.1:4479` for the complete editor, web-page extraction and shape libraries. Sign in through the system browser and allow its separate Android source in Home. Local emulator use has verified text-to-diagram generation, manual editing, XML/PNG saving, drawing import and reconnection. Physical-device use and the other input/export formats have not been verified on this preview. It is not an offline App or public Android release.

Type a description to create a drawing. Continue the conversation to edit it, or change shapes directly on the canvas. The next AI edit uses your current drawing. Use Stop to cancel generation.

Attach PNG/JPEG/WebP images to recreate a diagram. PDF and text attachments are read into text before generation; PDFs need a text layer. The URL input extracts readable text from a web page and needs network access to that site.

Recent chats retain the conversation and drawing. The history button restores earlier diagram versions. Templates let you save, edit, pin, import and export reusable prompts.

Use Save to export drawio XML, PNG, SVG or editable SVG. Choose a destination in the system file dialog. Cancellation does not create a file or report success.

On Web, Save starts a browser download; check the browser's download list for completion. Compact screens use the editor's minimal toolbar and keep the diagram when changing layout. Use the editor's pan and zoom for larger drawings.

Android exports use the system Save picker; wait for the outer page's saved result. If selecting a file interrupts the connection, reconnect and reopen the same attachment or import action, then choose **Use selected files**. Selection alone does not submit an AI request. Pending files and drawing/input drafts stay in memory under the current identity and are cleared by signing out or a full App restart.

Conversations, templates, custom instructions and AI editing preferences use Nimi managed storage. Desktop presentation preferences use the Host profile; Web presentation preferences stay in that browser, and unsent input is scoped to the verified identity. Different sources and Nimi data roots may have separate storage partitions, so a new Android source may start with an empty history. Use normal import/export to move drawings. Exported files remain at the locations you choose. Reconnecting reads saved work and does not submit a new AI request on its own.

Connection or model failures are shown explicitly. Visual validation errors do not certify a drawing as valid. Configure or restore access in Nimi Desktop when prompted; a missing model capability cannot be replaced by a private provider connection.

The optional output token budget is empty by default, so Nimi uses its configured defaults. If you enter a budget, it is sent unchanged. A configuration that does not support this request control returns an error; the App keeps your setting for correction. It never retries by silently dropping the budget.
