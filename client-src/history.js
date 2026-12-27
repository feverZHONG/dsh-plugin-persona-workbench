    const HISTORY_FIELD_DEFS = IMPORT_FIELD_DEFS.filter(definition => definition.field !== 'avatar')

    function historyDraftFromEntry(entry, currentDraft) {
      const fields = entry !== null && typeof entry === 'object'
        && entry.fields !== null && typeof entry.fields === 'object' && !Array.isArray(entry.fields)
        ? entry.fields
        : {}
      // History snapshots never store the inert card carry; restoring an old
      // revision keeps the currently attached original rather than dropping it.
      const carried = readCardCarry(currentDraft !== null && typeof currentDraft === 'object'
        ? currentDraft.cardCarry
        : null)
      return draftFromPersona({
        ...fields,
        name: typeof fields.name === 'string' ? fields.name : '',
        prompt: typeof fields.prompt === 'string' ? fields.prompt : '',
        avatar: currentDraft !== null && typeof currentDraft === 'object'
          && typeof currentDraft.avatar === 'string'
          ? currentDraft.avatar
          : '',
        cardCarry: carried.ok ? carried.value : null,
      })
    }

    function historyBirthdayText(value) {
      if (value === null || typeof value !== 'object' || Array.isArray(value)) return ''
      const year = typeof value.year === 'string' ? value.year : ''
      const month = typeof value.month === 'string' ? value.month : ''
      const day = typeof value.day === 'string' ? value.day : ''
      if (month.length === 0 || day.length === 0) return ''
      return year.length > 0 ? `${year}-${month}-${day}` : `${month}-${day}`
    }

    function historyFieldEqual(definition, left, right) {
      if (definition.kind === 'birthday') return sameBirthday(left, right)
      if (definition.kind === 'relationships') return sameRelationships(left, right)
      if (definition.kind === 'dialogues') return sameDialogues(left, right)
      if (definition.kind === 'emotion') return sameEmotionFeedback(left, right)
      if (definition.kind === 'contextGroups') return sameContextGroups(left, right)
      return left === right
    }

    function historyFieldDisplay(definition, value, t) {
      const empty = t('workbench.historyEmpty')
      if (definition.field === 'voice' && typeof value === 'string' && value.length > 0) {
        const parsed = parseVoiceRef(value)
        return personaVoiceRefLabel({ id: parsed.voice, sourceId: parsed.source, voice: undefined }, t)
      }
      if (definition.kind === 'boolean') {
        return value === true ? t('workbench.historyYes') : t('workbench.historyNo')
      }
      if (definition.kind === 'birthday') {
        const text = historyBirthdayText(value)
        return text.length > 0 ? text : empty
      }
      if (definition.kind === 'combo') {
        const text = optionDisplayText(
          typeof value === 'string' ? value : '',
          definition.options ?? [],
          t,
        )
        return text.length > 0 ? text : empty
      }
      if (definition.kind === 'relationships') {
        const lines = relationshipsFromPersona(value)
          .filter(item => item.name.length > 0 || item.relation.length > 0)
          .map(item => {
            const alias = item.alias.length > 0 ? ` (${item.alias})` : ''
            const relation = item.relation.length > 0
              ? optionDisplayText(item.relation, RELATIONSHIP_OPTIONS, t)
              : ''
            const detail = item.detail.length > 0 ? `: ${item.detail}` : ''
            return `${item.name}${alias}${relation.length > 0 ? ` — ${relation}` : ''}${detail}`
          })
        return lines.length > 0 ? lines.join('\n') : empty
      }
      if (definition.kind === 'dialogues') {
        const items = dialoguesFromPersona(value)
          .filter(item => item.question.length > 0 || item.answer.length > 0)
        const lines = items.map(item =>
          `${t('workbench.historyDialogueQuestion')}${item.question}\n${t('workbench.historyDialogueAnswer')}${item.answer}`)
        return lines.length > 0 ? lines.join('\n\n') : empty
      }
      if (definition.kind === 'emotion') {
        const lines = []
        if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
          for (const [emotion, labelKey] of EMOTION_OPTIONS) {
            const tiers = value[emotion]
            if (tiers === null || typeof tiers !== 'object' || Array.isArray(tiers)) continue
            for (const [tier, tierLabelKey] of EMOTION_TIER_OPTIONS) {
              const text = tiers[tier]
              if (typeof text === 'string' && text.trim().length > 0) {
                lines.push(`${t(labelKey)} · ${t(tierLabelKey)}: ${text}`)
              }
            }
          }
          if (typeof value.note === 'string' && value.note.trim().length > 0) {
            lines.push(`${t('workbench.emotionFeedbackNoteLabel')}: ${value.note}`)
          }
        }
        return lines.length > 0 ? lines.join('\n') : empty
      }
      if (definition.kind === 'contextGroups') {
        const groups = normalizeContextGroups(value)
        const active = CONTEXT_GROUPS
          .filter(key => groups[key] !== false)
          .map(key => t(`workbench.contextGroup.${key}`))
        return active.length > 0 ? active.join(t('workbench.historyListSeparator')) : empty
      }
      if (typeof value === 'string') return value.length > 0 ? value : empty
      if (typeof value === 'boolean') return value ? t('workbench.historyYes') : t('workbench.historyNo')
      if (value === null || value === undefined) return empty
      try {
        return JSON.stringify(value, null, 2) || empty
      } catch {
        return empty
      }
    }

    function historyDiff(entry, currentDraft, t) {
      const past = historyDraftFromEntry(entry, currentDraft)
      const rows = []
      for (const definition of HISTORY_FIELD_DEFS) {
        const field = definition.field
        if (historyFieldEqual(definition, past[field], currentDraft[field])) continue
        rows.push({
          field,
          label: t(definition.label),
          before: historyFieldDisplay(definition, past[field], t),
          after: historyFieldDisplay(definition, currentDraft[field], t),
        })
      }
      return rows
    }

    function historyTimeText(value) {
      if (typeof value !== 'string') return ''
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return value
      return date.toLocaleString()
    }
