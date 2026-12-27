    function useImportPreviewFlow(props) {
      const { busy, setBusy, setActionError, setNotice, setLeaveTarget, setConfirmDelete } = props
      const [importPreview, setImportPreview] = useState(null)
      const [previewReplaceConfirm, setPreviewReplaceConfirm] = useState(false)

      const handleFile = async (event) => {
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

      const updateField = (field, value) => {
        setImportPreview(current => current === null
          ? current
          : ({ ...current, draft: { ...current.draft, [field]: value } }))
      }

      const toggleCarry = () => {
        setImportPreview(current => current === null
          ? current
          : ({
            ...current,
            includeCarry: current.cardCarry !== null && current.cardCarry !== undefined
              ? current.includeCarry !== true
              : false,
          }))
      }

      const updateDialogue = (index, key, value) => {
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

      const addDialogue = () => {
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

      const removeDialogue = (index) => {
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

      const toggleField = (field) => {
        setImportPreview(current => current === null
          ? current
          : ({
            ...current,
            included: { ...current.included, [field]: !current.included[field] },
          }))
      }

      const close = () => {
        setImportPreview(null)
        setPreviewReplaceConfirm(false)
      }

      return {
        state: importPreview,
        replaceConfirm: previewReplaceConfirm,
        setReplaceConfirm: setPreviewReplaceConfirm,
        handleFile,
        updateField,
        toggleCarry,
        updateDialogue,
        addDialogue,
        removeDialogue,
        toggleField,
        close,
      }
    }

    function ImportPreviewPanel(props) {
      const { t, preview, replaceConfirm, busy, pending, actions } = props
      const previewLocked = busy !== null || pending > 0 || replaceConfirm
      const previewSelectedDraft = draftFromImportPreview(preview)
      const selectedCount = Object.values(preview.included).filter(included => included === true).length
      const recognizedCount = Object.keys(preview.included).length
      const fieldDefinitions = IMPORT_FIELD_DEFS.filter(definition =>
        Object.prototype.hasOwnProperty.call(preview.included, definition.field))
      const preservedFields = Array.isArray(preview.preservedFields) ? preview.preservedFields : []
      const preservationIssue = typeof preview.preservationIssue === 'string' ? preview.preservationIssue : null
      const carryAvailable = preview.cardCarry !== null && preview.cardCarry !== undefined
      const carryEnabled = carryAvailable && preview.includeCarry === true
      const carryKilobytes = Math.max(1, Math.ceil((Number.isFinite(preview.preservedBytes) ? preview.preservedBytes : 0) / 1024))
      const missingRequired = IMPORT_FIELD_DEFS
        .filter(definition => definition.required === true
          && (typeof previewSelectedDraft[definition.field] !== 'string'
            || previewSelectedDraft[definition.field].trim().length === 0))
        .map(definition => t(definition.label))
      const applyDisabled = previewLocked || selectedCount === 0

      return h('section', {
        className: 'pw-card pw-editor pw-importPreview',
        'aria-label': t('workbench.importPreviewTitle'),
      },
        h('div', { className: 'pw-editorHeader' },
          h('div', null,
            h('h2', null, t('workbench.importPreviewTitle')),
            h('span', { className: 'pw-importPreviewFile' }, t('workbench.importPreviewFile', { name: preview.fileName }))),
          h('span', { className: 'pw-importPreviewCount' }, t('workbench.importPreviewCount', { count: recognizedCount, selected: selectedCount }))),
        h('p', { className: 'pw-hint' }, t('workbench.importPreviewHint')),
        h('div', { className: 'pw-callout', role: 'note' },
          h('p', null, t('workbench.importPreviewSecurity'))),
        preview.cardSpec !== null && preview.cardSpec !== undefined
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
                onChange: actions.onToggleCarry,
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
            draft: preview.draft,
            included: preview.included[definition.field] === true,
            locked: previewLocked,
            t,
            onToggle: actions.onToggleField,
            onChange: actions.onUpdateField,
            onDialogueChange: actions.onUpdateDialogue,
            onAddDialogue: actions.onAddDialogue,
            onRemoveDialogue: actions.onRemoveDialogue,
          }))),
        replaceConfirm
          ? h('div', { className: 'pw-callout', role: 'group', 'aria-label': t('workbench.importPreviewDirty') },
            h('p', null, t('workbench.importPreviewDirty')),
            h('div', { className: 'pw-actions' },
              h('button', {
                type: 'button',
                className: 'pw-btn pw-btnPrimary',
                disabled: busy !== null || pending > 0,
                onClick: actions.onConfirmReplace,
              }, t('workbench.importPreviewReplace')),
              h('button', {
                type: 'button',
                className: 'pw-btn',
                disabled: busy !== null || pending > 0,
                onClick: actions.onBackFromReplace,
              }, t('workbench.importPreviewBack'))))
          : h('div', { className: 'pw-actions' },
            h('button', {
              type: 'button',
              className: 'pw-btn pw-btnPrimary',
              disabled: applyDisabled,
              onClick: actions.onApply,
            }, t('workbench.importPreviewApply')),
            h('button', {
              type: 'button',
              className: 'pw-btn',
              disabled: busy !== null || pending > 0,
              onClick: actions.onCancel,
            }, t('workbench.importPreviewCancel')))
      )
    }
