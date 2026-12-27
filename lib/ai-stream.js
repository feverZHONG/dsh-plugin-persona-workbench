import {
  AI_PROGRESS_COALESCE_MS,
  AI_PROGRESS_HEARTBEAT_MS,
  AI_STREAM_MEDIA_TYPE,
} from './constants.js'

const EMPTY_PROGRESS = Object.freeze({
  stage: 'waiting',
  reasoningChars: 0,
  outputChars: 0,
})

function progressSnapshot(progress) {
  return {
    stage: progress.stage,
    reasoningChars: progress.reasoningChars,
    outputChars: progress.outputChars,
  }
}

/**
 * Write progress as newline-delimited JSON on an authenticated plugin route.
 * Progress is coalesced; the same latest snapshot is also sent as a heartbeat.
 * Only a terminal result/error ends the response.
 */
function createAiProgressWriter(res, options = {}) {
  const heartbeatMs = options.heartbeatMs ?? AI_PROGRESS_HEARTBEAT_MS
  const coalesceMs = options.coalesceMs ?? AI_PROGRESS_COALESCE_MS
  let latest = { ...EMPTY_PROGRESS }
  let lastSentAt = Number.NEGATIVE_INFINITY
  let flushTimer = null
  let heartbeatTimer = null
  let finished = false

  const writable = () => !finished && !res.writableEnded && res.destroyed !== true

  function writeEvent(event) {
    if (!writable()) return false
    try {
      res.write(`${JSON.stringify(event)}\n`)
      return true
    } catch {
      dispose()
      return false
    }
  }

  function dispose() {
    finished = true
    if (flushTimer !== null) clearTimeout(flushTimer)
    if (heartbeatTimer !== null) clearInterval(heartbeatTimer)
    flushTimer = null
    heartbeatTimer = null
  }

  function sendProgress() {
    if (!writable()) {
      dispose()
      return
    }
    lastSentAt = Date.now()
    writeEvent({ type: 'progress', ...latest })
  }

  function start() {
    res.statusCode = 200
    res.setHeader('content-type', `${AI_STREAM_MEDIA_TYPE}; charset=utf-8`)
    res.setHeader('cache-control', 'no-store')
    res.setHeader('x-content-type-options', 'nosniff')
    res.setHeader('x-accel-buffering', 'no')
    if (typeof res.flushHeaders === 'function') res.flushHeaders()
    sendProgress()
    heartbeatTimer = setInterval(() => {
      if (!writable()) {
        dispose()
        return
      }
      sendProgress()
    }, heartbeatMs)
    if (typeof heartbeatTimer.unref === 'function') heartbeatTimer.unref()
  }

  function progress(next) {
    if (!writable()) {
      dispose()
      return
    }
    latest = progressSnapshot(next)
    const elapsed = Date.now() - lastSentAt
    const wait = Number.isFinite(elapsed) ? Math.max(0, coalesceMs - elapsed) : 0
    if (wait === 0) {
      if (flushTimer !== null) {
        clearTimeout(flushTimer)
        flushTimer = null
      }
      sendProgress()
      return
    }
    if (flushTimer !== null) return
    flushTimer = setTimeout(() => {
      flushTimer = null
      sendProgress()
    }, wait)
    if (typeof flushTimer.unref === 'function') flushTimer.unref()
  }

  /** Emit one visible streaming text fragment without coalescing. */
  function delta(text) {
    if (!writable() || typeof text !== 'string' || text.length === 0) return
    writeEvent({ type: 'delta', text })
  }

  /** Emit one reasoning fragment for the page's collapsed thinking panel. */
  function reasoning(text) {
    if (!writable() || typeof text !== 'string' || text.length === 0) return
    writeEvent({ type: 'reasoning', text })
  }

  function finish(event) {
    if (!writable()) {
      dispose()
      return
    }
    dispose()
    try {
      res.end(`${JSON.stringify(event)}\n`)
    } catch {
      // The peer closed while the final event was being written.
    }
  }

  return { start, progress, delta, reasoning, finish, dispose, latest: () => ({ ...latest }) }
}

export { createAiProgressWriter }
