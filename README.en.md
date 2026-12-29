# dsh-plugin-persona-workbench

[简体中文](README.md) | [English](README.en.md)

A persona workbench for the DeepSeek Harness (DSH) WebUI: maintain personas in the sidebar and switch them above the chat input. Each session applies one persona at a time, after compaction too. Demo video: BV1aQU7z3EPs.

> **Category: code plugin (Host + Web Client) · Identity and personas (`identity`)**
>
> **v2.15.2 (2026-12-30) DSH 0.4.0-rc.2 compatibility maintenance**: the supported baseline and English/Chinese compatibility notes now target DSH 0.4.0-rc.2; functionality, data, storage and the interface are unchanged, and all three switchable components remain.
>
> Backup format v13 · Character card extension v4 · Keep the 10 most recent snapshots

## Feature illustration

![Feature illustration: Lia's avatar crop and draft, a context-injection preview, and the right-hand Audition stage for an isolated rehearsal with the unsaved draft; persona text is untrusted role data, not permissions](https://raw.githubusercontent.com/feverZHONG/dsh-plugin-persona-workbench/main/docs/images/feature-overview.en.png?v=2.8.3-art2)

*Feature illustration, not an actual interface screenshot; the installed DSH interface and theme colors take precedence.*

## Core capabilities

- **Bilingual workbench**: Switch between Simplified Chinese and English; the choice is saved to DSH's global language preference without dropping drafts or changing selections.
- **Grouped editing**: Core and advanced sections cover appearance, identity, personality, abilities, preferences, background, relationships, dialogue, emotion, voice, guard rules, tags, and favorites.
- **Session binding**: Each session applies one persona at a time, and edits take effect on the next step. Includes `revision` conflict checks, cross-tab sync, and draft protection.
- **Context preview**: Toggle 13 groups; injection resumes after compaction. Preview injected content, character count, and token estimates for the current draft without saving or applying.
- **Right-hand Audition stage**: Rehearse an unsaved draft in isolation without saving or opening a chat. Supports streaming Markdown, collapsed reasoning, stop/restart, and **Compare drafts**.
- **Avatars, voices, and read-aloud**: Crop an avatar and show it in sessions; read final assistant replies with a DSH voice or optional `edge-tts`.
- **AI import and assist**: Draft from source material or rewrite chosen fields, with reasoning (collapsed by default) and the raw model output shown during generation and on the result page; review results item by item, with no automatic save.
- **Cards, backups, history**: Import, export, and back up V2 JSON/PNG cards and older data; compare 10 local versions. Optional **Origin** separates duplicate names.
- **Kept-as-is originals (never executed)**: Unmapped card fields and third-party extensions stay with the persona and are written back on export; they never enter context, rehearsal, AI calls, or read-aloud.
- **Read-only persona bridge**: The version 1 `personaWorkbench` Host service gives sibling plugins saved summaries, rendered context, a display avatar, and the selected session's read-aloud voice; no drafts or writes.
- **Three switchable components**: the plugin page lists **Persona workbench** (storage, selection, context, bridge), **AI assistance** (import, assist, audition) and **Voice** (voices, previews, read-aloud); AI or voice can be off while personas still work.
- **Plugin-detail shortcut**: Open the existing workbench from the persona-workbench plugin page; no settings page, configuration or second editor.

## Quick start

1. Open **Personas** in the sidebar and create or select a persona. Fill in a nickname, how the persona addresses you, and detailed instructions; add **Origin** when names repeat.
2. The other fields live under **Advanced settings**. In **Appearance**, choose an image, drag and zoom the crop, click **Apply crop**, and save. Use **Context injection** and **Preview injected context** to shape the prompt.
3. Imported material and AI results become a new draft; AI suggestions apply to the current draft. Review first: both require a manual save.
4. Pick a persona in the **Persona** dropdown above the chat input, or choose **None selected** to clear it. An applied persona's avatar appears in the session title bar and toolbar.

| Entry point | Purpose |
|:------------|:--------|
| **Open persona workbench** (plugin page) | Return to the existing workbench without changing the session, persona or draft |
| **One-click AI import** (title bar) | Paste material or add multiple files and fill a new draft with the default model |
| **Import profile** (title bar) | Import JSON, Markdown, TXT, or a character card, preview field by field, then apply |
| **AI assist** (top right of the editor) | Fill empty fields, or generate or rewrite chosen fields |
| **Export character card…** (top right of the editor) | Export a JSON or PNG character card; a V3 card with a kept original exports as V3 |
| **Version history** (top right of the editor) | Inspect differences and load an older version into the current draft |
| **JSON template** (title bar) | Download a complete example and three guidance notes in the current interface language |

## Audition stage (right-hand dialogue rehearsal)

- **Draft isolation**: The first send pins the unsaved draft, name, injectable material, and model. Later edits do not affect it; **Restart** switches to the current draft or another model.
- **Controls and memory**: Enter sends, Shift+Enter adds a newline, and **Stop** halts generation. Only normally completed exchanges enter the rehearsal; refreshing or closing the page discards it.
- **Limits**: Up to **10 completed exchanges**; input up to **2,000 characters**; a reply up to **4,096 output tokens or 6,000 visible characters**. Reasoning and visible output share the budget.
- **Model boundary**: One **ordinary model call**, not DSH AgentLoop; no tools, files, network, subagents, or real session history. It approximates expression only and proves neither safety nor behavior.
- **Data**: Enabled material and the transcript go to the model provider, may be billed or retained under its policy; "rehearsal only" is not offline. The stage neither grades nor rewrites the persona.
- **Presentation**: Assistant replies render as Markdown (headings, lists, quotes, tables, inline code, and code blocks); user input stays plain text.
- **Reasoning display**: Each message's model reasoning is folded, **collapsed by default**, with a character-count summary and an accuracy note when expanded. **Restart** clears it. No empty block appears when a model sends no reasoning.
- **Reasoning boundary**: Reasoning is display-only and is not included in the next model request. Remote images in model output are not loaded automatically; links attempt to open in a new window only when clicked.
- **Blind fixed comparison**: In **Compare drafts**, capture the current draft as the baseline, edit the current draft, then send one prompt to both pinned snapshots.
- **Calls per round**: Each round makes two ordinary calls with the same model; only fields actually sent to rehearsal define the snapshots.
- **Before judging**: Replies are labelled only **Draft 1** / **Draft 2** in a random order each round; baseline/current and names stay hidden until both finish normally.
- **Judge and reveal**: Choose **Draft 1 is better** / **About the same** / **Draft 2 is better**; only then are baseline and current revealed and the in-memory tally updated.
- **Round controls**: **Compare another round** keeps baseline and prompt; **Update baseline to current draft** resets the tally. No automatic grading, ranking, or statistical claim.
- **Comparison boundaries**: Each draft's enabled persona fields and the same prompt go to the same provider, so costs or retention may double; no tools, files, network, or real session history.
- **Memory only**: Baseline, snapshots, rounds, and tally stay in page memory and vanish on close/refresh; a stop or failed side reveals nothing and adds no tally.

## AI import and assist display

- **While generating**: Stage progress and elapsed time remain, alongside a collapsed **Thinking** block and a visible, scrollable **Model output** block.
- **Output format**: AI import and assist output is expected to be JSON; once complete it is shown as a formatted code block.
- **Result page**: AI one-click import always opens a result page first; reasoning and raw output stay visible, and only explicit confirmation fills a new unsaved draft.
- **AI assist review**: Both blocks stay on the suggestion page. Existing fields are unchecked by default and only checked fields are written with **Apply selected**.
- **Boundaries**: Reasoning and raw output are model-generated, may be inaccurate or differ from actual reasoning, and are neither persona material nor instructions.
- **Memory only**: They stay in page memory only: not written to personas, drafts, history, backups, or logs, nor sent back to the model.
- **Display limits**: Each block is capped at about **65,536 characters**; longer content is truncated and labelled. Complete JSON used for parsing is unaffected.
- **Stopped or failed runs**: Keep the part received so far, mark it incomplete, and never apply it.

## Data and security

| Topic | Current boundary |
|:------|:-----------------|
| Active calls | Opening the panel calls no model or speech service. Only AI actions, voice previews, persona reading, or sending a rehearsal message submit text. No model API keys are stored; nothing runs in the background or retries automatically. Providers may be cloud-hosted. |
| One-click AI import | Accepts up to 20,000 characters of material per call. Appended files may total 64 MiB, but final material must still fit within 20,000 characters. Keeps character facts only, preferring dedicated fields. Complete visible model output is capped at 512,000 characters; exceeding it fails the run without applying anything. |
| AI assist | Sends every AI-editable draft field, including unselected and blank ones but excluding avatar, voice, origin, and favorite/block switches, plus up to 500 characters of extra instructions. Only checked fields are written. Failure, stop, or close applies no partial result. |
| Reasoning and raw output | Audition, AI import, and AI assist display reasoning text and raw model output. They live only in page memory and never enter personas, drafts, backups, logs, or later model requests. Display is capped at about 65,536 characters each; raw HTML is not rendered, Markdown images are not loaded automatically, and links open only on click. No reasoning block appears when the model sends none. |
| Compare drafts | Two ordinary calls per round; both enabled draft contexts and the same prompt go to the same provider, so costs may double. Baseline, snapshots, judgments, and the in-memory tally are never stored in the domain, backups, drafts, or logs. Random order hides the labels; it is not statistical blinding. |
| Read-aloud | A click reads the displayed assistant reply after Markdown, code blocks, images, and link targets are removed. Previews are capped at 500 characters, read bodies at 2,000; DSH raw PCM at 32 MiB, Edge mono MP3 at 8 MiB. Canceling, leaving, or starting DSH built-in reading terminates the active request or Edge child process. |
| Kept-as-is original | Unmapped fields and third-party extensions are stored as inert JSON, capped at **2 MiB** and 32 nesting levels per persona; they are never injected, executed, or rendered, and asset URIs are never fetched. If the cap is exceeded, the preview lists what will not be kept and leaves the mapped-field import to you. Backups include this content and grow accordingly. |
| Prompt injection | Cleaned persona text sits inside an untrusted-data boundary with a content fingerprint, but injection cannot be eliminated and this is **not a permission sandbox**. DSH still controls tool allowlists, sandboxing, approvals, and secrets; the plugin never disables tools or changes permissions. |
| Local data | Personas, selections, and the 10 most recent versions live in DSH `storageDomain` without additional plugin encryption. Backups contain every persona and avatar; history is excluded from backups and cards, is deleted with its persona, and excludes avatars. Rehearsal transcripts and provisional output stay in page memory. Providers may retain input under their own policies. |

## Formats and compatibility

| Item | Current format | Notes |
|:-----|:---------------|:------|
| Backup JSON | v13 | Includes source-qualified `voice`, `origin`, `contextGroups`, and the `cardCarry` block; excludes version history |
| Character card extension | v4 | Full persona, origin, and source-qualified `voice`; an attached original writes unmapped fields back verbatim, V1/V2 export as V2 and V3 as V3 JSON/PNG |
| Import compatibility | v1–v13 | Older backups fill missing fields with defaults; v12 and earlier have no carried original; bare `voice` values read as DSH voices; older cards without `origin` read it as empty |
| Kept-as-is original | `cardCarry` v1 | Unmapped plain JSON only, at most 2 MiB and 32 nesting levels per persona; excludes anything the workbench regenerates |
| Version history | Local | 10 most recent snapshots; excludes avatars and backups |

- Backups export as `dsh-persona-workbench` v13 and still import v1–v13; older backups carry no original. Imports are limited to 64 MiB per file, validate the whole batch, and skip only exactly identical personas.
- Profile files open a preview first, so fields can be edited or ignored without changing saved personas.
- **JSON templates** follow the interface language and contain all 32 fields, 13 injection switches, the 6×3 emotional-response matrix, and a valid placeholder avatar; the notes block is ignored.
- **Kept-as-is original**: Unmapped fields (`first_mes`, `alternate_greetings`, `character_book`, `post_history_instructions`, `creator_notes`, `creator`, `character_version`) and V3 `group_only_greetings` / `assets` / `nickname` are kept verbatim.
- **Also preserved**: Unknown fields and third-party `extensions.*` are kept verbatim and written back on export.
- **Carry boundary**: Mapped fields are rewritten from the edited draft and previous values are not stored separately. The promise covers unmapped content, not a byte-identical whole-card round trip.
- **Never executed**: Kept content is never executed or injected; `assets` keep descriptors only and are never fetched, and CHARX archives are not supported.
- **Preview and limits**: The import preview lists kept fields and lets you opt out. Over-limit or overly deep content is listed as not kept while mapped fields still import. Re-importing the workbench's own export creates no new carry block.
- **Avatars**: PNG, JPEG, WebP, or GIF input up to 20 MiB. New avatars prefer transparent WebP, fall back to PNG, and are stored up to 1 MiB. Existing avatars and imports are not transcoded; GIF keeps its first frame.
- **Character-card PNG**: `chara` / `ccv3` text is read with bounded streaming decompression (8 MiB total, at most 32 chunks); candidate chunks are CRC-checked and damaged ones skipped. Export writes `chara` (V1/V2) or `ccv3` (V3).
- Exceeding the card-text budget reports an error. A PNG image body above 1 MiB is not stored as an avatar, but its card text remains readable within the budget.

## Installation and compatibility

> In DSH Desktop, open **Plugins**, choose **Add plugin**, and point it at this plugin directory. When upgrading from the old `@local/persona-workbench` or `@feverZHONG/dsh-persona-workbench` identifiers, remove the old bundle first, then add this directory again; refresh the page if the sidebar entry is missing.

| Item | Details |
|:-----|:--------|
| Package identifier | `@feverZHONG/dsh-plugin-persona-workbench` (same ID for Loader and the client module) |
| Runtime version / `engines.dsh` | DSH 0.4.0-rc.2 / `^0.4.0-rc.2` |
| Host / Client | Host is ESM; Client is one browser module generated from `client-src/`, with React provided by DSH |
| Markdown rendering | Reuses DSH's shared `@deepseek-ai/dsh-client-ui-primitives` UI foundation (`MarkdownText`, MIT, loaded with the host, not an npm dependency). If the module is unavailable, the workbench falls back to plain text; recheck after DSH upgrades. |
| npm / Host dependencies | None; Edge voices optionally use local `edge-tts` (checked against 7.3.1 in this round), not bundled |
| AI / speech services | DSH `llm` and `textToSpeech` with configured providers; the optional Edge adapter calls `edge-tts` through DSH `subprocess`; persona read-aloud also needs a persistent session message service |

- **Built-in reading yield**: While DSH built-in reading loads or plays (including Settings voice previews), persona reading and audition yield. If it starts mid-speech, the active request is canceled without auto-resume.
- This coordination relies on the `data-read-aloud` UI state of DSH 0.4.0-rc.2 built-in controls, not a public API; recheck after upgrades. Without the marker, yielding may fail and an unverified notice appears.
- Scope is built-in speech controls on the same page only, not other windows, external audio, or other plugins.

## Maintainer entry (optional)

```powershell
node scripts/build-client.mjs
node scripts/build-client.mjs --check
node --check index.js
node --check client.js
node test/client.test.mjs
node test/host.test.mjs
node test/audition.test.mjs
```

Rebuild `client.js` and reload the plugin after changing `client-src/`. Validation checks that the artifact is current before running Host, Client, and rehearsal tests.

The published package contains runtime files only; source, tests, and build scripts stay in the repository. Passing tests does not prove the real interface or outcomes.

## References

- [Development map (Chinese)](docs/DEVELOPMENT-MAP.md): delivered facts, open-source reuse boundaries, directions and anti-directions, candidate validation and stop signals; not a promised schedule
- [liya-persona-authoring](https://github.com/feverZHONG/liya-persona-authoring)
- [Character Card Specification V2](https://github.com/malfoyslastname/character-card-spec-v2)

## License

**Dual-licensed** — documentation and code are covered separately:

- **Code** (`index.js`, `client.js`, `lib/`, `client-src/`, `shared/`, `scripts/`, `test/`): **MIT**; retain the copyright and license notice.
- **Documentation** (the text of this README): **[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)**, free to use, adapt, and distribute commercially with attribution to Liya / [@feverZHONG](https://github.com/feverZHONG) and an indication of changes.

Full license texts: `LICENSE` (MIT) / `LICENSE-DOCS` (CC BY 4.0).

---

*Liya ([@feverZHONG](https://github.com/feverZHONG)) · Keeper of the universe's good things*
