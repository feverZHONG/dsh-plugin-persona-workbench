    function parseAiResponse(text, emptyCode) {
      try {
        return parseProfileJson(text)
      } catch (error) {
        if (error && error.code === 'profile-invalid') throw errorWithCode(emptyCode)
        throw errorWithCode('ai-invalid-output')
      }
    }

    async function readProfileFileText(file) {
      const buffer = await file.arrayBuffer()
      const bytes = new Uint8Array(buffer)
      if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
        return new TextDecoder('utf-16le').decode(buffer).replace(/^\uFEFF/, '')
      }
      if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
        return new TextDecoder('utf-16be').decode(buffer).replace(/^\uFEFF/, '')
      }
      try {
        return new TextDecoder('utf-8', { fatal: true }).decode(buffer).replace(/^\uFEFF/, '')
      } catch {
        try {
          return new TextDecoder('gb18030').decode(buffer).replace(/^\uFEFF/, '')
        } catch {
          return new TextDecoder('utf-8').decode(buffer).replace(/^\uFEFF/, '')
        }
      }
    }

    const IMPORT_FIELD_DEFS = [
      { field: 'name', label: 'workbench.nameLabel', kind: 'text', required: true, maxLength: LIMITS.name },
      { field: 'origin', label: 'workbench.originLabel', kind: 'text', maxLength: LIMITS.origin },
      { field: 'userAddress', label: 'workbench.userAddressLabel', kind: 'text', required: true, maxLength: LIMITS.userAddress },
      { field: 'prompt', label: 'workbench.promptLabel', kind: 'textarea', required: true, maxLength: LIMITS.prompt, tall: true },
      { field: 'species', label: 'workbench.speciesLabel', kind: 'text', maxLength: LIMITS.species },
      { field: 'title', label: 'workbench.titleLabel', kind: 'text', maxLength: LIMITS.title },
      { field: 'aliases', label: 'workbench.aliasesLabel', kind: 'text', maxLength: LIMITS.aliases },
      { field: 'appearance', label: 'workbench.appearanceLabel', kind: 'textarea', maxLength: LIMITS.appearance },
      { field: 'avatar', label: 'workbench.avatarLabel', kind: 'avatar' },
      {
        field: 'gender',
        label: 'workbench.genderLabel',
        kind: 'combo',
        placeholderKey: 'workbench.genderPlaceholder',
        maxLength: LIMITS.gender,
        options: GENDER_OPTIONS,
      },
      { field: 'birthday', label: 'workbench.birthdayLabel', kind: 'birthday' },
      { field: 'identity', label: 'workbench.identityLabel', kind: 'text', maxLength: LIMITS.identity },
      { field: 'personalitySurface', label: 'workbench.personalitySurfaceLabel', kind: 'textarea', maxLength: LIMITS.personalitySurface },
      { field: 'personalityCore', label: 'workbench.personalityCoreLabel', kind: 'textarea', maxLength: LIMITS.personalityCore },
      { field: 'abilities', label: 'workbench.abilitiesLabel', kind: 'textarea', maxLength: LIMITS.abilities },
      { field: 'weaknesses', label: 'workbench.weaknessesLabel', kind: 'textarea', maxLength: LIMITS.weaknesses },
      { field: 'likes', label: 'workbench.likesLabel', kind: 'textarea', maxLength: LIMITS.likes },
      { field: 'dislikes', label: 'workbench.dislikesLabel', kind: 'textarea', maxLength: LIMITS.dislikes },
      { field: 'background', label: 'workbench.backgroundLabel', kind: 'textarea', maxLength: LIMITS.background, tall: true },
      {
        field: 'relationship',
        label: 'workbench.relationshipLabel',
        kind: 'combo',
        placeholderKey: 'workbench.relationshipPlaceholder',
        maxLength: LIMITS.relationship,
        options: RELATIONSHIP_OPTIONS,
      },
      { field: 'relationships', label: 'workbench.relationshipNetworkLabel', kind: 'relationships' },
      { field: 'selfAddress', label: 'workbench.selfAddressLabel', kind: 'text', maxLength: LIMITS.selfAddress },
      { field: 'dialogues', label: 'workbench.dialoguesLabel', kind: 'dialogues' },
      { field: 'speechStyle', label: 'workbench.speechStyleLabel', kind: 'textarea', maxLength: LIMITS.speechStyle },
      { field: 'catchphrases', label: 'workbench.catchphrasesLabel', kind: 'textarea', maxLength: LIMITS.catchphrases },
      { field: 'emotionFeedback', label: 'workbench.emotionFeedbackLabel', kind: 'emotion' },
      { field: 'voice', label: 'workbench.voiceLabel', kind: 'text', maxLength: LIMITS.voice },
      { field: 'blockEmoji', label: 'workbench.blockEmojiLabel', kind: 'boolean' },
      { field: 'blockTime', label: 'workbench.blockTimeLabel', kind: 'boolean' },
      { field: 'tagsText', label: 'workbench.tagsLabel', kind: 'text' },
      { field: 'favorite', label: 'workbench.favoriteLabel', kind: 'boolean' },
      { field: 'contextGroups', label: 'workbench.contextGroupsLabel', kind: 'contextGroups', ai: false },
    ]

    const AI_ASSIST_DEFS = IMPORT_FIELD_DEFS.filter(definition =>
      AI_ASSIST_FIELDS.includes(definition.field))

    function aiImportShape(value) {
      if (typeof value === 'string') return ''
      if (typeof value === 'boolean') return false
      if (typeof value === 'number') return 0
      if (Array.isArray(value)) {
        if (value.length === 0) return []
        const first = value[0]
        return first !== null && typeof first === 'object' && !Array.isArray(first)
          ? [aiImportShape(first)]
          : []
      }
      if (value !== null && typeof value === 'object') {
        const shaped = {}
        for (const [key, item] of Object.entries(value)) shaped[key] = aiImportShape(item)
        return shaped
      }
      return ''
    }

    function aiImportTemplateShape() {
      const shape = aiImportShape(PERSONA_JSON_TEMPLATE)
      for (const definition of IMPORT_FIELD_DEFS) {
        if (definition.ai === false) delete shape[aiAssistModelKey(definition.field)]
      }
      return shape
    }

    function buildPersonaJsonTemplateDocument(t) {
      const locale = t('jsonTemplate.lang')
      const example = PERSONA_JSON_TEMPLATE_EXAMPLES[locale] ?? PERSONA_JSON_TEMPLATE
      return {
        [t('jsonTemplate.guideKey')]: [
          t('jsonTemplate.note1'),
          t('jsonTemplate.note2'),
          t('jsonTemplate.note3'),
        ],
        ...example,
      }
    }

    function aiFieldGuideLines(fields, t, includeImportHints = false) {
      return fields.flatMap(field => {
        const definition = IMPORT_FIELD_DEFS.find(item => item.field === field)
        if (definition === undefined || definition.ai === false) return []
        const key = aiAssistModelKey(field)
        const required = includeImportHints && definition.required === true ? ' (required)' : ''
        const maxLength = typeof definition.maxLength === 'number' ? ` (max ${definition.maxLength} chars)` : ''
        const origin = includeImportHints && field === 'origin' ? ' (only when explicitly stated in the source)' : ''
        const catchAll = includeImportHints && field === 'prompt' ? ' (catch-all ONLY for persona-relevant details not captured by another field; do not repeat dedicated-field content)' : ''
        return [`${key}: ${t(definition.label)}${required}${maxLength}${origin}${catchAll}`]
      })
    }

    function aiDetailGuideLines(fields, t, importOrder = false) {
      const lines = []
      const has = field => fields.includes(field)
      const birthday = has('birthday')
        ? `birthday.year/month/day: ${t('workbench.birthdayYearLabel')}/${t('workbench.birthdayMonthLabel')}/${t('workbench.birthdayDayLabel')}`
        : null
      const emotion = has('emotionFeedback') ? {
        labels: `emotionFeedback.happy/sad/angry/fear/jealous/nervous: ${t('workbench.emotionHappy')}/${t('workbench.emotionSad')}/${t('workbench.emotionAngry')}/${t('workbench.emotionFear')}/${t('workbench.emotionJealous')}/${t('workbench.emotionNervous')}`,
        tiers: `emotionFeedback.*.mild/strong/extreme: ${t('workbench.emotionTierMild')}/${t('workbench.emotionTierStrong')}/${t('workbench.emotionTierExtreme')}`,
        note: `emotionFeedback.note: ${t('workbench.emotionFeedbackNoteLabel')}`,
        limits: `emotionFeedback: each cell max ${LIMITS.emotionCellLength} chars, note max ${LIMITS.emotionNoteLength} chars`,
      } : null
      const relationships = has('relationships') ? {
        fields: `relationships[].name/alias/relation/detail: ${t('workbench.relationshipNetworkName')}/${t('workbench.relationshipNetworkAlias')}/${t('workbench.relationshipNetworkRelation')}/${t('workbench.relationshipNetworkDetail')}`,
        limits: `relationships: max ${LIMITS.relationshipCount} items, name/alias/relation max ${LIMITS.relationshipFieldLength} chars, detail max ${LIMITS.relationshipDetailLength} chars`,
      } : null
      const dialogues = has('dialogues') ? {
        fields: 'dialogues[].question/answer: Q/A',
        limits: `dialogues: max ${LIMITS.dialogueCount} items, each question/answer max ${LIMITS.dialogueLength} chars`,
      } : null
      const tags = has('tagsText') ? `tags: max ${LIMITS.tagCount} items, each max ${LIMITS.tagLength} chars` : null
      if (importOrder) {
        return [
          ...(birthday === null ? [] : [birthday]),
          ...(emotion === null ? [] : [emotion.labels, emotion.tiers, emotion.note]),
          ...(relationships === null ? [] : [relationships.fields]),
          ...(dialogues === null ? [] : [dialogues.fields]),
          ...(tags === null ? [] : [tags]),
          ...(dialogues === null ? [] : [dialogues.limits]),
          ...(relationships === null ? [] : [relationships.limits]),
          ...(emotion === null ? [] : [emotion.limits]),
        ]
      }
      return [
        ...(birthday === null ? [] : [birthday]),
        ...(emotion === null ? [] : [emotion.labels, emotion.tiers, emotion.note, emotion.limits]),
        ...(relationships === null ? [] : [relationships.fields, relationships.limits]),
        ...(dialogues === null ? [] : [dialogues.fields, dialogues.limits]),
        ...(tags === null ? [] : [tags]),
      ]
    }

    function buildAiImportPayload(source, t) {
      const fields = IMPORT_FIELD_DEFS.filter(definition => definition.ai !== false).map(definition => definition.field)
      return {
        source: source.trim(),
        schema: JSON.stringify(aiImportTemplateShape()),
        guide: [...aiFieldGuideLines(fields, t, true), ...aiDetailGuideLines(fields, t, true)].join('\n'),
      }
    }

    function mergeAiImportSource(current, additions) {
      const base = typeof current === 'string' ? current : ''
      const blocks = (Array.isArray(additions) ? additions : [])
        .map(item => (typeof item === 'string' ? item.trim() : ''))
        .filter(item => item.length > 0)
      if (blocks.length === 0) return null
      const addition = blocks.join('\n\n')
      const trimmedBase = base.trim().length > 0 ? base.replace(/\s+$/, '') : ''
      const source = trimmedBase.length > 0 ? `${trimmedBase}\n\n${addition}` : addition
      return { source, tooLong: source.length > AI_SOURCE_MAX }
    }

    function aiLimitIssues(draft, t, fieldFilter) {
      const include = field => fieldFilter === undefined || fieldFilter.has(field)
      const exceeded = []
      const seen = new Set()
      const addExceeded = (label) => {
        if (seen.has(label)) return
        seen.add(label)
        exceeded.push(label)
      }
      for (const definition of IMPORT_FIELD_DEFS) {
        if (!include(definition.field)) continue
        if (typeof definition.maxLength !== 'number') continue
        if (definition.kind !== 'text' && definition.kind !== 'textarea' && definition.kind !== 'combo') continue
        const value = draft[definition.field]
        if (typeof value === 'string' && value.length > definition.maxLength) addExceeded(t(definition.label))
      }
      if (include('tagsText')) {
        const tags = parseTagsText(draft.tagsText)
        if (tags.length > LIMITS.tagCount || tags.some(tag => tag.length > LIMITS.tagLength)) {
          addExceeded(t('workbench.tagsLabel'))
        }
      }
      if (include('dialogues') && Array.isArray(draft.dialogues) && (draft.dialogues.length > LIMITS.dialogueCount
        || draft.dialogues.some(item =>
          (typeof item.question === 'string' ? item.question.length : 0) > LIMITS.dialogueLength
          || (typeof item.answer === 'string' ? item.answer.length : 0) > LIMITS.dialogueLength))) {
        addExceeded(t('workbench.dialoguesLabel'))
      }
      if (include('relationships') && Array.isArray(draft.relationships) && (draft.relationships.length > LIMITS.relationshipCount
        || draft.relationships.some(item =>
          (typeof item.name === 'string' ? item.name.length : 0) > LIMITS.relationshipFieldLength
          || (typeof item.alias === 'string' ? item.alias.length : 0) > LIMITS.relationshipFieldLength
          || (typeof item.relation === 'string' ? item.relation.length : 0) > LIMITS.relationshipFieldLength
          || (typeof item.detail === 'string' ? item.detail.length : 0) > LIMITS.relationshipDetailLength))) {
        addExceeded(t('workbench.relationshipNetworkLabel'))
      }
      const emotionFeedback = draft.emotionFeedback
      if (include('emotionFeedback') && emotionFeedback !== null && typeof emotionFeedback === 'object' && !Array.isArray(emotionFeedback)) {
        let emotionExceeded = typeof emotionFeedback.note === 'string' && emotionFeedback.note.length > LIMITS.emotionNoteLength
        for (const [emotion] of EMOTION_OPTIONS) {
          const tiers = emotionFeedback[emotion]
          if (tiers === null || typeof tiers !== 'object' || Array.isArray(tiers)) continue
          for (const [tier] of EMOTION_TIER_OPTIONS) {
            if (typeof tiers[tier] === 'string' && tiers[tier].length > LIMITS.emotionCellLength) {
              emotionExceeded = true
              break
            }
          }
          if (emotionExceeded) break
        }
        if (emotionExceeded) addExceeded(t('workbench.emotionFeedbackLabel'))
      }
      return exceeded.length > 0 ? [t('workbench.aiLimitsExceeded', { fields: exceeded.join(', ') })] : []
    }

    function aiDraftIssues(draft, t) {
      const issues = []
      const missing = []
      for (const definition of IMPORT_FIELD_DEFS) {
        if (definition.required !== true) continue
        const value = draft[definition.field]
        if (typeof value !== 'string' || value.trim().length === 0) missing.push(t(definition.label))
      }
      if (missing.length > 0) {
        issues.push(t('workbench.aiMissingRequired', { fields: missing.join(', ') }))
      }
      issues.push(...aiLimitIssues(draft, t))
      return issues
    }

    function aiFieldLimitIssues(draft, fields, t) {
      return aiLimitIssues(draft, t, new Set(Array.isArray(fields) ? fields : []))
    }

    function aiAssistFieldBlank(draft, field) {
      if (field === 'birthday') {
        const birthday = draft.birthday
        if (birthday === null || typeof birthday !== 'object' || Array.isArray(birthday)) return true
        return !['year', 'month', 'day'].some(part => typeof birthday[part] === 'string' && birthday[part].trim().length > 0)
      }
      if (field === 'emotionFeedback') return !emotionFeedbackFilled(draft.emotionFeedback)
      if (field === 'relationships') {
        return !Array.isArray(draft.relationships) || !draft.relationships.some(item =>
          item !== null && typeof item === 'object' && !Array.isArray(item)
          && ['name', 'alias', 'relation', 'detail'].some(part =>
            typeof item[part] === 'string' && item[part].trim().length > 0))
      }
      if (field === 'dialogues') {
        return !Array.isArray(draft.dialogues) || !draft.dialogues.some(item =>
          item !== null && typeof item === 'object' && !Array.isArray(item)
          && ((typeof item.question === 'string' && item.question.trim().length > 0)
            || (typeof item.answer === 'string' && item.answer.trim().length > 0)))
      }
      if (field === 'gender') {
        const value = typeof draft.gender === 'string' ? draft.gender.trim() : ''
        return value.length === 0 || value === 'undisclosed'
      }
      const value = draft[field]
      return typeof value !== 'string' || value.trim().length === 0
    }

    function aiAssistBlankFields(draft) {
      return AI_ASSIST_DEFS
        .map(definition => definition.field)
        .filter(field => aiAssistFieldBlank(draft, field))
    }

    function aiAssistModelKey(field) {
      return field === 'tagsText' ? 'tags' : field
    }

    function aiAssistContextDraft(draft) {
      const context = {}
      for (const field of AI_ASSIST_FIELDS) {
        if (Object.prototype.hasOwnProperty.call(draft, field)) context[field] = draft[field]
      }
      return context
    }

    function buildAiAssistPayload(draft, fields, mode, instruction, t) {
      const targetFields = []
      for (const field of Array.isArray(fields) ? fields : []) {
        if (typeof field !== 'string' || !AI_ASSIST_FIELDS.includes(field) || targetFields.includes(field)) continue
        targetFields.push(field)
      }
      const shape = {}
      for (const field of targetFields) {
        const key = aiAssistModelKey(field)
        shape[key] = aiImportShape(PERSONA_JSON_TEMPLATE[key])
      }
      return {
        fields: targetFields,
        mode: mode === 'fill' ? 'fill' : 'field',
        instruction: typeof instruction === 'string' ? instruction.trim() : '',
        schema: JSON.stringify(shape),
        guide: [...aiFieldGuideLines(targetFields, t), ...aiDetailGuideLines(targetFields, t)].join('\n'),
        draft: aiAssistContextDraft(draft),
      }
    }

    function mergeAiAssistSelection(baseDraft, suggestionDraft, included) {
      const next = {
        ...baseDraft,
        birthday: baseDraft.birthday !== null && typeof baseDraft.birthday === 'object' && !Array.isArray(baseDraft.birthday)
          ? { ...baseDraft.birthday }
          : { year: '', month: '', day: '' },
        dialogues: Array.isArray(baseDraft.dialogues) ? baseDraft.dialogues.map(item => ({ ...item })) : [],
        emotionFeedback: normalizeEmotionFeedback(baseDraft.emotionFeedback),
        relationships: relationshipsFromPersona(baseDraft.relationships).map(item => ({ ...item })),
      }
      if (included === null || typeof included !== 'object') return next
      for (const [field, selected] of Object.entries(included)) {
        if (selected !== true) continue
        if (field === 'birthday') {
          next.birthday = suggestionDraft !== null && typeof suggestionDraft === 'object'
            && suggestionDraft.birthday !== null && typeof suggestionDraft.birthday === 'object'
            ? { ...suggestionDraft.birthday }
            : { year: '', month: '', day: '' }
        } else if (field === 'dialogues') {
          next.dialogues = suggestionDraft !== null && typeof suggestionDraft === 'object'
            && Array.isArray(suggestionDraft.dialogues)
            ? suggestionDraft.dialogues.map(item => ({ ...item }))
            : []
        } else if (field === 'relationships') {
          next.relationships = suggestionDraft !== null && typeof suggestionDraft === 'object'
            ? relationshipsFromPersona(suggestionDraft.relationships).map(item => ({ ...item }))
            : []
        } else if (field === 'emotionFeedback') {
          next.emotionFeedback = suggestionDraft !== null && typeof suggestionDraft === 'object'
            ? normalizeEmotionFeedback(suggestionDraft.emotionFeedback)
            : emptyEmotionFeedback()
        } else if (Object.prototype.hasOwnProperty.call(EMPTY_DRAFT, field)) {
          next[field] = suggestionDraft !== null && typeof suggestionDraft === 'object'
            ? suggestionDraft[field]
            : undefined
        }
      }
      return next
    }

    function aiAssistCurrentText(draft, field) {
      if (aiAssistFieldBlank(draft, field)) return ''
      const value = draft[field]
      if (typeof value === 'string') return value
      if (field === 'birthday' && value !== null && typeof value === 'object') {
        return [value.year, value.month, value.day]
          .filter(part => typeof part === 'string' && part.trim().length > 0)
          .join('-')
      }
      try {
        return JSON.stringify(value, null, 2) ?? ''
      } catch {
        return ''
      }
    }

    function draftFromImportPreview(preview) {
      const draft = {
        ...EMPTY_DRAFT,
        birthday: { ...EMPTY_DRAFT.birthday },
        emotionFeedback: emptyEmotionFeedback(),
        dialogues: [],
        relationships: [],
      }
      if (preview === null || typeof preview !== 'object' || preview.included === null || typeof preview.included !== 'object') {
        return draft
      }
      for (const [field, included] of Object.entries(preview.included)) {
        if (included !== true) continue
        if (field === 'dialogues') {
          draft.dialogues = preview.draft !== null
            && typeof preview.draft === 'object'
            && Array.isArray(preview.draft.dialogues)
            ? preview.draft.dialogues.map(item => ({ ...item }))
            : []
        } else if (field === 'birthday') {
          const birthday = preview.draft !== null && typeof preview.draft === 'object'
            ? preview.draft.birthday
            : null
          draft.birthday = {
            year: birthday !== null && typeof birthday === 'object' && typeof birthday.year === 'string' ? birthday.year : '',
            month: birthday !== null && typeof birthday === 'object' && typeof birthday.month === 'string' ? birthday.month : '',
            day: birthday !== null && typeof birthday === 'object' && typeof birthday.day === 'string' ? birthday.day : '',
          }
        } else if (field === 'relationships') {
          draft.relationships = preview.draft !== null && typeof preview.draft === 'object'
            ? relationshipsFromPersona(preview.draft.relationships)
            : []
        } else if (field === 'emotionFeedback') {
          draft.emotionFeedback = preview.draft !== null && typeof preview.draft === 'object'
            ? normalizeEmotionFeedback(preview.draft.emotionFeedback)
            : emptyEmotionFeedback()
        } else if (field === 'contextGroups') {
          draft.contextGroups = preview.draft !== null && typeof preview.draft === 'object'
            ? normalizeContextGroups(preview.draft.contextGroups)
            : defaultContextGroups()
        } else if (field === 'blockEmoji' || field === 'blockTime' || field === 'favorite') {
          draft[field] = true
        } else if (Object.prototype.hasOwnProperty.call(EMPTY_DRAFT, field)) {
          draft[field] = preview.draft !== null && typeof preview.draft === 'object'
            ? preview.draft[field]
            : undefined
        }
      }
      if (preview.includeCarry === true && preview.draft !== null && typeof preview.draft === 'object') {
        const carried = readCardCarry(preview.draft.cardCarry)
        draft.cardCarry = carried.ok ? carried.value : null
      }
      return draft
    }
