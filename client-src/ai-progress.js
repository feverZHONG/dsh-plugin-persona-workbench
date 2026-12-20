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

    async function readAiProgressResponse(response, onProgress, signal) {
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
        if (payload && typeof payload.text === 'string') return payload.text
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
      const acceptLine = (line) => {
        if (line.trim().length === 0) return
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
          if (typeof onProgress === 'function') {
            try {
              onProgress(progress)
            } catch {
              // Display callbacks cannot affect result validation.
            }
          }
          return
        }
        if (event.type === 'error') {
          const code = typeof event.code === 'string' && event.code.length > 0 ? event.code : 'ai-failed'
          throw aiStreamError(code, typeof event.message === 'string' ? event.message : code)
        }
        if (event.type === 'result') {
          if (typeof event.text !== 'string' || event.text.length === 0) throw aiStreamError('ai-invalid-stream')
          terminal = { text: event.text }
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
          if (done && terminal === null && buffer.length > 0) {
            const line = buffer.replace(/\r$/, '')
            buffer = ''
            acceptLine(line)
          }
        }
        if (terminal === null) throw aiStreamError('ai-connection-lost')
        return terminal.text
      } catch (error) {
        if (signal?.aborted || (error && error.name === 'AbortError')) throw aiStreamError('ai-cancelled')
        if (error && error.aiStreamError === true) throw error
        throw aiStreamError('ai-connection-lost')
      } finally {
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
