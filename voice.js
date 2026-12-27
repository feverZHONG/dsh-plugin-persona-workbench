import { ROUTES } from './lib/constants.js'
import { createWorkbenchRoutes } from './lib/web-routes.js'
import { previewSpeech, ttsCatalog } from './lib/tts.js'
import { readPersonaMessage } from './lib/read-aloud.js'
import { PERSONA_BRIDGE_SERVICE } from './lib/persona-bridge.js'

/** Cordis plugin name for the optional voice synthesis and read-aloud component. */
export const name = 'persona-workbench-voice'

/** Host services this component needs before it activates. */
export const inject = ['webServer']

function selectedVoice(ctx, sessionId) {
  const service = typeof ctx.get === 'function' ? ctx.get(PERSONA_BRIDGE_SERVICE, false) : undefined
  if (!service || service.version !== 1 || typeof service.getSessionVoice !== 'function') return null
  return service.getSessionVoice(sessionId)
}

/** Register voice catalog, speech preview and saved-message read-aloud routes. */
export function apply(ctx) {
  const { registerGetRoute, registerPostRoute } = createWorkbenchRoutes(ctx)
  registerGetRoute(ROUTES.tts, () => ttsCatalog(ctx))
  registerPostRoute(ROUTES.ttsPreview, async (body, signal) => await previewSpeech(ctx, body, signal), { includeState: false })
  registerPostRoute(ROUTES.ttsRead, async (body, signal) => await readPersonaMessage(
    ctx,
    sessionId => selectedVoice(ctx, sessionId),
    body,
    signal,
  ), { includeState: false })
}
