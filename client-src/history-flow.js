    function useHistoryFlow(props) {
      const { personaHistory, selectedPersonaId } = props
      const [history, setHistory] = useState(null)
      const [historyRevision, setHistoryRevision] = useState(null)
      const [historyRestoreConfirm, setHistoryRestoreConfirm] = useState(false)
      const historyAbortRef = useRef(null)
      const historyTriggerRef = useRef(null)
      const historyCloseRef = useRef(null)
      const historyOpenRef = useRef(false)

      const stop = () => {
        const controller = historyAbortRef.current
        historyAbortRef.current = null
        if (controller !== null) controller.abort()
      }

      const close = () => {
        stop()
        setHistory(null)
        setHistoryRevision(null)
        setHistoryRestoreConfirm(false)
      }

      const load = async (personaId) => {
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

      const open = (personaId) => {
        stop()
        setHistoryRestoreConfirm(false)
        setHistoryRevision(null)
        setHistory({
          status: 'loading',
          personaId,
          entries: [],
          error: null,
        })
        void load(personaId)
      }

      const reload = () => {
        if (selectedPersonaId === null || history === null) return
        if (selectedPersonaId !== history.personaId) return
        stop()
        setHistoryRestoreConfirm(false)
        setHistoryRevision(null)
        setHistory({
          ...history,
          status: 'loading',
          entries: [],
          error: null,
        })
        void load(history.personaId)
      }

      const selectRevision = (revision) => {
        setHistoryRevision(revision)
        setHistoryRestoreConfirm(false)
      }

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
        if (selectedPersonaId !== null && history.personaId === selectedPersonaId) return
        stop()
        setHistory(null)
        setHistoryRevision(null)
        setHistoryRestoreConfirm(false)
      }, [selectedPersonaId, history])

      useEffect(() => () => {
        const controller = historyAbortRef.current
        historyAbortRef.current = null
        if (controller !== null) controller.abort()
      }, [])

      return {
        history,
        revision: historyRevision,
        restoreConfirm: historyRestoreConfirm,
        triggerRef: historyTriggerRef,
        closeRef: historyCloseRef,
        open,
        reload,
        close,
        selectRevision,
        setRestoreConfirm: setHistoryRestoreConfirm,
      }
    }
