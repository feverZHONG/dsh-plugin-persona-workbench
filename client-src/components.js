    function PersonaGlyph({ size }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 36 36',
        fill: 'none',
        'aria-hidden': true,
        style: { display: 'block' },
      },
      h('circle', { cx: 16, cy: 14, r: 5.5, stroke: 'currentColor', strokeWidth: 2.4 }),
      h('path', {
        d: 'M6.5 29.5c0-5.3 4.3-9.5 9.5-9.5s9.5 4.2 9.5 9.5',
        stroke: 'currentColor',
        strokeWidth: 2.4,
        strokeLinecap: 'round',
      }),
      h('path', {
        d: 'M27.5 7.5l1.4 3.6 3.6 1.4-3.6 1.4-1.4 3.6-1.4-3.6-3.6-1.4 3.6-1.4 1.4-3.6z',
        fill: 'currentColor',
      }))
    }

    function PersonaPanelIcon({ size }) {
      return h(PersonaGlyph, { size })
    }

    function AutoTextarea(inputProps) {
      const { inputRef, ...props } = inputProps
      const ref = useRef(null)
      const scheduleRef = useRef(null)
      useEffect(() => {
        if (inputRef === undefined || inputRef === null) return undefined
        inputRef.current = ref.current
        return () => { inputRef.current = null }
      }, [inputRef])
      useEffect(() => {
        const element = ref.current
        if (element === null) return undefined
        let lastWidth = -1
        let frame = null
        const cancel = () => {
          if (frame === null) return
          if (typeof window.cancelAnimationFrame === 'function') window.cancelAnimationFrame(frame)
          else window.clearTimeout(frame)
          frame = null
        }
        const resize = () => {
          frame = null
          lastWidth = element.clientWidth
          const border = element.offsetHeight - element.clientHeight
          element.style.height = 'auto'
          const target = element.scrollHeight + border
          if (Math.abs(element.offsetHeight - target) > 1) element.style.height = `${target}px`
        }
        const schedule = () => {
          if (frame !== null) return
          frame = typeof window.requestAnimationFrame === 'function'
            ? window.requestAnimationFrame(resize)
            : window.setTimeout(resize, 0)
        }
        const onResize = () => {
          if (element.clientWidth === lastWidth) return
          schedule()
        }
        scheduleRef.current = schedule
        schedule()
        if (typeof ResizeObserver !== 'undefined') {
          const observer = new ResizeObserver(onResize)
          observer.observe(element)
          window.addEventListener('persona-workbench:resize', schedule)
          return () => {
            scheduleRef.current = null
            cancel()
            observer.disconnect()
            window.removeEventListener('persona-workbench:resize', schedule)
          }
        }
        window.addEventListener('resize', onResize)
        window.addEventListener('persona-workbench:resize', schedule)
        return () => {
          scheduleRef.current = null
          cancel()
          window.removeEventListener('resize', onResize)
          window.removeEventListener('persona-workbench:resize', schedule)
        }
      }, [])
      useEffect(() => {
        if (scheduleRef.current !== null) scheduleRef.current()
      }, [props.value, props.disabled])
      return h('textarea', { rows: 1, ...props, ref })
    }

    function PersonaAvatar(props) {
      const { src, className, label, decorative = false } = props
      const [failedSrc, setFailedSrc] = useState(null)
      if (typeof src !== 'string' || src.length === 0 || failedSrc === src) return null
      return h('img', {
        className,
        src,
        alt: decorative ? '' : label,
        title: label,
        draggable: false,
        'aria-hidden': decorative ? true : undefined,
        onError: () => { setFailedSrc(src) },
      })
    }

    function PersonaSessionHeaderAvatar(props) {
      const { usePersonaWorkbench, sessionId, t } = props
      const state = usePersonaWorkbench(snapshot => snapshot)
      const persona = sessionPersona(state, sessionId)
      if (persona === undefined || typeof persona.avatar !== 'string' || persona.avatar.length === 0) return null
      const label = t('header.personaAvatar', { name: personaOptionLabel(persona, state.personas) })
      return h(React.Fragment, null,
        h(PersonaAvatar, { src: persona.avatar, className: 'pw-headerAvatar', label, decorative: false }))
    }

    function PersonaToolbar(props) {
      const { usePersonaWorkbench, selectPersona, retryLoad, openWorkbench, t, sessionId } = props
      const state = usePersonaWorkbench(snapshot => snapshot)
      const [actionError, setActionError] = useState(null)
      const [acting, setActing] = useState(false)
      const activeId = state.selections[sessionId]
      const active = activeId === undefined ? undefined : state.personas.find(persona => persona.id === activeId)
      const disabled = acting || state.pending > 0

      useEffect(() => {
        setActionError(null)
        setActing(false)
      }, [sessionId])

      const applySelection = (personaId) => {
        if (acting) return
        setActing(true)
        setActionError(null)
        Promise.resolve()
          .then(() => selectPersona(personaId))
          .catch((error) => { setActionError(error) })
          .finally(() => { setActing(false) })
      }

      const children = []
      if (state.status === 'loading') {
        children.push(h('span', { key: 'loading', className: 'pw-toolbarLabel' }, t('toolbar.loading')))
      } else if (state.status === 'error') {
        children.push(h('span', { key: 'label', className: 'pw-toolbarLabel' }, t('toolbar.label')))
        children.push(h('span', { key: 'error', className: 'pw-toolbarStatus', role: 'alert' }, describeError(state.error, t)))
        children.push(h('button', {
          key: 'retry',
          type: 'button',
          className: 'pw-link',
          onClick: () => { void retryLoad() },
        }, t('toolbar.retry')))
      } else if (state.personas.length === 0) {
        children.push(h('span', { key: 'label', className: 'pw-toolbarLabel' }, t('toolbar.label')))
        children.push(h('span', { key: 'empty', className: 'pw-toolbarStatus' }, t('toolbar.empty')))
        children.push(h('button', {
          key: 'open',
          type: 'button',
          className: 'pw-link',
          onClick: () => { openWorkbench(null) },
        }, t('toolbar.open')))
      } else {
        children.push(h('label', { key: 'label', className: 'pw-toolbarLabel', htmlFor: 'pw-toolbar-select' }, t('toolbar.label')))
        if (active !== undefined && typeof active.avatar === 'string' && active.avatar.length > 0) {
          children.push(h(PersonaAvatar, {
            key: 'avatar',
            src: active.avatar,
            className: 'pw-toolbarAvatar',
            label: personaOptionLabel(active, state.personas),
            decorative: true,
          }))
        }
        children.push(h('select', {
          key: 'select',
          id: 'pw-toolbar-select',
          className: 'pw-select',
          value: active === undefined ? '' : active.id,
          disabled,
          'aria-busy': disabled,
          'aria-label': t('toolbar.label'),
          title: active === undefined ? t('toolbar.none') : personaOptionLabel(active, state.personas),
          onChange: (event) => { applySelection(event.target.value === '' ? null : event.target.value) },
        },
        h('option', { value: '' }, t('toolbar.none')),
        state.personas.map(persona => h('option', { key: persona.id, value: persona.id }, personaOptionLabel(persona, state.personas)))))
        if (disabled) {
          children.push(h('span', { key: 'switching', className: 'pw-toolbarStatus', role: 'status' }, t('toolbar.switching')))
        }
        children.push(h('button', {
          key: 'open',
          type: 'button',
          className: 'pw-link',
          onClick: () => { openWorkbench(active === undefined ? null : active.id) },
        }, t('toolbar.open')))
      }

      if (actionError !== null) {
        children.push(h('span', { key: 'actionError', className: 'pw-toolbarError', role: 'alert' }, describeError(actionError, t)))
      }

      return h('div', { className: 'pw-toolbar' },
        h('div', { className: 'pw-toolbarInner', role: 'group', 'aria-label': t('toolbar.label') }, children))
    }

    function EmotionFeedbackEditor(props) {
      const { value, onChange, disabled, t, idPrefix } = props
      const feedback = value !== null && typeof value === 'object' && !Array.isArray(value)
        ? value
        : emptyEmotionFeedback()
      const updateCell = (emotion, tier, next) => {
        const current = feedback[emotion] !== null && typeof feedback[emotion] === 'object' && !Array.isArray(feedback[emotion])
          ? feedback[emotion]
          : {}
        onChange({ ...feedback, [emotion]: { ...current, [tier]: next } })
      }
      const cells = []
      cells.push(h('div', { key: 'corner', 'aria-hidden': true }))
      for (const [tier, tierLabelKey] of EMOTION_TIER_OPTIONS) {
        cells.push(h('div', { key: `header-${tier}`, className: 'pw-emotionHeader' }, t(tierLabelKey)))
      }
      for (const [emotion, emotionLabelKey] of EMOTION_OPTIONS) {
        const label = t(emotionLabelKey)
        const tiers = feedback[emotion] !== null && typeof feedback[emotion] === 'object' && !Array.isArray(feedback[emotion])
          ? feedback[emotion]
          : {}
        cells.push(h('div', { key: `label-${emotion}`, className: 'pw-emotionRowLabel' }, label))
        for (const [tier, tierLabelKey] of EMOTION_TIER_OPTIONS) {
          cells.push(h(AutoTextarea, {
            key: `cell-${emotion}-${tier}`,
            id: `${idPrefix}-${emotion}-${tier}`,
            className: 'pw-textarea',
            disabled,
            value: typeof tiers[tier] === 'string' ? tiers[tier] : '',
            maxLength: LIMITS.emotionCellLength,
            'aria-label': `${label} · ${t(tierLabelKey)}`,
            onChange: (event) => updateCell(emotion, tier, event.target.value),
          }))
        }
      }
      return h('div', { className: 'pw-emotionEditor' },
        h('div', { className: 'pw-emotionGrid' }, cells),
        h('div', { className: 'pw-emotionNote' },
          h('label', { htmlFor: `${idPrefix}-note` }, t('workbench.emotionFeedbackNoteLabel')),
          h(AutoTextarea, {
            id: `${idPrefix}-note`,
            className: 'pw-textarea',
            disabled,
            value: typeof feedback.note === 'string' ? feedback.note : '',
            maxLength: LIMITS.emotionNoteLength,
            placeholder: t('workbench.emotionFeedbackNotePlaceholder'),
            onChange: (event) => onChange({ ...feedback, note: event.target.value }),
      })))
    }

    function ContextGroupEditor(props) {
      const { value, onChange, disabled, t } = props
      const groups = normalizeContextGroups(value)
      const activeCount = CONTEXT_GROUPS.filter(key => groups[key] !== false).length
      const setAll = (enabled) => {
        const next = {}
        for (const key of CONTEXT_GROUPS) next[key] = enabled
        onChange(next)
      }
      return h('div', { className: 'pw-contextGroups' },
        h('div', { className: 'pw-contextGroupGrid' },
          CONTEXT_GROUPS.map(key => h('label', { key, className: 'pw-check' },
            h('input', {
              type: 'checkbox',
              disabled,
              checked: groups[key] !== false,
              onChange: (event) => onChange({ ...groups, [key]: event.target.checked }),
            }),
            h('span', null, t(`workbench.contextGroup.${key}`))))),
        h('div', { className: 'pw-actions' },
          h('button', {
            type: 'button',
            className: 'pw-link',
            disabled,
            onClick: () => setAll(true),
          }, t('workbench.contextGroupsEnableAll')),
          h('button', {
            type: 'button',
            className: 'pw-link',
            disabled,
            onClick: () => setAll(false),
          }, t('workbench.contextGroupsDisableAll')),
          h('span', { className: 'pw-counter' }, t('workbench.contextGroupsActive', {
            count: activeCount,
            total: CONTEXT_GROUPS.length,
          }))))
    }

    function VoicePreviewButton(props) {
      const { voice, disabled, t } = props
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState(null)
      const [notice, setNotice] = useState(null)
      const speech = usePersonaSpeechState()
      const nativeActive = usePersonaNativeSpeechState()
      const nativeDetected = usePersonaNativeSpeechSupported()
      const catalog = usePersonaVoiceCatalog()
      const key = `persona-voice-preview:${voice}`
      const active = speech.key === key && (speech.phase === 'loading' || speech.phase === 'playing')
      const blocked = nativeActive && !active
      const voiceInfo = catalog.status === 'ready' ? personaVoiceLookup(catalog, voice) : null

      useEffect(() => {
        setError(null)
        setNotice(null)
        return () => {
          if (personaSpeechStore.snapshot.key === key) personaSpeechStop()
        }
      }, [key])

      const onClick = async () => {
        if (active) {
          personaSpeechStop()
          return
        }
        if (busy || blocked || disabled || voice.trim().length === 0) return
        if (personaNativeSpeechActive()) {
          setError(errorWithCode('read-aloud-busy'))
          return
        }
        personaSpeechUnlock()
        const request = personaSpeechStartRequest()
        setBusy(true)
        setError(null)
        setNotice(null)
        try {
          const payload = await requestPersonaSpeech('/tts/preview', {
            voice,
            text: t('workbench.voicePreviewText'),
          }, request.signal)
          if (!personaSpeechRequestCurrent(request.sequence)) return
          const started = await personaSpeechPlay(key, payload.audio)
          if (!started) return
          const notes = []
          if (payload.fallback === true) notes.push(t('workbench.voicePreviewFallback'))
          if (!personaNativeSpeechDetected()) notes.push(t('workbench.nativeReadAloudUnverified'))
          if (notes.length > 0) setNotice(notes.join(' '))
        } catch (error) {
          if (error && error.name === 'AbortError') return
          if (!personaSpeechRequestCurrent(request.sequence)) return
          setError(error && typeof error.code === 'string' ? error : errorWithCode('tts-failed'))
        } finally {
          personaSpeechFinishRequest(request.sequence)
          setBusy(false)
        }
      }

      return h('div', { className: 'pw-voicePreview' },
        h('button', {
          type: 'button',
          className: 'pw-btn',
          disabled: busy || blocked || (!active && (disabled || voice.trim().length === 0)),
          title: blocked
            ? t('workbench.nativeReadAloudBusy')
            : voiceInfo !== null && voiceInfo.sourceId === 'edge'
              ? t('workbench.voicePreviewEdgeTooltip')
              : t('workbench.voicePreviewTooltip'),
          'aria-pressed': active,
          onClick: () => { void onClick() },
        }, busy
          ? t('workbench.voicePreviewLoading')
          : active
            ? t('workbench.voicePreviewStop')
            : t('workbench.voicePreview')),
        blocked ? h('p', { className: 'pw-hint', role: 'status' }, t('workbench.nativeReadAloudBusy')) : null,
        error !== null ? h('p', { className: 'pw-hint', role: 'alert' }, describeError(error, t)) : null,
        notice !== null ? h('p', { className: 'pw-hint', role: 'status' }, notice) : null)
    }

    function PersonaReadAloudAction(props) {
      const { sessionId, messageId, usePersonaWorkbench, t } = props
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState(null)
      const [notice, setNotice] = useState(null)
      const speech = usePersonaSpeechState()
      const nativeActive = usePersonaNativeSpeechState()
      const nativeDetected = usePersonaNativeSpeechSupported()
      const catalog = usePersonaVoiceCatalog()
      const savedVoice = usePersonaWorkbench(state => {
        const id = state.selections[sessionId]
        if (typeof id !== 'string') return ''
        const persona = state.personas.find(item => item.id === id)
        return persona !== undefined && typeof persona.voice === 'string' ? persona.voice : ''
      })
      const key = `persona-message:${sessionId}:${messageId}`
      const active = speech.key === key && (speech.phase === 'loading' || speech.phase === 'playing')
      const blocked = nativeActive && !active
      const voiceInfo = typeof savedVoice === 'string' && savedVoice.length > 0 && catalog.status === 'ready'
        ? personaVoiceLookup(catalog, savedVoice)
        : null
      const voiceAvailable = voiceInfo !== null && voiceInfo.available === true
      const unavailable = !active && savedVoice.length > 0 && catalog.status !== 'loading' && !voiceAvailable
      const unavailableCode = catalog.status === 'error'
        ? 'tts-catalog-unavailable'
        : voiceInfo === null || voiceInfo.source === undefined || voiceInfo.voice === undefined
          ? 'tts-voice-unavailable'
          : voiceInfo.sourceId === 'edge'
            ? 'tts-edge-unavailable'
            : 'tts-unavailable'
      const unavailableMessage = t(`error.${unavailableCode}`)

      useEffect(() => {
        if (active && !voiceAvailable) personaSpeechStop()
      }, [voiceAvailable, active])

      useEffect(() => {
        if (nativeActive) return
        setError(current => current !== null && current.code === 'read-aloud-busy' ? null : current)
      }, [nativeActive])
      useEffect(() => {
        if (nativeActive || nativeDetected) setNotice(null)
      }, [nativeActive, nativeDetected])

      if (catalog.status === 'loading' || typeof savedVoice !== 'string' || savedVoice.length === 0) return null

      const label = busy
        ? t('workbench.readAloudLoading')
        : active
          ? t('workbench.readAloudStop')
          : t('workbench.readAloud')
      const onClick = async () => {
        if (active) {
          personaSpeechStop()
          return
        }
        if (busy) return
        if (blocked) {
          setError(errorWithCode('read-aloud-busy'))
          return
        }
        if (!voiceAvailable) {
          setError(errorWithCode(catalog.status === 'error' ? 'tts-catalog-unavailable' : unavailableCode))
          return
        }
        if (personaNativeSpeechActive()) {
          setError(errorWithCode('read-aloud-busy'))
          return
        }
        personaSpeechUnlock()
        const request = personaSpeechStartRequest()
        setBusy(true)
        setError(null)
        setNotice(null)
        try {
          const payload = await requestPersonaSpeech('/tts/read', {
            sessionId,
            messageId,
          }, request.signal)
          if (!personaSpeechRequestCurrent(request.sequence)) return
          const started = await personaSpeechPlay(key, payload.audio)
          if (started && !personaNativeSpeechDetected()) setNotice(t('workbench.nativeReadAloudUnverified'))
        } catch (error) {
          if (error && error.name === 'AbortError') return
          if (!personaSpeechRequestCurrent(request.sequence)) return
          setError(error && typeof error.code === 'string' ? error : errorWithCode('tts-failed'))
          setNotice(null)
        } finally {
          personaSpeechFinishRequest(request.sequence)
          setBusy(false)
        }
      }

      return h('span', {
        style: { display: 'inline-flex', alignItems: 'center', gap: '4px', verticalAlign: 'middle' },
      },
        h('button', {
          type: 'button',
          title: blocked
            ? t('workbench.nativeReadAloudBusy')
            : unavailable
              ? unavailableMessage
              : voiceInfo !== null && voiceInfo.sourceId === 'edge'
                ? t('workbench.readAloudEdgeTooltip')
                : t('workbench.readAloudTooltip'),
          'aria-label': blocked
            ? t('workbench.nativeReadAloudBusy')
            : unavailable
              ? unavailableMessage
              : label,
          'aria-pressed': active,
          'aria-disabled': busy || blocked || unavailable ? true : undefined,
          disabled: busy,
          onClick: () => { void onClick() },
          style: {
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '24px',
            height: '24px',
            padding: '0',
            border: '0',
            borderRadius: '6px',
            background: 'transparent',
            color: active ? 'var(--dsw-alias-brand-primary)' : 'var(--dsw-alias-label-secondary)',
            cursor: busy ? 'wait' : blocked || unavailable ? 'not-allowed' : 'pointer',
            opacity: busy || blocked || unavailable ? 0.5 : 1,
          },
        }, active
          ? h('svg', { width: 16, height: 16, viewBox: '0 0 24 24', 'aria-hidden': true },
            h('rect', { x: 7, y: 7, width: 10, height: 10, rx: 1, fill: 'currentColor' }))
          : h('svg', {
            width: 16,
            height: 16,
            viewBox: '0 0 24 24',
            fill: 'none',
            stroke: 'currentColor',
            strokeWidth: 1.8,
            strokeLinecap: 'round',
            strokeLinejoin: 'round',
            'aria-hidden': true,
          },
          h('path', { d: 'M4 9v6h4l5 4V5L8 9H4z', fill: 'currentColor', stroke: 'none' }),
          h('path', { d: 'M16 9a4 4 0 0 1 0 6' }),
          h('path', { d: 'M18.5 6.5a7 7 0 0 1 0 11' }))),
        error !== null
          ? h('span', {
            role: 'alert',
            title: describeError(error, t),
            style: {
              maxWidth: '160px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              color: 'var(--dsw-alias-state-error-primary)',
              fontSize: '11px',
            },
          }, describeError(error, t))
          : null,
        notice !== null
          ? h('span', {
            role: 'status',
            title: notice,
            style: {
              maxWidth: '160px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              color: 'var(--dsw-alias-state-warn-primary)',
              fontSize: '11px',
            },
          }, notice)
          : null)
    }

    function PersonaHistoryPanel(props) {
      const {
        history, entries, selectedEntry, diffs, currentRevision, currentUpdatedAt,
        dirty, restoreConfirm, t, closeRef, onClose, onRetry, onSelect, onRestore,
        onConfirmRestore, onCancelRestore,
      } = props
      const currentLabel = t('workbench.historyRevision', { revision: currentRevision })
      const currentTime = historyTimeText(currentUpdatedAt)
      const currentMeta = currentTime.length > 0
        ? t('workbench.historyCurrentMeta', { version: currentLabel, time: currentTime })
        : t('workbench.historyCurrentVersion', { version: currentLabel })
      const activeRevision = selectedEntry !== undefined ? selectedEntry.revision : null
      let content
      if (history.status === 'loading') {
        content = h('p', { className: 'pw-hint', role: 'status' }, t('workbench.historyLoading'))
      } else if (history.status === 'error') {
        content = h('div', { className: 'pw-alert', role: 'alert' },
          h('p', null, describeError(history.error, t)),
          h('div', { className: 'pw-actions' },
            h('button', {
              type: 'button',
              className: 'pw-btn',
              onClick: onRetry,
            }, t('workbench.retry'))))
      } else if (entries.length === 0) {
        content = h('div', { className: 'pw-historyEmpty' },
          h('strong', null, t('workbench.historyEmptyTitle')),
          h('span', null, t('workbench.historyEmptyBody')))
      } else {
        content = h('div', { className: 'pw-historyLayout' },
          h('div', { className: 'pw-historyList', role: 'group', 'aria-label': t('workbench.historyListLabel') },
            [...entries].reverse().map(entry => h('button', {
              key: entry.revision,
              type: 'button',
              className: entry.revision === activeRevision ? 'pw-historyItem pw-historyItemActive' : 'pw-historyItem',
              'aria-pressed': entry.revision === activeRevision,
              onClick: () => { onSelect(entry.revision) },
            },
            h('span', { className: 'pw-historyRevision' }, t('workbench.historyRevision', { revision: entry.revision })),
            h('span', { className: 'pw-historyTime' }, historyTimeText(entry.savedAt))))),
          h('div', { className: 'pw-historyDetail', role: 'region', 'aria-label': t('workbench.historyDetailLabel') },
            selectedEntry === undefined
              ? h('p', { className: 'pw-hint' }, t('workbench.historySelectHint'))
              : h('div', { className: 'pw-historyDiff' },
                h('h3', null, t('workbench.historyCompareTitle', {
                  revision: selectedEntry.revision,
                  current: currentRevision,
                })),
                dirty ? h('p', { className: 'pw-hint' }, t('workbench.historyDraftNote')) : null,
                diffs.length === 0
                  ? h('p', { className: 'pw-hint' }, t('workbench.historyNoDiff'))
                  : diffs.map(row => h('div', { key: row.field, className: 'pw-historyDiffRow' },
                    h('h4', null, row.label),
                    h('div', { className: 'pw-historyDiffCols' },
                      h('div', { className: 'pw-historyDiffColumn' },
                        h('span', { className: 'pw-historyDiffLabel' }, t('workbench.historyBefore')),
                        h('pre', { className: 'pw-historyValue' }, row.before)),
                      h('div', { className: 'pw-historyDiffColumn' },
                        h('span', { className: 'pw-historyDiffLabel' }, t('workbench.historyAfter')),
                        h('pre', { className: 'pw-historyValue' }, row.after))))),
                restoreConfirm
                  ? h('div', { className: 'pw-callout', role: 'group', 'aria-label': t('workbench.historyRestoreDirty') },
                    h('p', null, t('workbench.historyRestoreDirty')),
                    h('div', { className: 'pw-actions' },
                      h('button', {
                        type: 'button',
                        className: 'pw-btn pw-btnPrimary',
                        onClick: onConfirmRestore,
                      }, t('workbench.historyRestoreConfirm')),
                      h('button', {
                        type: 'button',
                        className: 'pw-btn',
                        onClick: onCancelRestore,
                      }, t('workbench.historyRestoreCancel'))))
                  : h('div', { className: 'pw-actions' },
                    h('button', {
                      type: 'button',
                      className: 'pw-btn pw-btnPrimary',
                      onClick: onRestore,
                    }, t('workbench.historyRestore'))))))
      }
      return h('section', {
        className: 'pw-card pw-editor pw-history',
        'aria-label': t('workbench.historyTitle'),
        'aria-busy': history.status === 'loading',
        onKeyDown: (event) => {
          if (event.key !== 'Escape') return
          event.stopPropagation()
          if (restoreConfirm) onCancelRestore()
          else onClose()
        },
      },
      h('div', { className: 'pw-editorHeader' },
        h('div', null,
          h('h2', null, t('workbench.historyTitle')),
          h('span', { className: 'pw-historyCurrent' }, currentMeta)),
        h('button', {
          ref: closeRef,
          type: 'button',
          className: 'pw-btn',
          onClick: onClose,
        }, t('workbench.historyClose'))),
      h('p', { className: 'pw-hint' }, t('workbench.historyHint', { limit: HISTORY_LIMIT })),
      content)
    }

    function BirthdayEditor(props) {
      const { value, onChange, disabled, t, idPrefix } = props
      const birthday = value !== null && typeof value === 'object' ? value : { year: '', month: '', day: '' }
      const year = typeof birthday.year === 'string' ? birthday.year : ''
      const month = typeof birthday.month === 'string' ? birthday.month : ''
      const day = typeof birthday.day === 'string' ? birthday.day : ''
      const effectiveYear = /^\d{4}$/.test(year) ? Number(year) : null
      const update = (field, next) => {
        const nextBirthday = { ...birthday, [field]: next }
        if (field !== 'day' && nextBirthday.day.length > 0) {
          const monthNumber = Number(nextBirthday.month)
          const yearNumber = /^\d{4}$/.test(nextBirthday.year) ? Number(nextBirthday.year) : null
          const limit = monthNumber >= 1 && monthNumber <= 12
            ? birthdayDaysInMonth(monthNumber, yearNumber)
            : 31
          if (Number(nextBirthday.day) > limit) nextBirthday.day = ''
        }
        onChange(nextBirthday)
      }
      const monthNumber = Number(month)
      const dayLimit = monthNumber >= 1 && monthNumber <= 12
        ? birthdayDaysInMonth(monthNumber, effectiveYear)
        : 31
      return h('div', { className: 'pw-birthdayRow' },
        h('input', {
          id: `${idPrefix}-year`,
          className: 'pw-input',
          type: 'text',
          inputMode: 'numeric',
          maxLength: 4,
          disabled,
          value: year,
          placeholder: t('workbench.birthdayYearPlaceholder'),
          'aria-label': t('workbench.birthdayYearLabel'),
          onChange: (event) => update('year', event.target.value.replace(/\D/g, '').slice(0, 4)),
        }),
        h('select', {
          id: `${idPrefix}-month`,
          className: 'pw-input',
          disabled,
          value: month,
          'aria-label': t('workbench.birthdayMonthLabel'),
          onChange: (event) => update('month', event.target.value),
        },
          h('option', { value: '' }, t('workbench.birthdayMonthPlaceholder')),
          Array.from({ length: 12 }, (_, index) => {
            const monthNumber = index + 1
            return h('option', { key: monthNumber, value: String(monthNumber).padStart(2, '0') },
              t('workbench.birthdayMonthOption', { month: monthNumber }))
          })),
        h('select', {
          id: `${idPrefix}-day`,
          className: 'pw-input',
          disabled,
          value: day,
          'aria-label': t('workbench.birthdayDayLabel'),
          onChange: (event) => update('day', event.target.value),
        },
          h('option', { value: '' }, t('workbench.birthdayDayPlaceholder')),
          Array.from({ length: dayLimit }, (_, index) => {
            const dayNumber = index + 1
            return h('option', { key: dayNumber, value: String(dayNumber).padStart(2, '0') },
              t('workbench.birthdayDayOption', { day: dayNumber }))
          })))
    }

    function RelationshipEditor(props) {
      const { value, onChange, disabled, t, idPrefix } = props
      const rows = Array.isArray(value) ? value : []
      const updateRow = (index, field, next) => {
        onChange(rows.map((item, itemIndex) => itemIndex === index ? { ...item, [field]: next } : item))
      }
      const removeRow = (index) => {
        onChange(rows.filter((_, itemIndex) => itemIndex !== index))
      }
      const addRow = () => {
        if (rows.length >= LIMITS.relationshipCount) return
        onChange([...rows, { name: '', alias: '', relation: '', detail: '' }])
      }
      return h('div', { className: 'pw-relationshipEditor' },
        h('div', { className: 'pw-relationshipList' },
          rows.map((row, index) => {
            const name = typeof row.name === 'string' ? row.name : ''
            const alias = typeof row.alias === 'string' ? row.alias : ''
            const relation = typeof row.relation === 'string' ? row.relation : ''
            const detail = typeof row.detail === 'string' ? row.detail : ''
            return h('div', { key: stableRowKey(row), className: 'pw-relationshipRow' },
              h('div', { className: 'pw-relationshipColumn' },
                h('label', { htmlFor: `${idPrefix}-name-${index}` }, t('workbench.relationshipNetworkName')),
                h(AutoTextarea, {
                  id: `${idPrefix}-name-${index}`,
                  className: 'pw-textarea',
                  disabled,
                  value: name,
                  maxLength: LIMITS.relationshipFieldLength,
                  placeholder: t('workbench.relationshipNetworkNamePlaceholder'),
                  onChange: (event) => updateRow(index, 'name', event.target.value),
                })),
              h('div', { className: 'pw-relationshipColumn' },
                h('label', { htmlFor: `${idPrefix}-alias-${index}` }, t('workbench.relationshipNetworkAlias')),
                h(AutoTextarea, {
                  id: `${idPrefix}-alias-${index}`,
                  className: 'pw-textarea',
                  disabled,
                  value: alias,
                  maxLength: LIMITS.relationshipFieldLength,
                  placeholder: t('workbench.relationshipNetworkAliasPlaceholder'),
                  onChange: (event) => updateRow(index, 'alias', event.target.value),
                })),
              h('div', { className: 'pw-relationshipColumn' },
                h('label', { htmlFor: `${idPrefix}-relation-${index}` }, t('workbench.relationshipNetworkRelation')),
                h(AutoTextarea, {
                  id: `${idPrefix}-relation-${index}`,
                  className: 'pw-textarea',
                  disabled,
                  value: relation,
                  maxLength: LIMITS.relationshipFieldLength,
                  placeholder: t('workbench.relationshipNetworkRelationPlaceholder'),
                  onChange: (event) => updateRow(index, 'relation', event.target.value),
                })),
              h('div', { className: 'pw-relationshipColumn pw-relationshipColumnDetail' },
                h('label', { htmlFor: `${idPrefix}-detail-${index}` }, t('workbench.relationshipNetworkDetail')),
                h(AutoTextarea, {
                  id: `${idPrefix}-detail-${index}`,
                  className: 'pw-textarea',
                  disabled,
                  value: detail,
                  maxLength: LIMITS.relationshipDetailLength,
                  placeholder: t('workbench.relationshipNetworkDetailPlaceholder'),
                  onChange: (event) => updateRow(index, 'detail', event.target.value),
                })),
              h('button', {
                type: 'button',
                className: 'pw-btn pw-btnDanger pw-relationshipRemove',
                disabled,
                onClick: () => removeRow(index),
              }, t('workbench.removeRelationship')))
          })),
        h('div', { className: 'pw-actions' },
          h('button', {
            type: 'button',
            className: 'pw-btn',
            disabled: disabled || rows.length >= LIMITS.relationshipCount,
            onClick: addRow,
          }, t('workbench.addRelationship'))))
    }

    function OptionCombo(props) {
      const { id, value, options, placeholder, maxLength, disabled, t, ariaLabel, onChange } = props
      const [focused, setFocused] = useState(false)
      const [text, setText] = useState(() => optionDisplayText(value, options, t))
      useEffect(() => {
        if (!focused) setText(optionDisplayText(value, options, t))
      }, [focused, options, t, value])
      return h('div', { className: 'pw-combo' },
        h('input', {
          id,
          className: 'pw-input',
          type: 'text',
          value: text,
          placeholder,
          maxLength,
          disabled,
          autoComplete: 'off',
          'aria-label': ariaLabel,
          onFocus: () => {
            setFocused(true)
            setText(optionDisplayText(value, options, t))
          },
          onBlur: () => { setFocused(false) },
          onChange: (event) => {
            const next = event.target.value
            setText(next)
            onChange(matchOptionInput(next, options, t))
          },
        }))
    }

    function LanguageSwitcher(props) {
      const { active, setLocale, t } = props
      const [open, setOpen] = useState(false)
      const rootRef = useRef(null)
      const triggerRef = useRef(null)
      const itemRefs = useRef([])
      const effective = active === 'zh' ? 'zh' : 'en'
      const options = [
        { id: 'zh', label: '简体中文' },
        { id: 'en', label: 'English' },
      ]

      useEffect(() => {
        if (!open) return undefined
        const onOutside = (event) => {
          if (rootRef.current !== null && !rootRef.current.contains(event.target)) setOpen(false)
        }
        const onKeyDown = (event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            setOpen(false)
            if (triggerRef.current !== null) triggerRef.current.focus()
            return
          }
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Home' && event.key !== 'End') return
          const items = itemRefs.current.filter(item => item !== null)
          if (items.length === 0) return
          event.preventDefault()
          const current = items.indexOf(document.activeElement)
          let next
          if (event.key === 'Home') next = 0
          else if (event.key === 'End') next = items.length - 1
          else if (event.key === 'ArrowDown') next = (current + 1 + items.length) % items.length
          else next = (current - 1 + items.length) % items.length
          items[next].focus()
        }
        document.addEventListener('mousedown', onOutside)
        document.addEventListener('keydown', onKeyDown)
        const frame = window.requestAnimationFrame(() => {
          const selected = options.findIndex(option => option.id === active)
          const item = itemRefs.current[selected >= 0 ? selected : 0]
          if (item !== undefined && item !== null) item.focus()
        })
        return () => {
          window.cancelAnimationFrame(frame)
          document.removeEventListener('mousedown', onOutside)
          document.removeEventListener('keydown', onKeyDown)
        }
      }, [open, active])

      const choose = (id) => {
        setOpen(false)
        setLocale(id)
        if (triggerRef.current !== null) triggerRef.current.focus()
      }

      const check = h('svg', {
        width: 14,
        height: 14,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 2,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
      }, h('path', { d: 'm5 12 4 4L19 6' }))
      const menu = open
        ? h('div', {
          className: 'pw-languageMenu',
          id: 'pw-language-menu',
          role: 'menu',
          'aria-label': t('language.menu'),
        }, options.map((option, index) => {
          const selected = active === option.id
          return h('button', {
            key: option.id,
            ref: (node) => { itemRefs.current[index] = node },
            type: 'button',
            role: 'menuitemradio',
            'aria-checked': selected,
            className: 'pw-languageItem',
            onClick: () => choose(option.id),
          }, h('span', null, option.label), selected ? check : null)
        }))
        : null
      return h('div', { className: 'pw-language', ref: rootRef },
        h('button', {
          ref: triggerRef,
          type: 'button',
          className: 'pw-languageButton',
          title: t('language.label'),
          'aria-label': t('language.label'),
          'aria-haspopup': 'menu',
          'aria-expanded': open,
          'aria-controls': open ? 'pw-language-menu' : undefined,
          onClick: () => setOpen(value => !value),
        },
        h('svg', {
          width: 16,
          height: 16,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.7,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': true,
        },
        h('circle', { cx: 12, cy: 12, r: 9 }),
        h('path', { d: 'M3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3Z' })),
        h('span', { className: 'pw-languageCode', 'aria-hidden': true }, effective === 'zh' ? '中' : 'EN')),
        menu)
    }

    function ImportPreviewField(props) {
      const {
        definition, draft, included, locked, currentText, t,
        onToggle, onChange, onDialogueChange, onAddDialogue, onRemoveDialogue,
      } = props
      const label = t(definition.label)
      const requiredMark = definition.required === true
        ? h('span', { className: 'pw-required', title: t('workbench.required'), 'aria-hidden': true }, '*')
        : null
      const disabled = locked || !included
      const head = h('label', { className: 'pw-check' },
        h('input', {
          type: 'checkbox',
          checked: included,
          disabled: locked,
          onChange: () => onToggle(definition.field),
        }),
        h('span', { className: 'pw-importFieldName' }, label, requiredMark))
      if (definition.kind === 'boolean') {
        return h('div', { className: 'pw-importField' }, head)
      }
      const current = typeof currentText === 'string' && currentText.length > 0
        ? h('details', { className: 'pw-aiCurrent' },
          h('summary', null, t('workbench.aiAssistCurrentValue')),
          h('pre', { className: 'pw-aiCurrentBody' }, currentText))
        : null
      let control = null
      if (definition.kind === 'text') {
        control = h('input', {
          className: 'pw-input',
          type: 'text',
          value: typeof draft[definition.field] === 'string' ? draft[definition.field] : '',
          maxLength: definition.maxLength,
          disabled,
          'aria-label': label,
          onChange: (event) => onChange(definition.field, event.target.value),
        })
      } else if (definition.kind === 'textarea') {
        control = h(AutoTextarea, {
          className: 'pw-textarea',
          value: typeof draft[definition.field] === 'string' ? draft[definition.field] : '',
          maxLength: definition.maxLength,
          disabled,
          'aria-label': label,
          onChange: (event) => onChange(definition.field, event.target.value),
        })
      } else if (definition.kind === 'combo') {
        control = h(OptionCombo, {
          id: `pw-import-${definition.field}`,
          value: typeof draft[definition.field] === 'string' ? draft[definition.field] : '',
          options: definition.options,
          placeholder: definition.placeholderKey === undefined ? '' : t(definition.placeholderKey),
          maxLength: definition.maxLength,
          disabled,
          t,
          ariaLabel: label,
          onChange: (value) => onChange(definition.field, value),
        })
      } else if (definition.kind === 'avatar') {
        control = h('div', { className: 'pw-avatarRow' },
          typeof draft.avatar === 'string' && draft.avatar.length > 0
            ? h('img', { className: 'pw-avatarImage', src: draft.avatar, alt: label })
            : null)
      } else if (definition.kind === 'birthday') {
        control = h(BirthdayEditor, {
          value: draft.birthday,
          onChange: (value) => onChange('birthday', value),
          disabled,
          t,
          idPrefix: 'pw-import-birthday',
        })
      } else if (definition.kind === 'relationships') {
        control = h(RelationshipEditor, {
          value: draft.relationships,
          onChange: (value) => onChange('relationships', value),
          disabled,
          t,
          idPrefix: 'pw-import-relationship',
        })
      } else if (definition.kind === 'emotion') {
        control = h(EmotionFeedbackEditor, {
          value: draft.emotionFeedback,
          onChange: (value) => onChange('emotionFeedback', value),
          disabled,
          t,
          idPrefix: 'pw-import-emotion',
        })
      } else if (definition.kind === 'contextGroups') {
        control = h(ContextGroupEditor, {
          value: draft.contextGroups,
          onChange: (value) => onChange('contextGroups', value),
          disabled,
          t,
        })
      } else if (definition.kind === 'dialogues') {
        const dialogues = Array.isArray(draft.dialogues) ? draft.dialogues : []
        control = h('div', { className: 'pw-importDialogues' },
          h('div', { className: 'pw-dialogueList' },
              dialogues.map((dialogue, index) => h('div', { key: stableRowKey(dialogue), className: 'pw-dialogueRow' },
              h('div', { className: 'pw-dialogueColumn' },
                h('label', { htmlFor: `pw-import-dialogue-q-${index}` }, `Q${index + 1}`),
                h(AutoTextarea, {
                  id: `pw-import-dialogue-q-${index}`,
                  className: 'pw-textarea',
                  disabled,
                  value: dialogue.question,
                  maxLength: LIMITS.dialogueLength,
                  onChange: (event) => onDialogueChange(index, 'question', event.target.value),
                })),
              h('div', { className: 'pw-dialogueColumn' },
                h('label', { htmlFor: `pw-import-dialogue-a-${index}` }, `A${index + 1}`),
                h(AutoTextarea, {
                  id: `pw-import-dialogue-a-${index}`,
                  className: 'pw-textarea',
                  disabled,
                  value: dialogue.answer,
                  maxLength: LIMITS.dialogueLength,
                  onChange: (event) => onDialogueChange(index, 'answer', event.target.value),
                })),
              h('button', {
                type: 'button',
                className: 'pw-btn pw-btnDanger pw-dialogueRemove',
                disabled,
                onClick: () => onRemoveDialogue(index),
              }, t('workbench.removeDialogue'))))),
          h('div', { className: 'pw-actions' },
            h('button', {
              type: 'button',
              className: 'pw-btn',
              disabled: disabled || dialogues.length >= LIMITS.dialogueCount,
              onClick: onAddDialogue,
            }, t('workbench.addDialogue'))))
      }
      return h('div', { className: 'pw-importField' },
        head,
        current,
        control)
    }
