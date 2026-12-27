import { MAX_BODY_BYTES, AI_STREAM_MEDIA_TYPE } from './constants.js'
import { ApiError } from './errors.js'
import { isRecord } from './util.js'
import {
  sendJson,
  sendMethodNotAllowed,
  readBoundedBody,
  parseJsonBody,
  isOwner,
} from './http.js'
import { createAiProgressWriter } from './ai-stream.js'

/**
 * Register owner-only workbench routes. Each companion plugin calls this with
 * its own context, so disabling one component removes only its routes.
 */
export function createWorkbenchRoutes(ctx) {
  function registerPostRoute(path, handle, options = {}) {
    const maxBodyBytes = options.maxBodyBytes ?? MAX_BODY_BYTES
    ctx.effect(() => ctx.webServer.register({
      kind: 'exact',
      auth: 'required',
      path,
      handler: async (req, res, peer) => {
        const controller = new AbortController()
        const abort = () => { if (!res.writableEnded) controller.abort() }
        const canListen = typeof res.on === 'function'
        if (canListen) res.on('close', abort)
        try {
          if (!isOwner(peer)) {
            sendJson(res, 403, { code: 'forbidden', message: 'Owner access required.' })
            return
          }
          if (req.method !== 'POST') {
            sendMethodNotAllowed(res, 'POST')
            return
          }
          const essence = String(req.headers['content-type']).split(';', 1)[0]?.trim().toLowerCase()
          if (essence !== 'application/json') {
            sendJson(res, 415, { code: 'unsupported-media-type', message: 'Content-Type must be application/json.' })
            return
          }
          let text
          try {
            text = await readBoundedBody(req, maxBodyBytes)
          } catch {
            sendJson(res, 400, { code: 'invalid-request', message: 'Request body unreadable.' })
            return
          }
          if (text === null) {
            sendJson(res, 413, { code: 'payload-too-large', message: 'Request body is too large.' })
            return
          }
          const body = parseJsonBody(text)
          const acceptsProgress = options.ndjson === true
            && String(req.headers.accept ?? '').split(',').some(part =>
              part.split(';', 1)[0]?.trim().toLowerCase() === AI_STREAM_MEDIA_TYPE)
          if (acceptsProgress) {
            const writer = createAiProgressWriter(res)
            const stopWriter = () => writer.dispose()
            controller.signal.addEventListener('abort', stopWriter, { once: true })
            try {
              writer.start()
              const extra = await handle(
                body,
                controller.signal,
                (progress) => writer.progress(progress),
                (text) => writer.delta(text),
                (text) => writer.reasoning(text),
              )
              if (controller.signal.aborted || res.writableEnded) {
                writer.dispose()
                return
              }
              if (!isRecord(extra) || typeof extra.text !== 'string') {
                throw new ApiError(500, 'internal', 'Unexpected server error.')
              }
              writer.finish({ type: 'result', ...extra })
            } catch (error) {
              if (controller.signal.aborted || res.writableEnded) {
                writer.dispose()
                return
              }
              if (error instanceof ApiError) {
                writer.finish({ type: 'error', code: error.code, message: error.message })
                return
              }
              console.error('persona-workbench AI stream failed:', error)
              writer.finish({ type: 'error', code: 'internal', message: 'Unexpected server error.' })
            } finally {
              controller.signal.removeEventListener('abort', stopWriter)
              writer.dispose()
            }
            return
          }
          const extra = await handle(body, controller.signal)
          if (controller.signal.aborted || res.writableEnded) return
          sendJson(res, 200, isRecord(extra) ? extra : {})
        } catch (error) {
          if (controller.signal.aborted || res.writableEnded) return
          if (error instanceof ApiError) {
            sendJson(res, error.status, { code: error.code, message: error.message })
            return
          }
          console.error('persona-workbench route failed:', error)
          sendJson(res, 500, { code: 'internal', message: 'Unexpected server error.' })
        } finally {
          if (canListen && typeof res.off === 'function') res.off('close', abort)
        }
      },
    }), `persona-workbench: ${path}`)
  }

  function registerGetRoute(path, getPayload) {
    ctx.effect(() => ctx.webServer.register({
      kind: 'exact',
      auth: 'required',
      path,
      handler: async (req, res, peer) => {
        if (!isOwner(peer)) {
          sendJson(res, 403, { code: 'forbidden', message: 'Owner access required.' })
          return
        }
        if (req.method !== 'GET') {
          sendMethodNotAllowed(res, 'GET')
          return
        }
        sendJson(res, 200, await getPayload())
      },
    }), `persona-workbench: GET ${path}`)
  }

  return { registerPostRoute, registerGetRoute }
}
