    const EMPTY_AI_PROGRESS = Object.freeze({
      stage: 'waiting',
      reasoningChars: 0,
      outputChars: 0,
    })

    function emptyAiProgress() {
      return { ...EMPTY_AI_PROGRESS }
    }

    function normalizeAiProgress(value) {
      if (value === null || typeof value !== 'object' || Array.isArray(value)) return null
      if (!AI_PROGRESS_STAGES.includes(value.stage)) return null
      if (!Number.isInteger(value.reasoningChars) || value.reasoningChars < 0) return null
      if (!Number.isInteger(value.outputChars) || value.outputChars < 0) return null
      return {
        stage: value.stage,
        reasoningChars: value.reasoningChars,
        outputChars: value.outputChars,
      }
    }

    function formatAiElapsed(totalSeconds) {
      const safe = Number.isFinite(totalSeconds) ? Math.max(0, Math.floor(totalSeconds)) : 0
      return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`
    }

    function aiStreamError(code, message) {
      const error = errorWithCode(code, message)
      error.aiStreamError = true
      return error
    }

    function emptyAiDisplay() {
      return { reasoning: '', rawText: '', reasoningTruncated: false, outputTruncated: false }
    }

    function appendAiDisplay(display, target, text) {
      const base = display !== null && typeof display === 'object' ? display : emptyAiDisplay()
      const current = typeof base[target] === 'string' ? base[target] : ''
      const maxChars = target === 'reasoning' ? AI_REASONING_DISPLAY_MAX_CHARS : AI_OUTPUT_DISPLAY_MAX_CHARS
      const next = appendCappedText(current, text, maxChars)
      if (next.text === current && next.truncated === false) return base
      const truncatedKey = target === 'reasoning' ? 'reasoningTruncated' : 'outputTruncated'
      const nextDisplay = {
        reasoning: typeof base.reasoning === 'string' ? base.reasoning : '',
        rawText: typeof base.rawText === 'string' ? base.rawText : '',
        reasoningTruncated: base.reasoningTruncated === true,
        outputTruncated: base.outputTruncated === true,
      }
      if (target === 'reasoning' || target === 'rawText') nextDisplay[target] = next.text
      if (next.truncated) nextDisplay[truncatedKey] = true
      return nextDisplay
    }

    /** Merge a terminal AI result with streamed display text, enforcing caps. */
    function displayFromAiResult(current, result) {
      const base = current !== null && typeof current === 'object' ? current : emptyAiDisplay()
      const field = key => result !== null && typeof result === 'object'
        && typeof result[key] === 'string' ? result[key] : null
      const reasoningSource = field('reasoning') ?? (typeof base.reasoning === 'string' ? base.reasoning : '')
      let rawSource = field('rawText')
      if (rawSource === null || rawSource.length === 0) {
        rawSource = typeof base.rawText === 'string' && base.rawText.length > 0
          ? base.rawText
          : (field('text') ?? '')
      }
      const reasoning = appendCappedText('', reasoningSource, AI_REASONING_DISPLAY_MAX_CHARS)
      const rawText = appendCappedText('', rawSource, AI_OUTPUT_DISPLAY_MAX_CHARS)
      return {
        reasoning: reasoning.text,
        rawText: rawText.text,
        reasoningTruncated: base.reasoningTruncated === true
          || (result !== null && typeof result === 'object' && result.reasoningTruncated === true)
          || reasoning.truncated,
        outputTruncated: base.outputTruncated === true
          || (result !== null && typeof result === 'object' && result.outputTruncated === true)
          || rawText.truncated,
      }
    }

    /** Coalesce Markdown text increments so streaming does not re-render per token. */
    function createAiDisplayBatcher(flush, intervalMs = AI_DISPLAY_COALESCE_MS) {
      let buffer = ''
      let timer = null
      const flushNow = () => {
        if (timer !== null) {
          clearTimeout(timer)
          timer = null
        }
        if (buffer.length === 0) return
        const text = buffer
        buffer = ''
        try {
          flush(text)
        } catch {
          // Display observers are advisory and cannot fail the model call.
        }
      }
      const push = (text) => {
        if (typeof text !== 'string' || text.length === 0) return
        buffer += text
        if (timer === null) timer = setTimeout(flushNow, intervalMs)
      }
      return { push, flush: flushNow }
    }

    async function readAiProgressResponse(response, handlers, signal) {
      const observer = typeof handlers === 'function'
        ? { onProgress: handlers }
        : (handlers !== null && typeof handlers === 'object' ? handlers : {})
      const deliver = (name, value) => {
        const target = observer[name]
        if (typeof target !== 'function') return
        try {
          target(value)
        } catch {
          // Display callbacks cannot affect result validation.
        }
      }
      const mediaType = typeof response.headers?.get === 'function'
        ? String(response.headers.get('content-type') ?? '').split(';', 1)[0].trim().toLowerCase()
        : ''
      if (mediaType !== AI_STREAM_MEDIA_TYPE) {
        const payload = await readJson(response)
        if (!response.ok) {
          const code = payload && typeof payload.code === 'string' ? payload.code : 'http'
          const message = payload && typeof payload.message === 'string' ? payload.message : `HTTP ${response.status}`
          throw errorWithCode(code, message)
        }
        if (payload && typeof payload.text === 'string') {
          return {
            text: payload.text,
            ...displayFromAiResult(emptyAiDisplay(), {
              text: payload.text,
              rawText: typeof payload.rawText === 'string' ? payload.rawText : '',
              reasoning: typeof payload.reasoning === 'string' ? payload.reasoning : '',
              reasoningTruncated: payload.reasoningTruncated === true,
              outputTruncated: payload.outputTruncated === true,
            }),
          }
        }
        throw aiStreamError('ai-invalid-stream')
      }
      if (!response.ok) throw aiStreamError('http')
      if (response.body === null || typeof response.body?.getReader !== 'function') {
        throw aiStreamError('ai-invalid-stream')
      }
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let terminal = null
      let accumulatedReasoning = ''
      let accumulatedRawText = ''
      let reasoningTruncated = false
      let outputTruncated = false
      const appendReasoning = (text) => {
        const previousLength = accumulatedReasoning.length
        const next = appendCappedText(accumulatedReasoning, text, AI_REASONING_DISPLAY_MAX_CHARS)
        if (next.text.length > previousLength) {
          accumulatedReasoning = next.text
          deliver('onReasoning', next.text.slice(previousLength))
        }
        if (next.truncated) reasoningTruncated = true
      }
      const appendOutput = (text) => {
        const previousLength = accumulatedRawText.length
        const next = appendCappedText(accumulatedRawText, text, AI_OUTPUT_DISPLAY_MAX_CHARS)
        if (next.text.length > previousLength) {
          accumulatedRawText = next.text
          deliver('onOutput', next.text.slice(previousLength))
        }
        if (next.truncated) outputTruncated = true
      }
      const reasoningBatcher = createAiDisplayBatcher(appendReasoning)
      const outputBatcher = createAiDisplayBatcher(appendOutput)
      const flushDisplay = () => {
        reasoningBatcher.flush()
        outputBatcher.flush()
      }
      const acceptLine = (line) => {
        if (line.trim().length === 0) return
        if (line.length > AI_STREAM_LINE_MAX_CHARS) throw aiStreamError('ai-stream-too-large')
        let event
        try {
          event = JSON.parse(line)
        } catch {
          throw aiStreamError('ai-invalid-stream')
        }
        if (event === null || typeof event !== 'object' || typeof event.type !== 'string') {
          throw aiStreamError('ai-invalid-stream')
        }
        if (event.type === 'progress') {
          const progress = normalizeAiProgress(event)
          if (progress === null) throw aiStreamError('ai-invalid-stream')
          deliver('onProgress', progress)
          return
        }
        if (event.type === 'delta') {
          if (typeof event.text === 'string' && event.text.length > 0) outputBatcher.push(event.text)
          return
        }
        if (event.type === 'reasoning') {
          if (typeof event.text === 'string' && event.text.length > 0) reasoningBatcher.push(event.text)
          return
        }
        if (event.type === 'error') {
          flushDisplay()
          const code = typeof event.code === 'string' && event.code.length > 0 ? event.code : 'ai-failed'
          throw aiStreamError(code, typeof event.message === 'string' ? event.message : code)
        }
        if (event.type === 'result') {
          if (typeof event.text !== 'string' || event.text.length === 0) throw aiStreamError('ai-invalid-stream')
          flushDisplay()
          terminal = {
            text: event.text,
            ...displayFromAiResult({
              reasoning: accumulatedReasoning,
              rawText: accumulatedRawText,
              reasoningTruncated,
              outputTruncated,
            }, event),
          }
          return
        }
        // Unknown event types are reserved for compatible future progress metadata.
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
        if (terminal === null) throw aiStreamError('ai-connection-lost')
        flushDisplay()
        return terminal
      } catch (error) {
        flushDisplay()
        if (signal?.aborted || (error && error.name === 'AbortError')) throw aiStreamError('ai-cancelled')
        if (error && error.aiStreamError === true) throw error
        throw aiStreamError('ai-connection-lost')
      } finally {
        flushDisplay()
        try {
          await reader.cancel()
        } catch {
          // The stream may already be closed or errored.
        }
        try {
          reader.releaseLock()
        } catch {
          // Releasing a reader after a fatal stream error is best-effort.
        }
      }
    }

    const AI_PROGRESS_STAGE_KEYS = {
      waiting: 'workbench.aiStageWaiting',
      reasoning: 'workbench.aiStageReasoning',
      generating: 'workbench.aiStageGenerating',
      finalizing: 'workbench.aiStageFinalizing',
    }

    function AiGenerationProgress(props) {
      const { progress, startedAt, t } = props
      const current = normalizeAiProgress(progress) ?? EMPTY_AI_PROGRESS
      const [now, setNow] = useState(() => Date.now())
      useEffect(() => {
        setNow(Date.now())
        const timer = window.setInterval(() => setNow(Date.now()), 250)
        return () => window.clearInterval(timer)
      }, [startedAt])
      const stageLabel = t(AI_PROGRESS_STAGE_KEYS[current.stage])
      const detail = current.stage === 'reasoning'
        ? t('workbench.aiProgressReasoning', { count: current.reasoningChars })
        : current.stage === 'generating'
          ? t('workbench.aiProgressOutput', { count: current.outputChars })
          : null
      const elapsed = typeof startedAt === 'number' ? Math.floor((now - startedAt) / 1000) : 0
      return h('div', { className: 'pw-aiProgress' },
        h('div', { className: 'pw-aiProgressTop' },
          h('div', { className: 'pw-aiProgressCopy' },
            h('div', {
              className: 'pw-aiProgressStage',
              role: 'status',
              'aria-live': 'polite',
              'aria-atomic': true,
            }, stageLabel),
            detail === null
              ? null
              : h('div', { className: 'pw-aiProgressDetail' }, detail)),
          h('span', { className: 'pw-aiElapsed', role: 'timer' },
            t('workbench.aiProgressElapsed', { time: formatAiElapsed(elapsed) }))),
        h('div', {
          className: 'pw-aiProgressTrack',
          role: 'progressbar',
          'aria-label': t('workbench.aiProgressLabel'),
          'aria-valuetext': stageLabel,
        }, h('div', { className: 'pw-aiProgressBar' })))
    }
