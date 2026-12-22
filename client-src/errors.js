    function describeError(error, t) {
      const key = error && typeof error.code === 'string' && Object.prototype.hasOwnProperty.call(ERROR_KEYS, error.code)
        ? ERROR_KEYS[error.code]
        : undefined
      return t(key || 'error.generic')
    }

    function errorWithCode(code, message) {
      const error = new Error(message || code)
      error.code = code
      return error
    }

    async function readJson(response) {
      try {
        return await response.json()
      } catch {
        return null
      }
    }

    function normalizePayload(payload) {
      const personas = Array.isArray(payload && payload.personas) ? payload.personas : []
      const selections = payload && typeof payload.selections === 'object' && payload.selections !== null
        ? payload.selections
        : {}
      const normalized = { personas, selections }
      if (payload && typeof payload.savedPersonaId === 'string') normalized.savedPersonaId = payload.savedPersonaId
      if (payload && typeof payload.text === 'string') normalized.text = payload.text
      if (payload && Number.isInteger(payload.importedCount)) normalized.importedCount = payload.importedCount
      if (payload && Array.isArray(payload.skippedNames)) {
        normalized.skippedNames = payload.skippedNames.filter(name => typeof name === 'string')
      }
      if (payload && typeof payload.personaId === 'string') normalized.personaId = payload.personaId
      if (payload && Number.isInteger(payload.revision)) normalized.revision = payload.revision
      if (payload && typeof payload.updatedAt === 'string') normalized.updatedAt = payload.updatedAt
      if (payload && Array.isArray(payload.history)) normalized.history = payload.history
      if (payload && typeof payload.catalogAvailable === 'boolean') normalized.aiModels = normalizeAiModelCatalog(payload)
      if (payload && payload.savedPersona !== null && typeof payload.savedPersona === 'object' && !Array.isArray(payload.savedPersona)) normalized.savedPersona = payload.savedPersona
      if (payload && Array.isArray(payload.importedPersonas)) normalized.importedPersonas = payload.importedPersonas.filter(item => item !== null && typeof item === 'object' && !Array.isArray(item))
      if (payload && typeof payload.deletedPersonaId === 'string') normalized.deletedPersonaId = payload.deletedPersonaId
      return normalized
    }
