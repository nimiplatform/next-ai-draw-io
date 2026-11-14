## Local Android candidate and acceptance — 2026-11-15

Android was **not previously verified**: the 2026-11-13 slice below produced a real Web drawing and download, but no Android declaration or APK. This iteration adds a local development APK while keeping the full existing Next.js editor, bundled draw.io, diagram tools, conversation history, templates, image/PDF/text input, shape libraries, URL extraction and export formats. The original PC Runtime executes Nimi AI and owns managed storage. The local Next service still owns only rendering and the existing non-AI business routes; there is no mobile inference backend or replacement Native registration.

The complete local cohort is SDK **0.24.0-rc.2**, Kit **0.24.0-rc.4** / Windows native **0.24.0-rc.1**, App Tools **0.16.0-rc.2**, Coding **0.7.0**, Vercel adapter **0.8.0-rc.1** and Electron **45**. Five complete archives are retained in `.nimi/local/packages/android-20261115-rc.4/`; root overrides and the lockfile select those bytes. Declarations use the App Tools supported caret matrix. Earlier archives and the original dirty submission change were preserved. App version remains **0.4.23**; nothing was released or published.

The APK opens the precise **https://127.0.0.1:4479** Next entry. It uses public Kit `createMobileNimiAppSession`, Android's system browser and the separate Android callback/source below. Native plugin messaging is restricted to the main frame and exact origin; legacy fallback is removed. Only the existing public localhost certificate is bundled for debug-only 127.0.0.1 trust. Local cleartext is limited to the declared loopback coordination hosts; no private TLS key or Host credential is packaged.

Remote Web/Android identity stays in the outer document. Each Runtime scope gets a separate full Next business document that captures its public SDK scope once. A retired document cannot bind the next scope. Direct AI/storage/config inputs are converted to the SDK's JavaScript realm; the existing Vercel adapter's image upload and synchronous text path remain intact. Signals and cancellation controls retain their original references; there is no method-name RPC dispatcher. The Next document has no injected base tag and keeps its normal locale/session routes. Storage continues to use each registered source's normal Nimi partition: Android may initially have a separate empty history. No subject or credential is copied to manufacture Web/Android record sharing; use the normal import/export workflow.

Android's main-frame input retains OS-selected files and the intended attachment, template or bundled-editor import action under the verified identity. When the picker ends a Runtime scope, reconnect, reopen the matching action, and explicitly choose **Use selected files**. Another action cannot receive those bytes. Unsubmitted input, selected attachments and current drawing memory survive that same identity's scope replacement; a full App restart is not draft persistence. Saving a drawio/PNG/SVG/editable-SVG or template export uses an App-owned system Save plugin, ordered 64 KiB chunks, the existing **25 MiB** export bound and actual destination filename. The outer page reports completed save, cancellation or failure after the picker. The actual XML/PNG and drawing-import results below cover the tested formats; the other formats remain unverified on Android.

For the optimized local renderer, set `NIMI_DEV_REALM=local` and `NIMI_DRAWIO_OPTIMIZED_WEB=1`, run `pnpm build:web`, then `pnpm dev:web -- --realm local` with the same flag and the existing `NIMI_WEB_TLS_KEY` / `NIMI_WEB_TLS_CERT` file paths. The public `next({ dev: false })` handler serves the same 4479 origin; no additional service or API proxy is introduced. Default development and standalone Native builds remain available. The existing Next build manifest checks that the compiled Web/mobile public source configuration matches the declaration. A real HTTPS GET of `/en` returned 200; this is server readiness, not a login or product acceptance result.

With JDK 21 and the installed Android SDK configured through `JAVA_HOME` / `ANDROID_HOME`, run `pnpm build:android:local`. Its archive is `.nimi/local/android-candidates/20261114T181044Z/drawio-0.4.23-android-local.apk`, **11,254,856 bytes**, SHA-256 **`a2e5b9e8d8dc9581947c53f2d2e03b67465d28d909fbff6c006efeba2f8013ee`**. Signer SHA-256 is `756e56a08527a94e830921233bc80f31121fd0fe57dccef1535e27e9eb0a6585`. It requires the live 4479 service and PC Runtime; it is not an offline or public Android distribution.

Android source: client `io.github.nimiplatform.next-ai-draw-io.android.dev`, package `ai.nimi.apps.drawio.dev`, origin `ai.nimi.apps.drawio.dev:/`, callback `ai.nimi.apps.drawio.dev:/oauth/callback`, access `runtime.consume`, capability `text.generate`. Its direct SDK AI consumption is the reason for that capability declaration. The compiled Next configuration and APK plugin both use local Realm `http://127.0.0.1:3002`; official sign-in is `http://localhost:3000`. Min API 31, compile API 37 and target API 36 follow the tested cohort. The coordinated owner registered this exact local source, and the real first Home confirmation passed during device acceptance.

Engineering passed: offline/frozen install, App Tools sync/check, renderer types, Host build, full Next Web build (including the optimized entry), actual Java/APK assembly, and the initial **12 focused tests**. After the observed restore/save failures, the final focused run passed **16 cases**: nine actual ChatPanel/session restoration cases, three historical-versus-live tool-display cases, and four storage cases. Types and the optimized Next build also passed after the final route/draft correction. The transport tests exercise the installed SDK/Vercel adapter across separate JS realms, byte input conversion, refusal after scope end, and retained file selection requiring a fresh matching action and explicit Use. Their fixtures do not substitute for the actual model, picker and save results below. Scoped Biome checks retain two existing optional-chain warnings in `chat-panel.tsx`. The earlier 86-test evidence retains its original package scope; it was not rerun merely to repeat that claim.

### Actual Android acceptance — 2026-11-15

The archived APK was installed on the existing API 36 emulator and opened from its normal launcher. Official system-browser Halliday sign-in and the separate Android source's Home confirmation succeeded. Android initially had an empty history, while the Web records remained in their own partition. The existing **Gemma 4 26B Q4 text-only v2** configuration completed exactly one normal Android request, **DA-6154**, creating three boxes and two arrows in session `w4QEtAlL9oLXYQe-Y5ATg`. No later save, reconnect or repair replayed inference.

Manual editing exposed a real restoration defect: three actual XML saves contained the new label, but returning from the system picker restored the older generated label. The files remain in `.nimi/local/ui-audit/2026-11-15-android/`: `DA-6154-android-edited-20261115.drawio.xml` (**924 B**), `DA-6154-android-fixed-20261115.drawio.xml` (**924 B**) and `DA-6154-android-verified-20261115.drawio.xml` (**943 B**). Those attempts are failures of edit retention, despite successful file writes.

The App now enables bundled-editor autosave on both formal load paths, captures the matching export event's complete multi-page XML, and durably saves that current session before opening the OS sink. A delayed thumbnail autosave must still own its timer before enqueueing; the existing per-path writer serializes already-issued writes. Real component regressions cover the old thumbnail resuming after an explicit save and queued write ordering. These corrections alone did not resolve the device failure. The decisive readback showed that the durable record was new before Save and old after scope restoration: `ChatMessageDisplay` replayed the restored assistant's old diagram tool. Historical messages now render their completed tool cards without applying them again; live completed and streaming tools still execute, and explicit version restoration remains available. The actual effect's red-to-green tests distinguish those cases.

With that fix, another explicit edit in the same original session changed the middle label to **DA-6154 已保留**. System XML Save, then PNG Save, both returned automatically to the same session with that edit, both original messages and the completed tool result. The actual saved filename, including Android's appended `.xml`, appeared in the outer success message. The preserved outputs are:

| File in `.nimi/local/ui-audit/2026-11-15-android/` | Actual result |
| --- | --- |
| `DA-6154-android-retained-20261115.drawio.xml` | **943 B**; decoded labels 导入 / 已保留 / 保存 and two edges |
| `DA-6154-android-retained-20261115.png` | **4,213 B**, **521×61** RGBA; decoded and visually inspected |
| `DR6154-imported-android.drawio.xml` | **934 B**; decoded DR-6154 接收 / 复核 / 完成 and two edges |

Before the independent import, a component regression caught clearing a new drawing under the previous session's draft owner. New/select/delete transitions now update the route owner before synchronizing the new UI. No records were deleted during acceptance. Normal **Start fresh chat**, reopening DA-6154, and a natural foreground idle of about **145 seconds** followed by the first explicit **Disconnect → Connect** retained the edited drawing without another click or generation.

The original real Web export (**860 B**) was copied as a normal input file, `DR6154-import.drawio`, in Android Downloads; the original file remains. The actual system picker selected that file into a new blank conversation. Its filename and an unsent note survived returning to a new scope. **Use selected files** stayed disabled until the normal **Import from → Device** action was reopened; explicit Use then displayed all three DR-6154 nodes. Normal autosave created the separate Android session `jvinLRfwqR3aUb2IPkQRm`. Its system Save produced the 934 B file above and returned to the same imported graph and unsent note. The original DA-6154 record still had both messages and **已保留**. This is ordinary file transfer between separate sources, not shared identity or storage. An earlier wrong file selected during picker scrolling was explicitly discarded: no Use, import or submission occurred for that selection.

Screenshots `01-official-signin.png` through `08-imported-saved.png` in the same audit directory show the real device sequence; `04-xml-saved.png` retains the earlier failure, `05-xml-retained.png` the corrected edit, `06-idle-reconnected.png` the first reconnect, and `07-picker-held.png` / `08-imported-saved.png` the explicit import boundary and saved result. The compact toolbar, input and system-save controls were reachable; wide diagrams use the editor's normal pan/zoom. **NOT-VERIFIED on this candidate:** physical devices, cross-network/account use, process-death draft recovery, rotation and broader touch gestures, SVG/editable-SVG/template export, image/PDF/URL-to-diagram workflows, other model configurations, offline distribution and production App Links/public release. The local Next service and PC Runtime remain required.

### Actual Web revalidation — 2026-11-15

The original **Web** client `io.github.nimiplatform.next-ai-draw-io.web.dev` completed official Halliday sign-in at `https://127.0.0.1:4479/en`, reused its source approval and showed **Halliday / My PC**. The original mail-flow conversation `YpVVAgBNq_GM8f7EQ2aWR` remained in the same managed partition. The first history selection exposed a real App restore/autosave race: its diagram appeared, but a stale save callback created and selected a new **New Chat** record, `-qVyxfF2WHMBgsgCEGgm4`, with zero messages. The App was formally disconnected before further work. Read-only inspection established that the original record still had both messages; it was **not erased**. Exact copies of both business JSON files were retained in `.nimi/local/session-recovery-20261115/`; the active files were not manually replaced and the anomalous new record was not deleted.

Two matching failure mechanisms were reproduced with the actual ChatPanel, session hook and installed `useChat`: visibility saving before the requested record finished loading, and an old null-session save callback comparing against its own stale closure after switching records. The fix publishes storage readiness only after initial restoration, waits for the displayed transcript before autosave/submission, and compares save targets with the hook's immediate current record. Pending null-ID saves cannot create duplicate records, and switching no longer re-saves an older stored snapshot. Three regressions cover ordinary history restoration, delayed loading plus visibility change, and the stale save callback. They verify these behaviors without a model call or an automatic replay.

After the fix, formal **Connect** and selecting the original entry restored both the full question and assistant reply, **Generate Diagram Complete**, and **收件 → 分拣 → 投递** with three boxes and two arrows. A normal canvas edit changed only the middle label to **分拣复核**; normal Save downloaded its actual drawio XML. Undo then restored **分拣**. A subsequent explicit **Disconnect → Connect** reopened that same original conversation with both messages and original labels; no inference was submitted. The normal Nimi AI dialog read the existing **Gemma 4 26B Q4 text-only v2 / Saved** selection, without changing it. Screenshots are `.nimi/local/ui-audit/2026-11-15-web/01-original-restored.jpg`, `02-manual-edit.jpg` and `03-reconnected.jpg`.

Actual browser downloads are retained in `.nimi/local/exports/`: `nimi-web-kitrc4-original-20261115.drawio` (**884 bytes**, decoded XML: three original labels/two edges), `nimi-web-kitrc4-edited-20261115.drawio` (**896 bytes**, only the middle label changed/two edges), and `nimi-web-kitrc4-original-20261115.png` (**5,076 bytes**, **521×61**, decoded and visually inspected). The original Downloads files remain. CUA's first download-event wait timed out, but the completed file existed; that observation failure did not prompt another export. No Windows system Save dialog was used. This slice proves storage/config reads, manual editing, XML/PNG delivery and reconnection on the new cohort. At that stage, a new real Web AI call was still pending; the subsequent DR-6154 result below closes that specific path. Web SVG/editable-SVG delivery remains **NOT-VERIFIED**; the separate Android results are recorded above.

Before the new AI task, a separate real navigation defect was caught without submitting inference: **Start fresh chat** cleared the editor but left the previous `session` query in the actual business-frame URL. Session selection now uses Next's supported native History API for client-only state, synchronously updating both the URL and the identity owner's remembered route. It does not fetch another server route or retry navigation. A fourth component regression checks the cleared DOM URL. After formal App sign-out/sign-in cleared the prior identity's drafts, the actual empty editor and public browser frame tree both confirmed `/en` with no `session` before submission. The old records and their backups were retained.

The newly allocated local Gemma slot then completed **one** normal user submission, **DR-6154**, through the upgraded Web source and its direct SDK/Vercel tool chain. The real canvas and **Generate Diagram Complete** result show exactly **DR-6154 接收 → DR-6154 复核 → DR-6154 完成**, three rectangular boxes and two arrows. The actual assistant response, including its XML text, was preserved. The new independent conversation is **`8RikuC-DjhU21LK0UE6Xq`**. Normal browser Save produced `.nimi/local/exports/DR-6154-web-kitrc4-20261115.drawio` (**860 bytes**); decoded XML confirms three vertices and edges `2 → 3` and `3 → 4`. The original Downloads copy remains. Formal **Disconnect → Connect** automatically reopened that same saved conversation, prompt, tool result and diagram without another submission or running generation. Screenshot `04-dr6154-generated.jpg` in the same Web audit directory shows the actual result. AI allocation was released immediately at the terminal state; the remaining export and reconnect checks used no inference. After the final Android history-tool and draft-owner fixes, one further normal Web **Disconnect → first Connect** again restored this same transcript, completed tool card and three-node/two-arrow canvas. No new AI or export was submitted. This establishes real Web text/tool generation and readback on the new cohort, not a VM fixture. Web SVG/editable-SVG delivery and broader media/model journeys remain **NOT-VERIFIED**.

## Earlier local Web candidate and UX verification — 2026-11-13

This iteration starts from fork commit `f615146` (0.4.23), with upstream identity and Apache-2.0 retained. It preserves Next.js, bundled draw.io, diagrams/tools, transcripts, templates, PDF/text/image input, shape libraries and App-owned URL extraction. The fixed local cohort is SDK / Kit / Windows source-native `0.23.1-rc.1`, App Tools `0.15.1-rc.1` and Vercel adapter `0.7.1-rc.1`, staged under `.nimi/local/packages/web-android-20261113-rc.1` with matching declarations, overrides and lockfile. A package version identifies fixed content; later changes require a new candidate. Unrelated existing work is preserved.

The Web work replaces native-only identity polling with Kit session factories, captures each operation's connection scope, uses actual browser downloads, and declares HTTPS development with only allowlisted Realm coordination. Nimi RPC/AI remain direct; Next keeps non-AI business routes. Local Web Registry admission and Home confirmation are now complete. Android distribution still needs a supported home for the existing Next URL-extraction server; browser responsive testing is not an installed Android App pass.

Actual Web result: `https://127.0.0.1:4479/en` completed official Halliday login, exact callback and first Home confirmation, then displayed Halliday / My PC in the editor. A real Gemma 4 26B request generated 收件 → 分拣 → 投递. The browser downloaded `nimi-web-rc1-mail-flow-1113.drawio`; its decoded XML contains the three labels, three vertices and two edges. Explicit disconnect/reconnect recovered the same drawing and transcript without reapproval or another AI submission. At 390×844, the embedded component's inline 400px minimum clipped its toolbar and canvas; App-scoped CSS now lets the iframe fit the actual 380×355 panel. The toolbar, page controls and chat actions remain visible, and desktop size was restored. Web build and focused CSS check pass.

Earlier source rejection and self-origin 403 were resolved through local admission and the exact Host/Origin coordination guard, without widening CORS. Initial development loading still recorded a syntax/ChunkLoad failure; the generated file passed syntax checking and stable reload worked. That transient cold-load cause is not established. Public deployment, physical Android touch gestures, receiver-side file use and broader input/format coverage remain **NOT-VERIFIED**; no public release was made.

The same existing supervised Desktop registration read the prior conversation, including its historical connector failure, and restored Start → Windows dev check → Done. With its existing on-device Gemma configuration, one real request then generated 准备 → 校验 → 完成 with two arrows. Normal reload read back that same new drawing and reply. Native identity invalidation now uses the standard fresh-renderer boundary; the obsolete App auth polling/event path is removed. Full account-switch/revocation interaction is NOT-VERIFIED while user credential input is unavailable.

The 360px audit reproduced an editor that stayed behind a loading overlay after crossing the mobile breakpoint. Compact mode now selects draw.io's existing minimal UI with a matching iframe key/handshake and restores the actual current XML. The desktop theme preference is retained. Input tools wrap into reachable 44px targets, text fields stay readable, and browser zoom is no longer disabled. Complex diagrams still require the editor's pan/zoom; physical touch gestures and an Android carrier are NOT-VERIFIED. Before/after and actual-result screenshots are in `.nimi/local/ui-audit/2026-11-13-web`.

Web and Desktop retain the same document paths and data formats. Each operation captures its client/signal; unsent input is namespaced by verified identity. Web downloads report “download started,” not a completed OS save. App Tools, renderer/Host types, all 86 tests, and the Web production build pass. The remaining Web login/direct AI/export journey depends on local source admission and recent login. Android packaging also requires a decision for the retained Next URL-extraction/shape-library server; no APK or reduced-feature substitute is claimed for this App.


Historical public-registry baseline: SDK 0.22.2, Kit/native 0.22.1, App Tools 0.14.0 and Nimi Coding 0.7.0, with the Vercel AI adapter 0.6.2. At that baseline, the pnpm lock resolved these packages from the public registry. Run `pnpm install --frozen-lockfile`, `pnpm exec nimi-app check`, then `pnpm dev` with a matching source-built Nimi Runtime and Home. App versions and published App releases are unchanged. Earlier versioned notes retain their original acceptance scope. Home uses the App-owned root `NIMI_APP.md`; this README remains developer documentation.

Historical upgrade verification: public-registry installation, frozen-lockfile installation, App Tools checks and the applicable type/Host build checks passed. Desktop-supervised macOS development opened the actual Draw.io editor, retained templates and Nimi AI settings. New model-output journeys and packaged installation were not rerun; earlier evidence below retains its stated versions and scope.

[App introduction and usage](NIMI_APP.md)

## Windows Catalog acceptance 0.4.23 — 2026-10-14

The user approved the existing dual-platform stable candidate, and Registry
[PR #92](https://github.com/nimiplatform/nimi-app-registry/pull/92) passed its
finalization check and merged. On installed Nimi 0.2.4, Home discovered 0.4.23,
downloaded the complete 722,661,492-byte Windows package from the Catalog,
verified it and installed a separate Catalog instance. The existing Imported
copy was preserved. Home launched the Catalog release-directory Host; its
configured MiMo model generated a real Chinese three-node flowchart titled
`Catalog 安装验收`, with 接收材料 → 人工复核 → 归档完成. Normal close and Home
relaunch restored the recent conversation and all three nodes and connectors.
This verifies fresh Windows Catalog installation and AI/storage use. It does
not claim a Catalog N-to-N+1 update, because this machine had no prior Catalog
installation for this App; the earlier Imported 0.4.22-to-0.4.23 update remains
separate evidence. Existing export and macOS evidence retain their scope.

## Windows build repair 0.4.23 — 2026-10-13

The 0.4.22 release workflow failed in Next.js's Google-font URL parser on the Windows runner. Version 0.4.23 bundles the same Plus Jakarta Sans and JetBrains Mono font families, with their original SIL Open Font Licenses, and uses `next/font/local`. The local Windows production build passes, and the packaged renderer contains the exact font and license bytes. Diagram behavior is unchanged; the 0.4.22 business acceptance below remains applicable. The 0.4.22 tag is retained, and Catalog delivery remains a separate step.

## Windows candidate 0.4.22 — 2026-10-13

Unreleased candidate using SDK 0.21.0, Kit/native 0.19.3, App Tools 0.12.2, Nimi Coding 0.6.5 and Vercel adapter 0.5.0/AI SDK 7. Production preflight and 80 tests pass. Earlier supervised Windows development acceptance used qwen3.8-flash to create a three-node Chinese flowchart, edit its middle label and export actual draw.io XML. The pinned draw.io 29.2.6 assets use `pnpm prepare:drawio`; production uses webpack after reproducing the Windows Turbopack font-query failure.

Local-package installation and installed-App acceptance passed through Nimi Home/Runtime **0.2.3-rc.1** on Windows x86_64. Home launched the actual Host under the Runtime-managed `apps/packages/releases` directory. After reselecting the current cloud model through the App UI, qwen3.8-flash returned `ai-output-invalid` twice; both failures remain in the saved conversation and are not counted as successful Qwen acceptance. Selecting **mimo-v2.6-flash** then generated three Chinese nodes and two arrows; a subsequent AI edit changed only the middle label. The native Save dialog wrote `.nimi/local/installed-bluebird743.drawio` (961 bytes), whose decoded XML contains `收到蓝鸟743请求`, `检查六项中文观察`, `保存中文报告` and two connecting edges. Normal close, relaunch from Home's **Imported** source, and opening the saved conversation restored the edited drawing and chat. All installed interaction used native UI, without production CDP or a development renderer.

The former Home 0.2.2 Catalog/local-import refusal was caused by Runtime recovery treating preserved packages from another installation binding as a global failure; the rc.1 Runtime repair preserves those packages without reopening them and restores unrelated installation. This candidate's public Release, Registry admission and Catalog installation remain NOT-VERIFIED. Earlier macOS release evidence below is retained.

## Catalog App support for source Runtime — 0.4.21

This release resolves public npm Kit/native **0.19.2** in the frozen lockfile,
with SDK **0.21.0** and App Tools **0.12.0**. Launch the installed Catalog App
through Nimi Home in either the supported production environment or the macOS
source-development environment. The App always loads its own packaged native
carrier. Source Runtime peer identity and installed-App/session admission remain
verified; no workspace carrier replacement or trust-check bypass is used.

Catalog AI acceptance passed on macOS arm64 using the actual [0.4.21 Release](https://github.com/nimiplatform/next-ai-draw-io/releases/tag/v0.4.21) admitted by [Registry PR #72](https://github.com/nimiplatform/nimi-app-registry/pull/72), downloaded and launched through source Nimi Home. Generated a three-node diagram through on-device Gemma 4, applied an AI label edit, restored the saved session and exported valid draw.io XML with four vertices and two edges.

Local screenshots and exported results are in `.nimi/local/released-dependencies-20261012/`. Windows interactive acceptance and other unrun AI modalities remain **NOT-VERIFIED**. These results supersede the earlier Catalog limitation; historical results below retain their stated versions.

# Next AI Draw.io

<div align="center">

**AI-Powered Diagram Creation Tool - Chat, Draw, Visualize**

English | [中文](./docs/cn/README_CN.md) | [日本語](./docs/ja/README_JA.md)

[![TrendShift](https://trendshift.io/api/badge/repositories/15449)](https://next-ai-drawio.jiang.jp/)

[![License: Apache 2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)
[![Next.js](https://img.shields.io/badge/Next.js-16.x-black)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.x-61dafb)](https://react.dev/)
[![Sponsor](https://img.shields.io/badge/Sponsor-❤-ea4aaa)](https://github.com/sponsors/DayuanJiang)

[![Live Demo](./public/live-demo-button.svg)](https://next-ai-drawio.jiang.jp/)

</div>

A Next.js web application that integrates AI capabilities with draw.io diagrams. Create, modify, and enhance diagrams through natural language commands and AI-assisted visualization.

## Nimi App adaptation

This fork adapts [DayuanJiang/next-ai-draw-io](https://github.com/DayuanJiang/next-ai-draw-io), starting at commit `027cd88c9088ad5b2d6deff4641dc47ded06afd2` (version 0.4.16), for the Nimi ecosystem. The upstream project, attribution, and [Apache-2.0 license](./LICENSE) are retained. Nimi integration changes are maintained by the Nimi adaptation contributors.

The adaptation preserves the Next.js application, draw.io editor, generation and editing tools, document/image inputs, history, templates, and exports. See [Nimi setup and acceptance](./docs/nimi-adaptation.md) for pinned dependencies, architecture, development instructions, and the verified status. The upstream deployment/provider instructions below describe the original application; they do not establish Nimi App access or acceptance.

> Note: Thanks to <img src="https://raw.githubusercontent.com/DayuanJiang/next-ai-draw-io/main/public/doubao-color.png" alt="" height="20" /> [ByteDance Doubao](https://www.volcengine.com/activity/codingplan?ac=MMAP8JTTCAQ2&rc=Z9Z3LDTJ&utm_campaign=drawio&utm_content=drawio&utm_medium=devrel&utm_source=OWO&utm_term=drawio) sponsorship, the demo site now uses the powerful glm-4.7 model!

<p align="center">
  <a href="https://www.atlascloud.ai/?utm_source=github&utm_medium=link&utm_campaign=next-ai-draw-io">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="./public/atlas-cloud-logo-white.svg">
      <img src="./public/atlas-cloud-logo.svg" alt="Atlas Cloud" width="200">
    </picture>
  </a>
</p>

> 🎁 Thanks to **[Atlas Cloud](https://www.atlascloud.ai/?utm_source=github&utm_medium=link&utm_campaign=next-ai-draw-io)** for sponsoring next-ai-draw-io. Its OpenAI-compatible API gives diagram workflows one provider connection for DeepSeek, Qwen, GLM, Kimi, MiniMax, and more. Budget-friendly access is available through the [Coding Plan](https://www.atlascloud.ai/console/coding-plan).


https://github.com/user-attachments/assets/9d60a3e8-4a1c-4b5e-acbb-26af2d3eabd1



## Table of Contents
- [Next AI Draw.io](#next-ai-drawio)
  - [Table of Contents](#table-of-contents)
  - [Examples](#examples)
  - [Features](#features)
  - [MCP Server](#mcp-server)
    - [Claude Code CLI](#claude-code-cli)
  - [Getting Started](#getting-started)
    - [Try it Online](#try-it-online)
    - [Desktop Application](#desktop-application)
    - [Run with Docker](#run-with-docker)
    - [Installation](#installation)
  - [Deployment](#deployment)
    - [Deploy to EdgeOne Pages](#deploy-to-edgeone-pages)
    - [Deploy on Vercel](#deploy-on-vercel)
    - [Deploy on Cloudflare Workers](#deploy-on-cloudflare-workers)
  - [Multi-Provider Support](#multi-provider-support)
    - [Server-Side Multi-Model Configuration](#server-side-multi-model-configuration)
    - [Admin Panel](#admin-panel)
  - [How It Works](#how-it-works)
  - [Support \& Contact](#support--contact)
  - [FAQ](#faq)
  - [Star History](#star-history)

## Examples

Here are some example prompts and their generated diagrams:

<div align="center">
<table width="100%">
  <tr>
    <td colspan="2" valign="top" align="center">
      <strong>Animated transformer connectors</strong><br />
      <p><strong>Prompt:</strong> Give me a **animated connector** diagram of transformer's architecture.</p>
      <img src="./public/animated_connectors.svg" alt="Transformer Architecture with Animated Connectors" width="480" />
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>RAG Technique Diagram</strong><br />
      <p><strong>Prompt:</strong> Generate a RAG architecture diagram for **chat application**. Use connected diagram for data ingestion</p>
      <img src="./public/rag_prod.svg" alt="RAG Architecture Diagram" width="480" />
    </td>
    <td width="50%" valign="top">
      <strong>Authentication using React and AWS</strong><br />
      <p><strong>Prompt:</strong> Generate authentication process using React with **AWS**. Use Serverless architecture.</p>
      <img src="./public/auth.svg" alt="Authentication Architecture Diagram" width="480" />
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>Open Innovation</strong><br />
      <p><strong>Prompt:</strong> Create visualization of Henry Chesbrough's Open Innovation model.</p>
      <img src="./public/inno.svg" alt="Open Innovation Diagram" width="480" />
    </td>
    <td width="50%" valign="top">
      <strong>Cat sketch</strong><br />
      <p><strong>Prompt:</strong> Draw a cute cat for me.</p>
      <img src="./public/cat_demo.svg" alt="Cat Drawing" width="240" />
    </td>
  </tr>
</table>
</div>

## Features

-   **LLM-Powered Diagram Creation**: Leverage Large Language Models to create and manipulate draw.io diagrams directly through natural language commands
-   **Image-Based Diagram Replication**: Upload existing diagrams or images and have the AI replicate and enhance them automatically
-   **PDF & Text File Upload**: Upload PDF documents and text files to extract content and generate diagrams from existing documents
-   **AI Reasoning Display**: View the AI's thinking process for supported models (OpenAI o1/o3, Gemini, Claude, etc.)
-   **Diagram History**: Comprehensive version control that tracks all changes, allowing you to view and restore previous versions of your diagrams before the AI editing.
-   **Interactive Chat Interface**: Communicate with AI to refine your diagrams in real-time
-   **Cloud Architecture Diagram Support**: Specialized support for generating cloud architecture diagrams (AWS, GCP, Azure)
-   **Animated Connectors**: Create dynamic and animated connectors between diagram elements for better visualization

## MCP Server

Use Next AI Draw.io with AI agents like Claude Desktop, Cursor, and VS Code via MCP (Model Context Protocol).

```json
{
  "mcpServers": {
    "drawio": {
      "command": "npx",
      "args": ["@next-ai-drawio/mcp-server@latest"]
    }
  }
}
```

### Claude Code CLI

```bash
claude mcp add drawio -- npx @next-ai-drawio/mcp-server@latest
```

Then ask Claude to create diagrams:
> "Create a flowchart showing user authentication with login, MFA, and session management"

The diagram appears in your browser in real-time!

See the [MCP Server README](./packages/mcp-server/README.md) for VS Code, Cursor, and other client configurations.

## Getting Started

### Try it Online

No installation needed! Try the app directly on our demo site:

[![Live Demo](./public/live-demo-button.svg)](https://next-ai-drawio.jiang.jp/)



> **Bring Your Own API Key**: You can use your own API key to bypass usage limits on the demo site. Click the Settings icon in the chat panel to configure your provider and API key. Your key is stored locally in your browser and is never stored on the server.

### Desktop Application

Download the native desktop app for your platform from the [Releases page](https://github.com/DayuanJiang/next-ai-draw-io/releases):

Supported platforms: Windows, macOS, Linux.

### Run with Docker

[Go to Docker Guide](./docs/en/docker.md)

### Installation

1. Clone the repository:

```bash
git clone https://github.com/DayuanJiang/next-ai-draw-io
cd next-ai-draw-io
npm install
cp env.example .env.local
```

See the [Provider Configuration Guide](./docs/en/ai-providers.md) for detailed setup instructions for each provider.

2. Run the development server:

```bash
npm run dev
```

3. Open [http://localhost:6002](http://localhost:6002) in your browser to see the application.

## Deployment

### Deploy to EdgeOne Pages

You can deploy with one click using [Tencent EdgeOne Pages](https://pages.edgeone.ai/).

Deploy by this button: 

[![Deploy to EdgeOne Pages](https://cdnstatic.tencentcs.com/edgeone/pages/deploy.svg)](https://edgeone.ai/pages/new?repository-url=https%3A%2F%2Fgithub.com%2FDayuanJiang%2Fnext-ai-draw-io)

Check out the [Tencent EdgeOne Pages documentation](https://pages.edgeone.ai/document/deployment-overview) for more details.

Additionally, deploying through Tencent EdgeOne Pages will also grant you a [daily free quota for DeepSeek models](https://pages.edgeone.ai/document/edge-ai).

### Deploy on Vercel 

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FDayuanJiang%2Fnext-ai-draw-io)

The easiest way to deploy is using [Vercel](https://vercel.com/new), the creators of Next.js. Be sure to **set the environment variables** in the Vercel dashboard as you did in your local `.env.local` file.

See the [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

### Deploy on Cloudflare Workers

[Go to Cloudflare Deploy Guide](./docs/en/cloudflare-deploy.md)



## Multi-Provider Support

-   [ByteDance Doubao](https://www.volcengine.com/activity/codingplan?ac=MMAP8JTTCAQ2&rc=Z9Z3LDTJ&utm_campaign=drawio&utm_content=drawio&utm_medium=devrel&utm_source=OWO&utm_term=drawio)
-   AWS Bedrock (default)
-   OpenAI
-   Anthropic
-   Google AI
-   Google Vertex AI
-   Azure OpenAI
-   Ollama
-   OpenRouter
-   AIHubMix
-   DeepSeek
-   SiliconFlow
-   ModelScope
-   SGLang
-   Vercel AI Gateway
-   [Atlas Cloud](https://www.atlascloud.ai/?utm_source=github&utm_medium=link&utm_campaign=next-ai-draw-io)


All providers except AWS Bedrock and OpenRouter support custom endpoints.

📖 **[Detailed Provider Configuration Guide](./docs/en/ai-providers.md)** - See setup instructions for each provider.

### Server-Side Multi-Model Configuration

Administrators can configure multiple server-side models that are available to all users without requiring personal API keys. Configure via `AI_MODELS_CONFIG` environment variable (JSON string) or `ai-models.json` file. For a single-provider quick setup, list comma-separated model IDs in `AI_MODEL`.

### Admin Panel

Set the `ADMIN_PASSWORD` environment variable and visit `/admin` to manage server settings (models, access codes, features, observability, quota) from a web panel instead of hand-editing `.env`.

📖 **[Admin Panel Guide](./docs/en/admin-panel.md)** — setup, precedence rules, and notes.

**Model Requirements**: This task requires strong model capabilities for generating long-form text with strict formatting constraints (draw.io XML). Recommended models include Claude Sonnet 4.5, GPT-5.1, Gemini 3 Pro, and DeepSeek V3.2/R1.

Note that the `claude` series has been trained on draw.io diagrams with cloud architecture logos like AWS, Azure, GCP. So if you want to create cloud architecture diagrams, this is the best choice.


## How It Works

The application uses the following technologies:

-   **Next.js**: For the frontend framework and routing
-   **Vercel AI SDK** (`ai` + `@ai-sdk/*`): For streaming AI responses and multi-provider support
-   **react-drawio**: For diagram representation and manipulation

Diagrams are represented as XML that can be rendered in draw.io. The AI processes your commands and generates or modifies this XML accordingly.


## Support & Contact

**Special thanks to [ByteDance Doubao](https://www.volcengine.com/activity/codingplan?ac=MMAP8JTTCAQ2&rc=Z9Z3LDTJ&utm_campaign=drawio&utm_content=drawio&utm_medium=devrel&utm_source=OWO&utm_term=drawio) for sponsoring the API token usage of the demo site!** Register on the ARK platform to get 500K free tokens for all models!

**Special thanks to [Atlas Cloud](https://www.atlascloud.ai/?utm_source=github&utm_medium=link&utm_campaign=next-ai-draw-io) for sponsoring next-ai-draw-io and supporting its multi-provider ecosystem!** Try its OpenAI-compatible LLM API through the [Atlas Cloud Coding Plan](https://www.atlascloud.ai/console/coding-plan).

If you find this project useful, please consider [sponsoring](https://github.com/sponsors/DayuanJiang) to help me host the live demo site!

For support or inquiries, please open an issue on the GitHub repository or contact the maintainer at:

-   Email: me[at]jiang.jp

## FAQ

See [FAQ](./docs/en/FAQ.md) for common issues and solutions.

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=DayuanJiang/next-ai-draw-io&type=date&legend=top-left)](https://www.star-history.com/#DayuanJiang/next-ai-draw-io&type=date&legend=top-left)

---

## Published Nimi dependency update — 2026-10-12

[0.4.20](https://github.com/nimiplatform/next-ai-draw-io/releases/tag/v0.4.20) is published through the managed immutable-release workflow and [admitted to the Registry](https://github.com/nimiplatform/nimi-app-registry/pull/66). The App consumes released SDK 0.21.0, Kit/native 0.19.0, App Tools 0.12.0 and Nimi Coding 0.6.5 through public npm locks, with no local Nimi dependency override.

Diagram generation, a focused edit and saved diagram/chat reload passed. These business checks used the actual Desktop-supervised development Host. Catalog AI acceptance remains NOT-VERIFIED; the user authorized publication and admission with that limitation recorded. Windows package production tests, build and provenance passed; Windows interactive use remains NOT-VERIFIED.
