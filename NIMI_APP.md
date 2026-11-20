# Next AI Draw.io

Create and edit diagrams with natural language and a full draw.io canvas. This Nimi adaptation is based on [DayuanJiang/next-ai-draw-io](https://github.com/DayuanJiang/next-ai-draw-io), licensed under Apache-2.0.

Open the app through Nimi Desktop, enable its requested access, and choose a text model under **Nimi AI**. The selected model must support function tools; image replication and visual validation also need image input support.

On Web, sign in with your Nimi account and connect to your primary PC's Nimi Runtime (`runtime.consume`). Keep Nimi Home and Runtime running on your primary PC. Web access uses your PC Runtime directly for AI and storage — you do not need the Next AI Draw.io PC app installed to use the Web version. First access to a new Web source requires Nimi Home source confirmation.

The Android development preview uses the configured local HTTPS service at `https://127.0.0.1:4479`, system-browser Nimi sign-in, and your PC Runtime; it is not an offline app or public Android release.

Describe a diagram in a sentence — including flowcharts, cloud architectures (AWS, Azure, GCP, Kubernetes), sequence diagrams, swimlane processes, and use-case diagrams — or select shapes on the canvas and ask the AI to update only those shapes. Every AI change creates a version card you can compare, restore, or undo. Use Stop to cancel generation.

Attach PNG, JPEG, or WebP images to recreate a diagram. PDF and text files are extracted locally before generation; PDFs need a text layer. On Desktop and local Web, URL extraction fetches public web pages through the local app helper; on static Hosted Web, URL extraction reads public pages that permit browser cross-origin access (CORS) and reports blocked sites explicitly so you can paste text or attach a file instead.

Use Export/Save to save `.drawio` XML, PNG, SVG, or editable `.drawio.svg`. Desktop opens the system file dialog (cancelling writes nothing); Web starts a browser download; Android uses the system Save picker.

Conversations, version history, saved prompts (templates), custom instructions, and AI editing preferences are stored in Nimi managed storage. Theme, language, and panel width stay on the current device. Different registered sources (Desktop, Web, Android) have separate Nimi storage partitions by design; export and open `.drawio` files to move drawings between sources. Reconnecting restores saved work without starting a new AI request.

Connection or model errors are shown explicitly. Configure or restore access in Nimi Desktop when prompted. An optional output token budget is empty by default so Nimi uses its configured defaults; if you enter a budget, it is forwarded unchanged and never silently dropped on error.
