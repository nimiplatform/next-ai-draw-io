# Next AI Draw.io

Create and iteratively edit diagrams with natural language on a full offline draw.io canvas. This Nimi adaptation is based on [DayuanJiang/next-ai-draw-io](https://github.com/DayuanJiang/next-ai-draw-io), licensed under Apache-2.0.

## What You Can Do

- **Natural-language diagramming**: Describe flowcharts, cloud architectures (AWS, Azure, GCP, Kubernetes), sequence diagrams, swimlane workflows, and use-case diagrams in plain text, then continue refining them in conversation.
- **Full bundled draw.io editor**: Drag, re-style, and edit any generated diagram manually with the built-in offline draw.io editor and 30+ cloud and standard shape libraries.
- **Selection-scoped edits & version history**: Select specific shapes on the canvas and ask the AI to update only those elements. Every AI change produces an inline version card so you can inspect diffs, undo, or restore any earlier version in one click. Use **Stop** at any time to cancel an in-flight generation.
- **Multimodal inputs & reusable templates**: Attach PNG, JPEG, or WebP images to recreate diagrams, extract text-layer PDFs, plain text files, or public web URLs into structured diagrams, and save frequently used prompts as templates.
- **Multi-format native export**: Export your work as `.drawio` XML, PNG, SVG, or editable `.drawio.svg` through the system save dialog.

## Getting Started & Model Requirements

1. Install and open **Next AI Draw.io** from **Nimi Home** on Windows (x64) or macOS (Apple Silicon).
2. Enable the requested Nimi Runtime access (`runtime.consume`) when prompted.
3. Open **Nimi AI** in the app and choose a configured local or cloud text model (`text.generate`).
4. Start by typing a prompt, clicking a built-in example, attaching an image/PDF/text file or URL, or opening an existing `.drawio` file.

- **PC & Runtime**: Runs natively on your PC with Nimi Home and Nimi Runtime.
- **Model requirements**: The selected text model must support **function/tool calling** to create and edit diagram elements. Image-to-diagram replication and visual validation additionally require a model with **image input (vision)** support.

## Data Handling & Privacy

- **Nimi managed storage**: Conversations, diagram version history, saved templates, custom instructions, and AI editing preferences are stored in Nimi managed storage on your PC.
- **Device-local preferences**: Theme, interface language, and panel width preferences remain on the current device.
- **Model routing**: Prompts, current diagram XML context, and attached inputs follow your selected Nimi Local or Cloud model route. When using a Cloud route, only the context required for that turn is sent to your chosen provider.
- **Local document processing & exports**: PDF and text extraction run locally before generation. URL extraction fetches the requested public web page through the local app helper with SSRF protection. Exports open the OS file dialog and write only to destinations you confirm (canceling writes nothing).
- **No telemetry or external accounts**: Usage telemetry, third-party analytics, and hosted provider sign-ins are disabled.

## Current Limitations

- Currently distributed as a native desktop app for Windows (x64) and macOS (Apple Silicon); public hosted Web and mobile versions are not yet published.
- PDF extraction requires an embedded text layer; scanned image-only PDFs are not processed with OCR.
- Models without reliable tool-calling support may fail to modify the canvas; connection and model errors are reported explicitly.
- The optional output token budget is empty by default so Nimi applies its configured defaults. If you set a budget, it is forwarded unchanged and never silently dropped on error.
- Reopening or reconnecting restores saved conversations and diagrams without automatically starting a new AI request.

## Help & Support

For bug reports, questions, or license details, visit [Next AI Draw.io on GitHub](https://github.com/nimiplatform/next-ai-draw-io/issues).
