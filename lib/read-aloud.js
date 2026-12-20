import { ApiError } from './errors.js'
import { TTS_READ_MAX_CHARACTERS } from './constants.js'
import { synthesizeSpeech } from './tts.js'
import { isRecord } from './util.js'

const WINDOW = 256

function optionalService(ctx, name) {
  try {
    return typeof ctx.get === 'function' ? ctx.get(name) : undefined
  } catch {
    return undefined
  }
}

function replyTextIn(events, messageId) {
  for (const event of events) {
    if (!isRecord(event) || event.type !== 'assistant/message') continue
    const data = isRecord(event.data) ? event.data : null
    const message = data !== null && isRecord(data.message) ? data.message : null
    if (message === null || message.id !== messageId) continue
    const content = Array.isArray(message.content) ? message.content : []
    return content
      .flatMap(block => isRecord(block) && block.type === 'text' && typeof block.text === 'string' ? [block.text] : [])
      .join('')
  }
  return undefined
}

async function findReply(handle, messageId, length, signal) {
  if (length !== undefined) {
    for (let stop = length; stop > 0; stop -= WINDOW) {
      const from = Math.max(0, stop - WINDOW)
      const result = await handle.read(from, stop - from, { signal })
      const found = replyTextIn(Array.isArray(result && result.events) ? result.events : [], messageId)
      if (found !== undefined) return found
    }
    return undefined
  }
  for (let from = 0; ; from += WINDOW) {
    const result = await handle.read(from, WINDOW, { signal })
    const events = Array.isArray(result && result.events) ? result.events : []
    const found = replyTextIn(events, messageId)
    if (found !== undefined || events.length < WINDOW) return found
  }
}

function assistantSpeechText(markdown) {
  return String(markdown)
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`\n]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s{0,3}>\s?/gm, '')
    .replace(/^\s{0,3}[-*+]\s+/gm, '')
    .replace(/^\s{0,3}\d+[.)]\s+/gm, '')
    .replace(/\*\*|__|~~/g, '')
    .replace(/\|/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .replace(/\s+\n/g, '\n')
    .trim()
}

async function readAssistantMessageText(ctx, sessionId, messageId, signal) {
  const sessions = optionalService(ctx, 'sessions')
  const persistence = optionalService(ctx, 'sessionPersistence')
  if (persistence === undefined || typeof persistence.open !== 'function') {
    throw new ApiError(503, 'read-unavailable', 'Session message storage is not available.')
  }
  let live
  if (sessions !== undefined && typeof sessions.get === 'function') {
    try {
      live = sessions.get(sessionId)
    } catch {
      live = undefined
    }
  }
  try {
    if (live !== undefined && typeof sessions.flush === 'function') await sessions.flush(live)
    let length
    if (live !== undefined) {
      length = Number.isInteger(live.seq) ? live.seq : undefined
    } else if (typeof persistence.stat === 'function') {
      const stored = await persistence.stat(sessionId, { signal })
      length = stored !== undefined && Number.isInteger(stored.eventCount) ? stored.eventCount : undefined
    }
    const handle = await persistence.open(sessionId, 'read', { signal })
    try {
      const text = await findReply(handle, messageId, length, signal)
      if (text === undefined) {
        throw new ApiError(404, 'message-not-found', 'The session holds no such assistant message.')
      }
      return text
    } finally {
      if (typeof handle.close === 'function') await handle.close()
    }
  } catch (error) {
    if (error instanceof ApiError) throw error
    if (signal?.aborted) throw new ApiError(499, 'tts-cancelled', 'Speech synthesis was cancelled.')
    throw new ApiError(503, 'read-unavailable', 'Could not read the session message.')
  }
}

async function readPersonaMessage(ctx, store, body, signal) {
  if (!isRecord(body)) throw new ApiError(400, 'invalid-request', 'Request body must be a JSON object.')
  if (typeof body.sessionId !== 'string' || body.sessionId.length === 0 || body.sessionId.length > 200) {
    throw new ApiError(400, 'invalid-request', 'Session id is required.')
  }
  if (typeof body.messageId !== 'string' || body.messageId.length === 0 || body.messageId.length > 200) {
    throw new ApiError(400, 'invalid-request', 'Message id is required.')
  }
  const persona = store.resolveSessionPersona(body.sessionId)
  if (persona === undefined) {
    throw new ApiError(400, 'persona-not-selected', 'Select a persona for this session first.')
  }
  const text = await readAssistantMessageText(ctx, body.sessionId, body.messageId, signal)
  const speech = assistantSpeechText(text)
  if (speech.length > TTS_READ_MAX_CHARACTERS) {
    throw new ApiError(413, 'tts-text-too-long', `Read-aloud text exceeds the ${TTS_READ_MAX_CHARACTERS}-character limit.`)
  }
  return await synthesizeSpeech(ctx, speech, persona.voice, signal)
}

export { assistantSpeechText, readPersonaMessage }
