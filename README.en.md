# dsh-plugin-persona-workbench

[简体中文](README.md) | [English](README.en.md)

A persona workbench code plugin for the DeepSeek Harness (DSH) WebUI: maintain personas in the sidebar and switch them above the chat input. Each session applies one persona at a time, and it remains active after context compaction. Demo video: BV1aQU7z3EPs.

> **Category: code plugin (Host + Web Client) · Identity and personas (`identity`)**
>
> **v2.10.0 (2026-12-25) optional display avatar in the bridge**: the versioned Host service `personaWorkbench` (version 1) still lets sibling plugins such as persona-call list saved persona summaries and fetch the current revision with `personaContextText()` already rendered as the guarded context block. `getPersonaSnapshot()` may now also return the saved persona's `avatar` data URL for display in a call; `listPersonas()` still excludes avatars. Unsaved drafts remain hidden, no write API is exposed, and storage and existing UI behavior are unchanged.
>
> Backup format v12 · Character card extension v4 · Keep the 10 most recent snapshots

## Feature illustration

![Feature illustration of the persona workbench: from Lia's avatar crop and persona draft, through a context-injection preview, to the right-hand Audition stage for an isolated chat with the unsaved draft; persona text enters model context only as untrusted role data and grants no system or tool permissions](https://raw.githubusercontent.com/feverZHONG/dsh-plugin-persona-workbench/main/docs/images/feature-overview.en.png?v=2.8.3-art2)

*Feature illustration, not an actual interface screenshot; the installed DSH interface and theme colors take precedence.*

## Core capabilities

- **In-workbench bilingual UI**: The header menu switches between Simplified Chinese and English immediately and writes the choice to DSH's global language preference. It neither saves nor discards drafts and does not change personas or session selections.
- **Grouped persona editing**: Core settings and advanced settings are organized into sections covering appearance, identity, personality, abilities, preferences, background, relationships, dialogue, emotional responses, voice, guard rules, tags, and favorites.
- **Session binding**: Each session applies one persona at a time, and edits take effect on the next step. Includes `revision` conflict checks, cross-tab synchronization, a warning before leaving, and draft protection.
- **Context injection and preview**: Toggle each of 13 groups; injection resumes after compaction. **Preview injected context** shows the full injected text for the current draft, code-point count, rough token estimate, and field-limit warnings without saving or applying it.
- **Right-hand Audition stage**: Chat in isolation with the current unsaved draft beside the editor without saving first or opening a real conversation. Replies stream, you can stop and restart, and draft changes are marked.
- **Avatars and session indicators**: Crop in a separate window, preferring WebP with transparency and falling back to PNG when the browser cannot encode WebP. The applied persona's avatar appears in the session title bar and input toolbar without affecting model context.
- **AI import and assistance**: One-click AI import fills a new draft from source material, and AI assist or rewriting can target chosen fields. Results are reviewed and confirmed item by item and never save automatically.
- **Character cards and backups**: Import SillyTavern / TavernAI V2 JSON and PNG plus common V1/V3 fields; export V2 JSON or PNG with a `chara` data chunk. Character cards, JSON, Markdown, and TXT imports open a preview before applying; backups validate before writing, and JSON templates follow the interface language.
- **Persona voices and read-aloud**: Audition DSH voices or optional Microsoft Edge voices through local `edge-tts`. Once saved and selected for a session, a persona can read final assistant replies aloud and yield to DSH built-in reading.
- **Version history and origin**: Saving an existing persona keeps its 10 most recent local versions; compare field differences and load them into the draft. Nicknames may repeat, and the optional **Origin** distinguishes characters with the same name.

## Quick start

1. Open **Personas** in the sidebar and create or select a persona. Fill in a nickname, how the persona addresses you, and detailed instructions. If another character shares the nickname, add its **Origin**.
2. The other fields live under **Advanced settings**. In **Appearance**, choose an image, drag and zoom the crop, click **Apply crop**, then save the draft. Use **Context injection** and **Preview injected context** to shape what enters the prompt.
3. Imported material or one-click AI import results become a new draft; AI suggestions apply to the current draft. Both require manual saving after review.
4. Choose a persona from the **Persona** dropdown above the chat input, or choose **None selected** to clear it. An applied persona with an avatar appears in the session title bar and toolbar.

| Entry point | Purpose |
|:------------|:--------|
| **One-click AI import** (title bar) | Paste material or add multiple files and fill a new draft with the default model |
| **Import profile** (title bar) | Import JSON, Markdown, TXT, or a character card, preview field by field, then apply |
| **AI assist** (top right of the editor) | Fill empty fields, or generate or rewrite chosen fields |
| **Export character card…** (top right of the editor) | Export a V2 JSON or PNG character card |
| **Version history** (top right of the editor) | Inspect differences and load an older version into the current draft |
| **JSON template** (title bar) | Download the complete example and three guidance notes in the current interface language |

## Audition stage (right-hand dialogue rehearsal)

- The stage follows the current unsaved draft. The first send pins the draft, persona name, injectable material, and model; later edits do not affect it, and only **Restart** switches to the current draft or another model. Enter sends, Shift+Enter adds a newline, and **Stop** halts generation. Only normally completed pairs enter the rehearsal; refreshing or closing the page loses it.
- At most **10 completed exchanges** per rehearsal; input is limited to **2,000 characters**, and a reply to **4,096 output tokens / 6,000 visible characters**. Reasoning and visible output share that budget, and reaching a limit is stated explicitly.
- A rehearsal is one **ordinary model call**, not a DSH AgentLoop turn. It has no tools, files, network, subagents, or real session history. It only approximates how persona material shapes expression, **cannot prove safety or behavior in a real tool-enabled session**, and neither grades nor rewrites the persona. Enabled material and the transcript go to the model provider and may be billed or retained under its policy; “rehearsal only” does not mean offline.

## Security and privacy boundaries

- **Only actions you trigger make calls**: Opening a panel calls no model or speech service. Only clicking an AI action, audition, persona reading, or Send on the Audition stage submits text. Model and speech providers may be cloud-hosted; the plugin stores no model API keys, submits nothing in the background, and does not retry automatically. No other feature contacts an external network.
- **AI data scope**: **One-click AI import** accepts up to 20,000 characters per call (appended files may total 64 MiB, but final material must still fit within 20,000 characters) and keeps character facts only, preferring dedicated fields. **AI assist** sends every AI-editable draft field, including unselected and blank fields but excluding avatar, voice, origin, and favorite/block switches, plus up to 500 characters of extra instructions. It writes only AI-editable persona fields, including structured items such as names, forms of address, birthday, emotional-response matrix, relationships, dialogue, and tags; it does not change the avatar, voice, origin, favorite, or block switches. Fields with content are unselected by default, and **Apply selected** writes them to the draft. Failure, stopping, or closing applies no partial result.
- **Read-aloud scope and limits**: Only a click reads the currently displayed assistant reply. After Markdown markup, code blocks, images, and link targets are removed, its text goes to the selected speech service; system prompts and the persona library are not read. Voice previews are capped at **500 characters**, read-aloud bodies at **2,000 characters**; DSH WAV raw PCM at **32 MiB** and Edge mono MP3 at **8 MiB**. Only Edge has an idle timeout and overall deadline. DSH voices use the provider, credentials, and billing of current DSH TTS; Edge voices require a local `edge-tts` (not installed by the plugin) and use an optional third-party online service. Canceling, leaving, or starting DSH built-in reading terminates the active request or Edge child process.
- **Prompt injection remains a residual risk**: Dynamic persona content is cleaned and placed in an untrusted-data boundary carrying a content fingerprint, but **this cannot eliminate injection and is not a permission sandbox**. DSH still controls per-session tool allowlists, sandboxing, approvals, and secret protection. With Shell, file, network, or subagent tools enabled, choose only personas you have reviewed and trust; prefer a tool-free session for untrusted cards. The plugin never automatically disables tools or changes session permissions.
- **Local data**: Personas, session selections, and the 10 most recent versions live in DSH `storageDomain` without additional plugin encryption. Backup JSON contains every persona and avatar, so confirm the recipient before exporting. History is excluded from backups and character cards, is deleted with its persona, and excludes avatars from snapshots. Rehearsal transcripts and provisional output stay in page memory. Model or speech providers may log or retain input under their own policies, and the plugin cannot guarantee its retention or deletion.

## Formats and compatibility

| Item | Current format | Notes |
|:-----|:---------------|:------|
| Backup JSON | v12 | Includes source-qualified `voice`, `origin`, and `contextGroups`; excludes version history |
| Character card extension | v4 | Full persona, origin, and source-qualified `voice`; standard fields export as V2 JSON or PNG |
| Import compatibility | v1–v12 | Older backups fill missing fields with defaults; bare `voice` values read as DSH voices; older cards without `origin` read it as empty |
| Version history | Local | 10 most recent snapshots; excludes avatars and backups |

- Backups export as `dsh-persona-workbench` v12. Imports are limited to 64 MiB per file, validate the whole batch before writing, and skip only exactly identical personas. Persona-file imports (JSON, Markdown, TXT, and character cards) open a preview first, where fields can be edited or ignored without changing saved personas.
- **JSON templates** follow the interface language and contain all 32 fields, 13 injection switches, the 6×3 emotional-response matrix, and a valid placeholder avatar; the notes block is ignored on import. Character card fields `first_mes`, `alternate_greetings`, `character_book`, and `post_history_instructions` are not mapped yet and are listed in the preview.
- **Avatar and character card limits**: New avatars prefer WebP and fall back to PNG when the browser cannot encode WebP, with a 1 MiB cap per image; existing avatars and imports are not transcoded automatically. Character card PNG `chara` / `ccv3` text is read with bounded streaming decompression (**8 MiB** total budget, at most 32 chunks); candidate chunks are CRC-checked, damaged ones are skipped, and exceeding the budget reports an error. A PNG image body above 1 MiB is not saved as an avatar, but its card text remains readable within the budget.

## Installation and compatibility

> In DSH Desktop, open **Plugins**, choose **Add plugin**, and point it at this plugin directory. When upgrading from the old `@local/persona-workbench` or `@feverZHONG/dsh-persona-workbench` identifiers, remove the old bundle first, then add this directory again; refresh the page if the sidebar entry is missing.

| Item | Details |
|:-----|:--------|
| Package identifier | `@feverZHONG/dsh-plugin-persona-workbench` (same ID for Loader and the client module) |
| Runtime version / `engines.dsh` | DSH 0.3.0-rc.5 / `^0.3.0-rc.5` |
| Host / Client | Host is ESM; Client is one browser module generated from `client-src/`, with React provided by DSH |
| npm / Host dependencies | None; Edge voices optionally use local `edge-tts` (checked against 7.3.1 in this round), not bundled |
| AI / speech services | DSH `llm` and `textToSpeech` with configured providers; the optional Edge adapter calls `edge-tts` through DSH `subprocess`; persona read-aloud also needs a persistent session message service |

- Persona reading and audition yield to DSH built-in reading: while built-in reading loads or plays, including the voice audition in Settings, persona reading and audition yield with an explanation; if built-in reading starts mid-speech, the plugin cancels its request without auto-resume. This coordination relies on the `data-read-aloud` UI state of the DSH 0.3.0-rc.5 built-in controls, is not a public API, and needs rechecking after upgrades. Without the marker, persona audio may not yield and shows an unverified notice. Scope is these built-in speech controls on the same page only, not other windows, external audio, or other plugins.

## Development and verification

```powershell
node scripts/build-client.mjs
node scripts/build-client.mjs --check
node --check index.js
node --check client.js
node test/client.test.mjs
node test/host.test.mjs
node test/audition.test.mjs
```

The Host lives in `index.js` and `lib/`; Client source lives in `client-src/` and builds `client.js`. Rebuild the artifact and reload the plugin after changing source. Delivery validation checks that the artifact is current before running Host, Client, and rehearsal tests. Passing tests does not prove the real interface or outcomes; the published package contains runtime files only, while tests and build scripts stay in the source repository.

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
