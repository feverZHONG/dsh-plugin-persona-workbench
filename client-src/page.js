    function PersonaWorkbenchPage(props) {
      const { usePersonaWorkbench, savePersona, previewPersona, aiImportPersona, aiAssistPersona, auditionChat, aiModels: loadAiModels, personaHistory, importPersonas, deletePersona, retryLoad, refreshPersonas, clearFocusPersona, localeSnapshot, subscribeLocale, setLocale: setDshLocale, t } = props
      const localeState = useSyncExternalStore(subscribeLocale, localeSnapshot, localeSnapshot)
      const state = usePersonaWorkbench(snapshot => snapshot)
      const { status, personas, selections, pending, focusPersonaId } = state
      const [selectedId, setSelectedId] = useState(workbenchDraftMemory.selectedId)
      const [creating, setCreating] = useState(workbenchDraftMemory.creating)
      const [draft, setDraft] = useState(workbenchDraftMemory.draft)
      const [baseRevision, setBaseRevision] = useState(workbenchDraftMemory.baseRevision)
      const [leaveTarget, setLeaveTarget] = useState(null)
      const [confirmDelete, setConfirmDelete] = useState(false)
      const [busy, setBusy] = useState(null)
      const [actionError, setActionError] = useState(null)
      const [notice, setNotice] = useState(null)
      const [previewText, setPreviewText] = useState(null)
      const [previewError, setPreviewError] = useState(null)
      const [query, setQuery] = useState('')
      const [favoritesOnly, setFavoritesOnly] = useState(false)
      const voiceCatalog = usePersonaVoiceCatalog()
      const [aiModelCatalog, setAiModelCatalog] = useState(() => normalizeAiModelCatalog(null))
      const [aiModelStatus, setAiModelStatus] = useState('loading')
      const [aiModelChoice, setAiModelChoice] = useState(() => readAiModelPreference())
      const confirmCancelRef = useRef(null)
      const deleteButtonRef = useRef(null)
      const fileInputRef = useRef(null)
      const profileInputRef = useRef(null)
      const previewTriggerRef = useRef(null)
      const previewPanelRef = useRef(null)
      const focusDeleteAfterCancelRef = useRef(false)

      const selected = creating || selectedId === null
        ? undefined
        : personas.find(persona => persona.id === selectedId)
      const baseline = creating || selected === undefined
        ? EMPTY_DRAFT
        : draftFromPersona(selected)
      const dirty = !sameDraft(draft, baseline)
      const dirtyRef = useRef(false)
      dirtyRef.current = dirty
      const lastBaselineRef = useRef(workbenchDraftMemory.dirty === false ? draft : baseline)
      const avatarFlow = useAvatarCropFlow({
        busy, setBusy, selectedId, creating, setNotice, setActionError, setLeaveTarget,
      })
      const avatarSource = avatarFlow.source
      const avatarError = avatarFlow.error
      const avatarInputRef = avatarFlow.inputRef
      const avatarButtonRef = avatarFlow.buttonRef
      const handleAvatarFile = avatarFlow.handleFile
      const selectedPersonaId = creating || selected === undefined ? null : selected.id
      const historyFlow = useHistoryFlow({ personaHistory, selectedPersonaId })
      const history = historyFlow.history
      const historyRevision = historyFlow.revision
      const historyRestoreConfirm = historyFlow.restoreConfirm
      const historyTriggerRef = historyFlow.triggerRef
      const historyCloseRef = historyFlow.closeRef
      const importPreviewFlow = useImportPreviewFlow({
        busy, setBusy, setActionError, setNotice, setLeaveTarget, setConfirmDelete,
      })
      const importPreview = importPreviewFlow.state
      const previewReplaceConfirm = importPreviewFlow.replaceConfirm
      const aiImportFlow = useAiImportFlow({ t, busy, setBusy, pending, aiModelChoice, aiImportPersona })
      const aiImport = aiImportFlow.state
      const aiTriggerRef = aiImportFlow.refs.triggerRef
      const aiAssistFlow = useAiAssistFlow({ t, busy, setBusy, pending, draft, aiModelChoice, aiAssistPersona })
      const aiAssist = aiAssistFlow.state
      const aiAssistTriggerRef = aiAssistFlow.refs.triggerRef

      useEffect(() => {
        const controller = new AbortController()
        loadAiModels(controller.signal).then((catalog) => {
          if (controller.signal.aborted) return
          const normalized = normalizeAiModelCatalog(catalog)
          setAiModelCatalog(normalized)
          setAiModelStatus('ready')
          // A catalog snapshot may be empty while the model service is
          // starting or temporarily unavailable. Keep the saved explicit
          // choice; only the user choosing the default clears it.
        }).catch(() => {
          if (!controller.signal.aborted) setAiModelStatus('error')
        })
        return () => controller.abort()
      }, [loadAiModels])

      // Keep unsaved work across main-panel navigation; the plugin-level unload guard
      // below the component also protects this remembered draft.
      useEffect(() => {
        workbenchDraftMemory.selectedId = selectedId
        workbenchDraftMemory.creating = creating
        workbenchDraftMemory.draft = draft
        workbenchDraftMemory.baseRevision = baseRevision
        workbenchDraftMemory.dirty = dirty
      }, [selectedId, creating, draft, baseRevision, dirty])

      useEffect(() => {
        setPreviewText(null)
        setPreviewError(null)
      }, [selectedId, creating, draft])

      useEffect(() => {
        if (actionError !== null || notice !== null) setPreviewError(null)
      }, [actionError, notice])

      const usage = useMemo(() => {
        const counts = new Map()
        for (const personaId of Object.values(selections)) {
          counts.set(personaId, (counts.get(personaId) || 0) + 1)
        }
        return counts
      }, [selections])

      const filteredPersonas = useMemo(() => {
        const needle = query.trim().toLowerCase()
        return personas.filter(persona => {
          if (favoritesOnly && persona.favorite !== true) return false
          if (needle.length === 0) return true
          const tags = Array.isArray(persona.tags) ? persona.tags : []
          const dialogues = Array.isArray(persona.dialogues) ? persona.dialogues : []
          const relationships = Array.isArray(persona.relationships) ? persona.relationships : []
          const birthday = persona.birthday !== null && typeof persona.birthday === 'object' ? persona.birthday : {}
          const birthdayText = birthday.year
            ? `${birthday.year}-${birthday.month}-${birthday.day}`
            : birthday.month
              ? `${birthday.month}-${birthday.day}`
              : ''
          return [
            persona.name,
            persona.origin,
            persona.userAddress,
            persona.selfAddress,
            persona.identity,
            persona.gender,
            optionDisplayText(persona.gender, GENDER_OPTIONS, t),
            persona.species,
            persona.title,
            persona.aliases,
            persona.appearance,
            persona.relationship,
            optionDisplayText(persona.relationship, RELATIONSHIP_OPTIONS, t),
            birthdayText,
            persona.personalitySurface,
            persona.personalityCore,
            persona.abilities,
            persona.weaknesses,
            persona.likes,
            persona.dislikes,
            persona.background,
            persona.speechStyle,
            persona.catchphrases,
            ...emotionFeedbackValues(persona.emotionFeedback),
            ...relationships.flatMap(item => [item.name, item.alias, item.relation, item.detail]),
            ...dialogues.flatMap(item => [item.question, item.answer]),
            persona.voice,
            persona.prompt,
            ...tags,
          ]
            .join('\n')
            .toLowerCase()
            .includes(needle)
        })
      }, [personas, query, favoritesOnly, t])

      // Keep the selected persona draft in sync with edits made in another tab
      // or from the toolbar, unless the draft differs from its previous baseline.
      useEffect(() => {
        const currentBaseline = creating || selected === undefined ? EMPTY_DRAFT : draftFromPersona(selected)
        const resolved = resolveDraftBaseline(draft, currentBaseline, lastBaselineRef.current)
        lastBaselineRef.current = resolved.baseline
        if (creating || selected === undefined || !resolved.clean) return
        const next = draftFromPersona(selected)
        if (!sameDraft(draft, next)) setDraft(next)
        if (baseRevision !== selected.revision) setBaseRevision(selected.revision)
        lastBaselineRef.current = next
        workbenchDraftMemory.dirty = false
      }, [creating, selected, draft, baseRevision])

      // A toolbar action may ask the workbench to open the persona selected in
      // that session. An unsaved draft always wins over that navigation intent.
      useEffect(() => {
        if (status !== 'ready' || focusPersonaId === null) return
        clearFocusPersona()
        if (!creating && focusPersonaId === selectedId) return
        if (dirtyRef.current) {
          setNotice(t('workbench.focusKeptDraft'))
          return
        }
        const persona = personas.find(candidate => candidate.id === focusPersonaId)
        if (persona !== undefined) openPersona(persona.id)
      }, [status, focusPersonaId, personas])

      // Select the first persona once the list is ready and nothing is being edited.
      useEffect(() => {
        if (status !== 'ready' || creating || selectedId !== null || personas.length === 0) return
        if (dirtyRef.current || focusPersonaId !== null) return
        const first = personas[0]
        setSelectedId(first.id)
        setDraft(draftFromPersona(first))
        setBaseRevision(first.revision)
      }, [status, creating, selectedId, personas, focusPersonaId])

      // Drop a selection whose persona disappeared; the effect above then selects the next one.
      useEffect(() => {
        if (status !== 'ready' || creating || selectedId === null || selected !== undefined) return
        if (dirtyRef.current) {
          // The persona was deleted elsewhere while this editor held edits:
          // keep the draft as a new persona instead of silently discarding it.
          setCreating(true)
          setSelectedId(null)
          setBaseRevision(null)
          setConfirmDelete(false)
          setNotice(t('workbench.draftRecovered'))
          return
        }
        setSelectedId(null)
        setDraft(EMPTY_DRAFT)
        setBaseRevision(null)
        setConfirmDelete(false)
      }, [status, creating, selectedId, selected, t])

      useEffect(() => {
        if (confirmDelete) {
          if (confirmCancelRef.current !== null) confirmCancelRef.current.focus()
          return
        }
        if (!focusDeleteAfterCancelRef.current) return
        focusDeleteAfterCancelRef.current = false
        if (deleteButtonRef.current !== null) deleteButtonRef.current.focus()
      }, [confirmDelete])

      useEffect(() => {
        if (notice === null) return
        const timer = window.setTimeout(() => { setNotice(null) }, 5000)
        return () => { window.clearTimeout(timer) }
      }, [notice])

      const openPersona = (id) => {
        const persona = personas.find(candidate => candidate.id === id)
        if (persona === undefined) return
        setCreating(false)
        setSelectedId(persona.id)
        setDraft(draftFromPersona(persona))
        setBaseRevision(persona.revision)
        setLeaveTarget(null)
        setConfirmDelete(false)
        setActionError(null)
        setNotice(null)
      }

      const openNew = () => {
        setCreating(true)
        setSelectedId(null)
        setDraft(EMPTY_DRAFT)
        setBaseRevision(null)
        setLeaveTarget(null)
        setConfirmDelete(false)
        setActionError(null)
        setNotice(null)
        setQuery('')
        setFavoritesOnly(false)
      }

      const openTemplate = (templateId) => {
        const template = TEMPLATES.find(candidate => candidate.id === templateId)
        if (template === undefined) return
        openNew()
        setDraft({ ...EMPTY_DRAFT, ...template.draft(t) })
        setNotice(t('workbench.templateApplied', { name: template.label(t) }))
      }

      const requestNew = () => {
        if (creating || busy !== null) return
        if (dirty) {
          setLeaveTarget({ kind: 'new' })
          setConfirmDelete(false)
          return
        }
        openNew()
      }

      const requestTemplate = (templateId) => {
        if (busy !== null) return
        if (dirty) {
          setLeaveTarget({ kind: 'template', templateId })
          setConfirmDelete(false)
          return
        }
        openTemplate(templateId)
      }

      const requestSelect = (id) => {
        if (busy !== null) return
        if (!creating && id === selectedId) return
        if (dirty) {
          setLeaveTarget({ kind: 'select', id })
          setConfirmDelete(false)
          return
        }
        openPersona(id)
      }

      const applyLeave = () => {
        const target = leaveTarget
        if (target === null) return
        if (target.kind === 'new') openNew()
        else if (target.kind === 'template') openTemplate(target.templateId)
        else openPersona(target.id)
      }

      const discard = () => {
        setLeaveTarget(null)
        setActionError(null)
        setNotice(null)
        if (creating) {
          setCreating(false)
          setSelectedId(null)
          setDraft(EMPTY_DRAFT)
          setBaseRevision(null)
          return
        }
        if (selected !== undefined) {
          setDraft(draftFromPersona(selected))
          setBaseRevision(selected.revision)
        }
      }

      const handleSave = async () => {
        if (busy !== null) return
        if (selectedId !== null && selected === undefined) {
          setActionError(errorWithCode('persona-not-found'))
          return
        }
        const name = draft.name.trim()
        const userAddress = draft.userAddress.trim()
        const selfAddress = draft.selfAddress.trim()
        const identity = draft.identity.trim()
        const prompt = draft.prompt.trim()
        const validationIssue = validateDraft(draft)
        if (validationIssue !== null) {
          setActionError(errorWithCode(validationIssue))
          return
        }
        const tags = parseTagsText(draft.tagsText)
        if (tags.length > LIMITS.tagCount) {
          setActionError(errorWithCode('tags-too-many'))
          return
        }
        if (tags.some(tag => tag.length > LIMITS.tagLength)) {
          setActionError(errorWithCode('tag-too-long'))
          return
        }
        setBusy('save')
        setLeaveTarget(null)
        setActionError(null)
        setNotice(null)
        try {
          const payload = await savePersona({
            id: selectedId === null ? undefined : selectedId,
            expectedRevision: baseRevision === null ? undefined : baseRevision,
            name,
            origin: draft.origin.trim(),
            userAddress,
            selfAddress,
            identity,
            species: draft.species.trim(),
            title: draft.title.trim(),
            aliases: draft.aliases.trim(),
            appearance: draft.appearance.trim(),
            relationship: draft.relationship,
            birthday: draft.birthday,
            personalitySurface: draft.personalitySurface.trim(),
            personalityCore: draft.personalityCore.trim(),
            abilities: draft.abilities.trim(),
            weaknesses: draft.weaknesses.trim(),
            likes: draft.likes.trim(),
            dislikes: draft.dislikes.trim(),
            background: draft.background.trim(),
            speechStyle: draft.speechStyle.trim(),
            catchphrases: draft.catchphrases.trim(),
            emotionFeedback: draft.emotionFeedback,
            relationships: draft.relationships,
            blockEmoji: draft.blockEmoji,
            blockTime: draft.blockTime,
            avatar: draft.avatar,
            gender: draft.gender,
            voice: draft.voice,
            dialogues: draft.dialogues,
            tags,
            favorite: draft.favorite,
            contextGroups: draft.contextGroups,
            prompt,
            cardCarry: draft.cardCarry === null || draft.cardCarry === undefined ? null : draft.cardCarry,
          })
          const savedId = typeof payload.savedPersonaId === 'string' ? payload.savedPersonaId : selectedId
          const saved = savedId === null
            ? undefined
            : payload.personas.find(persona => persona.id === savedId)
          if (saved === undefined) {
            setActionError(errorWithCode('generic'))
            return
          }
          const savedDraft = draftFromPersona(saved)
          setCreating(false)
          setSelectedId(saved.id)
          setDraft(savedDraft)
          setBaseRevision(saved.revision)
          workbenchDraftMemory.selectedId = saved.id
          workbenchDraftMemory.creating = false
          workbenchDraftMemory.draft = savedDraft
          workbenchDraftMemory.baseRevision = saved.revision
          workbenchDraftMemory.dirty = false
          setNotice(t('workbench.saved', { name: personaOptionLabel(saved, payload.personas) }))
        } catch (error) {
          if (error && error.code === 'conflict') await refreshPersonas()
          setActionError(error)
        } finally {
          setBusy(null)
        }
      }

      const handlePreview = async () => {
        if (busy !== null) return
        const name = draft.name.trim()
        const userAddress = draft.userAddress.trim()
        const selfAddress = draft.selfAddress.trim()
        const identity = draft.identity.trim()
        const prompt = draft.prompt.trim()
        const validationIssue = validateDraft(draft)
        setPreviewError(null)
        setActionError(null)
        setNotice(null)
        if (validationIssue !== null) {
          setPreviewError(errorWithCode(validationIssue))
          return
        }
        setPreviewText(null)
        setBusy('preview')
        try {
          const payload = await previewPersona({
            name,
            origin: draft.origin.trim(),
            userAddress,
            selfAddress,
            identity,
            species: draft.species.trim(),
            title: draft.title.trim(),
            aliases: draft.aliases.trim(),
            appearance: draft.appearance.trim(),
            relationship: draft.relationship,
            birthday: draft.birthday,
            personalitySurface: draft.personalitySurface.trim(),
            personalityCore: draft.personalityCore.trim(),
            abilities: draft.abilities.trim(),
            weaknesses: draft.weaknesses.trim(),
            likes: draft.likes.trim(),
            dislikes: draft.dislikes.trim(),
            background: draft.background.trim(),
            speechStyle: draft.speechStyle.trim(),
            catchphrases: draft.catchphrases.trim(),
            emotionFeedback: draft.emotionFeedback,
            relationships: draft.relationships,
            blockEmoji: draft.blockEmoji,
            blockTime: draft.blockTime,
            gender: draft.gender,
            voice: draft.voice,
            dialogues: draft.dialogues,
            contextGroups: draft.contextGroups,
            prompt,
          })
          if (typeof payload.text !== 'string') {
            setPreviewError(errorWithCode('generic'))
            return
          }
          setPreviewText(payload.text)
          window.requestAnimationFrame(() => {
            if (previewPanelRef.current !== null) previewPanelRef.current.focus()
          })
        } catch (error) {
          setPreviewError(error)
        } finally {
          setBusy(null)
        }
      }

      const closePreview = () => {
        setPreviewText(null)
        setPreviewError(null)
        window.requestAnimationFrame(() => {
          if (previewTriggerRef.current !== null) previewTriggerRef.current.focus()
        })
      }

      const applyAvatarCrop = (dataUrl) => {
        setActionError(null)
        setNotice(null)
        setDraft(current => ({ ...current, avatar: dataUrl }))
        avatarFlow.finish()
      }

      const handleImportFile = async (event) => {
        const input = event.target
        const file = input.files && input.files[0]
        input.value = ''
        if (!file || busy !== null) return
        setActionError(null)
        setNotice(null)
        if (file.size > MAX_IMPORT_BYTES) {
          setActionError(errorWithCode('payload-too-large'))
          return
        }
        setBusy('import')
        try {
          let payload
          try {
            const text = (await file.text()).replace(/^\uFEFF/, '')
            payload = JSON.parse(text)
          } catch {
            setActionError(errorWithCode('import-invalid-json'))
            return
          }
          if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
            setActionError(errorWithCode('invalid-import'))
            return
          }
          const result = await importPersonas(payload)
          const count = Number.isInteger(result.importedCount) ? result.importedCount : 0
          const skipped = Array.isArray(result.skippedNames) ? result.skippedNames.length : 0
          setNotice(t('workbench.imported', { count, skipped }))
        } catch (error) {
          setActionError(error)
        } finally {
          setBusy(null)
        }
      }

      const finishImportPreview = () => {
        if (importPreview === null) return
        const selected = draftFromImportPreview(importPreview)
        const count = Object.values(importPreview.included).filter(Boolean).length
        setCreating(true)
        setSelectedId(null)
        setDraft(selected)
        setBaseRevision(null)
        importPreviewFlow.close()
        setLeaveTarget(null)
        setConfirmDelete(false)
        setActionError(null)
        setQuery('')
        setFavoritesOnly(false)
        setNotice(t('workbench.profileImported', { count }))
      }

      const applyImportPreview = () => {
        if (importPreview === null || busy !== null || pending > 0) return
        if (Object.values(importPreview.included).every(included => included !== true)) return
        if (dirty) {
          importPreviewFlow.setReplaceConfirm(true)
          return
        }
        finishImportPreview()
      }

      const confirmReplaceImport = () => {
        if (previewReplaceConfirm) finishImportPreview()
      }

      const openAiImport = () => {
        if (busy !== null || pending > 0 || importPreview !== null || aiAssist !== null || history !== null) return
        aiImportFlow.open()
        setActionError(null)
        setNotice(null)
        setLeaveTarget(null)
        setConfirmDelete(false)
        setPreviewText(null)
      }

      const applyAiImportDraft = (parsed) => {
        const count = parsed.filledFields.length
        setCreating(true)
        setSelectedId(null)
        setDraft(parsed.draft)
        setBaseRevision(null)
        importPreviewFlow.close()
        aiImportFlow.dismiss()
        setLeaveTarget(null)
        setConfirmDelete(false)
        setActionError(null)
        setQuery('')
        setFavoritesOnly(false)
        setNotice(t('workbench.aiImported', { count }))
        window.setTimeout(() => {
          const nameField = document.getElementById('pw-name')
          if (nameField !== null) nameField.focus()
        }, 0)
      }

      const chooseAiModel = (next) => {
        const normalized = normalizeAiModelRef(next)
        setAiModelChoice(normalized)
        writeAiModelPreference(normalized)
        aiImportFlow.clearError()
        aiAssistFlow.clearError()
      }

      const confirmAiReplace = () => {
        if (aiImport === null || aiImport.pending === null || busy !== null || pending > 0) return
        applyAiImportDraft(aiImport.pending)
      }

      const openAiAssist = () => {
        if (busy !== null || pending > 0 || importPreview !== null || aiImport !== null || aiAssist !== null || history !== null) return
        aiAssistFlow.open()
        setActionError(null)
        setNotice(null)
        setLeaveTarget(null)
        setConfirmDelete(false)
        setPreviewText(null)
      }

      const openHistory = () => {
        if (creating || selected === undefined || busy !== null || pending > 0) return
        if (importPreview !== null || aiImport !== null || aiAssist !== null || history !== null) return
        setActionError(null)
        setNotice(null)
        setLeaveTarget(null)
        setConfirmDelete(false)
        setPreviewText(null)
        historyFlow.open(selected.id)
      }

      const restoreHistoryEntry = (entry) => {
        if (creating || selected === undefined || history === null) return
        if (selected.id !== history.personaId) return
        setDraft(historyDraftFromEntry(entry, draft))
        setBaseRevision(selected.revision)
        setPreviewText(null)
        historyFlow.close()
        setNotice(t('workbench.historyRestored', { revision: entry.revision }))
      }

      const applyAiAssist = () => {
        if (aiAssist === null || aiAssist.pending === null || busy !== null || pending > 0) return
        const selectedFields = aiAssist.pending.fields.filter(field => aiAssist.pending.included[field] === true)
        if (selectedFields.length === 0) return
        if (aiFieldLimitIssues(aiAssist.pending.draft, selectedFields, t).length > 0) return
        setDraft(current => mergeAiAssistSelection(current, aiAssist.pending.draft, aiAssist.pending.included))
        aiAssistFlow.finish()
        setActionError(null)
        setNotice(t('workbench.aiAssistApplied', { count: selectedFields.length }))
      }

      const downloadBlob = (blob, fileName) => {
        const url = URL.createObjectURL(blob)
        const anchor = document.createElement('a')
        anchor.href = url
        anchor.download = fileName
        document.body.appendChild(anchor)
        anchor.click()
        anchor.remove()
        window.setTimeout(() => URL.revokeObjectURL(url), 0)
      }

      const handleJsonTemplateDownload = () => {
        if (busy !== null) return
        const blob = new Blob([`${JSON.stringify(buildPersonaJsonTemplateDocument(t), null, 2)}\n`], { type: 'application/json' })
        downloadBlob(blob, 'persona-workbench-template.json')
        setActionError(null)
        setNotice(t('workbench.jsonTemplateDownloaded'))
      }

      const handleExportJson = () => {
        if (personas.length === 0 || busy !== null || pending > 0) return
        const payload = {
          format: EXPORT_FORMAT,
          version: EXPORT_VERSION,
          exportedAt: new Date().toISOString(),
          personas: personas.map(persona => ({
            name: persona.name,
            origin: persona.origin,
            userAddress: persona.userAddress,
            selfAddress: persona.selfAddress,
            identity: persona.identity,
            species: persona.species,
            title: persona.title,
            aliases: persona.aliases,
            appearance: persona.appearance,
            relationship: persona.relationship,
            birthday: persona.birthday,
            personalitySurface: persona.personalitySurface,
            personalityCore: persona.personalityCore,
            abilities: persona.abilities,
            weaknesses: persona.weaknesses,
            likes: persona.likes,
            dislikes: persona.dislikes,
            background: persona.background,
            speechStyle: persona.speechStyle,
            catchphrases: persona.catchphrases,
            emotionFeedback: persona.emotionFeedback,
            relationships: Array.isArray(persona.relationships) ? persona.relationships : [],
            blockEmoji: persona.blockEmoji === true,
            blockTime: persona.blockTime === true,
            avatar: persona.avatar,
            gender: persona.gender,
            voice: persona.voice,
            dialogues: Array.isArray(persona.dialogues) ? persona.dialogues : [],
            tags: Array.isArray(persona.tags) ? persona.tags : [],
            favorite: persona.favorite === true,
            contextGroups: normalizeContextGroups(persona.contextGroups),
            prompt: persona.prompt,
            cardCarry: persona.cardCarry === null || persona.cardCarry === undefined ? null : persona.cardCarry,
          })),
        }
        const blob = new Blob([`${JSON.stringify(payload, null, 2)}\n`], { type: 'application/json' })
        const stamp = new Date().toISOString().replace(/[:.]/g, '-')
        downloadBlob(blob, `persona-workbench-${stamp}.json`)
        setActionError(null)
        setNotice(t('workbench.exported', { count: personas.length }))
      }

      const createCharacterCardPngBytes = async (sourceDraft) => {
        const avatarPng = dataUrlPngBytes(sourceDraft.avatar)
        if (avatarPng !== null) return avatarPng
        const canvas = document.createElement('canvas')
        const context = canvas.getContext('2d')
        if (context === null) throw errorWithCode('generic')
        let drawn = false
        if (typeof sourceDraft.avatar === 'string' && sourceDraft.avatar.length > 0) {
          const image = new Image()
          try {
            await new Promise((resolve, reject) => {
              image.onload = resolve
              image.onerror = () => reject(errorWithCode('avatar-invalid'))
              image.src = sourceDraft.avatar
            })
            const maxDimension = 1024
            const scale = Math.min(1, maxDimension / Math.max(1, image.naturalWidth, image.naturalHeight))
            canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
            canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
            context.drawImage(image, 0, 0, canvas.width, canvas.height)
            drawn = true
          } catch {
            drawn = false
          }
        }
        if (!drawn) {
          canvas.width = 400
          canvas.height = 600
          context.fillStyle = '#1f2937'
          context.fillRect(0, 0, canvas.width, canvas.height)
          const name = typeof sourceDraft.name === 'string' ? sourceDraft.name.trim() : ''
          const initial = Array.from(name)[0] ?? '?'
          context.fillStyle = '#e5e7eb'
          context.textAlign = 'center'
          context.textBaseline = 'middle'
          context.font = 'bold 160px sans-serif'
          context.fillText(initial.toUpperCase(), canvas.width / 2, canvas.height * 0.46)
          context.font = '28px sans-serif'
          context.fillStyle = '#9ca3af'
          context.fillText(name.slice(0, 24), canvas.width / 2, canvas.height * 0.7)
        }
        const blob = await new Promise((resolve, reject) => {
          canvas.toBlob(result => {
            if (result === null) reject(errorWithCode('generic'))
            else resolve(result)
          }, 'image/png')
        })
        return new Uint8Array(await blob.arrayBuffer())
      }

      const handleExportCharacterCard = async (format) => {
        if (busy !== null || pending > 0) return
        const name = draft.name.trim()
        if (name.length === 0) {
          setActionError(errorWithCode('name-required'))
          return
        }
        setBusy('card-export')
        setActionError(null)
        setNotice(null)
        try {
          if (format === 'png') {
            const card = buildCharacterCard(draft, { includeAvatar: false })
            const baseBytes = await createCharacterCardPngBytes(draft)
            const pngBytes = insertCharacterCardPngText(baseBytes, card)
            downloadBlob(new Blob([pngBytes], { type: 'image/png' }), characterCardFileName(name, 'png'))
          } else {
            const card = buildCharacterCard(draft, { includeAvatar: true })
            downloadBlob(
              new Blob([`${JSON.stringify(card, null, 2)}\n`], { type: 'application/json' }),
              characterCardFileName(name, 'json'),
            )
          }
          setNotice(t('workbench.exportedCard'))
        } catch (error) {
          setActionError(error && typeof error.code === 'string' ? error : errorWithCode('generic'))
        } finally {
          setBusy(null)
        }
      }

      const handleDuplicate = () => {
        if (busy !== null || pending > 0 || creating || selected === undefined) return
        const baseName = draft.name.trim().length > 0 ? draft.name.trim() : selected.name
        const name = uniqueCopyName(baseName, personas, t('workbench.copySuffix'))
        setCreating(true)
        setSelectedId(null)
        setBaseRevision(null)
        setConfirmDelete(false)
        setLeaveTarget(null)
        setActionError(null)
        setQuery('')
        setFavoritesOnly(false)
        setDraft({
          ...draft,
          name,
          birthday: { ...draft.birthday },
          emotionFeedback: normalizeEmotionFeedback(draft.emotionFeedback),
          dialogues: draft.dialogues.map(item => ({ ...item })),
          relationships: draft.relationships.map(item => ({ ...item })),
        })
        setNotice(t('workbench.duplicatedDraft', { name }))
      }

      const handleDeleteClick = () => {
        if (selected === undefined || busy !== null) return
        setLeaveTarget(null)
        setActionError(null)
        setNotice(null)
        setConfirmDelete(true)
      }

      const handleDeleteConfirm = async () => {
        if (selected === undefined || busy !== null) return
        const name = personaOptionLabel(selected, personas)
        setBusy('delete')
        setActionError(null)
        setNotice(null)
        try {
          const payload = await deletePersona(selected.id)
          setConfirmDelete(false)
          if (payload.personas.length === 0) {
            setCreating(false)
            setSelectedId(null)
            setDraft(EMPTY_DRAFT)
            setBaseRevision(null)
            workbenchDraftMemory.selectedId = null
            workbenchDraftMemory.creating = false
            workbenchDraftMemory.draft = { ...EMPTY_DRAFT }
            workbenchDraftMemory.baseRevision = null
            workbenchDraftMemory.dirty = false
          } else {
            const next = payload.personas[0]
            const nextDraft = draftFromPersona(next)
            setCreating(false)
            setSelectedId(next.id)
            setDraft(nextDraft)
            setBaseRevision(next.revision)
            workbenchDraftMemory.selectedId = next.id
            workbenchDraftMemory.creating = false
            workbenchDraftMemory.draft = nextDraft
            workbenchDraftMemory.baseRevision = next.revision
            workbenchDraftMemory.dirty = false
          }
          setNotice(t('workbench.deleted', { name }))
        } catch (error) {
          setActionError(error)
        } finally {
          setBusy(null)
        }
      }

      const cancelDelete = () => {
        focusDeleteAfterCancelRef.current = true
        setConfirmDelete(false)
      }

      const headerDisabled = status !== 'ready' || busy !== null || pending > 0 || importPreview !== null || aiImport !== null || aiAssist !== null || history !== null
      const changeLocale = (id) => {
        setNotice(null)
        aiImportFlow.clearFilesFeedback()
        setDshLocale(id)
      }
      const header = h(PersonaHeader, {
        t,
        localeActive: localeState.active,
        headerDisabled,
        creating,
        busy,
        personaCount: personas.length,
        refs: { aiTriggerRef, profileInputRef, fileInputRef },
        actions: {
          onTemplate: requestTemplate,
          onAiImport: openAiImport,
          onTemplateDownload: handleJsonTemplateDownload,
          onProfileFile: importPreviewFlow.handleFile,
          onJsonImport: handleImportFile,
          onExportJson: handleExportJson,
          onNew: requestNew,
          onChangeLocale: changeLocale,
        },
      })

      let body
      if (status === 'loading' || status === 'error') {
        body = h('section', { className: 'pw-card pw-placeholder', role: status === 'error' ? 'alert' : 'status' },
          h('h2', null, status === 'loading' ? t('workbench.loading') : t('workbench.loadError')),
          status === 'error' ? h('p', null, describeError(state.error, t)) : null,
          status === 'error' ? h('button', {
            type: 'button',
            className: 'pw-btn',
            onClick: () => { void retryLoad() },
          }, t('workbench.retry')) : null)
      } else {
        const listPane = h(PersonaListPane, {
          t,
          personas,
          filteredPersonas,
          query,
          favoritesOnly,
          usage,
          selectedId,
          creating,
          rowDisabled: busy !== null || pending > 0 || importPreview !== null || aiImport !== null || aiAssist !== null || history !== null,
          actions: {
            onSelect: requestSelect,
            onQueryChange: setQuery,
            onFavoritesChange: setFavoritesOnly,
          },
        })

        let editor
        if (aiImport !== null) {
          editor = h(AiImportPanel, {
            t,
            state: aiImport,
            filesBusy: aiImportFlow.filesBusy,
            filesFeedback: aiImportFlow.filesFeedback,
            busy,
            pending,
            dirty,
            model: { catalog: aiModelCatalog, status: aiModelStatus, choice: aiModelChoice },
            refs: aiImportFlow.refs,
            actions: {
              onChooseModel: chooseAiModel,
              onStart: aiImportFlow.start,
              onStop: aiImportFlow.stop,
              onCancel: aiImportFlow.close,
              onReturnToSource: aiImportFlow.returnToSource,
              onHandleFiles: aiImportFlow.handleFiles,
              onConfirmReplace: confirmAiReplace,
              onThinkingToggle: aiImportFlow.setThinkingOpen,
              onUpdateSource: aiImportFlow.updateSource,
            },
          })
        } else if (importPreview !== null) {
          editor = h(ImportPreviewPanel, {
            t,
            preview: importPreview,
            replaceConfirm: previewReplaceConfirm,
            busy,
            pending,
            actions: {
              onToggleCarry: importPreviewFlow.toggleCarry,
              onUpdateField: importPreviewFlow.updateField,
              onToggleField: importPreviewFlow.toggleField,
              onUpdateDialogue: importPreviewFlow.updateDialogue,
              onAddDialogue: importPreviewFlow.addDialogue,
              onRemoveDialogue: importPreviewFlow.removeDialogue,
              onApply: applyImportPreview,
              onCancel: importPreviewFlow.close,
              onConfirmReplace: confirmReplaceImport,
              onBackFromReplace: () => { importPreviewFlow.setReplaceConfirm(false) },
            },
          })
        } else if (aiAssist !== null) {
          editor = h(AiAssistPanel, {
            t,
            state: aiAssist,
            busy,
            pending,
            draft,
            model: { catalog: aiModelCatalog, status: aiModelStatus, choice: aiModelChoice },
            refs: aiAssistFlow.refs,
            actions: {
              onChooseModel: chooseAiModel,
              onScopeChange: aiAssistFlow.updateScope,
              onTargetFieldChange: aiAssistFlow.updateTargetField,
              onInstructionChange: aiAssistFlow.updateInstruction,
              onStart: aiAssistFlow.start,
              onStop: aiAssistFlow.stop,
              onCancel: aiAssistFlow.close,
              onReturnToConfig: aiAssistFlow.returnToConfig,
              onApply: applyAiAssist,
              onTogglePendingField: aiAssistFlow.toggleField,
              onUpdatePendingField: aiAssistFlow.updateField,
              onUpdateDialogue: aiAssistFlow.updateDialogue,
              onAddDialogue: aiAssistFlow.addDialogue,
              onRemoveDialogue: aiAssistFlow.removeDialogue,
              onThinkingToggle: aiAssistFlow.setThinkingOpen,
            },
          })
        } else if (history !== null && !creating && selected !== undefined && selected.id === history.personaId) {
          const historyEntries = Array.isArray(history.entries) ? history.entries : []
          const selectedHistoryEntry = historyRevision === null
            ? undefined
            : historyEntries.find(entry => entry.revision === historyRevision)
          const historyRows = history.status === 'ready' && selectedHistoryEntry !== undefined
            ? historyDiff(selectedHistoryEntry, baseline, t)
            : []
          editor = h(PersonaHistoryPanel, {
            history,
            entries: historyEntries,
            selectedEntry: selectedHistoryEntry,
            diffs: historyRows,
            currentRevision: selected.revision,
            currentUpdatedAt: selected.updatedAt,
            dirty,
            restoreConfirm: historyRestoreConfirm,
            t,
            closeRef: historyCloseRef,
            onClose: historyFlow.close,
            onRetry: historyFlow.reload,
            onSelect: (revision) => { historyFlow.selectRevision(revision) },
            onRestore: () => {
              if (selectedHistoryEntry === undefined) return
              if (dirty) {
                historyFlow.setRestoreConfirm(true)
                return
              }
              restoreHistoryEntry(selectedHistoryEntry)
            },
            onConfirmRestore: () => {
              if (selectedHistoryEntry === undefined) return
              restoreHistoryEntry(selectedHistoryEntry)
            },
            onCancelRestore: () => { historyFlow.setRestoreConfirm(false) },
          })
        } else if (creating || selected !== undefined) {
          editor = h(PersonaEditorPanel, {
            t,
            view: {
              creating, selected, personas, draft, setDraft, busy, pending, dirty,
              leaveTarget, actionError, notice, previewText, previewError, confirmDelete,
              avatarError, handleAvatarFile, voiceCatalog,
            },
            refs: {
              historyTriggerRef, aiAssistTriggerRef, confirmCancelRef, deleteButtonRef,
              previewTriggerRef, previewPanelRef, avatarInputRef, avatarButtonRef,
            },
            actions: {
              onApplyLeave: applyLeave,
              onClearLeave: () => { setLeaveTarget(null) },
              onClearMessages: () => { setNotice(null); setActionError(null); setLeaveTarget(null) },
              onSave: handleSave,
              onPreview: handlePreview,
              onClosePreview: closePreview,
              onDiscard: discard,
              onDuplicate: handleDuplicate,
              onDeleteClick: handleDeleteClick,
              onDeleteConfirm: handleDeleteConfirm,
              onCancelDelete: cancelDelete,
              onOpenHistory: openHistory,
              onOpenAiAssist: openAiAssist,
              onExportCharacterCard: handleExportCharacterCard,
            },
          })
        } else {
          editor = personas.length === 0
            ? h('section', { className: 'pw-card pw-placeholder' },
              h('div', { className: 'pw-placeholderIcon' }, h(PersonaGlyph, { size: 56 })),
              h('h2', null, t('workbench.emptyTitle')),
              h('p', null, t('workbench.emptyBody')),
              h('div', { className: 'pw-placeholderActions' },
                h('button', {
                  type: 'button',
                  className: 'pw-btn pw-btnPrimary',
                  disabled: busy !== null || pending > 0,
                  onClick: requestNew,
                }, t('workbench.new')),
                h('button', {
                  type: 'button',
                  className: 'pw-btn pw-btnAccent',
                  disabled: busy !== null || pending > 0,
                  onClick: openAiImport,
                }, t('workbench.aiImport'))))
            : h('section', { className: 'pw-card pw-placeholder' },
              h('div', { className: 'pw-placeholderIcon' }, h(PersonaGlyph, { size: 56 })),
              h('h2', null, t('workbench.emptySelect')),
              h('p', null, t('workbench.emptySelectBody')))
        }

        body = h('div', { className: 'pw-grid' },
          listPane,
          editor,
          h(AuditionPanel, {
            draft,
            t,
            aiModelCatalog,
            aiModelStatus,
            aiModelChoice,
            onChooseAiModel: chooseAiModel,
            runAudition: auditionChat,
          }))
      }

      const pageMessages = !creating && selected === undefined && (actionError !== null || notice !== null)
        ? h('div', { className: 'pw-pageMessages' },
          actionError !== null ? h('div', { key: 'pageError', className: 'pw-alert', role: 'alert' }, describeError(actionError, t)) : null,
          notice !== null ? h('div', { key: 'pageNotice', className: 'pw-notice', role: 'status' }, notice) : null)
        : null
      const page = h('div', { className: 'pw-page' },
        h('div', { className: 'pw-scroll' },
          h('div', { className: 'pw-content' }, header, pageMessages, body)))
      return h(React.Fragment, null,
        page,
        avatarSource !== null
          ? h(AvatarCropDialog, { source: avatarSource, t, onCancel: avatarFlow.cancel, onApply: applyAvatarCrop })
          : null)
    }
