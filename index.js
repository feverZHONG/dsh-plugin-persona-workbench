import {
  CONTEXT_NAME,
  CONTEXT_ORDER,
  MAX_BODY_BYTES,
  MAX_IMPORT_BODY_BYTES,
  ROUTES,
  AI_STREAM_MEDIA_TYPE,
} from './lib/constants.js'
import { ApiError } from './lib/errors.js'
import { isRecord } from './lib/util.js'
import {
  parsePersonaFields,
  parsePersonaAddressDetails,
  parseProfileExtras,
  parsePersonaAttributes,
  parsePersonaStory,
  parsePersonaCharacter,
  parsePersonaContextGroups,
  parseSaveBody,
  parseImportBody,
  parseDeleteBody,
  parseSelectBody,
} from './lib/domain.js'
import { personaContextText } from './lib/context-text.js'
import {
  sendJson,
  sendMethodNotAllowed,
  readBoundedBody,
  parseJsonBody,
  isOwner,
} from './lib/http.js'
import { runAiImport, runAiAssist, listAiModels } from './lib/ai-import.js'
import { runAudition } from './lib/audition.js'
import { createAiProgressWriter } from './lib/ai-stream.js'
import { openPersonaStore } from './lib/store.js'
import { previewSpeech, ttsCatalog } from './lib/tts.js'
import { readPersonaMessage } from './lib/read-aloud.js'
import { PERSONA_BRIDGE_SERVICE, createPersonaBridge } from './lib/persona-bridge.js'

/** Cordis plugin name. */
export const name = 'persona-workbench'

/** Host services this plugin needs before it activates. */
export const inject = ['webServer', 'systemPrompt', 'storageDomain']

/**
 * Register durable persona CRUD, per-session selection, and the dynamic context
 * provider that keeps the selected persona active across compaction.
 */
export async function apply(ctx) {
  const store = await openPersonaStore(ctx)
  // Read-only bridge for sibling plugins such as persona-call. It exposes only
  // saved personas and the same bounded context renderer used for sessions.
  ctx.provide(PERSONA_BRIDGE_SERVICE, createPersonaBridge(store))

  // Dynamic runtime context is materialized as a user-role snapshot and is
  // re-injected after compaction removes the retained snapshot, because the
  // provider keeps returning the current selection and persona text.
  ctx.effect(() => ctx.systemPrompt.context({
    name: CONTEXT_NAME,
    order: CONTEXT_ORDER,
    required: true,
    interpolate: false,
    text: (context) => {
      const sessionId = context.session?.id ?? context.agent?.session?.id
      if (sessionId === undefined) return ''
      const persona = store.resolveSessionPersona(sessionId)
      return persona === undefined ? '' : personaContextText(persona)
    },
  }), 'persona-workbench: dynamic persona context')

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

  registerGetRoute(ROUTES.state, () => store.snapshot())
  registerGetRoute(ROUTES.tts, () => ttsCatalog(ctx))

  registerPostRoute(ROUTES.save, async (body) => {
    return await store.savePersona(parseSaveBody(body))
  })
  registerPostRoute(ROUTES.history, async (body) => {
    if (typeof body.id !== 'string' || body.id.length === 0 || body.id.length > 200) {
      throw new ApiError(400, 'invalid-request', 'Persona id is required.')
    }
    return store.personaHistory(body.id)
  })
  registerPostRoute(ROUTES.preview, async (body) => {
    const fields = parsePersonaFields(body)
    const addressDetails = parsePersonaAddressDetails(body)
    const profileExtras = parseProfileExtras(body)
    const attributes = parsePersonaAttributes(body)
    const story = parsePersonaStory(body)
    const character = parsePersonaCharacter(body)
    const contextGroups = parsePersonaContextGroups(body)
    return { text: personaContextText({ ...fields, ...addressDetails, ...profileExtras, ...attributes, ...story, ...character, ...contextGroups }) }
  })
  registerPostRoute(ROUTES.import, async (body) => {
    return await store.importPersonas(parseImportBody(body))
  }, { maxBodyBytes: MAX_IMPORT_BODY_BYTES })
    registerPostRoute(ROUTES.aiImport, async (body, signal, onProgress, onDelta, onReasoning) => await runAiImport(ctx, body, { signal, onProgress, onDelta, onReasoning }), { ndjson: true })
    registerPostRoute(ROUTES.aiAssist, async (body, signal, onProgress, onDelta, onReasoning) => await runAiAssist(ctx, body, { signal, onProgress, onDelta, onReasoning }), { ndjson: true })
    registerPostRoute(ROUTES.audition, async (body, signal, onProgress, onDelta, onReasoning) => await runAudition(ctx, body, { signal, onProgress, onDelta, onReasoning }), { ndjson: true })
  registerPostRoute(ROUTES.aiModels, async () => await listAiModels(ctx), { includeState: false })
  registerPostRoute(ROUTES.ttsPreview, async (body, signal) => await previewSpeech(ctx, body, signal), { includeState: false })
  registerPostRoute(ROUTES.ttsRead, async (body, signal) => await readPersonaMessage(ctx, store, body, signal), { includeState: false })
  registerPostRoute(ROUTES.delete, async (body) => {
    return await store.deletePersona(parseDeleteBody(body))
  })
  registerPostRoute(ROUTES.select, async (body) => {
    const { sessionId, personaId } = parseSelectBody(body)
    return await store.selectPersona(sessionId, personaId)
  })
}
