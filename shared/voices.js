// Shared voice-reference rules and the reviewed Edge voice catalog. The Host
// imports this module; the Client build inlines it after stripping exports.
export const VOICE_SOURCE_DSH = 'dsh'
export const VOICE_SOURCE_EDGE = 'edge'
export const EDGE_TTS_COMMAND = 'edge-tts'
/** Keep one spoken reply well below an unbounded in-memory response. */
export const TTS_EDGE_AUDIO_MAX_BYTES = 8 * 1024 * 1024
export const TTS_EDGE_IDLE_TIMEOUT_MS = 30_000
export const TTS_EDGE_TOTAL_TIMEOUT_MS = 120_000

// Reviewed against edge-tts 7.3.1. A voice is accepted for Edge synthesis only
// when it appears here; the list is deliberately bundled so opening a picker
// never contacts Microsoft.
export const EDGE_VOICES = Object.freeze([
  { id: 'zh-CN-XiaoxiaoNeural', locale: 'zh-CN', gender: 'female' },
  { id: 'zh-CN-XiaoyiNeural', locale: 'zh-CN', gender: 'female' },
  { id: 'zh-CN-YunxiNeural', locale: 'zh-CN', gender: 'male' },
  { id: 'zh-CN-YunjianNeural', locale: 'zh-CN', gender: 'male' },
  { id: 'zh-CN-YunxiaNeural', locale: 'zh-CN', gender: 'male' },
  { id: 'zh-CN-YunyangNeural', locale: 'zh-CN', gender: 'male' },
  { id: 'zh-CN-liaoning-XiaobeiNeural', locale: 'zh-CN-liaoning', gender: 'female' },
  { id: 'zh-CN-shaanxi-XiaoniNeural', locale: 'zh-CN-shaanxi', gender: 'female' },
  { id: 'zh-HK-HiuGaaiNeural', locale: 'zh-HK', gender: 'female' },
  { id: 'zh-HK-HiuMaanNeural', locale: 'zh-HK', gender: 'female' },
  { id: 'zh-HK-WanLungNeural', locale: 'zh-HK', gender: 'male' },
  { id: 'zh-TW-HsiaoChenNeural', locale: 'zh-TW', gender: 'female' },
  { id: 'zh-TW-HsiaoYuNeural', locale: 'zh-TW', gender: 'female' },
  { id: 'zh-TW-YunJheNeural', locale: 'zh-TW', gender: 'male' },
  { id: 'en-US-AriaNeural', locale: 'en-US', gender: 'female' },
  { id: 'en-US-AvaNeural', locale: 'en-US', gender: 'female' },
  { id: 'en-US-EmmaNeural', locale: 'en-US', gender: 'female' },
  { id: 'en-US-JennyNeural', locale: 'en-US', gender: 'female' },
  { id: 'en-US-AndrewNeural', locale: 'en-US', gender: 'male' },
  { id: 'en-US-BrianNeural', locale: 'en-US', gender: 'male' },
  { id: 'en-US-GuyNeural', locale: 'en-US', gender: 'male' },
  { id: 'en-GB-HollieNeural', locale: 'en-GB', gender: 'female' },
  { id: 'en-GB-OliverNeural', locale: 'en-GB', gender: 'male' },
])

export function voiceRef(source, voice) {
  const id = typeof voice === 'string' ? voice.trim() : ''
  if (id.length === 0) return ''
  return source === VOICE_SOURCE_EDGE ? `${VOICE_SOURCE_EDGE}:${id}` : `${VOICE_SOURCE_DSH}:${id}`
}

/** A legacy bare voice id belongs to DSH; only the two known prefixes select another source. */
export function parseVoiceRef(value) {
  const text = typeof value === 'string' ? value.trim() : ''
  if (text.length === 0) return { source: '', voice: '' }
  if (text.startsWith(`${VOICE_SOURCE_EDGE}:`)) {
    return { source: VOICE_SOURCE_EDGE, voice: text.slice(VOICE_SOURCE_EDGE.length + 1) }
  }
  if (text.startsWith(`${VOICE_SOURCE_DSH}:`)) {
    return { source: VOICE_SOURCE_DSH, voice: text.slice(VOICE_SOURCE_DSH.length + 1) }
  }
  return { source: VOICE_SOURCE_DSH, voice: text }
}

export function canonicalVoiceRef(value) {
  const parsed = parseVoiceRef(value)
  return voiceRef(parsed.source, parsed.voice)
}

export function edgeVoiceInfo(voice) {
  return EDGE_VOICES.find(item => item.id === voice)
}
