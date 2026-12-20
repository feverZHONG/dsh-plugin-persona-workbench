    function contextFieldCharacters(draft, field) {
      if (field === 'birthday') {
        const birthday = draft.birthday
        if (birthday === null || typeof birthday !== 'object') return 0
        const year = typeof birthday.year === 'string' ? birthday.year.trim() : ''
        const month = typeof birthday.month === 'string' ? birthday.month.trim() : ''
        const day = typeof birthday.day === 'string' ? birthday.day.trim() : ''
        if (month.length > 0 && day.length > 0) {
          return (year.length > 0 ? year.length + 1 : 0) + month.length + 1 + day.length
        }
        return year.length
      }
      if (field === 'emotionFeedback') {
        const feedback = draft.emotionFeedback
        if (feedback === null || typeof feedback !== 'object') return 0
        let characters = 0
        for (const [emotion] of EMOTION_OPTIONS) {
          const tiers = feedback[emotion]
          if (tiers === null || typeof tiers !== 'object') continue
          for (const [tier] of EMOTION_TIER_OPTIONS) {
            if (typeof tiers[tier] === 'string') characters += tiers[tier].trim().length
          }
        }
        if (typeof feedback.note === 'string') characters += feedback.note.trim().length
        return characters
      }
      if (field === 'relationships') {
        if (!Array.isArray(draft.relationships)) return 0
        return draft.relationships.reduce((sum, item) => {
          if (item === null || typeof item !== 'object') return sum
          return sum + ['name', 'alias', 'relation', 'detail'].reduce(
            (row, key) => row + (typeof item[key] === 'string' ? item[key].trim().length : 0),
            0,
          ) + 8
        }, 0)
      }
      if (field === 'dialogues') {
        if (!Array.isArray(draft.dialogues)) return 0
        return draft.dialogues.reduce((sum, item) => {
          if (item === null || typeof item !== 'object') return sum
          return sum
            + (typeof item.question === 'string' ? item.question.trim().length : 0)
            + (typeof item.answer === 'string' ? item.answer.trim().length : 0)
            + 8
        }, 0)
      }
      if (field === 'blockEmoji' || field === 'blockTime') return 0
      const value = draft[field]
      return typeof value === 'string' ? value.trim().length : 0
    }

    function contextFieldUsage(draft, t) {
      const groups = normalizeContextGroups(draft.contextGroups)
      const rows = []
      for (const group of CONTEXT_GROUPS) {
        if (groups[group] === false) continue
        for (const field of CONTEXT_GROUP_FIELDS[group]) {
          const characters = contextFieldCharacters(draft, field)
          if (characters <= 0) continue
          const definition = IMPORT_FIELD_DEFS.find(item => item.field === field)
          rows.push({
            field,
            label: definition === undefined ? field : t(definition.label),
            characters,
            limit: typeof LIMITS[field] === 'number' ? LIMITS[field] : undefined,
          })
        }
      }
      return rows.sort((a, b) => b.characters - a.characters)
    }

    function contextUsageSummary(draft, previewText, t) {
      const fields = contextFieldUsage(draft, t)
      const groups = normalizeContextGroups(draft.contextGroups)
      return {
        characters: Array.from(previewText).length,
        tokens: estimateContextTokens(previewText),
        activeGroups: CONTEXT_GROUPS.filter(key => groups[key] !== false).length,
        totalGroups: CONTEXT_GROUPS.length,
        nearLimit: fields.filter(row => row.limit !== undefined && row.characters >= row.limit * 0.8),
        largest: fields.slice(0, 5),
      }
    }
