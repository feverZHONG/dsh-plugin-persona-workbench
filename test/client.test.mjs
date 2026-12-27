import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
import {
  AVATAR_DATA_MAX,
  AVATAR_MAX_DIMENSION,
  AVATAR_DATA_PREFIX,
  AVATAR_PNG_DATA_PREFIX,
  CHARACTER_CARD_METADATA_MAX_BYTES,
  AI_STREAM_LINE_MAX_CHARS,
} from '../shared/contract.js'
import { EDGE_VOICES, canonicalVoiceRef, parseVoiceRef } from '../shared/voices.js'

let loaded
globalThis.window = {
  __ModuleLoader__: {
    load(definition) {
      loaded = definition
    },
  },
}
const clientSource = readFileSync(new URL('../client.js', import.meta.url), 'utf8')
eval(clientSource)

const hooks = {
  useEffect() {},
  useMemo() {},
  useRef(value) { return { current: value } },
  useState(initial) { return [typeof initial === 'function' ? initial() : initial, () => {}] },
  useReducer(reducer, initialArg, init) { return [init ? init(initialArg) : initialArg, () => {}] },
}
const module = loaded.factory(() => ({
  createElement(type, props, ...children) { return { type, props: props ?? {}, children } },
  ...hooks,
}))
const {
  locales,
  PERSONA_JSON_TEMPLATE,
  buildPersonaJsonTemplateDocument,
  buildAiImportPayload,
  buildAiAssistPayload,
  aiAssistBlankFields,
  aiAssistFieldBlank,
  aiFieldLimitIssues,
  aiAssistCurrentText,
  normalizeContextGroups,
  defaultContextGroups,
  estimateContextTokens,
  contextUsageSummary,
  sameDraft,
  mergeAiAssistSelection,
  parseAiResponse,
  mergeAiImportSource,
  aiDraftIssues,
  resolveDraftBaseline,
  validateDraft,
  dialogueError,
  relationshipNetworkError,
  parseProfileJson,
  parseProfileText,
  parseCharacterCardJsonText,
  parseCharacterCardPng,
  characterCardToImport,
  buildCharacterCard,
  insertCharacterCardPngText,
  stripCharacterCardPngChunks,
  dataUrlPngBytes,
  characterCardFileName,
  parseCardExampleDialogues,
  crc32,
  requestPersonaSpeech,
  personaNativeSpeechActive,
  personaNativeSpeechDetected,
  personaNativeSpeechSupportGetSnapshot,
  personaNativeSpeechGetSnapshot,
  personaNativeSpeechWatch,
  personaSpeechGetSnapshot,
  personaSpeechPlay,
  personaSpeechStartRequest,
  personaSpeechFinishRequest,
  personaSpeechStop,
  personaSpeechClose,
  normalizePersonaVoiceCatalog,
  personaVoiceLookup,
  personaVoiceRefLabel,
  personaVoiceCatalogLoad,
  personaVoiceCatalogGetSnapshot,
  personaVoiceCatalogStore,
  historyDraftFromEntry,
  historyDiff,
  personaOptionLabel,
  sessionPersona,
  clampAvatarView,
  avatarCropRect,
  avatarPreviewLayout,
  encodeAvatarWebp,
  avatarDragView,
  avatarZoomView,
  readAvatarDimensions,
  loadAvatarSource,
  normalizePayload,
  draftFromPersona,
  draftFromImportPreview,
  createWorkbenchStore,
  emptyAiProgress,
  normalizeAiProgress,
  formatAiElapsed,
  readAiProgressResponse,
  emptyAiDisplay,
  appendAiDisplay,
  displayFromAiResult,
  createAiDisplayBatcher,
  appendCappedText,
  textCodePointCount,
  stableRowKey,
  neutralizeMarkdownImages,
  aiOutputToMarkdown,
  markdownFenceFor,
  aiOutputLooksJson,
  AiMarkdown,
  AiThinkingBlock,
  AiRawOutput,
  AiResponsePanels,
  auditionDraftPayload,
  auditionDraftReady,
  auditionDraftMatches,
  auditionReducer,
  emptyAuditionState,
  readAuditionResponse,
  compareReducer,
  emptyCompareState,
  assignCompareSlots,
  compareDraftKey,
  compareDraftsDiffer,
  compareOutcome,
  compareReveal,
  addCompareTally,
  compareMessagePayload,
  AuditionPanel,
  PersonaHeader,
  PersonaListPane,
  ImportPreviewPanel,
  AiImportPanel,
  AiAssistPanel,
  PersonaEditorPanel,
  canShowPluginDetailEntry,
  openPersonaWorkbenchPanel,
  PersonaPluginDetailEntry,
  PLUGIN_SHORTCUT_ID,
  normalizeAiModelRef,
  readAiModelPreference,
  writeAiModelPreference,
  normalizeAiModelCatalog,
  aiModelOptionValue,
  parseAiModelOptionValue,
  aiModelInCatalog,
  aiModelDisplayName,
  aiModelRequestSelection,
} = module.__test

const localeKeys = Object.keys(locales.zh).sort()
assert.deepEqual(Object.keys(locales.en).sort(), localeKeys, 'zh and en dictionaries have the same keys')
for (const key of localeKeys) {
  assert.equal(typeof locales.zh[key], 'string', `zh dictionary value is text: ${key}`)
  assert.equal(typeof locales.en[key], 'string', `en dictionary value is text: ${key}`)
  assert.ok(locales.zh[key].trim().length > 0, `zh dictionary value is not empty: ${key}`)
  assert.ok(locales.en[key].trim().length > 0, `en dictionary value is not empty: ${key}`)
  assert.equal(/\p{Script=Han}/u.test(locales.en[key]), false, `en dictionary value is translated: ${key}`)
  const placeholders = text => [...text.matchAll(/\{([A-Za-z0-9_]+)\}/g)].map(match => match[1]).sort()
  assert.deepEqual(placeholders(locales.en[key]), placeholders(locales.zh[key]), `dictionary placeholders match: ${key}`)
}
assert.equal(locales.zh['language.label'], '语言')
assert.equal(locales.en['language.label'], 'Language')

const template = parseProfileJson(JSON.stringify(PERSONA_JSON_TEMPLATE))
assert.equal(template.draft.name, 'Lia')
assert.equal(template.draft.origin, 'Example Work')
assert.equal(template.draft.userAddress, 'you')
assert.equal(template.draft.relationship, 'friend')
assert.equal(template.draft.gender, 'undisclosed')
assert.equal(template.draft.species, 'human')
assert.equal(template.draft.title, 'Keeper of Stories')
assert.equal(template.draft.aliases, 'Lia, Little Star')
assert.ok(template.draft.appearance.length > 0)
assert.deepEqual(template.draft.birthday, { year: '1995', month: '04', day: '23' })
assert.ok(template.draft.personalitySurface.length > 0)
assert.ok(template.draft.personalityCore.length > 0)
assert.ok(template.draft.abilities.length > 0)
assert.ok(template.draft.weaknesses.length > 0)
assert.ok(template.draft.likes.length > 0)
assert.ok(template.draft.dislikes.length > 0)
assert.ok(template.draft.background.length > 0)
assert.ok(template.draft.speechStyle.length > 0)
assert.ok(template.draft.catchphrases.length > 0)
assert.equal(template.draft.voice, 'dsh:stella')
assert.equal(template.draft.emotionFeedback.happy.mild, 'Smiles and shares the moment.')
assert.equal(template.draft.emotionFeedback.happy.strong, 'Gets noticeably excited.')
assert.equal(template.draft.emotionFeedback.happy.extreme, 'Talks about it for hours.')
for (const emotion of ['happy', 'sad', 'angry', 'fear', 'jealous', 'nervous']) {
  for (const tier of ['mild', 'strong', 'extreme']) {
    assert.ok(template.draft.emotionFeedback[emotion][tier].trim().length > 0, `${emotion}.${tier}`)
  }
}
assert.ok(template.draft.emotionFeedback.note.length > 0)
assert.equal(template.draft.relationships.length, 1)
assert.equal(template.draft.relationships[0].alias, 'Al')
assert.equal(template.draft.tagsText, 'example, friendly')
assert.equal(template.draft.dialogues.length, 1)
assert.ok(template.draft.prompt.length > 0)
assert.ok(template.draft.avatar.startsWith('data:image/png;base64,'))
assert.deepEqual(template.draft.contextGroups, defaultContextGroups())
assert.ok(template.filledFields.includes('tagsText'))
assert.ok(template.filledFields.includes('birthday'))
assert.ok(template.filledFields.includes('emotionFeedback'))
assert.ok(template.filledFields.includes('relationships'))
assert.ok(template.filledFields.includes('avatar'))
assert.ok(template.filledFields.includes('voice'))
assert.ok(template.filledFields.includes('contextGroups'))

function assertNoBlankTemplateValues(value, keyPath) {
  if (typeof value === 'string') {
    assert.ok(value.trim().length > 0, `${keyPath} must contain an example value`)
  } else if (Array.isArray(value)) {
    assert.ok(value.length > 0, `${keyPath} must contain an example item`)
    value.forEach((item, index) => assertNoBlankTemplateValues(item, `${keyPath}[${index}]`))
  } else if (value !== null && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      assertNoBlankTemplateValues(item, `${keyPath}.${key}`)
    }
  }
}
assertNoBlankTemplateValues(PERSONA_JSON_TEMPLATE, 'PERSONA_JSON_TEMPLATE')

function templateTranslate(locale, key, values = {}) {
  const text = locale[key]
  assert.equal(typeof text, 'string', `missing locale key: ${key}`)
  return text.replace(/\{([A-Za-z0-9_]+)\}/g, (match, name) =>
    Object.prototype.hasOwnProperty.call(values, name) ? String(values[name]) : match)
}
const templateZh = templateTranslate(locales.zh, 'jsonTemplate.guideKey')
const templateEn = templateTranslate(locales.en, 'jsonTemplate.guideKey')
assert.equal(templateZh, '_说明')
assert.equal(templateEn, '_Notes')
const templateZhDocument = buildPersonaJsonTemplateDocument((key, values) => templateTranslate(locales.zh, key, values))
const templateEnDocument = buildPersonaJsonTemplateDocument((key, values) => templateTranslate(locales.en, key, values))
assert.deepEqual(Object.keys(templateZhDocument).filter(key => key !== templateZh), Object.keys(PERSONA_JSON_TEMPLATE))
assert.deepEqual(Object.keys(templateEnDocument).filter(key => key !== templateEn), Object.keys(PERSONA_JSON_TEMPLATE))
assert.equal(templateZhDocument[templateZh].length, 3)
assert.equal(templateEnDocument[templateEn].length, 3)
assertNoBlankTemplateValues(templateZhDocument, 'PERSONA_JSON_TEMPLATE_ZH')
assertNoBlankTemplateValues(templateEnDocument, 'PERSONA_JSON_TEMPLATE_EN')
assert.equal(/[\u4e00-\u9fff]/.test(JSON.stringify(templateEnDocument)), false)
assert.equal(JSON.stringify(templateEnDocument).includes('PERSONA_JSON_TEMPLATE'), false)
for (const note of templateZhDocument[templateZh]) assert.equal(/[\u4e00-\u9fff]/.test(note), true)
for (const note of templateEnDocument[templateEn]) assert.equal(/[\u4e00-\u9fff]/.test(note), false)
const zhTemplate = parseProfileJson(JSON.stringify(templateZhDocument))
assert.equal(zhTemplate.draft.name, '莉娅')
assert.equal(zhTemplate.draft.origin, '星海档案')
assert.equal(zhTemplate.draft.gender, 'female')
assert.equal(zhTemplate.draft.relationship, 'friend')
assert.equal(zhTemplate.draft.voice, 'dsh:stella')
assert.equal(zhTemplate.draft.tagsText, '示例, 友好')
assert.equal(zhTemplate.draft.emotionFeedback.happy.mild, '微笑回应')
assert.equal(zhTemplate.draft.emotionFeedback.note, '情绪强烈时，她通常先变安静或更严谨。')
for (const field of ['identity', 'species', 'title', 'aliases', 'appearance', 'personalitySurface', 'personalityCore',
  'abilities', 'weaknesses', 'likes', 'dislikes', 'background', 'speechStyle', 'catchphrases', 'prompt']) {
  assert.equal(/[\u4e00-\u9fff]/.test(zhTemplate.draft[field]), true, `${field} should use the Chinese example`)
}
assert.equal(zhTemplate.draft.avatar, template.draft.avatar)
assert.deepEqual(zhTemplate.draft.contextGroups, defaultContextGroups())
assert.equal(JSON.stringify(templateZhDocument).includes('Lia'), false)
assert.equal(JSON.stringify(templateZhDocument).includes('Warm, playful'), false)
assert.equal(clientSource.includes('buildPersonaJsonTemplateDocument(t)'), true)

assert.equal(clientSource.includes('function AutoTextarea'), true)
assert.equal(clientSource.includes('min-height:40px'), true)
assert.equal(clientSource.includes('datalist'), false)
assert.equal(clientSource.includes('IMPORT_MAX_BYTES'), false)
assert.equal(clientSource.includes('MAX_IMPORT_BYTES'), true)

const aiPayload = buildAiImportPayload('  角色资料  ', key => key)
const aiShape = JSON.parse(aiPayload.schema)
assert.equal(aiPayload.source, '角色资料')
assert.deepEqual(Object.keys(aiShape), Object.keys(PERSONA_JSON_TEMPLATE).filter(key => key !== 'contextGroups'))
assert.equal('contextGroups' in aiShape, false)
assert.equal(aiPayload.schema.includes('contextGroups'), false)
assert.equal(aiShape.name, '')
assert.equal(aiShape.origin, '')
assert.equal(aiShape.aliases, '')
assert.equal(aiShape.avatar, '')
assert.equal(aiShape.voice, '')
assert.equal(aiShape.background, '')
assert.equal(aiShape.personalityCore, '')
assert.deepEqual(aiShape.birthday, { year: '', month: '', day: '' })
assert.deepEqual(aiShape.emotionFeedback.happy, { mild: '', strong: '', extreme: '' })
assert.equal(aiShape.emotionFeedback.note, '')
assert.deepEqual(aiShape.relationships, [{ name: '', alias: '', relation: '', detail: '' }])
assert.deepEqual(aiShape.dialogues, [{ question: '', answer: '' }])
assert.deepEqual(aiShape.tags, [])
assert.equal(aiPayload.schema.includes('Lia'), false)
assert.equal(aiPayload.schema.includes('INTJ'), false)
assert.equal(aiPayload.schema.includes('Alex'), false)
assert.equal(aiPayload.guide.includes('name: workbench.nameLabel'), true)
assert.equal(aiPayload.guide.includes('origin: workbench.originLabel (max 160 chars) (only when explicitly stated in the source)'), true)
assert.equal(aiPayload.guide.includes('(required) (max 80 chars)'), true)
assert.equal(aiPayload.guide.includes('(catch-all ONLY for persona-relevant details not captured by another field; do not repeat dedicated-field content)'), true)
assert.equal(aiPayload.guide.includes('tags: workbench.tagsLabel'), true)
assert.equal(aiPayload.guide.includes('tags: max 10 items'), true)
assert.equal(aiPayload.guide.includes('species: workbench.speciesLabel'), true)
assert.equal(aiPayload.guide.includes('aliases: workbench.aliasesLabel'), true)
assert.equal(aiPayload.guide.includes('personalitySurface: workbench.personalitySurfaceLabel'), true)
assert.equal(aiPayload.guide.includes('catchphrases: workbench.catchphrasesLabel'), true)
assert.equal(aiPayload.guide.includes('voice: workbench.voiceLabel'), true)
assert.equal(aiPayload.guide.includes('contextGroups'), false)
for (const removed of ['description', 'characterType', 'deviceAddress', 'greeting', 'zodiac', 'mbti']) {
  assert.equal(removed in aiShape, false, removed)
  assert.equal(aiPayload.guide.includes(`${removed}:`), false, removed)
}
assert.equal(aiPayload.guide.includes('emotionFeedback.happy/sad/angry/fear/jealous/nervous'), true)

assert.deepEqual(mergeAiImportSource('', ['A', ' B ', '']), { source: 'A\n\nB', tooLong: false })
assert.deepEqual(mergeAiImportSource('Existing\n\n', ['A']), { source: 'Existing\n\nA', tooLong: false })
assert.equal(mergeAiImportSource('', ['', '   ']), null)
assert.equal(mergeAiImportSource('', ['x'.repeat(20_000)]).tooLong, false)
assert.equal(mergeAiImportSource('', ['x'.repeat(20_001)]).tooLong, true)

const issueT = (key, values) => values === undefined ? key : `${key}:${JSON.stringify(values)}`
assert.deepEqual(aiDraftIssues(template.draft, issueT), [])
const invalidAiDraft = {
  ...template.draft,
  name: '',
  background: 'x'.repeat(8_001),
}
const aiIssues = aiDraftIssues(invalidAiDraft, issueT)
assert.equal(aiIssues.length, 2)
assert.equal(aiIssues[0].startsWith('workbench.aiMissingRequired:'), true)
assert.equal(aiIssues[1].startsWith('workbench.aiLimitsExceeded:'), true)
const characterAiIssues = aiDraftIssues({
  ...template.draft,
  abilities: 'x'.repeat(1_601),
}, issueT)
assert.equal(characterAiIssues.length, 1)
assert.equal(characterAiIssues[0].startsWith('workbench.aiLimitsExceeded:'), true)

const assistBlankDraft = {
  ...template.draft,
  name: '',
  prompt: '',
  identity: '',
  appearance: '',
  gender: 'undisclosed',
  relationships: [],
  dialogues: [],
  tagsText: '',
}
assert.equal(aiAssistFieldBlank(template.draft, 'appearance'), false)
assert.equal(aiAssistFieldBlank(assistBlankDraft, 'appearance'), true)
assert.equal(aiAssistFieldBlank(template.draft, 'gender'), true)
assert.equal(aiAssistFieldBlank({ ...template.draft, gender: 'female' }, 'gender'), false)
assert.equal(aiAssistFieldBlank({ ...template.draft, relationships: [] }, 'relationships'), true)
assert.equal(aiAssistFieldBlank(template.draft, 'relationships'), false)
assert.deepEqual(
  aiAssistBlankFields(assistBlankDraft),
  ['name', 'prompt', 'appearance', 'gender', 'identity', 'relationships', 'dialogues', 'tagsText'],
)
assert.equal(aiAssistCurrentText(template.draft, 'birthday'), '1995-04-23')
assert.equal(aiAssistCurrentText(assistBlankDraft, 'appearance'), '')
assert.equal(aiAssistCurrentText(template.draft, 'appearance'), template.draft.appearance)

const assistPayload = buildAiAssistPayload(
  {
    ...assistBlankDraft,
    avatar: 'data:image/png;base64,AAAA',
    voice: 'stella',
    favorite: true,
  },
  ['appearance', 'relationships', 'tagsText'],
  'fill',
  '  Keep it grounded.  ',
  key => key,
)
assert.equal(assistPayload.mode, 'fill')
assert.deepEqual(assistPayload.fields, ['appearance', 'relationships', 'tagsText'])
assert.equal(assistPayload.instruction, 'Keep it grounded.')
const assistShape = JSON.parse(assistPayload.schema)
assert.deepEqual(Object.keys(assistShape), ['appearance', 'relationships', 'tags'])
assert.equal(assistShape.appearance, '')
assert.deepEqual(assistShape.relationships, [{ name: '', alias: '', relation: '', detail: '' }])
assert.deepEqual(assistShape.tags, [])
assert.equal(assistPayload.guide.includes('appearance: workbench.appearanceLabel (max 1600 chars)'), true)
assert.equal(assistPayload.guide.includes('relationships[].name/alias/relation/detail'), true)
assert.equal(assistPayload.guide.includes('relationships: max 20 items'), true)
assert.equal(assistPayload.guide.includes('tags: workbench.tagsLabel'), true)
assert.equal(assistPayload.guide.includes('tags: max 10 items'), true)
assert.equal(assistPayload.draft.avatar, undefined)
assert.equal(assistPayload.draft.voice, undefined)
assert.equal(assistPayload.draft.favorite, undefined)
assert.equal(assistPayload.draft.userAddress, 'you')
assert.equal(assistPayload.draft.species, 'human')

const assistSuggestion = parseAiResponse(JSON.stringify({
  appearance: 'New appearance.',
  relationships: [{ name: 'Nova', alias: 'N', relation: 'friend', detail: 'New friend.' }],
  tags: ['tag-one', 'tag-two'],
}), 'ai-assist-empty')
assert.equal(assistSuggestion.draft.appearance, 'New appearance.')
assert.equal(assistSuggestion.filledFields.includes('tagsText'), true)
assert.throws(() => parseAiResponse('{}', 'ai-assist-empty'), error => error.code === 'ai-assist-empty')
assert.throws(() => parseAiResponse('not JSON', 'ai-assist-empty'), error => error.code === 'ai-invalid-output')
const mergedAssist = mergeAiAssistSelection(template.draft, assistSuggestion.draft, {
  appearance: true,
  relationships: false,
  tagsText: true,
})
assert.equal(mergedAssist.appearance, 'New appearance.')
assert.deepEqual(mergedAssist.relationships, template.draft.relationships)
assert.notEqual(mergedAssist.relationships, template.draft.relationships)
assert.equal(mergedAssist.tagsText, 'tag-one, tag-two')
assert.equal(mergedAssist.personalitySurface, template.draft.personalitySurface)
assert.equal(template.draft.appearance === 'New appearance.', false)

const overlongAssistDraft = { ...template.draft, appearance: 'x'.repeat(1_601) }
const assistFieldIssues = aiFieldLimitIssues(overlongAssistDraft, ['appearance'], issueT)
assert.equal(assistFieldIssues.length, 1)
assert.equal(assistFieldIssues[0].startsWith('workbench.aiLimitsExceeded:'), true)
assert.deepEqual(aiFieldLimitIssues(overlongAssistDraft, ['name'], issueT), [])
assert.deepEqual(aiFieldLimitIssues(overlongAssistDraft, [], issueT), [])

assert.deepEqual(normalizeContextGroups({ appearance: false, identity: false, unknown: false }), {
  ...defaultContextGroups(),
  appearance: false,
  identity: false,
})
assert.equal(estimateContextTokens('12345678'), 3)
assert.equal(estimateContextTokens('你好'), 2)
assert.equal(estimateContextTokens('你好，世界'), 3)
assert.equal(estimateContextTokens('你好 world'), 3)
assert.equal(estimateContextTokens('  \n\t '), 0)
assert.equal(estimateContextTokens(''), 0)
const groupedPersona = parseProfileJson(JSON.stringify({
  name: 'Grouped',
  userAddress: 'you',
  prompt: 'Prompt.',
  contextGroups: { appearance: false, identity: false, unknown: false },
}))
assert.equal(groupedPersona.draft.contextGroups.appearance, false)
assert.equal(groupedPersona.draft.contextGroups.identity, false)
assert.equal(groupedPersona.draft.contextGroups.personality, true)
assert.equal('unknown' in groupedPersona.draft.contextGroups, false)
assert.equal(groupedPersona.filledFields.includes('contextGroups'), true)
const groupedPreview = draftFromImportPreview({
  draft: groupedPersona.draft,
  included: { contextGroups: true },
})
assert.equal(groupedPreview.contextGroups.appearance, false)
assert.equal(groupedPreview.contextGroups.personality, true)
const groupsChangedDraft = {
  ...template.draft,
  contextGroups: { ...template.draft.contextGroups, appearance: false },
}
assert.equal(sameDraft(groupsChangedDraft, template.draft), false)
assert.equal(resolveDraftBaseline(groupsChangedDraft, template.draft, template.draft).clean, false)
const usageDraft = {
  ...template.draft,
  appearance: 'x'.repeat(1_600),
  background: 'b'.repeat(6_400),
  contextGroups: { ...template.draft.contextGroups, appearance: false },
}
const contextUsage = contextUsageSummary(usageDraft, '1234567😀', key => key)
assert.equal(contextUsage.characters, 8)
assert.equal(contextUsage.tokens, 3)
assert.equal(contextUsage.activeGroups, 12)
assert.equal(contextUsage.totalGroups, 13)
assert.equal(contextUsage.nearLimit.some(row => row.field === 'background'), true)
assert.equal(contextUsage.nearLimit.some(row => row.field === 'appearance'), false)
assert.equal(contextUsage.largest[0].field, 'background')
assert.equal(locales.en['workbench.previewListSeparator'], ', ')
assert.equal(locales.zh['workbench.previewListSeparator'], '、')
assert.match(locales.en['workbench.previewHint'], /does not save or apply/)
assert.match(locales.zh['workbench.previewHint'], /不会保存或应用/)
assert.match(locales.en['workbench.previewTokenHint'], /Counts include/)
assert.match(locales.en['workbench.previewUsage'], /groups enabled/)

const selectedPreview = draftFromImportPreview({
  draft: { ...template.draft, relationship: 'other', blockEmoji: true },
  included: {
    name: true,
    tagsText: true,
    relationship: false,
    prompt: false,
    blockEmoji: true,
  },
})
assert.equal(selectedPreview.name, 'Lia')
assert.equal(selectedPreview.tagsText, 'example, friendly')
assert.equal(selectedPreview.relationship, '')
assert.equal(selectedPreview.prompt, '')
assert.equal(selectedPreview.blockEmoji, true)
assert.equal(selectedPreview.gender, 'undisclosed')

const storyPreview = draftFromImportPreview({
  draft: {
    ...template.draft,
    birthday: { year: '1995', month: '04', day: '23' },
    emotionFeedback: {
      ...template.draft.emotionFeedback,
      happy: { mild: 'Hums.', strong: '', extreme: '' },
      note: 'Preview note.',
    },
    relationships: [{ name: 'Alex', alias: 'Al', relation: 'friend', detail: 'Travel companion.' }],
  },
  included: { birthday: true, emotionFeedback: true, relationships: true },
})
assert.deepEqual(storyPreview.birthday, { year: '1995', month: '04', day: '23' })
assert.equal(storyPreview.emotionFeedback.happy.mild, 'Hums.')
assert.equal(storyPreview.emotionFeedback.note, 'Preview note.')
assert.deepEqual(storyPreview.relationships, [{ name: 'Alex', alias: 'Al', relation: 'friend', detail: 'Travel companion.' }])

const cardV2Value = {
  spec: 'chara_card_v2',
  spec_version: '2.0',
  data: {
    name: 'Card Knight',
    description: 'A wandering knight.',
    personality: 'Stoic and kind.',
    scenario: 'A ruined kingdom.',
    first_mes: 'Well met.',
    mes_example: '<START>\n{{user}}: Who are you?\n{{char}}: A knight.',
    creator_notes: 'Author notes.',
    system_prompt: 'Stay in character.',
    post_history_instructions: 'Remain active.',
    tags: ['knight', 'kind'],
  },
}
const cardV2 = parseCharacterCardJsonText(JSON.stringify(cardV2Value))
assert.equal(cardV2.spec, 'chara_card_v2')
const mappedCard = characterCardToImport(cardV2)
assert.equal(mappedCard.draft.name, 'Card Knight')
assert.equal(mappedCard.draft.prompt, 'A wandering knight.\n\nStay in character.')
assert.equal(mappedCard.draft.personalityCore, 'Stoic and kind.')
assert.equal(mappedCard.draft.background, 'A ruined kingdom.')
assert.deepEqual(mappedCard.draft.dialogues, [{ question: 'Who are you?', answer: 'A knight.' }])
assert.equal(mappedCard.draft.tagsText, 'knight, kind')
assert.equal(mappedCard.draft.contextGroups.appearance, true)
assert.deepEqual(mappedCard.preservedFields, ['first_mes', 'creator_notes', 'post_history_instructions'])
assert.equal(mappedCard.preservationIssue, null)
assert.equal(mappedCard.cardCarry.spec, 'chara_card_v2')
assert.equal(mappedCard.cardCarry.specVersion, '2.0')
assert.deepEqual(mappedCard.cardCarry.data, {
  first_mes: 'Well met.',
  creator_notes: 'Author notes.',
  post_history_instructions: 'Remain active.',
})
assert.deepEqual(mappedCard.cardCarry.root, {})
assert.equal(Object.prototype.hasOwnProperty.call(mappedCard.cardCarry.data, 'description'), false)
assert.equal(parseCharacterCardJsonText(JSON.stringify({
  name: 'V1 Card',
  description: 'Old style card.',
  personality: 'Kind.',
  scenario: 'A town.',
  first_mes: 'Hello.',
  mes_example: '',
})).spec, 'chara_card_v1')
assert.equal(parseCharacterCardJsonText(JSON.stringify({ name: 'Lia', prompt: 'Not a card.' })), null)
assert.equal(parseCharacterCardJsonText('not JSON'), null)
assert.deepEqual(
  parseCardExampleDialogues('<START>\n{{user}}: Hello\n{{char}}: Hi\n<START>\n{{user}}: Bye\n{{char}}: Farewell'),
  [{ question: 'Hello', answer: 'Hi' }, { question: 'Bye', answer: 'Farewell' }],
)
assert.deepEqual(
  parseCardExampleDialogues('<START>\n- **{{user}}**: Hello\n- **{{char}}**: Hi'),
  [{ question: 'Hello', answer: 'Hi' }],
)
assert.equal(characterCardFileName('A/B:C*D?', 'json'), 'A_B_C_D_.json')
assert.equal(characterCardFileName('  ', 'png'), 'persona.png')
assert.equal(crc32(new TextEncoder().encode('IEND')), 0xae426082)

const sourcePng = new Uint8Array(Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGBgAAAABQABpfZFQAAAAABJRU5ErkJggg==',
  'base64',
))
const sourcePngDataUrl = `data:image/png;base64,${Buffer.from(sourcePng).toString('base64')}`
assert.equal(template.draft.avatar, sourcePngDataUrl)
assert.deepEqual(dataUrlPngBytes(template.draft.avatar), sourcePng)
const exportedCard = buildCharacterCard(template.draft)
assert.equal(exportedCard.spec, 'chara_card_v2')
assert.equal(exportedCard.data.description.includes('Appearance:'), true)
assert.equal(exportedCard.data.description.includes('Source: Example Work'), true)
assert.equal(exportedCard.data.description.includes('Relationship network:'), true)
assert.equal(exportedCard.data.description.includes('Emotional feedback:'), true)
assert.equal(exportedCard.data.personality.includes('Surface personality:'), true)
assert.equal(exportedCard.data.personality.includes('Core personality:'), true)
assert.equal(exportedCard.data.scenario, template.draft.background)
assert.equal(exportedCard.data.system_prompt, template.draft.prompt)
assert.equal(exportedCard.data.first_mes, '')
assert.equal(exportedCard.data.mes_example.startsWith('<START>\n{{user}}:'), true)
assert.deepEqual(exportedCard.data.tags, ['example', 'friendly'])
assert.equal(exportedCard.data.extensions['dsh-persona-workbench'].persona.prompt, template.draft.prompt)
assert.equal(exportedCard.data.extensions['dsh-persona-workbench'].version, 4)
assert.equal(exportedCard.data.extensions['dsh-persona-workbench'].persona.origin, 'Example Work')
assert.deepEqual(
  exportedCard.data.extensions['dsh-persona-workbench'].persona.contextGroups,
  template.draft.contextGroups,
)
assert.equal(exportedCard.name, template.draft.name)
assert.equal(exportedCard.description, exportedCard.data.description)
const roundTripCard = characterCardToImport(exportedCard)
assert.deepEqual(roundTripCard.draft, template.draft)
const cardWithAvatar = buildCharacterCard({ ...template.draft, avatar: sourcePngDataUrl })
assert.equal(characterCardToImport(cardWithAvatar).draft.avatar, sourcePngDataUrl)
const originalPlaceholderCard = parseCharacterCardJsonText(JSON.stringify({
  spec: 'chara_card_v2',
  data: { name: 'Placeholder', system_prompt: '{{original}} Keep style.' },
}))
assert.equal(characterCardToImport(originalPlaceholderCard).draft.prompt, 'Keep style.')

const pngCard = buildCharacterCard(template.draft, { includeAvatar: false })
assert.equal(pngCard.data.extensions['dsh-persona-workbench'].persona.avatar, undefined)
assert.equal(characterCardToImport(pngCard, { avatarDataUrl: sourcePngDataUrl }).draft.avatar, sourcePngDataUrl)
const pngWithCard = insertCharacterCardPngText(sourcePng, exportedCard)
const parsedPng = await parseCharacterCardPng(pngWithCard)
assert.equal(parsedPng.spec, 'chara_card_v2')
assert.equal(parsedPng.data.name, template.draft.name)
assert.deepEqual(stripCharacterCardPngChunks(pngWithCard), sourcePng)
const replacementCard = buildCharacterCard({ ...template.draft, name: 'Second Card' })
const pngWithSecondCard = insertCharacterCardPngText(pngWithCard, replacementCard)
assert.equal((await parseCharacterCardPng(pngWithSecondCard)).data.name, 'Second Card')
assert.deepEqual(stripCharacterCardPngChunks(pngWithSecondCard), sourcePng)
assert.equal(dataUrlPngBytes('data:image/png;base64,AAAA'), null)
await assert.rejects(parseCharacterCardPng(sourcePng), error => error.code === 'character-card-invalid')
assert.throws(
  () => parseCharacterCardJsonText(JSON.stringify({ spec: 'chara_card_v2', data: [] })),
  error => error.code === 'character-card-invalid',
)

// v2.11.0 lossless carry: unmapped fields survive import -> export verbatim.
assert.equal(roundTripCard.cardCarry, null)
assert.deepEqual(roundTripCard.preservedFields, [])

const richCardSource = {
  spec: 'chara_card_v2',
  spec_version: '2.0',
  root_extra: { keep: 'CANARY-ROOT' },
  data: {
    name: 'Carry Knight',
    description: 'A wandering knight.',
    personality: 'Stoic and kind.',
    scenario: 'A ruined kingdom.',
    first_mes: 'CANARY-FIRST',
    mes_example: '',
    system_prompt: 'Stay in character.',
    post_history_instructions: 'CANARY-POST',
    alternate_greetings: ['CANARY-ALT'],
    creator: 'Author',
    character_version: '1.2',
    creator_notes: 'CANARY-NOTES',
    tags: ['knight'],
    character_book: { name: 'CANARY-BOOK', entries: [{ keys: ['k'], content: 'CANARY-ENTRY' }] },
    unknown_field: { nested: [1, 'CANARY-UNKNOWN'] },
    extensions: { 'third-party': { keep: 'CANARY-EXT' } },
  },
}
const richCard = parseCharacterCardJsonText(JSON.stringify(richCardSource))
const richImport = characterCardToImport(richCard)
assert.equal(richImport.draft.name, 'Carry Knight')
assert.equal(richImport.draft.cardCarry, null)
assert.equal(richImport.preservationIssue, null)
assert.deepEqual(richImport.preservedFields, [
  'first_mes', 'post_history_instructions', 'alternate_greetings', 'creator',
  'character_version', 'creator_notes', 'character_book', 'unknown_field',
  'extensions.third-party', 'root.root_extra',
])
assert.deepEqual(richImport.cardCarry.root, { root_extra: { keep: 'CANARY-ROOT' } })
assert.deepEqual(richImport.cardCarry.data.first_mes, 'CANARY-FIRST')
assert.deepEqual(richImport.cardCarry.data.extensions, { 'third-party': { keep: 'CANARY-EXT' } })
assert.equal(Object.prototype.hasOwnProperty.call(richImport.cardCarry.data, 'description'), false)
assert.equal(Object.prototype.hasOwnProperty.call(richImport.cardCarry.data, 'extensions'), true)
const richExport = buildCharacterCard({ ...richImport.draft, cardCarry: richImport.cardCarry })
assert.equal(richExport.spec, 'chara_card_v2')
assert.equal(richExport.data.first_mes, 'CANARY-FIRST')
assert.equal(richExport.first_mes, 'CANARY-FIRST')
assert.deepEqual(richExport.data.alternate_greetings, ['CANARY-ALT'])
assert.equal(richExport.data.creator_notes, 'CANARY-NOTES')
assert.equal(richExport.data.creator, 'Author')
assert.equal(richExport.data.character_version, '1.2')
assert.deepEqual(richExport.data.character_book, richCardSource.data.character_book)
assert.deepEqual(richExport.data.unknown_field, richCardSource.data.unknown_field)
assert.deepEqual(richExport.data.extensions['third-party'], { keep: 'CANARY-EXT' })
assert.equal(richExport.data.extensions['dsh-persona-workbench'].version, 4)
assert.deepEqual(richExport.root_extra, { keep: 'CANARY-ROOT' })
assert.equal(richExport.data.system_prompt, richImport.draft.prompt)
assert.equal(richExport.data.description.includes('A wandering knight.'), false)
assert.equal(richExport.data.description.includes('CANARY-FIRST'), false)
const richReimport = characterCardToImport(richExport)
assert.deepEqual(richReimport.cardCarry, richImport.cardCarry)
assert.deepEqual([...richReimport.preservedFields].sort(), [...richImport.preservedFields].sort())
assert.deepEqual(
  buildCharacterCard({ ...richReimport.draft, cardCarry: richReimport.cardCarry }),
  richExport,
)
const richEdited = buildCharacterCard({
  ...richImport.draft,
  cardCarry: richImport.cardCarry,
  personalityCore: 'Changed core.',
})
assert.equal(richEdited.data.personality.includes('Changed core.'), true)
assert.equal(richEdited.data.first_mes, 'CANARY-FIRST')

const v3Source = {
  spec: 'chara_card_v3',
  spec_version: '3.0',
  data: {
    name: 'V3 Card',
    description: 'V3 description.',
    first_mes: 'CANARY-V3-FIRST',
    group_only_greetings: ['CANARY-GROUP'],
    assets: [{ type: 'icon', uri: 'data:image/png;base64,AAAA', name: 'icon', ext: 'png' }],
    nickname: 'CANARY-NICK',
    extensions: { 'other-tool': { flag: true } },
  },
}
const v3Import = characterCardToImport(parseCharacterCardJsonText(JSON.stringify(v3Source)))
assert.equal(v3Import.cardCarry.spec, 'chara_card_v3')
assert.deepEqual(v3Import.preservedFields, [
  'first_mes', 'group_only_greetings', 'assets', 'nickname', 'extensions.other-tool',
])
const v3Export = buildCharacterCard({ ...v3Import.draft, cardCarry: v3Import.cardCarry })
assert.equal(v3Export.spec, 'chara_card_v3')
assert.equal(v3Export.spec_version, '3.0')
assert.equal(Object.prototype.hasOwnProperty.call(v3Export, 'name'), false)
assert.deepEqual(v3Export.data.assets, v3Source.data.assets)
assert.deepEqual(v3Export.data.group_only_greetings, ['CANARY-GROUP'])
assert.equal(v3Export.data.nickname, 'CANARY-NICK')
assert.equal(v3Export.data.extensions['dsh-persona-workbench'].version, 4)
assert.deepEqual(characterCardToImport(v3Export).cardCarry, v3Import.cardCarry)
const v3Png = insertCharacterCardPngText(sourcePng, v3Export)
const v3ParsedPng = await parseCharacterCardPng(v3Png)
assert.equal(v3ParsedPng.spec, 'chara_card_v3')
assert.deepEqual(v3ParsedPng.data.assets, v3Source.data.assets)
assert.deepEqual(stripCharacterCardPngChunks(v3Png), sourcePng)

const v1Import = characterCardToImport(parseCharacterCardJsonText(JSON.stringify({
  name: 'V1 Carry', description: 'Old style.', personality: 'Kind.', scenario: 'A town.',
  first_mes: 'CANARY-V1', mes_example: '',
})))
assert.equal(v1Import.cardSpec, 'chara_card_v1')
assert.equal(v1Import.cardCarry.spec, 'chara_card_v2')
assert.deepEqual(v1Import.preservedFields, ['first_mes'])
const v1Export = buildCharacterCard({ ...v1Import.draft, cardCarry: v1Import.cardCarry })
assert.equal(v1Export.spec, 'chara_card_v2')
assert.equal(v1Export.data.first_mes, 'CANARY-V1')
assert.equal(v1Export.first_mes, 'CANARY-V1')

// Oversized and too-deep remainders stay importable as mapped fields only.
const oversizedImport = characterCardToImport(parseCharacterCardJsonText(JSON.stringify({
  spec: 'chara_card_v2',
  data: { name: 'Big Card', description: 'x', unknown_blob: 'x'.repeat(2 * 1024 * 1024 + 16) },
})))
assert.equal(oversizedImport.cardCarry, null)
assert.equal(oversizedImport.preservationIssue, 'card-carry-too-large')
assert.deepEqual(oversizedImport.preservedFields, ['unknown_blob'])
assert.equal(oversizedImport.draft.name, 'Big Card')
let deepValue = 'leaf'
for (let depth = 0; depth < 40; depth += 1) deepValue = [deepValue]
const deepImport = characterCardToImport(parseCharacterCardJsonText(JSON.stringify({
  spec: 'chara_card_v2',
  data: { name: 'Deep Card', description: 'x', deep_field: deepValue },
})))
assert.equal(deepImport.cardCarry, null)
assert.equal(deepImport.preservationIssue, 'card-carry-too-large')

// Draft/preview wiring: carry only travels when the preview opt-in is on.
const previewCarryOn = draftFromImportPreview({
  draft: { ...richImport.draft, cardCarry: richImport.cardCarry },
  included: { name: true },
  includeCarry: true,
})
assert.deepEqual(previewCarryOn.cardCarry, richImport.cardCarry)
const previewCarryOff = draftFromImportPreview({
  draft: { ...richImport.draft, cardCarry: richImport.cardCarry },
  included: { name: true },
  includeCarry: false,
})
assert.equal(previewCarryOff.cardCarry, null)
const carriedPersona = draftFromPersona({ ...template.draft, tags: [], cardCarry: richImport.cardCarry })
assert.deepEqual(carriedPersona.cardCarry, richImport.cardCarry)
carriedPersona.cardCarry.data.first_mes = 'mutated'
assert.equal(richImport.cardCarry.data.first_mes, 'CANARY-FIRST')
assert.equal(sameDraft({ ...template.draft, cardCarry: richImport.cardCarry }, template.draft), false)
const carryAssistPayload = buildAiAssistPayload(
  { ...template.draft, cardCarry: richImport.cardCarry },
  ['appearance'],
  'fill',
  '',
  key => key,
)
assert.equal(JSON.stringify(carryAssistPayload).includes('CANARY-'), false)

// Character-card PNG metadata is decompressed incrementally under a hard cap.
function testPngChunk(type, data) {
  const chunk = new Uint8Array(12 + data.length)
  const view = new DataView(chunk.buffer)
  view.setUint32(0, data.length)
  for (let index = 0; index < 4; index += 1) chunk[4 + index] = type.charCodeAt(index)
  chunk.set(data, 8)
  view.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)))
  return chunk
}

function testZtxtChunk(keyword, compressed) {
  const name = new TextEncoder().encode(keyword)
  const data = new Uint8Array(name.length + 2 + compressed.length)
  data.set(name)
  data[name.length + 1] = 0
  data.set(compressed, name.length + 2)
  return testPngChunk('zTXt', data)
}

function testItxtChunk(keyword, compressed) {
  const name = new TextEncoder().encode(keyword)
  const data = new Uint8Array(name.length + 5 + compressed.length)
  data.set(name)
  let offset = name.length
  data[offset] = 0
  data[offset + 1] = 1
  data[offset + 2] = 0
  data[offset + 3] = 0
  data[offset + 4] = 0
  data.set(compressed, offset + 5)
  return testPngChunk('iTXt', data)
}

function testPngWithChunk(png, chunk) {
  const result = new Uint8Array(png.length + chunk.length)
  const end = png.length - 12
  result.set(png.subarray(0, end))
  result.set(chunk, end)
  result.set(png.subarray(end), end + chunk.length)
  return result
}

function firstCardPngChunk(png) {
  let offset = 8
  while (offset + 12 <= png.length) {
    const view = new DataView(png.buffer, png.byteOffset + offset)
    const length = view.getUint32(0)
    const type = String.fromCharCode(...png.subarray(offset + 4, offset + 8))
    const data = png.subarray(offset + 8, offset + 8 + length)
    if ((type === 'tEXt' || type === 'zTXt' || type === 'iTXt')
      && new TextDecoder().decode(data.subarray(0, 6)).startsWith('chara\0')) {
      return { start: offset, end: offset + 12 + length }
    }
    offset += 12 + length
  }
  throw new Error('test card PNG has no chara chunk')
}

const validCardChunkRange = firstCardPngChunk(pngWithCard)
const validCardChunk = pngWithCard.slice(validCardChunkRange.start, validCardChunkRange.end)
const badCrcCardPng = pngWithCard.slice()
badCrcCardPng[validCardChunkRange.end - 1] ^= 0xff
await assert.rejects(parseCharacterCardPng(badCrcCardPng), error => error.code === 'character-card-invalid')
const badThenGoodPng = testPngWithChunk(badCrcCardPng, validCardChunk)
assert.equal((await parseCharacterCardPng(badThenGoodPng)).data.name, exportedCard.name, 'a later valid candidate survives an earlier bad CRC')

const compressedCardText = deflateSync(Buffer.from(JSON.stringify(exportedCard), 'utf8'))
const pngWithCompressedItxt = testPngWithChunk(sourcePng, testItxtChunk('chara', compressedCardText))
assert.equal((await parseCharacterCardPng(pngWithCompressedItxt)).data.name, exportedCard.data.name)
{
  const savedDecompressionStream = globalThis.DecompressionStream
  try {
    globalThis.DecompressionStream = undefined
    await assert.rejects(
      parseCharacterCardPng(pngWithCompressedItxt),
      error => error.code === 'character-card-decompression-unavailable',
    )
    const mixedPng = testPngWithChunk(pngWithCompressedItxt, validCardChunk)
    assert.equal((await parseCharacterCardPng(mixedPng)).data.name, exportedCard.name, 'an uncompressed candidate still wins without decompression support')
  } finally {
    if (savedDecompressionStream === undefined) delete globalThis.DecompressionStream
    else globalThis.DecompressionStream = savedDecompressionStream
  }
}
const beforeBomb = Date.now()
const metadataBomb = testZtxtChunk(
  'chara',
  deflateSync(Buffer.alloc(CHARACTER_CARD_METADATA_MAX_BYTES + 1, 0x20)),
)
await assert.rejects(
  parseCharacterCardPng(testPngWithChunk(sourcePng, metadataBomb)),
  error => error.code === 'character-card-too-large',
)
assert.equal(CHARACTER_CARD_METADATA_MAX_BYTES, 8 * 1024 * 1024)
assert.ok(Date.now() - beforeBomb < 10_000, 'bounded decompression should stop promptly')

// Supported avatar headers are measured before the browser image decoder runs.
function testPngHeader(width, height) {
  const bytes = new Uint8Array(24)
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  bytes.set(new TextEncoder().encode('IHDR'), 12)
  const view = new DataView(bytes.buffer)
  view.setUint32(8, 13)
  view.setUint32(16, width)
  view.setUint32(20, height)
  return bytes
}

function testGifHeader(width, height) {
  const bytes = new Uint8Array(13)
  bytes.set(new TextEncoder().encode('GIF89a'))
  const view = new DataView(bytes.buffer)
  view.setUint16(6, width, true)
  view.setUint16(8, height, true)
  return bytes
}

function testJpegHeader(width, height) {
  const bytes = new Uint8Array([
    0xff, 0xd8,
    0xff, 0xe0, 0x00, 0x06, 0x00, 0x00, 0x00, 0x00,
    0xff, 0xc0, 0x00, 0x0b, 0x08, height >> 8, height & 0xff, width >> 8, width & 0xff, 0x01, 0x11, 0x00, 0x00,
  ])
  return bytes
}

function testWebpHeader(kind, width, height) {
  if (kind === 'VP8X') {
    const bytes = new Uint8Array(30)
    bytes.set(new TextEncoder().encode('RIFF'), 0)
    bytes.set(new TextEncoder().encode('WEBP'), 8)
    bytes.set(new TextEncoder().encode('VP8X'), 12)
    const view = new DataView(bytes.buffer)
    view.setUint32(4, bytes.length - 8, true)
    view.setUint32(16, 10, true)
    const widthValue = width - 1
    const heightValue = height - 1
    bytes[24] = widthValue & 0xff
    bytes[25] = (widthValue >> 8) & 0xff
    bytes[26] = (widthValue >> 16) & 0xff
    bytes[27] = heightValue & 0xff
    bytes[28] = (heightValue >> 8) & 0xff
    bytes[29] = (heightValue >> 16) & 0xff
    return bytes
  }
  const bytes = new Uint8Array(kind === 'VP8L' ? 25 : 30)
  bytes.set(new TextEncoder().encode('RIFF'), 0)
  bytes.set(new TextEncoder().encode('WEBP'), 8)
  bytes.set(new TextEncoder().encode(kind), 12)
  const view = new DataView(bytes.buffer)
  view.setUint32(4, bytes.length - 8, true)
  view.setUint32(16, kind === 'VP8L' ? 5 : 10, true)
  if (kind === 'VP8L') {
    bytes[20] = 0x2f
    view.setUint32(21, (width - 1) | ((height - 1) << 14), true)
  } else {
    bytes.set([0x9d, 0x01, 0x2a], 23)
    view.setUint16(26, width, true)
    view.setUint16(28, height, true)
  }
  return bytes
}

assert.deepEqual(readAvatarDimensions(testPngHeader(640, 480)), { format: 'png', width: 640, height: 480 })
assert.deepEqual(readAvatarDimensions(testGifHeader(321, 123)), { format: 'gif', width: 321, height: 123 })
assert.deepEqual(readAvatarDimensions(testJpegHeader(800, 600)), { format: 'jpeg', width: 800, height: 600 })
assert.deepEqual(readAvatarDimensions(testWebpHeader('VP8X', 1024, 768)), { format: 'webp', width: 1024, height: 768 })
assert.deepEqual(readAvatarDimensions(testWebpHeader('VP8 ', 800, 600)), { format: 'webp', width: 800, height: 600 })
assert.deepEqual(readAvatarDimensions(testWebpHeader('VP8L', 400, 300)), { format: 'webp', width: 400, height: 300 })
assert.equal(readAvatarDimensions(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>')), null)

const originalCreateImageBitmap = globalThis.createImageBitmap
let avatarDecodeCalls = 0
let avatarCloseCalls = 0
globalThis.createImageBitmap = async () => {
  avatarDecodeCalls += 1
  return { width: 16, height: 16, close() { avatarCloseCalls += 1 } }
}
const fakeAvatarFile = (bytes, name = 'avatar.png', type = 'image/png') => ({
  name,
  type,
  size: bytes.length,
  async arrayBuffer() {
    return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
  },
})
try {
  await assert.rejects(
    loadAvatarSource(fakeAvatarFile(testPngHeader(AVATAR_MAX_DIMENSION + 1, 1))),
    error => error.code === 'avatar-dimensions-too-large',
  )
  await assert.rejects(
    loadAvatarSource(fakeAvatarFile(testGifHeader(65_535, 65_535), 'huge.gif', 'image/gif')),
    error => error.code === 'avatar-dimensions-too-large',
  )
  await assert.rejects(
    loadAvatarSource(fakeAvatarFile(new TextEncoder().encode('not a supported raster header'))),
    error => error.code === 'avatar-invalid',
  )
  assert.equal(avatarDecodeCalls, 0)
  const acceptedAvatar = await loadAvatarSource(fakeAvatarFile(testPngHeader(16, 16)))
  assert.equal(acceptedAvatar.width, 16)
  assert.equal(acceptedAvatar.height, 16)
  assert.equal(avatarDecodeCalls, 1)
  acceptedAvatar.bitmap.close()
  assert.equal(avatarCloseCalls, 1)
} finally {
  if (originalCreateImageBitmap === undefined) delete globalThis.createImageBitmap
  else globalThis.createImageBitmap = originalCreateImageBitmap
}

assert.equal(locales.zh['workbench.securityNotice'].includes('不是权限或安全指令'), true)
assert.equal(locales.en['workbench.aiAssistPrivacy'].includes('fields that are still empty'), true)
assert.equal(locales.zh['error.ttsTextTooLong'].length > 0, true)

const aliases = parseProfileJson(JSON.stringify({
  角色名字: '莉娅',
  原出处: '星海档案',
  称呼: '你',
  角色关系: '恋人',
  角色声音: 'stella',
  种族: '星海灵族',
  称号: '记录官',
  别名: '小莉、阿娅',
  外观特征: '银发，左肩有星形印记。',
  表面性格: '温和、爱笑。',
  核心性格: '敏感而固执。',
  能力: '过目不忘。',
  不擅长的事: '求助。',
  喜欢的东西: '旧书。',
  讨厌的东西: '争吵。',
  口头禅: '先把故事听完。',
  屏蔽emoji: '是',
  屏蔽时间: '开启',
  对话风格: [{ question: '你好', answer: '你好呀。' }],
}))
assert.equal(aliases.draft.name, '莉娅')
assert.equal(aliases.draft.origin, '星海档案')
assert.equal(aliases.draft.userAddress, '你')
assert.equal(aliases.draft.relationship, 'lover')
assert.equal(aliases.draft.voice, 'dsh:stella')
assert.equal(aliases.draft.species, '星海灵族')
assert.equal(aliases.draft.title, '记录官')
assert.equal(aliases.draft.aliases, '小莉、阿娅')
assert.equal(aliases.draft.appearance, '银发，左肩有星形印记。')
assert.equal(aliases.draft.personalitySurface, '温和、爱笑。')
assert.equal(aliases.draft.personalityCore, '敏感而固执。')
assert.equal(aliases.draft.abilities, '过目不忘。')
assert.equal(aliases.draft.weaknesses, '求助。')
assert.equal(aliases.draft.likes, '旧书。')
assert.equal(aliases.draft.dislikes, '争吵。')
assert.equal(aliases.draft.catchphrases, '先把故事听完。')
assert.equal(aliases.draft.blockEmoji, true)
assert.equal(aliases.draft.blockTime, true)
assert.deepEqual(aliases.draft.dialogues, [{ question: '你好', answer: '你好呀。' }])

const ignoredLegacyFields = parseProfileJson(JSON.stringify({
  角色名字: '旧字段',
  称呼: '你',
  角色简介: '旧简介',
  角色类型: '历史人物',
  星座: '白羊座',
  MBTI: 'INTJ',
  设备称呼: '终端',
  开场白: '你好',
  角色设定: '唯一提示词。',
}))
assert.equal(ignoredLegacyFields.draft.prompt, '唯一提示词。')
for (const removed of ['description', 'characterType', 'deviceAddress', 'greeting', 'zodiac', 'mbti']) {
  assert.equal(removed in ignoredLegacyFields.draft, false, removed)
}

const customAttributes = parseProfileJson(JSON.stringify({
  角色名字: '自定义角色',
  称呼: '你',
  性别: '非二元',
  角色关系: '搭档',
}))
assert.equal(customAttributes.draft.gender, '非二元')
assert.equal(customAttributes.draft.relationship, '搭档')

const nuancedAttributes = parseProfileJson(JSON.stringify({
  角色名字: '注释角色',
  称呼: '你',
  性别: '男（自定义）',
  角色关系: '朋友（最好的朋友）',
}))
assert.equal(nuancedAttributes.draft.gender, '男（自定义）')
assert.equal(nuancedAttributes.draft.relationship, '朋友（最好的朋友）')

const storyFields = parseProfileJson(JSON.stringify({
  角色名字: '星海记录官',
  称呼: '你',
  生日: { year: 1995, month: 4, day: 23 },
  角色背景: '来自星海，长期旅行。',
  说话风格: '句尾常加“喵”。',
  情绪反馈: {
    开心: { 普通: '哼歌', 强烈: '笑出声', 极强: '拉着人分享' },
    悲伤: { 极强: '沉默不语' },
    补充说明: '通用情绪说明。',
  },
  关系网络: [{ 角色名: '阿澈', 别名: '小澈', 关系: '搭档', 详细内容: '一起记录星海。' }],
}))
assert.deepEqual(storyFields.draft.birthday, { year: '1995', month: '04', day: '23' })
assert.equal(storyFields.draft.background, '来自星海，长期旅行。')
assert.equal(storyFields.draft.speechStyle, '句尾常加“喵”。')
assert.equal(storyFields.draft.emotionFeedback.happy.mild, '哼歌')
assert.equal(storyFields.draft.emotionFeedback.happy.strong, '笑出声')
assert.equal(storyFields.draft.emotionFeedback.happy.extreme, '拉着人分享')
assert.equal(storyFields.draft.emotionFeedback.sad.extreme, '沉默不语')
assert.equal(storyFields.draft.emotionFeedback.note, '通用情绪说明。')
assert.deepEqual(storyFields.draft.relationships, [{ name: '阿澈', alias: '小澈', relation: '搭档', detail: '一起记录星海。' }])
assert.equal(storyFields.filledFields.includes('birthday'), true)
assert.equal(storyFields.filledFields.includes('emotionFeedback'), true)
assert.equal(storyFields.filledFields.includes('relationships'), true)

const legacyEmotion = parseProfileJson(JSON.stringify({
  角色名字: '旧版反馈',
  称呼: '你',
  情绪反馈: '开心时会哼歌；生气时会沉默。',
}))
assert.equal(legacyEmotion.draft.emotionFeedback.note, '开心时会哼歌；生气时会沉默。')
assert.equal(legacyEmotion.draft.emotionFeedback.happy.mild, '')

const stringBirthday = parseProfileJson(JSON.stringify({ 角色名字: '简写', 称呼: '你', 生日: '04-23' }))
assert.deepEqual(stringBirthday.draft.birthday, { year: '', month: '04', day: '23' })
const invalidBirthday = parseProfileJson(JSON.stringify({ 角色名字: '错误日期', 称呼: '你', 生日: { month: '02', day: '30' } }))
assert.equal(invalidBirthday.filledFields.includes('birthday'), false)
const largeWebpAvatar = `data:image/webp;base64,${'A'.repeat(500000)}`
assert.equal(largeWebpAvatar.length < AVATAR_DATA_MAX, true)
assert.equal(
  parseProfileJson(JSON.stringify({ name: 'WebP Avatar', userAddress: 'you', prompt: 'x', avatar: largeWebpAvatar })).draft.avatar,
  largeWebpAvatar,
)

assert.throws(
  () => parseProfileJson(JSON.stringify({ format: 'dsh-persona-workbench', personas: [{}, {}] })),
  error => error.code === 'profile-multiple',
)
assert.throws(
  () => parseProfileJson('{broken'),
  error => error.code === 'profile-invalid-json',
)
assert.throws(
  () => parseProfileText(''),
  error => error.code === 'profile-invalid',
)

const markdown = parseProfileText(`# 莉娅

## 原出处
星海档案

## 角色头像
![avatar](data:image/png;base64,AAAA)

## 角色简介
来自星海的记录官。

## 角色设定
温柔、认真，喜欢把复杂的事讲清楚。

## 角色关系
- 朋友

## 角色声音
- stella

## 角色类型
- 原创角色

## 种族
星海灵族

## 称号
记录官

## 别名
小莉，阿娅

## 外观特征
银发，左肩有星形印记。

## 性格
温柔、认真。

## 能力
过目不忘。

## 不擅长的事
求助。

## 喜欢的东西
旧书。

## 讨厌的东西
争吵。

## 口头禅
先把故事听完。

## 屏蔽emoji
- 是

## 屏蔽时间：开启

## 标签
技术，中文、常用

## 生日
- 1995年4月23日

## 星座
- 金牛座

## 角色背景
出身星海，长期旅行。

## 说话风格
句尾常加“喵”。

## 情绪反馈
开心时会哼歌；生气时会沉默。

## 关系网络
- 莉娅 | 搭档 | 一起记录星海
- 角色名：阿澈；别名：小澈；关系：朋友；详情：负责导航

## 对话风格
Q1: 你好
A1: 你好，今天想记录什么？
Q2: 你来自哪里？
A2: 我来自星海。
`)
assert.equal(markdown.draft.name, '莉娅')
assert.equal(markdown.draft.origin, '星海档案')
assert.equal(markdown.draft.prompt, '温柔、认真，喜欢把复杂的事讲清楚。')
assert.equal(markdown.draft.relationship, 'friend')
assert.equal(markdown.draft.voice, 'dsh:stella')
assert.equal(markdown.draft.species, '星海灵族')
assert.equal(markdown.draft.title, '记录官')
assert.equal(markdown.draft.aliases, '小莉，阿娅')
assert.equal(markdown.draft.appearance, '银发，左肩有星形印记。')
assert.equal(markdown.draft.personalityCore, '温柔、认真。')
assert.equal(markdown.draft.abilities, '过目不忘。')
assert.equal(markdown.draft.weaknesses, '求助。')
assert.equal(markdown.draft.likes, '旧书。')
assert.equal(markdown.draft.dislikes, '争吵。')
assert.equal(markdown.draft.catchphrases, '先把故事听完。')
assert.deepEqual(markdown.draft.birthday, { year: '1995', month: '04', day: '23' })
assert.equal(markdown.draft.background, '出身星海，长期旅行。')
assert.equal(markdown.draft.speechStyle, '句尾常加“喵”。')
assert.equal(markdown.draft.emotionFeedback.note, '开心时会哼歌；生气时会沉默。')
assert.deepEqual(markdown.draft.relationships, [
  { name: '莉娅', alias: '', relation: '搭档', detail: '一起记录星海' },
  { name: '阿澈', alias: '小澈', relation: '朋友', detail: '负责导航' },
])
assert.equal(markdown.draft.blockEmoji, true)
assert.equal(markdown.draft.blockTime, true)
assert.equal(markdown.draft.avatar, 'data:image/png;base64,AAAA')
assert.equal(markdown.draft.tagsText, '技术, 中文, 常用')
assert.equal(markdown.draft.dialogues.length, 2)
assert.equal(markdown.draft.dialogues[0].question, '你好')
assert.equal(markdown.draft.dialogues[1].answer, '我来自星海。')

const plainText = parseProfileText('这是一段没有字段标签的角色介绍。\n第二行。')
assert.equal(plainText.draft.prompt, '这是一段没有字段标签的角色介绍。\n第二行。')
assert.ok(plainText.filledFields.includes('prompt'))

const fourPartRelationship = parseProfileText(`# 关系测试

## 关系网络
- 甲 | 甲甲 | 朋友 | 详细说明
`)
assert.deepEqual(fourPartRelationship.draft.relationships, [
  { name: '甲', alias: '甲甲', relation: '朋友', detail: '详细说明' },
])

const unknownSection = parseProfileText(`# 莉娅

## 角色简介
来自星海的记录官。

## 随想
温柔、好奇。
`)
assert.equal(unknownSection.draft.prompt.includes('来自星海的记录官。'), false)
assert.equal(unknownSection.draft.prompt.includes('## 随想'), true)
assert.equal(unknownSection.draft.prompt.includes('温柔、好奇。'), true)

const personalitySection = parseProfileText(`# 性格测试

## 表面性格
爱笑、温和。

## 核心性格
敏感、固执。
`)
assert.equal(personalitySection.draft.personalitySurface, '爱笑、温和。')
assert.equal(personalitySection.draft.personalityCore, '敏感、固执。')

const untitledSections = parseProfileText(`## 角色简介
来自星海的记录官。

## 随想
温柔、好奇。
`)
assert.equal(untitledSections.draft.name, '')
assert.equal(untitledSections.draft.prompt.includes('## 随想'), true)
assert.equal(untitledSections.draft.prompt.includes('来自星海的记录官。'), false)

const chineseDialogues = parseProfileJson(JSON.stringify({
  name: '中文对话',
  userAddress: '你',
  prompt: '测试。',
  对话风格: [{ 问题: '你好', 回答: '你好呀。' }],
}))
assert.deepEqual(chineseDialogues.draft.dialogues, [{ question: '你好', answer: '你好呀。' }])

const englishLabels = parseProfileJson(JSON.stringify({
  name: 'English labels',
  userAddress: 'you',
  'Persona details': 'Persona prompt.',
  'Species': 'Human',
  'Title': 'Keeper',
  'Aliases': 'Little Lia',
  'Appearance': 'Tall and silver-haired.',
  'Surface personality': 'Warm and playful.',
  'Core personality': 'Protective and stubborn.',
  'Abilities': 'Perfect recall.',
  'Weaknesses': 'Cannot ask for help.',
  'Likes': 'Old books.',
  'Dislikes': 'Loud arguments.',
  'Character background': 'Background text.',
  'Character voice': 'stella',
  'Catchphrases': 'Let the story finish first.',
}))
assert.equal(englishLabels.draft.prompt, 'Persona prompt.')
assert.equal(englishLabels.draft.background, 'Background text.')
assert.equal(englishLabels.draft.voice, 'dsh:stella')
assert.equal(englishLabels.draft.species, 'Human')
assert.equal(englishLabels.draft.title, 'Keeper')
assert.equal(englishLabels.draft.aliases, 'Little Lia')
assert.equal(englishLabels.draft.appearance, 'Tall and silver-haired.')
assert.equal(englishLabels.draft.personalitySurface, 'Warm and playful.')
assert.equal(englishLabels.draft.personalityCore, 'Protective and stubborn.')
assert.equal(englishLabels.draft.abilities, 'Perfect recall.')
assert.equal(englishLabels.draft.weaknesses, 'Cannot ask for help.')
assert.equal(englishLabels.draft.likes, 'Old books.')
assert.equal(englishLabels.draft.dislikes, 'Loud arguments.')
assert.equal(englishLabels.draft.catchphrases, 'Let the story finish first.')

const externalBaseline = { ...template.draft, prompt: 'External update.' }
const localEdit = { ...template.draft, background: 'Local edit.' }
assert.deepEqual(resolveDraftBaseline(template.draft, externalBaseline, template.draft), {
  baseline: template.draft,
  clean: true,
})
assert.deepEqual(resolveDraftBaseline(externalBaseline, externalBaseline, template.draft), {
  baseline: externalBaseline,
  clean: true,
})
assert.equal(resolveDraftBaseline(localEdit, externalBaseline, template.draft).clean, false)

assert.equal(dialogueError([]), null)
assert.equal(dialogueError([{ question: 'Q', answer: 'A' }]), null)
assert.equal(dialogueError([{ question: 'Q', answer: '' }]), 'dialogue-incomplete')
assert.equal(dialogueError([{ question: 'Q', answer: 'x'.repeat(1_001) }]), 'dialogue-too-long')
assert.equal(dialogueError(Array.from({ length: 21 }, (_, index) => ({ question: `Q${index}`, answer: `A${index}` }))), 'dialogues-too-many')
assert.equal(validateDraft(template.draft), null)
assert.equal(validateDraft({ ...template.draft, name: '  ' }), 'name-required')
assert.equal(validateDraft({ ...template.draft, userAddress: '' }), 'user-address-required')
assert.equal(validateDraft({ ...template.draft, prompt: '' }), 'prompt-required')
assert.equal(validateDraft({ ...template.draft, birthday: { year: '', month: '13', day: '01' } }), 'birthday-invalid')
assert.equal(validateDraft({ ...template.draft, dialogues: [{ question: 'Q', answer: '' }] }), 'dialogue-incomplete')

assert.equal(relationshipNetworkError([]), null)
assert.equal(relationshipNetworkError([{ name: 'Alex', relation: 'friend', detail: 'Trip.' }]), null)
assert.equal(relationshipNetworkError([{ name: 'Alex' }]), 'relationship-network-incomplete')
assert.equal(relationshipNetworkError([{ name: 'Alex', relation: 'friend', detail: 'x'.repeat(1_001) }]), 'relationship-network-too-long')
const manyRelationships = Array.from({ length: 21 }, (_, index) => ({ name: `N${index}`, relation: 'friend', detail: '' }))
assert.equal(relationshipNetworkError(manyRelationships), 'relationships-too-many')
const parsedMany = parseProfileJson(JSON.stringify({
  name: 'Many',
  userAddress: 'you',
  prompt: 'P',
  relationships: manyRelationships,
}))
assert.equal(parsedMany.draft.relationships.length, 21)

assert.equal(parseAiResponse(JSON.stringify(PERSONA_JSON_TEMPLATE), 'ai-empty').draft.name, 'Lia')
assert.throws(
  () => parseAiResponse('{}', 'ai-empty'),
  error => error.code === 'ai-empty',
)
assert.throws(
  () => parseAiResponse('not json', 'ai-empty'),
  error => error.code === 'ai-invalid-output',
)

const historyT = key => key
assert.equal(personaOptionLabel({ name: 'Echo', origin: 'Work A' }), 'Echo · Work A')
assert.equal(personaOptionLabel({ name: 'Echo', origin: '   ' }), 'Echo')
assert.equal(personaOptionLabel({ name: 'Echo' }), 'Echo')
assert.equal(
  personaOptionLabel(
    { id: 'aaaaaaaa-1111', name: 'Echo', origin: 'Work A' },
    [{ id: 'aaaaaaaa-1111', name: 'Echo', origin: 'Work A' }],
  ),
  'Echo · Work A',
)
assert.equal(
  personaOptionLabel(
    { id: 'aaaaaaaa-1111', name: 'Echo', origin: 'Work A' },
    [
      { id: 'aaaaaaaa-1111', name: 'Echo', origin: 'Work A' },
      { id: 'bbbbbbbb-2222', name: 'Echo', origin: 'Work A' },
    ],
  ),
  'Echo · Work A · #aaaaaaaa',
)
assert.equal(
  personaOptionLabel(
    { id: 'aaaaaaaa-1111', name: 'Echo', origin: 'Work A' },
    [
      { id: 'aaaaaaaa-1111', name: 'Echo', origin: 'Work A' },
      { id: 'bbbbbbbb-2222', name: 'Echo', origin: 'Work B' },
    ],
  ),
  'Echo · Work A',
)
const sessionPersonas = [
  { id: 'persona-avatar', name: 'Echo', avatar: 'data:image/png;base64,AAAA' },
  { id: 'persona-plain', name: 'Plain Echo', avatar: '' },
]
const sessionsWithPersonas = {
  personas: sessionPersonas,
  selections: { 'session-avatar': 'persona-avatar', 'session-plain': 'persona-plain', 'session-missing': 'removed-persona' },
}
assert.equal(sessionPersona(sessionsWithPersonas, 'session-avatar'), sessionPersonas[0])
assert.equal(sessionPersona(sessionsWithPersonas, 'session-plain').avatar, '')
assert.equal(sessionPersona(sessionsWithPersonas, 'session-missing'), undefined)
assert.equal(sessionPersona(sessionsWithPersonas, 'session-unselected'), undefined)
assert.equal(sessionPersona({ status: 'loading', personas: [], selections: {} }, 'session-avatar'), undefined)
assert.equal(sessionPersona(sessionsWithPersonas, undefined), undefined)
assert.equal(sessionPersona(null, 'session-avatar'), undefined)
const landscapeAvatar = clampAvatarView({ zoom: 0.2, centerX: -2, centerY: 9 }, 2000, 1000)
assert.deepEqual(landscapeAvatar, { zoom: 1, centerX: 0.25, centerY: 0.5 })
assert.deepEqual(
  clampAvatarView({ zoom: 10, centerX: 0.5, centerY: 0.5 }, 2000, 1000),
  { zoom: 4, centerX: 0.5, centerY: 0.5 },
)
assert.deepEqual(avatarCropRect(landscapeAvatar, 2000, 1000), {
  x: 0, y: 0, size: 1000, outputSize: 512, zoom: 1, centerX: 0.25, centerY: 0.5,
})
assert.deepEqual(avatarCropRect({ zoom: 2, centerX: 0.5, centerY: 0.5 }, 2000, 1000), {
  x: 750, y: 250, size: 500, outputSize: 500, zoom: 2, centerX: 0.5, centerY: 0.5,
})
assert.equal(avatarCropRect({ zoom: 1, centerX: 0.5, centerY: 0.5 }, 1000, 3000).y, 1000)
assert.equal(avatarCropRect({ zoom: 4, centerX: 0.5, centerY: 0.5 }, 300, 100).outputSize, 25)
assert.deepEqual(
  clampAvatarView({ zoom: 1, centerX: 0.99, centerY: 0.01 }, 1000, 1000),
  { zoom: 1, centerX: 0.5, centerY: 0.5 },
)
const previewLayout = avatarPreviewLayout({ zoom: 1, centerX: 0.5, centerY: 0.5 }, 2000, 1000, 320)
assert.equal(previewLayout.displayWidth, 640)
assert.equal(previewLayout.displayHeight, 320)
assert.equal(previewLayout.left, -160)
assert.equal(previewLayout.top, 0)
assert.equal(avatarDragView({ zoom: 1, centerX: 0.5, centerY: 0.5 }, 2000, 1000, 320, 64, 0).centerX, 0.4)
assert.equal(avatarDragView({ zoom: 1, centerX: 0.5, centerY: 0.5 }, 2000, 1000, 320, 1000, 0).centerX, 0.25)
assert.equal(avatarDragView({ zoom: 1, centerX: 0.5, centerY: 0.5 }, 2000, 1000, 320, -1000, -1000).centerX, 0.75)
assert.equal(avatarDragView({ zoom: 1, centerX: 0.5, centerY: 0.5 }, 2000, 1000, 320, -1000, -1000).centerY, 0.5)
assert.equal(avatarZoomView({ zoom: 1, centerX: 0.5, centerY: 0.5 }, 2, 2000, 1000).zoom, 2)
assert.equal(avatarZoomView({ zoom: 2, centerX: 0.5, centerY: 0.25 }, 1, 2000, 1000).centerY, 0.5)
const currentHistoryDraft = {
  ...template.draft,
  origin: 'New Work',
  prompt: 'New prompt.',
  voice: 'tide',
  tagsText: 'new, tags',
  avatar: 'data:image/png;base64,NEW',
  contextGroups: { ...template.draft.contextGroups, appearance: false },
}
const historyEntry = {
  revision: 3,
  savedAt: '2026-12-15T00:00:00.000Z',
  fields: {
    name: template.draft.name,
    origin: 'Old Work',
    userAddress: 'you',
    prompt: 'Old prompt.',
    voice: 'stella',
    tags: ['old'],
    avatar: 'data:image/png;base64,OLD',
    contextGroups: { ...template.draft.contextGroups, appearance: true },
  },
}
const restoredHistoryDraft = historyDraftFromEntry(historyEntry, currentHistoryDraft)
assert.equal(restoredHistoryDraft.name, template.draft.name)
assert.equal(restoredHistoryDraft.origin, 'Old Work')
assert.equal(restoredHistoryDraft.prompt, 'Old prompt.')
assert.equal(restoredHistoryDraft.voice, 'dsh:stella')
assert.equal(restoredHistoryDraft.tagsText, 'old')
assert.equal(restoredHistoryDraft.contextGroups.appearance, true)
assert.equal(restoredHistoryDraft.avatar, currentHistoryDraft.avatar)

const historyRows = historyDiff(historyEntry, currentHistoryDraft, historyT)
const historyRowsByField = new Map(historyRows.map(row => [row.field, row]))
assert.deepEqual(historyRowsByField.get('prompt'), {
  field: 'prompt',
  label: 'workbench.promptLabel',
  before: 'Old prompt.',
  after: 'New prompt.',
})
assert.equal(historyRowsByField.get('voice').before, 'workbench.voiceName.stella')
assert.equal(historyRowsByField.get('voice').after, 'workbench.voiceName.tide')
assert.deepEqual(historyRowsByField.get('origin'), {
  field: 'origin',
  label: 'workbench.originLabel',
  before: 'Old Work',
  after: 'New Work',
})
assert.equal(historyRowsByField.get('tagsText').before, 'old')
assert.equal(historyRowsByField.get('tagsText').after, 'new, tags')
assert.equal(historyRowsByField.has('contextGroups'), true)
assert.equal(historyRowsByField.has('avatar'), false)
assert.equal(historyRowsByField.has('name'), false)
assert.deepEqual(historyDiff(historyEntry, historyDraftFromEntry(historyEntry, currentHistoryDraft), historyT), [])

const normalizedHistory = normalizePayload({
  history: [{ revision: 1, savedAt: '2026-12-15T00:00:00.000Z', fields: {} }],
  personaId: 'history-persona',
  revision: 2,
  updatedAt: '2026-12-15T01:00:00.000Z',
})
assert.equal(normalizedHistory.history.length, 1)
assert.equal(normalizedHistory.personaId, 'history-persona')
assert.equal(normalizedHistory.revision, 2)
assert.equal(normalizedHistory.updatedAt, '2026-12-15T01:00:00.000Z')

const originalHistoryFetch = globalThis.fetch
let historyRequest = null
globalThis.fetch = async (url, init) => {
  historyRequest = { url, init }
  return {
    ok: true,
    status: 200,
    async json() {
      return {
        history: [{ revision: 1, savedAt: '2026-12-15T00:00:00.000Z', fields: { name: template.draft.name } }],
        personaId: 'history-persona',
        revision: 2,
        updatedAt: '2026-12-15T01:00:00.000Z',
      }
    },
  }
}
try {
  const historyStore = createWorkbenchStore()
  const historyPayload = await historyStore.personaHistory('history-persona')
  assert.equal(historyPayload.history.length, 1)
  assert.equal(historyPayload.personaId, 'history-persona')
  assert.equal(historyPayload.revision, 2)
  assert.equal(historyRequest.url, 'persona-workbench/personas/history')
  assert.equal(historyRequest.init.method, 'POST')
  assert.equal(JSON.parse(historyRequest.init.body).id, 'history-persona')
  historyStore.dispose()
} finally {
  globalThis.fetch = originalHistoryFetch
}

const originalSpeechFetch = globalThis.fetch
let speechRequest = null
globalThis.fetch = async (url, init) => {
  speechRequest = { url, init }
  return {
    ok: true,
    status: 200,
    async json() { return { audio: 'AAAA', mimeType: 'audio/wav' } },
  }
}
try {
  const speechPayload = await requestPersonaSpeech('/tts/preview', { voice: 'stella' }, undefined)
  assert.equal(speechPayload.audio, 'AAAA')
  assert.equal(speechPayload.mimeType, 'audio/wav')
  assert.equal(speechRequest.url, 'persona-workbench/tts/preview')
  assert.equal(speechRequest.init.method, 'POST')
  assert.equal(JSON.parse(speechRequest.init.body).voice, 'stella')
  assert.equal(speechRequest.init.signal, undefined)
} finally {
  globalThis.fetch = originalSpeechFetch
}
globalThis.fetch = async () => ({
  ok: false,
  status: 503,
  async json() { return { code: 'tts-unavailable', message: 'No speech synthesis.' } },
})
try {
  await assert.rejects(
    requestPersonaSpeech('/tts/preview', { voice: 'stella' }, undefined),
    error => error.code === 'tts-unavailable',
  )
} finally {
  globalThis.fetch = originalSpeechFetch
}

// Voice references are source-qualified; old bare DSH ids stay readable.
assert.deepEqual(parseVoiceRef('stella'), { source: 'dsh', voice: 'stella' })
assert.deepEqual(parseVoiceRef('dsh:tide'), { source: 'dsh', voice: 'tide' })
assert.deepEqual(parseVoiceRef('edge:zh-CN-XiaoxiaoNeural'), { source: 'edge', voice: 'zh-CN-XiaoxiaoNeural' })
assert.deepEqual(parseVoiceRef('  '), { source: '', voice: '' })
assert.equal(canonicalVoiceRef('stella'), 'dsh:stella')
assert.equal(canonicalVoiceRef('edge:zh-CN-XiaoxiaoNeural'), 'edge:zh-CN-XiaoxiaoNeural')
assert.equal(draftFromPersona({ ...template.draft, voice: 'tide' }).voice, 'dsh:tide')

const catalogPayload = {
  providerName: 'DeepSeek',
  voices: ['stella', 'tide'],
  availability: 'ready',
  sources: [
    {
      id: 'dsh',
      name: 'DeepSeek',
      availability: 'ready',
      voices: [
        { id: 'stella', ref: 'dsh:stella', locale: 'zh-CN', gender: 'female' },
        { id: 'tide', ref: 'dsh:tide', locale: 'zh-CN', gender: 'male' },
      ],
    },
    {
      id: 'edge',
      name: 'Microsoft Edge',
      availability: 'unavailable',
      reason: 'edge-tts-unavailable',
      voices: EDGE_VOICES.map(voice => ({ ...voice, ref: `edge:${voice.id}` })),
    },
  ],
}
const catalog = normalizePersonaVoiceCatalog(catalogPayload)
assert.equal(catalog.status, 'ready')
assert.deepEqual(catalog.sources.map(source => source.id), ['dsh', 'edge'])
assert.equal(catalog.sources[0].voices[0].ref, 'dsh:stella')
assert.equal(catalog.sources[1].voices.length, EDGE_VOICES.length)
const stellaLookup = personaVoiceLookup(catalog, 'dsh:stella')
assert.equal(stellaLookup.available, true)
assert.equal(stellaLookup.sourceName, 'DeepSeek')
assert.equal(personaVoiceRefLabel(stellaLookup, key => key), 'workbench.voiceName.stella · workbench.voiceLocale.zh-CN · workbench.voiceGender.female')
const edgeLookup = personaVoiceLookup(catalog, 'edge:zh-CN-XiaoxiaoNeural')
assert.equal(edgeLookup.available, false)
assert.equal(edgeLookup.sourceId, 'edge')
assert.equal(personaVoiceRefLabel(edgeLookup, key => key), 'Xiaoxiao · workbench.voiceLocale.zh-CN · workbench.voiceGender.female')
assert.equal(personaVoiceLookup(catalog, 'edge:not-a-voice').voice, undefined)
assert.equal(personaVoiceLookup(catalog, 'edge:not-a-voice').available, false)
assert.equal(personaVoiceLookup(catalog, ''), null)
const legacyCatalog = normalizePersonaVoiceCatalog({ providerName: 'Old TTS', voices: ['legacy'], availability: 'ready' })
assert.deepEqual(legacyCatalog.sources.map(source => source.id), ['dsh'])
assert.equal(legacyCatalog.sources[0].voices[0].ref, 'dsh:legacy')
assert.equal(clientSource.includes("'aria-disabled': busy || blocked || unavailable"), true)

const originalCatalogFetch = globalThis.fetch
let catalogFetchCount = 0
let catalogReply = catalogPayload
personaVoiceCatalogStore.snapshot = { status: 'loading', sources: [] }
personaVoiceCatalogStore.promise = null
globalThis.fetch = async () => {
  catalogFetchCount += 1
  return { ok: true, status: 200, async json() { return catalogReply } }
}
try {
  await Promise.all([personaVoiceCatalogLoad(), personaVoiceCatalogLoad()])
  assert.equal(catalogFetchCount, 1, 'concurrent catalog readers share one request')
  assert.equal(personaVoiceCatalogGetSnapshot().status, 'ready')
  assert.equal(personaVoiceCatalogGetSnapshot().sources[1].availability, 'unavailable')
  await new Promise(resolve => setImmediate(resolve))
  await personaVoiceCatalogLoad()
  assert.equal(catalogFetchCount, 1, 'an already loaded catalog is not fetched on every reader mount')
  catalogReply = { ...catalogPayload, sources: catalogPayload.sources.map(source => source.id === 'edge' ? { ...source, availability: 'ready' } : source) }
  await personaVoiceCatalogLoad(true)
  assert.equal(catalogFetchCount, 2, 'focus or retry can refresh a ready catalog')
  assert.equal(personaVoiceCatalogGetSnapshot().sources[1].availability, 'ready')
  await new Promise(resolve => setImmediate(resolve))
  globalThis.fetch = async () => { catalogFetchCount += 1; throw new Error('temporary local failure') }
  await personaVoiceCatalogLoad(true)
  assert.equal(personaVoiceCatalogGetSnapshot().status, 'ready', 'a failed refresh keeps the last good catalog')
  assert.equal(personaVoiceCatalogGetSnapshot().sources.length, 2)
} finally {
  globalThis.fetch = originalCatalogFetch
  personaVoiceCatalogStore.snapshot = { status: 'loading', sources: [] }
  personaVoiceCatalogStore.promise = null
}

// Persona playback observes DSH's built-in speech controls and yields while they are active.
const nativeSpeechSelector = '[data-read-aloud="loading"], [data-read-aloud="playing"]'
assert.equal(personaNativeSpeechActive({ querySelector: () => null }), false)
assert.equal(personaNativeSpeechActive({ querySelector: selector => selector === nativeSpeechSelector ? {} : null }), true)
assert.equal(personaNativeSpeechActive(null), false)
assert.equal(personaNativeSpeechActive({ querySelector() { throw new Error('unavailable') } }), false)
assert.equal(personaNativeSpeechDetected({ querySelector: selector => selector === '[data-read-aloud]' ? {} : null }), true)
assert.equal(personaNativeSpeechDetected({ querySelector: () => null }), false)
assert.equal(personaNativeSpeechDetected({ querySelector() { throw new Error('unavailable') } }), false)

const originalSpeechDocument = globalThis.document
const originalMutationObserver = globalThis.MutationObserver
const originalAudioContext = globalThis.AudioContext
const nativeSpeechRoot = {}
let nativeSpeechActive = false
let nativeSpeechMarkersPresent = true
let nativeSpeechMutation = null
let nativeSpeechObserved = null
let nativeSpeechDisconnects = 0
let releaseSpeechDecode = null
let speechSourceStarts = 0
let speechSourceStops = 0
let speechAudioContexts = 0
let speechDecodes = 0
let stopWatchingNativeSpeech = null

globalThis.document = {
  body: nativeSpeechRoot,
  documentElement: nativeSpeechRoot,
  querySelector: selector => selector === '[data-read-aloud]'
    ? (nativeSpeechMarkersPresent ? {} : null)
    : (nativeSpeechActive ? {} : null),
}
globalThis.MutationObserver = class {
  constructor(callback) { nativeSpeechMutation = callback }
  observe(target, options) {
    assert.equal(target, nativeSpeechRoot)
    nativeSpeechObserved = options
  }
  disconnect() { nativeSpeechDisconnects += 1 }
}
globalThis.AudioContext = class {
  constructor() {
    this.state = 'running'
    this.destination = {}
    speechAudioContexts += 1
  }
  resume() { return Promise.resolve() }
  close() { return Promise.resolve() }
  decodeAudioData() {
    speechDecodes += 1
    return new Promise(resolve => { releaseSpeechDecode = resolve })
  }
  createBufferSource() {
    return {
      buffer: null,
      onended: null,
      connect() {},
      disconnect() {},
      start() { speechSourceStarts += 1 },
      stop() { speechSourceStops += 1 },
    }
  }
}
try {
  stopWatchingNativeSpeech = personaNativeSpeechWatch()
  assert.equal(personaNativeSpeechGetSnapshot(), false)
  assert.equal(personaNativeSpeechSupportGetSnapshot(), true, 'an idle built-in control is still detectable')
  assert.deepEqual(nativeSpeechObserved, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['data-read-aloud'],
  })

  const pending = personaSpeechStartRequest()
  nativeSpeechActive = true
  nativeSpeechMutation()
  assert.equal(personaNativeSpeechGetSnapshot(), true)
  assert.equal(pending.signal.aborted, true)
  assert.deepEqual(personaSpeechGetSnapshot(), { key: null, phase: 'idle' })
  personaSpeechFinishRequest(pending.sequence)

  nativeSpeechActive = false
  nativeSpeechMutation()
  assert.equal(personaNativeSpeechGetSnapshot(), false)
  assert.deepEqual(personaSpeechGetSnapshot(), { key: null, phase: 'idle' })
  nativeSpeechMarkersPresent = false
  nativeSpeechMutation()
  assert.equal(personaNativeSpeechSupportGetSnapshot(), false, 'a renamed or absent marker is reported as undetectable')
  assert.equal(personaNativeSpeechActive(), false, 'a missing marker never blocks or mutes persona speech')
  nativeSpeechMarkersPresent = true
  nativeSpeechMutation()
  assert.equal(personaNativeSpeechSupportGetSnapshot(), true)

  const decoding = personaSpeechPlay('preview:decoding', 'AAAA')
  assert.deepEqual(personaSpeechGetSnapshot(), { key: 'preview:decoding', phase: 'loading' })
  nativeSpeechActive = true
  nativeSpeechMutation()
  releaseSpeechDecode({})
  assert.equal(await decoding, false)
  assert.equal(speechDecodes, 1)
  assert.equal(speechSourceStarts, 0)
  assert.deepEqual(personaSpeechGetSnapshot(), { key: null, phase: 'idle' })

  nativeSpeechActive = false
  nativeSpeechMutation()
  const playing = personaSpeechPlay('preview:playing', 'AAAA')
  releaseSpeechDecode({})
  assert.equal(await playing, true)
  assert.equal(speechSourceStarts, 1)
  assert.deepEqual(personaSpeechGetSnapshot(), { key: 'preview:playing', phase: 'playing' })

  nativeSpeechActive = true
  nativeSpeechMutation()
  assert.equal(speechSourceStops, 1)
  assert.deepEqual(personaSpeechGetSnapshot(), { key: null, phase: 'idle' })
  nativeSpeechActive = false
  nativeSpeechMutation()
  assert.equal(speechSourceStarts, 1, 'native speech ending does not replay persona audio')
  assert.deepEqual(personaSpeechGetSnapshot(), { key: null, phase: 'idle' })

  nativeSpeechActive = true
  nativeSpeechMutation()
  const decodesBeforeBlockedPlay = speechDecodes
  assert.equal((await personaSpeechPlay('preview:while-busy', 'AAAA')), false)
  assert.equal(speechDecodes, decodesBeforeBlockedPlay, 'native speech prevents another synthesis buffer from being decoded')
  assert.equal(speechAudioContexts, 1)
  assert.equal(speechSourceStarts, 1)
  assert.deepEqual(personaSpeechGetSnapshot(), { key: null, phase: 'idle' })
} finally {
  personaSpeechStop()
  personaSpeechClose()
  if (stopWatchingNativeSpeech !== null) stopWatchingNativeSpeech()
  assert.equal(nativeSpeechDisconnects, 1)
  if (originalSpeechDocument === undefined) delete globalThis.document
  else globalThis.document = originalSpeechDocument
  if (originalMutationObserver === undefined) delete globalThis.MutationObserver
  else globalThis.MutationObserver = originalMutationObserver
  if (originalAudioContext === undefined) delete globalThis.AudioContext
  else globalThis.AudioContext = originalAudioContext
}

const originalFetch = globalThis.fetch
let releaseStaleRefresh
const savedStorePersonas = [{ id: 'saved', name: 'Saved', userAddress: 'you', prompt: 'P' }]
globalThis.fetch = async (url, init) => {
  if (init && init.method === 'POST') {
    return {
      ok: true,
      status: 200,
      async json() { return { savedPersonaId: 'saved', savedPersona: { ...savedStorePersonas[0], revision: 1 } } },
    }
  }
  return await new Promise(resolve => {
    releaseStaleRefresh = () => resolve({
      ok: true,
      status: 200,
      async json() { return { personas: [], selections: {} } },
    })
  })
}
try {
  const store = createWorkbenchStore()
  const refreshPromise = store.refresh()
  const savePromise = store.savePersona({ name: 'Saved' })
  await savePromise
  assert.equal(store.source.getSnapshot().personas.length, 1)
  releaseStaleRefresh()
  await refreshPromise
  assert.equal(store.source.getSnapshot().personas.length, 1)
  assert.equal(store.source.getSnapshot().personas[0].name, 'Saved')
  store.dispose()
} finally {
  globalThis.fetch = originalFetch
}

// A remote change that arrives while a local save is in flight must not be
// swallowed by the local delta update. The queued refresh reconciles the tab.
{
  const priorFetch = globalThis.fetch
  const tabA = { id: 'a', name: 'Kept', revision: 1, userAddress: 'you', prompt: 'P' }
  const tabB = { id: 'b', name: 'Deleted remotely', revision: 1, userAddress: 'you', prompt: 'Q' }
  let releaseSave
  let releaseRefresh
  const saveGate = new Promise(resolve => { releaseSave = resolve })
  const refreshGate = new Promise(resolve => { releaseRefresh = resolve })
  let gets = 0
  globalThis.fetch = async (url, init = {}) => {
    if (init.method === 'POST') {
      await saveGate
      return new Response(JSON.stringify({ savedPersonaId: 'b', savedPersona: { ...tabB, name: 'Saved locally', revision: 2 } }), { status: 200, headers: { 'content-type': 'application/json' } })
    }
    gets += 1
    if (gets === 1) return new Response(JSON.stringify({ personas: [tabA, tabB], selections: { keep: 'a', gone: 'b' } }), { status: 200, headers: { 'content-type': 'application/json' } })
    if (gets === 2) {
      await refreshGate
      return new Response(JSON.stringify({ personas: [tabA], selections: { keep: 'a' } }), { status: 200, headers: { 'content-type': 'application/json' } })
    }
    return new Response(JSON.stringify({ personas: [tabA], selections: { keep: 'a' } }), { status: 200, headers: { 'content-type': 'application/json' } })
  }
  try {
    const store = createWorkbenchStore()
    await store.load()
    const saving = store.savePersona({ id: 'b', name: 'Saved locally', userAddress: 'you', prompt: 'Q' })
    const refreshing = store.refresh()
    releaseSave()
    await saving
    assert.deepEqual(store.source.getSnapshot().personas.map(persona => persona.id), ['a', 'b'], 'the local delta applies immediately')
    releaseRefresh()
    await refreshing
    for (let tick = 0; tick < 4; tick += 1) await new Promise(resolve => setImmediate(resolve))
    assert.deepEqual(store.source.getSnapshot().personas.map(persona => persona.id), ['a'], 'a queued refresh removes the remotely deleted persona')
    assert.deepEqual(store.source.getSnapshot().selections, { keep: 'a' })
    assert.equal(store.source.getSnapshot().pending, 0)
    assert.equal(gets, 3)
    store.dispose()
  } finally {
    globalThis.fetch = priorFetch
  }
}

// AI progress values are strict, elapsed time is display-only, and the old fixed timeout is gone.
assert.deepEqual(emptyAiProgress(), { stage: 'waiting', reasoningChars: 0, outputChars: 0 })
assert.deepEqual(normalizeAiProgress({ stage: 'reasoning', reasoningChars: 7, outputChars: 0 }), {
  stage: 'reasoning',
  reasoningChars: 7,
  outputChars: 0,
})
for (const invalid of [
  null,
  [],
  { stage: 'unknown', reasoningChars: 0, outputChars: 0 },
  { stage: 'generating', reasoningChars: -1, outputChars: 0 },
  { stage: 'generating', reasoningChars: 0, outputChars: 1.5 },
  { stage: 'generating', reasoningChars: 0, outputChars: '3' },
]) {
  assert.equal(normalizeAiProgress(invalid), null)
}
assert.equal(formatAiElapsed(0), '00:00')
assert.equal(formatAiElapsed(61), '01:01')
assert.equal(formatAiElapsed(121), '02:01')
assert.equal(formatAiElapsed(3661), '61:01')
assert.equal(formatAiElapsed(-4), '00:00')
assert.equal(formatAiElapsed(Number.NaN), '00:00')
assert.equal(clientSource.includes('AI_TIMEOUT_MS'), false)
assert.equal(clientSource.includes('timedOut'), false)

const ndjsonHeaders = { 'content-type': 'application/x-ndjson; charset=utf-8' }
{
  const encoder = new TextEncoder()
  const finalText = JSON.stringify({ name: '莉娅', prompt: '你好，世界。' })
  const text = [
    JSON.stringify({ type: 'progress', stage: 'waiting', reasoningChars: 0, outputChars: 0 }),
    JSON.stringify({ type: 'progress', stage: 'reasoning', reasoningChars: 3, outputChars: 0 }),
    JSON.stringify({ type: 'progress', stage: 'reasoning', reasoningChars: 8, outputChars: 0 }),
    JSON.stringify({ type: 'progress', stage: 'generating', reasoningChars: 8, outputChars: 5 }),
    JSON.stringify({ type: 'future-metadata', seq: 1 }),
    JSON.stringify({ type: 'progress', stage: 'finalizing', reasoningChars: 8, outputChars: [...finalText].length }),
    `${JSON.stringify({ type: 'result', text: finalText })}\r`,
  ].join('\r\n') + '\n'
  const bytes = encoder.encode(text)
  let cancelled = false
  const response = new Response(new ReadableStream({
    start(controller) {
      for (let offset = 0; offset < bytes.length; offset += 3) {
        controller.enqueue(bytes.slice(offset, offset + 3))
      }
      controller.close()
    },
    cancel() { cancelled = true },
  }), { status: 200, headers: ndjsonHeaders })
  const seen = []
  const received = await readAiProgressResponse(response, progress => {
    seen.push(progress)
    throw new Error('display callbacks cannot fail the result')
  })
  assert.equal(received.text, finalText)
  assert.equal(received.rawText, finalText)
  assert.equal(received.reasoning, '')
  assert.equal(received.reasoningTruncated, false)
  assert.deepEqual(seen.map(progress => progress.stage), ['waiting', 'reasoning', 'reasoning', 'generating', 'finalizing'])
  assert.equal(seen.at(-1).outputChars, [...finalText].length)
}

{
  const encoder = new TextEncoder()
  let controller
  let cancelled = false
  const response = new Response(new ReadableStream({
    start(value) { controller = value },
    cancel() { cancelled = true },
  }), { status: 200, headers: ndjsonHeaders })
  const seen = []
  let settled = false
  const pending = readAiProgressResponse(response, progress => seen.push(progress))
    .finally(() => { settled = true })
  controller.enqueue(encoder.encode(`${JSON.stringify({ type: 'progress', stage: 'waiting', reasoningChars: 0, outputChars: 0 })}\n`))
  await new Promise(resolve => { setTimeout(resolve, 15) })
  assert.equal(settled, false, 'a waiting response without a terminal event remains pending')
  assert.equal(seen.length, 1)
  assert.equal(formatAiElapsed(121), '02:01')
  controller.enqueue(encoder.encode(`${JSON.stringify({ type: 'progress', stage: 'generating', reasoningChars: 0, outputChars: 12 })}\n`))
  controller.enqueue(encoder.encode(`${JSON.stringify({ type: 'result', text: '{"ok":true}' })}\n`))
  const pendingResult = await pending
  assert.equal(pendingResult.text, '{"ok":true}')
  assert.equal(pendingResult.rawText, '{"ok":true}')
  assert.equal(seen.at(-1).outputChars, 12)
  assert.equal(cancelled, true)
}

{
  const terminalError = text => new Response(new ReadableStream({
    start(controller) { controller.enqueue(new TextEncoder().encode(text)); controller.close() },
  }), { status: 200, headers: ndjsonHeaders })
  await assert.rejects(
    readAiProgressResponse(terminalError(`${JSON.stringify({ type: 'error', code: 'ai-failed', message: 'failed' })}\n`)),
    error => error.code === 'ai-failed' && error.aiStreamError === true,
  )
  await assert.rejects(
    readAiProgressResponse(terminalError('{"type":"result","text":""}\n')),
    error => error.code === 'ai-invalid-stream',
  )
  await assert.rejects(
    readAiProgressResponse(terminalError('not JSON\n')),
    error => error.code === 'ai-invalid-stream',
  )
  await assert.rejects(
    readAiProgressResponse(terminalError(`${JSON.stringify({ type: 'progress', stage: 'generating', reasoningChars: -1, outputChars: 1 })}\n`)),
    error => error.code === 'ai-invalid-stream',
  )
  await assert.rejects(
    readAiProgressResponse(terminalError(`${JSON.stringify({ type: 'progress', stage: 'waiting', reasoningChars: 0, outputChars: 0 })}\n`)),
    error => error.code === 'ai-connection-lost',
  )
}

{
  const response = new Response(new ReadableStream({
    start(controller) { controller.error(new TypeError('network dropped')) },
  }), { status: 200, headers: ndjsonHeaders })
  await assert.rejects(
    readAiProgressResponse(response),
    error => error.code === 'ai-connection-lost',
  )
}

{
  const abort = new AbortController()
  let controller
  const response = new Response(new ReadableStream({
    start(value) { controller = value },
  }), { status: 200, headers: ndjsonHeaders })
  const pending = readAiProgressResponse(response, undefined, abort.signal)
  await new Promise(resolve => { setTimeout(resolve, 5) })
  abort.abort()
  controller.error(Object.assign(new Error('aborted'), { name: 'AbortError' }))
  await assert.rejects(pending, error => error.code === 'ai-cancelled')
}

// A new client still understands a JSON-only Host and reports ordinary HTTP errors.
{
  const legacy = new Response(JSON.stringify({ personas: [], selections: {}, text: '{"name":"Legacy"}' }), {
    status: 200,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  })
  const legacyResult = await readAiProgressResponse(legacy)
  assert.equal(legacyResult.text, '{"name":"Legacy"}')
  assert.equal(legacyResult.rawText, '{"name":"Legacy"}')
  assert.equal(legacyResult.reasoning, '')
  const missing = new Response(JSON.stringify({ personas: [], selections: {} }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  })
  await assert.rejects(readAiProgressResponse(missing), error => error.code === 'ai-invalid-stream')
  const unavailable = new Response(JSON.stringify({ code: 'ai-unavailable', message: 'No model.' }), {
    status: 503,
    headers: { 'content-type': 'application/json' },
  })
  await assert.rejects(readAiProgressResponse(unavailable), error => error.code === 'ai-unavailable')
}

// Both AI actions use the same negotiated stream and pass parsed progress to the panel.
{
  const encoder = new TextEncoder()
  const fetchCalls = []
  const streamedFetch = globalThis.fetch
  globalThis.fetch = async (url, init) => {
    fetchCalls.push({ url, init })
    const body = [
      { type: 'progress', stage: 'waiting', reasoningChars: 0, outputChars: 0 },
      { type: 'progress', stage: 'generating', reasoningChars: 0, outputChars: 4 },
      { type: 'result', text: '{"ok":true}' },
    ].map(event => JSON.stringify(event)).join('\n') + '\n'
    return new Response(new ReadableStream({
      start(controller) { controller.enqueue(encoder.encode(body)); controller.close() },
    }), { status: 200, headers: ndjsonHeaders })
  }
  try {
    const store = createWorkbenchStore()
    const seenImport = []
    const signal = new AbortController().signal
    const aiModel = { provider: 'deepseek', model: 'deepseek-chat' }
    assert.deepEqual(await store.aiImportPersona({ source: 'm', aiModel }, progress => seenImport.push(progress), signal), {
      text: '{"ok":true}', rawText: '{"ok":true}', reasoning: '', reasoningTruncated: false, outputTruncated: false,
    })
    assert.equal(seenImport.at(-1).outputChars, 4)
    assert.equal(fetchCalls[0].url, 'persona-workbench/personas/ai-import')
    assert.equal(fetchCalls[0].init.method, 'POST')
    assert.equal(fetchCalls[0].init.signal, signal)
    assert.equal(fetchCalls[0].init.headers.accept.includes('application/x-ndjson'), true)
    assert.deepEqual(JSON.parse(fetchCalls[0].init.body).aiModel, aiModel)
    const seenAssist = []
    assert.deepEqual(await store.aiAssistPersona({ fields: ['name'], aiModel }, progress => seenAssist.push(progress), signal), {
      text: '{"ok":true}', rawText: '{"ok":true}', reasoning: '', reasoningTruncated: false, outputTruncated: false,
    })
    assert.equal(seenAssist[0].stage, 'waiting')
    assert.equal(fetchCalls[1].url, 'persona-workbench/personas/ai-assist')
    assert.deepEqual(JSON.parse(fetchCalls[1].init.body).aiModel, aiModel)
    store.dispose()
  } finally {
    globalThis.fetch = streamedFetch
  }
}

// The optional model picker stores only provider/model ids locally and never mutates DSH settings.
assert.deepEqual(normalizeAiModelRef({ provider: 'deepseek', model: 'deepseek-chat', reasoningEffort: 'high' }), {
  provider: 'deepseek',
  model: 'deepseek-chat',
})
for (const invalid of [
  null,
  [],
  { provider: '', model: 'm' },
  { provider: 'p', model: '' },
  { provider: 'p\n', model: 'm' },
  { provider: 'p'.repeat(201), model: 'm' },
]) {
  assert.equal(normalizeAiModelRef(invalid), null)
}
{
  const values = new Map()
  const storage = {
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  }
  assert.equal(readAiModelPreference(storage), null)
  writeAiModelPreference({ provider: 'deepseek', model: 'deepseek-chat' }, storage)
  assert.deepEqual(readAiModelPreference(storage), { provider: 'deepseek', model: 'deepseek-chat' })
  assert.equal([...values.values()][0].includes('reasoning'), false)
  writeAiModelPreference(null, storage)
  assert.equal(values.size, 0)
  values.set('dsh.persona-workbench.ai-model.v1', '{bad JSON')
  assert.equal(readAiModelPreference(storage), null)
  values.clear()
  const throwing = {
    getItem() { throw new Error('blocked') },
    setItem() { throw new Error('blocked') },
    removeItem() { throw new Error('blocked') },
  }
  assert.equal(readAiModelPreference(throwing), null)
  assert.doesNotThrow(() => writeAiModelPreference({ provider: 'p', model: 'm' }, throwing))
  assert.doesNotThrow(() => writeAiModelPreference(null, throwing))
}
{
  const catalog = normalizeAiModelCatalog({
    catalogAvailable: true,
    providers: [
      {
        id: 'minimax',
        name: 'MiniMax',
        apiKey: 'must-not-reach-the-client-model',
        models: [
          { id: 'MiniMax-M4', name: 'MiniMax-M4', endpoint: 'https://secret.invalid' },
          { id: 'MiniMax-M4', name: 'Duplicate' },
          { id: '', name: 'invalid' },
        ],
      },
      { id: 'deepseek', name: '', models: [{ id: 'deepseek-chat', name: '' }] },
      { id: 'broken', name: 'Broken', models: [] },
      { id: 'minimax', name: 'Duplicate provider', models: [{ id: 'other', name: 'Other' }] },
    ],
    defaultSelection: { provider: 'minimax', model: 'MiniMax-M4', available: false, reasoningEffort: 'high' },
  })
  assert.deepEqual(catalog.providers, [
    { id: 'minimax', name: 'MiniMax', models: [{ id: 'MiniMax-M4', name: 'MiniMax-M4' }] },
    { id: 'deepseek', name: 'deepseek', models: [{ id: 'deepseek-chat', name: 'deepseek-chat' }] },
  ])
  assert.deepEqual(catalog.defaultSelection, { provider: 'minimax', model: 'MiniMax-M4', available: true })
  assert.equal(JSON.stringify(catalog).includes('secret.invalid'), false)
  assert.equal(JSON.stringify(catalog).includes('apiKey'), false)
  assert.equal(aiModelInCatalog(catalog, { provider: 'deepseek', model: 'deepseek-chat' }), true)
  assert.equal(aiModelInCatalog(catalog, { provider: 'deepseek', model: 'retired' }), false)
  assert.equal(aiModelDisplayName(catalog, { provider: 'deepseek', model: 'deepseek-chat' }), 'deepseek · deepseek-chat')
  assert.equal(aiModelDisplayName(catalog, { provider: 'gone', model: 'old' }), 'gone · old')
  const unavailableCatalog = normalizeAiModelCatalog({ catalogAvailable: false, providers: [], defaultSelection: null })
  const savedUnlistedChoice = { provider: 'gone', model: 'old' }
  assert.equal(aiModelInCatalog(unavailableCatalog, savedUnlistedChoice), false)
  assert.equal(aiModelDisplayName(unavailableCatalog, savedUnlistedChoice), 'gone · old', 'a saved unlisted choice still has a stable label')
  const choice = { provider: 'deepseek', model: 'deepseek-chat', reasoningEffort: 'high' }
  assert.equal(aiModelOptionValue(choice), '{"provider":"deepseek","model":"deepseek-chat"}')
  assert.deepEqual(parseAiModelOptionValue(aiModelOptionValue(choice)), { provider: 'deepseek', model: 'deepseek-chat' })
  assert.equal(parseAiModelOptionValue(aiModelOptionValue(null)), null)
  assert.equal(parseAiModelOptionValue('not-json'), null)
  assert.deepEqual(aiModelRequestSelection(choice), { provider: 'deepseek', model: 'deepseek-chat' })
  assert.equal(aiModelRequestSelection(null), undefined)
  assert.deepEqual(normalizeAiModelCatalog(null), { catalogAvailable: false, providers: [], defaultSelection: null })
}
{
  const before = globalThis.fetch
  let requested = null
  globalThis.fetch = async (url, init) => {
    requested = { url, init }
    return new Response(JSON.stringify({
      catalogAvailable: true,
      providers: [{ id: 'deepseek', name: 'DeepSeek', models: [{ id: 'deepseek-chat', name: 'DeepSeek Chat' }] }],
      defaultSelection: { provider: 'minimax', model: 'MiniMax-M4', available: false },
    }), { status: 200, headers: { 'content-type': 'application/json' } })
  }
  try {
    const store = createWorkbenchStore()
    const catalog = await store.aiModels()
    assert.equal(catalog.catalogAvailable, true)
    assert.equal(catalog.providers[0].models[0].name, 'DeepSeek Chat')
    assert.equal(catalog.defaultSelection.available, false)
    assert.equal(requested.url, 'persona-workbench/ai/models')
    assert.equal(requested.init.method, 'POST')
    assert.equal(requested.init.body, '{}')
    store.dispose()
  } finally {
    globalThis.fetch = before
  }
}

// Audition: draft pinning never sends unrelated media or voice fields.
{
  const draft = {
    name: 'Mira', identity: 'archivist', prompt: 'Speak warmly.', avatar: 'data:image/png;base64,secret',
    voice: 'dsh:stella', contextGroups: { speech: true }, unrelated: 'drop me',
    cardCarry: { version: 1, spec: 'chara_card_v2', specVersion: '2.0', data: { first_mes: 'CANARY-AUDITION' }, root: {} },
  }
  const snapshot = JSON.parse(JSON.stringify(auditionDraftPayload(draft)))
  assert.equal(snapshot.name, 'Mira')
  assert.equal('avatar' in snapshot, false)
  assert.equal('voice' in snapshot, false)
  assert.equal('unrelated' in snapshot, false)
  assert.equal('cardCarry' in snapshot, false)
  assert.equal(auditionDraftMatches(snapshot, draft), true)
  draft.identity = 'changed after start'
  assert.equal(snapshot.identity, 'archivist')
  assert.equal(auditionDraftMatches(snapshot, draft), false)
  assert.equal(auditionDraftReady(draft), true)
  assert.equal(auditionDraftReady({ name: '   ' }), false)
  assert.equal(auditionDraftReady(null), false)
}

// Audition: a turn commits only after the terminal result; stop restores its input.
{
  const model = { provider: 'deepseek', model: 'chat' }
  let state = emptyAuditionState()
  state = auditionReducer(state, { type: 'input', value: '  Hello, Mira.  ' })
  const snapshot = { name: 'Mira', identity: 'archivist', prompt: 'Speak warmly.' }
  state = auditionReducer(state, { type: 'start', userText: 'Hello, Mira.', draft: snapshot, name: 'Mira', startedAt: 10 })
  assert.equal(state.status, 'streaming')
  assert.equal(state.input, '')
  assert.equal(state.session, null)
  state = auditionReducer(state, { type: 'progress', progress: { stage: 'generating', reasoningChars: 0, outputChars: 2 } })
  state = auditionReducer(state, { type: 'delta', text: 'Hi ' })
  state = auditionReducer(state, { type: 'delta', text: 'there.' })
  assert.equal(state.pending.replyText, 'Hi there.')
  assert.equal(state.session, null, 'streaming text is not committed history')
  state = auditionReducer(state, { type: 'delta', text: 'more', })
  state = auditionReducer(state, { type: 'fail', restoreInput: true, notice: 'workbench.auditionStopped' })
  assert.equal(state.status, 'idle')
  assert.equal(state.pending, null)
  assert.equal(state.input, 'Hello, Mira.')
  assert.equal(state.session, null)
  assert.equal(state.notice, 'workbench.auditionStopped')
  state = auditionReducer(state, { type: 'input', value: 'Hello, Mira.' })
  assert.equal(state.notice, null)
  state = auditionReducer(state, { type: 'start', userText: 'Hello, Mira.', draft: snapshot, name: 'Mira', startedAt: 20 })
  state = auditionReducer(state, { type: 'commit', result: { text: 'Hello from Mira.', model, truncated: false } })
  assert.equal(state.status, 'idle')
  assert.equal(state.pending, null)
  assert.equal(state.session.model.model, 'chat')
  assert.deepEqual(state.session.messages, [
    { role: 'user', text: 'Hello, Mira.' },
    { role: 'assistant', text: 'Hello from Mira.', truncated: false },
  ])
  const committed = state.session
  state = auditionReducer(state, { type: 'start', userText: 'Second.', draft: snapshot, name: 'Mira', startedAt: 30 })
  state = auditionReducer(state, { type: 'delta', text: 'Partial' })
  state = auditionReducer(state, { type: 'fail', restoreInput: true, code: 'audition-failed' })
  assert.equal(state.input, 'Second.')
  assert.equal(state.error, 'audition-failed')
  assert.equal(state.session, committed)
  assert.equal(state.session.messages.length, 2, 'failed turn is absent from history')
  state = auditionReducer(state, { type: 'commit', result: { text: 'ignored', model } })
  assert.equal(state.session.messages.length, 2, 'commit without a pending turn is ignored')
  state = auditionReducer(state, { type: 'restart' })
  assert.deepEqual(state, emptyAuditionState())
}

// Audition response reader: fragmented UTF-8 JSON lines, deltas, and terminal metadata.
function auditionResponse(raw) {
  return new Response(raw, { status: 200, headers: { 'content-type': 'application/x-ndjson; charset=utf-8' } })
}
{
  const events = [
    { type: 'progress', stage: 'waiting', reasoningChars: 0, outputChars: 0 },
    { type: 'delta', text: '你好' },
    { type: 'progress', stage: 'generating', reasoningChars: 0, outputChars: 2 },
    { type: 'delta', text: '，Mira。' },
    { type: 'result', text: '你好，Mira。', model: { provider: 'deepseek', model: 'chat' }, truncated: false },
  ]
  const raw = `${events.map(event => JSON.stringify(event)).join('\n')}\n`
  const stream = new ReadableStream({
    start(controller) {
      const bytes = new TextEncoder().encode(raw)
      for (let offset = 0; offset < bytes.length; offset += 3) controller.enqueue(bytes.slice(offset, offset + 3))
      controller.close()
    },
  })
  const response = new Response(stream, { status: 200, headers: { 'content-type': 'application/x-ndjson; charset=utf-8' } })
  const deltas = []
  const progress = []
  const result = await readAuditionResponse(response, { onDelta: text => deltas.push(text), onProgress: event => progress.push(event) })
  assert.equal(deltas.join(''), '你好，Mira。')
  assert.equal(result.text, '你好，Mira。')
  assert.deepEqual(result.model, { provider: 'deepseek', model: 'chat' })
  assert.equal(result.truncated, false)
  assert.equal(progress.at(-1).stage, 'generating')

  const missing = await auditionResponse(`${JSON.stringify(events[1])}\n`)
  await assert.rejects(() => readAuditionResponse(missing), error => error.code === 'audition-invalid-stream')
  const failed = await auditionResponse(`${JSON.stringify({ type: 'error', code: 'audition-failed', message: 'Nope.' })}\n`)
  await assert.rejects(() => readAuditionResponse(failed), error => error.code === 'audition-failed')
  const malformed = await auditionResponse('not json\n')
  await assert.rejects(() => readAuditionResponse(malformed), error => error.code === 'audition-invalid-stream')
  const json = new Response(JSON.stringify({ text: 'Hello.', model: { provider: 'p', model: 'm' }, truncated: true }), {
    status: 200, headers: { 'content-type': 'application/json' },
  })
  assert.deepEqual(await readAuditionResponse(json), { text: 'Hello.', model: { provider: 'p', model: 'm' }, truncated: true })
  const refused = new Response(JSON.stringify({ code: 'ai-unavailable', message: 'No model.' }), {
    status: 503, headers: { 'content-type': 'application/json' },
  })
  await assert.rejects(() => readAuditionResponse(refused), error => error.code === 'ai-unavailable')
  const controller = new AbortController()
  controller.abort()
  await assert.rejects(() => readAuditionResponse(missing, {}, controller.signal), error => error.code === 'ai-cancelled')
}

// Audition initial render: the right-hand stage is present with an empty draft,
// its composer is disabled, and the model picker has its own DOM ids.
{
  const translate = key => locales.zh[key] ?? key
  const tree = AuditionPanel({
    draft: { name: '', contextGroups: defaultContextGroups() },
    t: translate,
    aiModelCatalog: normalizeAiModelCatalog({ catalogAvailable: true, providers: [{ id: 'p', name: 'P', models: [{ id: 'm', name: 'M' }] }], defaultSelection: { provider: 'p', model: 'm' } }),
    aiModelStatus: 'ready',
    aiModelChoice: null,
    onChooseAiModel() {},
    runAudition() { throw new Error('must not run on initial render') },
  })
  assert.equal(tree.props.className.includes('pw-audition'), true)
  assert.equal(tree.props['aria-label'], locales.zh['workbench.auditionTitle'])
  const walk = (node, out = []) => {
    if (Array.isArray(node)) { for (const item of node) walk(item, out); return out }
    if (node === null || typeof node !== 'object') return out
    out.push(node)
    if (node.children !== undefined) walk(node.children, out)
    return out
  }
  const nodes = walk(tree)
  const textarea = nodes.find(node => node.type === 'textarea')
  const picker = nodes.find(node => node.props?.id === 'pw-audition-model')
  assert.equal(textarea.props.disabled, true)
  assert.ok(textarea.props.placeholder.length > 0)
  assert.ok(picker)
  assert.ok(nodes.some(node => node.type === 'button' && node.props.type === 'submit' && node.props.disabled === true))
  assert.ok(nodes.some(node => node.props && node.props.role === 'note'))
}

// Audition and persona writes keep browser state in sync from small deltas.
{
  const previousFetch = globalThis.fetch
  const first = { id: 'first', name: 'First', revision: 1, avatar: 'data:image/png;base64,QQ==', prompt: 'P', userAddress: 'you' }
  const second = { id: 'second', name: 'Second', revision: 1, avatar: 'data:image/png;base64,Qg==', prompt: 'Q', userAddress: 'you' }
  const requested = []
  globalThis.fetch = async (url, init = {}) => {
    requested.push({ url, method: init.method ?? 'GET', body: init.body === undefined ? undefined : JSON.parse(init.body) })
    if (url === 'persona-workbench/state') return new Response(JSON.stringify({ personas: [first], selections: { s1: 'first' } }), { status: 200, headers: { 'content-type': 'application/json' } })
    if (url === 'persona-workbench/personas/save') {
      const input = JSON.parse(init.body)
      return new Response(JSON.stringify({ savedPersonaId: input.id ?? 'second', savedPersona: input.id === 'first' ? { ...first, name: 'First edited', revision: 2 } : second }), { status: 200, headers: { 'content-type': 'application/json' } })
    }
    if (url === 'persona-workbench/personas/import') return new Response(JSON.stringify({ importedCount: 1, skippedNames: [], importedPersonas: [second] }), { status: 200, headers: { 'content-type': 'application/json' } })
    if (url === 'persona-workbench/sessions/select') return new Response(JSON.stringify({ selectedPersonaId: 'first', selections: { s1: 'first', s2: 'first' } }), { status: 200, headers: { 'content-type': 'application/json' } })
    if (url === 'persona-workbench/personas/delete') return new Response(JSON.stringify({ deletedPersonaId: 'first', selections: { s2: 'first' } }), { status: 200, headers: { 'content-type': 'application/json' } })
    throw new Error(`unexpected fetch ${url}`)
  }
  try {
    const store = createWorkbenchStore()
    await store.load()
    assert.deepEqual(store.source.getSnapshot().personas, [first])
    let payload = await store.savePersona({ id: 'first', name: 'First edited', userAddress: 'you', prompt: 'P' })
    assert.equal(payload.personas.length, 1)
    assert.equal(payload.personas[0].name, 'First edited')
    assert.equal(payload.personas[0].avatar, first.avatar, 'an unchanged existing avatar survives a delta save')
    assert.equal(store.source.getSnapshot().personas[0].revision, 2)
    payload = await store.importPersonas({ format: 'dsh-persona-workbench', version: 1, personas: [] })
    assert.equal(payload.personas.length, 2)
    assert.deepEqual(store.source.getSnapshot().personas.map(persona => persona.id), ['first', 'second'])
    payload = await store.selectPersona('s2', 'first')
    assert.deepEqual(payload.selections, { s1: 'first', s2: 'first' })
    assert.equal(store.source.getSnapshot().selections.s2, 'first')
    payload = await store.deletePersona('first')
    assert.deepEqual(store.source.getSnapshot().personas.map(persona => persona.id), ['second'])
    assert.deepEqual(payload.personas, store.source.getSnapshot().personas)
    assert.equal(JSON.stringify(requested.find(call => call.url.endsWith('/personas/delete')).body), '{"id":"first"}')
    store.dispose()
  } finally {
    globalThis.fetch = previousFetch
  }
}

// Avatar encoding prefers WebP but keeps a transparent PNG fallback when the
// browser's canvas cannot encode WebP and returns another type instead.
{
  const previousDocument = globalThis.document
  const previousFileReader = globalThis.FileReader
  const source = { width: 32, height: 32, bitmap: {} }
  const view = { zoom: 1, centerX: 0.5, centerY: 0.5 }
  const makeDocument = (webpType) => ({
    createElement(tag) {
      assert.equal(tag, 'canvas')
      return {
        width: 0,
        height: 0,
        getContext() { return { clearRect() {}, drawImage() {}, imageSmoothingEnabled: true, imageSmoothingQuality: 'high' } },
        toBlob(callback, type) {
          if (type === 'image/webp') {
            if (webpType === null) callback(new Blob([Buffer.from('not-supported')], { type: 'image/png' }))
            else callback(new Blob([Buffer.from('fake-webp')], { type: webpType }))
            return
          }
          if (type === 'image/png') callback(new Blob([Buffer.from('fake-png')], { type: 'image/png' }))
          else callback(null)
        },
      }
    },
  })
  class MockFileReader {
    readAsDataURL(blob) {
      blob.arrayBuffer().then((buffer) => {
        this.result = `data:${blob.type};base64,${Buffer.from(buffer).toString('base64')}`
        if (typeof this.onload === 'function') this.onload()
      })
    }
  }
  try {
    globalThis.FileReader = MockFileReader
    globalThis.document = makeDocument('image/webp')
    const webp = await encodeAvatarWebp(source, view)
    assert.ok(webp.startsWith(AVATAR_DATA_PREFIX))
    globalThis.document = makeDocument(null)
    const png = await encodeAvatarWebp(source, view)
    assert.ok(png.startsWith(AVATAR_PNG_DATA_PREFIX), 'a canvas that returns PNG instead of WebP yields a PNG avatar')
  } finally {
    if (previousDocument === undefined) delete globalThis.document
    else globalThis.document = previousDocument
    if (previousFileReader === undefined) delete globalThis.FileReader
    else globalThis.FileReader = previousFileReader
  }
}

// v2.12.0: reasoning display, Markdown helpers, and capped streaming text.
{
  assert.deepEqual(appendCappedText('ab', 'cd', 10), { text: 'abcd', truncated: false })
  assert.deepEqual(appendCappedText('😀', 'x', 2), { text: '😀x', truncated: false })
  const cappedEj = appendCappedText('', '😀😀😀', 2)
  assert.equal(cappedEj.text, '😀😀')
  assert.equal(cappedEj.truncated, true)
  assert.equal(textCodePointCount(cappedEj.text), 2)
  assert.equal(appendCappedText('', 'x', 0).truncated, true)
  let display = emptyAiDisplay()
  display = appendAiDisplay(display, 'reasoning', '先想')
  display = appendAiDisplay(display, 'rawText', '{"a":1}')
  assert.equal(display.reasoning, '先想')
  assert.equal(display.rawText, '{"a":1}')
  assert.equal(display.reasoningTruncated, false)
  const bigDisplay = appendAiDisplay(emptyAiDisplay(), 'reasoning', 'x'.repeat(65_537))
  assert.equal(textCodePointCount(bigDisplay.reasoning), 65_536)
  assert.equal(bigDisplay.reasoningTruncated, true)
  const merged = displayFromAiResult(display, {
    text: '{"a":1}', rawText: '{"a":1}', reasoning: '完整思考', reasoningTruncated: false, outputTruncated: false,
  })
  assert.equal(merged.reasoning, '完整思考')
  assert.equal(merged.rawText, '{"a":1}')
  const legacy = displayFromAiResult(emptyAiDisplay(), { text: '{"ok":true}' })
  assert.equal(legacy.rawText, '{"ok":true}')
  assert.equal(legacy.reasoning, '')
}

{
  const markdown = [
    'Before ![alt](https://example.test/a.png) and `![inline](https://example.test/b.png)`.',
    '```md',
    '![fenced](https://example.test/c.png)',
    '```',
    'After ![ref][pic]',
  ].join('\n')
  const neutral = neutralizeMarkdownImages(markdown)
  assert.ok(neutral.includes('Before !\\[alt](https://example.test/a.png)'))
  assert.ok(neutral.includes('`![inline](https://example.test/b.png)`'))
  assert.ok(neutral.includes('![fenced](https://example.test/c.png)'))
  assert.ok(neutral.includes('After !\\[ref][pic]'))
  assert.equal(neutralizeMarkdownImages('a\r\nb\r\n'), 'a\nb\n')
  assert.equal(aiOutputLooksJson('  {"a":1}'), true)
  assert.equal(aiOutputLooksJson('[1]'), true)
  assert.equal(aiOutputLooksJson('plain'), false)
  const pretty = aiOutputToMarkdown('{"a":1}', true)
  assert.ok(pretty.startsWith('```json\n'))
  assert.ok(pretty.endsWith('\n```'))
  assert.deepEqual(JSON.parse(pretty.slice('```json\n'.length, -'\n```'.length)), { a: 1 })
  const partial = aiOutputToMarkdown('{"a":', false)
  assert.ok(partial.startsWith('```json\n{"a":\n```'))
  const tricky = aiOutputToMarkdown(JSON.stringify({ code: '```' }), true)
  assert.ok(tricky.startsWith('````json\n'))
  assert.ok(tricky.endsWith('\n````'))
  assert.equal(aiOutputToMarkdown('# Title\n\nText', true), '# Title\n\nText')
  const fence = markdownFenceFor('a ``` b')
  assert.equal(fence.open, '````json')
  assert.equal(fence.close, '````')
}

{
  const t = (key, params) => params === undefined ? key : `${key} ${JSON.stringify(params)}`
  const fallback = AiMarkdown({ text: '# Hi\n\n![x](https://example.test/x.png)', t })
  assert.equal(fallback.type, 'div')
  assert.equal(fallback.props.className, 'pw-mdFallback')
  assert.ok(fallback.children[0].includes('# Hi'))
  const closed = AiThinkingBlock({ text: '想法', t })
  assert.equal(closed.type, 'details')
  assert.equal(Object.prototype.hasOwnProperty.call(closed.props, 'open'), false)
  const panels = AiResponsePanels({ reasoning: '想法', rawText: '{"a":1}', t })
  assert.equal(panels.type, 'div')
  assert.equal(panels.props.className, 'pw-aiResponse')
  const thought = panels.children.find(child => child && child.type === AiThinkingBlock)
  const raw = panels.children.find(child => child && child.type === AiRawOutput)
  assert.ok(thought)
  assert.ok(raw)
  assert.equal(thought.props.open, undefined)
  const opened = AiResponsePanels({ reasoning: '想法', t, thinkingOpen: true, onThinkingToggle() {} })
  const openThought = opened.children.find(child => child && child.type === AiThinkingBlock)
  assert.equal(openThought.props.open, true)
  const incomplete = AiResponsePanels({ reasoning: '想法', t, incomplete: true })
  assert.ok(incomplete.children.some(child => child && child.type === 'p'
    && typeof child.props.className === 'string'
    && child.props.className.includes('pw-aiDisplayIncomplete')))
  const rawOutput = AiRawOutput({ text: '{"a":1}', streaming: false, t })
  assert.equal(rawOutput.type, 'div')
  assert.equal(rawOutput.props.className, 'pw-modelOutput')
}

{
  const encoder = new TextEncoder()
  const raw = [
    JSON.stringify({ type: 'reasoning', text: '先想' }),
    JSON.stringify({ type: 'reasoning', text: '再想' }),
    JSON.stringify({ type: 'delta', text: '{"a":' }),
    JSON.stringify({ type: 'delta', text: '1}' }),
    JSON.stringify({
      type: 'result', text: '{"a":1}', rawText: '{"a":1}', reasoning: '先想再想',
      reasoningTruncated: false, outputTruncated: false,
    }),
  ].join('\n') + '\n'
  const bytes = encoder.encode(raw)
  const response = new Response(new ReadableStream({
    start(controller) {
      controller.enqueue(bytes.slice(0, 7))
      controller.enqueue(bytes.slice(7))
      controller.close()
    },
  }), { status: 200, headers: { 'content-type': 'application/x-ndjson; charset=utf-8' } })
  const reasoning = []
  const output = []
  const result = await readAiProgressResponse(response, {
    onProgress() {},
    onReasoning: text => reasoning.push(text),
    onOutput: text => output.push(text),
  })
  assert.equal(result.text, '{"a":1}')
  assert.equal(result.rawText, '{"a":1}')
  assert.equal(result.reasoning, '先想再想')
  assert.equal(reasoning.join(''), '先想再想')
  assert.equal(output.join(''), '{"a":1}')
  assert.equal(result.reasoningTruncated, false)
  assert.equal(result.outputTruncated, false)

  const failed = new Response([
    JSON.stringify({ type: 'reasoning', text: '部分思考' }),
    JSON.stringify({ type: 'error', code: 'ai-failed', message: 'failed' }),
  ].join('\n') + '\n', { status: 200, headers: { 'content-type': 'application/x-ndjson; charset=utf-8' } })
  const partialReasoning = []
  await assert.rejects(
    readAiProgressResponse(failed, { onReasoning: text => partialReasoning.push(text) }),
    error => error.code === 'ai-failed',
  )
  assert.equal(partialReasoning.join(''), '部分思考')
}

{
  const raw = [
    JSON.stringify({ type: 'reasoning', text: '先想' }),
    JSON.stringify({ type: 'reasoning', text: '再想' }),
    JSON.stringify({ type: 'delta', text: '# 标题' }),
    JSON.stringify({
      type: 'result', text: '# 标题', model: { provider: 'deepseek', model: 'chat' }, truncated: false,
      reasoning: '先想再想', reasoningTruncated: false,
    }),
  ].join('\n') + '\n'
  const thoughts = []
  const deltas = []
  const result = await readAuditionResponse(auditionResponse(raw), {
    onDelta: text => deltas.push(text),
    onReasoning: text => thoughts.push(text),
  })
  assert.equal(result.text, '# 标题')
  assert.equal(result.reasoning, '先想再想')
  assert.equal(result.reasoningTruncated, false)
  assert.equal(thoughts.join(''), '先想再想')
  assert.equal(deltas.join(''), '# 标题')
}

{
  const model = { provider: 'deepseek', model: 'chat' }
  let state = emptyAuditionState()
  state = auditionReducer(state, { type: 'start', userText: 'Hi', draft: { name: 'Mira' }, name: 'Mira', startedAt: 1 })
  state = auditionReducer(state, { type: 'reasoning', text: '思考中' })
  state = auditionReducer(state, { type: 'delta', text: '# 回复' })
  assert.equal(state.pending.reasoning, '思考中')
  state = auditionReducer(state, { type: 'thinking', key: 'assistant-0', open: true })
  assert.equal(state.thinkingOpen['assistant-0'], true)
  state = auditionReducer(state, {
    type: 'commit',
    result: { text: '# 回复', model, truncated: false, reasoning: '思考中', reasoningTruncated: false },
  })
  assert.equal(state.session.messages[1].reasoning, '思考中')
  assert.equal(state.session.messages[1].text, '# 回复')
  assert.equal(state.thinkingOpen['assistant-0'], true)
  state = auditionReducer(state, { type: 'start', userText: 'Retry', draft: { name: 'Mira' }, name: 'Mira', startedAt: 2 })
  state = auditionReducer(state, { type: 'thinking', key: 'assistant-1', open: true })
  state = auditionReducer(state, { type: 'reasoning', text: 'partial' })
  state = auditionReducer(state, { type: 'fail', restoreInput: true })
  assert.equal(state.thinkingOpen['assistant-1'] === true, false)
  assert.equal(state.thinkingOpen['assistant-0'], true)
  state = auditionReducer(state, { type: 'restart' })
  assert.deepEqual(state.thinkingOpen, {})
  assert.equal(clientSource.includes('previous.map(message => ({ role: message.role, text: message.text }))'), true)
  const reasoningPayload = buildAiAssistPayload(
    { ...template.draft, reasoning: 'SECRET-REASONING' }, ['appearance'], 'fill', '', key => key,
  )
  assert.equal(JSON.stringify(reasoningPayload).includes('SECRET-REASONING'), false)
}

// v2.12.2 hardening: stable UI keys, safe filenames, and NDJSON line limits.
{
  const first = { question: 'Q1', answer: 'A1' }
  const second = { question: 'Q2', answer: 'A2' }
  const firstKey = stableRowKey(first)
  assert.equal(stableRowKey(first), firstKey)
  const edited = { ...first, question: 'Q1 changed' }
  assert.equal(stableRowKey(edited), firstKey, 'spreading an edited row keeps its UI key')
  assert.notEqual(stableRowKey(second), firstKey)
  assert.equal(JSON.stringify(edited).includes('row-'), false)
  assert.deepEqual(Object.keys(edited), ['question', 'answer'])
  const remaining = [first, second].filter((_, index) => index !== 0)
  assert.equal(stableRowKey(remaining[0]), stableRowKey(second))
}

{
  assert.equal(characterCardFileName('CON', 'json'), '_CON.json')
  assert.equal(characterCardFileName('CON.txt', 'json'), '_CON.txt.json')
  for (const name of ['con', 'PRN', 'AUX', 'NUL', 'COM1', 'com9', 'LPT9', 'CON.txt', 'NUL .md', 'PRN.', 'AUX...']) {
    const output = characterCardFileName(name, 'json')
    const base = output.slice(0, -'.json'.length)
    assert.equal(/^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i.test(base), false, `reserved name slipped through: ${name}`)
  }
  assert.equal(characterCardFileName('COM0', 'json'), 'COM0.json')
  const emojiName = characterCardFileName('😀'.repeat(100), 'json')
  const emojiBase = emojiName.slice(0, -'.json'.length)
  assert.equal(Array.from(emojiBase).length, 80)
  assert.equal(new TextDecoder().decode(new TextEncoder().encode(emojiBase)), emojiBase, 'no lone surrogate was produced')
  assert.equal(characterCardFileName(`${'a'.repeat(79)}.bbb`, 'json'), `${'a'.repeat(79)}.json`)
  assert.equal(characterCardFileName('  ', 'json'), 'persona.json')
  assert.equal(characterCardFileName('A/B:C*D?', 'json'), 'A_B_C_D_.json')
}

{
  const oversizedLine = JSON.stringify({
    type: 'result', text: 'ok', padding: 'x'.repeat(AI_STREAM_LINE_MAX_CHARS),
  })
  assert.ok(oversizedLine.length > AI_STREAM_LINE_MAX_CHARS)
  await assert.rejects(
    readAiProgressResponse(new Response(`${oversizedLine}\n`, { status: 200, headers: ndjsonHeaders })),
    error => error.code === 'ai-stream-too-large',
  )
  await assert.rejects(
    readAuditionResponse(auditionResponse(`${oversizedLine}\n`)),
    error => error.code === 'ai-stream-too-large',
  )
  const unterminated = 'x'.repeat(AI_STREAM_LINE_MAX_CHARS + 1)
  await assert.rejects(
    readAiProgressResponse(new Response(unterminated, { status: 200, headers: ndjsonHeaders })),
    error => error.code === 'ai-stream-too-large',
  )
  await assert.rejects(
    readAuditionResponse(auditionResponse(unterminated)),
    error => error.code === 'ai-stream-too-large',
  )
}

// v2.13.0 fixed blind comparison: slot mapping, judge/reveal, tally, and state isolation.
{
  const straight = assignCompareSlots(false)
  const flipped = assignCompareSlots(true)
  assert.deepEqual(straight, { 1: 'baseline', 2: 'current' })
  assert.deepEqual(flipped, { 1: 'current', 2: 'baseline' })
  assert.deepEqual(compareReveal(straight), { baselineSlot: 1, currentSlot: 2 })
  assert.deepEqual(compareReveal(flipped), { baselineSlot: 2, currentSlot: 1 })
  assert.equal(compareOutcome(straight, 'slot1'), 'baseline')
  assert.equal(compareOutcome(straight, 'slot2'), 'current')
  assert.equal(compareOutcome(flipped, 'slot1'), 'current')
  assert.equal(compareOutcome(flipped, 'slot2'), 'baseline')
  assert.equal(compareOutcome(flipped, 'same'), 'same')
  assert.equal(compareOutcome(flipped, 'slot3'), null)
  let tally = emptyCompareState().tally
  tally = addCompareTally(tally, 'baseline')
  tally = addCompareTally(tally, 'current')
  tally = addCompareTally(tally, 'same')
  assert.deepEqual(tally, { rounds: 3, baselineWins: 1, currentWins: 1, same: 1 })
}

{
  const baseDraft = { ...template.draft, name: 'Base', prompt: 'Base prompt.', voice: 'dsh:stella' }
  const editedDraft = { ...baseDraft, prompt: 'Edited prompt.' }
  assert.equal(compareDraftsDiffer(baseDraft, { ...baseDraft, avatar: 'data:image/png;base64,AAAA', voice: 'dsh:nova', tagsText: 'x' }), false)
  assert.equal(compareDraftsDiffer(baseDraft, editedDraft), true)
  const payload = compareMessagePayload(baseDraft, 'Same question', null)
  assert.deepEqual(payload.messages, [{ role: 'user', text: 'Same question' }])
  assert.equal(payload.aiModel, undefined)
  const editedPayload = compareMessagePayload(editedDraft, 'Same question', { provider: 'p', model: 'm' })
  assert.equal(editedPayload.messages[0].text, 'Same question')
  assert.deepEqual(editedPayload.aiModel, { provider: 'p', model: 'm' })
  editedDraft.prompt = 'Changed after payload build.'
  assert.equal(editedPayload.draft.prompt, 'Edited prompt.', 'request payload keeps its pinned snapshot')
  assert.notEqual(compareDraftKey(baseDraft), compareDraftKey(editedPayload.draft))
}

{
  const baseDraft = { ...template.draft, name: 'Base', prompt: 'Base prompt.' }
  const currentDraft = { ...baseDraft, prompt: 'Current prompt.' }
  const baselineSnapshot = auditionDraftPayload(baseDraft)
  const startState = (slots, id = 1) => {
    let s = emptyCompareState()
    s = compareReducer(s, { type: 'prompt', value: 'Same question' })
    s = compareReducer(s, { type: 'baselineCapture', snapshot: baselineSnapshot, name: 'Base' })
    return compareReducer(s, {
      type: 'start', id, prompt: 'Same question', slots,
      snapshots: { 1: slots[1] === 'baseline' ? baselineSnapshot : auditionDraftPayload(currentDraft), 2: slots[2] === 'baseline' ? baselineSnapshot : auditionDraftPayload(currentDraft) },
      names: { baseline: 'Base', current: 'Current' }, requestedModel: null, startedAt: 1,
    })
  }
  let state = startState(assignCompareSlots(true))
  assert.equal(state.phase, 'running')
  assert.equal(state.round.outcome, null)
  state = compareReducer(state, { type: 'reasoning', slot: 1, text: 'thinking' })
  state = compareReducer(state, { type: 'delta', slot: 1, text: 'Reply 1' })
  state = compareReducer(state, { type: 'progress', slot: 1, progress: { stage: 'generating', reasoningChars: 8, outputChars: 7 } })
  assert.equal(state.round.results[1].reasoning, 'thinking')
  assert.equal(state.round.results[1].text, 'Reply 1')
  state = compareReducer(state, {
    type: 'complete', slot: 1,
    result: { text: 'Reply 1', model: { provider: 'p', model: 'm' }, truncated: false, reasoning: 'thinking', reasoningTruncated: false },
  })
  assert.equal(state.phase, 'running', 'one finished side is not enough to judge')
  assert.equal(state.tally.rounds, 0)
  state = compareReducer(state, {
    type: 'complete', slot: 2,
    result: { text: 'Reply 2', model: { provider: 'p', model: 'm' }, truncated: false, reasoning: '', reasoningTruncated: false },
  })
  assert.equal(state.phase, 'judging')
  assert.equal(state.round.verdict, null)
  assert.equal(state.tally.rounds, 0, 'no tally is written before the author judges')
  state = compareReducer(state, { type: 'verdict', choice: 'slot1' })
  assert.equal(state.phase, 'revealed')
  assert.equal(state.round.outcome, 'current')
  assert.equal(state.round.verdict, 'slot1')
  assert.deepEqual(state.tally, { rounds: 1, baselineWins: 0, currentWins: 1, same: 0 })
  state = compareReducer(state, { type: 'thinking', slot: 1, open: true })
  assert.equal(state.thinkingOpen['1:1'], true)
  state = compareReducer(state, { type: 'resetRound' })
  assert.equal(state.phase, 'idle')
  assert.equal(state.round, null)
  assert.equal(state.baselineName, 'Base')
  assert.equal(state.prompt, 'Same question')
  assert.equal(state.tally.rounds, 1, 'another round keeps the in-memory tally')
  assert.deepEqual(state.thinkingOpen, {})
  state = compareReducer(state, { type: 'baselineCapture', snapshot: auditionDraftPayload(currentDraft), name: 'Current' })
  assert.equal(state.baselineName, 'Current')
  assert.deepEqual(state.tally, { rounds: 0, baselineWins: 0, currentWins: 0, same: 0 })

  let mismatch = startState(assignCompareSlots(false), 2)
  mismatch = compareReducer(mismatch, { type: 'complete', slot: 1, result: { text: 'A', model: { provider: 'p', model: 'm' }, truncated: false } })
  mismatch = compareReducer(mismatch, { type: 'complete', slot: 2, result: { text: 'B', model: { provider: 'q', model: 'm' }, truncated: false } })
  assert.equal(mismatch.phase, 'failed')
  assert.equal(mismatch.error, 'audition-compare-model-mismatch')
  assert.equal(mismatch.tally.rounds, 0)
  assert.equal(compareReducer(mismatch, { type: 'verdict', choice: 'slot1' }).tally.rounds, 0)

  let failed = startState(assignCompareSlots(false), 3)
  failed = compareReducer(failed, { type: 'fail', slot: 1, code: 'audition-failed' })
  assert.equal(failed.phase, 'failed')
  assert.equal(failed.error, 'audition-failed')
  assert.equal(failed.round.results[1].status, 'failed')
  assert.equal(failed.tally.rounds, 0)
  failed = compareReducer(failed, { type: 'resetRound', notice: 'workbench.auditionStopped' })
  assert.equal(failed.phase, 'idle')
  assert.equal(failed.notice, 'workbench.auditionStopped')
  assert.equal(failed.tally.rounds, 0)
  assert.equal(failed.prompt, 'Same question')
}

const walkRenderedTree = (node, out = []) => {
  if (Array.isArray(node)) { for (const item of node) walkRenderedTree(item, out); return out }
  if (node === null || typeof node !== 'object') return out
  out.push(node)
  if (node.children !== undefined) walkRenderedTree(node.children, out)
  return out
}

const renderedText = (node) => {
  if (node === null || node === undefined) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(renderedText).join(' ')
  return renderedText(node.children)
}

// The header toolbar keeps the same controls, labels and disabled states.
{
  const t = (key, values = {}) => {
    let text = locales.zh[key] ?? key
    for (const [name, value] of Object.entries(values)) text = text.replaceAll(`{${name}}`, String(value))
    return text
  }
  const calls = []
  const refs = {
    aiTriggerRef: { current: null },
    profileInputRef: { current: { click: () => calls.push(['profile-click']) } },
    fileInputRef: { current: { click: () => calls.push(['json-click']) } },
  }
  const actions = {
    onTemplate: id => calls.push(['template', id]),
    onAiImport: () => calls.push(['ai-import']),
    onTemplateDownload: () => calls.push(['template-download']),
    onProfileFile: () => calls.push(['profile-file']),
    onJsonImport: () => calls.push(['json-import']),
    onExportJson: () => calls.push(['export']),
    onNew: () => calls.push(['new']),
    onChangeLocale: id => calls.push(['locale', id]),
  }
  const tree = PersonaHeader({
    t,
    localeActive: 'zh',
    headerDisabled: false,
    creating: true,
    busy: null,
    personaCount: 0,
    refs,
    actions,
  })
  const nodes = walkRenderedTree(tree)
  const button = label => nodes.find(node => node.type === 'button' && node.children.includes(label))
  const template = nodes.find(node => node.type === 'select' && node.props['aria-label'] === t('workbench.templatePick'))
  assert.ok(template)
  assert.equal(button(t('workbench.new')).props.disabled, true)
  assert.equal(button(t('workbench.export')).props.disabled, true)
  assert.equal(template.props.disabled, false)
  assert.equal(nodes.find(node => node.props.ref === refs.aiTriggerRef).props.title, t('workbench.aiImportTitle'))
  const files = nodes.filter(node => node.type === 'input' && node.props.type === 'file')
  assert.equal(files.length, 2)
  assert.match(files[0].props.accept, /image\/png/)
  assert.match(files[1].props.accept, /\.json/)
  template.props.onChange({ target: { value: 'template-id' } })
  button(t('workbench.aiImport')).props.onClick()
  button(t('workbench.importProfile')).props.onClick()
  button(t('workbench.jsonTemplate')).props.onClick()
  button(t('workbench.import')).props.onClick()
  button(t('workbench.new')).props.onClick()
  assert.deepEqual(calls, [
    ['template', 'template-id'],
    ['ai-import'],
    ['profile-click'],
    ['template-download'],
    ['json-click'],
    ['new'],
  ])
}

// The persona list keeps its counts, empty states, selection and callbacks.
{
  const t = (key, values = {}) => {
    let text = locales.zh[key] ?? key
    for (const [name, value] of Object.entries(values)) text = text.replaceAll(`{${name}}`, String(value))
    return text
  }
  const persona = {
    id: 'one',
    name: 'Mira',
    origin: 'Archive',
    identity: 'Archivist',
    background: '',
    prompt: 'Prompt',
    favorite: true,
    tags: ['a', 'b', 'c', 'd'],
    avatar: '',
  }
  const usage = new Map([['one', 2]])
  const calls = []
  const actions = {
    onSelect: id => calls.push(['select', id]),
    onQueryChange: value => calls.push(['query', value]),
    onFavoritesChange: value => calls.push(['favorites', value]),
  }
  const tree = PersonaListPane({
    t,
    personas: [persona],
    filteredPersonas: [persona],
    query: '',
    favoritesOnly: false,
    usage,
    selectedId: 'one',
    creating: false,
    rowDisabled: false,
    actions,
  })
  const nodes = walkRenderedTree(tree)
  const row = nodes.find(node => node.type === 'button' && node.props.className === 'pw-row pw-rowActive')
  assert.ok(row)
  assert.equal(row.props['aria-pressed'], true)
  assert.equal(row.props.disabled, false)
  const rowText = renderedText(row)
  assert.ok(rowText.includes('Archivist'))
  assert.ok(rowText.includes(t('workbench.usage', { count: 2 })))
  assert.ok(rowText.includes('a · b · c …'))
  row.props.onClick()
  const search = nodes.find(node => node.type === 'input' && node.props.type === 'search')
  search.props.onChange({ target: { value: 'mira' } })
  const favorite = nodes.find(node => node.type === 'input' && node.props.type === 'checkbox')
  favorite.props.onChange({ target: { checked: true } })
  assert.deepEqual(calls, [['select', 'one'], ['query', 'mira'], ['favorites', true]])
  assert.ok(nodes.some(node => typeof node.children?.find === 'function' && node.children.includes(t('workbench.listCount', { count: 1 }))))

  const disabledTree = PersonaListPane({
    t, personas: [persona], filteredPersonas: [], query: 'zzz', favoritesOnly: false, usage,
    selectedId: null, creating: false, rowDisabled: true, actions,
  })
  const disabledNodes = walkRenderedTree(disabledTree)
  assert.ok(renderedText(disabledNodes.find(node => node.type === 'div' && node.props.className === 'pw-empty')).includes(t('workbench.noMatchTitle')))
  assert.ok(disabledNodes.some(node => typeof node.children?.find === 'function'
    && node.children.includes(t('workbench.listCountFiltered', { shown: 0, total: 1 }))))
  assert.equal(disabledNodes.find(node => node.type === 'input' && node.props.type === 'search').props.value, 'zzz')

  const emptyNodes = walkRenderedTree(PersonaListPane({
    t, personas: [], filteredPersonas: [], query: '', favoritesOnly: false, usage,
    selectedId: null, creating: false, rowDisabled: false, actions,
  }))
  assert.ok(renderedText(emptyNodes.find(node => node.type === 'div' && node.props.className === 'pw-empty')).includes(t('workbench.emptyTitle')))
  assert.equal(emptyNodes.some(node => node.type === 'input' && node.props.type === 'search'), false)
}

// Import preview keeps counts, required-field warnings, carry toggle and actions.
{
  const t = (key, values = {}) => {
    let text = locales.zh[key] ?? key
    for (const [name, value] of Object.entries(values)) text = text.replaceAll(`{${name}}`, String(value))
    return text
  }
  const calls = []
  const actions = {
    onToggleCarry: () => calls.push(['toggle-carry']),
    onUpdateField: field => calls.push(['update-field', field]),
    onToggleField: field => calls.push(['toggle-field', field]),
    onUpdateDialogue: () => calls.push(['update-dialogue']),
    onAddDialogue: () => calls.push(['add-dialogue']),
    onRemoveDialogue: () => calls.push(['remove-dialogue']),
    onApply: () => calls.push(['apply']),
    onCancel: () => calls.push(['cancel']),
    onConfirmReplace: () => calls.push(['confirm-replace']),
    onBackFromReplace: () => calls.push(['back-from-replace']),
  }
  const preview = {
    fileName: 'profile.md',
    draft: { name: 'Mira', origin: 'Archive', userAddress: '', prompt: '' },
    included: { name: true, origin: true },
    cardCarry: { keep: 'me' },
    includeCarry: false,
    preservedFields: ['first_mes'],
    preservedBytes: 2048,
    preservationIssue: null,
    cardSpec: null,
  }
  const tree = ImportPreviewPanel({ t, preview, replaceConfirm: false, busy: null, pending: 0, actions })
  const nodes = walkRenderedTree(tree)
  const button = label => nodes.find(node => node.type === 'button' && node.children.includes(label))
  const text = renderedText(tree)
  assert.ok(text.includes(t('workbench.importPreviewCount', { count: 2, selected: 2 })))
  assert.ok(text.includes(t('workbench.importPreviewKeepCarry', { kb: 2 })))
  assert.ok(text.includes(t('workbench.userAddressLabel')))
  assert.ok(text.includes(t('workbench.promptLabel')))
  const carry = nodes.find(node => node.type === 'input' && node.props.type === 'checkbox')
  assert.equal(carry.props.checked, false)
  carry.props.onChange()
  button(t('workbench.importPreviewApply')).props.onClick()
  button(t('workbench.importPreviewCancel')).props.onClick()
  assert.deepEqual(calls, [['toggle-carry'], ['apply'], ['cancel']])

  const locked = ImportPreviewPanel({
    t,
    preview: { ...preview, included: { name: false } },
    replaceConfirm: false,
    busy: null,
    pending: 3,
    actions,
  })
  const lockedNodes = walkRenderedTree(locked)
  assert.equal(lockedNodes.find(node => node.type === 'button' && node.children.includes(t('workbench.importPreviewApply'))).props.disabled, true)

  const replacing = ImportPreviewPanel({
    t, preview, replaceConfirm: true, busy: null, pending: 0, actions,
  })
  const replaceNodes = walkRenderedTree(replacing)
  const replaceButton = label => replaceNodes.find(node => node.type === 'button' && node.children.includes(label))
  assert.equal(replaceButton(t('workbench.importPreviewApply')), undefined)
  replaceButton(t('workbench.importPreviewReplace')).props.onClick()
  replaceButton(t('workbench.importPreviewBack')).props.onClick()
  assert.deepEqual(calls.slice(-2), [['confirm-replace'], ['back-from-replace']])
}

// AI import keeps its source/streaming/pending controls, Escape order and callbacks.
{
  const t = (key, values = {}) => {
    let text = locales.zh[key] ?? key
    for (const [name, value] of Object.entries(values)) text = text.replaceAll(`{${name}}`, String(value))
    return text
  }
  const calls = []
  const refs = {
    triggerRef: { current: null },
    sourceRef: { current: null },
    confirmRef: { current: null },
    stopRef: { current: null },
    fileInputRef: { current: { click: () => calls.push(['file-click']) } },
  }
  const actions = {
    onChooseModel: value => calls.push(['model', value]),
    onStart: () => calls.push(['start']),
    onStop: () => calls.push(['stop']),
    onCancel: () => calls.push(['cancel']),
    onReturnToSource: () => calls.push(['return']),
    onHandleFiles: () => calls.push(['files']),
    onConfirmReplace: () => calls.push(['confirm']),
    onThinkingToggle: open => calls.push(['thinking', open]),
    onUpdateSource: value => calls.push(['source', value]),
  }
  const model = { catalog: normalizeAiModelCatalog(null), status: 'loading', choice: null }
  const baseState = {
    source: 'hello', error: null, pending: null, progress: null, startedAt: null,
    display: emptyAiDisplay(), incomplete: false, thinkingOpen: false,
  }
  const props = {
    t, state: baseState, filesBusy: false, filesFeedback: null, busy: null, pending: 0,
    dirty: false, model, refs, actions,
  }
  const nodesFor = tree => walkRenderedTree(tree)
  const button = (nodes, label) => nodes.find(node => node.type === 'button' && node.children.includes(label))
  const nodes = nodesFor(AiImportPanel(props))
  assert.equal(button(nodes, t('workbench.aiImportStart')).props.disabled, false)
  button(nodes, t('workbench.aiImportPickFiles')).props.onClick()
  button(nodes, t('workbench.aiImportStart')).props.onClick()
  button(nodes, t('workbench.cancel')).props.onClick()
  assert.deepEqual(calls.slice(0, 3), [['file-click'], ['start'], ['cancel']])
  const textarea = nodes.find(node => node.props && node.props.id === 'pw-ai-source' && typeof node.props.onChange === 'function')
  assert.ok(textarea)
  textarea.props.onChange({ target: { value: 'next' } })
  assert.deepEqual(calls.slice(-1), [['source', 'next']])

  const emptyNodes = nodesFor(AiImportPanel({ ...props, state: { ...baseState, source: '   ' } }))
  assert.equal(button(emptyNodes, t('workbench.aiImportStart')).props.disabled, true)

  const busyCalls = []
  const busyActions = { ...actions, onStop: () => busyCalls.push(['stop']) }
  const busyTree = AiImportPanel({
    ...props,
    state: { ...baseState, progress: { stage: 'generating', outputChars: 1, reasoningChars: 0 } },
    busy: 'ai-import',
    actions: busyActions,
  })
  const busyNodes = nodesFor(busyTree)
  assert.ok(button(busyNodes, t('workbench.aiImportStop')))
  button(busyNodes, t('workbench.aiImportStop')).props.onClick()
  busyTree.props.onKeyDown({ key: 'Escape', stopPropagation() {} })
  assert.deepEqual(busyCalls, [['stop'], ['stop']])

  const pendingActions = { ...actions, onConfirmReplace: () => busyCalls.push(['confirm']), onReturnToSource: () => busyCalls.push(['return']) }
  const pendingState = {
    ...baseState,
    pending: { filledFields: ['name'], issues: ['issue'], display: emptyAiDisplay(), draft: { name: 'Mira' } },
  }
  const pendingTree = AiImportPanel({ ...props, state: pendingState, dirty: true, actions: pendingActions })
  const pendingNodes = nodesFor(pendingTree)
  assert.equal(button(pendingNodes, t('workbench.aiImportStart')), undefined)
  assert.ok(renderedText(pendingTree).includes(t('workbench.aiImportDirtyNotice')))
  button(pendingNodes, t('workbench.aiImportReplace')).props.onClick()
  button(pendingNodes, t('workbench.aiImportBack')).props.onClick()
  pendingTree.props.onKeyDown({ key: 'Escape', stopPropagation() {} })
  assert.deepEqual(busyCalls, [['stop'], ['stop'], ['confirm'], ['return'], ['return']])

  const normalCalls = []
  const normalTree = AiImportPanel({ ...props, actions: { ...actions, onCancel: () => normalCalls.push(['cancel']) } })
  normalTree.props.onKeyDown({ key: 'Escape', stopPropagation() {} })
  assert.deepEqual(normalCalls, [['cancel']])
}

// AI assist keeps its scoped config, pending selection and callbacks.
{
  const t = (key, values = {}) => {
    let text = locales.zh[key] ?? key
    for (const [name, value] of Object.entries(values)) text = text.replaceAll(`{${name}}`, String(value))
    return text
  }
  const calls = []
  const actions = {
    onChooseModel: value => calls.push(['model', value]),
    onScopeChange: value => calls.push(['scope', value]),
    onTargetFieldChange: value => calls.push(['field', value]),
    onInstructionChange: value => calls.push(['instruction', value]),
    onStart: () => calls.push(['start']),
    onStop: () => calls.push(['stop']),
    onCancel: () => calls.push(['cancel']),
    onReturnToConfig: () => calls.push(['return']),
    onApply: () => calls.push(['apply']),
    onTogglePendingField: field => calls.push(['toggle-pending', field]),
    onUpdatePendingField: field => calls.push(['update-pending', field]),
    onUpdateDialogue: () => calls.push(['dialogue']),
    onAddDialogue: () => calls.push(['add-dialogue']),
    onRemoveDialogue: () => calls.push(['remove-dialogue']),
    onThinkingToggle: open => calls.push(['thinking', open]),
  }
  const draft = draftFromImportPreview({
    included: { name: true, prompt: true },
    draft: { name: 'Mira', prompt: 'Speak.' },
  })
  const model = { catalog: normalizeAiModelCatalog(null), status: 'loading', choice: null }
  const refs = {
    triggerRef: { current: null },
    instructionRef: { current: null },
    applyRef: { current: null },
    stopRef: { current: null },
  }
  const baseState = {
    scope: 'field',
    field: 'prompt',
    instruction: '',
    error: null,
    pending: null,
    progress: null,
    startedAt: null,
    display: emptyAiDisplay(),
    incomplete: false,
    thinkingOpen: false,
  }
  const props = { t, state: baseState, busy: null, pending: 0, draft, model, refs, actions }
  const button = (nodes, label) => nodes.find(node => node.type === 'button' && node.children.includes(label))
  const nodes = walkRenderedTree(AiAssistPanel(props))
  const scope = nodes.find(node => node.props && node.props.id === 'pw-ai-assist-scope')
  assert.ok(scope)
  assert.equal(scope.props.value, 'field')
  scope.props.onChange({ target: { value: 'blanks' } })
  const target = nodes.find(node => node.props && node.props.id === 'pw-ai-assist-field')
  assert.ok(target)
  target.props.onChange({ target: { value: 'name' } })
  const instruction = nodes.find(node => node.props && node.props.id === 'pw-ai-assist-instruction' && typeof node.props.onChange === 'function')
  assert.ok(instruction)
  instruction.props.onChange({ target: { value: 'short' } })
  button(nodes, t('workbench.aiAssistStart')).props.onClick()
  button(nodes, t('workbench.cancel')).props.onClick()
  assert.deepEqual(calls.slice(0, 4), [['scope', 'blanks'], ['field', 'name'], ['instruction', 'short'], ['start']])
  assert.deepEqual(calls[4], ['cancel'])

  const pendingCalls = []
  const pendingActions = {
    ...actions,
    onApply: () => pendingCalls.push(['apply']),
    onReturnToConfig: () => pendingCalls.push(['return']),
    onCancel: () => pendingCalls.push(['cancel']),
    onStop: () => pendingCalls.push(['stop']),
    onTogglePendingField: field => pendingCalls.push(['toggle-pending', field]),
  }
  const pendingState = {
    ...baseState,
    pending: {
      fields: ['prompt'],
      included: { prompt: false },
      draft: { ...draft, prompt: 'Changed.' },
      display: emptyAiDisplay(),
    },
  }
  const pendingTree = AiAssistPanel({ ...props, state: pendingState, draft: { ...draft, prompt: '' }, actions: pendingActions })
  const pendingNodes = walkRenderedTree(pendingTree)
  assert.equal(button(pendingNodes, t('workbench.aiAssistApply')).props.disabled, true)
  button(pendingNodes, t('workbench.aiAssistBack')).props.onClick()
  button(pendingNodes, t('workbench.cancel')).props.onClick()
  pendingTree.props.onKeyDown({ key: 'Escape', stopPropagation() {} })
  assert.deepEqual(pendingCalls, [['return'], ['cancel'], ['return']])

  const busyCalls = []
  const busyTree = AiAssistPanel({
    ...props,
    state: { ...baseState, progress: { stage: 'generating', outputChars: 1, reasoningChars: 0 } },
    busy: 'ai-assist',
    actions: { ...actions, onStop: () => busyCalls.push(['stop']) },
  })
  const busyNodes = walkRenderedTree(busyTree)
  button(busyNodes, t('workbench.aiAssistStop')).props.onClick()
  busyTree.props.onKeyDown({ key: 'Escape', stopPropagation() {} })
  assert.deepEqual(busyCalls, [['stop'], ['stop']])
}

// The editor panel keeps validation, preview, delete confirmation and header actions.
{
  const t = (key, values = {}) => {
    let text = locales.zh[key] ?? key
    for (const [name, value] of Object.entries(values)) text = text.replaceAll(`{${name}}`, String(value))
    return text
  }
  const calls = []
  const draft = draftFromImportPreview({
    included: { name: true, userAddress: true, prompt: true },
    draft: { name: 'Mira', userAddress: 'you', prompt: 'Speak.' },
  })
  const selected = { id: 'p1', name: 'Mira', origin: '', revision: 3, updatedAt: '2026-12-27T00:00:00.000Z' }
  const actions = {
    onApplyLeave: () => calls.push(['apply-leave']),
    onClearLeave: () => calls.push(['clear-leave']),
    onClearMessages: () => calls.push(['clear-messages']),
    onSave: () => calls.push(['save']),
    onPreview: () => calls.push(['preview']),
    onClosePreview: () => calls.push(['close-preview']),
    onDiscard: () => calls.push(['discard']),
    onDuplicate: () => calls.push(['duplicate']),
    onDeleteClick: () => calls.push(['delete-click']),
    onDeleteConfirm: () => calls.push(['delete-confirm']),
    onCancelDelete: () => calls.push(['cancel-delete']),
    onOpenHistory: () => calls.push(['history']),
    onOpenAiAssist: () => calls.push(['assist']),
    onExportCharacterCard: format => calls.push(['export', format]),
  }
  const refs = {
    historyTriggerRef: { current: null },
    aiAssistTriggerRef: { current: null },
    confirmCancelRef: { current: null },
    deleteButtonRef: { current: null },
    previewTriggerRef: { current: null },
    previewPanelRef: { current: null },
    avatarInputRef: { current: null },
    avatarButtonRef: { current: null },
  }
  const view = {
    creating: false,
    selected,
    personas: [selected],
    draft,
    setDraft() {},
    busy: null,
    pending: 0,
    dirty: true,
    leaveTarget: null,
    actionError: null,
    notice: null,
    previewText: 'The preview text',
    previewError: null,
    confirmDelete: false,
    avatarError: null,
    handleAvatarFile() {},
    voiceCatalog: { status: 'loading', sources: [] },
  }
  const button = (nodes, label) => nodes.find(node => node.type === 'button' && node.children.includes(label))
  const tree = PersonaEditorPanel({ t, view, refs, actions })
  assert.equal(tree.props['aria-label'], t('workbench.editTitle'))
  const nodes = walkRenderedTree(tree)
  const preview = nodes.find(node => node.props.role === 'region' && node.props['aria-label'] === t('workbench.previewTitle'))
  assert.ok(preview)
  assert.ok(renderedText(preview).includes('The preview text'))
  assert.ok(renderedText(tree).includes(t('workbench.dirty')))
  assert.equal(button(nodes, t('workbench.save')).props.disabled, false)
  assert.equal(button(nodes, t('workbench.preview')).props.disabled, false)
  button(nodes, t('workbench.save')).props.onClick()
  button(nodes, t('workbench.preview')).props.onClick()
  button(nodes, t('workbench.previewClose')).props.onClick()
  button(nodes, t('workbench.duplicate')).props.onClick()
  button(nodes, t('workbench.delete')).props.onClick()
  button(nodes, t('workbench.discard')).props.onClick()
  button(nodes, t('workbench.aiAssist')).props.onClick()
  const history = nodes.find(node => node.type === 'button' && node.props.title === t('workbench.historyTitle'))
  history.props.onClick()
  const exportSelect = nodes.find(node => node.type === 'select' && node.props['aria-label'] === t('workbench.exportCard'))
  assert.ok(exportSelect)
  exportSelect.props.onChange({ target: { value: 'png' } })
  assert.deepEqual(calls, [
    ['save'], ['preview'], ['close-preview'], ['duplicate'], ['delete-click'], ['discard'], ['assist'], ['history'], ['export', 'png'],
  ])

  const lockedNodes = walkRenderedTree(PersonaEditorPanel({
    t, view: { ...view, pending: 2, previewText: null, dirty: false }, refs, actions,
  }))
  assert.equal(button(lockedNodes, t('workbench.save')).props.disabled, true)
  assert.equal(button(lockedNodes, t('workbench.preview')).props.disabled, true)
  assert.equal(button(lockedNodes, t('workbench.aiAssist')).props.disabled, true)
  assert.equal(button(lockedNodes, t('workbench.duplicate')).props.disabled, true)
  assert.equal(button(lockedNodes, t('workbench.delete')).props.disabled, true)

  const creatingTree = PersonaEditorPanel({
    t, view: { ...view, creating: true, selected: undefined, personas: [], previewText: null, dirty: true }, refs, actions,
  })
  assert.equal(creatingTree.props['aria-label'], t('workbench.newTitle'))
  const creatingNodes = walkRenderedTree(creatingTree)
  assert.equal(creatingNodes.find(node => node.props.title === t('workbench.historyTitle')), undefined)
  assert.ok(button(creatingNodes, t('workbench.cancel')))

  const deleteTree = PersonaEditorPanel({
    t, view: { ...view, confirmDelete: true, previewText: null }, refs, actions,
  })
  const deleteNodes = walkRenderedTree(deleteTree)
  const deleteGroup = deleteNodes.find(node => node.props.role === 'group' && node.props['aria-label'] === t('workbench.confirmDelete'))
  assert.ok(deleteGroup)
  assert.ok(deleteGroup.props.onKeyDown)
  deleteGroup.props.onKeyDown({ key: 'Escape', stopPropagation() {} })
  deleteGroup.props.onKeyDown({ key: 'x', stopPropagation() {} })
  assert.equal(calls.at(-1)[0], 'cancel-delete')
  assert.equal(button(deleteNodes, t('workbench.confirmDelete')).props.disabled, false)
  deleteNodes.find(node => node.props.role === 'group' && node.props['aria-label'] === t('workbench.confirmDelete'))
    .children.find(child => child?.type === 'div')
    .children.filter(child => child?.type === 'button')[0].props.onClick()
  assert.equal(calls.at(-1)[0], 'delete-confirm')

  const leaveTree = PersonaEditorPanel({
    t, view: { ...view, leaveTarget: { kind: 'new' }, previewText: null }, refs, actions,
  })
  const leaveNodes = walkRenderedTree(leaveTree)
  button(leaveNodes, t('workbench.leaveDiscard')).props.onClick()
  button(leaveNodes, t('workbench.leaveStay')).props.onClick()
  assert.deepEqual(calls.slice(-2), [['apply-leave'], ['clear-leave']])
}

// v2.15.0: the bundle detail shortcut opens the existing workbench only while
// its core row is running. It is not a configuration form or a settings section.
{
  const packageName = '@feverZHONG/dsh-plugin-persona-workbench'
  const rows = [
    { rowId: 'persona-workbench', moduleName: packageName, enabled: true },
    { rowId: 'persona-workbench-ai', moduleName: `${packageName}/ai`, enabled: true },
    { rowId: 'persona-workbench-voice', moduleName: `${packageName}/voice`, enabled: true },
  ]
  const bundle = {
    kind: 'bundle',
    pkg: {
      name: packageName,
      installed: true,
      official: false,
      enabled: true,
      rows,
    },
  }
  const withoutCore = {
    ...bundle,
    pkg: { ...bundle.pkg, rows: rows.map(row => row.rowId === 'persona-workbench' ? { ...row, enabled: false } : row) },
  }

  assert.equal(PLUGIN_SHORTCUT_ID, 'persona-workbench.open')
  assert.match(clientSource, /name: 'plugins\.bundle\.settings'/)
  assert.doesNotMatch(clientSource, /name: 'plugins\.detail\.section'/)
  assert.doesNotMatch(clientSource, /name: 'plugins\.bundle\.config'/)
  assert.doesNotMatch(clientSource, /name: 'settings\.section'/)
  assert.equal(canShowPluginDetailEntry(bundle), true)
  assert.equal(canShowPluginDetailEntry({ kind: 'row', pkg: bundle.pkg, row: rows[1] }), false)
  assert.equal(canShowPluginDetailEntry({ kind: 'item', id: 'persona-workbench' }), false)
  assert.equal(canShowPluginDetailEntry({ ...bundle, pkg: { ...bundle.pkg, name: '@example/other' } }), false)
  assert.equal(canShowPluginDetailEntry({ ...bundle, pkg: { ...bundle.pkg, rows: undefined } }), false)
  assert.equal(canShowPluginDetailEntry({ ...bundle, pkg: { ...bundle.pkg, rows: rows.slice(1) } }), false)
  assert.equal(canShowPluginDetailEntry(withoutCore), false)
  assert.equal(canShowPluginDetailEntry(null), false)

  const selected = []
  assert.equal(openPersonaWorkbenchPanel({ selectPanel: id => selected.push(id) }), true)
  assert.deepEqual(selected, ['persona-workbench'])
  assert.equal(openPersonaWorkbenchPanel(null), false)
  assert.equal(openPersonaWorkbenchPanel({}), false)
  assert.equal(openPersonaWorkbenchPanel({ selectPanel() { throw new Error('panel is not registered') } }), false)

  const t = (key, values = {}) => {
    let text = locales.zh[key] ?? key
    for (const [name, value] of Object.entries(values)) text = text.replaceAll(`{${name}}`, String(value))
    return text
  }
  const tree = PersonaPluginDetailEntry({
    t,
    subject: bundle,
    openWorkbench: () => openPersonaWorkbenchPanel({ selectPanel: id => selected.push(id) }),
  })
  const nodes = walkRenderedTree(tree)
  assert.equal(nodes.find(node => node.type === 'h2' && node.children.includes(t('workbench.detailTitle'))) !== undefined, true)
  assert.equal(nodes.find(node => node.type === 'p' && node.children.includes(t('workbench.detailDescription'))) !== undefined, true)
  const openButton = nodes.find(node => node.type === 'button' && node.children.includes(t('workbench.detailOpen')))
  assert.ok(openButton)
  assert.equal(openButton.props.type, 'button')
  assert.equal(openButton.props.className, 'pw-btn pw-btnPrimary')
  openButton.props.onClick()
  assert.deepEqual(selected, ['persona-workbench', 'persona-workbench'])
  assert.equal(PersonaPluginDetailEntry({ t, subject: withoutCore, openWorkbench: () => true }), null)
  assert.equal(PersonaPluginDetailEntry({ t, subject: { kind: 'item', id: 'persona-workbench' }, openWorkbench: () => true }), null)

  const failingTree = PersonaPluginDetailEntry({
    t,
    subject: bundle,
    openWorkbench: () => openPersonaWorkbenchPanel({ selectPanel() { throw new Error('panel is not registered') } }),
  })
  const failingButton = walkRenderedTree(failingTree).find(node => node.type === 'button' && node.children.includes(t('workbench.detailOpen')))
  assert.doesNotThrow(() => failingButton.props.onClick())
  assert.equal(locales.en['workbench.detailOpen'], 'Open persona workbench')
  assert.match(locales.zh['workbench.detailUnavailable'], /无法打开工作台/)
  assert.match(locales.en['workbench.detailUnavailable'], /cannot be opened/)
}

console.log('client tests passed')
