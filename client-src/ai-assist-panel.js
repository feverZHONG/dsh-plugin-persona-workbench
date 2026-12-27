    function useAiAssistFlow(props) {
      const { t, busy, setBusy, pending, draft, aiModelChoice, aiAssistPersona } = props
      const [aiAssist, setAiAssist] = useState(null)
      const aiAssistAbortRef = useRef(null)
      const aiAssistTriggerRef = useRef(null)
      const aiAssistInstructionRef = useRef(null)
      const aiAssistApplyRef = useRef(null)
      const aiAssistStopRef = useRef(null)
      const aiAssistFocusTriggerRef = useRef(false)

      const open = () => {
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
      }

      const close = () => {
        const controller = aiAssistAbortRef.current
        aiAssistAbortRef.current = null
        if (controller !== null) controller.abort()
        if (busy === 'ai-assist') setBusy(null)
        aiAssistFocusTriggerRef.current = true
        setAiAssist(null)
      }

      const finish = () => {
        aiAssistFocusTriggerRef.current = true
        setAiAssist(null)
      }

      const stop = () => {
        const controller = aiAssistAbortRef.current
        aiAssistAbortRef.current = null
        if (controller !== null) controller.abort()
        if (busy === 'ai-assist') setBusy(null)
        setAiAssist(current => current === null ? current : { ...current, progress: null, startedAt: null, incomplete: true })
      }

      const returnToConfig = () => {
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

      const updateScope = (scope) => {
        const next = scope === 'field' ? 'field' : 'blanks'
        const fallbackField = AI_ASSIST_DEFS.find(definition => definition.field === 'prompt')?.field
          ?? AI_ASSIST_DEFS[0]?.field
          ?? ''
        setAiAssist(current => current === null ? current : {
          ...current,
          scope: next,
          field: next === 'field' && current.field.length === 0 ? fallbackField : current.field,
          error: null,
          pending: null,
        })
      }

      const updateTargetField = (field) => {
        setAiAssist(current => current === null ? current : {
          ...current,
          field,
          error: null,
          pending: null,
        })
      }

      const updateInstruction = (value) => {
        setAiAssist(current => current === null ? current : {
          ...current,
          instruction: value,
          error: null,
        })
      }

      const updateField = (field, value) => {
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

      const updateDialogue = (index, key, value) => {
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

      const addDialogue = () => {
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

      const removeDialogue = (index) => {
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

      const toggleField = (field) => {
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

      const setThinkingOpen = (open) => {
        setAiAssist(current => current === null ? current : { ...current, thinkingOpen: open })
      }

      const clearError = () => {
        setAiAssist(current => current === null || current.pending !== null
          ? current
          : { ...current, error: null })
      }

      const start = async () => {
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

      const assistOpen = aiAssist !== null
      const assistPendingActive = aiAssist !== null && aiAssist.pending !== null
      const assistBusyState = busy === 'ai-assist'

      useEffect(() => {
        if (!assistOpen) {
          if (aiAssistFocusTriggerRef.current && aiAssistTriggerRef.current !== null) {
            aiAssistFocusTriggerRef.current = false
            aiAssistTriggerRef.current.focus()
          }
          return
        }
        if (assistPendingActive) {
          if (aiAssistApplyRef.current !== null) aiAssistApplyRef.current.focus()
          return
        }
        if (assistBusyState) {
          if (aiAssistStopRef.current !== null) aiAssistStopRef.current.focus()
          return
        }
        if (aiAssistInstructionRef.current !== null) aiAssistInstructionRef.current.focus()
      }, [assistOpen, assistPendingActive, assistBusyState])

      useEffect(() => () => {
        const controller = aiAssistAbortRef.current
        aiAssistAbortRef.current = null
        if (controller !== null) controller.abort()
      }, [])

      return {
        state: aiAssist,
        refs: {
          triggerRef: aiAssistTriggerRef,
          instructionRef: aiAssistInstructionRef,
          applyRef: aiAssistApplyRef,
          stopRef: aiAssistStopRef,
        },
        open,
        close,
        finish,
        stop,
        returnToConfig,
        start,
        updateScope,
        updateTargetField,
        updateInstruction,
        updateField,
        updateDialogue,
        addDialogue,
        removeDialogue,
        toggleField,
        setThinkingOpen,
        clearError,
      }
    }

    function AiAssistPanel(props) {
      const { t, state, busy, pending, draft, model, refs, actions } = props
      const aiAssist = state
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
      const assistFieldBlank = aiAssist.field.length > 0 ? aiAssistFieldBlank(draft, aiAssist.field) : false
      const assistSelectedFields = assistPending === null
        ? []
        : assistPending.fields.filter(field => assistPending.included[field] === true)
      const assistIssues = assistPending === null
        ? []
        : aiFieldLimitIssues(assistPending.draft, assistSelectedFields, t)
      const assistApplyDisabled = assistBlocked || assistSelectedFields.length === 0 || assistIssues.length > 0
      return h('section', {
        className: 'pw-card pw-editor',
        'aria-label': t('workbench.aiAssistTitle'),
        'aria-busy': assistBusy,
        onKeyDown: (event) => {
          if (event.key !== 'Escape') return
          event.stopPropagation()
          if (assistBusy) actions.onStop()
          else if (assistPending !== null) actions.onReturnToConfig()
          else actions.onCancel()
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
              catalog: model.catalog,
              status: model.status,
              choice: model.choice,
              disabled: assistBlocked,
              onChoose: actions.onChooseModel,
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
                onChange: (event) => { actions.onScopeChange(event.target.value) },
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
                  onChange: (event) => { actions.onTargetFieldChange(event.target.value) },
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
                inputRef: refs.instructionRef,
                value: aiAssist.instruction,
                maxLength: AI_ASSIST_INSTRUCTION_MAX,
                placeholder: t('workbench.aiAssistInstructionPlaceholder'),
                onChange: (event) => { actions.onInstructionChange(event.target.value) },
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
              onThinkingToggle: actions.onThinkingToggle,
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
                onClick: () => { void actions.onStart() },
              }, assistBusy ? t('workbench.aiAssistGenerating') : t('workbench.aiAssistStart')),
              h('button', {
                ref: refs.stopRef,
                type: 'button',
                className: 'pw-btn',
                onClick: assistBusy ? actions.onStop : actions.onCancel,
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
              onThinkingToggle: actions.onThinkingToggle,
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
                    onToggle: actions.onTogglePendingField,
                    onChange: actions.onUpdatePendingField,
                    onDialogueChange: actions.onUpdateDialogue,
                    onAddDialogue: actions.onAddDialogue,
                    onRemoveDialogue: actions.onRemoveDialogue,
                  })
                })),
              h('p', { className: 'pw-hint' }, t('workbench.aiAssistSelectedCount', {
                selected: assistSelectedFields.length,
                total: assistPending.fields.length,
              })),
              h('div', { className: 'pw-actions' },
                h('button', {
                  ref: refs.applyRef,
                  type: 'button',
                  className: 'pw-btn pw-btnPrimary',
                  disabled: assistApplyDisabled,
                  onClick: actions.onApply,
                }, t('workbench.aiAssistApply')),
                h('button', {
                  type: 'button',
                  className: 'pw-btn',
                  disabled: assistBlocked,
                  onClick: actions.onReturnToConfig,
                }, t('workbench.aiAssistBack')),
                h('button', {
                  type: 'button',
                  className: 'pw-btn',
                  disabled: assistBlocked,
                  onClick: actions.onCancel,
                }, t('workbench.cancel'))))))
    }
