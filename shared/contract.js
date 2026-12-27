// Shared Host/Client runtime contract. The Host imports this module; the Client
// build inlines it into client.js after stripping the export keywords.
export const AVATAR_DATA_PREFIX = 'data:image/webp;base64,'
export const AVATAR_PNG_DATA_PREFIX = 'data:image/png;base64,'
export const AVATAR_INPUT_MAX_BYTES = 20 * 1024 * 1024
export const AVATAR_STORED_MAX_BYTES = 1024 * 1024
export const AVATAR_OUTPUT_MAX_SIZE = 512
export const AVATAR_MAX_DIMENSION = 16_384
export const AVATAR_MAX_PIXELS = 40_000_000
/** Maximum decoded bytes across all character-card text chunks in one PNG. */
export const CHARACTER_CARD_METADATA_MAX_BYTES = 8 * 1024 * 1024
export const AVATAR_ZOOM_MAX = 4
export const AVATAR_WEBP_QUALITIES = [0.9, 0.8, 0.7, 0.6, 0.5, 0.4]
export const AVATAR_DATA_MAX = 4 * Math.ceil(AVATAR_STORED_MAX_BYTES / 3) + Math.max(AVATAR_DATA_PREFIX.length, AVATAR_PNG_DATA_PREFIX.length)
export const LIMITS = {
  name: 80,
  origin: 160,
  userAddress: 80,
  selfAddress: 80,
  identity: 240,
  species: 80,
  title: 120,
  aliases: 300,
  appearance: 1_600,
  gender: 80,
  relationship: 80,
  personalitySurface: 1_600,
  personalityCore: 1_600,
  abilities: 1_600,
  weaknesses: 1_600,
  likes: 1_600,
  dislikes: 1_600,
  background: 8_000,
  speechStyle: 2_000,
  catchphrases: 800,
  emotionCellLength: 500,
  emotionNoteLength: 4_000,
  relationshipCount: 20,
  relationshipFieldLength: 80,
  relationshipDetailLength: 1_000,
  prompt: 16_000,
  tagCount: 10,
  tagLength: 32,
  dialogueCount: 20,
  dialogueLength: 1_000,
  voice: 160,
  avatar: AVATAR_DATA_MAX,
}

export const EXPORT_FORMAT = 'dsh-persona-workbench'
export const EXPORT_VERSION = 13
export const IMPORT_FORMAT = EXPORT_FORMAT
export const IMPORT_VERSION = EXPORT_VERSION
export const MAX_IMPORT_BYTES = 64 * 1024 * 1024
export const HISTORY_LIMIT = 10
export const AI_SOURCE_MAX = 20_000
/** Private Host-to-Client stream for AI progress and its single terminal event. */
export const AI_STREAM_MEDIA_TYPE = 'application/x-ndjson'
export const AI_PROGRESS_HEARTBEAT_MS = 5_000
export const AI_PROGRESS_COALESCE_MS = 250
export const AI_PROGRESS_STAGES = ['waiting', 'reasoning', 'generating', 'finalizing']
export const AI_ASSIST_INSTRUCTION_MAX = 500
/** Display-only caps for reasoning and raw model output sent to the page. */
export const AI_REASONING_DISPLAY_MAX_CHARS = 65_536
export const AI_OUTPUT_DISPLAY_MAX_CHARS = 65_536
/** Hard budget for the complete visible text of one AI import/assist response. */
export const AI_GENERATION_TEXT_MAX_CHARS = 512_000
/** Maximum UTF-16 length of a single NDJSON event line accepted by a reader. */
export const AI_STREAM_LINE_MAX_CHARS = 4 * 1024 * 1024
/** Client-side coalescing window for Markdown text increments. */
export const AI_DISPLAY_COALESCE_MS = 50
export const TTS_PREVIEW_MAX = 500
/** Maximum cleaned reply length accepted by the read-aloud endpoint. */
export const TTS_READ_MAX_CHARACTERS = 2_000
/** Maximum raw PCM bytes buffered for one synthesized response. */
export const TTS_AUDIO_MAX_BYTES = 32 * 1024 * 1024
/** Limits for the disposable, in-memory audition conversation. */
export const AUDITION_USER_MAX_CHARS = 2_000
export const AUDITION_MAX_EXCHANGES = 10
export const AUDITION_REPLY_MAX_TOKENS = 4_096
export const AUDITION_REPLY_MAX_CHARS = 6_000
export const AI_ASSIST_FIELDS = [
  'name',
  'userAddress',
  'selfAddress',
  'identity',
  'species',
  'title',
  'aliases',
  'appearance',
  'gender',
  'birthday',
  'relationship',
  'personalitySurface',
  'personalityCore',
  'abilities',
  'weaknesses',
  'likes',
  'dislikes',
  'background',
  'speechStyle',
  'catchphrases',
  'emotionFeedback',
  'relationships',
  'dialogues',
  'tagsText',
  'prompt',
]
export const CONTEXT_GROUP_FIELDS = {
  identity: ['identity', 'species', 'title', 'aliases', 'origin', 'gender', 'birthday'],
  appearance: ['appearance'],
  personality: ['personalitySurface', 'personalityCore'],
  abilities: ['abilities', 'weaknesses'],
  preferences: ['likes', 'dislikes'],
  relations: ['relationship', 'relationships'],
  background: ['background'],
  speech: ['speechStyle', 'catchphrases'],
  emotion: ['emotionFeedback'],
  dialogues: ['dialogues'],
  instructions: ['prompt'],
  addresses: ['userAddress', 'selfAddress'],
  guards: ['blockEmoji', 'blockTime'],
}
export const CONTEXT_GROUPS = Object.keys(CONTEXT_GROUP_FIELDS)

export function defaultContextGroups() {
  const groups = {}
  for (const key of CONTEXT_GROUPS) groups[key] = true
  return groups
}

export function normalizeContextGroups(value) {
  const groups = defaultContextGroups()
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    for (const key of CONTEXT_GROUPS) {
      if (typeof value[key] === 'boolean') groups[key] = value[key]
    }
  }
  return groups
}

export function estimateContextTokens(text) {
  // DeepSeek's published rule of thumb: about 0.6 token per Chinese/full-width
  // character and 0.3 token per English/ASCII character. Keep integer tenths
  // to avoid floating-point accumulation errors; actual usage comes from the model.
  let tenths = 0
  for (const char of String(text)) {
    if (/\s/.test(char)) continue
    tenths += char.codePointAt(0) > 0x7f ? 6 : 3
  }
  return Math.ceil(tenths / 10)
}

export function textCodePointCount(text) {
  let count = 0
  for (const _char of String(text)) count += 1
  return count
}

/**
 * Append text for display without exceeding maxChars code points and without
 * splitting a surrogate pair. Callers keep the original full text separately
 * for parsing; this only bounds what is kept for display.
 */
export function appendCappedText(current, addition, maxChars) {
  const base = typeof current === 'string' ? current : ''
  const extra = typeof addition === 'string' ? addition : ''
  if (extra.length === 0) return { text: base, truncated: false }
  if (!Number.isInteger(maxChars) || maxChars <= 0) return { text: '', truncated: true }
  // Code points never outnumber UTF-16 code units, so this common path is safe.
  if (base.length + extra.length <= maxChars) return { text: base + extra, truncated: false }
  let count = 0
  for (const _char of base) count += 1
  if (count >= maxChars) return { text: base, truncated: true }
  let next = base
  let truncated = false
  for (const char of extra) {
    if (count >= maxChars) {
      truncated = true
      break
    }
    next += char
    count += 1
  }
  return { text: next, truncated }
}
