import {
  CONTEXT_NAME,
  CONTEXT_ORDER,
  MAX_IMPORT_BODY_BYTES,
  ROUTES,
} from './lib/constants.js'
import { ApiError } from './lib/errors.js'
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
import { createWorkbenchRoutes } from './lib/web-routes.js'
import { openPersonaStore } from './lib/store.js'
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
  // Read-only bridge for sibling plugins such as persona-call and the optional
  // voice component. It exposes only saved personas and the bounded context
  // renderer used for sessions.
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

  const { registerGetRoute, registerPostRoute } = createWorkbenchRoutes(ctx)

  registerGetRoute(ROUTES.state, () => store.snapshot())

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
  registerPostRoute(ROUTES.delete, async (body) => {
    return await store.deletePersona(parseDeleteBody(body))
  })
  registerPostRoute(ROUTES.select, async (body) => {
    const { sessionId, personaId } = parseSelectBody(body)
    return await store.selectPersona(sessionId, personaId)
  })
}
