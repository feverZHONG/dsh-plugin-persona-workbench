import { personaContextText } from './context-text.js'
import { parseVoiceRef } from '../shared/voices.js'

/** Versioned, read-only cross-plugin contract owned by persona-workbench. */
const PERSONA_BRIDGE_VERSION = 1
export const PERSONA_BRIDGE_SERVICE = 'personaWorkbench'

export function createPersonaBridge(store) {
  const find = id => store.snapshot().personas.find(persona => persona.id === id)

  function summary(persona) {
    const parsed = parseVoiceRef(persona.voice)
    return {
      id: persona.id,
      name: persona.name,
      origin: persona.origin,
      revision: persona.revision,
      updatedAt: persona.updatedAt,
      voice: { source: parsed.source || 'dsh', id: parsed.voice || '' },
    }
  }

  return {
    version: PERSONA_BRIDGE_VERSION,
    listPersonas() {
      return { version: PERSONA_BRIDGE_VERSION, personas: store.snapshot().personas.map(summary) }
    },
    getPersonaSnapshot(id) {
      const persona = find(id)
      if (persona === undefined) return null
      const contextText = personaContextText(persona)
      return {
        ...summary(persona),
        // Public display-only data. The list stays small; callers must still
        // validate this untrusted provider value before rendering it.
        avatar: typeof persona.avatar === 'string' ? persona.avatar : '',
        contextText,
        contextChars: [...contextText].length,
      }
    },
    getSessionVoice(sessionId) {
      if (typeof sessionId !== 'string' || sessionId.length === 0) return null
      const persona = store.resolveSessionPersona(sessionId)
      if (persona === undefined) return null
      return typeof persona.voice === 'string' ? persona.voice : ''
    },
  }
}
