import { ApiError } from './errors.js'
import { isRecord } from './util.js'
import { readCardCarry } from '../shared/card-carry.js'
import {
  LIMITS,
  AVATAR_STORED_MAX_BYTES,
  EMOTION_KEYS, EMOTION_TIERS,
  EMPTY_ATTRIBUTES, IMPORT_FORMAT, IMPORT_VERSION,
  CONTEXT_GROUPS, defaultContextGroups, normalizeContextGroups,
  HISTORY_LIMIT,
} from './constants.js'

function emptyBirthday() {
  return { year: '', month: '', day: '' }
}

function emptyEmotionFeedback() {
  const feedback = {}
  for (const emotion of EMOTION_KEYS) {
    feedback[emotion] = {}
    for (const tier of EMOTION_TIERS) feedback[emotion][tier] = ''
  }
  feedback.note = ''
  return feedback
}

function emptyStory() {
  return {
    birthday: emptyBirthday(),
    background: '',
    speechStyle: '',
    emotionFeedback: emptyEmotionFeedback(),
    relationships: [],
  }
}

function emptyCharacter() {
  return {
    species: '',
    title: '',
    aliases: '',
    appearance: '',
    personalitySurface: '',
    personalityCore: '',
    abilities: '',
    weaknesses: '',
    likes: '',
    dislikes: '',
    catchphrases: '',
  }
}

function readPersonaFields(candidate) {
  return {
    name: candidate.name.trim(),
    origin: readBoundedText(candidate.origin, 'Persona origin', 'origin-too-long', LIMITS.origin, false),
    userAddress: typeof candidate.userAddress === 'string' ? candidate.userAddress.trim() : '',
    selfAddress: typeof candidate.selfAddress === 'string' ? candidate.selfAddress.trim() : '',
    identity: typeof candidate.identity === 'string' ? candidate.identity.trim() : '',
    ...parsePersonaCharacter(candidate, false),
    ...parsePersonaStory(candidate, false),
    ...parsePersonaAttributes(candidate, false),
    ...parseProfileExtras(candidate, false),
    prompt: candidate.prompt.trim(),
    tags: readTags(candidate.tags, false),
    favorite: readBooleanFlag(candidate.favorite, 'Persona favorite', false),
    contextGroups: readContextGroups(candidate.contextGroups, false),
    cardCarry: readStoredCardCarry(candidate.cardCarry),
  }
}

/** Stored state is read leniently: a broken optional carry must not hide the persona. */
function readStoredCardCarry(raw) {
  const checked = readCardCarry(raw)
  return checked.ok ? checked.value : null
}

/** Saves and backups are explicit input: reject an invalid carry instead of dropping it. */
function parseSubmittedCardCarry(raw) {
  const checked = readCardCarry(raw)
  if (!checked.ok) {
    throw new ApiError(
      400,
      checked.code,
      checked.code === 'card-carry-too-large'
        ? 'Preserved character-card content is too large or nested too deeply.'
        : 'Preserved character-card content is invalid.',
    )
  }
  return checked.value
}

function readHistory(raw) {
  if (!Array.isArray(raw)) return []
  const byRevision = new Map()
  for (const candidate of raw) {
    if (!isRecord(candidate)) continue
    if (!Number.isInteger(candidate.revision) || candidate.revision < 1) continue
    if (typeof candidate.savedAt !== 'string' || candidate.savedAt.length === 0) continue
    if (!isRecord(candidate.fields)) continue
    if (typeof candidate.fields.name !== 'string' || typeof candidate.fields.prompt !== 'string') continue
    if (candidate.fields.name.trim().length === 0 || candidate.fields.prompt.trim().length === 0) continue
    try {
      const fields = readPersonaFields(candidate.fields)
      delete fields.avatar
      byRevision.set(candidate.revision, {
        revision: candidate.revision,
        savedAt: candidate.savedAt,
        fields,
      })
    } catch {
      // A history record is optional convenience data; one corrupt snapshot must
      // not prevent the current persona from loading.
    }
  }
  return [...byRevision.values()]
    .sort((left, right) => left.revision - right.revision)
    .slice(-HISTORY_LIMIT)
}

/**
 * Validate stored state leniently so an older or partially corrupt record cannot
 * prevent the plugin from activating. Unknown fields are dropped and selections
 * that name a missing persona are ignored.
 */
function normalizeState(raw) {
  const personas = []
  const seen = new Set()
  if (isRecord(raw) && Array.isArray(raw.personas)) {
    for (const candidate of raw.personas) {
      if (!isRecord(candidate)) continue
      if (typeof candidate.id !== 'string' || candidate.id.length === 0 || seen.has(candidate.id)) continue
      if (typeof candidate.name !== 'string' || candidate.name.trim().length === 0) continue
      if (typeof candidate.prompt !== 'string' || candidate.prompt.trim().length === 0) continue
      const createdAt = typeof candidate.createdAt === 'string' ? candidate.createdAt : new Date(0).toISOString()
      const updatedAt = typeof candidate.updatedAt === 'string' ? candidate.updatedAt : createdAt
      const revision = Number.isInteger(candidate.revision) && candidate.revision >= 1 ? candidate.revision : 1
      const fields = readPersonaFields(candidate)
      seen.add(candidate.id)
      personas.push({
        id: candidate.id,
        ...fields,
        history: readHistory(candidate.history),
        revision,
        createdAt,
        updatedAt,
      })
    }
  }
  const validIds = new Set(personas.map(persona => persona.id))
  const selections = {}
  if (isRecord(raw) && isRecord(raw.selections)) {
    for (const [sessionId, personaId] of Object.entries(raw.selections)) {
      if (sessionId.length === 0 || typeof personaId !== 'string' || !validIds.has(personaId)) continue
      selections[sessionId] = personaId
    }
  }
  return { personas, selections }
}

function readTags(raw, strict = false) {
  if (raw === undefined || raw === null) return []
  if (!Array.isArray(raw)) {
    if (strict) throw new ApiError(400, 'invalid-request', 'Persona tags must be an array of strings.')
    return []
  }
  const tags = []
  const seen = new Set()
  for (const item of raw) {
    if (typeof item !== 'string') {
      if (strict) throw new ApiError(400, 'invalid-request', 'Persona tags must be strings.')
      continue
    }
    const tag = item.trim()
    if (tag.length === 0) continue
    if (tag.length > LIMITS.tagLength) {
      if (strict) throw new ApiError(400, 'tag-too-long', `Each tag must be at most ${LIMITS.tagLength} characters.`)
      continue
    }
    const key = tag.toLowerCase()
    if (seen.has(key)) continue
    if (tags.length >= LIMITS.tagCount) {
      if (strict) throw new ApiError(400, 'tags-too-many', `A persona can have at most ${LIMITS.tagCount} tags.`)
      continue
    }
    seen.add(key)
    tags.push(tag)
  }
  return tags
}

function parsePersonaOrganization(body) {
  return {
    tags: readTags(body.tags, true),
    favorite: readBooleanFlag(body.favorite, 'Persona favorite', true),
  }
}

function readDialogues(raw, strict = false) {
  if (raw === undefined || raw === null) return []
  if (!Array.isArray(raw)) {
    if (strict) throw new ApiError(400, 'invalid-request', 'Persona dialogues must be an array.')
    return []
  }
  const dialogues = []
  for (const item of raw) {
    if (!isRecord(item)) {
      if (strict) throw new ApiError(400, 'invalid-request', 'Each dialogue round must be an object.')
      continue
    }
    if (item.question !== undefined && item.question !== null && typeof item.question !== 'string') {
      if (strict) throw new ApiError(400, 'invalid-request', 'Dialogue questions must be strings.')
      continue
    }
    if (item.answer !== undefined && item.answer !== null && typeof item.answer !== 'string') {
      if (strict) throw new ApiError(400, 'invalid-request', 'Dialogue answers must be strings.')
      continue
    }
    const question = typeof item.question === 'string' ? item.question.trim() : ''
    const answer = typeof item.answer === 'string' ? item.answer.trim() : ''
    if (question.length === 0 && answer.length === 0) continue
    if (question.length === 0 || answer.length === 0) {
      if (strict) throw new ApiError(400, 'dialogue-incomplete', 'Each dialogue round needs both a question and an answer.')
      continue
    }
    if (question.length > LIMITS.dialogueLength || answer.length > LIMITS.dialogueLength) {
      if (strict) throw new ApiError(400, 'dialogue-too-long', `Each dialogue entry must be at most ${LIMITS.dialogueLength} characters.`)
      continue
    }
    if (dialogues.length >= LIMITS.dialogueCount) {
      if (strict) throw new ApiError(400, 'dialogues-too-many', `A persona can have at most ${LIMITS.dialogueCount} dialogue rounds.`)
      continue
    }
    dialogues.push({ question, answer })
  }
  return dialogues
}

function readAvatar(raw, strict = false) {
  if (raw === undefined || raw === null) return ''
  if (typeof raw !== 'string') {
    if (strict) throw new ApiError(400, 'invalid-request', 'Persona avatar must be a data URL string.')
    return ''
  }
  const avatar = raw.trim()
  if (avatar.length === 0) return ''
  if (avatar.length > LIMITS.avatar) {
    if (strict) throw new ApiError(400, 'avatar-too-large', `Persona avatar must fit the ${AVATAR_STORED_MAX_BYTES}-byte stored-image limit.`)
    return ''
  }
  if (!/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(avatar)) {
    if (strict) throw new ApiError(400, 'avatar-invalid', 'Persona avatar must be a PNG, JPEG, WebP, or GIF data URL.')
    return ''
  }
  return avatar
}

function readCustomAttribute(raw, fallback, label, code, limit, strict = false) {
  if (raw === undefined || raw === null) return fallback
  if (typeof raw !== 'string') {
    if (strict) throw new ApiError(400, 'invalid-request', `${label} must be a string.`)
    return fallback
  }
  const value = raw.trim()
  if (value.length === 0) return fallback
  if (value.length > limit) {
    if (strict) throw new ApiError(400, code, `${label} must be at most ${limit} characters.`)
    return fallback
  }
  return value
}

function readGender(raw, strict = false) {
  return readCustomAttribute(raw, 'undisclosed', 'Persona gender', 'gender-too-long', LIMITS.gender, strict)
}

function readRelationship(raw, strict = false) {
  return readCustomAttribute(raw, '', 'Persona relationship', 'relationship-too-long', LIMITS.relationship, strict)
}

function readVoice(raw, strict = false) {
  return readBoundedText(raw, 'Persona voice', 'voice-too-long', LIMITS.voice, strict)
}

function readBooleanFlag(raw, label, strict = false) {
  if (raw === undefined || raw === null) return false
  if (typeof raw !== 'boolean') {
    if (strict) throw new ApiError(400, 'invalid-request', `${label} must be a boolean.`)
    return false
  }
  return raw
}

function readContextGroups(raw, strict = false) {
  if (raw === undefined || raw === null) return defaultContextGroups()
  if (!isRecord(raw)) {
    if (strict) throw new ApiError(400, 'invalid-request', 'Context groups must be an object.')
    return defaultContextGroups()
  }
  for (const key of CONTEXT_GROUPS) {
    const value = raw[key]
    if (value === undefined || value === null) continue
    if (typeof value !== 'boolean' && strict) {
      throw new ApiError(400, 'invalid-request', `Context group ${key} must be a boolean.`)
    }
  }
  return normalizeContextGroups(raw)
}

function readBoundedText(raw, label, code, limit, strict = false) {
  return readCustomAttribute(raw, '', label, code, limit, strict)
}

function parseBirthdayText(text) {
  const full = /^(\d{1,4})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})\s*日?$/.exec(text)
  if (full !== null) return { year: full[1], month: full[2], day: full[3] }
  const partial = /^(\d{1,2})\s*[-/.月]\s*(\d{1,2})\s*日?$/.exec(text)
  if (partial !== null) return { year: '', month: partial[1], day: partial[2] }
  return null
}

function birthdayDaysInMonth(month, year) {
  if (month === 2) {
    if (year === null) return 29
    return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28
  }
  return [4, 6, 9, 11].includes(month) ? 30 : 31
}

function birthdayPart(value) {
  if (value === undefined || value === null) return ''
  if (typeof value === 'number') return Number.isInteger(value) ? String(value) : null
  if (typeof value === 'string') return value.trim()
  return null
}

function pickBirthdayPart(source, primary, fallback) {
  return source[primary] !== undefined ? source[primary] : source[fallback]
}

function readBirthday(raw, strict = false) {
  if (raw === undefined || raw === null || raw === '') return emptyBirthday()
  let source = raw
  if (typeof raw === 'string') {
    const parsed = parseBirthdayText(raw.trim())
    if (parsed === null) {
      if (strict) throw new ApiError(400, 'birthday-invalid', 'Birthday must be a valid date such as YYYY-MM-DD or MM-DD.')
      return emptyBirthday()
    }
    source = parsed
  }
  if (!isRecord(source)) {
    if (strict) throw new ApiError(400, 'birthday-invalid', 'Birthday must be an object with year, month, and day.')
    return emptyBirthday()
  }
  const yearValue = birthdayPart(pickBirthdayPart(source, 'year', '年'))
  const monthValue = birthdayPart(pickBirthdayPart(source, 'month', '月'))
  const dayValue = birthdayPart(pickBirthdayPart(source, 'day', '日'))
  if (yearValue === null || monthValue === null || dayValue === null) {
    if (strict) throw new ApiError(400, 'birthday-invalid', 'Birthday parts must be strings or numbers.')
    return emptyBirthday()
  }
  if (yearValue.length === 0 && monthValue.length === 0 && dayValue.length === 0) return emptyBirthday()
  if (monthValue.length === 0 || dayValue.length === 0) {
    if (strict) throw new ApiError(400, 'birthday-incomplete', 'Birthday needs both month and day; year is optional.')
    return emptyBirthday()
  }
  if (yearValue.length > 0 && (!/^\d{1,4}$/.test(yearValue) || Number(yearValue) < 1 || Number(yearValue) > 9999)) {
    if (strict) throw new ApiError(400, 'birthday-invalid', 'Birthday year must be between 1 and 9999.')
    return emptyBirthday()
  }
  if (!/^\d{1,2}$/.test(monthValue) || !/^\d{1,2}$/.test(dayValue)) {
    if (strict) throw new ApiError(400, 'birthday-invalid', 'Birthday month and day must be numeric.')
    return emptyBirthday()
  }
  const year = yearValue.length > 0 ? Number(yearValue) : null
  const month = Number(monthValue)
  const day = Number(dayValue)
  if (month < 1 || month > 12 || day < 1 || day > birthdayDaysInMonth(month, year)) {
    if (strict) throw new ApiError(400, 'birthday-invalid', 'Birthday must be a valid calendar date.')
    return emptyBirthday()
  }
  return {
    year: yearValue,
    month: String(month).padStart(2, '0'),
    day: String(day).padStart(2, '0'),
  }
}

function readEmotionFeedback(raw, strict = false) {
  const result = emptyEmotionFeedback()
  if (raw === undefined || raw === null) return result
  if (typeof raw === 'string') {
    // v1.10 stored one free-text value; keep it as the general note when upgrading.
    result.note = readBoundedText(raw, 'Emotional feedback note', 'emotion-feedback-too-long', LIMITS.emotionNoteLength, strict)
    return result
  }
  if (!isRecord(raw)) {
    if (strict) throw new ApiError(400, 'invalid-request', 'Emotional feedback must be an object or a string.')
    return result
  }
  for (const emotion of EMOTION_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(raw, emotion) || raw[emotion] === undefined || raw[emotion] === null) continue
    const source = raw[emotion]
    if (!isRecord(source)) {
      if (strict) throw new ApiError(400, 'invalid-request', `Emotional feedback (${emotion}) must be an object.`)
      continue
    }
    for (const tier of EMOTION_TIERS) {
      result[emotion][tier] = readBoundedText(
        source[tier],
        `Emotional feedback (${emotion}, ${tier})`,
        'emotion-feedback-too-long',
        LIMITS.emotionCellLength,
        strict,
      )
    }
  }
  result.note = readBoundedText(raw.note, 'Emotional feedback note', 'emotion-feedback-too-long', LIMITS.emotionNoteLength, strict)
  return result
}

function readRelationships(raw, strict = false) {
  if (raw === undefined || raw === null) return []
  if (!Array.isArray(raw)) {
    if (strict) throw new ApiError(400, 'relationships-invalid', 'The relationship network must be an array.')
    return []
  }
  const result = []
  for (const item of raw) {
    if (!isRecord(item)) {
      if (strict) throw new ApiError(400, 'relationships-invalid', 'Each relationship network entry must be an object.')
      continue
    }
    const name = readBoundedText(item.name, 'Relationship character name', 'relationship-network-too-long', LIMITS.relationshipFieldLength, strict)
    const alias = readBoundedText(item.alias, 'Relationship alias', 'relationship-network-too-long', LIMITS.relationshipFieldLength, strict)
    const relation = readBoundedText(item.relation, 'Relationship relation', 'relationship-network-too-long', LIMITS.relationshipFieldLength, strict)
    const detail = readBoundedText(item.detail, 'Relationship detail', 'relationship-network-too-long', LIMITS.relationshipDetailLength, strict)
    if (name.length === 0 && alias.length === 0 && relation.length === 0 && detail.length === 0) continue
    if (name.length === 0 || relation.length === 0) {
      if (strict) throw new ApiError(400, 'relationship-network-incomplete', 'Each relationship needs a character name and a relation; detail is optional.')
      continue
    }
    if (result.length >= LIMITS.relationshipCount) {
      if (strict) throw new ApiError(400, 'relationships-too-many', `At most ${LIMITS.relationshipCount} relationship entries are allowed.`)
      break
    }
    result.push({ name, alias, relation, detail })
  }
  return result
}

function parsePersonaAttributes(body, strict = true) {
  return {
    relationship: readRelationship(body.relationship, strict),
    voice: readVoice(body.voice, strict),
    blockEmoji: readBooleanFlag(body.blockEmoji, 'Persona emoji blocking', strict),
    blockTime: readBooleanFlag(body.blockTime, 'Persona time blocking', strict),
  }
}

function parsePersonaCharacter(body, strict = true) {
  return {
    species: readBoundedText(body.species, 'Persona species', 'species-too-long', LIMITS.species, strict),
    title: readBoundedText(body.title, 'Persona title', 'title-too-long', LIMITS.title, strict),
    aliases: readBoundedText(body.aliases, 'Persona aliases', 'aliases-too-long', LIMITS.aliases, strict),
    appearance: readBoundedText(body.appearance, 'Persona appearance', 'appearance-too-long', LIMITS.appearance, strict),
    personalitySurface: readBoundedText(body.personalitySurface, 'Persona surface personality', 'personality-surface-too-long', LIMITS.personalitySurface, strict),
    personalityCore: readBoundedText(body.personalityCore, 'Persona core personality', 'personality-core-too-long', LIMITS.personalityCore, strict),
    abilities: readBoundedText(body.abilities, 'Persona abilities', 'abilities-too-long', LIMITS.abilities, strict),
    weaknesses: readBoundedText(body.weaknesses, 'Persona weaknesses', 'weaknesses-too-long', LIMITS.weaknesses, strict),
    likes: readBoundedText(body.likes, 'Persona likes', 'likes-too-long', LIMITS.likes, strict),
    dislikes: readBoundedText(body.dislikes, 'Persona dislikes', 'dislikes-too-long', LIMITS.dislikes, strict),
    catchphrases: readBoundedText(body.catchphrases, 'Persona catchphrases', 'catchphrases-too-long', LIMITS.catchphrases, strict),
  }
}

function parseProfileExtras(body, strict = true) {
  return {
    avatar: readAvatar(body.avatar, strict),
    gender: readGender(body.gender, strict),
    dialogues: readDialogues(body.dialogues, strict),
  }
}

function parsePersonaStory(body, strict = true) {
  const birthday = readBirthday(body.birthday, strict)
  return {
    birthday,
    background: readBoundedText(body.background, 'Character background', 'background-too-long', LIMITS.background, strict),
    speechStyle: readBoundedText(body.speechStyle, 'Speech style', 'speech-style-too-long', LIMITS.speechStyle, strict),
    emotionFeedback: readEmotionFeedback(body.emotionFeedback, strict),
    relationships: readRelationships(body.relationships, strict),
  }
}

function parsePersonaAddressDetails(body) {
  return {
    selfAddress: readBoundedText(body.selfAddress, 'Persona self-reference', 'self-address-too-long', LIMITS.selfAddress, true),
  }
}

function parsePersonaContextGroups(body) {
  return { contextGroups: readContextGroups(body.contextGroups, true) }
}

function parsePersonaFields(body, { requireUserAddress = true, requirePrompt = true } = {}) {
  if (typeof body.name !== 'string' || body.name.trim().length === 0) {
    throw new ApiError(400, 'name-required', 'Persona name is required.')
  }
  const name = body.name.trim()
  if (name.length > LIMITS.name) {
    throw new ApiError(400, 'name-too-long', `Persona name must be at most ${LIMITS.name} characters.`)
  }
  if (body.userAddress !== undefined && body.userAddress !== null && typeof body.userAddress !== 'string') {
    throw new ApiError(400, 'invalid-request', 'How the persona addresses the user must be a string.')
  }
  if (requireUserAddress && (typeof body.userAddress !== 'string' || body.userAddress.trim().length === 0)) {
    throw new ApiError(400, 'user-address-required', 'How the persona addresses the user is required.')
  }
  const userAddress = typeof body.userAddress === 'string' ? body.userAddress.trim() : ''
  if (userAddress.length > LIMITS.userAddress) {
    throw new ApiError(400, 'user-address-too-long', `How the persona addresses the user must be at most ${LIMITS.userAddress} characters.`)
  }
  if (body.identity !== undefined && body.identity !== null && typeof body.identity !== 'string') {
    throw new ApiError(400, 'invalid-request', 'Persona identity must be a string.')
  }
  const identity = typeof body.identity === 'string' ? body.identity.trim() : ''
  if (identity.length > LIMITS.identity) {
    throw new ApiError(400, 'identity-too-long', `Persona identity must be at most ${LIMITS.identity} characters.`)
  }
  if (body.origin !== undefined && body.origin !== null && typeof body.origin !== 'string') {
    throw new ApiError(400, 'invalid-request', 'Persona origin must be a string.')
  }
  const origin = typeof body.origin === 'string' ? body.origin.trim() : ''
  if (origin.length > LIMITS.origin) {
    throw new ApiError(400, 'origin-too-long', `Persona origin must be at most ${LIMITS.origin} characters.`)
  }
  if (requirePrompt && (typeof body.prompt !== 'string' || body.prompt.trim().length === 0)) {
    throw new ApiError(400, 'prompt-required', 'Persona instructions are required.')
  }
  if (body.prompt !== undefined && body.prompt !== null && typeof body.prompt !== 'string') {
    throw new ApiError(400, 'invalid-request', 'Persona instructions must be a string.')
  }
  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : ''
  if (prompt.length > LIMITS.prompt) {
    throw new ApiError(400, 'prompt-too-long', `Persona instructions must be at most ${LIMITS.prompt} characters.`)
  }
  return { name, origin, userAddress, identity, prompt }
}

function parseSaveBody(body) {
  const id = body.id === undefined || body.id === null ? undefined : body.id
  if (id !== undefined && (typeof id !== 'string' || id.length === 0 || id.length > 100)) {
    throw new ApiError(400, 'invalid-request', 'Persona id must be a non-empty string.')
  }
  const fields = parsePersonaFields(body)
  const organization = parsePersonaOrganization(body)
  const addressDetails = parsePersonaAddressDetails(body)
  const profileExtras = parseProfileExtras(body)
  const attributes = parsePersonaAttributes(body)
  const story = parsePersonaStory(body)
  const character = parsePersonaCharacter(body)
  const expectedRevision = body.expectedRevision
  if (expectedRevision !== undefined && expectedRevision !== null
    && (!Number.isInteger(expectedRevision) || expectedRevision < 1)) {
    throw new ApiError(400, 'invalid-request', 'Persona revision must be a positive integer.')
  }
  const cardCarry = parseSubmittedCardCarry(body.cardCarry)
  return { id, ...fields, ...addressDetails, ...profileExtras, ...attributes, ...story, ...character, ...organization, ...parsePersonaContextGroups(body), cardCarry, expectedRevision: expectedRevision ?? undefined }
}

function parseImportBody(body) {
  const version = body.version
  if (body.format !== IMPORT_FORMAT || !Number.isInteger(version) || version < 1 || version > IMPORT_VERSION) {
    throw new ApiError(400, 'invalid-import', 'Unsupported persona import format or version.')
  }
  if (!Array.isArray(body.personas) || body.personas.length === 0) {
    throw new ApiError(400, 'invalid-import', 'The import file does not contain any personas.')
  }
  return body.personas.map((candidate, index) => {
    if (!isRecord(candidate)) {
      throw new ApiError(400, 'invalid-import', `Persona ${index + 1} must be an object.`)
    }
    try {
      const fields = parsePersonaFields(candidate, { requireUserAddress: false })
      const addressDetails = version >= 3
        ? parsePersonaAddressDetails(candidate)
        : { selfAddress: '' }
      const organization = version >= 2
        ? parsePersonaOrganization(candidate)
        : { tags: [], favorite: false }
      const profileExtras = version >= 4
        ? parseProfileExtras(candidate)
        : { avatar: '', gender: 'undisclosed', dialogues: [] }
      const attributes = version >= 5 ? parsePersonaAttributes(candidate) : { ...EMPTY_ATTRIBUTES }
      const story = version >= 6 ? parsePersonaStory(candidate) : emptyStory()
      const character = version >= 8 ? parsePersonaCharacter(candidate) : emptyCharacter()
      const contextGroups = version >= 10 ? readContextGroups(candidate.contextGroups, true) : defaultContextGroups()
      const cardCarry = version >= 13 ? parseSubmittedCardCarry(candidate.cardCarry) : null
      return { ...fields, ...addressDetails, ...profileExtras, ...attributes, ...story, ...character, ...organization, contextGroups, cardCarry }
    } catch (error) {
      if (error instanceof ApiError) {
        throw new ApiError(400, error.code, `Persona ${index + 1}: ${error.message}`)
      }
      throw error
    }
  })
}

function parseDeleteBody(body) {
  if (typeof body.id !== 'string' || body.id.length === 0) {
    throw new ApiError(400, 'invalid-request', 'Persona id is required.')
  }
  return body.id
}

function parseSelectBody(body) {
  if (typeof body.sessionId !== 'string' || body.sessionId.length === 0 || body.sessionId.length > 200) {
    throw new ApiError(400, 'session-required', 'Session id is required.')
  }
  if (body.personaId !== null && (typeof body.personaId !== 'string' || body.personaId.length === 0)) {
    throw new ApiError(400, 'invalid-request', 'Persona id must be a string or null.')
  }
  return { sessionId: body.sessionId, personaId: body.personaId }
}

export {
  normalizeState,
  parseSaveBody, parseImportBody, parseDeleteBody, parseSelectBody,
  parsePersonaFields, parsePersonaAddressDetails, parseProfileExtras, parsePersonaAttributes, parsePersonaStory, parsePersonaCharacter,
  parsePersonaContextGroups,
}
