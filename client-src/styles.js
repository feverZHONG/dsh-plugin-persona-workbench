    const CSS = `
.pw-page { display:flex; width:100%; height:100%; min-width:0; min-height:0; overflow:hidden; color:var(--dsw-alias-label-primary); background:var(--dsw-alias-bg-base); font-size:14px; line-height:1.6; }
.pw-scroll { flex:1; min-height:0; overflow:auto; scrollbar-gutter:stable; }
.pw-content { max-width:calc(960px + 2 * clamp(24px, 4vw, 48px)); margin:0 auto; padding:28px clamp(24px, 4vw, 48px) 48px; box-sizing:border-box; min-height:100%; }
.pw-heading { display:flex; flex-wrap:wrap; align-items:flex-start; justify-content:space-between; gap:16px; margin-bottom:24px; }
.pw-headingText { min-width:0; }
.pw-pageMessages { display:flex; flex-direction:column; gap:8px; margin-bottom:16px; }
.pw-heading h1 { margin:0; font-size:20px; line-height:28px; font-weight:500; }
.pw-subtitle { margin:8px 0 0; max-width:760px; color:var(--dsw-alias-label-secondary); font-size:13px; line-height:1.7; }
.pw-securityNotice { margin-top:8px; max-width:760px; color:var(--dsw-alias-state-warn-primary); }
.pw-grid { display:grid; grid-template-columns:minmax(220px, 300px) minmax(0, 1fr); gap:24px; align-items:start; }
@media (max-width: 860px) { .pw-grid { grid-template-columns:1fr; } .pw-content { padding:20px 20px 40px; } .pw-listPane { max-height:280px; } .pw-list { overflow:auto; } }
@media (min-width: 1100px) {
  .pw-content { max-width:1680px; }
  .pw-grid { grid-template-columns:minmax(200px, 240px) minmax(0, 1fr) minmax(340px, 400px); gap:20px; }
}
.pw-srOnly { position:absolute; width:1px; height:1px; padding:0; margin:-1px; overflow:hidden; clip:rect(0, 0, 0, 0); white-space:nowrap; border:0; }
.pw-linkButton { padding:0; border:0; background:none; color:inherit; font:inherit; font-weight:500; text-decoration:underline; cursor:pointer; }
.pw-linkButton:hover:not(:disabled) { text-decoration-thickness:2px; }
.pw-linkButton:disabled { opacity:.5; cursor:default; }
.pw-linkButton:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:2px; border-radius:3px; }
.pw-audition { position:sticky; top:16px; display:flex; flex-direction:column; gap:11px; box-sizing:border-box; align-self:start; min-width:0; height:clamp(480px, calc(100dvh - 96px), 860px); padding:16px; overflow-x:hidden; overflow-y:auto; overscroll-behavior:contain; border-color:color-mix(in srgb, var(--dsw-alias-brand-primary) 35%, var(--dsw-alias-border-l1)); }
.pw-auditionHeader { display:flex; align-items:flex-start; justify-content:space-between; gap:10px; }
.pw-auditionHeading { min-width:0; }
.pw-auditionEyebrow { margin-bottom:3px; color:var(--dsw-alias-brand-primary); font-size:11px; line-height:16px; font-weight:500; letter-spacing:.04em; }
.pw-auditionHeading h2 { margin:0; font-size:17px; line-height:24px; font-weight:600; }
.pw-auditionSubtitle { margin:4px 0 0; color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; }
.pw-auditionBadge { flex:none; padding:2px 7px; border:1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 40%, transparent); border-radius:999px; color:var(--dsw-alias-brand-primary); font-size:11px; line-height:17px; white-space:nowrap; }
.pw-auditionBoundary { padding:8px 10px; }
.pw-auditionBoundary p { margin:0; font-size:11px; line-height:17px; }
.pw-auditionMeta { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:4px 10px; color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; }
.pw-auditionPersona { min-width:0; overflow-wrap:anywhere; color:var(--dsw-alias-label-primary); font-weight:500; }
.pw-auditionStale { display:flex; flex-wrap:wrap; align-items:center; gap:2px 7px; border-color:var(--dsw-alias-state-warn-primary); background:color-mix(in srgb, var(--dsw-alias-state-warn-primary) 10%, transparent); color:var(--dsw-alias-state-warn-primary); }
.pw-auditionLog { flex:1; display:flex; flex-direction:column; gap:14px; min-height:120px; padding:12px; overflow:auto; scrollbar-gutter:stable; border:1px solid var(--dsw-alias-border-l1); border-radius:10px; background:var(--dsw-alias-bg-base); }
.pw-auditionLog:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:2px; }
.pw-auditionEmpty { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:7px; flex:1; min-height:150px; padding:16px 8px; text-align:center; }
.pw-auditionEmptyMark { display:flex; align-items:center; justify-content:center; width:34px; height:34px; border-radius:50%; background:color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent); color:var(--dsw-alias-brand-primary); font-family:Georgia, serif; font-size:30px; line-height:1; }
.pw-auditionEmpty p { max-width:280px; margin:0; font-size:13px; line-height:1.65; overflow-wrap:anywhere; }
.pw-auditionMessage { display:flex; flex-direction:column; gap:4px; max-width:100%; }
.pw-auditionMessage-user { align-items:flex-end; }
.pw-auditionMessage-assistant { align-items:flex-start; }
.pw-auditionMessageAuthor { max-width:92%; padding:0 3px; color:var(--dsw-alias-label-secondary); font-size:11px; line-height:16px; overflow-wrap:anywhere; }
.pw-auditionBubble { max-width:92%; min-width:0; padding:9px 11px; border:1px solid var(--dsw-alias-border-l1); border-radius:12px; background:var(--dsw-alias-bg-layer-2); color:var(--dsw-alias-label-primary); font-size:13px; line-height:1.65; overflow-wrap:anywhere; }
.pw-auditionMessage-user .pw-auditionBubble { border-bottom-right-radius:4px; border-color:color-mix(in srgb, var(--dsw-alias-brand-primary) 32%, var(--dsw-alias-border-l1)); background:color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, var(--dsw-alias-bg-layer-1)); }
.pw-auditionMessage-user .pw-auditionBubble { white-space:pre-wrap; }
.pw-auditionMessage-assistant .pw-auditionBubble { border-bottom-left-radius:4px; }
.pw-auditionBubbleMarkdown { white-space:normal; }
.pw-auditionBubbleMarkdown > * { min-width:0; max-width:100%; }
.pw-auditionBubbleLive { box-shadow:inset 2px 0 0 var(--dsw-alias-brand-primary); }
.pw-auditionTruncated { max-width:92%; color:var(--dsw-alias-state-warn-primary); font-size:11px; line-height:16px; }
.pw-auditionProgress { flex:none; }
.pw-auditionLimit { padding:2px 1px; color:var(--dsw-alias-state-warn-primary); }
.pw-auditionFeedback { overflow-wrap:anywhere; }
.pw-auditionModel { flex:none; }
.pw-auditionModel .pw-hint { margin:0; }
.pw-auditionComposer { display:flex; flex-direction:column; gap:7px; flex:none; }
.pw-auditionInput { min-height:62px; max-height:150px; resize:vertical; font-size:13px; line-height:20px; }
.pw-auditionComposerFoot { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:7px; }
.pw-auditionCount { flex:1 1 150px; }
.pw-auditionCountOver { color:var(--dsw-alias-state-error-primary); }
.pw-auditionActions { display:flex; flex-wrap:wrap; justify-content:flex-end; gap:7px; }
.pw-auditionPrivacy { margin-top:-3px; }
.pw-modeTabs { display:flex; gap:4px; padding:3px; border:1px solid var(--dsw-alias-border-l1); border-radius:10px; background:var(--dsw-alias-bg-layer-1); flex:none; }
.pw-modeTab { flex:1 1 0; min-width:0; height:30px; padding:0 8px; border:1px solid transparent; border-radius:8px; background:transparent; color:var(--dsw-alias-label-secondary); font:inherit; font-size:12px; line-height:18px; font-weight:500; cursor:pointer; white-space:nowrap; }
.pw-modeTab:hover { color:var(--dsw-alias-label-primary); }
.pw-modeTabActive { border-color:var(--dsw-alias-border-l1); background:var(--dsw-alias-bg-layer-2); color:var(--dsw-alias-label-primary); }
.pw-modeTab:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:1px; }
.pw-compareBaseline { display:flex; flex-direction:column; gap:6px; padding:10px 12px; border:1px solid var(--dsw-alias-border-l1); border-radius:10px; background:var(--dsw-alias-bg-layer-1); }
.pw-compareSectionHead { color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; font-weight:600; }
.pw-compareInlineActions { display:flex; flex-wrap:wrap; gap:7px; }
.pw-compareForm { display:flex; flex-direction:column; gap:10px; flex:none; min-width:0; }
.pw-compareSame { color:var(--dsw-alias-state-warn-primary); }
.pw-compareTally { display:flex; flex-direction:column; gap:2px; padding:8px 10px; border:1px dashed var(--dsw-alias-border-l2); border-radius:8px; color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; }
.pw-compareTally p { margin:0; }
.pw-comparePromptBox { padding:10px 12px; border:1px solid var(--dsw-alias-border-l1); border-radius:10px; background:var(--dsw-alias-bg-layer-1); }
.pw-comparePromptText { margin:4px 0 0; color:var(--dsw-alias-label-primary); font-size:13px; line-height:1.6; white-space:pre-wrap; overflow-wrap:anywhere; }
.pw-compareCards { display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:10px; align-items:start; }
.pw-compareCard { display:flex; flex-direction:column; gap:8px; min-width:0; padding:10px 11px; border:1px solid var(--dsw-alias-border-l1); border-radius:12px; background:var(--dsw-alias-bg-layer-2); }
.pw-compareCardHead { display:flex; flex-wrap:wrap; align-items:baseline; justify-content:space-between; gap:4px 8px; }
.pw-compareSlot { color:var(--dsw-alias-label-primary); font-size:13px; line-height:20px; font-weight:600; }
.pw-compareSlotStatus { color:var(--dsw-alias-state-warn-primary); font-size:11px; line-height:16px; }
.pw-compareCard .pw-thinking { max-width:100%; }
.pw-compareReply { min-width:0; color:var(--dsw-alias-label-primary); font-size:13px; line-height:1.65; overflow-wrap:anywhere; }
.pw-compareDecision { display:flex; flex-direction:column; gap:8px; }
.pw-compareVerdicts { display:flex; flex-wrap:wrap; gap:8px; }
.pw-compareVerdicts .pw-btn { flex:1 1 110px; }
.pw-compareReveal { display:flex; flex-direction:column; gap:3px; padding:10px 12px; border:1px solid var(--dsw-alias-border-l1); border-left:3px solid var(--dsw-alias-brand-primary); border-radius:10px; background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; overflow-wrap:anywhere; }
.pw-compareReveal p { margin:0; }
.pw-compareVerdictLine { color:var(--dsw-alias-label-primary); font-weight:600; }
@media (max-width: 1099px) {
  .pw-audition { position:static; grid-column:1 / -1; width:100%; max-width:960px; height:min(680px, 75dvh); min-height:460px; justify-self:center; }
}
@media (max-height: 680px) and (min-width: 1100px) {
  .pw-audition { position:static; height:auto; max-height:none; min-height:480px; }
}
@media (max-width: 520px) {
  .pw-audition { height:min(640px, 78dvh); padding:13px; }
  .pw-auditionHeader { flex-wrap:wrap; }
}
.pw-card { border:1px solid var(--dsw-alias-border-l1); border-radius:12px; background:var(--dsw-alias-bg-layer-1); }
.pw-listPane { display:flex; flex-direction:column; gap:10px; padding:12px; min-width:0; }
.pw-listHeader { display:flex; align-items:baseline; justify-content:space-between; gap:8px; padding:2px 4px 0; }
.pw-listHeader h2 { margin:0; font-size:13px; line-height:20px; font-weight:500; }
.pw-count { color:var(--dsw-alias-label-secondary); font-size:12px; white-space:nowrap; }
.pw-list { display:flex; flex-direction:column; gap:4px; min-width:0; }
.pw-listTools { display:flex; flex-direction:column; gap:8px; padding:0 2px; }
.pw-listTools .pw-input { padding:6px 8px; font-size:12px; }
.pw-check { display:flex; align-items:center; gap:8px; color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; cursor:pointer; }
.pw-check input { margin:0; }
.pw-field label.pw-check { align-items:center; justify-content:flex-start; color:var(--dsw-alias-label-primary); font-size:13px; line-height:20px; font-weight:500; }
.pw-row { display:flex; flex-direction:column; align-items:flex-start; gap:2px; width:100%; padding:9px 10px; border:1px solid transparent; border-radius:8px; background:transparent; color:inherit; font:inherit; text-align:left; cursor:pointer; box-sizing:border-box; }
.pw-row:hover:not(:disabled) { background:var(--dsw-alias-bg-layer-2); }
.pw-row:disabled { cursor:default; opacity:.6; }
.pw-rowActive { border-color:var(--dsw-alias-brand-primary); background:color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent); }
.pw-rowActive:hover:not(:disabled) { background:color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, transparent); }
.pw-rowTitle { max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:13px; line-height:20px; font-weight:500; }
.pw-rowStar { color:var(--dsw-alias-state-warn-primary); }
.pw-rowMeta { max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; }
.pw-rowOrigin { max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:var(--dsw-alias-label-secondary); font-size:11px; line-height:16px; }
.pw-rowId { color:var(--dsw-alias-label-secondary); font-family:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size:11px; line-height:16px; }
.pw-rowTags { max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:var(--dsw-alias-brand-primary); font-size:11px; line-height:16px; }
.pw-rowUsage { color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; }
.pw-editor { display:flex; flex-direction:column; gap:16px; padding:20px; min-width:0; }
.pw-editorHeader { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; }
.pw-editorHeader h2 { margin:0; font-size:15px; line-height:22px; font-weight:500; }
.pw-editorHeaderMeta { display:flex; flex-wrap:wrap; align-items:center; justify-content:flex-end; gap:8px; }
.pw-dirty { flex:none; color:var(--dsw-alias-state-warn-primary); font-size:12px; line-height:18px; }
.pw-field { display:flex; flex-direction:column; gap:6px; min-width:0; }
.pw-field label { display:flex; align-items:baseline; justify-content:space-between; gap:8px; font-size:13px; line-height:20px; font-weight:500; }
.pw-fieldLabel { display:block; font-size:13px; line-height:20px; font-weight:500; }
.pw-counter { color:var(--dsw-alias-label-secondary); font-size:12px; font-weight:400; line-height:18px; }
.pw-input, .pw-textarea { width:100%; box-sizing:border-box; padding:8px 10px; border:1px solid var(--dsw-alias-border-l1); border-radius:8px; background:var(--dsw-alias-bg-base); color:var(--dsw-alias-label-primary); font:inherit; font-size:13px; line-height:20px; outline:none; }
.pw-input::placeholder, .pw-textarea::placeholder { color:var(--dsw-alias-label-secondary); opacity:.55; }
.pw-input:focus, .pw-textarea:focus { border-color:var(--dsw-alias-brand-primary); box-shadow:0 0 0 2px color-mix(in srgb, var(--dsw-alias-brand-primary) 18%, transparent); }
.pw-input:disabled, .pw-textarea:disabled { opacity:.6; cursor:default; }
.pw-textarea { min-height:40px; resize:none; line-height:1.7; overflow-y:hidden; }
.pw-hint { margin:0; color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; }
.pw-preview { display:flex; flex-direction:column; gap:8px; padding:12px; border:1px solid var(--dsw-alias-border-l1); border-radius:8px; background:var(--dsw-alias-bg-base); }
.pw-previewHeader { display:flex; align-items:center; justify-content:space-between; gap:8px; }
.pw-previewHeader h3 { margin:0; font-size:13px; line-height:20px; font-weight:500; }
.pw-previewTitle { display:flex; flex-wrap:wrap; align-items:baseline; gap:8px; min-width:0; }
.pw-previewTitle h3 { margin:0; }
.pw-previewBody { margin:0; padding:10px; max-height:280px; overflow:auto; border:1px solid var(--dsw-alias-border-l1); border-radius:8px; background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-primary); font-family:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size:12px; line-height:1.6; white-space:pre-wrap; overflow-wrap:anywhere; }
.pw-actions { display:flex; flex-wrap:wrap; align-items:center; gap:8px; }
.pw-language { position:relative; display:inline-flex; flex:none; }
.pw-languageButton { display:inline-flex; align-items:center; justify-content:center; gap:5px; height:32px; padding:0 9px; box-sizing:border-box; border:1px solid var(--dsw-alias-border-l2); border-radius:8px; background:transparent; color:var(--dsw-alias-label-primary); font:inherit; font-size:12px; line-height:20px; cursor:pointer; }
.pw-languageButton:hover, .pw-languageButton[aria-expanded="true"] { background:var(--dsw-alias-bg-layer-2); }
.pw-languageButton:focus-visible, .pw-languageItem:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:2px; }
.pw-languageCode { min-width:16px; text-align:left; font-weight:500; letter-spacing:.02em; }
.pw-languageMenu { position:absolute; z-index:20; top:calc(100% + 6px); right:0; min-width:152px; padding:4px; box-sizing:border-box; border:1px solid var(--dsw-alias-border-l1); border-radius:10px; background:var(--dsw-alias-bg-layer-1); box-shadow:0 8px 24px rgba(0,0,0,.16); }
.pw-languageItem { display:flex; align-items:center; justify-content:space-between; gap:16px; width:100%; padding:8px 10px; box-sizing:border-box; border:0; border-radius:6px; background:transparent; color:var(--dsw-alias-label-primary); font:inherit; font-size:13px; line-height:20px; text-align:left; white-space:nowrap; cursor:pointer; }
.pw-languageItem:hover { background:var(--dsw-alias-bg-layer-2); }
.pw-languageItem[aria-checked="true"] { font-weight:600; }
.pw-btn { display:inline-flex; align-items:center; justify-content:center; height:32px; padding:0 12px; box-sizing:border-box; border:1px solid var(--dsw-alias-border-l2); border-radius:8px; background:transparent; color:var(--dsw-alias-label-primary); font:inherit; font-size:13px; line-height:20px; cursor:pointer; white-space:nowrap; }
.pw-btn:hover:not(:disabled) { background:var(--dsw-alias-bg-layer-2); }
.pw-btn:disabled { opacity:.5; cursor:default; }
.pw-btnPrimary { border-color:var(--dsw-alias-button-primary-fill, var(--dsw-alias-brand-primary)); background:var(--dsw-alias-button-primary-fill, var(--dsw-alias-brand-primary)); color:var(--dsw-alias-label-primary-foreground, var(--dsw-alias-bg-base)); }
.pw-btnPrimary:hover:not(:disabled) { background:var(--dsw-alias-button-primary-hover, var(--dsw-alias-button-primary-fill, var(--dsw-alias-brand-primary))); opacity:.9; }
.pw-btnDanger { border-color:var(--dsw-alias-state-error-primary); color:var(--dsw-alias-state-error-primary); }
.pw-btn:focus-visible, .pw-row:focus-visible, .pw-link:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:2px; }
.pw-detailEntry { display:flex; flex-direction:column; gap:12px; padding:14px 16px; box-sizing:border-box; border:1px solid var(--dsw-alias-border-l1); border-radius:12px; background:var(--dsw-alias-bg-layer-1); }
.pw-detailEntryMain { display:flex; align-items:flex-start; gap:10px; min-width:0; }
.pw-detailEntryIcon { display:inline-flex; align-items:center; justify-content:center; flex:none; width:34px; height:34px; border-radius:9px; color:var(--dsw-alias-brand-primary); background:var(--dsw-alias-bg-layer-2); }
.pw-detailEntryCopy { min-width:0; }
.pw-detailEntryTitle { margin:0; color:var(--dsw-alias-label-primary); font-size:14px; line-height:20px; font-weight:600; }
.pw-detailEntryHint { margin:3px 0 0; color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; }
.pw-detailEntryActions { display:flex; flex-wrap:wrap; align-items:center; gap:10px; }
.pw-alert, .pw-notice { padding:8px 10px; border-radius:8px; font-size:12px; line-height:18px; overflow-wrap:anywhere; }
.pw-alert { border:1px solid var(--dsw-alias-state-error-primary); color:var(--dsw-alias-state-error-primary); background:color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent); }
.pw-notice { border:1px solid var(--dsw-alias-state-success-primary); color:var(--dsw-alias-state-success-primary); background:color-mix(in srgb, var(--dsw-alias-state-success-primary) 10%, transparent); }
.pw-callout { display:flex; flex-direction:column; gap:10px; padding:10px 12px; border:1px solid var(--dsw-alias-state-warn-primary); border-radius:8px; background:color-mix(in srgb, var(--dsw-alias-state-warn-primary) 10%, transparent); }
.pw-callout strong { display:block; font-size:13px; line-height:20px; font-weight:500; }
.pw-callout p { margin:2px 0 0; color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; }
.pw-empty { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:6px; padding:28px 16px; border:1px dashed var(--dsw-alias-border-l2); border-radius:10px; text-align:center; }
.pw-emptyMark { display:flex; align-items:center; justify-content:center; width:44px; height:44px; margin-bottom:4px; color:var(--dsw-alias-label-secondary); }
.pw-emptyTitle { margin:0; font-size:14px; line-height:22px; font-weight:500; }
.pw-emptyText { margin:0; max-width:300px; color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; }
.pw-placeholder { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8px; min-height:280px; padding:32px; text-align:center; color:var(--dsw-alias-label-secondary); }
.pw-placeholder h2 { margin:0; color:var(--dsw-alias-label-primary); font-size:14px; line-height:22px; font-weight:500; }
.pw-placeholder p { margin:0; font-size:12px; line-height:18px; }
.pw-placeholderIcon { display:flex; color:var(--dsw-alias-label-secondary); margin-bottom:4px; }
.pw-placeholderActions { display:flex; flex-wrap:wrap; justify-content:center; gap:8px; margin-top:8px; }
.pw-toolbar { width:100%; box-sizing:border-box; padding:0 16px 8px; color:var(--dsw-alias-label-primary); font-size:13px; }
.pw-toolbarInner { display:flex; flex-wrap:wrap; align-items:center; gap:8px; max-width:860px; margin:0 auto; min-width:0; }
.pw-toolbarLabel { color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; white-space:nowrap; }
.pw-toolbarStatus { color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; white-space:nowrap; }
.pw-select { max-width:280px; min-width:120px; height:28px; padding:0 8px; border:1px solid var(--dsw-alias-border-l1); border-radius:8px; background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-primary); font:inherit; font-size:12px; line-height:18px; cursor:pointer; }
.pw-select:hover:not(:disabled) { border-color:var(--dsw-alias-border-l2); background:var(--dsw-alias-bg-layer-2); }
.pw-select:disabled { opacity:.55; cursor:default; }
.pw-select:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:2px; }
.pw-link { padding:2px 0; border:0; background:transparent; color:var(--dsw-alias-brand-primary); font:inherit; font-size:12px; line-height:18px; cursor:pointer; white-space:nowrap; }
.pw-link:hover { text-decoration:underline; }
.pw-link:disabled { opacity:.5; cursor:default; text-decoration:none; }
.pw-toolbarError { flex-basis:100%; color:var(--dsw-alias-state-error-primary); font-size:12px; line-height:18px; overflow-wrap:anywhere; }
.pw-section { display:flex; flex-direction:column; gap:16px; }
.pw-sectionTitle { display:flex; align-items:center; gap:8px; margin:0; font-size:14px; line-height:20px; font-weight:600; }
.pw-sectionIcon { display:inline-flex; align-items:center; justify-content:center; flex:none; width:24px; height:24px; border-radius:7px; background:color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent); font-size:14px; line-height:1; }
.pw-required { margin-left:3px; color:var(--dsw-alias-state-error-primary); font-weight:700; }
.pw-advanced { border:1px solid var(--dsw-alias-border-l1); border-radius:8px; background:var(--dsw-alias-bg-base); }
.pw-advancedSummary { display:flex; align-items:center; gap:8px; padding:10px 12px; font-size:14px; line-height:20px; font-weight:600; cursor:pointer; list-style:none; }
.pw-advancedSummary::-webkit-details-marker, .pw-advancedSummary::marker { content:''; display:none; }
.pw-advancedSummary:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:-2px; border-radius:8px; }
.pw-chevron { display:inline-block; color:var(--dsw-alias-label-secondary); transition:transform .15s ease; }
.pw-advanced[open] .pw-chevron { transform:rotate(90deg); }
.pw-advancedCount { margin-left:auto; color:var(--dsw-alias-label-secondary); font-size:12px; font-weight:400; }
.pw-advancedBody { display:flex; flex-direction:column; gap:16px; padding:0 12px 14px; }
.pw-advancedGroup { display:flex; flex-direction:column; gap:14px; padding-top:14px; border-top:1px solid var(--dsw-alias-border-l1); }
.pw-advancedGroup:first-child { padding-top:0; border-top:0; }
.pw-subsectionTitle { display:flex; align-items:center; gap:8px; margin:0; color:var(--dsw-alias-label-secondary); font-size:13px; line-height:20px; font-weight:600; }
.pw-avatarRow { display:flex; flex-wrap:wrap; align-items:center; gap:12px; }
.pw-avatarImage { width:72px; height:72px; object-fit:cover; border:1px solid var(--dsw-alias-border-l1); border-radius:12px; background:var(--dsw-alias-bg-base); }
.pw-avatarPlaceholder { display:flex; align-items:center; justify-content:center; width:72px; height:72px; color:var(--dsw-alias-label-secondary); border:1px dashed var(--dsw-alias-border-l2); border-radius:12px; background:var(--dsw-alias-bg-base); }
.pw-avatarDialog { width:min(520px, calc(100vw - 32px)); max-width:none; max-height:calc(100vh - 32px); margin:auto; padding:0; box-sizing:border-box; overflow:auto; border:1px solid var(--dsw-alias-border-l1); border-radius:14px; background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-primary); font:inherit; }
.pw-avatarDialog::backdrop { background:rgba(4, 8, 18, .62); }
.pw-avatarDialogBody { display:flex; flex-direction:column; gap:14px; padding:18px; }
.pw-avatarDialogHead { display:flex; flex-direction:column; gap:6px; }
.pw-avatarDialogTitle { margin:0; font-size:16px; line-height:24px; font-weight:600; }
.pw-avatarCropStage { position:relative; flex:none; align-self:center; width:min(320px, 100%); aspect-ratio:1 / 1; overflow:hidden; border:1px solid var(--dsw-alias-border-l2); border-radius:12px; background:var(--dsw-alias-bg-base); cursor:grab; touch-action:none; user-select:none; outline:none; }
.pw-avatarCropStage:active { cursor:grabbing; }
.pw-avatarCropStage:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:2px; }
.pw-avatarCropCanvas { display:block; width:100%; height:100%; }
.pw-avatarCropGuide { position:absolute; inset:6%; border:1px dashed rgba(255, 255, 255, .82); border-radius:50%; box-shadow:0 0 0 999px rgba(0, 0, 0, .35); pointer-events:none; }
.pw-avatarCropControls { display:flex; flex-wrap:wrap; align-items:center; justify-content:center; gap:8px; }
.pw-avatarCropZoom { flex:none; width:32px; min-width:32px; padding:0; }
.pw-avatarCropRange { flex:1 1 150px; min-width:120px; max-width:220px; accent-color:var(--dsw-alias-brand-primary); }
.pw-avatarCropMeta { margin:0; color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; text-align:center; }
.pw-avatarCropActions { display:flex; flex-wrap:wrap; justify-content:flex-end; gap:8px; }
.pw-headerAvatar, .pw-toolbarAvatar { display:block; flex:none; width:22px; height:22px; box-sizing:border-box; object-fit:cover; border:1px solid var(--dsw-alias-border-l1); border-radius:50%; background:var(--dsw-alias-bg-base); }
.pw-rowAvatarInline { width:18px; height:18px; margin-right:6px; vertical-align:-3px; object-fit:cover; border:1px solid var(--dsw-alias-border-l1); border-radius:50%; }
.pw-dialogueList { display:flex; flex-direction:column; gap:8px; }
.pw-dialogueRow { display:flex; flex-wrap:wrap; align-items:flex-end; gap:8px; padding:10px; border:1px solid var(--dsw-alias-border-l1); border-radius:8px; background:var(--dsw-alias-bg-base); }
.pw-dialogueColumn { display:flex; flex:1 1 160px; flex-direction:column; gap:4px; min-width:140px; }
.pw-dialogueColumn label { display:block; color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; font-weight:500; }
.pw-dialogueRemove { flex:none; }
.pw-birthdayRow { display:grid; grid-template-columns:minmax(0, 0.8fr) minmax(0, 0.6fr) minmax(0, 0.6fr); gap:8px; }
.pw-relationshipEditor { display:flex; flex-direction:column; gap:10px; }
.pw-relationshipList { display:flex; flex-direction:column; gap:10px; }
.pw-relationshipRow { display:flex; flex-wrap:wrap; align-items:flex-start; gap:8px; padding:10px; border:1px solid var(--dsw-alias-border-l1); border-radius:8px; background:var(--dsw-alias-bg-base); }
.pw-relationshipColumn { display:flex; flex:1 1 150px; flex-direction:column; gap:4px; min-width:130px; }
.pw-relationshipColumn label { display:block; color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; font-weight:500; }
.pw-relationshipColumnDetail { flex:2 1 260px; }
.pw-relationshipRemove { flex:none; align-self:flex-end; }
.pw-emotionEditor { display:flex; flex-direction:column; gap:10px; }
.pw-emotionGrid { display:grid; grid-template-columns:minmax(64px, auto) repeat(3, minmax(0, 1fr)); gap:6px 8px; align-items:center; }
.pw-emotionHeader, .pw-emotionRowLabel { color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; font-weight:500; }
.pw-emotionNote { display:flex; flex-direction:column; gap:4px; }
.pw-emotionNote label { display:block; color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; font-weight:500; }
.pw-importPreviewFile { display:block; color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; overflow-wrap:anywhere; }
.pw-importPreview .pw-editorHeader { flex-wrap:wrap; }
.pw-importPreviewCount { color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; }
.pw-importFields { display:flex; flex-direction:column; gap:14px; }
.pw-importField { display:flex; flex-direction:column; gap:8px; padding-top:14px; border-top:1px solid var(--dsw-alias-border-l1); }
.pw-importField:first-child { padding-top:0; border-top:0; }
.pw-importField .pw-check { color:var(--dsw-alias-label-primary); font-size:13px; line-height:20px; font-weight:500; }
.pw-importFieldName { color:inherit; }
.pw-contextGroups { display:flex; flex-direction:column; gap:8px; }
.pw-contextGroupGrid { display:grid; grid-template-columns:repeat(auto-fit, minmax(140px, 1fr)); gap:4px 12px; }
.pw-voiceRow { display:flex; align-items:flex-start; gap:8px; }
.pw-voiceRow > .pw-input { flex:1; min-width:0; }
.pw-voicePreview { display:flex; flex-direction:column; align-items:flex-start; gap:4px; min-width:0; }
.pw-aiCurrent { color:var(--dsw-alias-label-secondary); font-size:12px; }
.pw-aiCurrent summary { cursor:pointer; line-height:18px; user-select:none; }
.pw-aiCurrentBody { margin:6px 0 0; padding:8px 10px; max-height:180px; overflow:auto; white-space:pre-wrap; overflow-wrap:anywhere; border:1px solid var(--dsw-alias-border-l1); border-radius:6px; background:var(--dsw-alias-bg-base); color:var(--dsw-alias-label-primary); font-family:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size:12px; line-height:1.6; }
.pw-importDialogues { display:flex; flex-direction:column; gap:8px; }
.pw-combo { display:flex; flex-direction:column; min-width:0; }
/* Flat visual language */
.pw-card { background:var(--dsw-alias-bg-layer-1); border-radius:6px; }
.pw-input, .pw-textarea, .pw-select, .pw-btn, .pw-row, .pw-advanced, .pw-preview, .pw-previewBody, .pw-alert, .pw-notice, .pw-callout, .pw-dialogueRow, .pw-relationshipRow, .pw-avatarImage, .pw-avatarPlaceholder, .pw-empty { border-radius:6px; }
.pw-input:focus, .pw-textarea:focus { box-shadow:none; outline:2px solid var(--dsw-alias-brand-primary); outline-offset:1px; }
.pw-heading h1, .pw-editorHeader h2 { font-weight:600; }
.pw-advancedSummary:focus-visible { border-radius:6px; }
.pw-sectionIcon { width:18px; height:18px; border-radius:0; background:transparent; color:var(--dsw-alias-label-secondary); font-size:13px; }
.pw-subsectionTitle .pw-sectionIcon { width:18px; height:18px; font-size:12px; }
.pw-select { background:var(--dsw-alias-bg-base); }
.pw-btnAccent { border-color:var(--dsw-alias-brand-primary); color:var(--dsw-alias-brand-primary); }
.pw-btnAccent:hover:not(:disabled) { background:color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent); }
.pw-aiTitle { display:flex; align-items:center; gap:8px; }
.pw-aiMark { display:inline-flex; align-items:center; justify-content:center; height:18px; padding:0 5px; border:1px solid var(--dsw-alias-brand-primary); border-radius:4px; color:var(--dsw-alias-brand-primary); font-size:10px; line-height:1; font-weight:600; letter-spacing:.04em; }
.pw-aiBody { display:flex; flex-direction:column; gap:14px; }
.pw-aiProgress { display:flex; flex-direction:column; gap:10px; padding:12px; border:1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 32%, var(--dsw-alias-border-l1)); border-radius:10px; background:color-mix(in srgb, var(--dsw-alias-brand-primary) 6%, transparent); }
.pw-aiProgressTop { display:flex; flex-wrap:wrap; align-items:flex-start; justify-content:space-between; gap:6px 16px; }
.pw-aiProgressCopy { display:flex; flex-direction:column; gap:2px; min-width:0; flex:1 1 210px; }
.pw-aiProgressStage { color:var(--dsw-alias-label-primary); font-size:13px; line-height:20px; font-weight:500; }
.pw-aiProgressDetail { color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; font-variant-numeric:tabular-nums; }
.pw-aiElapsed { flex:none; color:var(--dsw-alias-label-secondary); font-size:12px; line-height:20px; font-variant-numeric:tabular-nums; white-space:nowrap; }
.pw-aiProgressTrack { position:relative; height:6px; overflow:hidden; border-radius:999px; background:color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, transparent); }
.pw-aiProgressBar { position:absolute; top:0; bottom:0; left:0; width:38%; min-width:48px; border-radius:inherit; background:var(--dsw-alias-brand-primary); animation:pw-aiProgressSlide 1.8s ease-in-out infinite; }
@keyframes pw-aiProgressSlide { from { transform:translateX(-110%); } to { transform:translateX(275%); } }
@media (prefers-reduced-motion: reduce) { .pw-aiProgressBar { left:31%; animation:none; opacity:.7; transform:none; } }
.pw-aiResponse { display:flex; flex-direction:column; gap:10px; min-width:0; }
.pw-thinking { width:100%; min-width:0; max-width:92%; border:1px solid var(--dsw-alias-border-l1); border-radius:10px; background:color-mix(in srgb, var(--dsw-alias-label-secondary) 6%, transparent); color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; }
.pw-aiResponse > .pw-thinking { max-width:100%; }
.pw-thinkingSummary { padding:8px 11px; cursor:pointer; color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; font-weight:500; overflow-wrap:anywhere; }
.pw-thinkingSummary:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:-2px; border-radius:8px; }
.pw-thinkingBody { max-height:320px; overflow:auto; min-width:0; padding:0 11px 10px; }
.pw-thinkingNote { margin:0 0 6px; color:var(--dsw-alias-label-secondary); font-size:11px; line-height:16px; }
.pw-modelOutput { min-width:0; max-height:280px; overflow:auto; padding:9px 11px; border:1px solid var(--dsw-alias-border-l1); border-radius:10px; background:var(--dsw-alias-bg-layer-1); }
.pw-modelOutputHead { display:flex; flex-wrap:wrap; align-items:baseline; gap:4px 10px; margin-bottom:6px; }
.pw-modelOutputTitle { color:var(--dsw-alias-label-primary); font-size:12px; line-height:18px; font-weight:600; }
.pw-modelOutputCount { color:var(--dsw-alias-label-secondary); font-size:11px; line-height:16px; }
.pw-aiDisplayIncomplete { margin:0; color:var(--dsw-alias-state-warn-primary); }
.pw-mdFallback { min-width:0; white-space:pre-wrap; overflow-wrap:anywhere; color:var(--dsw-alias-label-primary); font-size:13px; line-height:1.65; }
.pw-aiLead { margin:0; color:var(--dsw-alias-label-primary); font-size:13px; line-height:1.7; }
.pw-aiConfirm { display:flex; flex-direction:column; gap:12px; padding:12px; border:1px solid var(--dsw-alias-border-l1); border-radius:6px; background:transparent; }
.pw-aiIssues { display:flex; flex-direction:column; gap:6px; padding:10px 12px; border:1px solid var(--dsw-alias-border-l1); border-left:3px solid var(--dsw-alias-state-warn-primary); border-radius:6px; background:transparent; }
.pw-aiIssues p { margin:0; color:var(--dsw-alias-label-primary); font-size:12px; line-height:1.7; }
.pw-historyLayout { display:grid; grid-template-columns:minmax(160px, 220px) minmax(0, 1fr); gap:16px; align-items:start; }
.pw-historyList { display:flex; flex-direction:column; gap:6px; min-width:0; }
.pw-historyItem { display:flex; flex-direction:column; align-items:flex-start; gap:2px; width:100%; padding:8px 10px; box-sizing:border-box; border:1px solid var(--dsw-alias-border-l1); border-radius:6px; background:var(--dsw-alias-bg-base); color:inherit; font:inherit; text-align:left; cursor:pointer; }
.pw-historyItem:hover { background:var(--dsw-alias-bg-layer-2); }
.pw-historyItemActive { border-color:var(--dsw-alias-brand-primary); background:color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent); }
.pw-historyItem:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:2px; }
.pw-historyRevision { font-size:13px; line-height:20px; font-weight:600; }
.pw-historyTime { color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; }
.pw-historyDetail { display:flex; flex-direction:column; gap:12px; min-width:0; }
.pw-historyDetail h3 { margin:0; font-size:13px; line-height:20px; font-weight:600; }
.pw-historyCurrent { color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; }
.pw-historyDiff { display:flex; flex-direction:column; gap:12px; }
.pw-historyDiffRow { display:flex; flex-direction:column; gap:6px; padding-top:12px; border-top:1px solid var(--dsw-alias-border-l1); }
.pw-historyDiffRow:first-child { padding-top:0; border-top:0; }
.pw-historyDiffRow h4 { margin:0; font-size:13px; line-height:20px; font-weight:600; }
.pw-historyDiffCols { display:grid; grid-template-columns:repeat(2, minmax(0, 1fr)); gap:8px; }
.pw-historyDiffColumn { display:flex; flex-direction:column; gap:4px; min-width:0; }
.pw-historyDiffLabel { color:var(--dsw-alias-label-secondary); font-size:11px; line-height:16px; font-weight:600; }
.pw-historyValue { margin:0; padding:8px 10px; max-height:240px; overflow:auto; border:1px solid var(--dsw-alias-border-l1); border-radius:6px; background:var(--dsw-alias-bg-base); color:var(--dsw-alias-label-primary); font-family:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size:12px; line-height:1.6; white-space:pre-wrap; overflow-wrap:anywhere; }
.pw-historyEmpty { display:flex; flex-direction:column; gap:6px; padding:16px; border:1px dashed var(--dsw-alias-border-l2); border-radius:6px; color:var(--dsw-alias-label-secondary); font-size:12px; line-height:18px; }
.pw-historyEmpty strong { color:var(--dsw-alias-label-primary); font-size:13px; line-height:20px; font-weight:600; }
@media (max-width: 700px) { .pw-historyLayout { grid-template-columns:1fr; } .pw-historyDiffCols { grid-template-columns:1fr; } }
`
