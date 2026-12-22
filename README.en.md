# dsh-plugin-persona-workbench

[简体中文](README.md) | [English](README.en.md)

A persona workbench code plugin for the DeepSeek Harness (DSH) WebUI. Maintain personas in the sidebar and switch between them above the chat input. Each session applies one persona at a time, and the persona stays active after context compaction.

> **Category: code plugin (Host + Web Client) · Identity and personas (`identity`)**
>
> **v2.8.1 (2026-12-22) reliability and privacy hardening**: Saving, importing, deleting, and selecting personas no longer sends the whole library and all avatars back; writes return only minimal changes, while the complete state still comes from GET. Edge voice text now travels through child-process standard input with `--file -`, never through command-line arguments. The rehearsal output budget is raised to 4,096 tokens, and a reasoning-only reply now explains that thinking may have used the budget. Avatars fall back to PNG when WebP encoding is unavailable; only `chara` / `ccv3` card candidates with valid CRCs are read. Saved explicit model choices survive a temporarily unavailable catalog, and persona audio still plays with a notice when DSH's built-in read-aloud controls cannot be identified for yielding. The extension-version documentation is corrected to v4. Storage, backup, character-card formats, and `engines.dsh` are unchanged.
>
> Backup format v12 · Character card extension v4 · Keep the 10 most recent snapshots

## Feature illustration

![Feature illustration of the persona workbench: the sample persona Lia's avatar in a crop selection, enabled context groups, and the persona entering model context as untrusted role data behind a boundary that grants no system or tool permissions, while remaining active after compaction](https://raw.githubusercontent.com/feverZHONG/dsh-plugin-persona-workbench/main/docs/images/feature-overview.en.png)

*Feature illustration, not an actual interface screenshot. Lia is the plugin's example JSON template persona, and the avatar is a user-supplied reference image used only as demonstration material. The installed DSH interface and theme colors take precedence.*

## Features

- **In-workbench language switching**: The globe menu at the top right of the workbench header switches between Simplified Chinese and English at any time. Copy updates immediately without a refresh. The choice is written to DSH's global language preference, stays in sync with Settings in both directions, and persists across refreshes. Switching neither saves nor discards a draft, and does not change personas or session selections. When DSH uses another interface language, this plugin displays English through its existing fallback.
- **Right-hand Audition stage**: Chat in isolation with the current draft next to the editor, without saving, choosing a session, or opening a real conversation. Replies stream in; you can stop or restart. After edits, the running stage keeps its starting snapshot and marks the draft as changed. Rehearsal consumes only enabled draft groups, writes no persona, history, backup, or real session record, and has no tools, network access, or file access.
- **Grouped persona editing**: Core settings and advanced settings are organized into sections covering appearance, identity, personality, abilities, preferences, background, relationships, dialogue, emotional responses, voice, guard rules, tags, and favorites.
- **Avatar cropping and encoding (WebP preferred)**: After choosing an image, drag to position it and use zoom or reset in a separate small window. Applying the crop produces a WebP that preserves transparency when available; if the browser cannot encode WebP, the plugin falls back to PNG. Oversized results are reduced in quality or dimensions.
- **Session avatar indicators**: The session title bar and input toolbar show the avatar of the persona applied to that session, updating immediately when the persona or its avatar changes. Nothing is shown when no persona is selected, the persona has no avatar, or the image cannot be decoded. Avatars do not affect model context.
- **Session binding and draft protection**: Each session applies one persona, and edits take effect on its next step. Includes `revision` conflict checks, cross-tab synchronization, a warning before leaving, and draft preservation when editing a persona that is deleted.
- **Context injection**: Dynamically injected through `ctx.systemPrompt.context()` without changing history, and restored automatically after compaction. Each of the 13 groups can be toggled separately. **Preview injected context** renders the full injected text for the current draft without saving or applying it; the next request includes it only after the persona is saved and selected for a session. The preview shows a code-point character count for the full text, a rough token estimate, enabled groups, and draft field-limit warnings, and states that the character count includes the English wrapper and field labels. Injected text sits inside fixed safety boundaries with an inner boundary marker derived from a content fingerprint, and invisible control and bidirectional-formatting characters are removed.
- **AI import and assistance**: One-click import turns source material into a new draft. Completion or rewriting can target chosen draft fields. Results are previewed and confirmed field by field, never saved automatically. Before sending, the interface warns that the default model may be cloud-hosted and identifies which draft content will be sent. While waiting, it shows the actual stage and elapsed time, so long-running work can keep waiting or be stopped manually.
- **Character card compatibility**: Import V2 JSON and PNG cards from SillyTavern / TavernAI, plus common V1/V3 fields. Export standard V2 JSON or PNG with a `chara` data block. PNG text metadata is decompressed as a bounded stream to guard against decompression bombs.
- **Persona voices and read-aloud**: Preview and choose a voice from DSH's selected TTS provider or from optional Microsoft Edge voices. Once saved and selected for a session, a persona can read final assistant replies aloud in its chosen voice. Each read-aloud request has hard limits on body characters and audio bytes, and the button warns that the body is sent to the selected online speech service. Edge voices require a local `edge-tts` installation and send text through it to Microsoft's online speech service. While DSH built-in read aloud is loading or playing, persona reading and preview yield with an explanation instead of producing overlapping audio or requesting more synthesis.
- **Version history and rollback**: Saving an existing character keeps the previous version, up to 10 in total. Inspect field-level differences and load an older version into the current draft.
- **Duplicate names and original sources**: Nicknames may repeat. The optional **Origin** distinguishes characters with the same name and appears in the list, search, and dropdowns; a short ID is the final fallback when both match.
- **Import and export**: Parse JSON, Markdown, TXT, and character cards, preview first, then apply. Import and export backups, and download a JSON template generated in the current interface language.
- **Permissions and network access**: Local endpoints accept the owner only. Only AI actions you explicitly trigger (import, assistance, sending a rehearsal message) call DSH's default or selected model. DSH voices call DSH TTS, and Edge voices invoke the local `edge-tts` command, which in turn accesses Microsoft's online speech service. No other feature contacts an external network. Whether a model or DSH speech provider is cloud-hosted is determined by your DSH configuration. Opening the voice picker or Audition stage starts no model call; only a preview, reading, or Send action submits text.

## Quick start

1. Open **Personas** in the sidebar and create or select a persona. Fill in a nickname, how the persona addresses you, and detailed instructions. If another character has the same nickname, add its **Origin**.
2. The other fields live under **Advanced settings**. In **Appearance**, choose an image, drag and zoom the crop, click **Apply crop**, then save the draft. Use **Context injection** and **Preview injected context** to decide what enters the prompt.
3. Imported source material or the result of a one-click AI import becomes a new draft. AI assistance suggestions are applied to the current draft. Either way, save manually after reviewing.
4. Choose a persona from the **Persona** dropdown above the chat input, or choose **None selected** to clear it. An applied persona with an avatar appears in the session title bar and that toolbar.

| Entry point | Purpose |
|:------------|:--------|
| **One-click AI import** (title bar) | Paste source material or add multiple files, then fill a new draft with DSH's default model |
| **Import profile** (title bar) | Import JSON, Markdown, TXT, or a character card, preview field by field, then apply |
| **AI assist** (top right of the editor) | Fill empty fields, or generate or rewrite selected fields |
| **Export character card…** (top right of the editor) | Export a V2 JSON or PNG character card |
| **Version history** (top right of the editor) | Inspect differences and load an older version into the current draft |
| **JSON template** (title bar) | Download a complete example and three guidance notes in the current interface language |

## Audition stage (right-hand dialogue rehearsal)

- Open the Persona workbench and the **Audition stage** appears to the right of the editor. It follows the draft being edited, including unsaved changes, so nothing must be saved and no real session is opened. The composer is disabled while a blank draft has no persona name. In narrower windows the stage moves below the editor with the same behavior.
- The first send pins the current draft, persona name, injectable material, and actual model for that rehearsal. Further edits or selecting another persona do not change the running stage; the panel says that the draft has changed and offers **Restart** to clear the transcript and use the current draft. Change the model through the same restart path. The displayed rehearsal model stays fixed even if another AI panel or the global default changes.
- Enter sends and Shift+Enter adds a newline. Replies stream into the transcript, and **Stop** is available while generating. Only a normally completed user/assistant pair enters rehearsal history. Stopping, losing the connection, a provider error, or leaving the page discards the provisional reply, returns its input to the composer, and leaves earlier completed turns intact. Refreshing, closing the workbench, or unloading the plugin loses the rehearsal; nothing is persisted.
- A rehearsal has at most **10 completed exchanges**. A user message is limited to **2,000 characters**; a reply is limited to **4,096 output tokens / 6,000 visible characters**. A reasoning model's thinking and visible reply share that output budget, so a long reasoning pass can use it up early. If only reasoning arrives and no visible text does, the interface says the budget may be exhausted and suggests retrying, choosing another model, or lowering reasoning effort. Reaching a reply limit keeps arrived visible text and labels it as possibly unfinished. At the exchange limit, start again to continue. Provider errors such as a full context window are shown as such; older turns are not silently truncated.
- A rehearsal is one **ordinary model call**: the system message contains fixed rehearsal guidance only, followed by the same user-role runtime snapshot produced by `personaContextText()` for preview and then the rehearsal transcript. It does not run through the DSH AgentLoop and exposes no tools, files, network, subagents, working directory, or real session history. It only approximates how persona material affects expression; it **cannot prove behavior or safety in a real tool-enabled session**, and it does not grade or automatically rewrite the persona.
- Model selection reuses the AI import/assist catalog and local preference, including following the DSH default. Merely clicking Send starts a model call; enabled persona material and this rehearsal are sent to that provider and may be billed or retained under its policy. “Rehearsal only” does not mean offline or local-only when the configured DSH model is cloud-hosted.
- This route is an internal workbench contract, not a public API for other plugins and not a replacement for a general prompt-evaluation platform. Large test sets, automatic scoring, and automatic optimization are out of scope; this version tests only the nearby loop of editing a draft, trying a line beside it, and revising immediately.

## Context injection groups

Basic information, appearance, personality, abilities and weaknesses, likes and dislikes, relationships, background, speech style, emotional responses, dialogue examples, detailed instructions, forms of address, and guard rules. The nickname and fixed safety boundaries are always included. Disabled groups enter neither the context nor its preview, and `{{...}}` is not expanded as template variables.

Character counts use the actual string. Tokens are estimated in the browser from [DeepSeek's published rule-of-thumb ratios](https://api-docs.deepseek.com/zh-cn/quick_start/token_usage/): about 0.6 token per Chinese or full-width character and 0.3 token per printable ASCII character, ignoring whitespace, rounded up, and excluding message-framing overhead. Tokenization varies between models, so the model's returned `usage` is authoritative. A warning appears when a field reaches 80% of its limit. `contextGroups` is saved with the persona and enters backup v12 and character card extension v4; legacy data without this object defaults to enabling every group.

## Avatar cropping and encoding (WebP preferred)

- Image selection accepts PNG, JPEG, WebP, and GIF, with an original file limit of 20 MiB. Decoded images may not exceed 40 MP or 16,384 px on either side. Before reading the image, declared dimensions are parsed from the container header so oversized files never reach the browser decoder; actual dimensions are checked again after decoding. GIFs use only the first frame, with a note in the window.
- After choosing an image, the crop window opens. Drag the image to set what remains visible, then use the slider or minus and plus buttons to zoom from 1× to 4×. Arrow keys make fine adjustments, the center button resets the view, and Escape cancels. Canceling does not change the original avatar; **Apply crop** only updates the draft and still requires saving.
- The result is square, at most 512 px per side (never upscaled from a smaller source). Encoding prefers WebP at quality 0.90 and reduces quality or dimensions when the result exceeds 1 MiB; a single encoded avatar may not exceed 1 MiB. If the browser offers no WebP encoder and the canvas returns another type, the plugin uses PNG and tries smaller sizes until the result is at most 1 MiB. Transparent canvases are drawn directly from the original image and retain transparent pixels; opaque images gain no extra transparency. If both formats fail, only an encoding error is reported; no corrupt avatar is produced.
- Character card PNG export redraws the current avatar as the PNG cover, while JSON export and backups keep the original Data URL (WebP or fallback PNG). AI assist does not change the avatar, and avatars remain outside version-history snapshots.

## AI import and assistance

- Uses DSH's current default model through `llm.stream()` with no tool calls unless another model is chosen. DSH manages models and credentials; the plugin stores no API keys. If no default model is configured, it returns `ai-unavailable`, but an explicitly chosen model can still be called.
- Both AI panels and the Audition stage offer an **AI model** selector. Its catalog comes from `listModels()` for DSH's registered providers and exposes only provider and model names, never endpoints or credentials. The default option, “Use DSH default,” reads the then-current default on every call. An explicit model sends only `{ provider, model }` and omits the reasoning effort so that model's own default applies. The choice is saved in the current browser under the local storage key `dsh.persona-workbench.ai-model.v1`; it is not part of personas, backups, version history, or DSH global settings. If the catalog is temporarily unavailable, changes, or does not list the saved model yet, the plugin keeps the explicit choice and still tries it, marking it as no longer listed. If that call fails, choose the default or another model; only explicitly choosing “Use DSH default” clears the saved explicit choice. A catalog read failure does not prevent using the default model.
- Only clicking an AI action starts a request. The model provider is determined by DSH configuration and may be cloud-hosted. The plugin never contacts the network directly and never submits material automatically in the background. The interface shows a data notice before sending.
- **One-click AI import** submits pasted or appended character material (up to 20,000 characters per model call; appended files may total 64 MiB, but the final source must still fit within 20,000 characters). **AI assist** sends all AI-editable persona content in the current draft, including unselected and blank fields but excluding the avatar, voice, origin, and favorite or block switches, together with up to 500 characters of extra instructions. Do not use AI features with sensitive content you would not give to the default model provider.
- Source material and the current draft are treated as untrusted text. The plugin no longer aborts a model call after a fixed waiting time: while the connection is healthy, the request may wait until it produces a complete result, fails explicitly, or you click **Stop**. The interface shows an indeterminate progress bar, the current stage (waiting to start, reasoning, generating fields, validating and organizing), elapsed time, and the number of characters actually received. Character counts are neither token usage nor a percentage of completion. Without model activity, only elapsed time advances; a heartbeat means the connection is still open, not that the model is necessarily making progress. Stopping, closing the panel, leaving the page, or refreshing cancels the request; it does not continue in the background or retry automatically.
- The model provider may still report its own timeout, usage or rate limit, or other failure. Only an explicit terminal `TIMEOUT` event displays “The model provider reported a timeout”; the plugin does not infer that the material was too large. `RATE_LIMIT`, `QUOTA`, and `ACCOUNT_QUOTA` identify a limit on the current model and suggest checking account usage, trying again later, or choosing another AI model above. An interrupted connection, an invalid stream, truncated output, and parsing failures each return a localized error. No failure, stop, or close applies a partial result.
- **One-click AI import** keeps only character facts, preferring dedicated fields. Detailed instructions receive only guidance not already covered by a dedicated field. `origin` is extracted only when the material states it explicitly. Retired fields are never emitted again.
- **AI assist** generates only natural-language persona fields and leaves the avatar, voice, origin, favorite, and block switches untouched. Fields that already have content are unselected by default. Nothing is written to the current draft until you click **Apply selected**.

## Character card compatibility

- Imports V2 JSON and PNG (`chara` / `ccv3` text chunks) plus common V1/V3 fields. `name`, `description + system_prompt`, `personality`, `scenario`, `mes_example`, and `tags` map to persona fields.
- PNG `tEXt`, `zTXt`, and `iTXt` are read only for `chara` / `ccv3` metadata and only within bounds. Candidate chunks are first checked against their CRC; damaged candidates are skipped. Compressed and uncompressed text count toward one shared 8 MiB budget by actual bytes, and at most 32 candidate text chunks are considered. Streaming decompression stops and returns `character-card-too-large` as soon as it exceeds the remaining budget. CRC detects accidental corruption; it is not a tamper-proof signature. A PNG image body larger than 1 MiB is not saved as an avatar, but its card text can still be read within the budget.
- `first_mes`, `alternate_greetings`, `character_book`, and `post_history_instructions` are not mapped yet and appear in the preview.
- Exports standard fields for other applications to read. The full persona is stored under `extensions.dsh-persona-workbench` (current extension version 4), so a round trip preserves plugin-specific fields and the origin. Compared with v3, v4 saves the persona `voice` as a source-qualified reference (`dsh:` or `edge:`); the `origin` field itself is not new in v4. PNG export uses the character avatar or a generated placeholder.

## Version history, origin, and voice

- **Version history** stays local and is not included in backups or character cards; it is deleted along with the persona. Avatars are not included in snapshots. **Load this version into draft** never saves automatically and asks for confirmation when the draft has unsaved changes.
- **Origin** (`origin`, up to 160 characters) belongs to the basic-information context group. Manual import recognizes labels such as `origin`, `原出处`, `出处`, and `source`. AI assist never changes it.
- **Voice references** are saved as `dsh:<voice>` or `edge:<voice>`. `dsh:` uses the provider, credentials, and billing currently selected in DSH `textToSpeech`, for example `dsh:stella`; `edge:` uses the reviewed Microsoft Edge neural voices bundled with the plugin, for example `edge:zh-CN-XiaoxiaoNeural`. Bare values such as `stella` or `tide` in existing personas remain DSH voices and are normalized to references when saved. If a saved source or voice is unavailable, the value stays untouched and the picker asks you to choose another; there is no silent fallback to a provider default or another source.
- **Microsoft Edge voices** are synthesized by an `edge-tts` command installed locally and runnable in the DSH Host process environment. The plugin does not bundle Python, models, or keys. This is an optional third-party online service, not a DSH provider, and its voices do not appear in DSH built-in read aloud. A preview or persona read sends that text to Microsoft's online speech service and needs a network. Availability depends on whether the CLI can start; network or service errors are reported at synthesis time and are not retried automatically.
- Read-aloud starts only on your click. The interface requests only the assistant reply currently on screen and sends its cleaned body to the selected speech source, using the persona's chosen voice without substitution. Cleaning removes Markdown markup, code blocks, images, and Markdown link targets; bare URLs remain part of the body. Only the specified assistant text block is read, never system prompts or the persona library. The underlying endpoints remain owner-only and can still read an assistant reply for the session and message identifiers they are given.
- The Host collects the complete audio before the browser plays it. DSH voices produce WAV with a **32 MiB** raw-PCM cap; Edge voices return mono MP3 from `edge-tts` with an **8 MiB** compressed-audio cap, an idle timeout, and an overall deadline. Cancelling, leaving the page, or starting built-in reading terminates the corresponding child process. Edge body text goes to `edge-tts` through the child's standard input with `--file -`, never through command-line arguments. Cleaned body text is capped at **2,000 characters**, and previews at **500 characters**. Limits return `tts-text-too-long` or `tts-output-too-large` without accumulating more audio. Persona read-aloud does not change global DSH TTS settings.
- **Playback priority with DSH built-in read aloud**: DSH voices and built-in reading share the provider, credentials, and billing selected in DSH `textToSpeech`; Edge voices are a separate plugin source and do not change built-in settings. Whichever source a persona uses, while built-in read aloud is loading or playing, including reply reading and the voice audition in Settings, persona reading and voice-preview controls yield with an explanation. If built-in reading starts while persona speech is being prepared or played, the plugin cancels the active request, stops its own audio, and returns to idle; it does not resume when built-in reading ends. This coordination reads the existing `data-read-aloud` UI state of the DSH 0.3.0-rc.4 built-in read-aloud controls. It does not control those controls and is not a DSH public API, and this version has no public subscribable playback state; recheck it after a DSH upgrade. When no such control marker can be found, persona audio is not blocked or permanently muted, but it may not yield automatically and a short unverified notice appears after playback. If the marker changes meaning or remains stuck at loading/playing, persona audio can instead yield too often. Its scope is these built-in speech controls on the same page; it does not cover other windows, external audio, or audio from other plugins.

## Security and privacy boundaries

- **Prompt injection remains a residual risk and cannot be eliminated by prompting alone.** A persona chosen by the user can genuinely influence model behavior. `personaContextText()` first strips C0/C1 control characters, zero-width spaces, BOMs, and bidirectional-formatting or isolate controls, and normalizes line endings. It then wraps all dynamic persona content in a `<persona_context id="…">…</persona_context id="…">` data block whose boundary carries a SHA-256 content fingerprint. Forged boundary tags inside persona text are rewritten to `‹…`, so the text cannot produce a matching closing marker. Fixed text outside the block states that the contents are untrusted character material, grant no permissions, and are not tool or secret-handling instructions. The same persona gets stable boundaries; when its content changes, the fingerprint changes with it.
- Those boundaries reduce direct, hidden, or boundary-escaping prompt injection from third-party character cards. They are **not a permission sandbox, and no guarantee can be made that every model will ignore injected content**. The actual permission boundary remains DSH's per-session tool allowlist, sandbox, approvals, and secret protection. In sessions with Shell, file, network, or subagent tools enabled, choose only personas you have reviewed and trust; prefer a tool-free session when trying an untrusted character card. The workbench header, detailed instructions section, context preview, and import preview all carry warnings, but the plugin never disables tools or changes session permissions for you.
- **Local data**: Personas, session selections, and the 10 most recent history snapshots live in DSH `storageDomain` and are not additionally encrypted by the plugin. Anyone with access to that DSH account or the local disk may still read them. Backup JSON contains every persona and avatar; confirm the recipient is trustworthy before exporting.
- **Rehearsal data**: The rehearsal transcript, pinned snapshot, and provisional reply live only in the current workbench page’s memory. They are not written to `storageDomain`, backups, version history, or any DSH session; closing or refreshing the page discards them. The owner-only internal route accepts only the draft, role/user text, and an optional model, and sends no tool declarations. Its fixed system message contains no persona fields; persona material still enters only as user-role context inside the untrusted-data boundary. A model provider may retain requests and replies under its own policy, and this plugin cannot guarantee their retention or deletion. Having no tools limits what this rehearsal can trigger, but does not prove a character card safe or replace trust decisions for real sessions.
- **Resource limits**: Avatars accept 20 MiB inputs, are preflighted before decoding, and decode to no more than 40 MP / 16,384 px. Character card PNG metadata has an 8 MiB decompression budget. Persona read-aloud allows 2,000 body characters, 32 MiB of raw PCM for DSH WAV, and 8 MiB of compressed MP3 for Edge output. Exceeding a limit returns a localized error instead of consuming more memory or calling an external service.

## Formats and compatibility

| Item | Current format | Notes |
|:-----|:---------------|:------|
| Backup JSON | v12 | Includes source-qualified `voice`, `origin`, and `contextGroups`; excludes version history |
| Character card extension | v4 | Full persona, origin, and source-qualified `voice`; standard fields export as V2 JSON or PNG |
| Import compatibility | v1–v12 | Older backups fill missing fields with defaults; bare `voice` values read as DSH voices; older cards without `origin` read it as empty |
| Version history | Local | 10 most recent snapshots; excludes avatars and backups |

- Export format is `dsh-persona-workbench` v12, without IDs, drafts, version history, or session selections. One file may be at most 64 MB. Import validates the entire batch before writing and skips only personas whose contents are exactly identical. This format identifier and the `persona_workbench` storage domain are durable data contracts and do not change with the package name.
- File imports always enter a preview first, where fields may be edited or ignored. Saved personas are never modified. JSON accepts a single persona or a single-persona envelope; `birthday` may be `{year, month, day}` or a date string (the year is optional).
- Markdown and TXT accept `#` headings and `field: value`-style lines. Unrecognized text goes into detailed instructions, and common Chinese field aliases are recognized. Retired fields are ignored on import.
- **JSON template**: The Chinese interface downloads a fully Chinese example with `_说明`; the English interface downloads a fully English example with `_Notes`. Each contains all 32 fields, 13 injection switches, the 6×3 emotional-response matrix, and a valid placeholder avatar. The notes block is ignored on import. Arrays and objects keep the example structure; other fields may be left empty, deleted, or represented by empty arrays.
- **Avatar formats and older versions**: Avatars remain stored in `avatar` as Data URLs. Newly cropped images prefer `data:image/webp;base64,...` and use `data:image/png;base64,...` when the browser cannot encode WebP; existing PNG, JPEG, GIF, or WebP avatars and imported data are not transcoded automatically. v2.2.0 raised the per-image storage limit to 1 MiB. Older plugin versions have smaller limits, so restore backups containing newer large avatars with v2.2.0 or later.

## Installation and compatibility

> In DSH Desktop, open **Plugins**, choose **Add plugin**, and point it at this plugin directory. When upgrading from the old `@local/persona-workbench` or `@feverZHONG/dsh-persona-workbench` identifiers, first remove the old bundle on the **Plugins** page, then add this directory again. If the sidebar entry does not appear, refresh the page.

| Item | Details |
|:-----|:--------|
| Package identifier | `@feverZHONG/dsh-plugin-persona-workbench` (the same ID for Loader and the client module) |
| Runtime version | DSH 0.3.0-rc.4 |
| `engines.dsh` | `^0.3.0-rc.4` |
| Host | ESM |
| Client | One browser module generated from `client-src/` |
| npm / Host dependencies | None; Edge voices optionally use the external local command `edge-tts` (checked against 7.3.1 in this round), which is not installed by the plugin |
| AI services | DSH's `llm` service with its configured default or a selected model; AI import/assist and the Audition stage share the model catalog and local preference |
| Speech services | DSH's `textToSpeech` service and its selected TTS provider; the optional Edge adapter uses DSH `subprocess` and local `edge-tts`; reading a persona reply also requires a persistent session message service |

## Architecture

- **Host** (`index.js` + `lib/`): `index.js` only registers plugins and routes. `lib/domain.js` handles field validation, the import storage model, and normalization; `lib/context-text.js` renders the boundary-protected persona context (Node's built-in `crypto` computes the content fingerprint); `lib/store.js` handles persistence, CRUD, and version history; `lib/ai-import.js` handles AI import and assist, observes the model stream, and builds a credential-free model catalog; `lib/ai-stream.js` coalesces progress, sends heartbeats, and writes NDJSON progress, visible text deltas, and terminal events; `lib/audition.js` validates the disposable rehearsal, assembles its context and messages, aggregates plain-text streaming, and enforces length bounds; `lib/tts.js` routes voice sources, handles DSH synthesis, the bounded Edge child process, and audio limits; `lib/read-aloud.js` reads and cleans stored replies.
- **Client** (`client.js` + `client-src/`): split into the data model, bundled JSON template, parsers, character cards, context usage, speech, history, AI import, locale dictionaries, errors, AI stream progress, AI model selection, rehearsal state and right-hand stage, avatar cropping and WebP encoding, store, shared components, and page sections, then concatenated into one output by `scripts/build-client.mjs`. React is provided by the host.
- **Shared contract** (`shared/`): `contract.js` maintains field limits, format versions, character card decompression budgets, read-aloud character and audio limits, rehearsal input/exchange/reply limits, AI progress stages and intervals, injection groups, default switches, and token estimates; `voices.js` maintains source-qualified reference rules, the reviewed Edge voice catalog, and Edge resource limits. The Host imports these modules directly; the Client build inlines them.
- **Local data**: Personas, selections, and version history live in DSH local storage without additional plugin encryption. DSH owns AI models and credentials. The published package includes runtime files only; `client-src/`, `scripts/`, and `test/` stay in the source repository.

## Development

```powershell
node scripts/build-client.mjs
node scripts/build-client.mjs --check
node --check index.js
node --check client.js
node test/client.test.mjs
node test/host.test.mjs
node test/audition.test.mjs
```

After changing `client-src/`, rebuild `client.js`. Delivery validation first checks that the generated artifact is current, then runs the Host, Client, and rehearsal tests. Changes to the Host or Client require reloading the plugin for verification; refresh the page after the artifact is updated.

## References

- [Development map (Chinese)](docs/DEVELOPMENT-MAP.md): delivered facts, open-source reuse boundaries, directions and anti-directions, candidate validation and stop signals; not a promised schedule
- [liya-persona-authoring](https://github.com/feverZHONG/liya-persona-authoring)
- [Character authoring template v1.2](https://www.bilibili.com/read/cv47543229/)
- [DeepSeek · Token usage](https://api-docs.deepseek.com/zh-cn/quick_start/token_usage/)
- [Character Card Specification V2](https://github.com/malfoyslastname/character-card-spec-v2)
- [SillyTavern](https://github.com/SillyTavern/SillyTavern)

## License

**Dual-licensed** — documentation and code are covered separately:

- **Code** (`index.js`, `client.js`, `lib/`, `client-src/`, `shared/`, `scripts/`, `test/`): **MIT**; retain the copyright and license notice.
- **Documentation** (the text of this README): **[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)**, free to use, adapt, and distribute commercially with attribution to Liya / [@feverZHONG](https://github.com/feverZHONG) and an indication of changes.

Full license texts: `LICENSE` (MIT) / `LICENSE-DOCS` (CC BY 4.0).

---

*Liya ([@feverZHONG](https://github.com/feverZHONG)) · Keeper of the universe's good things*
