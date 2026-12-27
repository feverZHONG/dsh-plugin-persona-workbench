import { randomUUID } from 'node:crypto'
import { ApiError } from './errors.js'
import { normalizeState } from './domain.js'
import { DOMAIN_NAME, HISTORY_LIMIT, STATE_KEY } from './constants.js'

function personaContent(input) {
  return {
    name: input.name,
    origin: input.origin,
    userAddress: input.userAddress,
    selfAddress: input.selfAddress,
    identity: input.identity,
    species: input.species,
    title: input.title,
    aliases: input.aliases,
    appearance: input.appearance,
    relationship: input.relationship,
    voice: input.voice,
    birthday: input.birthday,
    personalitySurface: input.personalitySurface,
    personalityCore: input.personalityCore,
    abilities: input.abilities,
    weaknesses: input.weaknesses,
    likes: input.likes,
    dislikes: input.dislikes,
    background: input.background,
    speechStyle: input.speechStyle,
    catchphrases: input.catchphrases,
    emotionFeedback: input.emotionFeedback,
    relationships: input.relationships,
    blockEmoji: input.blockEmoji,
    blockTime: input.blockTime,
    avatar: input.avatar,
    gender: input.gender,
    dialogues: input.dialogues,
    prompt: input.prompt,
    tags: input.tags,
    favorite: input.favorite,
    contextGroups: input.contextGroups,
    cardCarry: input.cardCarry,
  }
}

function historyFields(persona) {
  const fields = personaContent(persona)
  delete fields.avatar
  delete fields.cardCarry
  return fields
}

function publicPersona(persona) {
  const { history, ...visible } = persona
  return visible
}

function personaFingerprint(persona) {
  return JSON.stringify(personaContent(persona))
}

function newPersona(content, now) {
  return {
    id: randomUUID(),
    ...content,
    history: [],
    revision: 1,
    createdAt: now,
    updatedAt: now,
  }
}

export async function openPersonaStore(ctx) {
  const stateSchema = {
    parse(raw) {
      return normalizeState(raw)
    },
    safeParse(raw) {
      return { success: true, data: normalizeState(raw) }
    },
  }

  const domain = await ctx.storageDomain.open({
    name: DOMAIN_NAME,
    version: 1,
    layout: 'single',
    tables: { state: { valueSchema: stateSchema } },
  })
  ctx.effect(() => () => domain.close(), 'persona-workbench: close storage domain')

  const stateTable = domain.table('state')
  let state = normalizeState(stateTable.get(STATE_KEY))
  let personasById = new Map(state.personas.map(persona => [persona.id, persona]))

  /** Replace the in-memory snapshot only after the storage write has landed. */
  function publish(next) {
    state = next
    personasById = new Map(next.personas.map(persona => [persona.id, persona]))
  }

  /** Serialize mutations so concurrent requests cannot overwrite each other's changes. */
  let writeChain = Promise.resolve()
  function mutate(change) {
    const job = writeChain.then(async () => {
      const before = state
      const next = change(before)
      if (next === before) return before
      await stateTable.put(STATE_KEY, next)
      publish(next)
      return next
    })
    writeChain = job.then(() => undefined, () => undefined)
    return job
  }

  function snapshot() {
    return { personas: state.personas.map(publicPersona), selections: state.selections }
  }

  function savePersona(input) {
    const now = new Date().toISOString()
    let savedId
    let savedPersona
    const done = mutate((current) => {
      if (input.id === undefined) {
        const persona = newPersona(personaContent(input), now)
        savedId = persona.id
        savedPersona = persona
        return { personas: [...current.personas, persona], selections: current.selections }
      }
      const existing = current.personas.find(persona => persona.id === input.id)
      if (existing === undefined) {
        throw new ApiError(404, 'persona-not-found', 'Persona not found.')
      }
      if (input.expectedRevision !== undefined && input.expectedRevision !== existing.revision) {
        throw new ApiError(409, 'conflict', 'Persona was updated elsewhere; reload it before saving.')
      }
      const previousHistory = Array.isArray(existing.history)
        ? existing.history.filter(entry => entry.revision !== existing.revision)
        : []
      const history = [
        ...previousHistory,
        {
          revision: existing.revision,
          savedAt: existing.updatedAt,
          fields: historyFields(existing),
        },
      ].slice(-HISTORY_LIMIT)
      const updated = {
        ...existing,
        ...personaContent(input),
        history,
        revision: existing.revision + 1,
        updatedAt: now,
      }
      savedId = updated.id
      savedPersona = updated
      return {
        personas: current.personas.map(persona => persona.id === input.id ? updated : persona),
        selections: current.selections,
      }
    })
    return done.then(() => ({ savedPersonaId: savedId, savedPersona: publicPersona(savedPersona) }))
  }

  function importPersonas(inputs) {
    const now = new Date().toISOString()
    let result
    const done = mutate((current) => {
      const seen = new Set(current.personas.map(persona => personaFingerprint(persona)))
      const imported = []
      const skippedNames = []
      for (const input of inputs) {
        const content = personaContent(input)
        const fingerprint = JSON.stringify(content)
        if (seen.has(fingerprint)) {
          skippedNames.push(input.name)
          continue
        }
        seen.add(fingerprint)
        imported.push(newPersona(content, now))
      }
      result = {
        importedCount: imported.length,
        skippedNames,
        importedPersonas: imported.map(publicPersona),
      }
      if (imported.length === 0) return current
      return { personas: [...current.personas, ...imported], selections: current.selections }
    })
    return done.then(() => result)
  }

  function deletePersona(id) {
    const done = mutate((current) => {
      if (!current.personas.some(persona => persona.id === id)) {
        throw new ApiError(404, 'persona-not-found', 'Persona not found.')
      }
      const personas = current.personas.filter(persona => persona.id !== id)
      const selections = {}
      for (const [sessionId, personaId] of Object.entries(current.selections)) {
        if (personaId !== id) selections[sessionId] = personaId
      }
      return { personas, selections }
    })
    return done.then(() => ({ deletedPersonaId: id, selections: state.selections }))
  }

  function selectPersona(sessionId, personaId) {
    const done = mutate((current) => {
      if (personaId === null) {
        if (current.selections[sessionId] === undefined) return current
        const selections = { ...current.selections }
        delete selections[sessionId]
        return { personas: current.personas, selections }
      }
      if (!current.personas.some(persona => persona.id === personaId)) {
        throw new ApiError(404, 'persona-not-found', 'Persona not found.')
      }
      if (current.selections[sessionId] === personaId) return current
      return {
        personas: current.personas,
        selections: { ...current.selections, [sessionId]: personaId },
      }
    })
    return done.then(() => ({
      selectedPersonaId: state.selections[sessionId] ?? null,
      selections: state.selections,
    }))
  }

  function resolveSessionPersona(sessionId) {
    const personaId = state.selections[sessionId]
    if (personaId === undefined) return undefined
    return personasById.get(personaId)
  }

  function personaHistory(id) {
    const persona = personasById.get(id)
    if (persona === undefined) throw new ApiError(404, 'persona-not-found', 'Persona not found.')
    return {
      personaId: persona.id,
      revision: persona.revision,
      updatedAt: persona.updatedAt,
      history: Array.isArray(persona.history) ? persona.history : [],
    }
  }

  return {
    snapshot,
    savePersona,
    importPersonas,
    deletePersona,
    selectPersona,
    resolveSessionPersona,
    personaHistory,
  }
}
