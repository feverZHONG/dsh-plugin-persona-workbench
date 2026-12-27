    const AUDITION_DRAFT_FIELDS = [
      'name', 'origin', 'userAddress', 'selfAddress', 'identity', 'species', 'title', 'aliases',
      'appearance', 'relationship', 'birthday', 'personalitySurface', 'personalityCore',
      'abilities', 'weaknesses', 'likes', 'dislikes', 'background', 'speechStyle', 'catchphrases',
      'emotionFeedback', 'relationships', 'blockEmoji', 'blockTime', 'gender', 'dialogues',
      'contextGroups', 'prompt',
    ]

    function auditionTextLength(text) {
      let count = 0
      for (const _char of String(text)) count += 1
      return count
    }

    function auditionDraftPayload(draft) {
      const payload = {}
      if (draft === null || typeof draft !== 'object') return payload
      for (const field of AUDITION_DRAFT_FIELDS) {
        if (draft[field] !== undefined) payload[field] = draft[field]
      }
      return payload
    }

    function cloneAuditionDraft(draft) {
      return JSON.parse(JSON.stringify(auditionDraftPayload(draft)))
    }

    function auditionDraftMatches(snapshot, draft) {
      return JSON.stringify(snapshot) === JSON.stringify(auditionDraftPayload(draft))
    }

    function auditionDraftReady(draft) {
      return draft !== null && typeof draft === 'object'
        && typeof draft.name === 'string' && draft.name.trim().length > 0
    }

    function appendAuditionText(current, extra, truncated = false) {
      let next = String(current)
      let count = auditionTextLength(next)
      for (const char of String(extra)) {
        if (count >= AUDITION_REPLY_MAX_CHARS) {
          truncated = true
          break
        }
        next += char
        count += 1
      }
      return { text: next, truncated }
    }

    function emptyAuditionState() {
      return {
        session: null,
        pending: null,
        input: '',
        progress: emptyAiProgress(),
        status: 'idle',
        error: null,
        notice: null,
        thinkingOpen: {},
      }
    }

    function auditionReducer(state, action) {
      if (action.type === 'input') {
        return { ...state, input: action.value, error: null, notice: null }
      }
      if (action.type === 'start') {
        const thinkingOpen = { ...state.thinkingOpen }
        delete thinkingOpen[`assistant-${state.session === null ? 0 : state.session.messages.length / 2}`]
        return {
          ...state,
          pending: {
            userText: action.userText,
            draft: action.draft,
            name: action.name,
            replyText: '',
            reasoning: '',
            reasoningTruncated: false,
            truncated: false,
            startedAt: action.startedAt,
          },
          input: '',
          progress: emptyAiProgress(),
          status: 'streaming',
          error: null,
          notice: null,
          thinkingOpen,
        }
      }
      if (action.type === 'progress') {
        if (state.pending === null) return state
        return { ...state, progress: normalizeAiProgress(action.progress) ?? state.progress }
      }
      if (action.type === 'delta') {
        if (state.pending === null) return state
        const next = appendAuditionText(state.pending.replyText, action.text, state.pending.truncated)
        if (next.text === state.pending.replyText && !next.truncated) return state
        return { ...state, pending: { ...state.pending, replyText: next.text, truncated: next.truncated } }
      }
      if (action.type === 'reasoning') {
        if (state.pending === null || typeof action.text !== 'string' || action.text.length === 0) return state
        const next = appendCappedText(
          typeof state.pending.reasoning === 'string' ? state.pending.reasoning : '',
          action.text,
          AI_REASONING_DISPLAY_MAX_CHARS,
        )
        if (next.text === state.pending.reasoning && next.truncated === false) return state
        return {
          ...state,
          pending: {
            ...state.pending,
            reasoning: next.text,
            reasoningTruncated: state.pending.reasoningTruncated === true || next.truncated,
          },
        }
      }
      if (action.type === 'thinking') {
        if (typeof action.key !== 'string' || action.key.length === 0) return state
        const thinkingOpen = { ...state.thinkingOpen }
        if (action.open === true) thinkingOpen[action.key] = true
        else delete thinkingOpen[action.key]
        return { ...state, thinkingOpen }
      }
      if (action.type === 'commit') {
        if (state.pending === null) return state
        const model = normalizeAiModelRef(action.result && action.result.model)
        if (model === null) {
          return {
            ...state,
            pending: null,
            input: state.input.length > 0 ? state.input : state.pending.userText,
            progress: emptyAiProgress(),
            status: 'idle',
            error: 'audition-invalid-stream',
            notice: null,
          }
        }
        const base = state.session === null
          ? { draft: state.pending.draft, name: state.pending.name, model, messages: [] }
          : state.session
        const reasoning = typeof action.result.reasoning === 'string'
          ? action.result.reasoning
          : (typeof state.pending.reasoning === 'string' ? state.pending.reasoning : '')
        const assistantMessage = {
          role: 'assistant',
          text: action.result.text,
          truncated: action.result.truncated === true,
        }
        if (reasoning.length > 0 || action.result.reasoningTruncated === true || state.pending.reasoningTruncated === true) {
          assistantMessage.reasoning = reasoning
          assistantMessage.reasoningTruncated = action.result.reasoningTruncated === true
            || state.pending.reasoningTruncated === true
        }
        const messages = [
          ...base.messages,
          { role: 'user', text: state.pending.userText },
          assistantMessage,
        ]
        return {
          ...state,
          session: { ...base, model, messages },
          pending: null,
          progress: emptyAiProgress(),
          status: 'idle',
          error: null,
          notice: null,
        }
      }
      if (action.type === 'fail') {
        if (state.pending === null) return state
        const restored = state.input.length > 0 ? state.input : state.pending.userText
        const thinkingOpen = { ...state.thinkingOpen }
        delete thinkingOpen[`assistant-${state.session === null ? 0 : state.session.messages.length / 2}`]
        return {
          ...state,
          pending: null,
          input: action.restoreInput === false ? state.input : restored,
          progress: emptyAiProgress(),
          status: 'idle',
          error: action.code ?? null,
          notice: action.notice ?? null,
          thinkingOpen,
        }
      }
      if (action.type === 'restart') {
        return { ...emptyAuditionState(), notice: action.notice ?? null }
      }
      return state
    }

    async function readAuditionResponse(response, handlers = {}, signal) {
      const mediaType = typeof response.headers?.get === 'function'
        ? String(response.headers.get('content-type') ?? '').split(';', 1)[0].trim().toLowerCase()
        : ''
      const deliver = (name, value) => {
        const target = handlers[name]
        if (typeof target === 'function') {
          try { target(value) } catch { /* Display observers cannot alter a trial. */ }
        }
      }
      if (mediaType !== AI_STREAM_MEDIA_TYPE) {
        const payload = await readJson(response)
        if (!response.ok) {
          const code = payload && typeof payload.code === 'string' ? payload.code : 'http'
          const message = payload && typeof payload.message === 'string' ? payload.message : `HTTP ${response.status}`
          throw errorWithCode(code, message)
        }
        const model = normalizeAiModelRef(payload && payload.model)
        if (!payload || typeof payload.text !== 'string' || payload.text.length === 0 || model === null) {
          throw aiStreamError('audition-invalid-stream')
        }
        const result = { text: payload.text, model, truncated: payload.truncated === true }
        const reasoning = typeof payload.reasoning === 'string' ? payload.reasoning : ''
        if (reasoning.length > 0 || payload.reasoningTruncated === true) {
          const capped = appendCappedText('', reasoning, AI_REASONING_DISPLAY_MAX_CHARS)
          result.reasoning = capped.text
          result.reasoningTruncated = payload.reasoningTruncated === true || capped.truncated
        }
        return result
      }
      if (!response.ok) throw aiStreamError('http')
      if (response.body === null || typeof response.body?.getReader !== 'function') {
        throw aiStreamError('audition-invalid-stream')
      }
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let terminal = null
      let streamed = ''
      let streamedReasoning = ''
      let reasoningTruncated = false
      const reasoningBatcher = createAiDisplayBatcher((text) => {
        const previousLength = streamedReasoning.length
        const next = appendCappedText(streamedReasoning, text, AI_REASONING_DISPLAY_MAX_CHARS)
        if (next.text.length > previousLength) {
          streamedReasoning = next.text
          deliver('onReasoning', next.text.slice(previousLength))
        }
        if (next.truncated) reasoningTruncated = true
      })
      const flushReasoning = () => reasoningBatcher.flush()
      const acceptLine = (line) => {
        if (line.trim().length === 0) return
        if (line.length > AI_STREAM_LINE_MAX_CHARS) throw aiStreamError('ai-stream-too-large')
        let event
        try { event = JSON.parse(line) } catch { throw aiStreamError('audition-invalid-stream') }
        if (event === null || typeof event !== 'object' || typeof event.type !== 'string') {
          throw aiStreamError('audition-invalid-stream')
        }
        if (event.type === 'progress') {
          const progress = normalizeAiProgress(event)
          if (progress === null) throw aiStreamError('audition-invalid-stream')
          deliver('onProgress', progress)
          return
        }
        if (event.type === 'delta') {
          if (typeof event.text !== 'string' || event.text.length === 0) return
          const next = appendAuditionText(streamed, event.text)
          const added = next.text.slice(streamed.length)
          streamed = next.text
          if (added.length > 0) deliver('onDelta', added)
          return
        }
        if (event.type === 'reasoning') {
          if (typeof event.text === 'string' && event.text.length > 0) reasoningBatcher.push(event.text)
          return
        }
        if (event.type === 'error') {
          flushReasoning()
          const code = typeof event.code === 'string' && event.code.length > 0 ? event.code : 'audition-failed'
          throw aiStreamError(code, typeof event.message === 'string' ? event.message : code)
        }
        if (event.type === 'result') {
          const model = normalizeAiModelRef(event.model)
          if (typeof event.text !== 'string' || event.text.length === 0 || model === null) {
            throw aiStreamError('audition-invalid-stream')
          }
          flushReasoning()
          const incoming = typeof event.reasoning === 'string' ? event.reasoning : null
          const reasoning = incoming === null ? streamedReasoning : appendCappedText('', incoming, AI_REASONING_DISPLAY_MAX_CHARS).text
          const capped = appendCappedText('', reasoning, AI_REASONING_DISPLAY_MAX_CHARS)
          terminal = { text: event.text, model, truncated: event.truncated === true }
          if (capped.text.length > 0 || event.reasoningTruncated === true || reasoningTruncated) {
            terminal.reasoning = capped.text
            terminal.reasoningTruncated = event.reasoningTruncated === true || reasoningTruncated
              || (incoming !== null && incoming.length !== capped.text.length)
          }
        }
      }
      try {
        let done = false
        while (!done && terminal === null) {
          if (signal?.aborted) throw aiStreamError('ai-cancelled')
          const chunk = await reader.read()
          if (signal?.aborted) throw aiStreamError('ai-cancelled')
          if (chunk.done) {
            buffer += decoder.decode()
            done = true
          } else {
            buffer += decoder.decode(chunk.value, { stream: true })
          }
          let newline = buffer.indexOf('\n')
          while (newline !== -1 && terminal === null) {
            const line = buffer.slice(0, newline).replace(/\r$/, '')
            buffer = buffer.slice(newline + 1)
            acceptLine(line)
            newline = buffer.indexOf('\n')
          }
          if (terminal === null && buffer.length > AI_STREAM_LINE_MAX_CHARS) {
            throw aiStreamError('ai-stream-too-large')
          }
          if (done && terminal === null && buffer.length > 0) {
            const line = buffer.replace(/\r$/, '')
            buffer = ''
            acceptLine(line)
          }
        }
        flushReasoning()
        if (terminal === null) throw aiStreamError('audition-invalid-stream')
        return terminal
      } catch (error) {
        flushReasoning()
        if (signal?.aborted || (error && error.name === 'AbortError')) throw aiStreamError('ai-cancelled')
        if (error && error.aiStreamError === true) throw error
        throw aiStreamError('audition-invalid-stream')
      } finally {
        flushReasoning()
        try { await reader.cancel() } catch { /* The stream may already be closed. */ }
        try { reader.releaseLock() } catch { /* Releasing after a stream error is best-effort. */ }
      }
    }

    function AuditionPanel(props) {
      const { draft, t, aiModelCatalog, aiModelStatus, aiModelChoice, onChooseAiModel, runAudition } = props
      const [state, dispatch] = React.useReducer(auditionReducer, undefined, emptyAuditionState)
      const stateRef = useRef(state)
      stateRef.current = state
      const generationRef = useRef(0)
      const abortRef = useRef(null)
      const busyRef = useRef(false)
      const logRef = useRef(null)
      const nearBottomRef = useRef(true)
      const inputRef = useRef(null)

      useEffect(() => () => {
        generationRef.current += 1
        busyRef.current = false
        const controller = abortRef.current
        abortRef.current = null
        if (controller !== null) controller.abort()
      }, [])

      const [mode, setMode] = useState('single')
      const compareView = useCompareController({
        draft, t, aiModelCatalog, aiModelStatus, aiModelChoice, onChooseAiModel, runAudition,
      })

      const currentDraft = auditionDraftPayload(draft)
      const activeDraft = state.pending !== null ? state.pending.draft : (state.session === null ? null : state.session.draft)
      const activeName = state.pending !== null
        ? state.pending.name
        : (state.session === null ? (typeof draft?.name === 'string' ? draft.name.trim() : '') : state.session.name)
      const currentReady = auditionDraftReady(draft)
      const streaming = state.status === 'streaming'
      const stale = activeDraft !== null && !auditionDraftMatches(activeDraft, currentDraft)
      const completedMessages = state.session === null ? [] : state.session.messages
      const exchanges = completedMessages.length / 2
      const atLimit = exchanges >= AUDITION_MAX_EXCHANGES
      const inputLength = auditionTextLength(state.input)
      const inputTooLong = inputLength > AUDITION_USER_MAX_CHARS
      const canType = !streaming && (state.session !== null || currentReady)
      const transcript = state.pending === null
        ? completedMessages
        : [...completedMessages, { role: 'user', text: state.pending.userText }]
      const pendingReply = state.pending === null ? '' : state.pending.replyText
      const pendingReasoning = state.pending === null || typeof state.pending.reasoning !== 'string'
        ? ''
        : state.pending.reasoning
      const pendingReasoningTruncated = state.pending !== null && state.pending.reasoningTruncated === true
      const pendingKey = `assistant-${exchanges}`
      const pendingAssistantVisible = state.pending !== null && (pendingReply.length > 0 || pendingReasoning.length > 0)

      useEffect(() => {
        const node = logRef.current
        if (node !== null && nearBottomRef.current) node.scrollTop = node.scrollHeight
      }, [completedMessages.length, pendingReply, pendingReasoning, state.pending === null ? '' : state.pending.userText])

      const sendAudition = () => {
        const current = stateRef.current
        if (busyRef.current || current.status === 'streaming') return
        const text = current.input.trim()
        if (text.length === 0 || auditionTextLength(text) > AUDITION_USER_MAX_CHARS) return
        const base = current.session
        if (base !== null && base.messages.length / 2 >= AUDITION_MAX_EXCHANGES) return
        if (base === null && !currentReady) return
        const snapshot = base === null ? cloneAuditionDraft(draft) : base.draft
        const name = base === null ? snapshot.name.trim() : base.name
        const requestedModel = base === null ? normalizeAiModelRef(aiModelChoice) : base.model
        const generation = generationRef.current + 1
        generationRef.current = generation
        busyRef.current = true
        const controller = new AbortController()
        abortRef.current = controller
        dispatch({ type: 'start', userText: text, draft: snapshot, name, startedAt: Date.now() })
        const previous = base === null ? [] : base.messages
        runAudition({
          draft: snapshot,
          messages: [...previous.map(message => ({ role: message.role, text: message.text })), { role: 'user', text }],
          ...(requestedModel === null ? {} : { aiModel: requestedModel }),
        }, {
          onProgress: (progress) => {
            if (generation === generationRef.current) dispatch({ type: 'progress', progress })
          },
          onDelta: (chunk) => {
            if (generation === generationRef.current) dispatch({ type: 'delta', text: chunk })
          },
          onReasoning: (chunk) => {
            if (generation === generationRef.current) dispatch({ type: 'reasoning', text: chunk })
          },
        }, controller.signal).then((result) => {
          if (generation !== generationRef.current || controller.signal.aborted) return
          abortRef.current = null
          busyRef.current = false
          dispatch({ type: 'commit', result })
        }).catch((error) => {
          if (generation !== generationRef.current) return
          abortRef.current = null
          busyRef.current = false
          if (controller.signal.aborted) return
          dispatch({ type: 'fail', restoreInput: true, code: error && typeof error.code === 'string' ? error.code : 'audition-failed' })
        })
      }

      const stopAudition = () => {
        const pending = stateRef.current.pending
        generationRef.current += 1
        busyRef.current = false
        const controller = abortRef.current
        abortRef.current = null
        if (controller !== null) controller.abort()
        if (pending !== null) dispatch({ type: 'fail', restoreInput: true, notice: 'workbench.auditionStopped' })
      }

      const restartAudition = () => {
        if (!currentReady) return
        generationRef.current += 1
        busyRef.current = false
        const controller = abortRef.current
        abortRef.current = null
        if (controller !== null) controller.abort()
        dispatch({ type: 'restart' })
        window.requestAnimationFrame(() => { if (inputRef.current !== null) inputRef.current.focus() })
      }

      const modelSummary = state.session === null
        ? ''
        : aiModelDisplayName(aiModelCatalog, state.session.model)

      return h('aside', { className: 'pw-card pw-audition', 'aria-label': t('workbench.auditionTitle') },
        h('div', { className: 'pw-auditionHeader' },
          h('div', { className: 'pw-auditionHeading' },
            h('div', { className: 'pw-auditionEyebrow' }, t('workbench.auditionEyebrow')),
            h('h2', null, t('workbench.auditionTitle')),
            h('p', { className: 'pw-auditionSubtitle' }, t('workbench.auditionSubtitle'))),
          h('span', { className: 'pw-auditionBadge' }, t('workbench.auditionBadge'))),
        h('div', { className: 'pw-callout pw-auditionBoundary', role: 'note' },
          h('p', null, t('workbench.auditionBoundary'))),
        h('div', { className: 'pw-modeTabs', role: 'group', 'aria-label': t('workbench.auditionModeLabel') },
          h('button', {
            type: 'button',
            className: `pw-modeTab${mode === 'single' ? ' pw-modeTabActive' : ''}`,
            'aria-pressed': mode === 'single',
            onClick: () => { setMode('single') },
          }, t('workbench.auditionModeSingle')),
          h('button', {
            type: 'button',
            className: `pw-modeTab${mode === 'compare' ? ' pw-modeTabActive' : ''}`,
            'aria-pressed': mode === 'compare',
            onClick: () => { setMode('compare') },
          }, t('workbench.auditionModeCompare'))),
        mode === 'single'
          ? h(React.Fragment, null,
        h('div', { className: 'pw-auditionMeta' },
          activeName.length > 0
            ? h('span', { className: 'pw-auditionPersona' }, t('workbench.auditionPersona', { name: activeName }))
            : null,
          h('span', null, streaming
            ? t('workbench.auditionStatusStreaming')
            : (exchanges > 0 ? t('workbench.auditionTurns', { count: exchanges, max: AUDITION_MAX_EXCHANGES }) : t('workbench.auditionStatusNew')))),
        stale
          ? h('div', { className: 'pw-notice pw-auditionStale', role: 'status' },
            t('workbench.auditionStale'),
            ' ',
            h('button', {
              type: 'button', className: 'pw-linkButton', disabled: !currentReady, onClick: restartAudition,
            }, t('workbench.auditionStaleAction')))
          : null,
        h('div', {
          className: 'pw-auditionLog',
          role: 'log',
          'aria-label': t('workbench.auditionLogLabel'),
          'aria-live': 'polite',
          ref: logRef,
          tabIndex: 0,
          onScroll: (event) => {
            const el = event.currentTarget
            nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 56
          },
        },
        transcript.length === 0 && state.pending === null
          ? h('div', { className: 'pw-auditionEmpty' },
            h('div', { className: 'pw-auditionEmptyMark', 'aria-hidden': true }, '“'),
            h('p', null, currentReady ? t('workbench.auditionEmptyReady', { name: (draft.name || '').trim() }) : t('workbench.auditionEmptyDraft')),
            h('p', { className: 'pw-hint' }, t('workbench.auditionEmptyHint')))
          : transcript.map((message, index) => {
            const assistant = message.role === 'assistant'
            const thinkingKey = `assistant-${Math.floor(index / 2)}`
            const hasReasoning = assistant && typeof message.reasoning === 'string' && message.reasoning.length > 0
            return h('div', {
              key: `${index}:${message.role}`,
              className: `pw-auditionMessage pw-auditionMessage-${message.role}`,
            },
              h('div', { className: 'pw-auditionMessageAuthor' }, message.role === 'user' ? t('workbench.auditionYou') : (activeName || t('workbench.auditionPersonaFallback'))),
              hasReasoning
                ? h(AiThinkingBlock, {
                  text: message.reasoning,
                  streaming: false,
                  truncated: message.reasoningTruncated === true,
                  t,
                  open: state.thinkingOpen[thinkingKey] === true,
                  onToggle: (open) => dispatch({ type: 'thinking', key: thinkingKey, open }),
                })
                : null,
              h('div', { className: assistant ? 'pw-auditionBubble pw-auditionBubbleMarkdown' : 'pw-auditionBubble' },
                assistant ? h(AiMarkdown, { text: message.text, streaming: false, t }) : message.text),
              message.truncated === true ? h('div', { className: 'pw-auditionTruncated' }, t('workbench.auditionTruncated')) : null)
          }),
        pendingAssistantVisible
          ? h('div', { className: 'pw-auditionMessage pw-auditionMessage-assistant', key: pendingKey },
            h('div', { className: 'pw-auditionMessageAuthor' }, activeName || t('workbench.auditionPersonaFallback')),
            pendingReasoning.length > 0
              ? h(AiThinkingBlock, {
                text: pendingReasoning,
                streaming,
                truncated: pendingReasoningTruncated,
                t,
                open: state.thinkingOpen[pendingKey] === true,
                onToggle: (open) => dispatch({ type: 'thinking', key: pendingKey, open }),
              })
              : null,
            pendingReply.length > 0
              ? h('div', { className: 'pw-auditionBubble pw-auditionBubbleLive pw-auditionBubbleMarkdown' },
                h(AiMarkdown, { text: pendingReply, streaming, t }))
              : null,
            state.pending.truncated ? h('div', { className: 'pw-auditionTruncated' }, t('workbench.auditionTruncated')) : null)
          : null,
        streaming
          ? h('div', { className: 'pw-auditionProgress' },
            h(AiGenerationProgress, { progress: state.progress, startedAt: state.pending.startedAt, t }))
          : null),
        atLimit
          ? h('p', { className: 'pw-hint pw-auditionLimit', role: 'status' }, t('workbench.auditionLimitReached', { max: AUDITION_MAX_EXCHANGES }))
          : null,
        state.error !== null
          ? h('div', { className: 'pw-alert pw-auditionFeedback', role: 'alert' }, describeError(errorWithCode(state.error), t))
          : state.notice !== null
            ? h('div', { className: 'pw-notice pw-auditionFeedback', role: 'status' }, t(state.notice))
            : null,
        h('div', { className: 'pw-auditionModel' },
          state.session === null
            ? h(AiModelPicker, {
              id: 'pw-audition-model',
              catalog: aiModelCatalog,
              status: aiModelStatus,
              choice: aiModelChoice,
              disabled: streaming,
              onChoose: onChooseAiModel,
              t,
            })
            : h('p', { className: 'pw-hint' }, t('workbench.auditionModelPinned', { model: modelSummary }))),
        h('form', {
          className: 'pw-auditionComposer',
          onSubmit: (event) => { event.preventDefault(); sendAudition() },
        },
          h('label', { htmlFor: 'pw-audition-input', className: 'pw-srOnly' }, t('workbench.auditionInputLabel')),
          h('textarea', {
            id: 'pw-audition-input',
            ref: inputRef,
            className: 'pw-textarea pw-auditionInput',
            rows: 2,
            value: state.input,
            placeholder: currentReady || state.session !== null ? t('workbench.auditionPlaceholder') : t('workbench.auditionPlaceholderDisabled'),
            disabled: !canType,
            'aria-describedby': 'pw-audition-hint',
            onChange: (event) => { dispatch({ type: 'input', value: event.target.value }) },
            onKeyDown: (event) => {
              if (event.key !== 'Enter' || event.shiftKey) return
              if (event.nativeEvent?.isComposing === true || event.keyCode === 229) return
              event.preventDefault()
              sendAudition()
            },
          }),
          h('div', { className: 'pw-auditionComposerFoot' },
            h('span', { id: 'pw-audition-hint', className: `pw-hint pw-auditionCount${inputTooLong ? ' pw-auditionCountOver' : ''}` },
              t('workbench.auditionInputHint', { count: inputLength, max: AUDITION_USER_MAX_CHARS })),
            h('div', { className: 'pw-auditionActions' },
              (state.session !== null || state.pending !== null)
                ? h('button', {
                  type: 'button', className: 'pw-btn', disabled: !currentReady, onClick: restartAudition,
                }, t('workbench.auditionRestart'))
                : null,
              streaming
                ? h('button', { type: 'button', className: 'pw-btn', onClick: stopAudition }, t('workbench.auditionStop'))
                : h('button', {
                  type: 'submit',
                  className: 'pw-btn pw-btnPrimary',
                  disabled: !canType || atLimit || state.input.trim().length === 0 || inputTooLong,
                }, t('workbench.auditionSend'))))),
        h('p', { className: 'pw-hint pw-auditionPrivacy' }, t('workbench.auditionPrivacy')))
          : compareView)
    }
