import {
  LIMITS,
  AVATAR_STORED_MAX_BYTES,
  AI_SOURCE_MAX,
  AI_ASSIST_FIELDS,
  AI_ASSIST_INSTRUCTION_MAX,
  TTS_PREVIEW_MAX,
  TTS_READ_MAX_CHARACTERS,
  TTS_AUDIO_MAX_BYTES,
  AUDITION_USER_MAX_CHARS,
  AUDITION_MAX_EXCHANGES,
  AUDITION_REPLY_MAX_TOKENS,
  AUDITION_REPLY_MAX_CHARS,
  CONTEXT_GROUPS,
  defaultContextGroups,
  normalizeContextGroups,
  IMPORT_FORMAT,
  IMPORT_VERSION,
  MAX_IMPORT_BYTES,
  HISTORY_LIMIT,
  AI_STREAM_MEDIA_TYPE,
  AI_PROGRESS_HEARTBEAT_MS,
  AI_PROGRESS_COALESCE_MS,
  AI_REASONING_DISPLAY_MAX_CHARS,
  AI_OUTPUT_DISPLAY_MAX_CHARS,
  AI_GENERATION_TEXT_MAX_CHARS,
  AI_STREAM_LINE_MAX_CHARS,
  appendCappedText,
} from '../shared/contract.js'

export {
  LIMITS, AVATAR_STORED_MAX_BYTES, AI_SOURCE_MAX, AI_ASSIST_FIELDS, AI_ASSIST_INSTRUCTION_MAX,
  TTS_PREVIEW_MAX, TTS_READ_MAX_CHARACTERS, TTS_AUDIO_MAX_BYTES,
  AUDITION_USER_MAX_CHARS, AUDITION_MAX_EXCHANGES, AUDITION_REPLY_MAX_TOKENS, AUDITION_REPLY_MAX_CHARS,
  CONTEXT_GROUPS, defaultContextGroups, normalizeContextGroups,
  IMPORT_FORMAT, IMPORT_VERSION,
  HISTORY_LIMIT,
  AI_STREAM_MEDIA_TYPE, AI_PROGRESS_HEARTBEAT_MS, AI_PROGRESS_COALESCE_MS,
  AI_REASONING_DISPLAY_MAX_CHARS, AI_OUTPUT_DISPLAY_MAX_CHARS, appendCappedText,
  AI_GENERATION_TEXT_MAX_CHARS, AI_STREAM_LINE_MAX_CHARS,
}

/** Storage domain identity and its single state record. */
const DOMAIN_NAME = 'persona_workbench'
const STATE_KEY = 'state'

/** Request limits; shared persona limits live in shared/contract.js. */
/** Large enough for a stored avatar plus the bounded inert card-carry block. */
const MAX_BODY_BYTES = 8 * 1024 * 1024
const MAX_IMPORT_BODY_BYTES = MAX_IMPORT_BYTES
const AI_SCHEMA_MAX = 20_000
const AI_GUIDE_MAX = 10_000

const RELATIONSHIP_TEXT = {
  lover: 'lover',
  friend: 'friend',
  family: 'family member',
  pet: 'pet',
  other: 'other',
}
const EMOTION_KEYS = ['happy', 'sad', 'angry', 'fear', 'jealous', 'nervous']
const EMOTION_TIERS = ['mild', 'strong', 'extreme']
const EMOTION_BASE_TEXT = {
  happy: 'happy',
  sad: 'sad',
  angry: 'angry',
  fear: 'fearful',
  jealous: 'jealous',
  nervous: 'nervous',
}
const EMOTION_TIER_PREFIX = { mild: '', strong: 'very ', extreme: 'extremely ' }

const EMPTY_ATTRIBUTES = {
  relationship: '',
  voice: '',
  blockEmoji: false,
  blockTime: false,
}

/** Runtime-context entry contributed before each model step. */
const CONTEXT_NAME = 'persona-workbench:persona'
/** Local runtime-context order, ahead of the working-directory context at 100. */
const CONTEXT_ORDER = 90

/** Browser-relative API routes are `persona-workbench/...`; these are their absolute server paths. */
const ROUTES = {
  state: '/persona-workbench/state',
  save: '/persona-workbench/personas/save',
  preview: '/persona-workbench/personas/preview',
  import: '/persona-workbench/personas/import',
  aiImport: '/persona-workbench/personas/ai-import',
  aiAssist: '/persona-workbench/personas/ai-assist',
  aiModels: '/persona-workbench/ai/models',
  history: '/persona-workbench/personas/history',
  delete: '/persona-workbench/personas/delete',
  select: '/persona-workbench/sessions/select',
  tts: '/persona-workbench/tts',
  ttsPreview: '/persona-workbench/tts/preview',
  ttsRead: '/persona-workbench/tts/read',
  audition: '/persona-workbench/audition/stream',
}

export {
  DOMAIN_NAME, STATE_KEY, MAX_BODY_BYTES, MAX_IMPORT_BODY_BYTES, AI_SCHEMA_MAX, AI_GUIDE_MAX,
  RELATIONSHIP_TEXT,
  EMOTION_KEYS, EMOTION_TIERS, EMOTION_BASE_TEXT, EMOTION_TIER_PREFIX, EMPTY_ATTRIBUTES,
  CONTEXT_NAME, CONTEXT_ORDER, ROUTES,
}
