import { LIMITS, TTS_PREVIEW_MAX, TTS_AUDIO_MAX_BYTES } from './constants.js'
import { ApiError } from './errors.js'
import { isRecord } from './util.js'

const TTS_FALLBACK_MAX_CHARACTERS = 2_000

function emptyCatalog() {
  return { providerId: '', providerName: '', voices: [], selectedVoice: '', availability: 'unavailable' }
}

function providerVoices(provider) {
  return Array.isArray(provider.voices) ? provider.voices.filter(voice => typeof voice === 'string') : []
}

function providerAvailability(provider) {
  return provider.availability && typeof provider.availability.phase === 'string'
    ? provider.availability.phase
    : 'unavailable'
}

function readTtsService(ctx) {
  let tts
  try {
    tts = typeof ctx.get === 'function' ? ctx.get('textToSpeech') : undefined
  } catch {
    tts = undefined
  }
  if (tts === undefined || tts === null
    || typeof tts.snapshot !== 'function') return undefined
  return tts
}

function selectedTtsProvider(ctx) {
  const service = readTtsService(ctx)
  if (service === undefined) return null
  try {
    const snapshot = service.snapshot()
    if (!isRecord(snapshot) || !Array.isArray(snapshot.providers)) return null
    const provider = snapshot.providers.find(item => isRecord(item) && item.id === snapshot.selected)
    return isRecord(provider) ? { service, provider } : null
  } catch {
    return null
  }
}

export function ttsCatalog(ctx) {
  const selected = selectedTtsProvider(ctx)
  if (selected === null) return emptyCatalog()
  try {
    const provider = selected.provider
    return {
      providerId: typeof provider.id === 'string' ? provider.id : '',
      providerName: typeof provider.name === 'string' ? provider.name : '',
      voices: providerVoices(provider),
      selectedVoice: typeof provider.voice === 'string' ? provider.voice : '',
      availability: providerAvailability(provider),
    }
  } catch {
    return emptyCatalog()
  }
}

function resolveTtsVoice(provider, requestedVoice) {
  const voices = providerVoices(provider)
  const requested = typeof requestedVoice === 'string' ? requestedVoice.trim() : ''
  let voice = requested
  if (voice.length === 0 || !voices.includes(voice)) {
    voice = typeof provider.voice === 'string' ? provider.voice : ''
    if (voice.length === 0 || !voices.includes(voice)) voice = voices[0] ?? ''
  }
  if (voice.length === 0) {
    throw new ApiError(503, 'tts-unavailable', 'No usable speech synthesis voice is configured.')
  }
  return { voice, fallback: requested.length > 0 && requested !== voice }
}

function splitSpeechText(text, maxCharacters) {
  const max = Number.isInteger(maxCharacters) && maxCharacters > 0 ? maxCharacters : TTS_FALLBACK_MAX_CHARACTERS
  const normalized = String(text).replace(/\r\n?/g, '\n').trim()
  if (normalized.length === 0) return []
  const segments = []
  let remaining = normalized
  while (remaining.length > max) {
    let cut = 0
    for (const mark of ['\n', '。', '！', '？', '；', '.', '!', '?', ';']) {
      const index = remaining.lastIndexOf(mark, max - 1)
      if (index >= 0) {
        cut = index + 1
        break
      }
    }
    if (cut === 0) {
      for (const mark of ['，', ',', ' ']) {
        const index = remaining.lastIndexOf(mark, max - 1)
        if (index >= 0) {
          cut = index + 1
          break
        }
      }
    }
    if (cut <= 0) cut = max
    if (cut > 0 && cut < remaining.length && /[\uD800-\uDBFF]/.test(remaining[cut - 1])) cut -= 1
    if (cut <= 0) cut = max
    const piece = remaining.slice(0, cut).trim()
    if (piece.length > 0) segments.push(piece)
    remaining = remaining.slice(cut).trimStart()
  }
  if (remaining.length > 0) segments.push(remaining)
  return segments
}

function buildWav(pcm, sampleRate) {
  const header = Buffer.alloc(44)
  header.write('RIFF', 0, 'ascii')
  header.writeUInt32LE(36 + pcm.length, 4)
  header.write('WAVE', 8, 'ascii')
  header.write('fmt ', 12, 'ascii')
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(1, 22)
  header.writeUInt32LE(sampleRate, 24)
  header.writeUInt32LE(sampleRate * 2, 28)
  header.writeUInt16LE(2, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36, 'ascii')
  header.writeUInt32LE(pcm.length, 40)
  return Buffer.concat([header, Buffer.from(pcm)])
}

async function synthesizeSpeech(ctx, text, requestedVoice, signal) {
  const normalizedText = String(text).trim()
  if (normalizedText.length === 0) throw new ApiError(400, 'tts-empty', 'There is no text to read.')
  const selected = selectedTtsProvider(ctx)
  if (selected === null) throw new ApiError(503, 'tts-unavailable', 'No speech synthesis provider is available.')
  const { service, provider } = selected
  if (typeof service.resolve !== 'function' || typeof service.synthesize !== 'function') {
    throw new ApiError(503, 'tts-unavailable', 'Speech synthesis is not available.')
  }
  const availability = providerAvailability(provider)
  if (availability !== 'ready') throw new ApiError(503, 'tts-unavailable', 'Speech synthesis is not available.')
  const audio = isRecord(provider.audio) ? provider.audio : null
  const sampleRate = audio !== null && Number.isInteger(audio.sampleRate) && audio.sampleRate > 0
    ? audio.sampleRate
    : 0
  if (audio === null || audio.encoding !== 'pcm-s16le' || sampleRate === 0) {
    throw new ApiError(503, 'tts-unavailable', 'The selected speech provider uses an unsupported audio format.')
  }
  const resolved = resolveTtsVoice(provider, requestedVoice)
  const maxCharacters = Number.isInteger(provider.maxCharacters) && provider.maxCharacters > 0
    ? provider.maxCharacters
    : TTS_FALLBACK_MAX_CHARACTERS
  const segments = splitSpeechText(normalizedText, maxCharacters)
  if (segments.length === 0) throw new ApiError(400, 'tts-empty', 'There is no text to read.')
  const chunks = []
  let bufferedBytes = 0
  try {
    for (const segment of segments) {
      if (signal?.aborted) throw new ApiError(499, 'tts-cancelled', 'Speech synthesis was cancelled.')
      const spec = service.resolve({ text: segment, voice: resolved.voice })
      for await (const chunk of service.synthesize(spec, signal)) {
        if (!(chunk instanceof Uint8Array)) continue
        bufferedBytes += chunk.byteLength
        if (bufferedBytes > TTS_AUDIO_MAX_BYTES) {
          throw new ApiError(413, 'tts-output-too-large', 'Synthesized audio exceeds the response size limit.')
        }
        chunks.push(Buffer.from(chunk))
      }
    }
  } catch (error) {
    if (signal?.aborted) throw new ApiError(499, 'tts-cancelled', 'Speech synthesis was cancelled.')
    if (error instanceof ApiError) throw error
    throw new ApiError(502, 'tts-failed', 'Speech synthesis failed.')
  }
  const pcm = Buffer.concat(chunks)
  if (pcm.length === 0) throw new ApiError(502, 'tts-failed', 'Speech synthesis returned no audio.')
  return {
    audio: buildWav(pcm, sampleRate).toString('base64'),
    mimeType: 'audio/wav',
    sampleRate,
    voice: resolved.voice,
    fallback: resolved.fallback,
  }
}

async function previewSpeech(ctx, body, signal) {
  if (!isRecord(body)) throw new ApiError(400, 'invalid-request', 'Request body must be a JSON object.')
  if (body.voice !== undefined && body.voice !== null && typeof body.voice !== 'string') {
    throw new ApiError(400, 'invalid-request', 'Voice must be a string.')
  }
  const voice = typeof body.voice === 'string' ? body.voice.trim() : ''
  if (voice.length > LIMITS.voice) {
    throw new ApiError(400, 'invalid-request', `Voice must be at most ${LIMITS.voice} characters.`)
  }
  if (typeof body.text !== 'string') throw new ApiError(400, 'invalid-request', 'Preview text must be a string.')
  const text = body.text.trim()
  if (text.length === 0) throw new ApiError(400, 'tts-empty', 'There is no text to read.')
  if (text.length > TTS_PREVIEW_MAX) {
    throw new ApiError(400, 'invalid-request', `Preview text must be at most ${TTS_PREVIEW_MAX} characters.`)
  }
  return await synthesizeSpeech(ctx, text, voice, signal)
}

export { previewSpeech, synthesizeSpeech }
