import { LIMITS, TTS_PREVIEW_MAX, TTS_AUDIO_MAX_BYTES } from './constants.js'
import { ApiError } from './errors.js'
import { isRecord } from './util.js'
import {
  EDGE_TTS_COMMAND,
  EDGE_VOICES,
  TTS_EDGE_AUDIO_MAX_BYTES,
  TTS_EDGE_IDLE_TIMEOUT_MS,
  TTS_EDGE_TOTAL_TIMEOUT_MS,
  VOICE_SOURCE_DSH,
  VOICE_SOURCE_EDGE,
  edgeVoiceInfo,
  parseVoiceRef,
  voiceRef,
} from '../shared/voices.js'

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

function dshVoiceDetails(voice) {
  if (voice === 'stella') return { locale: 'zh-CN', gender: 'female' }
  if (voice === 'tide') return { locale: 'zh-CN', gender: 'male' }
  return {}
}

function dshCatalog(ctx) {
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

function readSubprocess(ctx) {
  try {
    const service = typeof ctx.get === 'function' ? ctx.get('subprocess') : undefined
    return service !== undefined && service !== null
      && typeof service.resolveExecutable === 'function' && typeof service.spawn === 'function'
      ? service
      : undefined
  } catch {
    return undefined
  }
}

async function resolveEdgeExecutable(ctx, signal) {
  const subprocess = readSubprocess(ctx)
  if (subprocess === undefined) {
    throw new ApiError(503, 'tts-edge-unavailable', 'The local process service needed for Edge TTS is not available.')
  }
  try {
    const executable = await subprocess.resolveExecutable(EDGE_TTS_COMMAND, undefined, signal)
    if (typeof executable !== 'string' || executable.length === 0) throw new Error('No Edge TTS executable.')
    return { subprocess, executable }
  } catch (error) {
    if (signal?.aborted) throw new ApiError(499, 'tts-cancelled', 'Speech synthesis was cancelled.')
    if (error instanceof ApiError) throw error
    throw new ApiError(503, 'tts-edge-unavailable', 'The optional edge-tts command is not installed or cannot be started.')
  }
}

async function edgeSource(ctx) {
  let availability = 'unavailable'
  let reason = 'edge-tts-unavailable'
  if (readSubprocess(ctx) === undefined) {
    reason = 'subprocess-unavailable'
  } else {
    try {
      await resolveEdgeExecutable(ctx, AbortSignal.timeout(3_000))
      availability = 'ready'
      reason = ''
    } catch {
      availability = 'unavailable'
    }
  }
  return {
    id: VOICE_SOURCE_EDGE,
    name: 'Microsoft Edge',
    location: 'cloud',
    availability,
    reason,
    voices: EDGE_VOICES.map(voice => ({
      id: voice.id,
      ref: voiceRef(VOICE_SOURCE_EDGE, voice.id),
      locale: voice.locale,
      gender: voice.gender,
    })),
  }
}

async function ttsCatalog(ctx) {
  const dsh = dshCatalog(ctx)
  return {
    ...dsh,
    sources: [
      {
        id: VOICE_SOURCE_DSH,
        name: dsh.providerName.length > 0 ? dsh.providerName : 'DSH TTS',
        providerId: dsh.providerId,
        location: 'inherit',
        availability: dsh.availability,
        reason: dsh.availability === 'ready' ? '' : 'tts-unavailable',
        voices: dsh.voices.map(voice => ({
          id: voice,
          ref: voiceRef(VOICE_SOURCE_DSH, voice),
          ...dshVoiceDetails(voice),
        })),
      },
      await edgeSource(ctx),
    ],
  }
}

function resolveDshVoice(provider, requestedVoice) {
  const voices = providerVoices(provider)
  const requested = typeof requestedVoice === 'string' ? requestedVoice.trim() : ''
  let voice = requested
  if (voice.length === 0) voice = typeof provider.voice === 'string' ? provider.voice : ''
  if (voice.length === 0 || !voices.includes(voice)) {
    if (requested.length > 0) {
      throw new ApiError(400, 'tts-voice-unavailable', 'The selected DSH speech voice is no longer available.')
    }
    voice = voices[0] ?? ''
  }
  if (voice.length === 0) {
    throw new ApiError(503, 'tts-unavailable', 'No usable speech synthesis voice is configured.')
  }
  return voice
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

async function synthesizeDshSpeech(ctx, text, requestedVoice, signal) {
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
  const voice = resolveDshVoice(provider, requestedVoice)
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
      const spec = service.resolve({ text: segment, voice })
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
    voice,
    voiceRef: voiceRef(VOICE_SOURCE_DSH, voice),
    source: VOICE_SOURCE_DSH,
    fallback: false,
  }
}

async function synthesizeEdgeSpeech(ctx, text, requestedVoice, signal, options = {}) {
  const normalizedText = String(text).trim()
  if (normalizedText.length === 0) throw new ApiError(400, 'tts-empty', 'There is no text to read.')
  const voice = typeof requestedVoice === 'string' ? requestedVoice.trim() : ''
  if (voice.length === 0 || edgeVoiceInfo(voice) === undefined) {
    throw new ApiError(400, 'tts-voice-unavailable', 'The selected Edge speech voice is not available.')
  }
  if (signal?.aborted) throw new ApiError(499, 'tts-cancelled', 'Speech synthesis was cancelled.')
  const { subprocess, executable } = await resolveEdgeExecutable(ctx, signal)
  const idleTimeoutMs = Number.isInteger(options.idleTimeoutMs) && options.idleTimeoutMs > 0
    ? options.idleTimeoutMs
    : TTS_EDGE_IDLE_TIMEOUT_MS
  const totalTimeoutMs = Number.isInteger(options.totalTimeoutMs) && options.totalTimeoutMs > 0
    ? options.totalTimeoutMs
    : TTS_EDGE_TOTAL_TIMEOUT_MS
  const maxBytes = Number.isInteger(options.maxBytes) && options.maxBytes > 0
    ? options.maxBytes
    : TTS_EDGE_AUDIO_MAX_BYTES
  const controller = new AbortController()
  const cancel = () => { controller.abort(signal?.reason) }
  signal?.addEventListener('abort', cancel, { once: true })
  let handle
  try {
    handle = subprocess.spawn({
      argv: [
        executable,
        '--voice', voice,
        '--rate', '+0%',
        '--volume', '+0%',
        '--pitch', '+0Hz',
        '--no-progress',
        '--file', '-',
      ],
      cwd: typeof options.cwd === 'string' && options.cwd.length > 0 ? options.cwd : process.cwd(),
      stdio: { stdin: { data: normalizedText }, stdout: 'pipe', stderr: { maxBytes: 4096 } },
      graceMs: 1_000,
      signal: controller.signal,
    })
  } catch {
    signal?.removeEventListener('abort', cancel)
    if (signal?.aborted) throw new ApiError(499, 'tts-cancelled', 'Speech synthesis was cancelled.')
    throw new ApiError(503, 'tts-edge-unavailable', 'The local edge-tts command could not be started.')
  }
  if (handle.stdout === undefined || handle.stdout === null || typeof handle.stdout[Symbol.asyncIterator] !== 'function') {
    controller.abort()
    signal?.removeEventListener('abort', cancel)
    throw new ApiError(502, 'tts-edge-failed', 'Edge speech synthesis returned no readable audio stream.')
  }
  if (handle.stderr && typeof handle.stderr.resume === 'function') handle.stderr.resume()
  return await new Promise((resolve, reject) => {
    let settled = false
    let timedOut = false
    let tooLarge = false
    let totalTimer
    let idleTimer
    const terminateOnAbort = () => {
      if (typeof handle.terminate === 'function') handle.terminate()
    }
    const cleanup = () => {
      clearTimeout(totalTimer)
      clearTimeout(idleTimer)
      signal?.removeEventListener('abort', cancel)
      signal?.removeEventListener('abort', terminateOnAbort)
    }
    const finish = (error, outcome) => {
      if (settled) return
      settled = true
      cleanup()
      if (error !== undefined) {
        reject(error)
        return
      }
      if (signal?.aborted) {
        reject(new ApiError(499, 'tts-cancelled', 'Speech synthesis was cancelled.'))
        return
      }
      if (timedOut) {
        reject(new ApiError(504, 'tts-edge-timeout', 'Edge speech synthesis timed out.'))
        return
      }
      if (tooLarge) {
        reject(new ApiError(413, 'tts-output-too-large', 'The synthesized audio exceeds the response size limit.'))
        return
      }
      if (bytes === 0) {
        reject(new ApiError(502, 'tts-edge-failed', 'Edge speech synthesis returned no audio.'))
        return
      }
      if (outcome === undefined || outcome.exitCode !== 0 || outcome.signal !== null) {
        reject(new ApiError(502, 'tts-edge-failed', 'Edge speech synthesis failed.'))
        return
      }
      resolve({
        audio: Buffer.concat(chunks).toString('base64'),
        mimeType: 'audio/mpeg',
        voice,
        voiceRef: voiceRef(VOICE_SOURCE_EDGE, voice),
        source: VOICE_SOURCE_EDGE,
        fallback: false,
      })
    }
    const chunks = []
    let bytes = 0
    const armIdle = () => {
      clearTimeout(idleTimer)
      idleTimer = setTimeout(() => {
        timedOut = true
        controller.abort()
        if (typeof handle.terminate === 'function') handle.terminate()
      }, idleTimeoutMs)
    }
    totalTimer = setTimeout(() => {
      timedOut = true
      controller.abort()
      if (typeof handle.terminate === 'function') handle.terminate()
    }, totalTimeoutMs)
    armIdle()
    signal?.addEventListener('abort', terminateOnAbort, { once: true })
    const collect = (async () => {
      try {
        for await (const chunk of handle.stdout) {
          armIdle()
          const bytesChunk = chunk instanceof Uint8Array ? chunk : Buffer.from(chunk)
          bytes += bytesChunk.byteLength
          if (bytes > maxBytes) {
            tooLarge = true
            controller.abort()
            if (typeof handle.terminate === 'function') handle.terminate()
            continue
          }
          chunks.push(Buffer.from(bytesChunk))
        }
      } catch {
        // The process outcome below classifies cancellation, timeout, and failures.
      }
    })()
    Promise.resolve(handle.done).then(async (outcome) => {
      await collect
      finish(undefined, outcome)
    }, () => {
      // Terminal flags decide cancellation, timeout, and overflow; anything
      // else is an unclassified Edge synthesis failure.
      finish(undefined, undefined)
    })
  })
}

async function synthesizeSpeech(ctx, text, requestedVoice, signal) {
  const parsed = parseVoiceRef(requestedVoice)
  if (parsed.source === VOICE_SOURCE_EDGE) {
    return await synthesizeEdgeSpeech(ctx, text, parsed.voice, signal)
  }
  return await synthesizeDshSpeech(ctx, text, parsed.voice, signal)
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

export { previewSpeech, synthesizeSpeech, synthesizeEdgeSpeech, ttsCatalog }
