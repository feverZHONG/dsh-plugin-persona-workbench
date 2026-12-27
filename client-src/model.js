    function optionDisplayText(value, options, t) {
      if (typeof value !== 'string' || value.length === 0) return ''
      const option = options.find(([token]) => token === value)
      return option === undefined ? value : t(option[1])
    }
    function matchOptionInput(text, options, t) {
      const trimmed = text.trim()
      if (trimmed.length === 0) return ''
      const needle = trimmed.toLowerCase()
      for (const [value, labelKey] of options) {
        if (value.toLowerCase() === needle || t(labelKey).toLowerCase() === needle) return value
      }
      return text
    }
    const EMPTY_DRAFT = {
      name: '',
      origin: '',
      userAddress: '',
      selfAddress: '',
      identity: '',
      species: '',
      title: '',
      aliases: '',
      appearance: '',
      relationship: '',
      birthday: { year: '', month: '', day: '' },
      personalitySurface: '',
      personalityCore: '',
      abilities: '',
      weaknesses: '',
      likes: '',
      dislikes: '',
      background: '',
      speechStyle: '',
      catchphrases: '',
      emotionFeedback: emptyEmotionFeedback(),
      relationships: [],
      avatar: '',
      gender: 'undisclosed',
      voice: '',
      dialogues: [],
      blockEmoji: false,
      blockTime: false,
      tagsText: '',
      favorite: false,
      contextGroups: defaultContextGroups(),
      prompt: '',
      cardCarry: null,
    }
    function birthdayDaysInMonth(month, year) {
      if (month === 2) {
        if (year === null) return 29
        return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28
      }
      return [4, 6, 9, 11].includes(month) ? 30 : 31
    }
    function parseBirthdayText(text) {
      const full = /^(\d{1,4})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})\s*日?$/.exec(text)
      if (full !== null) return { year: full[1], month: full[2], day: full[3] }
      const partial = /^(\d{1,2})\s*[-/.月]\s*(\d{1,2})\s*日?$/.exec(text)
      if (partial !== null) return { year: '', month: partial[1], day: partial[2] }
      return null
    }
    function birthdayPart(value) {
      if (value === undefined || value === null) return ''
      if (typeof value === 'number') return Number.isInteger(value) ? String(value) : null
      if (typeof value === 'string') return value.trim()
      return null
    }
    function birthdayError(birthday) {
      if (birthday === null || typeof birthday !== 'object' || Array.isArray(birthday)) return 'birthday-invalid'
      const year = birthdayPart(birthday.year)
      const month = birthdayPart(birthday.month)
      const day = birthdayPart(birthday.day)
      if (year === null || month === null || day === null) return 'birthday-invalid'
      if (year.length === 0 && month.length === 0 && day.length === 0) return null
      if (month.length === 0 || day.length === 0) return 'birthday-incomplete'
      if (year.length > 0 && (!/^\d{1,4}$/.test(year) || Number(year) < 1 || Number(year) > 9999)) return 'birthday-invalid'
      if (!/^\d{1,2}$/.test(month) || !/^\d{1,2}$/.test(day)) return 'birthday-invalid'
      const monthNumber = Number(month)
      const dayNumber = Number(day)
      if (monthNumber < 1 || monthNumber > 12 || dayNumber < 1
        || dayNumber > birthdayDaysInMonth(monthNumber, year.length > 0 ? Number(year) : null)) {
        return 'birthday-invalid'
      }
      return null
    }
    function normalizeBirthdayValue(raw) {
      if (raw === undefined || raw === null || raw === '') return { year: '', month: '', day: '' }
      let source = raw
      if (typeof raw === 'string') {
        const parsed = parseBirthdayText(cleanProfileInlineLine(raw.trim()))
        if (parsed === null) return null
        source = parsed
      }
      if (source === null || typeof source !== 'object' || Array.isArray(source)) return null
      const year = birthdayPart(source.year !== undefined ? source.year : source['年'])
      const month = birthdayPart(source.month !== undefined ? source.month : source['月'])
      const day = birthdayPart(source.day !== undefined ? source.day : source['日'])
      if (year === null || month === null || day === null) return null
      if (year.length === 0 && month.length === 0 && day.length === 0) {
        return { year: '', month: '', day: '' }
      }
      const birthday = { year: year.trim(), month: month.trim(), day: day.trim() }
      if (birthdayError(birthday) !== null) return null
      return {
        year: birthday.year,
        month: birthday.month.padStart(2, '0'),
        day: birthday.day.padStart(2, '0'),
      }
    }
    function relationshipsFromPersona(relationships) {
      if (!Array.isArray(relationships)) return []
      const result = []
      for (const item of relationships) {
        if (item === null || typeof item !== 'object' || Array.isArray(item)) continue
        result.push({
          name: typeof item.name === 'string' ? item.name : '',
          alias: typeof item.alias === 'string' ? item.alias : '',
          relation: typeof item.relation === 'string' ? item.relation : '',
          detail: typeof item.detail === 'string' ? item.detail : '',
        })
      }
      return result
    }
    function sameBirthday(a, b) {
      return a.year === b.year && a.month === b.month && a.day === b.day
    }
    function sameRelationships(a, b) {
      if (!Array.isArray(a) || !Array.isArray(b)) return a === b
      if (a.length !== b.length) return false
      for (let index = 0; index < a.length; index += 1) {
        if (a[index].name !== b[index].name
          || a[index].alias !== b[index].alias
          || a[index].relation !== b[index].relation
          || a[index].detail !== b[index].detail) return false
      }
      return true
    }
    function relationshipNetworkError(relationships) {
      if (!Array.isArray(relationships)) return 'relationships-invalid'
      let count = 0
      for (const item of relationships) {
        if (item === null || typeof item !== 'object' || Array.isArray(item)) return 'relationships-invalid'
        const name = typeof item.name === 'string' ? item.name.trim() : ''
        const alias = typeof item.alias === 'string' ? item.alias.trim() : ''
        const relation = typeof item.relation === 'string' ? item.relation.trim() : ''
        const detail = typeof item.detail === 'string' ? item.detail.trim() : ''
        if (name.length === 0 && alias.length === 0 && relation.length === 0 && detail.length === 0) continue
        if (name.length === 0 || relation.length === 0) return 'relationship-network-incomplete'
        if (name.length > LIMITS.relationshipFieldLength || alias.length > LIMITS.relationshipFieldLength
          || relation.length > LIMITS.relationshipFieldLength || detail.length > LIMITS.relationshipDetailLength) {
          return 'relationship-network-too-long'
        }
        count += 1
        if (count > LIMITS.relationshipCount) return 'relationships-too-many'
      }
      return null
    }
    function dialogueError(dialogues) {
      if (!Array.isArray(dialogues)) return 'invalid-request'
      let count = 0
      for (const item of dialogues) {
        if (item === null || typeof item !== 'object' || Array.isArray(item)) return 'invalid-request'
        if (item.question !== undefined && item.question !== null && typeof item.question !== 'string') return 'invalid-request'
        if (item.answer !== undefined && item.answer !== null && typeof item.answer !== 'string') return 'invalid-request'
        const question = typeof item.question === 'string' ? item.question.trim() : ''
        const answer = typeof item.answer === 'string' ? item.answer.trim() : ''
        if (question.length === 0 && answer.length === 0) continue
        if (question.length === 0 || answer.length === 0) return 'dialogue-incomplete'
        if (question.length > LIMITS.dialogueLength || answer.length > LIMITS.dialogueLength) return 'dialogue-too-long'
        count += 1
        if (count > LIMITS.dialogueCount) return 'dialogues-too-many'
      }
      return null
    }
    function validateDraft(draft) {
      if (draft.name.trim().length === 0) return 'name-required'
      if (draft.userAddress.trim().length === 0) return 'user-address-required'
      if (draft.prompt.trim().length === 0) return 'prompt-required'
      return birthdayError(draft.birthday)
        ?? relationshipNetworkError(draft.relationships)
        ?? dialogueError(draft.dialogues)
    }
    function emptyEmotionFeedback() {
      return {
        happy: { mild: '', strong: '', extreme: '' },
        sad: { mild: '', strong: '', extreme: '' },
        angry: { mild: '', strong: '', extreme: '' },
        fear: { mild: '', strong: '', extreme: '' },
        jealous: { mild: '', strong: '', extreme: '' },
        nervous: { mild: '', strong: '', extreme: '' },
        note: '',
      }
    }
    function normalizeEmotionFeedback(raw) {
      const result = emptyEmotionFeedback()
      if (raw === undefined || raw === null) return result
      if (typeof raw === 'string') {
        result.note = raw.trim()
        return result
      }
      if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return result
      for (const [key, value] of Object.entries(raw)) {
        const normalizedKey = normalizeProfileKey(key)
        if (EMOTION_NOTE_ALIASES.has(normalizedKey)) {
          if (typeof value === 'string') result.note = value.trim()
          continue
        }
        const emotion = EMOTION_KEY_MAP.get(normalizedKey)
        if (emotion === undefined) continue
        if (typeof value === 'string') {
          result[emotion].mild = value.trim()
          continue
        }
        if (value === null || typeof value !== 'object' || Array.isArray(value)) continue
        for (const [tierKey, tierValue] of Object.entries(value)) {
          const tier = EMOTION_TIER_MAP.get(normalizeProfileKey(tierKey))
          if (tier !== undefined && typeof tierValue === 'string') {
            result[emotion][tier] = tierValue.trim()
          }
        }
      }
      return result
    }
    function emotionFeedbackFilled(value) {
      if (typeof value === 'string') return value.trim().length > 0
      if (value === null || typeof value !== 'object' || Array.isArray(value)) return false
      if (typeof value.note === 'string' && value.note.trim().length > 0) return true
      for (const [emotion] of EMOTION_OPTIONS) {
        const tiers = value[emotion]
        if (tiers === null || typeof tiers !== 'object' || Array.isArray(tiers)) continue
        for (const [tier] of EMOTION_TIER_OPTIONS) {
          if (typeof tiers[tier] === 'string' && tiers[tier].trim().length > 0) return true
        }
      }
      return false
    }
    function sameEmotionFeedback(a, b) {
      if (a === b) return true
      if (typeof a === 'string' || typeof b === 'string') return false
      if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false
      if ((typeof a.note === 'string' ? a.note : '') !== (typeof b.note === 'string' ? b.note : '')) return false
      for (const [emotion] of EMOTION_OPTIONS) {
        const aTiers = a[emotion] !== null && typeof a[emotion] === 'object' ? a[emotion] : {}
        const bTiers = b[emotion] !== null && typeof b[emotion] === 'object' ? b[emotion] : {}
        for (const [tier] of EMOTION_TIER_OPTIONS) {
          if ((typeof aTiers[tier] === 'string' ? aTiers[tier] : '')
            !== (typeof bTiers[tier] === 'string' ? bTiers[tier] : '')) return false
        }
      }
      return true
    }
    function emotionFeedbackValues(value) {
      if (typeof value === 'string') return value.trim().length > 0 ? [value] : []
      if (value === null || typeof value !== 'object' || Array.isArray(value)) return []
      const values = []
      if (typeof value.note === 'string' && value.note.length > 0) values.push(value.note)
      for (const [emotion] of EMOTION_OPTIONS) {
        const tiers = value[emotion]
        if (tiers === null || typeof tiers !== 'object' || Array.isArray(tiers)) continue
        for (const [tier] of EMOTION_TIER_OPTIONS) {
          if (typeof tiers[tier] === 'string' && tiers[tier].length > 0) values.push(tiers[tier])
        }
      }
      return values
    }
    function parseTagsText(text) {
      const tags = []
      const seen = new Set()
      for (const part of text.split(/[,，]/)) {
        const tag = part.trim()
        if (tag.length === 0) continue
        const key = tag.toLowerCase()
        if (seen.has(key)) continue
        seen.add(key)
        tags.push(tag)
      }
      return tags
    }
    function tagsToText(tags) {
      return Array.isArray(tags) ? tags.join(', ') : ''
    }
    function personaOptionBaseLabel(persona) {
      const name = typeof persona.name === 'string' ? persona.name : ''
      const origin = typeof persona.origin === 'string' ? persona.origin.trim() : ''
      return origin.length > 0 ? `${name} · ${origin}` : name
    }
    function personaOptionLabel(persona, personas) {
      const base = personaOptionBaseLabel(persona)
      if (!Array.isArray(personas)) return base
      let duplicates = 0
      for (const candidate of personas) {
        if (candidate === null || typeof candidate !== 'object') continue
        if (personaOptionBaseLabel(candidate) === base) duplicates += 1
      }
      if (duplicates <= 1) return base
      const id = typeof persona.id === 'string' ? persona.id : ''
      return id.length > 0 ? `${base} · #${id.slice(0, 8)}` : `${base} · #`
    }
    function sessionPersona(state, sessionId) {
      if (state === null || typeof state !== 'object' || typeof sessionId !== 'string') return undefined
      const selections = state.selections
      if (selections === null || typeof selections !== 'object') return undefined
      const personaId = selections[sessionId]
      if (typeof personaId !== 'string' || personaId.length === 0) return undefined
      const personas = state.personas
      if (!Array.isArray(personas)) return undefined
      return personas.find(persona => (
        persona !== null && typeof persona === 'object' && persona.id === personaId
      ))
    }
    function uniqueCopyName(baseName, personas, suffix) {
      const taken = new Set(personas.map(persona => persona.name.toLowerCase()))
      for (let index = 1; index < 10000; index += 1) {
        const marker = index === 1 ? suffix : `${suffix} ${index}`
        const stem = baseName.slice(0, Math.max(0, LIMITS.name - marker.length))
        const candidate = `${stem}${marker}`
        if (!taken.has(candidate.toLowerCase())) return candidate
      }
      return baseName.slice(0, Math.max(0, LIMITS.name - suffix.length - 15)) + `${suffix} ${Date.now()}`
    }
    function dialoguesFromPersona(dialogues) {
      if (!Array.isArray(dialogues)) return []
      const result = []
      for (const item of dialogues) {
        if (item === null || typeof item !== 'object') continue
        result.push({
          question: typeof item.question === 'string' ? item.question : '',
          answer: typeof item.answer === 'string' ? item.answer : '',
        })
      }
      return result
    }
    function sameDialogues(a, b) {
      if (!Array.isArray(a) || !Array.isArray(b)) return a === b
      if (a.length !== b.length) return false
      for (let index = 0; index < a.length; index += 1) {
        if (a[index].question !== b[index].question || a[index].answer !== b[index].answer) return false
      }
      return true
    }
    function draftFromPersona(persona) {
      const carried = readCardCarry(persona.cardCarry)
      return {
        name: persona.name,
        origin: typeof persona.origin === 'string' ? persona.origin : '',
        userAddress: typeof persona.userAddress === 'string' ? persona.userAddress : '',
        selfAddress: typeof persona.selfAddress === 'string' ? persona.selfAddress : '',
        identity: typeof persona.identity === 'string' ? persona.identity : '',
        species: typeof persona.species === 'string' ? persona.species : '',
        title: typeof persona.title === 'string' ? persona.title : '',
        aliases: typeof persona.aliases === 'string' ? persona.aliases : '',
        appearance: typeof persona.appearance === 'string' ? persona.appearance : '',
        relationship: typeof persona.relationship === 'string' ? persona.relationship : '',
        birthday: normalizeBirthdayValue(persona.birthday) || { year: '', month: '', day: '' },
        personalitySurface: typeof persona.personalitySurface === 'string' ? persona.personalitySurface : '',
        personalityCore: typeof persona.personalityCore === 'string' ? persona.personalityCore : '',
        abilities: typeof persona.abilities === 'string' ? persona.abilities : '',
        weaknesses: typeof persona.weaknesses === 'string' ? persona.weaknesses : '',
        likes: typeof persona.likes === 'string' ? persona.likes : '',
        dislikes: typeof persona.dislikes === 'string' ? persona.dislikes : '',
        background: typeof persona.background === 'string' ? persona.background : '',
        speechStyle: typeof persona.speechStyle === 'string' ? persona.speechStyle : '',
        catchphrases: typeof persona.catchphrases === 'string' ? persona.catchphrases : '',
        emotionFeedback: normalizeEmotionFeedback(persona.emotionFeedback),
        relationships: relationshipsFromPersona(persona.relationships),
        avatar: typeof persona.avatar === 'string' ? persona.avatar : '',
        gender: typeof persona.gender === 'string' && persona.gender.length > 0 ? persona.gender : 'undisclosed',
        voice: typeof persona.voice === 'string' ? canonicalVoiceRef(persona.voice) : '',
        dialogues: dialoguesFromPersona(persona.dialogues),
        blockEmoji: persona.blockEmoji === true,
        blockTime: persona.blockTime === true,
        tagsText: tagsToText(persona.tags),
        favorite: persona.favorite === true,
        contextGroups: normalizeContextGroups(persona.contextGroups),
        prompt: persona.prompt,
        cardCarry: carried.ok ? carried.value : null,
      }
    }
    function sameContextGroups(a, b) {
      for (const key of CONTEXT_GROUPS) {
        if ((a === null || a === undefined || a[key] !== false)
          !== (b === null || b === undefined || b[key] !== false)) return false
      }
      return true
    }
    function sameDraft(a, b) {
      return a.name === b.name
        && a.origin === b.origin
        && a.userAddress === b.userAddress
        && a.selfAddress === b.selfAddress
        && a.identity === b.identity
        && a.species === b.species
        && a.title === b.title
        && a.aliases === b.aliases
        && a.appearance === b.appearance
        && a.relationship === b.relationship
        && sameBirthday(a.birthday, b.birthday)
        && a.personalitySurface === b.personalitySurface
        && a.personalityCore === b.personalityCore
        && a.abilities === b.abilities
        && a.weaknesses === b.weaknesses
        && a.likes === b.likes
        && a.dislikes === b.dislikes
        && a.background === b.background
        && a.speechStyle === b.speechStyle
        && a.catchphrases === b.catchphrases
        && sameEmotionFeedback(a.emotionFeedback, b.emotionFeedback)
        && sameRelationships(a.relationships, b.relationships)
        && a.avatar === b.avatar
        && a.gender === b.gender
        && a.voice === b.voice
        && sameDialogues(a.dialogues, b.dialogues)
        && a.blockEmoji === b.blockEmoji
        && a.blockTime === b.blockTime
        && a.tagsText === b.tagsText
        && a.favorite === b.favorite
        && sameContextGroups(a.contextGroups, b.contextGroups)
        && a.prompt === b.prompt
        && sameCardCarryValue(a.cardCarry ?? null, b.cardCarry ?? null)
    }
    function resolveDraftBaseline(draft, selectedBaseline, previousBaseline) {
      if (sameDraft(draft, selectedBaseline)) return { baseline: selectedBaseline, clean: true }
      return { baseline: previousBaseline, clean: sameDraft(draft, previousBaseline) }
    }
