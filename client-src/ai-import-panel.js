    function useAiImportFlow(props) {
      const { t, busy, setBusy, pending, aiModelChoice, aiImportPersona } = props
      const [aiImport, setAiImport] = useState(null)
      const [aiFilesBusy, setAiFilesBusy] = useState(false)
      const [aiFilesFeedback, setAiFilesFeedback] = useState(null)
      const aiAbortRef = useRef(null)
      const aiFileInputRef = useRef(null)
      const aiFileReadSeqRef = useRef(0)
      const aiTriggerRef = useRef(null)
      const aiSourceRef = useRef(null)
      const aiConfirmRef = useRef(null)
      const aiStopRef = useRef(null)
      const aiFocusTriggerRef = useRef(false)

      const open = () => {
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
      }

      const close = () => {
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

      const dismiss = () => {
        setAiImport(null)
      }

      const stop = () => {
        const controller = aiAbortRef.current
        aiAbortRef.current = null
        if (controller !== null) controller.abort()
        if (busy === 'ai-import') setBusy(null)
        setAiImport(current => current === null ? current : { ...current, progress: null, startedAt: null, incomplete: true })
      }

      const returnToSource = () => {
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

      const updateSource = (value) => {
        workbenchAiMemory.source = value
        setAiFilesFeedback(null)
        setAiImport(current => current === null
          ? current
          : { ...current, source: value, error: null })
      }

      const setThinkingOpen = (open) => {
        setAiImport(current => current === null ? current : { ...current, thinkingOpen: open })
      }

      const clearError = () => {
        setAiImport(current => current === null || current.pending !== null
          ? current
          : { ...current, error: null })
      }

      const clearFilesFeedback = () => {
        setAiFilesFeedback(null)
      }

      const start = async () => {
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

      const handleFiles = async (event) => {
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

      const panelOpen = aiImport !== null
      const pendingActive = aiImport !== null && aiImport.pending !== null
      const busyState = busy === 'ai-import'

      useEffect(() => {
        if (!panelOpen) {
          if (aiFocusTriggerRef.current && aiTriggerRef.current !== null) {
            aiFocusTriggerRef.current = false
            aiTriggerRef.current.focus()
          }
          return
        }
        if (pendingActive) {
          if (aiConfirmRef.current !== null) aiConfirmRef.current.focus()
          return
        }
        if (busyState) {
          if (aiStopRef.current !== null) aiStopRef.current.focus()
          return
        }
        if (aiFilesBusy) {
          if (aiStopRef.current !== null) aiStopRef.current.focus()
          return
        }
        if (aiSourceRef.current !== null) aiSourceRef.current.focus()
      }, [panelOpen, pendingActive, busyState, aiFilesBusy])

      useEffect(() => () => {
        aiFileReadSeqRef.current += 1
        const controller = aiAbortRef.current
        aiAbortRef.current = null
        if (controller !== null) controller.abort()
      }, [])

      return {
        state: aiImport,
        filesBusy: aiFilesBusy,
        filesFeedback: aiFilesFeedback,
        refs: { triggerRef: aiTriggerRef, sourceRef: aiSourceRef, confirmRef: aiConfirmRef, stopRef: aiStopRef, fileInputRef: aiFileInputRef },
        open,
        close,
        dismiss,
        stop,
        returnToSource,
        start,
        handleFiles,
        updateSource,
        setThinkingOpen,
        clearError,
        clearFilesFeedback,
      }
    }

    function AiImportPanel(props) {
      const { t, state, filesBusy, filesFeedback, busy, pending, dirty, model, refs, actions } = props
      const aiImport = state
      const aiBusy = busy === 'ai-import'
      const aiBlocked = busy !== null || pending > 0 || filesBusy
      const aiPending = aiImport.pending
      const aiSourceEmpty = aiImport.source.trim().length === 0
      const aiDisplay = aiImport.display !== null && typeof aiImport.display === 'object'
        ? aiImport.display
        : emptyAiDisplay()
      const aiPendingDisplay = aiPending !== null && aiPending.display !== null
        && typeof aiPending.display === 'object'
        ? aiPending.display
        : emptyAiDisplay()
      return h('section', {
        className: 'pw-card pw-editor',
        'aria-label': t('workbench.aiImportTitle'),
        'aria-busy': aiBusy,
        onKeyDown: (event) => {
          if (event.key !== 'Escape') return
          event.stopPropagation()
          if (aiBusy) actions.onStop()
          else if (aiPending !== null) actions.onReturnToSource()
          else actions.onCancel()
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
              catalog: model.catalog,
              status: model.status,
              choice: model.choice,
              disabled: aiBlocked,
              onChoose: actions.onChooseModel,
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
                inputRef: refs.sourceRef,
                'aria-describedby': 'pw-ai-hint',
                value: aiImport.source,
                maxLength: AI_SOURCE_MAX,
                placeholder: t('workbench.aiImportSourcePlaceholder'),
                onChange: (event) => { actions.onUpdateSource(event.target.value) },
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
              onThinkingToggle: actions.onThinkingToggle,
            }),
            filesBusy
              ? h('p', { className: 'pw-hint', role: 'status' }, t('workbench.aiImportPickingFiles'))
              : null,
            aiImport.error !== null
              ? h('div', { className: 'pw-alert', role: 'alert' }, describeError(aiImport.error, t))
              : null,
            filesFeedback !== null
              ? filesFeedback.tone === 'error'
                ? h('div', { className: 'pw-alert', role: 'alert' }, filesFeedback.message)
                : h('p', { className: 'pw-hint', role: 'status' }, filesFeedback.message)
              : null,
            h('div', { className: 'pw-actions' },
              h('button', {
                type: 'button',
                className: 'pw-btn pw-btnPrimary',
                disabled: aiBlocked || aiSourceEmpty,
                onClick: () => { void actions.onStart() },
              }, aiBusy ? t('workbench.aiImporting') : t('workbench.aiImportStart')),
              h('button', {
                type: 'button',
                className: 'pw-btn',
                disabled: aiBlocked,
                title: t('workbench.aiImportPickFilesTitle'),
                onClick: () => {
                  if (refs.fileInputRef.current !== null) refs.fileInputRef.current.click()
                },
              }, t('workbench.aiImportPickFiles')),
              h('input', {
                ref: refs.fileInputRef,
                type: 'file',
                multiple: true,
                accept: 'application/json,.json,.md,.markdown,.txt,text/plain,text/markdown',
                style: { display: 'none' },
                disabled: aiBlocked,
                onChange: (event) => { void actions.onHandleFiles(event) },
              }),
              h('button', {
                ref: refs.stopRef,
                type: 'button',
                className: 'pw-btn',
                onClick: aiBusy ? actions.onStop : actions.onCancel,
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
              onThinkingToggle: actions.onThinkingToggle,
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
                  ref: refs.confirmRef,
                  type: 'button',
                  className: 'pw-btn pw-btnPrimary',
                  disabled: aiBlocked,
                  onClick: actions.onConfirmReplace,
                }, dirty ? t('workbench.aiImportReplace') : t('workbench.aiImportContinue')),
                h('button', {
                  type: 'button',
                  className: 'pw-btn',
                  onClick: actions.onReturnToSource,
                }, t('workbench.aiImportBack'))))))
    }
