# dsh-plugin-persona-workbench

[简体中文](README.md) | [English](README.en.md)

A persona workbench code plugin for the DeepSeek Harness (DSH) WebUI: maintain personas in the sidebar and switch between them above the chat input. Each session applies one persona at a time, and it stays active after context compaction. Demo video: BV1aQU7z3EPs.

> **Category: code plugin (Host + Web Client) · Identity and personas (`identity`)**
>
> **v2.8.3 (2026-12-24) description update**: Added the Bilibili demo video ID `BV1aQU7z3EPs` to the DSH plugin description, package description, GitHub About, and README. This release changes no runtime code, configuration, storage, or UI behavior.
>
> Backup format v12 · Character card extension v4 · Keep the 10 most recent snapshots

## Feature illustration

![Feature illustration of the persona workbench: a crop of the sample persona Lia's avatar, enabled context groups, and the persona entering model context through a safety boundary and remaining active after compaction](https://raw.githubusercontent.com/feverZHONG/dsh-plugin-persona-workbench/main/docs/images/feature-overview.en.png)

*Feature illustration, not an actual interface screenshot; Lia comes from the example JSON template, and the avatar is demonstration material. The installed DSH interface and theme colors take precedence.*

## Features

- **In-workbench language switching**: The header menu switches between Simplified Chinese and English immediately and writes the choice to DSH's global language preference, without changing drafts or session selections.
- **Right-hand Audition stage**: Chat in isolation with the current unsaved draft beside the editor, with streaming replies, stop, and restart. It writes no persona, history, backup, or real session record and exposes no tools, network, or file access.
- **Persona editing and binding**: Core and advanced settings are organized into sections. Each session applies one persona, with edits taking effect on the next step, `revision` conflict checks, cross-tab synchronization, and draft protection.
- **Avatar and session indicators**: Crop in a separate window, preferring WebP and falling back to PNG. The applied persona's avatar appears in the session title bar and input toolbar and does not affect model context.
- **Context injection**: Toggle each of 13 groups. Preview the injected text, character count, rough token estimate, and limit warnings for the current draft; injection resumes after compaction.
- **AI import and assistance**: Fill a new draft from source material, or complete or rewrite chosen fields. Confirm results item by item; nothing saves automatically, and a notice shows what draft content may leave the device.
- **Character cards**: Import SillyTavern / TavernAI V2 JSON and PNG plus common V1/V3 fields; export V2 JSON or PNG with a `chara` data chunk.
- **Persona voices**: Audition DSH voices or Microsoft Edge voices through local `edge-tts`, and read final assistant replies in the persona's voice. Read-aloud yields to DSH built-in reading.
- **History and migration**: Keep the 10 most recent local versions when saving and load them back into drafts. Preview-import JSON, Markdown, TXT, and character cards; export backups, character cards (V2 JSON / PNG), and a language-matched JSON template.
- **Permissions and network access**: Local endpoints accept the owner only. Only AI, audition, or reading actions you trigger send their text to a model or speech service. DSH manages models and credentials; the plugin stores no API keys.

## Quick start

1. Open **Personas** in the sidebar and create or select a persona. Fill in a nickname, how the persona addresses you, and detailed instructions. If another character shares the nickname, add its **Origin**.
2. The other fields live under **Advanced settings**. In **Appearance**, choose an image, drag and zoom the crop, click **Apply crop**, then save the draft. Use **Context injection** and **Preview injected context** to shape what enters the prompt.
3. Imported material or one-click AI import results become a new draft; AI suggestions apply to the current draft. Both require manual saving after review.
4. Choose a persona from the **Persona** dropdown above the chat input, or choose **None selected** to clear it. An applied persona with an avatar appears in the session title bar and toolbar.

| Entry point | Purpose |
|:------------|:--------|
| **One-click AI import** (title bar) | Paste material or add multiple files and fill a new draft with DSH's default model |
| **Import profile** (title bar) | Import JSON, Markdown, TXT, or a character card, preview field by field, then apply |
| **AI assist** (top right of the editor) | Fill empty fields, or generate or rewrite chosen fields |
| **Export character card…** (top right of the editor) | Export a V2 JSON or PNG character card |
| **Version history** (top right of the editor) | Inspect differences and load an older version into the current draft |
| **JSON template** (title bar) | Download the complete example and three guidance notes in the current interface language |

## Audition stage (right-hand dialogue rehearsal)

- Open the workbench and the **Audition stage** sits to the right of the editor, moving below it in narrow windows. It follows the current unsaved draft; the composer is disabled while a blank draft has no persona name.
- The first send pins the draft, persona name, injectable material, and model for that rehearsal. Later edits do not change it; **Restart** clears the transcript and uses the current draft or another model. Enter sends, Shift+Enter adds a newline, and replies stream with **Stop** available. Only normally completed pairs enter rehearsal history; stopping, losing the connection, a provider error, or leaving discards unfinished replies. Refreshing or closing the page loses the rehearsal.
- At most **10 completed exchanges** per rehearsal; input is limited to **2,000 characters**, and a reply to **4,096 output tokens / 6,000 visible characters**. A reasoning model's thinking and visible reply share that budget; reaching a reply or exchange limit is stated explicitly and already shown content is kept.
- A rehearsal is one **ordinary model call**, not a DSH AgentLoop turn. It has no tools, files, network, subagents, working directory, or real session history. It only approximates how persona material shapes expression, **cannot prove behavior or safety in a real tool-enabled session**, and neither grades nor rewrites the persona. Enabled material and this transcript go to the current model provider and may be billed or retained under its policy; “rehearsal only” does not mean offline.

## Context injection groups

The 13 groups are basic information, appearance, personality, abilities and weaknesses, likes and dislikes, relationships, background, speech style, emotional responses, dialogue examples, detailed instructions, forms of address, and guard rules. Nicknames and the fixed safety boundary are always retained; disabled groups enter neither the context nor its preview, and `{{...}}` is not expanded as template variables.

Character counts use the actual string. Tokens are estimated client-side from [DeepSeek's published rule-of-thumb ratios](https://api-docs.deepseek.com/zh-cn/quick_start/token_usage/): about 0.6 token per Chinese/full-width character and 0.3 per printable ASCII character, ignoring whitespace, rounded up, and excluding message-framing overhead. Actual usage comes from the model's returned `usage`, since tokenization varies. A warning appears at 80% of a field limit. `contextGroups` is saved with the persona and included in backup v12 and character card extension v4; legacy data enables all groups by default.

## Avatar cropping and encoding (WebP preferred)

- Supports PNG, JPEG, WebP, and GIF up to 20 MiB; decoded images may not exceed 40 MP or 16,384 px per side. Files whose declared dimensions exceed the limits are rejected before decoding; actual dimensions are checked again after decoding. GIFs use the first frame only.
- Drag to position, zoom from 1× to 4× with the slider or minus/plus buttons, fine-tune with arrow keys, center to reset, or press Escape to cancel. Canceling leaves the avatar unchanged; **Apply crop** updates only the draft and still requires saving.
- Output is 1:1 with sides up to 512 px (no upscaling), preferring WebP at quality 0.90 and reducing quality or dimensions when needed, with PNG fallback when the browser cannot encode WebP. One avatar is capped at 1 MiB and keeps transparency. If both formats fail, only an encoding error is reported; no damaged avatar is produced.
- Character card PNG export redraws the avatar; JSON export and backups keep the original Data URL. Avatars are excluded from version history and unchanged by AI assist.

## AI import and assistance

- By default, uses DSH's current default model through `llm.stream()` with no tool calls, unless another model is chosen; DSH manages models and credentials, and the plugin stores no API keys. Without a configured default it returns `ai-unavailable`, but an explicitly selected model can still be called. AI panels and the Audition stage share the **AI model** catalog from DSH's registered providers, showing only provider and model names. The choice lives in the current browser, not in personas, backups, history, or DSH global settings. If the catalog is unavailable or does not yet list the choice, the plugin keeps it and still tries it; only a manual change replaces it.
- **One-click AI import** submits pasted or appended material (up to 20,000 characters per model call; appended files may total 64 MiB, but final material must still fit within 20,000 characters). It keeps character facts only and prefers dedicated fields. **AI assist** sends all AI-editable draft fields, including unselected and blank ones but excluding avatar, voice, origin, and favorite/block switches, plus up to 500 characters of extra instructions. It writes natural-language fields only; fields with existing content are unselected by default, and nothing enters the draft until **Apply selected** is clicked.
- Only clicking an AI action starts a call, and the provider may be cloud-hosted. The plugin does not contact the network directly, submit in the background, or retry automatically. Before sending, it shows what data will be sent; while waiting, it shows the stage, elapsed time, and characters actually received (not token usage or completion percentage), with no fixed timeout and a **Stop** button. Stopping, closing, refreshing, failure, an invalid stream, or truncated output applies no partial result. Provider timeouts, rate limits, or quota errors are reported for retry or model switching. Do not use sensitive content you would not give the model provider.

## Character card compatibility

- Imports V2 JSON / PNG (`chara` / `ccv3` text chunks) and common V1/V3 fields; maps `name`, `description + system_prompt`, `personality`, `scenario`, `mes_example`, and `tags` to persona fields. `first_mes`, `alternate_greetings`, `character_book`, and `post_history_instructions` are not mapped yet and are listed in the preview.
- PNG text metadata is read only for `chara` / `ccv3`, with candidate chunks CRC-checked and damaged ones skipped. Compressed and uncompressed text share one **8 MiB** streaming decompression budget of up to 32 chunks; exceeding it returns `character-card-too-large`. CRC detects accidental corruption, not tampering. A PNG image body above 1 MiB is not saved as an avatar, but its card text remains readable within the budget.
- Exports standard fields; the full persona goes under `extensions.dsh-persona-workbench` (current extension v4), preserving plugin-specific fields and origin on round trip. v4 stores `voice` as a source-qualified `dsh:` / `edge:` reference; `origin` is not new in v4. PNG export uses the persona avatar or a generated placeholder.

## Version history, origin, and voice

- **Version history** stays local and outside backups and character cards, is deleted with the persona, and excludes avatars from snapshots. Saving an existing persona keeps its previous version, up to 10. Inspect field differences and load a version into the draft; **Load this version into draft** never saves automatically and asks first when there are unsaved edits.
- **Origin** (`origin`, up to 160 characters) belongs to the basic-information context group. Nicknames may repeat; the list, search, and dropdowns display Origin, with a short ID as the final fallback. Manual import recognizes common aliases; AI assist never changes it.
- **Voice references** are saved as `dsh:<voice>` or `edge:<voice>`; legacy bare `voice` values read as DSH voices and are normalized when saved. `dsh:` uses the provider, credentials, and billing currently selected in DSH `textToSpeech`. `edge:` requires a local `edge-tts` installed and runnable in the DSH Host process environment; the plugin bundles no Python, model, or key and never changes global DSH TTS settings. Edge is an optional third-party online service, not a DSH built-in provider; an unavailable choice is kept and the picker asks you to choose again instead of falling back silently.
- **Read-aloud scope**: Only a click triggers reading, and only the assistant reply currently displayed is taken. After Markdown markup, code blocks, images, and link targets are removed (bare URLs remain), the text goes to the selected service in the persona's voice without substitution; system prompts and the persona library are not read. Voice previews are capped at **500 characters**, read-aloud bodies at **2,000 characters**. DSH WAV raw PCM is capped at **32 MiB**, and Edge mono MP3 at **8 MiB**; only Edge has an idle timeout and an overall deadline. Canceling, leaving, or starting built-in reading terminates the request or Edge child process. Edge text uses standard input with `--file -`, never command-line arguments.
- **Coexistence with DSH built-in read aloud**: While built-in reading loads or plays (including the voice audition in Settings), persona reading and audition yield. If built-in reading starts during persona speech, the plugin cancels its request and stops its audio without auto-resume. This coordination relies on the `data-read-aloud` UI state of the DSH 0.3.0-rc.5 controls, does not control them, is not a public API, and needs rechecking after upgrades. Without the marker, persona audio is not blocked or permanently muted, but may not yield automatically and shows an unverified notice; an abnormal marker may also cause excessive yielding. Scope is same-page built-in speech controls only, not other windows, external audio, or other plugins.

## Security and privacy boundaries

- **Prompt injection remains a residual risk.** A persona can genuinely influence the model. `personaContextText()` strips C0/C1 control characters, zero-width spaces, BOMs, and bidirectional-formatting or isolate controls and normalizes line endings before wrapping dynamic content in a `<persona_context id="…">…</persona_context id="…">` block carrying a SHA-256 content fingerprint. Forged boundaries are rewritten, and fixed outer text declares the content untrusted character material that grants no permissions and is not a tool or secret-handling instruction. This reduces direct, hidden, or boundary-escaping injection risks from third-party cards, **but cannot eliminate them, is not a permission sandbox, and cannot guarantee any model ignores injected content**.
- **DSH still controls actual permissions**: per-session tool allowlists, sandboxing, approvals, and secret protection are unchanged. With Shell, file, network, or subagent tools enabled, choose only personas you have reviewed and trust; prefer a tool-free session for untrusted cards. The plugin warns in the header, detailed instructions, preview, and import preview, but never automatically disables tools or changes session permissions.
- **Data boundaries**: Personas, session selections, and the 10 most recent history snapshots live in DSH `storageDomain` without additional plugin encryption; backup JSON contains every persona and avatar, so confirm the recipient first. Rehearsal transcripts, pinned snapshots, and provisional output live only in page memory and are not written to storage, backups, history, or real sessions; the owner-only route accepts only the draft, role/user text, and an optional model, with no tool declarations. Model providers may log requests and replies, and this plugin cannot guarantee their retention or deletion.

## Formats and compatibility

| Item | Current format | Notes |
|:-----|:---------------|:------|
| Backup JSON | v12 | Includes source-qualified `voice`, `origin`, and `contextGroups`; excludes version history |
| Character card extension | v4 | Full persona, origin, and source-qualified `voice`; standard fields export as V2 JSON or PNG |
| Import compatibility | v1–v12 | Older backups fill missing fields with defaults; bare `voice` values read as DSH voices; older cards without `origin` read it as empty |
| Version history | Local | 10 most recent snapshots; excludes avatars and backups |

- Export format is `dsh-persona-workbench` v12, without IDs, drafts, version history, or session selections; one file may be at most 64 MB. Import validates the whole batch before writing and skips only exactly identical personas. The format identifier and `persona_workbench` storage domain are durable data contracts independent of the package name.
- Imports open a preview first, where fields can be edited or ignored without touching saved personas. JSON accepts one persona or a single-persona envelope; `birthday` may be `{year, month, day}` or a date string (the year is optional). Markdown/TXT accept `#` headings and `field: value` lines, placing unrecognized text in detailed instructions and recognizing common Chinese aliases; retired fields are ignored.
- **JSON template**: Generated in the current interface language, with a fully Chinese example using `_说明` or a fully English example using `_Notes`. It includes all 32 fields, 13 injection switches, the 6×3 emotional-response matrix, and a valid placeholder avatar. Notes are ignored on import; arrays and objects keep the example structure, while other fields may be blank, deleted, or empty arrays.
- **Avatar formats and older versions**: Avatars stay as Data URLs in `avatar`. New crops prefer `data:image/webp;base64,...` and use `data:image/png;base64,...` when WebP encoding is unavailable; existing avatars and imports are not automatically transcoded. v2.2.0 raised the per-image storage limit to 1 MiB, so restore backups with newer large avatars using v2.2.0 or later.

## Installation and compatibility

> In DSH Desktop, open **Plugins**, choose **Add plugin**, and point it at this plugin directory. When upgrading from the old `@local/persona-workbench` or `@feverZHONG/dsh-persona-workbench` identifiers, remove the old bundle first, then add this directory again; refresh the page if the sidebar entry is missing.

| Item | Details |
|:-----|:--------|
| Package identifier | `@feverZHONG/dsh-plugin-persona-workbench` (same ID for Loader and the client module) |
| Runtime version / `engines.dsh` | DSH 0.3.0-rc.5 / `^0.3.0-rc.5` |
| Host / Client | Host is ESM; Client is one browser module generated from `client-src/` |
| npm / Host dependencies | None; Edge voices optionally use local `edge-tts` (checked against 7.3.1 in this round), not bundled |
| AI / speech services | DSH `llm` and `textToSpeech` with configured providers; the optional Edge adapter calls `edge-tts` through DSH `subprocess`; persona read-aloud also needs a persistent session message service |

## Architecture

- **Host** (`index.js` + `lib/`): the entry point only registers plugins and routes; `lib/` is split into domain validation, context rendering, storage and version history, AI import and streaming, audition, speech, and reply cleanup. See the [Host entry point](index.js) and `lib/` for details.
- **Client** (`client.js` + `client-src/`): split into data model, templates, parsers, character cards, context usage, speech, history, AI, locale dictionaries, audition, avatars, store, and components, then concatenated by `scripts/build-client.mjs` into one artifact; React is provided by the host.
- **Shared contract** (`shared/`): `contract.js` maintains field limits, format versions, resource limits, injection groups, and token estimates; `voices.js` maintains source-qualified voice references, the Edge catalog, and resource limits. The Host imports these directly; the Client build inlines them.
- **Data and packaging**: Personas, selections, and history live in DSH local storage without additional plugin encryption; DSH owns AI models and credentials. The package ships runtime files only, while `client-src/`, `scripts/`, and `test/` stay in the source repository.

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

After changing `client-src/`, rebuild `client.js`. Delivery validation first checks that the artifact is current, then runs Host, Client, and rehearsal tests. Host or Client changes require reloading the plugin; refresh the page after updating the artifact.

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
