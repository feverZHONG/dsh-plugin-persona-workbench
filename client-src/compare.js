    // Fixed blind comparison of two draft snapshots. Each round makes two
    // ordinary audition calls (no tools or history) and keeps everything in
    // page memory. The mapping stays hidden until the author judges both cards.

    const COMPARE_SLOTS = [1, 2]

    function emptyCompareTally() {
      return { rounds: 0, baselineWins: 0, currentWins: 0, same: 0 }
    }

    function emptyCompareState() {
      return {
        baseline: null,
        baselineName: '',
        prompt: '',
        phase: 'idle',
        round: null,
        tally: emptyCompareTally(),
        thinkingOpen: {},
        error: null,
        notice: null,
      }
    }

    function assignCompareSlots(flip) {
      return flip === true
        ? { 1: 'current', 2: 'baseline' }
        : { 1: 'baseline', 2: 'current' }
    }

    function compareDraftKey(draft) {
      return JSON.stringify(auditionDraftPayload(draft))
    }

    function compareDraftsDiffer(left, right) {
      return compareDraftKey(left) !== compareDraftKey(right)
    }

    function compareOutcome(slots, verdict) {
      if (verdict === 'same') return 'same'
      if (verdict === 'slot1' || verdict === 'slot2') {
        const chosen = verdict === 'slot1' ? slots[1] : slots[2]
        return chosen === 'baseline' ? 'baseline' : 'current'
      }
      return null
    }

    function compareReveal(slots) {
      return {
        baselineSlot: slots[1] === 'baseline' ? 1 : 2,
        currentSlot: slots[1] === 'current' ? 1 : 2,
      }
    }

    function addCompareTally(tally, outcome) {
      const base = tally !== null && typeof tally === 'object' ? tally : emptyCompareTally()
      return {
        rounds: (Number.isInteger(base.rounds) ? base.rounds : 0) + 1,
        baselineWins: (Number.isInteger(base.baselineWins) ? base.baselineWins : 0) + (outcome === 'baseline' ? 1 : 0),
        currentWins: (Number.isInteger(base.currentWins) ? base.currentWins : 0) + (outcome === 'current' ? 1 : 0),
        same: (Number.isInteger(base.same) ? base.same : 0) + (outcome === 'same' ? 1 : 0),
      }
    }

    function randomCompareFlip() {
      try {
        const bytes = new Uint8Array(1)
        crypto.getRandomValues(bytes)
        return (bytes[0] & 1) === 1
      } catch {
        return Math.random() < 0.5
      }
    }

    /** One user message per side, with only the pinned draft as persona context. */
    function compareMessagePayload(snapshot, prompt, requestedModel) {
      const payload = {
        draft: cloneAuditionDraft(snapshot),
        messages: [{ role: 'user', text: prompt }],
      }
      if (requestedModel !== null && requestedModel !== undefined) payload.aiModel = requestedModel
      return payload
    }

    function emptyCompareResult(startedAt) {
      return {
        status: 'running',
        text: '',
        reasoning: '',
        reasoningTruncated: false,
        truncated: false,
        model: null,
        progress: emptyAiProgress(),
        startedAt,
        error: null,
      }
    }

    function compareReducer(state, action) {
      if (action.type === 'prompt') {
        return { ...state, prompt: action.value, error: null, notice: null }
      }
      if (action.type === 'baselineCapture') {
        if (state.phase === 'running' || state.phase === 'judging') return state
        return {
          ...emptyCompareState(),
          prompt: state.prompt,
          baseline: action.snapshot,
          baselineName: action.name,
        }
      }
      if (action.type === 'baselineClear') {
        if (state.phase === 'running' || state.phase === 'judging') return state
        return {
          ...state,
          baseline: null,
          baselineName: '',
          round: null,
          phase: 'idle',
          tally: emptyCompareTally(),
          thinkingOpen: {},
          error: null,
          notice: null,
        }
      }
      if (action.type === 'start') {
        return {
          ...state,
          phase: 'running',
          notice: null,
          error: null,
          thinkingOpen: {},
          round: {
            id: action.id,
            prompt: action.prompt,
            slots: action.slots,
            snapshots: action.snapshots,
            names: action.names,
            requestedModel: action.requestedModel ?? null,
            verdict: null,
            outcome: null,
            error: null,
            results: {
              1: emptyCompareResult(action.startedAt),
              2: emptyCompareResult(action.startedAt),
            },
          },
        }
      }
      if (action.type === 'progress') {
        if (state.round === null) return state
        const current = state.round.results[action.slot]
        if (current === undefined) return state
        const progress = normalizeAiProgress(action.progress) ?? current.progress
        return {
          ...state,
          round: {
            ...state.round,
            results: { ...state.round.results, [action.slot]: { ...current, progress } },
          },
        }
      }
      if (action.type === 'reasoning') {
        if (state.round === null) return state
        const current = state.round.results[action.slot]
        if (current === undefined || typeof action.text !== 'string') return state
        const next = appendCappedText(current.reasoning, action.text, AI_REASONING_DISPLAY_MAX_CHARS)
        if (next.text === current.reasoning && next.truncated === false) return state
        return {
          ...state,
          round: {
            ...state.round,
            results: {
              ...state.round.results,
              [action.slot]: {
                ...current,
                reasoning: next.text,
                reasoningTruncated: current.reasoningTruncated === true || next.truncated,
              },
            },
          },
        }
      }
      if (action.type === 'delta') {
        if (state.round === null) return state
        const current = state.round.results[action.slot]
        if (current === undefined || typeof action.text !== 'string') return state
        const next = appendAuditionText(current.text, action.text, current.truncated)
        if (next.text === current.text && next.truncated === current.truncated) return state
        return {
          ...state,
          round: {
            ...state.round,
            results: {
              ...state.round.results,
              [action.slot]: { ...current, text: next.text, truncated: next.truncated },
            },
          },
        }
      }
      if (action.type === 'complete') {
        if (state.round === null) return state
        const current = state.round.results[action.slot]
        if (current === undefined) return state
        const result = action.result !== null && typeof action.result === 'object' ? action.result : {}
        const model = normalizeAiModelRef(result.model)
        const incomingReasoning = typeof result.reasoning === 'string' ? result.reasoning : current.reasoning
        const reasoning = appendCappedText('', incomingReasoning, AI_REASONING_DISPLAY_MAX_CHARS)
        const updated = {
          ...current,
          status: model === null ? 'failed' : 'done',
          text: typeof result.text === 'string' ? result.text : current.text,
          truncated: result.truncated === true,
          reasoning: reasoning.text,
          reasoningTruncated: result.reasoningTruncated === true || reasoning.truncated || current.reasoningTruncated === true,
          model,
          progress: emptyAiProgress(),
          error: model === null ? 'audition-invalid-stream' : null,
        }
        const results = { ...state.round.results, [action.slot]: updated }
        let round = { ...state.round, results }
        if (model === null) {
          round = { ...round, error: 'audition-invalid-stream' }
          return { ...state, round, phase: 'failed', error: 'audition-invalid-stream' }
        }
        if (results[1].status === 'done' && results[2].status === 'done') {
          const first = results[1].model
          const second = results[2].model
          if (first === null || second === null || first.provider !== second.provider || first.model !== second.model) {
            round = { ...round, error: 'audition-compare-model-mismatch' }
            return { ...state, round, phase: 'failed', error: 'audition-compare-model-mismatch' }
          }
          return { ...state, round, phase: 'judging', error: null }
        }
        return { ...state, round }
      }
      if (action.type === 'fail') {
        if (state.round === null) return state
        const current = state.round.results[action.slot]
        if (current === undefined) return state
        const code = typeof action.code === 'string' && action.code.length > 0 ? action.code : 'audition-failed'
        const results = {}
        for (const slot of COMPARE_SLOTS) {
          const result = state.round.results[slot]
          results[slot] = slot === action.slot || result.status === 'running'
            ? { ...result, status: 'failed', progress: emptyAiProgress(), error: code }
            : result
        }
        return {
          ...state,
          phase: 'failed',
          error: code,
          round: { ...state.round, results, error: code },
        }
      }
      if (action.type === 'verdict') {
        if (state.phase !== 'judging' || state.round === null) return state
        if (action.choice !== 'slot1' && action.choice !== 'same' && action.choice !== 'slot2') return state
        const outcome = compareOutcome(state.round.slots, action.choice)
        if (outcome === null) return state
        return {
          ...state,
          phase: 'revealed',
          round: { ...state.round, verdict: action.choice, outcome },
          tally: addCompareTally(state.tally, outcome),
        }
      }
      if (action.type === 'thinking') {
        if (state.round === null) return state
        const key = `${state.round.id}:${action.slot}`
        const next = { ...state.thinkingOpen }
        if (action.open === true) next[key] = true
        else delete next[key]
        return { ...state, thinkingOpen: next }
      }
      if (action.type === 'resetRound') {
        return {
          ...state,
          round: null,
          phase: 'idle',
          thinkingOpen: {},
          error: null,
          notice: action.notice ?? null,
        }
      }
      return state
    }

    function abortCompareControllers(controllers) {
      if (controllers === null || controllers === undefined) return
      for (const slot of COMPARE_SLOTS) {
        const controller = controllers[slot]
        if (controller !== undefined && controller !== null && !controller.signal.aborted) {
          try {
            controller.abort()
          } catch {
            // The request may already be finished.
          }
        }
      }
    }

    function useCompareController(props) {
      const { draft, t, aiModelCatalog, aiModelStatus, aiModelChoice, onChooseAiModel, runAudition } = props
      const [state, dispatch] = React.useReducer(compareReducer, undefined, emptyCompareState)
      const stateRef = useRef(state)
      stateRef.current = state
      const generationRef = useRef(0)
      const controllersRef = useRef(null)
      const roundSeqRef = useRef(0)

      useEffect(() => () => {
        generationRef.current += 1
        abortCompareControllers(controllersRef.current)
        controllersRef.current = null
      }, [])

      const currentName = typeof draft?.name === 'string' ? draft.name.trim() : ''
      const currentReady = auditionDraftReady(draft)
      const baseline = state.baseline
      const sameAsBaseline = baseline !== null && currentReady && !compareDraftsDiffer(baseline, draft)
      const roundActive = state.phase === 'running' || state.phase === 'judging'
      const promptLength = typeof state.prompt === 'string' ? auditionTextLength(state.prompt) : 0
      const promptTooLong = promptLength > AUDITION_USER_MAX_CHARS
      const canCaptureBaseline = currentReady && !roundActive
      const canStart = currentReady && baseline !== null && !sameAsBaseline
        && state.prompt.trim().length > 0 && !promptTooLong
        && (state.phase === 'idle' || state.phase === 'failed')

      const captureBaseline = () => {
        if (!canCaptureBaseline) return
        dispatch({ type: 'baselineCapture', snapshot: cloneAuditionDraft(draft), name: currentName })
      }

      const startRound = () => {
        const current = stateRef.current
        if (current.phase === 'running' || current.phase === 'judging' || current.phase === 'revealed') return
        if (current.baseline === null || !auditionDraftReady(draft)) return
        const prompt = current.prompt.trim()
        if (prompt.length === 0 || auditionTextLength(prompt) > AUDITION_USER_MAX_CHARS) return
        if (!compareDraftsDiffer(current.baseline, draft)) return
        abortCompareControllers(controllersRef.current)
        const slots = assignCompareSlots(randomCompareFlip())
        const currentSnapshot = cloneAuditionDraft(draft)
        const snapshots = {
          1: slots[1] === 'baseline' ? cloneAuditionDraft(current.baseline) : cloneAuditionDraft(currentSnapshot),
          2: slots[2] === 'baseline' ? cloneAuditionDraft(current.baseline) : cloneAuditionDraft(currentSnapshot),
        }
        const requestedModel = normalizeAiModelRef(aiModelChoice)
        const generation = generationRef.current + 1
        generationRef.current = generation
        const controllers = { 1: new AbortController(), 2: new AbortController() }
        controllersRef.current = controllers
        roundSeqRef.current += 1
        dispatch({
          type: 'start',
          id: roundSeqRef.current,
          prompt,
          slots,
          snapshots,
          names: { baseline: current.baselineName, current: currentName },
          requestedModel,
          startedAt: Date.now(),
        })
        for (const slot of COMPARE_SLOTS) {
          const controller = controllers[slot]
          const request = compareMessagePayload(snapshots[slot], prompt, requestedModel)
          runAudition(request, {
            onProgress: (progress) => {
              if (generation === generationRef.current) dispatch({ type: 'progress', slot, progress })
            },
            onDelta: (text) => {
              if (generation === generationRef.current) dispatch({ type: 'delta', slot, text })
            },
            onReasoning: (text) => {
              if (generation === generationRef.current) dispatch({ type: 'reasoning', slot, text })
            },
          }, controller.signal).then((result) => {
            if (generation !== generationRef.current || controller.signal.aborted) return
            dispatch({ type: 'complete', slot, result })
          }).catch((error) => {
            if (generation !== generationRef.current || controller.signal.aborted) return
            const code = error && typeof error.code === 'string' ? error.code : 'audition-failed'
            const sibling = controllers[slot === 1 ? 2 : 1]
            if (sibling !== undefined && !sibling.signal.aborted) sibling.abort()
            dispatch({ type: 'fail', slot, code })
          })
        }
      }

      const stopRound = () => {
        generationRef.current += 1
        abortCompareControllers(controllersRef.current)
        controllersRef.current = null
        dispatch({ type: 'resetRound', notice: 'workbench.auditionStopped' })
      }

      const resetRound = () => {
        generationRef.current += 1
        abortCompareControllers(controllersRef.current)
        controllersRef.current = null
        dispatch({ type: 'resetRound', notice: null })
      }

      const round = state.round
      const model = round === null
        ? null
        : (round.results[1].model ?? round.results[2].model ?? round.requestedModel ?? null)
      const modelSummary = model === null ? t('workbench.aiModelFollowDefault') : aiModelDisplayName(aiModelCatalog, model)
      const reveal = state.phase === 'revealed' && round !== null ? compareReveal(round.slots) : null

      const tallyLine = state.tally.rounds > 0
        ? h('div', { className: 'pw-compareTally', role: 'status' },
          h('p', null, t('workbench.compareTally', {
            rounds: state.tally.rounds,
            baseline: state.tally.baselineWins,
            current: state.tally.currentWins,
            same: state.tally.same,
          })),
          h('p', { className: 'pw-hint' }, t('workbench.compareTallyNote')))
        : null

      const baselineSection = h('div', { className: 'pw-compareBaseline' },
        h('div', { className: 'pw-compareSectionHead' }, t('workbench.compareBaselineLabel')),
        baseline === null
          ? h('p', { className: 'pw-hint' }, t('workbench.compareNoBaseline'))
          : h('p', { className: 'pw-hint' }, t('workbench.compareBaselineSet', {
            name: state.baselineName.length > 0 ? state.baselineName : t('workbench.auditionPersonaFallback'),
          })),
        h('div', { className: 'pw-compareInlineActions' },
          h('button', {
            type: 'button',
            className: 'pw-btn',
            disabled: !canCaptureBaseline,
            onClick: captureBaseline,
          }, baseline === null ? t('workbench.compareCaptureBaseline') : t('workbench.compareUpdateBaseline')),
          baseline !== null
            ? h('button', {
              type: 'button',
              className: 'pw-btn',
              disabled: roundActive,
              onClick: () => dispatch({ type: 'baselineClear' }),
            }, t('workbench.compareClearBaseline'))
            : null))

      const promptField = h('div', { className: 'pw-field' },
        h('label', { htmlFor: 'pw-compare-input' },
          h('span', null, t('workbench.comparePromptLabel')),
          h('span', { className: 'pw-counter' }, `${promptLength}/${AUDITION_USER_MAX_CHARS}`)),
        h(AutoTextarea, {
          id: 'pw-compare-input',
          className: 'pw-textarea pw-auditionInput',
          rows: 2,
          disabled: roundActive || state.phase === 'revealed',
          'aria-describedby': 'pw-compare-hint',
          value: state.prompt,
          maxLength: AUDITION_USER_MAX_CHARS,
          placeholder: t('workbench.comparePromptPlaceholder'),
          onChange: (event) => dispatch({ type: 'prompt', value: event.target.value }),
          onKeyDown: (event) => {
            if (event.key !== 'Enter' || event.shiftKey) return
            if (event.nativeEvent?.isComposing === true || event.keyCode === 229) return
            event.preventDefault()
            startRound()
          },
        }))

      const idleView = h(React.Fragment, null,
        state.notice !== null
          ? h('div', { className: 'pw-notice pw-auditionFeedback', role: 'status' }, t(state.notice))
          : null,
        baselineSection,
        sameAsBaseline
          ? h('p', { className: 'pw-hint pw-compareSame', role: 'status' }, t('workbench.compareSameDraft'))
          : null,
        h('div', { className: 'pw-compareForm' },
          h(AiModelPicker, {
            id: 'pw-compare-model',
            catalog: aiModelCatalog,
            status: aiModelStatus,
            choice: aiModelChoice,
            disabled: false,
            onChoose: onChooseAiModel,
            t,
          }),
          promptField,
          h('p', { id: 'pw-compare-hint', className: 'pw-hint' }, t('workbench.auditionInputHint', { count: promptLength, max: AUDITION_USER_MAX_CHARS })),
          h('div', { className: 'pw-callout', role: 'note' }, h('p', null, t('workbench.compareCost'))),
          h('div', { className: 'pw-actions' },
            h('button', {
              type: 'button',
              className: 'pw-btn pw-btnPrimary',
              disabled: !canStart,
              onClick: startRound,
            }, t('workbench.compareStart')))),
        tallyLine)

      const cardFor = (slot) => {
        const result = round.results[slot]
        const running = result.status === 'running'
        const key = `${round.id}:${slot}`
        return h('div', {
          key: `compare-card-${slot}`,
          className: `pw-compareCard pw-compareCard-${result.status}`,
          role: 'group',
          'aria-label': t('workbench.compareSlot', { slot }),
        },
          h('div', { className: 'pw-compareCardHead' },
            h('span', { className: 'pw-compareSlot' }, t('workbench.compareSlot', { slot })),
            result.status === 'failed'
              ? h('span', { className: 'pw-compareSlotStatus' }, t('workbench.compareSlotFailed'))
              : null),
          h(AiThinkingBlock, {
            text: result.reasoning,
            streaming: running,
            truncated: result.reasoningTruncated === true,
            t,
            open: state.thinkingOpen[key] === true,
            onToggle: (open) => dispatch({ type: 'thinking', slot, open }),
          }),
          result.text.length > 0
            ? h('div', { className: 'pw-compareReply' },
              h(AiMarkdown, { text: result.text, streaming: running, t }),
              result.truncated === true ? h('p', { className: 'pw-auditionTruncated' }, t('workbench.auditionTruncated')) : null)
            : null,
          running ? h(AiGenerationProgress, { progress: result.progress, startedAt: result.startedAt, t }) : null)
      }

      const activeView = round === null ? null : h(React.Fragment, null,
        h('div', { className: 'pw-comparePromptBox' },
          h('div', { className: 'pw-compareSectionHead' }, t('workbench.comparePromptTitle')),
          h('p', { className: 'pw-comparePromptText' }, round.prompt)),
        h('p', { className: 'pw-hint' }, t('workbench.compareModelPinned', { model: modelSummary })),
        h('div', { className: 'pw-compareCards' }, COMPARE_SLOTS.map(slot => cardFor(slot))),
        state.phase === 'running'
          ? h('div', { className: 'pw-actions' },
            h('button', { type: 'button', className: 'pw-btn', onClick: stopRound }, t('workbench.compareStop')))
          : null,
        state.phase === 'failed'
          ? h(React.Fragment, null,
            state.error !== null ? h('div', { className: 'pw-alert', role: 'alert' }, describeError(errorWithCode(state.error), t)) : null,
            h('div', { className: 'pw-actions' },
              h('button', {
                type: 'button',
                className: 'pw-btn pw-btnPrimary',
                disabled: !canStart,
                onClick: startRound,
              }, t('workbench.compareRetry')),
              h('button', { type: 'button', className: 'pw-btn', onClick: resetRound }, t('workbench.compareBackToSettings'))))
          : null,
        state.phase === 'judging'
          ? h('div', { className: 'pw-compareDecision', role: 'group', 'aria-label': t('workbench.compareJudgingHint') },
            h('p', { className: 'pw-hint' }, t('workbench.compareJudgingHint')),
            h('div', { className: 'pw-compareVerdicts' },
              h('button', {
                type: 'button', className: 'pw-btn pw-btnPrimary',
                onClick: () => dispatch({ type: 'verdict', choice: 'slot1' }),
              }, t('workbench.compareChooseSlot', { slot: 1 })),
              h('button', {
                type: 'button', className: 'pw-btn',
                onClick: () => dispatch({ type: 'verdict', choice: 'same' }),
              }, t('workbench.compareChooseSame')),
              h('button', {
                type: 'button', className: 'pw-btn pw-btnPrimary',
                onClick: () => dispatch({ type: 'verdict', choice: 'slot2' }),
              }, t('workbench.compareChooseSlot', { slot: 2 }))))
          : null,
        reveal !== null
          ? h(React.Fragment, null,
            h('div', { className: 'pw-compareReveal', role: 'status' },
              h('p', null, t('workbench.compareRevealBaseline', {
                slot: reveal.baselineSlot,
                name: round.names.baseline.length > 0 ? round.names.baseline : t('workbench.auditionPersonaFallback'),
              })),
              h('p', null, t('workbench.compareRevealCurrent', {
                slot: reveal.currentSlot,
                name: round.names.current.length > 0 ? round.names.current : t('workbench.auditionPersonaFallback'),
              })),
              h('p', { className: 'pw-compareVerdictLine' }, t('workbench.compareVerdictLine', {
                verdict: t(round.outcome === 'baseline'
                  ? 'workbench.compareOutcomeBaseline'
                  : round.outcome === 'current'
                    ? 'workbench.compareOutcomeCurrent'
                    : 'workbench.compareOutcomeSame'),
              }))),
            tallyLine,
            h('div', { className: 'pw-actions' },
              h('button', { type: 'button', className: 'pw-btn', onClick: resetRound }, t('workbench.compareRepeat')),
              h('button', {
                type: 'button',
                className: 'pw-btn',
                disabled: !canCaptureBaseline,
                onClick: captureBaseline,
              }, t('workbench.compareUpdateBaseline'))))
          : null)

      return h(React.Fragment, null,
        state.phase === 'idle' ? idleView : activeView,
        h('p', { className: 'pw-hint pw-auditionPrivacy' }, t('workbench.comparePrivacy')))
    }
