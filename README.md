## Local Web development

From this checkout, run `pnpm install --frozen-lockfile` and `pnpm exec nimi-app dev --platform web` with signed-in Nimi Home and Developer Mode enabled. Open the project URL printed by the CLI. The Next renderer uses the App Tools local coordination middleware and connects to Runtime through the browser’s WebRTC session. The checkout references the shared local candidate archives listed in `pnpm-workspace.yaml`.

For the static Hosted Web bundle use `pnpm run build:web:release`. The release uses its own production origin and same-origin cookie configuration. The English and Chinese storefront is declared in `nimi.app.yaml`.

## Upstream 0.5.1 sync, public Nimi 0.24 upgrade, and local PC / Web candidates — 2026-11-21

Candidate **0.4.24** merges upstream [DayuanJiang/next-ai-draw-io](https://github.com/DayuanJiang/next-ai-draw-io) `main` (`0.5.1`, commit `9534a668e3bd53f9c08aa5b8d2d77f409ccd09d4`, 219 commits since common ancestor `027cd88c9088ad5b2d6deff4641dc47ded06afd2`) into fork working baseline `48bb8b5d130a15b257555c2873247560d66fe4e5`, preserving upstream Git ancestry, existing local work, and Apache-2.0 attribution (`LICENSE` SHA-256 `edcc537d7b303d03624347d5047c36772bcc1828e1ae0208096cc94cc58de95e`).

All local `.tgz` overrides in `pnpm-workspace.yaml` are removed. The frozen `pnpm-lock.yaml` resolves published npm packages: `@nimiplatform/app-tools` **0.16.0-rc.12**, `@nimiplatform/sdk` **0.24.0-rc.10**, `@nimiplatform/kit` **0.24.0-rc.16** (with matching Windows/macOS protected-local native carriers), `@nimiplatform/sdk-adapter-vercel-ai` **0.6.2**, `@nimiplatform/nimi-coding` **0.7.0**, `electron` **45.4.1**, `ai` **7.0.178**, and `@ai-sdk/react` **4.0.182**, alongside upstream Next.js **16.4.6** and bundled `jgraph/drawio` **v32.0.2**. `pnpm exec nimi-app check --production` and all **763 unit tests across 72 files** pass.

### Bilingual Storefront & Clean-Checkout Native Candidate (`0.4.24`) — 2026-11-22

- **Storefront metadata & media**: `nimi.app.yaml → metadata.storefront` declares category `design-diagrams`, `default_locale: en` (using root `NIMI_APP.md`), localized `zh` (`NIMI_APP.zh.md`, display name, summary, 5 tags, 4 highlights), localized 16:9 cover (`1440×810` static WebP), and 5 localized gallery screenshots (`assets/storefront/*.webp`, captured from the live Desktop-supervised `0.4.24` UI). `.github/workflows/nimi-app-release.yml` is synced to `@nimiplatform/app-tools@0.16.0-rc.12` to upload `*-storefront-media.zip`, and `.gitattributes` pins managed and portable app-info files to canonical LF so Windows and macOS runners emit byte-identical shared fields.
- **Nimi Home Developer Mode preview**: Verified live in source Nimi Home (`Apps → Next AI Draw.io`, both `简体中文` and `English`) with `Refresh preview` — category (`设计与图表` / `Design & Diagrams`), summary, tags, 4 highlights, Markdown introductions, 5 gallery slides, captions, and all localized `nimi-shell-file:` images (`1440×810`, 0 broken images).
- **Clean-checkout Windows build, pack & aggregate** (isolated `git -c core.autocrlf=true clone` of commit `634d3e8`, Node `24.22.3`):
  - `pnpm install --frozen-lockfile`, `pnpm exec nimi-app sync` (clean working tree), `pnpm exec nimi-app check --production`, and `pnpm exec nimi-app test` (**72 files / 763 tests**) all passed.
  - `pnpm exec nimi-app build --target windows-x86_64 --production`, `pack --target windows-x86_64 --production`, and `pack --aggregate` produced:
    - `io.github.nimiplatform.next-ai-draw-io-0.4.24-windows-x86_64.nimiapp` (**807,058,736 B**, SHA-256 `eb35a73c3d44c816e966ea10555623e1074112897b294c2b6badd49580d8ba5d`, zero embedded screenshots, root whitelist `LICENSE`, `app-info.json`, `manifest.json`, `nimi.app.yaml`).
    - `io.github.nimiplatform.next-ai-draw-io-0.4.24-windows-x86_64.app-info.json` (**73,477 B**, SHA-256 `05926780bd9f9d0f3f080b52cf3cb937dfc70b3954a92f8fb4e40e01117e62a7`, byte-identical to embedded `app-info.json`, `LICENSE` SHA-256 `edcc537d7b303d03624347d5047c36772bcc1828e1ae0208096cc94cc58de95e`).
    - `io.github.nimiplatform.next-ai-draw-io-0.4.24-storefront-media.zip` (**403,782 B**, SHA-256 `8908acbb2f4d5c58d3b9b8b9913feaa337f3761e74864f6c60ddfacbc6ef0e0a`, **10** unique deduplicated static WebP images passing Registry `validateStorefrontMediaArchiveEntries` strict bijection) referenced by `io.github.nimiplatform.next-ai-draw-io-0.4.24.candidate.json`.
  - **NOT-VERIFIED locally**: `macos-aarch64` native build/pack and dual-target CI aggregation, pushing `nimi` / tag `v0.4.24`, immutable GitHub Release, Registry candidate PR / human admission, online edge storefront projection on `nimi.ai`, and hosted Web release (out of scope for this round).

### Hosted Web static candidate (`public_slug: next-ai-draw-io`)

`nimi.app.yaml` declares `public_slug: next-ai-draw-io`, `pnpm exec nimi-app sync` manages `.github/workflows/nimi-web-release.yml`, and `pnpm run build:web:release` builds `dist/nimi-web/nimi-web-0.4.24.zip` (`index.html`, `nimi-web-bundle.json` targeting `https://next-ai-draw-io.nimi.xyz` with callback `https://next-ai-draw-io.nimi.xyz/` and client `io.github.nimiplatform.next-ai-draw-io.web`, and all JS/CSS/draw.io assets under `/_releases/0.4.24/`). A plain static HTTP server without Next runtime or dev proxies served `/`, `/en/`, and `/_releases/0.4.24/drawio/index.html` in headless Chrome with HTTP 200 and zero failed asset requests.

Because Next AI Draw.io declares only `app_access: [runtime.consume]` (`text.generate`), **Web users do not need the Next AI Draw.io PC App installed** — only Nimi Home/Runtime on their primary PC supporting the `0.24` remote-app-session channel. Desktop App users upgrade from Catalog `0.4.23` to `0.4.24` once `0.4.24` is published and admitted.

### Actual Windows PC and Web acceptance — 2026-11-21

- **Windows PC (supervised Electron `http://127.0.0.1:6002/zh`, resumed registration)**:
  - Retained both existing 2026-11-13 sessions and active on-device model **Gemma 4 26B Q4 text-only v2**.
  - **Generate (`swimlane` layout)**: Called `get_diagram_guide(type="swimlane")` (`读取了画法说明`) and `display_diagram(type="swimlane")` in session `BNIIy1TArT2lCVPuF09x3`, producing `04-swimlane-v1.drawio` (**2,289 B**): 2 horizontal swimlanes (`申请人`, `审批员`), 5 vertices (`提交申请`, `初审通过`, `归档通知` + 2 lanes), and 2 directed edges.
  - **Edit (`edit_diagram`)**: Updated `初审通过` to `复核通过` (`05-swimlane-v2-edited.drawio`, **2,326 B**), keeping 5 vertices, 2 swimlanes, and 2 edges.
  - **Restore & Reconnect**: Restored `v1` via `恢复到 v1` (`06-swimlane-restored-v1.drawio`, **2,289 B**), then reloaded/reconnected to Nimi Runtime (`07-swimlane-reloaded.drawio`, **2,289 B**) with zero duplicate AI inference.
  - **Export & Re-open `.drawio` XML**: Re-opened `05-swimlane-v2-edited.drawio` via the `.drawio` file input (`08-swimlane-reopened.drawio`, **2,326 B**), confirming all swimlanes, nodes, and edges on the live `draw.io v32.0.2` canvas. Artifacts are preserved in `.nimi/local/ui-audit/2026-11-21-pc/`.
- **Web (`https://127.0.0.1:4479/en`, admitted local source `io.github.nimiplatform.next-ai-draw-io.web.dev`)**:
  - Completed local Nimi sign-in (`http://localhost:3000`, `Halliday · My PC`) and confirmed all 3 prior Web sessions (`DR-6154`, `分拣, 投递`, `Untitled diagram`) remained intact in the Web source's storage partition.
  - **Generate (`sequence` layout)**: Called `get_diagram_guide(type="sequence")` (`Read a drawing guide`) and `display_diagram(type="sequence")` in session `ayd5O8vv1VJ3eDMsnXyW3` (initial turn stopped after `get_diagram_guide`; clicking `Regenerate response` completed `v1`), producing 3 `umlLifeline` shapes (`Client`, `Gateway`, `Service`) and 2 message connectors (`1. Auth Request`, `2. Verify Token`).
  - **Edit (`edit_diagram`)**: Updated `2. Verify Token` to `2. Validate JWT` (`v2 · Changed 1 connector`), keeping all 3 lifelines and both connectors.
  - **Restore & Disconnect/Reconnect**: Clicked `Restore v1`, then `Disconnect` → `Connect my Runtime`; session `ayd5O8vv1VJ3eDMsnXyW3` and `v1` (`2. Verify Token`) restored automatically with zero duplicate AI inference.
  - **Export & Re-open `.drawio` XML**: Clicking `Export` (`.drawio`) initiated browser download (`Download started` toast; the automated agent browser sandbox blocks saving `application/xml` files to disk with `DOWNLOAD_BLOCKED`). Importing `sequence-import-test.drawio` into the Web workspace created session `sequence-import-test` and rendered all 3 `umlLifeline` vertices (`Client`, `Gateway`, `Service`) and 2 `edge="1"` connectors (`1. Auth Request`, `2. Verify Token`) verified directly from the live `draw.io` editor XML.
- **NOT-VERIFIED in this local delivery**: Pushing commits/tags (`v0.4.24`, `web-v0.4.24`) to `origin`, GitHub Release publication, Registry candidate PR / human admission, live production `https://next-ai-draw-io.nimi.xyz` login & deployment, installed Windows `.nimiapp` upgrade on this candidate, macOS arm64 execution on this Windows host, and rebuilding the local Android preview APK on `0.4.24`.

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

<div align="center">

# Next AI Draw.io

**Draw and edit draw.io diagrams by chatting with an AI.**

English | [中文](./docs/cn/README_CN.md) | [日本語](./docs/ja/README_JA.md)

[![TrendShift](https://trendshift.io/api/badge/repositories/15449)](https://next-ai-drawio.jiang.jp/)

[![License: Apache 2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)
[![Sponsor](https://img.shields.io/badge/Sponsor-❤-ea4aaa)](https://github.com/sponsors/DayuanJiang)

[**Live Demo**](https://next-ai-drawio.jiang.jp/) · [**Docs**](https://next-ai-drawio.jiang.jp/en/docs) · [**Gallery**](https://next-ai-drawio.jiang.jp/en/gallery) · [**Desktop App**](https://github.com/DayuanJiang/next-ai-draw-io/releases) · [**MCP Server**](https://next-ai-drawio.jiang.jp/en/mcp)

</div>

https://github.com/user-attachments/assets/66b9f12f-219f-4d62-acc0-0725e6850eec

## Nimi App adaptation

This fork adapts [DayuanJiang/next-ai-draw-io](https://github.com/DayuanJiang/next-ai-draw-io) (originally forked at commit `027cd88c9088ad5b2d6deff4641dc47ded06afd2`, version 0.4.16, and refreshed through upstream `v0.5.2` at commit `75f0df30663aa26d9c65c1b9563e2db1a597924f`) for the Nimi ecosystem. The upstream project, attribution, and [Apache-2.0 license](./LICENSE) are retained. Nimi integration changes are maintained by the Nimi adaptation contributors.

The adaptation preserves the Next.js application, draw.io editor, generation and editing tools, layout guides, document/image inputs, version history, templates, and exports. See [Nimi setup and acceptance](./docs/nimi-adaptation.md) for pinned dependencies, architecture, development instructions, and the verified status. The upstream deployment/provider instructions below describe the original application; they do not establish Nimi App access or acceptance.

Describe a diagram in a sentence and the AI draws it on a real draw.io canvas. Edit it by hand like any draw.io file, or select a few shapes and tell the AI what to change. Every AI change is a version you can compare, restore or undo, and the result exports as `.drawio`, `.png` or `.svg`.

Available as a web app, a desktop app for Windows, macOS and Linux, and an MCP server for AI agents such as Claude Code, Cursor and VS Code.

## Highlights

**Draw**

-   Architecture diagrams, flowcharts, sequence diagrams and more from one sentence, with built-in AWS, Azure, GCP and Kubernetes icon libraries
-   Connectors can carry a flowing animation
-   Upload a screenshot or a sketch and the AI redraws it; upload PDF, Markdown, code and other text files and get a diagram of their content

**Edit**

-   Edit by chat: changes stream onto the canvas and the shapes the AI just changed are highlighted
-   Ask about a selection: select shapes on the canvas and the AI changes only those
-   Versions and undo: every AI change is a version card with a thumbnail; compare it with the canvas, restore it or undo it, and Ctrl+Z on the canvas also takes back an AI change in one step
-   It is a normal draw.io diagram: double-click to rename, drag, restyle, use several pages, and export as `.drawio`, `.png`, `.svg` or `.drawio.svg` at any time

**Use**

-   25 model providers, including an OpenAI-compatible preset for any other URL; enter your own API key in the browser and it stays on your machine
-   Models that reason show their thinking
-   Dark mode; the interface is available in English, Simplified Chinese, Traditional Chinese and Japanese

## Examples

<div align="center">
<table width="100%">
  <tr>
    <td width="50%" valign="top">
      <strong>Highly available web app on AWS</strong><br />
      <p><strong>Prompt:</strong> Draw an AWS architecture for a highly available web app across two Availability Zones with AWS icons: Route 53, CloudFront with AWS WAF, an Application Load Balancer, ECS Fargate services in private subnets, Aurora PostgreSQL with a writer and a reader, ElastiCache for Redis, S3 for static assets, NAT gateways, and CloudWatch for monitoring.</p>
      <p><strong>Model:</strong> Claude Opus 5.5, in Claude Code with the MCP server</p>
      <img src="./public/gallery/aws-ha.svg" alt="Highly available web app on AWS" width="400" />
    </td>
    <td width="50%" valign="top">
      <strong>Kubernetes deployment for a web shop</strong><br />
      <p><strong>Prompt:</strong> Draw a Kubernetes deployment for a web shop: an ingress, web and API deployments with their services and pods, a Redis StatefulSet with a persistent volume, a ConfigMap, a Secret, and an autoscaler on the API.</p>
      <p><strong>Model:</strong> Claude Opus 5.5, in Claude Code with the MCP server</p>
      <img src="./public/gallery/kubernetes.svg" alt="Kubernetes deployment for a web shop" width="400" />
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>ER diagram of an online shop</strong><br />
      <p><strong>Prompt:</strong> Draw an ER diagram for an online shop: customers, addresses, orders, order items, products, categories and payments, with primary and foreign keys and the cardinality of each relationship.</p>
      <p><strong>Model:</strong> Claude Opus 5.5, in Claude Code with the MCP server</p>
      <img src="./public/gallery/er-shop.svg" alt="ER diagram of an online shop" width="400" />
    </td>
    <td width="50%" valign="top">
      <strong>BPMN expense claim process</strong><br />
      <p><strong>Prompt:</strong> Draw a BPMN process for an expense claim: an employee submits it, the manager approves or rejects it, finance checks the receipts and pays, and the claim goes back to the employee when receipts are missing.</p>
      <p><strong>Model:</strong> Claude Opus 5.5, in Claude Code with the MCP server</p>
      <img src="./public/gallery/bpmn-expense.svg" alt="BPMN expense claim process" width="400" />
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>Transformer architecture with animated connectors</strong><br />
      <p><strong>Prompt:</strong> Give me an animated connector diagram of transformer's architecture.</p>
      <p><strong>Model:</strong> Claude Opus 5.5, in Claude Code with the MCP server</p>
      <img src="./public/gallery/transformer.svg" alt="Transformer architecture with animated connectors" width="400" />
    </td>
    <td width="50%" valign="top">
      <strong>Customer journey map of a banking app</strong><br />
      <p><strong>Prompt:</strong> Draw a customer journey map for a mobile banking app across five stages (discover, sign up, first payment, everyday use, get help), with the customer's actions, touchpoints, feelings and pain points in each stage, and an opportunity for each pain point.</p>
      <p><strong>Model:</strong> Claude Opus 5.5, in Claude Code with the MCP server</p>
      <img src="./public/gallery/journey-map.svg" alt="Customer journey map of a banking app" width="400" />
    </td>
  </tr>
</table>
</div>

More examples, each with its prompt and model, are in the **[gallery](https://next-ai-drawio.jiang.jp/en/gallery)**.

## Use it

### Online demo

Open [next-ai-drawio.jiang.jp](https://next-ai-drawio.jiang.jp/), nothing to install. The demo has a usage limit; click the settings icon in the chat panel and enter your own provider and API key to lift it. The key stays in your browser and is never sent to the server for storage.

### Desktop app

Download the Windows, macOS or Linux installer from the [Releases page](https://github.com/DayuanJiang/next-ai-draw-io/releases).

### In your AI agent (MCP)

https://github.com/user-attachments/assets/6f53a67b-ab21-4113-9fee-7fb32f9de678

Through MCP (Model Context Protocol, the protocol AI agents use to call outside tools), Claude Desktop, Cursor, VS Code and others can draw draw.io diagrams directly. Add this to your client's MCP configuration:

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

In VS Code or Cursor, one click adds it: [![Install in VS Code](https://img.shields.io/badge/VS_Code-Install_Server-0098FF?style=flat-square)](https://insiders.vscode.dev/redirect?url=vscode%3Amcp%2Finstall%3F%257B%2522name%2522%253A%2522drawio%2522%252C%2522command%2522%253A%2522npx%2522%252C%2522args%2522%253A%255B%2522%2540next-ai-drawio%252Fmcp-server%2540latest%2522%255D%257D) [![Add to Cursor](https://img.shields.io/badge/Cursor-Add_Server-000000?style=flat-square)](https://cursor.com/en/install-mcp?name=drawio&config=eyJjb21tYW5kIjoibnB4IiwiYXJncyI6WyJAbmV4dC1haS1kcmF3aW8vbWNwLXNlcnZlckBsYXRlc3QiXX0%3D)

For Claude Code, one command does it (`--scope user` makes it available in every project):

```bash
claude mcp add --scope user drawio -- npx @next-ai-drawio/mcp-server@latest
```

It is also a plugin in the Claude Code community marketplace (Claude Code 2.1.275 or later):

```text
/plugin install next-ai-drawio --marketplace anthropics/claude-plugins-community
```

Then ask the AI for "a flowchart of user authentication with login, MFA and session management" and the diagram appears in your browser as it is drawn. The MCP server has most of the web app's drawing features:

-   The same drawing rules, icon libraries (AWS, Azure, GCP, Kubernetes and more) and canvas as the web app: the AI's changes are outlined, one Ctrl+Z takes them back, and the AI reads the shapes you select
-   A screenshot tool, so the AI looks at the rendered diagram and fixes it
-   Version history, several pages, export as `.drawio`, `.png`, `.svg` or `.drawio.svg`, and auto-save to `~/.next-ai-drawio/`; the draw.io editor ships inside the package, so the preview works offline

The [MCP server page](https://next-ai-drawio.jiang.jp/en/mcp) has the setup for Codex, VS Code, Cursor and other clients, every tool, and how it compares with other draw.io MCP servers.

### Why Next AI Draw.io is better than draw.io's official MCP server

If you keep changing a diagram after the AI has drawn it, use Next AI Draw.io. You and the AI share one canvas, so the AI sees what you select and what you change.

| What you do | draw.io's official MCP server and plugin | Next AI Draw.io |
|---|---|---|
| Select two shapes and say "make these two red" | The AI does not know which two | **The AI changes those two** |
| Change the diagram by hand | The AI sees it only after you save it to a file | **The AI reads the canvas before it edits** |
| Want to know what the AI changed | Nothing on the diagram shows it | **The change is outlined** |
| Want to take the AI's change back | Ask the AI to change it again | **Press Ctrl+Z** |
| Want to watch the AI draw | It opens when it is done | **You watch it being drawn** |

### Compared with draw.io's built-in AI

draw.io has its own Generate tool (Arrange > Insert > Generate). It runs inside draw.io on a free hosted model or your own API key, and it can change a diagram, page or selection that you attach to its chat. Next AI Draw.io sends the current canvas, including your hand edits, with every message, turns every AI change into a version you can compare or restore, and works with 25 providers, including local models through Ollama, on the demo site, in the desktop app or on your own server.

## Self-host

### Run locally

```bash
git clone https://github.com/DayuanJiang/next-ai-draw-io
cd next-ai-draw-io
npm install
cp env.example .env.local   # add your provider and API key, see "Models and providers" below
npm run dev
```

Open [http://localhost:6002](http://localhost:6002).

### One-click deploy

| Platform | How |
| --- | --- |
| Tencent EdgeOne Pages | [![Deploy to EdgeOne Pages](https://cdnstatic.tencentcs.com/edgeone/pages/deploy.svg)](https://edgeone.ai/pages/new?repository-url=https%3A%2F%2Fgithub.com%2FDayuanJiang%2Fnext-ai-draw-io) Deploying there also gives you a [daily free quota for DeepSeek models](https://pages.edgeone.ai/document/edge-ai) |
| Vercel | [![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FDayuanJiang%2Fnext-ai-draw-io) Set the same environment variables in the Vercel dashboard as in your `.env.local` |
| Cloudflare Workers | [Cloudflare deploy guide](./docs/en/cloudflare-deploy.md) |
| Docker | [Docker guide](./docs/en/docker.md) |
| Offline or intranet | [Offline deployment](./docs/en/offline-deployment.md) |

### Models and providers

25 providers are supported: AWS Bedrock (default), OpenAI, Anthropic, Google AI, Google Vertex AI, Azure OpenAI, Ollama, OpenRouter, AIHubMix, DeepSeek, SiliconFlow, SGLang, Vercel AI Gateway, Tencent EdgeOne, ByteDance Doubao, ModelScope, Zhipu GLM, Qwen, Qiniu, Kimi, MiniMax, Novita, Xiaomi MiMo, Atlas Cloud, and an OpenAI-compatible preset for any other URL (vLLM, LM Studio, a gateway). The environment variables and notes for each are in the [provider configuration guide](./docs/en/ai-providers.md).

**Which model**: the task is to produce long text in a strict format (draw.io XML), so pick a capable model; small models tend to produce broken diagrams.

**Several models and the admin panel**: list several model IDs in `AI_MODEL` separated by commas, or configure models from several providers with the `AI_MODELS_CONFIG` environment variable or an `ai-models.json` file, and every user can use them without a key of their own. Set `ADMIN_PASSWORD` and open `/admin` to manage models, access codes, feature switches, observability and quotas from a web page; see the [admin panel guide](./docs/en/admin-panel.md).

## Support

-   Questions and ideas: open a [GitHub issue](https://github.com/DayuanJiang/next-ai-draw-io/issues) or email me[at]jiang.jp
-   Common problems: [FAQ](./docs/en/FAQ.md)
-   If the project is useful to you, consider [sponsoring](https://github.com/sponsors/DayuanJiang) to help keep the demo site running

<div align="center">

[![Star History Chart](https://api.star-history.com/svg?repos=DayuanJiang/next-ai-draw-io&type=date&legend=top-left)](https://www.star-history.com/#DayuanJiang/next-ai-draw-io&type=date&legend=top-left)

</div>

---

## Published Nimi dependency update — 2026-10-12

[0.4.20](https://github.com/nimiplatform/next-ai-draw-io/releases/tag/v0.4.20) is published through the managed immutable-release workflow and [admitted to the Registry](https://github.com/nimiplatform/nimi-app-registry/pull/66). The App consumes released SDK 0.21.0, Kit/native 0.19.0, App Tools 0.12.0 and Nimi Coding 0.6.5 through public npm locks, with no local Nimi dependency override.

Diagram generation, a focused edit and saved diagram/chat reload passed. These business checks used the actual Desktop-supervised development Host. Catalog AI acceptance remains NOT-VERIFIED; the user authorized publication and admission with that limitation recorded. Windows package production tests, build and provenance passed; Windows interactive use remains NOT-VERIFIED.
