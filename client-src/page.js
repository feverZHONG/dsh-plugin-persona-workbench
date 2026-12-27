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
      const [importPreview, setImportPreview] = useState(null)
      const [previewReplaceConfirm, setPreviewReplaceConfirm] = useState(false)
      const [aiImport, setAiImport] = useState(null)
      const [aiAssist, setAiAssist] = useState(null)
      const [aiModelCatalog, setAiModelCatalog] = useState(() => normalizeAiModelCatalog(null))
      const [aiModelStatus, setAiModelStatus] = useState('loading')
      const [aiModelChoice, setAiModelChoice] = useState(() => readAiModelPreference())
      const [history, setHistory] = useState(null)
      const [historyRevision, setHistoryRevision] = useState(null)
      const [historyRestoreConfirm, setHistoryRestoreConfirm] = useState(false)
      const [aiFilesBusy, setAiFilesBusy] = useState(false)
      const [aiFilesFeedback, setAiFilesFeedback] = useState(null)
      const [avatarSource, setAvatarSource] = useState(null)
      const [avatarError, setAvatarError] = useState(null)
      const confirmCancelRef = useRef(null)
      const deleteButtonRef = useRef(null)
      const fileInputRef = useRef(null)
      const profileInputRef = useRef(null)
      const avatarInputRef = useRef(null)
      const avatarButtonRef = useRef(null)
      const previewTriggerRef = useRef(null)
      const previewPanelRef = useRef(null)
      const focusDeleteAfterCancelRef = useRef(false)
      const aiAbortRef = useRef(null)
      const aiFileInputRef = useRef(null)
      const aiFileReadSeqRef = useRef(0)
      const aiTriggerRef = useRef(null)
      const aiSourceRef = useRef(null)
      const aiAssistAbortRef = useRef(null)
      const aiAssistTriggerRef = useRef(null)
      const aiAssistInstructionRef = useRef(null)
      const aiAssistApplyRef = useRef(null)
      const aiAssistStopRef = useRef(null)
      const aiAssistFocusTriggerRef = useRef(false)
      const historyAbortRef = useRef(null)
      const historyTriggerRef = useRef(null)
      const historyCloseRef = useRef(null)
      const historyOpenRef = useRef(false)
      const aiConfirmRef = useRef(null)
      const aiStopRef = useRef(null)
      const aiFocusTriggerRef = useRef(false)
      const avatarSourceRef = useRef(null)
      avatarSourceRef.current = avatarSource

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
      const aiPanelOpen = aiImport !== null
      const aiPendingActive = aiImport !== null && aiImport.pending !== null
      const aiBusyState = busy === 'ai-import'
      const aiAssistOpen = aiAssist !== null
      const aiAssistPendingActive = aiAssist !== null && aiAssist.pending !== null
      const aiAssistBusyState = busy === 'ai-assist'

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

      useEffect(() => () => {
        aiFileReadSeqRef.current += 1
        const controller = aiAbortRef.current
        aiAbortRef.current = null
        if (controller !== null) controller.abort()
        const assistController = aiAssistAbortRef.current
        aiAssistAbortRef.current = null
        if (assistController !== null) assistController.abort()
        const historyController = historyAbortRef.current
        historyAbortRef.current = null
        if (historyController !== null) historyController.abort()
        const avatarToClose = avatarSourceRef.current
        avatarSourceRef.current = null
        if (avatarToClose !== null) closeAvatarSource(avatarToClose)
      }, [])

      useEffect(() => {
        if (!aiPanelOpen) {
          if (aiFocusTriggerRef.current && aiTriggerRef.current !== null) {
            aiFocusTriggerRef.current = false
            aiTriggerRef.current.focus()
          }
          return
        }
        if (aiPendingActive) {
          if (aiConfirmRef.current !== null) aiConfirmRef.current.focus()
          return
        }
        if (aiBusyState) {
          if (aiStopRef.current !== null) aiStopRef.current.focus()
          return
        }
        if (aiFilesBusy) {
          if (aiStopRef.current !== null) aiStopRef.current.focus()
          return
        }
        if (aiSourceRef.current !== null) aiSourceRef.current.focus()
      }, [aiPanelOpen, aiPendingActive, aiBusyState, aiFilesBusy])

      useEffect(() => {
        if (!aiAssistOpen) {
          if (aiAssistFocusTriggerRef.current && aiAssistTriggerRef.current !== null) {
            aiAssistFocusTriggerRef.current = false
            aiAssistTriggerRef.current.focus()
          }
          return
        }
        if (aiAssistPendingActive) {
          if (aiAssistApplyRef.current !== null) aiAssistApplyRef.current.focus()
          return
        }
        if (aiAssistBusyState) {
          if (aiAssistStopRef.current !== null) aiAssistStopRef.current.focus()
          return
        }
        if (aiAssistInstructionRef.current !== null) aiAssistInstructionRef.current.focus()
      }, [aiAssistOpen, aiAssistPendingActive, aiAssistBusyState])

      useEffect(() => {
        const open = history !== null
        if (open && !historyOpenRef.current) {
          historyOpenRef.current = true
          if (historyCloseRef.current !== null) historyCloseRef.current.focus()
        } else if (!open && historyOpenRef.current) {
          historyOpenRef.current = false
          if (historyTriggerRef.current !== null) historyTriggerRef.current.focus()
        }
      }, [history])

      useEffect(() => {
        if (history === null) return
        if (!creating && selected !== undefined && selected.id === history.personaId) return
        const controller = historyAbortRef.current
        historyAbortRef.current = null
        if (controller !== null) controller.abort()
        setHistory(null)
        setHistoryRevision(null)
        setHistoryRestoreConfirm(false)
      }, [creating, selected, history])

      useEffect(() => {
        setPreviewText(null)
        setPreviewError(null)
      }, [selectedId, creating, draft])

      useEffect(() => {
        if (actionError !== null || notice !== null) setPreviewError(null)
      }, [actionError, notice])

      useEffect(() => {
        setAvatarError(null)
      }, [selectedId, creating])

      useEffect(() => {
        const source = avatarSourceRef.current
        if (source === null) return
        avatarSourceRef.current = null
        setAvatarSource(null)
        closeAvatarSource(source)
      }, [selectedId, creating])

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

      const cancelAvatarCrop = () => {
        const source = avatarSourceRef.current
        avatarSourceRef.current = null
        setAvatarSource(null)
        if (source !== null) closeAvatarSource(source)
        window.requestAnimationFrame(() => {
          if (avatarButtonRef.current !== null) avatarButtonRef.current.focus()
        })
      }

      const applyAvatarCrop = (dataUrl) => {
        const source = avatarSourceRef.current
        avatarSourceRef.current = null
        setAvatarSource(null)
        setAvatarError(null)
        setActionError(null)
        setNotice(null)
        setDraft(current => ({ ...current, avatar: dataUrl }))
        if (source !== null) closeAvatarSource(source)
        window.requestAnimationFrame(() => {
          if (avatarButtonRef.current !== null) avatarButtonRef.current.focus()
        })
      }

      const handleAvatarFile = async (event) => {
        const input = event.target
        const file = input.files && input.files[0]
        input.value = ''
        if (!file || busy !== null) return
        setNotice(null)
        setActionError(null)
        setAvatarError(null)
        setLeaveTarget(null)
        if (!/^image\/(?:png|jpeg|webp|gif)$/.test(file.type)) {
          setAvatarError(errorWithCode('avatar-invalid'))
          return
        }
        if (file.size > AVATAR_INPUT_MAX_BYTES) {
          setAvatarError(errorWithCode('avatar-source-too-large'))
          return
        }
        setBusy('avatar')
        try {
          const source = await loadAvatarSource(file)
          const previous = avatarSourceRef.current
          if (previous !== null) closeAvatarSource(previous)
          avatarSourceRef.current = source
          setAvatarSource(source)
        } catch (error) {
          setAvatarError(error)
        } finally {
          setBusy(null)
        }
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

      const handleProfileFile = async (event) => {
        const input = event.target
        const file = input.files && input.files[0]
        input.value = ''
        if (!file || busy !== null) return
        setActionError(null)
        setNotice(null)
        setLeaveTarget(null)
        const lowerName = file.name.toLowerCase()
        const extension = lowerName.includes('.') ? lowerName.slice(lowerName.lastIndexOf('.') + 1) : ''
        if (!['json', 'md', 'markdown', 'txt', 'png'].includes(extension)) {
          setActionError(errorWithCode('profile-unsupported'))
          return
        }
        if (file.size > MAX_IMPORT_BYTES) {
          setActionError(errorWithCode('profile-too-large'))
          return
        }
        setBusy('import-profile')
        try {
          let result
          let cardSpec = null
          if (extension === 'png') {
            const bytes = new Uint8Array(await file.arrayBuffer())
            const card = await parseCharacterCardPng(bytes)
            const avatarBytes = stripCharacterCardPngChunks(bytes)
            const avatarDataUrl = avatarBytes.length <= AVATAR_STORED_MAX_BYTES ? pngBytesToDataUrl(avatarBytes) : ''
            result = characterCardToImport(card, { avatarDataUrl })
            cardSpec = result.cardSpec
          } else {
            const text = await readProfileFileText(file)
            if (extension === 'json') {
              const card = parseCharacterCardJsonText(text)
              if (card !== null) {
                result = characterCardToImport(card)
                cardSpec = result.cardSpec
              } else {
                result = parseProfileJson(text)
              }
            } else {
              result = parseProfileText(text)
            }
          }
          const included = {}
          const knownFields = new Set(IMPORT_FIELD_DEFS.map(definition => definition.field))
          for (const field of result.filledFields) {
            const property = field === 'tags' ? 'tagsText' : field
            if (knownFields.has(property)) included[property] = true
          }
          if (Object.keys(included).length === 0) throw errorWithCode('profile-invalid')
          const cardCarry = result.cardCarry !== undefined && result.cardCarry !== null ? result.cardCarry : null
          setImportPreview({
            fileName: file.name,
            draft: {
              ...result.draft,
              birthday: result.draft.birthday !== null && typeof result.draft.birthday === 'object'
                ? { ...result.draft.birthday }
                : { year: '', month: '', day: '' },
              dialogues: Array.isArray(result.draft.dialogues) ? result.draft.dialogues.map(item => ({ ...item })) : [],
              emotionFeedback: normalizeEmotionFeedback(result.draft.emotionFeedback),
              relationships: Array.isArray(result.draft.relationships) ? result.draft.relationships.map(item => ({ ...item })) : [],
              cardCarry,
            },
            included,
            cardCarry,
            includeCarry: cardCarry !== null,
            preservedFields: Array.isArray(result.preservedFields) ? result.preservedFields : [],
            preservedBytes: Number.isFinite(result.preservedBytes) ? result.preservedBytes : 0,
            preservationIssue: typeof result.preservationIssue === 'string' ? result.preservationIssue : null,
            cardSpec,
          })
          setPreviewReplaceConfirm(false)
          setConfirmDelete(false)
        } catch (error) {
          setActionError(error && typeof error.code === 'string' ? error : errorWithCode('profile-invalid'))
        } finally {
          setBusy(null)
        }
      }

      const updateImportPreviewField = (field, value) => {
        setImportPreview(current => current === null
          ? current
          : ({ ...current, draft: { ...current.draft, [field]: value } }))
      }

      const toggleImportCarry = () => {
        setImportPreview(current => current === null
          ? current
          : ({
            ...current,
            includeCarry: current.cardCarry !== null && current.cardCarry !== undefined
              ? current.includeCarry !== true
              : false,
          }))
      }

      const updateImportDialogue = (index, key, value) => {
        setImportPreview(current => {
          if (current === null) return current
          return {
            ...current,
            draft: {
              ...current.draft,
              dialogues: current.draft.dialogues.map((item, itemIndex) => itemIndex === index
                ? { ...item, [key]: value }
                : item),
            },
          }
        })
      }

      const addImportDialogue = () => {
        setImportPreview(current => current === null
          ? current
          : ({
            ...current,
            draft: {
              ...current.draft,
              dialogues: [...current.draft.dialogues, { question: '', answer: '' }],
            },
          }))
      }

      const removeImportDialogue = (index) => {
        setImportPreview(current => current === null
          ? current
          : ({
            ...current,
            draft: {
              ...current.draft,
              dialogues: current.draft.dialogues.filter((_, itemIndex) => itemIndex !== index),
            },
          }))
      }

      const toggleImportField = (field) => {
        setImportPreview(current => current === null
          ? current
          : ({
            ...current,
            included: { ...current.included, [field]: !current.included[field] },
          }))
      }

      const cancelImportPreview = () => {
        setImportPreview(null)
        setPreviewReplaceConfirm(false)
      }

      const finishImportPreview = () => {
        if (importPreview === null) return
        const selected = draftFromImportPreview(importPreview)
        const count = Object.values(importPreview.included).filter(Boolean).length
        setCreating(true)
        setSelectedId(null)
        setDraft(selected)
        setBaseRevision(null)
        setImportPreview(null)
        setPreviewReplaceConfirm(false)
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
          setPreviewReplaceConfirm(true)
          return
        }
        finishImportPreview()
      }

      const confirmReplaceImport = () => {
        if (previewReplaceConfirm) finishImportPreview()
      }

      const openAiImport = () => {
        if (busy !== null || pending > 0 || importPreview !== null || aiAssist !== null || history !== null) return
        aiFileReadSeqRef.current += 1
        setAiFilesBusy(false)
        setAiFilesFeedback(null)
        aiFocusTriggerRef.current = false
        setAiImport({
          source: workbenchAiMemory.source,
          error: null,
          pending: null,
          progress: null,
          startedAt: null,
          display: emptyAiDisplay(),
          incomplete: false,
          thinkingOpen: false,
        })
        setActionError(null)
        setNotice(null)
        setLeaveTarget(null)
        setConfirmDelete(false)
        setPreviewText(null)
      }

      const closeAiImport = () => {
        const controller = aiAbortRef.current
        aiAbortRef.current = null
        if (controller !== null) controller.abort()
        if (busy === 'ai-import') setBusy(null)
        aiFileReadSeqRef.current += 1
        setAiFilesBusy(false)
        setAiFilesFeedback(null)
        aiFocusTriggerRef.current = true
        setAiImport(null)
      }

      const stopAiImport = () => {
        const controller = aiAbortRef.current
        aiAbortRef.current = null
        if (controller !== null) controller.abort()
        if (busy === 'ai-import') setBusy(null)
        setAiImport(current => current === null ? current : { ...current, progress: null, startedAt: null, incomplete: true })
      }

      const returnToAiSource = () => {
        setAiImport(current => current === null
          ? current
          : {
            ...current,
            pending: null,
            error: null,
            progress: null,
            startedAt: null,
            display: emptyAiDisplay(),
            incomplete: false,
            thinkingOpen: false,
          })
      }

      const applyAiImportDraft = (parsed) => {
        const count = parsed.filledFields.length
        setCreating(true)
        setSelectedId(null)
        setDraft(parsed.draft)
        setBaseRevision(null)
        setImportPreview(null)
        setPreviewReplaceConfirm(false)
        setAiImport(null)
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
        setAiImport(current => current === null || current.pending !== null
          ? current
          : { ...current, error: null })
        setAiAssist(current => current === null || current.pending !== null
          ? current
          : { ...current, error: null })
      }

      const startAiImport = async () => {
        if (aiImport === null || busy !== null || pending > 0 || aiFilesBusy) return
        const source = aiImport.source.trim()
        if (source.length === 0) {
          setAiImport(current => current === null ? current : { ...current, error: errorWithCode('ai-source-required') })
          return
        }
        setAiFilesFeedback(null)
        const controller = new AbortController()
        aiAbortRef.current = controller
        setBusy('ai-import')
        setAiImport(current => current === null ? current : {
          ...current,
          error: null,
          pending: null,
          progress: emptyAiProgress(),
          startedAt: Date.now(),
          display: emptyAiDisplay(),
          incomplete: false,
          thinkingOpen: false,
        })
        try {
          const response = await aiImportPersona(
            {
              ...buildAiImportPayload(source, t),
              aiModel: aiModelRequestSelection(aiModelChoice),
            },
            {
              onProgress: (progress) => {
                if (aiAbortRef.current !== controller) return
                setAiImport(current => current === null ? current : { ...current, progress })
              },
              onReasoning: (text) => {
                if (aiAbortRef.current !== controller) return
                setAiImport(current => current === null ? current : { ...current, display: appendAiDisplay(current.display, 'reasoning', text) })
              },
              onOutput: (text) => {
                if (aiAbortRef.current !== controller) return
                setAiImport(current => current === null ? current : { ...current, display: appendAiDisplay(current.display, 'rawText', text) })
              },
            },
            controller.signal,
          )
          if (controller.signal.aborted) return
          if (response === null || response === undefined || typeof response.text !== 'string' || response.text.length === 0) {
            throw errorWithCode('ai-invalid-output')
          }
          const parsed = parseAiResponse(response.text, 'ai-empty')
          const issues = aiDraftIssues(parsed.draft, t)
          setAiImport(current => current === null ? current : {
            ...current,
            error: null,
            pending: { ...parsed, issues, display: displayFromAiResult(current.display, response) },
            progress: null,
            startedAt: null,
            incomplete: false,
          })
        } catch (error) {
          if (controller.signal.aborted) return
          setAiImport(current => current === null ? current : {
            ...current,
            error: error && typeof error.code === 'string' ? error : errorWithCode('ai-failed'),
            progress: null,
            startedAt: null,
            incomplete: true,
          })
        } finally {
          if (aiAbortRef.current === controller) {
            aiAbortRef.current = null
            setBusy(null)
          }
        }
      }

      const handleAiFiles = async (event) => {
        const input = event.target
        const files = input.files ? [...input.files] : []
        input.value = ''
        if (files.length === 0 || aiImport === null || busy !== null || pending > 0 || aiFilesBusy) return
        const readId = aiFileReadSeqRef.current + 1
        aiFileReadSeqRef.current = readId
        setAiFilesBusy(true)
        setAiFilesFeedback(null)
        setAiImport(current => current === null ? current : { ...current, error: null })
        try {
          let totalBytes = 0
          for (const file of files) {
            const lowerName = file.name.toLowerCase()
            const extension = lowerName.includes('.') ? lowerName.slice(lowerName.lastIndexOf('.') + 1) : ''
            if (!['json', 'md', 'markdown', 'txt'].includes(extension)) {
              setAiFilesFeedback({
                tone: 'error',
                message: t('workbench.aiImportFileRejected', { file: file.name, reason: t('error.aiFilesUnsupported') }),
              })
              return
            }
            totalBytes += file.size
            if (file.size > MAX_IMPORT_BYTES) {
              setAiFilesFeedback({
                tone: 'error',
                message: t('workbench.aiImportFileRejected', { file: file.name, reason: t('error.profileTooLarge') }),
              })
              return
            }
            if (totalBytes > MAX_IMPORT_BYTES) {
              setAiFilesFeedback({ tone: 'error', message: t('workbench.aiImportFilesTooLarge') })
              return
            }
          }
          const additions = []
          for (const file of files) {
            if (readId !== aiFileReadSeqRef.current) return
            try {
              additions.push(await readProfileFileText(file))
            } catch {
              if (readId !== aiFileReadSeqRef.current) return
              setAiFilesFeedback({
                tone: 'error',
                message: t('workbench.aiImportFileRejected', { file: file.name, reason: t('error.aiFilesUnreadable') }),
              })
              return
            }
          }
          if (readId !== aiFileReadSeqRef.current) return
          const merged = mergeAiImportSource(workbenchAiMemory.source, additions)
          if (merged === null) {
            setAiFilesFeedback({ tone: 'error', message: t('workbench.aiImportFilesEmpty') })
            return
          }
          if (merged.tooLong) {
            setAiFilesFeedback({ tone: 'error', message: t('workbench.aiImportFilesTooLong', { length: merged.source.length, max: AI_SOURCE_MAX }) })
            return
          }
          const names = files.map(file => file.name)
          const fileList = names.length > 5 ? `${names.slice(0, 5).join(', ')} …` : names.join(', ')
          workbenchAiMemory.source = merged.source
          setAiFilesFeedback({
            tone: 'success',
            message: t('workbench.aiImportFilesAdded', {
              count: files.length,
              files: fileList,
              length: merged.source.length,
              max: AI_SOURCE_MAX,
            }),
          })
          setAiImport(current => current === null ? current : { ...current, source: merged.source, error: null })
        } catch {
          if (readId !== aiFileReadSeqRef.current) return
          setAiFilesFeedback({
            tone: 'error',
            message: t('workbench.aiImportFilesFailed'),
          })
        } finally {
          if (readId === aiFileReadSeqRef.current) setAiFilesBusy(false)
        }
      }

      const confirmAiReplace = () => {
        if (aiImport === null || aiImport.pending === null || busy !== null || pending > 0) return
        applyAiImportDraft(aiImport.pending)
      }

      const openAiAssist = () => {
        if (busy !== null || pending > 0 || importPreview !== null || aiImport !== null || aiAssist !== null || history !== null) return
        const blanks = aiAssistBlankFields(draft)
        const fallbackField = AI_ASSIST_DEFS.find(definition => definition.field === 'prompt')?.field
          ?? AI_ASSIST_DEFS[0]?.field
          ?? ''
        setAiAssist({
          scope: blanks.length > 0 ? 'blanks' : 'field',
          field: blanks.length > 0 ? '' : fallbackField,
          instruction: '',
          error: null,
          pending: null,
          progress: null,
          startedAt: null,
          display: emptyAiDisplay(),
          incomplete: false,
          thinkingOpen: false,
        })
        setActionError(null)
        setNotice(null)
        setLeaveTarget(null)
        setConfirmDelete(false)
        setPreviewText(null)
      }

      const closeAiAssist = () => {
        const controller = aiAssistAbortRef.current
        aiAssistAbortRef.current = null
        if (controller !== null) controller.abort()
        if (busy === 'ai-assist') setBusy(null)
        aiAssistFocusTriggerRef.current = true
        setAiAssist(null)
      }

      const stopAiAssist = () => {
        const controller = aiAssistAbortRef.current
        aiAssistAbortRef.current = null
        if (controller !== null) controller.abort()
        if (busy === 'ai-assist') setBusy(null)
        setAiAssist(current => current === null ? current : { ...current, progress: null, startedAt: null, incomplete: true })
      }

      const stopHistory = () => {
        const controller = historyAbortRef.current
        historyAbortRef.current = null
        if (controller !== null) controller.abort()
      }

      const closeHistory = () => {
        stopHistory()
        setHistory(null)
        setHistoryRevision(null)
        setHistoryRestoreConfirm(false)
      }

      const loadHistory = async (personaId) => {
        const controller = new AbortController()
        historyAbortRef.current = controller
        try {
          const payload = await personaHistory(personaId, controller.signal)
          if (historyAbortRef.current !== controller) return
          const entries = Array.isArray(payload.history)
            ? payload.history
              .filter(entry => entry !== null && typeof entry === 'object' && Number.isInteger(entry.revision))
              .sort((left, right) => left.revision - right.revision)
            : []
          setHistory({
            status: 'ready',
            personaId: typeof payload.personaId === 'string' ? payload.personaId : personaId,
            entries,
            error: null,
          })
          setHistoryRevision(entries.length > 0 ? entries[entries.length - 1].revision : null)
        } catch (error) {
          if (controller.signal.aborted) return
          if (historyAbortRef.current !== controller) return
          setHistory({
            status: 'error',
            personaId,
            entries: [],
            error,
          })
        } finally {
          if (historyAbortRef.current === controller) historyAbortRef.current = null
        }
      }

      const openHistory = () => {
        if (creating || selected === undefined || busy !== null || pending > 0) return
        if (importPreview !== null || aiImport !== null || aiAssist !== null || history !== null) return
        stopHistory()
        setActionError(null)
        setNotice(null)
        setLeaveTarget(null)
        setConfirmDelete(false)
        setPreviewText(null)
        setHistoryRestoreConfirm(false)
        setHistoryRevision(null)
        setHistory({
          status: 'loading',
          personaId: selected.id,
          entries: [],
          error: null,
        })
        void loadHistory(selected.id)
      }

      const reloadHistory = () => {
        if (creating || selected === undefined || history === null) return
        if (selected.id !== history.personaId) return
        stopHistory()
        setHistoryRestoreConfirm(false)
        setHistoryRevision(null)
        setHistory({
          ...history,
          status: 'loading',
          entries: [],
          error: null,
        })
        void loadHistory(history.personaId)
      }

      const restoreHistoryEntry = (entry) => {
        if (creating || selected === undefined || history === null) return
        if (selected.id !== history.personaId) return
        setDraft(historyDraftFromEntry(entry, draft))
        setBaseRevision(selected.revision)
        setHistoryRestoreConfirm(false)
        setPreviewText(null)
        closeHistory()
        setNotice(t('workbench.historyRestored', { revision: entry.revision }))
      }

      const returnToAiAssistConfig = () => {
        setAiAssist(current => current === null
          ? current
          : {
            ...current,
            pending: null,
            error: null,
            progress: null,
            startedAt: null,
            display: emptyAiDisplay(),
            incomplete: false,
            thinkingOpen: false,
          })
      }

      const updateAiAssistField = (field, value) => {
        setAiAssist(current => {
          if (current === null || current.pending === null) return current
          return {
            ...current,
            pending: {
              ...current.pending,
              draft: { ...current.pending.draft, [field]: value },
            },
          }
        })
      }

      const updateAiAssistDialogue = (index, key, value) => {
        setAiAssist(current => {
          if (current === null || current.pending === null) return current
          return {
            ...current,
            pending: {
              ...current.pending,
              draft: {
                ...current.pending.draft,
                dialogues: current.pending.draft.dialogues.map((item, itemIndex) => itemIndex === index
                  ? { ...item, [key]: value }
                  : item),
              },
            },
          }
        })
      }

      const addAiAssistDialogue = () => {
        setAiAssist(current => {
          if (current === null || current.pending === null) return current
          return {
            ...current,
            pending: {
              ...current.pending,
              draft: {
                ...current.pending.draft,
                dialogues: [...current.pending.draft.dialogues, { question: '', answer: '' }],
              },
            },
          }
        })
      }

      const removeAiAssistDialogue = (index) => {
        setAiAssist(current => {
          if (current === null || current.pending === null) return current
          return {
            ...current,
            pending: {
              ...current.pending,
              draft: {
                ...current.pending.draft,
                dialogues: current.pending.draft.dialogues.filter((_, itemIndex) => itemIndex !== index),
              },
            },
          }
        })
      }

      const toggleAiAssistField = (field) => {
        setAiAssist(current => {
          if (current === null || current.pending === null) return current
          return {
            ...current,
            pending: {
              ...current.pending,
              included: { ...current.pending.included, [field]: !current.pending.included[field] },
            },
          }
        })
      }

      const applyAiAssist = () => {
        if (aiAssist === null || aiAssist.pending === null || busy !== null || pending > 0) return
        const selectedFields = aiAssist.pending.fields.filter(field => aiAssist.pending.included[field] === true)
        if (selectedFields.length === 0) return
        if (aiFieldLimitIssues(aiAssist.pending.draft, selectedFields, t).length > 0) return
        setDraft(current => mergeAiAssistSelection(current, aiAssist.pending.draft, aiAssist.pending.included))
        aiAssistFocusTriggerRef.current = true
        setAiAssist(null)
        setActionError(null)
        setNotice(t('workbench.aiAssistApplied', { count: selectedFields.length }))
      }

      const startAiAssist = async () => {
        if (aiAssist === null || busy !== null || pending > 0) return
        const targetFields = aiAssist.scope === 'blanks'
          ? aiAssistBlankFields(draft)
          : (aiAssist.field.length > 0 ? [aiAssist.field] : [])
        if (targetFields.length === 0) {
          setAiAssist(current => current === null ? current : { ...current, error: errorWithCode('ai-assist-empty') })
          return
        }
        const payload = buildAiAssistPayload(
          draft,
          targetFields,
          aiAssist.scope === 'blanks' ? 'fill' : 'field',
          aiAssist.instruction,
          t,
        )
        const controller = new AbortController()
        aiAssistAbortRef.current = controller
        setBusy('ai-assist')
        setAiAssist(current => current === null ? current : {
          ...current,
          error: null,
          pending: null,
          progress: emptyAiProgress(),
          startedAt: Date.now(),
          display: emptyAiDisplay(),
          incomplete: false,
          thinkingOpen: false,
        })
        try {
          const response = await aiAssistPersona(
            { ...payload, aiModel: aiModelRequestSelection(aiModelChoice) },
            {
              onProgress: (progress) => {
                if (aiAssistAbortRef.current !== controller) return
                setAiAssist(current => current === null ? current : { ...current, progress })
              },
              onReasoning: (text) => {
                if (aiAssistAbortRef.current !== controller) return
                setAiAssist(current => current === null ? current : { ...current, display: appendAiDisplay(current.display, 'reasoning', text) })
              },
              onOutput: (text) => {
                if (aiAssistAbortRef.current !== controller) return
                setAiAssist(current => current === null ? current : { ...current, display: appendAiDisplay(current.display, 'rawText', text) })
              },
            },
            controller.signal,
          )
          if (controller.signal.aborted) return
          if (response === null || response === undefined || typeof response.text !== 'string' || response.text.length === 0) {
            throw errorWithCode('ai-invalid-output')
          }
          const parsed = parseAiResponse(response.text, 'ai-assist-empty')
          const suggestedFields = targetFields.filter(field => parsed.filledFields.includes(field))
          if (suggestedFields.length === 0) throw errorWithCode('ai-assist-empty')
          const included = {}
          for (const field of suggestedFields) included[field] = aiAssistFieldBlank(draft, field)
          setAiAssist(current => current === null ? current : {
            ...current,
            error: null,
            pending: {
              fields: suggestedFields,
              draft: parsed.draft,
              included,
              display: displayFromAiResult(current.display, response),
            },
            progress: null,
            startedAt: null,
            incomplete: false,
          })
        } catch (error) {
          if (controller.signal.aborted) return
          setAiAssist(current => current === null ? current : {
            ...current,
            error: error && typeof error.code === 'string' ? error : errorWithCode('ai-failed'),
            progress: null,
            startedAt: null,
            incomplete: true,
          })
        } finally {
          if (aiAssistAbortRef.current === controller) {
            aiAssistAbortRef.current = null
            setBusy(null)
          }
        }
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
        setAiFilesFeedback(null)
        setDshLocale(id)
      }
      const header = h('header', { className: 'pw-heading' },
        h('div', { className: 'pw-headingText' },
          h('h1', null, t('workbench.title')),
          h('p', { className: 'pw-subtitle' }, t('workbench.subtitle')),
          h('p', { className: 'pw-hint pw-securityNotice' }, t('workbench.securityNotice'))),
        h('div', { className: 'pw-actions' },
          h('select', {
            className: 'pw-select',
            defaultValue: '',
            disabled: headerDisabled,
            title: t('workbench.templatePick'),
            'aria-label': t('workbench.templatePick'),
            onChange: (event) => {
              const templateId = event.target.value
              event.target.value = ''
              if (templateId !== '') requestTemplate(templateId)
            },
          },
          h('option', { value: '' }, t('workbench.templatePick')),
          TEMPLATES.map(template => h('option', { key: template.id, value: template.id }, template.label(t)))),
          h('button', {
            ref: aiTriggerRef,
            type: 'button',
            className: 'pw-btn pw-btnAccent',
            disabled: headerDisabled,
            title: t('workbench.aiImportTitle'),
            onClick: openAiImport,
          }, t('workbench.aiImport')),
          h('button', {
            type: 'button',
            className: 'pw-btn',
            disabled: headerDisabled,
            title: t('workbench.importProfileTitle'),
            onClick: () => { if (profileInputRef.current !== null) profileInputRef.current.click() },
          }, busy === 'import-profile' ? t('workbench.importProfileBusy') : t('workbench.importProfile')),
          h('button', {
            type: 'button',
            className: 'pw-btn',
            disabled: headerDisabled,
            title: t('workbench.jsonTemplateTitle'),
            onClick: handleJsonTemplateDownload,
          }, t('workbench.jsonTemplate')),
          h('button', {
            type: 'button',
            className: 'pw-btn',
            disabled: headerDisabled,
            title: t('workbench.importTitle'),
            onClick: () => { if (fileInputRef.current !== null) fileInputRef.current.click() },
          }, busy === 'import' ? t('workbench.importing') : t('workbench.import')),
          h('button', {
            type: 'button',
            className: 'pw-btn',
            disabled: headerDisabled || personas.length === 0,
            title: t('workbench.exportTitle'),
            onClick: handleExportJson,
          }, t('workbench.export')),
          h('button', {
            type: 'button',
            className: 'pw-btn pw-btnPrimary',
            disabled: headerDisabled || creating,
            onClick: requestNew,
          }, t('workbench.new')),
          h(LanguageSwitcher, { active: localeState.active, setLocale: changeLocale, t }),
          h('input', {
            ref: profileInputRef,
            type: 'file',
            accept: 'application/json,.json,.md,.markdown,.txt,.png,text/plain,text/markdown,image/png',
            style: { display: 'none' },
            disabled: headerDisabled,
            onChange: (event) => { void handleProfileFile(event) },
          }),
          h('input', {
            ref: fileInputRef,
            type: 'file',
            accept: 'application/json,.json',
            style: { display: 'none' },
            disabled: headerDisabled,
            onChange: (event) => { void handleImportFile(event) },
          })))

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
        const filtering = query.trim().length > 0 || favoritesOnly
        const listChildren = personas.length === 0
          ? h('div', { className: 'pw-empty' },
            h('div', { className: 'pw-emptyMark' }, h(PersonaGlyph, { size: 32 })),
            h('p', { className: 'pw-emptyTitle' }, t('workbench.emptyTitle')),
            h('p', { className: 'pw-emptyText' }, t('workbench.emptyBody')))
          : filteredPersonas.length === 0
            ? h('div', { className: 'pw-empty' },
              h('div', { className: 'pw-emptyMark' }, h(PersonaGlyph, { size: 32 })),
              h('p', { className: 'pw-emptyTitle' }, t('workbench.noMatchTitle')),
              h('p', { className: 'pw-emptyText' }, t('workbench.noMatchBody')))
            : h('div', { className: 'pw-list' }, filteredPersonas.map(persona => {
            const isSelected = !creating && selectedId === persona.id
            const summary = persona.identity.length > 0
              ? persona.identity
              : persona.background.length > 0
                ? persona.background.replace(/\s+/g, ' ').slice(0, 80)
                : persona.prompt.replace(/\s+/g, ' ').slice(0, 80)
            const tags = Array.isArray(persona.tags) ? persona.tags : []
            const tagSummary = tags.slice(0, 3).join(' · ') + (tags.length > 3 ? ' …' : '')
            const count = usage.get(persona.id) || 0
            const labelDuplicated = personaOptionLabel(persona, personas) !== personaOptionLabel(persona)
            return h('button', {
              key: persona.id,
              type: 'button',
              className: isSelected ? 'pw-row pw-rowActive' : 'pw-row',
              'aria-pressed': isSelected,
              disabled: busy !== null || pending > 0 || importPreview !== null || aiImport !== null || aiAssist !== null || history !== null,
              onClick: () => { requestSelect(persona.id) },
            },
            h('span', { className: 'pw-rowTitle', title: personaOptionLabel(persona, personas) },
              typeof persona.avatar === 'string' && persona.avatar.length > 0
                ? h('img', { className: 'pw-rowAvatarInline', src: persona.avatar, alt: '', 'aria-hidden': true })
                : null,
              persona.favorite === true ? h('span', { className: 'pw-rowStar', 'aria-hidden': true }, '★ ') : null,
              persona.name),
            typeof persona.origin === 'string' && persona.origin.length > 0
              ? h('span', { className: 'pw-rowOrigin', title: persona.origin }, t('workbench.originRow', { origin: persona.origin }))
              : null,
            labelDuplicated
              ? h('span', { className: 'pw-rowId', title: persona.id }, `#${persona.id.slice(0, 8)}`)
              : null,
            h('span', { className: 'pw-rowMeta', title: summary }, summary),
            tags.length > 0 ? h('span', { className: 'pw-rowTags', title: tags.join(', ') }, tagSummary) : null,
            count > 0 ? h('span', { className: 'pw-rowUsage' }, t('workbench.usage', { count })) : null)
          }))

        const listTools = personas.length > 0
          ? h('div', { className: 'pw-listTools' },
            h('input', {
              className: 'pw-input',
              type: 'search',
              value: query,
              placeholder: t('workbench.searchPlaceholder'),
              'aria-label': t('workbench.searchPlaceholder'),
              onChange: (event) => { setQuery(event.target.value) },
            }),
            h('label', { className: 'pw-check' },
              h('input', {
                type: 'checkbox',
                checked: favoritesOnly,
                onChange: (event) => { setFavoritesOnly(event.target.checked) },
              }),
              h('span', null, t('workbench.favoritesOnly'))))
          : null

        const listPane = h('section', { className: 'pw-card pw-listPane', 'aria-label': t('workbench.listTitle') },
          h('div', { className: 'pw-listHeader' },
            h('h2', null, t('workbench.listTitle')),
            h('span', { className: 'pw-count' }, filtering
              ? t('workbench.listCountFiltered', { shown: filteredPersonas.length, total: personas.length })
              : t('workbench.listCount', { count: personas.length }))),
          listTools,
          listChildren)

        let editor
        if (aiImport !== null) {
          const aiBusy = busy === 'ai-import'
          const aiBlocked = busy !== null || pending > 0 || aiFilesBusy
          const aiPending = aiImport.pending
          const aiSourceEmpty = aiImport.source.trim().length === 0
          const aiDisplay = aiImport.display !== null && typeof aiImport.display === 'object'
            ? aiImport.display
            : emptyAiDisplay()
          const aiPendingDisplay = aiPending !== null && aiPending.display !== null
            && typeof aiPending.display === 'object'
            ? aiPending.display
            : emptyAiDisplay()
          editor = h('section', {
            className: 'pw-card pw-editor',
            'aria-label': t('workbench.aiImportTitle'),
            'aria-busy': aiBusy,
            onKeyDown: (event) => {
              if (event.key !== 'Escape') return
              event.stopPropagation()
              if (aiBusy) stopAiImport()
              else if (aiPending !== null) returnToAiSource()
              else closeAiImport()
            },
          },
            h('div', { className: 'pw-editorHeader' },
              h('div', { className: 'pw-aiTitle' },
                h('span', { className: 'pw-aiMark', 'aria-hidden': true }, 'AI'),
                h('h2', null, t('workbench.aiImportTitle')))),
            h('p', { id: 'pw-ai-hint', className: 'pw-hint' }, t('workbench.aiImportHint')),
            h('div', { className: 'pw-callout', role: 'note' },
              h('p', null, t('workbench.aiImportPrivacy'))),
                aiPending === null
                  ? h('div', { className: 'pw-aiBody' },
                    h(AiModelPicker, {
                      catalog: aiModelCatalog,
                      status: aiModelStatus,
                      choice: aiModelChoice,
                      disabled: aiBlocked,
                      onChoose: chooseAiModel,
                      t,
                    }),
                    h('div', { className: 'pw-field' },
                  h('label', { htmlFor: 'pw-ai-source' },
                    h('span', null, t('workbench.aiImportSourceLabel')),
                    h('span', { className: 'pw-counter' }, `${aiImport.source.length}/${AI_SOURCE_MAX}`)),
                  h(AutoTextarea, {
                    id: 'pw-ai-source',
                    className: 'pw-textarea',
                    disabled: aiBlocked,
                    inputRef: aiSourceRef,
                    'aria-describedby': 'pw-ai-hint',
                    value: aiImport.source,
                    maxLength: AI_SOURCE_MAX,
                    placeholder: t('workbench.aiImportSourcePlaceholder'),
                    onChange: (event) => {
                      const value = event.target.value
                      workbenchAiMemory.source = value
                      setAiFilesFeedback(null)
                      setAiImport(current => current === null
                        ? current
                        : { ...current, source: value, error: null })
                    },
                  })),
                aiBusy && aiImport.progress !== null
                  ? h(AiGenerationProgress, { progress: aiImport.progress, startedAt: aiImport.startedAt, t })
                  : null,
                h(AiResponsePanels, {
                  reasoning: aiDisplay.reasoning,
                  rawText: aiDisplay.rawText,
                  reasoningTruncated: aiDisplay.reasoningTruncated === true,
                  outputTruncated: aiDisplay.outputTruncated === true,
                  incomplete: aiImport.incomplete === true,
                  streaming: aiBusy,
                  t,
                  thinkingOpen: aiImport.thinkingOpen === true,
                  onThinkingToggle: (open) => setAiImport(current => current === null ? current : { ...current, thinkingOpen: open }),
                }),
                aiFilesBusy
                  ? h('p', { className: 'pw-hint', role: 'status' }, t('workbench.aiImportPickingFiles'))
                  : null,
                aiImport.error !== null
                  ? h('div', { className: 'pw-alert', role: 'alert' }, describeError(aiImport.error, t))
                  : null,
                aiFilesFeedback !== null
                  ? aiFilesFeedback.tone === 'error'
                    ? h('div', { className: 'pw-alert', role: 'alert' }, aiFilesFeedback.message)
                    : h('p', { className: 'pw-hint', role: 'status' }, aiFilesFeedback.message)
                  : null,
                h('div', { className: 'pw-actions' },
                  h('button', {
                    type: 'button',
                    className: 'pw-btn pw-btnPrimary',
                    disabled: aiBlocked || aiSourceEmpty,
                    onClick: () => { void startAiImport() },
                  }, aiBusy ? t('workbench.aiImporting') : t('workbench.aiImportStart')),
                  h('button', {
                    type: 'button',
                    className: 'pw-btn',
                    disabled: aiBlocked,
                    title: t('workbench.aiImportPickFilesTitle'),
                    onClick: () => {
                      if (aiFileInputRef.current !== null) aiFileInputRef.current.click()
                    },
                  }, t('workbench.aiImportPickFiles')),
                  h('input', {
                    ref: aiFileInputRef,
                    type: 'file',
                    multiple: true,
                    accept: 'application/json,.json,.md,.markdown,.txt,text/plain,text/markdown',
                    style: { display: 'none' },
                    disabled: aiBlocked,
                    onChange: (event) => { void handleAiFiles(event) },
                  }),
                  h('button', {
                    ref: aiStopRef,
                    type: 'button',
                    className: 'pw-btn',
                    onClick: aiBusy ? stopAiImport : closeAiImport,
                  }, aiBusy ? t('workbench.aiImportStop') : t('workbench.cancel'))))
              : h('div', { className: 'pw-aiBody' },
                h(AiResponsePanels, {
                  reasoning: aiPendingDisplay.reasoning,
                  rawText: aiPendingDisplay.rawText,
                  reasoningTruncated: aiPendingDisplay.reasoningTruncated === true,
                  outputTruncated: aiPendingDisplay.outputTruncated === true,
                  streaming: false,
                  t,
                  thinkingOpen: aiImport.thinkingOpen === true,
                  onThinkingToggle: (open) => setAiImport(current => current === null ? current : { ...current, thinkingOpen: open }),
                }),
                h('div', { className: 'pw-aiConfirm' },
                  h('p', { className: 'pw-aiLead' }, t('workbench.aiImportPending', { count: aiPending.filledFields.length })),
                  dirty
                    ? h('p', { className: 'pw-hint' }, t('workbench.aiImportDirtyNotice'))
                    : null,
                  Array.isArray(aiPending.issues) && aiPending.issues.length > 0
                    ? h('div', { className: 'pw-aiIssues', role: 'status' },
                      aiPending.issues.map((issue, index) => h('p', { key: index }, issue)))
                    : null,
                  h('div', { className: 'pw-actions' },
                    h('button', {
                      ref: aiConfirmRef,
                      type: 'button',
                      className: 'pw-btn pw-btnPrimary',
                      disabled: aiBlocked,
                      onClick: confirmAiReplace,
                    }, dirty ? t('workbench.aiImportReplace') : t('workbench.aiImportContinue')),
                    h('button', {
                      type: 'button',
                      className: 'pw-btn',
                      onClick: returnToAiSource,
                    }, t('workbench.aiImportBack'))))))
        } else if (importPreview !== null) {
          const previewLocked = busy !== null || pending > 0 || previewReplaceConfirm
          const previewSelectedDraft = draftFromImportPreview(importPreview)
          const selectedCount = Object.values(importPreview.included).filter(included => included === true).length
          const recognizedCount = Object.keys(importPreview.included).length
          const fieldDefinitions = IMPORT_FIELD_DEFS.filter(definition =>
            Object.prototype.hasOwnProperty.call(importPreview.included, definition.field))
          const preservedFields = Array.isArray(importPreview.preservedFields) ? importPreview.preservedFields : []
          const preservationIssue = typeof importPreview.preservationIssue === 'string' ? importPreview.preservationIssue : null
          const carryAvailable = importPreview.cardCarry !== null && importPreview.cardCarry !== undefined
          const carryEnabled = carryAvailable && importPreview.includeCarry === true
          const carryKilobytes = Math.max(1, Math.ceil((Number.isFinite(importPreview.preservedBytes) ? importPreview.preservedBytes : 0) / 1024))
          const missingRequired = IMPORT_FIELD_DEFS
            .filter(definition => definition.required === true
              && (typeof previewSelectedDraft[definition.field] !== 'string'
                || previewSelectedDraft[definition.field].trim().length === 0))
            .map(definition => t(definition.label))
          const applyDisabled = previewLocked || selectedCount === 0

          editor = h('section', {
            className: 'pw-card pw-editor pw-importPreview',
            'aria-label': t('workbench.importPreviewTitle'),
          },
            h('div', { className: 'pw-editorHeader' },
              h('div', null,
                h('h2', null, t('workbench.importPreviewTitle')),
                h('span', { className: 'pw-importPreviewFile' }, t('workbench.importPreviewFile', { name: importPreview.fileName }))),
              h('span', { className: 'pw-importPreviewCount' }, t('workbench.importPreviewCount', { count: recognizedCount, selected: selectedCount }))),
            h('p', { className: 'pw-hint' }, t('workbench.importPreviewHint')),
            h('div', { className: 'pw-callout', role: 'note' },
              h('p', null, t('workbench.importPreviewSecurity'))),
            importPreview.cardSpec !== null && importPreview.cardSpec !== undefined
              ? h('p', { className: 'pw-hint' }, t('workbench.importPreviewCard'))
              : null,
            preservationIssue !== null
              ? h('div', { className: 'pw-callout', role: 'note' },
                h('p', null, t(
                  preservationIssue === 'card-carry-too-large'
                    ? 'workbench.importPreviewCarryTooLarge'
                    : 'workbench.importPreviewCarryInvalid',
                  { fields: preservedFields.join(', ') || '—' },
                )))
              : null,
            carryAvailable
              ? h('div', { className: 'pw-callout', role: 'note' },
                h('p', null, t('workbench.importPreviewPreserved', { fields: preservedFields.join(', ') || '—' })),
                h('label', { className: 'pw-check' },
                  h('input', {
                    type: 'checkbox',
                    checked: carryEnabled,
                    disabled: previewLocked,
                    onChange: toggleImportCarry,
                  }),
                  h('span', null, t('workbench.importPreviewKeepCarry', { kb: carryKilobytes }))),
                carryEnabled ? null : h('p', { className: 'pw-hint' }, t('workbench.importPreviewCarryOff')),
                h('p', { className: 'pw-hint' }, t('workbench.importPreviewCarryMapped')))
              : null,
            missingRequired.length > 0
              ? h('div', { className: 'pw-callout' },
                h('p', null, t('workbench.importPreviewMissing', { fields: missingRequired.join(', ') })))
              : null,
            h('div', { className: 'pw-importFields' },
              fieldDefinitions.map(definition => h(ImportPreviewField, {
                key: definition.field,
                definition,
                draft: importPreview.draft,
                included: importPreview.included[definition.field] === true,
                locked: previewLocked,
                t,
                onToggle: toggleImportField,
                onChange: updateImportPreviewField,
                onDialogueChange: updateImportDialogue,
                onAddDialogue: addImportDialogue,
                onRemoveDialogue: removeImportDialogue,
              }))),
            previewReplaceConfirm
              ? h('div', { className: 'pw-callout', role: 'group', 'aria-label': t('workbench.importPreviewDirty') },
                h('p', null, t('workbench.importPreviewDirty')),
                h('div', { className: 'pw-actions' },
                  h('button', {
                    type: 'button',
                    className: 'pw-btn pw-btnPrimary',
                    disabled: busy !== null || pending > 0,
                    onClick: confirmReplaceImport,
                  }, t('workbench.importPreviewReplace')),
                  h('button', {
                    type: 'button',
                    className: 'pw-btn',
                    disabled: busy !== null || pending > 0,
                    onClick: () => { setPreviewReplaceConfirm(false) },
                  }, t('workbench.importPreviewBack'))))
              : h('div', { className: 'pw-actions' },
                h('button', {
                  type: 'button',
                  className: 'pw-btn pw-btnPrimary',
                  disabled: applyDisabled,
                  onClick: applyImportPreview,
                }, t('workbench.importPreviewApply')),
                h('button', {
                  type: 'button',
                  className: 'pw-btn',
                  disabled: busy !== null || pending > 0,
                  onClick: cancelImportPreview,
                }, t('workbench.importPreviewCancel')))
          )
        } else if (aiAssist !== null) {
          const assistBusy = busy === 'ai-assist'
          const assistBlocked = busy !== null || pending > 0
          const assistPending = aiAssist.pending
          const assistDisplay = aiAssist.display !== null && typeof aiAssist.display === 'object'
            ? aiAssist.display
            : emptyAiDisplay()
          const assistPendingDisplay = assistPending !== null && assistPending.display !== null
            && typeof assistPending.display === 'object'
            ? assistPending.display
            : emptyAiDisplay()
          const assistBlanks = aiAssistBlankFields(draft)
          const assistFallbackField = AI_ASSIST_DEFS.find(definition => definition.field === 'prompt')?.field
            ?? AI_ASSIST_DEFS[0]?.field
            ?? ''
          const assistFieldBlank = aiAssist.field.length > 0 ? aiAssistFieldBlank(draft, aiAssist.field) : false
          const assistSelectedFields = assistPending === null
            ? []
            : assistPending.fields.filter(field => assistPending.included[field] === true)
          const assistIssues = assistPending === null
            ? []
            : aiFieldLimitIssues(assistPending.draft, assistSelectedFields, t)
          const assistApplyDisabled = assistBlocked || assistSelectedFields.length === 0 || assistIssues.length > 0

          editor = h('section', {
            className: 'pw-card pw-editor',
            'aria-label': t('workbench.aiAssistTitle'),
            'aria-busy': assistBusy,
            onKeyDown: (event) => {
              if (event.key !== 'Escape') return
              event.stopPropagation()
              if (assistBusy) stopAiAssist()
              else if (assistPending !== null) returnToAiAssistConfig()
              else closeAiAssist()
            },
          },
            h('div', { className: 'pw-editorHeader' },
              h('div', { className: 'pw-aiTitle' },
                h('span', { className: 'pw-aiMark', 'aria-hidden': true }, 'AI'),
                h('h2', null, t('workbench.aiAssistTitle')))),
            h('p', { className: 'pw-hint' }, t('workbench.aiAssistHint')),
            h('div', { className: 'pw-callout', role: 'note' },
              h('p', null, t('workbench.aiAssistPrivacy'))),
                assistPending === null
                  ? h('div', { className: 'pw-aiBody' },
                    h(AiModelPicker, {
                      catalog: aiModelCatalog,
                      status: aiModelStatus,
                      choice: aiModelChoice,
                      disabled: assistBlocked,
                      onChoose: chooseAiModel,
                      t,
                    }),
                    h('div', { className: 'pw-field' },
                  h('label', { htmlFor: 'pw-ai-assist-scope' },
                    h('span', null, t('workbench.aiAssistScope'))),
                  h('select', {
                    id: 'pw-ai-assist-scope',
                    className: 'pw-input',
                    disabled: assistBlocked,
                    value: aiAssist.scope,
                    onChange: (event) => {
                      const scope = event.target.value === 'field' ? 'field' : 'blanks'
                      setAiAssist(current => current === null ? current : {
                        ...current,
                        scope,
                        field: scope === 'field' && current.field.length === 0 ? assistFallbackField : current.field,
                        error: null,
                        pending: null,
                      })
                    },
                  },
                    h('option', { value: 'blanks' }, t('workbench.aiAssistScopeBlanks', { count: assistBlanks.length })),
                    h('option', { value: 'field' }, t('workbench.aiAssistScopeField')))),
                aiAssist.scope === 'field'
                  ? h('div', { className: 'pw-field' },
                    h('label', { htmlFor: 'pw-ai-assist-field' },
                      h('span', null, t('workbench.aiAssistTargetField'))),
                    h('select', {
                      id: 'pw-ai-assist-field',
                      className: 'pw-input',
                      disabled: assistBlocked,
                      value: aiAssist.field,
                      onChange: (event) => {
                        const field = event.target.value
                        setAiAssist(current => current === null ? current : {
                          ...current,
                          field,
                          error: null,
                          pending: null,
                        })
                      },
                    },
                      AI_ASSIST_DEFS.map(definition => h('option', { key: definition.field, value: definition.field }, t(definition.label)))))
                  : null,
                aiAssist.scope === 'blanks'
                  ? h('p', { className: 'pw-hint' },
                    assistBlanks.length === 0
                      ? t('workbench.aiAssistNoBlanks')
                      : t('workbench.aiAssistBlanksHint'))
                  : aiAssist.field.length === 0
                    ? h('p', { className: 'pw-hint' }, t('workbench.aiAssistNoField'))
                    : h('p', { className: 'pw-hint' },
                      assistFieldBlank
                        ? t('workbench.aiAssistFieldBlankHint')
                        : t('workbench.aiAssistFieldRefineHint')),
                h('div', { className: 'pw-field' },
                  h('label', { htmlFor: 'pw-ai-assist-instruction' },
                    h('span', null, t('workbench.aiAssistInstruction')),
                    h('span', { className: 'pw-counter' }, `${aiAssist.instruction.length}/${AI_ASSIST_INSTRUCTION_MAX}`)),
                  h(AutoTextarea, {
                    id: 'pw-ai-assist-instruction',
                    className: 'pw-textarea',
                    disabled: assistBlocked,
                    inputRef: aiAssistInstructionRef,
                    value: aiAssist.instruction,
                    maxLength: AI_ASSIST_INSTRUCTION_MAX,
                    placeholder: t('workbench.aiAssistInstructionPlaceholder'),
                    onChange: (event) => {
                      const value = event.target.value
                      setAiAssist(current => current === null ? current : {
                        ...current,
                        instruction: value,
                        error: null,
                      })
                    },
                  })),
                assistBusy && aiAssist.progress !== null
                  ? h(AiGenerationProgress, { progress: aiAssist.progress, startedAt: aiAssist.startedAt, t })
                  : null,
                h(AiResponsePanels, {
                  reasoning: assistDisplay.reasoning,
                  rawText: assistDisplay.rawText,
                  reasoningTruncated: assistDisplay.reasoningTruncated === true,
                  outputTruncated: assistDisplay.outputTruncated === true,
                  incomplete: aiAssist.incomplete === true,
                  streaming: assistBusy,
                  t,
                  thinkingOpen: aiAssist.thinkingOpen === true,
                  onThinkingToggle: (open) => setAiAssist(current => current === null ? current : { ...current, thinkingOpen: open }),
                }),
                aiAssist.error !== null
                  ? h('div', { className: 'pw-alert', role: 'alert' }, describeError(aiAssist.error, t))
                  : null,
                h('div', { className: 'pw-actions' },
                  h('button', {
                    type: 'button',
                    className: 'pw-btn pw-btnPrimary',
                    disabled: assistBlocked
                      || (aiAssist.scope === 'field' ? aiAssist.field.length === 0 : assistBlanks.length === 0),
                    onClick: () => { void startAiAssist() },
                  }, assistBusy ? t('workbench.aiAssistGenerating') : t('workbench.aiAssistStart')),
                  h('button', {
                    ref: aiAssistStopRef,
                    type: 'button',
                    className: 'pw-btn',
                    onClick: assistBusy ? stopAiAssist : closeAiAssist,
                  }, assistBusy ? t('workbench.aiAssistStop') : t('workbench.cancel'))))
              : h('div', { className: 'pw-aiBody' },
                h(AiResponsePanels, {
                  reasoning: assistPendingDisplay.reasoning,
                  rawText: assistPendingDisplay.rawText,
                  reasoningTruncated: assistPendingDisplay.reasoningTruncated === true,
                  outputTruncated: assistPendingDisplay.outputTruncated === true,
                  streaming: false,
                  t,
                  thinkingOpen: aiAssist.thinkingOpen === true,
                  onThinkingToggle: (open) => setAiAssist(current => current === null ? current : { ...current, thinkingOpen: open }),
                }),
                h('div', { className: 'pw-aiConfirm' },
                  h('p', { className: 'pw-aiLead' }, t('workbench.aiAssistPending', { count: assistPending.fields.length })),
                  assistPending.fields.some(field => !aiAssistFieldBlank(draft, field))
                    ? h('p', { className: 'pw-hint' }, t('workbench.aiAssistExistingNotice'))
                    : null,
                  assistIssues.length > 0
                    ? h('div', { className: 'pw-aiIssues', role: 'alert' },
                      assistIssues.map((issue, index) => h('p', { key: index }, issue)))
                    : null,
                  h('div', { className: 'pw-importFields' },
                    assistPending.fields.map(field => {
                      const definition = AI_ASSIST_DEFS.find(item => item.field === field)
                      if (definition === undefined) return null
                      return h(ImportPreviewField, {
                        key: field,
                        definition,
                        draft: assistPending.draft,
                        included: assistPending.included[field] === true,
                        locked: assistBlocked,
                        currentText: aiAssistCurrentText(draft, field),
                        t,
                        onToggle: toggleAiAssistField,
                        onChange: updateAiAssistField,
                        onDialogueChange: updateAiAssistDialogue,
                        onAddDialogue: addAiAssistDialogue,
                        onRemoveDialogue: removeAiAssistDialogue,
                      })
                    })),
                  h('p', { className: 'pw-hint' }, t('workbench.aiAssistSelectedCount', {
                    selected: assistSelectedFields.length,
                    total: assistPending.fields.length,
                  })),
                  h('div', { className: 'pw-actions' },
                    h('button', {
                      ref: aiAssistApplyRef,
                      type: 'button',
                      className: 'pw-btn pw-btnPrimary',
                      disabled: assistApplyDisabled,
                      onClick: applyAiAssist,
                    }, t('workbench.aiAssistApply')),
                    h('button', {
                      type: 'button',
                      className: 'pw-btn',
                      disabled: assistBlocked,
                      onClick: returnToAiAssistConfig,
                    }, t('workbench.aiAssistBack')),
                    h('button', {
                      type: 'button',
                      className: 'pw-btn',
                      disabled: assistBlocked,
                      onClick: closeAiAssist,
                    }, t('workbench.cancel')))))
          )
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
            onClose: closeHistory,
            onRetry: reloadHistory,
            onSelect: (revision) => {
              setHistoryRevision(revision)
              setHistoryRestoreConfirm(false)
            },
            onRestore: () => {
              if (selectedHistoryEntry === undefined) return
              if (dirty) {
                setHistoryRestoreConfirm(true)
                return
              }
              restoreHistoryEntry(selectedHistoryEntry)
            },
            onConfirmRestore: () => {
              if (selectedHistoryEntry === undefined) return
              restoreHistoryEntry(selectedHistoryEntry)
            },
            onCancelRestore: () => { setHistoryRestoreConfirm(false) },
          })
        } else if (creating || selected !== undefined) {
          const title = creating ? t('workbench.newTitle') : t('workbench.editTitle')
          const locked = busy !== null || pending > 0
          const requiredFieldsReady = draft.name.trim().length > 0
            && draft.userAddress.trim().length > 0
            && draft.prompt.trim().length > 0
          const canSave = !locked && dirty && requiredFieldsReady
          const canPreview = !locked && requiredFieldsReady
          const draftName = draft.name.trim().toLowerCase()
          const draftOrigin = draft.origin.trim().toLowerCase()
          const duplicateIdentity = draftName.length > 0 && personas.some(persona => {
            if (!creating && selected !== undefined && persona.id === selected.id) return false
            const name = typeof persona.name === 'string' ? persona.name.trim().toLowerCase() : ''
            const origin = typeof persona.origin === 'string' ? persona.origin.trim().toLowerCase() : ''
            return name === draftName && origin === draftOrigin
          })
          const editorChildren = []
          const clearFieldMessages = () => {
            setNotice(null)
            setActionError(null)
            setLeaveTarget(null)
          }

          if (leaveTarget !== null) {
            editorChildren.push(h('div', { key: 'leave', className: 'pw-callout' },
              h('div', null,
                h('strong', null, t('workbench.leaveTitle')),
                h('p', null, t('workbench.leaveBody'))),
              h('div', { className: 'pw-actions' },
                h('button', { type: 'button', className: 'pw-btn pw-btnPrimary', onClick: applyLeave }, t('workbench.leaveDiscard')),
                h('button', { type: 'button', className: 'pw-btn', onClick: () => { setLeaveTarget(null) } }, t('workbench.leaveStay')))))
          }

          if (actionError !== null) {
            editorChildren.push(h('div', { key: 'error', className: 'pw-alert', role: 'alert' }, describeError(actionError, t)))
          }

          if (notice !== null) {
            editorChildren.push(h('div', { key: 'notice', className: 'pw-notice', role: 'status' }, notice))
          }

          if (duplicateIdentity) {
            editorChildren.push(h('div', { key: 'duplicateIdentity', className: 'pw-callout', role: 'status' },
              h('p', null, t('workbench.duplicateIdentity'))))
          }

          const carriedFieldCount = describeCardCarryFields(draft.cardCarry).length
          if (carriedFieldCount > 0) {
            editorChildren.push(h('p', { key: 'cardCarry', className: 'pw-hint' },
              t('workbench.cardCarryHint', { count: carriedFieldCount })))
          }

          const {
            coreFields, profileFields, characterFields, detailFields, relationsFields,
            dialogueFields, guardFields, metaFields, contextFields, optionalFilledCount,
          } = buildEditorFields({
            draft,
            setDraft,
            locked,
            t,
            clearFieldMessages,
            avatarInputRef,
            avatarButtonRef,
            avatarError,
            handleAvatarFile,
            voiceCatalog,
          })
          const contextGroupState = normalizeContextGroups(draft.contextGroups)
          const activeContextGroups = CONTEXT_GROUPS.filter(key => contextGroupState[key] !== false).length

          editorChildren.push(
            h('section', { key: 'coreSection', className: 'pw-section' },
              h('h3', { className: 'pw-sectionTitle' },
                h('span', { className: 'pw-sectionIcon', 'aria-hidden': true }, '🧩'),
                h('span', null, t('workbench.sectionCore'))),
              coreFields),
            h('details', {
              key: 'contextSection',
              className: 'pw-advanced',
              onToggle: () => { window.dispatchEvent(new Event('persona-workbench:resize')) },
            },
              h('summary', { className: 'pw-advancedSummary' },
                h('span', { className: 'pw-chevron', 'aria-hidden': true }, '▸'),
                h('span', { className: 'pw-sectionIcon', 'aria-hidden': true }, '🧭'),
                h('span', null, t('workbench.sectionContext')),
                h('span', { className: 'pw-advancedCount' }, t('workbench.contextGroupsActive', {
                  count: activeContextGroups,
                  total: CONTEXT_GROUPS.length,
                }))),
              h('div', { className: 'pw-advancedBody' }, contextFields)),
            h('details', {
              key: 'advancedSection',
              className: 'pw-advanced',
              onToggle: () => { window.dispatchEvent(new Event('persona-workbench:resize')) },
            },
              h('summary', { className: 'pw-advancedSummary' },
                h('span', { className: 'pw-chevron', 'aria-hidden': true }, '▸'),
                h('span', { className: 'pw-sectionIcon', 'aria-hidden': true }, '⚙️'),
                h('span', null, t('workbench.sectionAdvanced')),
                optionalFilledCount > 0
                  ? h('span', { className: 'pw-advancedCount' }, t('workbench.advancedFilled', { count: optionalFilledCount }))
                  : null),
              h('div', { className: 'pw-advancedBody' },
                h('section', { key: 'profileGroup', className: 'pw-advancedGroup' },
                  h('h4', { className: 'pw-subsectionTitle' },
                    h('span', { className: 'pw-sectionIcon', 'aria-hidden': true }, '👤'),
                    h('span', null, t('workbench.sectionProfile'))),
                  profileFields),
                h('section', { key: 'characterGroup', className: 'pw-advancedGroup' },
                  h('h4', { className: 'pw-subsectionTitle' },
                    h('span', { className: 'pw-sectionIcon', 'aria-hidden': true }, '🧠'),
                    h('span', null, t('workbench.sectionCharacter'))),
                  characterFields),
                h('section', { key: 'detailGroup', className: 'pw-advancedGroup' },
                  h('h4', { className: 'pw-subsectionTitle' },
                    h('span', { className: 'pw-sectionIcon', 'aria-hidden': true }, '📋'),
                    h('span', null, t('workbench.sectionDetails'))),
                  detailFields),
                h('section', { key: 'relationsGroup', className: 'pw-advancedGroup' },
                  h('h4', { className: 'pw-subsectionTitle' },
                    h('span', { className: 'pw-sectionIcon', 'aria-hidden': true }, '🤝'),
                    h('span', null, t('workbench.sectionRelations'))),
                  relationsFields),
                h('section', { key: 'dialogueGroup', className: 'pw-advancedGroup' },
                  h('h4', { className: 'pw-subsectionTitle' },
                    h('span', { className: 'pw-sectionIcon', 'aria-hidden': true }, '💬'),
                    h('span', null, t('workbench.sectionDialogue'))),
                  dialogueFields),
                h('section', { key: 'guardGroup', className: 'pw-advancedGroup' },
                  h('h4', { className: 'pw-subsectionTitle' },
                    h('span', { className: 'pw-sectionIcon', 'aria-hidden': true }, '🚫'),
                    h('span', null, t('workbench.sectionGuards'))),
                  guardFields),
                h('section', { key: 'metaGroup', className: 'pw-advancedGroup' },
                  h('h4', { className: 'pw-subsectionTitle' },
                    h('span', { className: 'pw-sectionIcon', 'aria-hidden': true }, '🏷️'),
                    h('span', null, t('workbench.sectionMeta'))),
                  metaFields))))

          if (previewError !== null) {
            editorChildren.push(h('div', { key: 'previewError', className: 'pw-alert', role: 'alert' }, describeError(previewError, t)))
          }

          if (previewText !== null) {
            const previewUsage = contextUsageSummary(draft, previewText, t)
            const previewListSeparator = t('workbench.previewListSeparator')
            const nearLimitText = previewUsage.nearLimit
              .map(row => `${row.label} ${row.characters}/${row.limit}`)
              .join(previewListSeparator)
            const largestText = previewUsage.largest
              .map(row => `${row.label} ${row.characters}`)
              .join(previewListSeparator)
            editorChildren.push(h('div', {
              key: 'previewPanel',
              ref: previewPanelRef,
              tabIndex: -1,
              className: 'pw-preview',
              role: 'region',
              'aria-label': t('workbench.previewTitle'),
            },
              h('div', { className: 'pw-previewHeader' },
                h('div', { className: 'pw-previewTitle' },
                  h('h3', null, t('workbench.previewTitle')),
                  h('span', { className: 'pw-counter' }, t('workbench.previewUsage', {
                    characters: previewUsage.characters,
                    tokens: previewUsage.tokens,
                    groups: previewUsage.activeGroups,
                    totalGroups: previewUsage.totalGroups,
                  }))),
                h('button', {
                  type: 'button',
                  className: 'pw-link',
                  disabled: locked,
                  onClick: closePreview,
                }, t('workbench.previewClose'))),
              h('p', { className: 'pw-hint' }, t('workbench.previewHint')),
              previewUsage.nearLimit.length > 0
                ? h('div', { className: 'pw-callout' },
                  h('p', null, t('workbench.previewNearLimit', { fields: nearLimitText })))
                : null,
              previewUsage.largest.length > 0
                ? h('p', { className: 'pw-hint' }, t('workbench.previewLargestFields', { fields: largestText }))
                : null,
              h('pre', { className: 'pw-previewBody' }, previewText),
              h('p', { className: 'pw-hint' }, t('workbench.previewTokenHint'))))
          }

          if (confirmDelete && !creating && selected !== undefined) {
            editorChildren.push(h('div', {
              key: 'deleteConfirm',
              className: 'pw-callout',
              role: 'group',
              'aria-label': t('workbench.confirmDelete'),
              onKeyDown: (event) => {
                if (event.key !== 'Escape') return
                event.stopPropagation()
                cancelDelete()
              },
            },
              h('p', null, t('workbench.deleteConfirm', { name: personaOptionLabel(selected, personas) })),
              dirty ? h('p', null, t('workbench.deleteConfirmDirty')) : null,
              h('div', { className: 'pw-actions' },
                h('button', {
                  type: 'button',
                  className: 'pw-btn pw-btnDanger',
                  disabled: locked,
                  onClick: () => { void handleDeleteConfirm() },
                }, busy === 'delete' ? t('workbench.deleting') : t('workbench.confirmDelete')),
                h('button', {
                  ref: confirmCancelRef,
                  type: 'button',
                  className: 'pw-btn',
                  disabled: locked,
                  onClick: cancelDelete,
                }, t('workbench.cancel')))))
          } else {
            const actions = [
              h('button', {
                key: 'save',
                type: 'button',
                className: 'pw-btn pw-btnPrimary',
                disabled: !canSave,
                onClick: () => { void handleSave() },
              }, busy === 'save' ? t('workbench.saving') : t('workbench.save')),
              h('button', {
                key: 'preview',
                type: 'button',
                ref: previewTriggerRef,
                className: 'pw-btn',
                disabled: !canPreview,
                onClick: () => { void handlePreview() },
              }, busy === 'preview' ? t('workbench.previewing') : t('workbench.preview')),
              h('button', {
                key: 'discard',
                type: 'button',
                className: 'pw-btn',
                disabled: locked || (!dirty && !creating),
                onClick: discard,
              }, creating ? t('workbench.cancel') : t('workbench.discard')),
            ]
            if (!creating) {
              actions.push(h('button', {
                key: 'duplicate',
                type: 'button',
                className: 'pw-btn',
                disabled: locked,
                onClick: handleDuplicate,
              }, t('workbench.duplicate')))
              actions.push(h('button', {
                key: 'delete',
                ref: deleteButtonRef,
                type: 'button',
                className: 'pw-btn pw-btnDanger',
                disabled: locked,
                onClick: handleDeleteClick,
              }, busy === 'delete' ? t('workbench.deleting') : t('workbench.delete')))
            }
            editorChildren.push(h('div', { key: 'actions', className: 'pw-actions' }, actions))
          }

          editor = h('section', { className: 'pw-card pw-editor', 'aria-label': title },
            h('div', { className: 'pw-editorHeader' },
              h('h2', null, title),
              h('div', { className: 'pw-editorHeaderMeta' },
                !creating
                  ? h('button', {
                    ref: historyTriggerRef,
                    type: 'button',
                    className: 'pw-btn',
                    disabled: locked,
                    title: t('workbench.historyTitle'),
                    onClick: openHistory,
                  }, t('workbench.history'))
                  : null,
                h('button', {
                  ref: aiAssistTriggerRef,
                  type: 'button',
                  className: 'pw-btn pw-btnAccent',
                  disabled: locked,
                  title: t('workbench.aiAssistTitle'),
                  onClick: openAiAssist,
                }, t('workbench.aiAssist')),
                h('select', {
                  className: 'pw-select',
                  defaultValue: '',
                  disabled: locked || draft.name.trim().length === 0,
                  title: t('workbench.exportCard'),
                  'aria-label': t('workbench.exportCard'),
                  onChange: (event) => {
                    const format = event.target.value
                    event.target.value = ''
                    if (format === 'json' || format === 'png') void handleExportCharacterCard(format)
                  },
                },
                h('option', { value: '' }, t('workbench.exportCard')),
                h('option', { value: 'json' }, t('workbench.exportCardJson')),
                h('option', { value: 'png' }, t('workbench.exportCardPng'))),
                dirty ? h('span', { className: 'pw-dirty' }, t('workbench.dirty')) : null)),
            editorChildren)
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
        h('style', null, CSS),
        h('div', { className: 'pw-scroll' },
          h('div', { className: 'pw-content' }, header, pageMessages, body)))
      return h(React.Fragment, null,
        page,
        avatarSource !== null
          ? h(AvatarCropDialog, { source: avatarSource, t, onCancel: cancelAvatarCrop, onApply: applyAvatarCrop })
          : null)
    }
