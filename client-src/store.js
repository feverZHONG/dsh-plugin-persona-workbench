    function normalizePublicPersona(value) {
      if (value === null || typeof value !== 'object' || Array.isArray(value)) return null
      if (typeof value.id !== 'string' || value.id.length === 0 || !Number.isInteger(value.revision)) return null
      return value
    }

    function createWorkbenchStore() {
      let snapshot = {
        status: 'loading',
        personas: [],
        selections: {},
        error: null,
        pending: 0,
        focusPersonaId: null,
      }
      const listeners = new Set()
      const emit = () => {
        for (const listener of [...listeners]) listener()
      }
      const update = (patch) => {
        snapshot = { ...snapshot, ...patch }
        emit()
      }
      let loadPromise = null
      let mutationEpoch = 0
      let refreshSequence = 0
      let activeMutations = 0
      let refreshInFlight = 0
      let refreshQueued = false
      let refreshRequests = 0
      let channel = null
      let channelListener = null
      const queueRefresh = () => {
        refreshRequests += 1
        refreshQueued = true
        if (activeMutations === 0) void refresh()
      }
      if (typeof BroadcastChannel === 'function') {
        try {
          channel = new BroadcastChannel('dsh.persona-workbench')
          channelListener = queueRefresh
          channel.addEventListener('message', channelListener)
        } catch {
          channel = null
          channelListener = null
        }
      }

      async function request(path, init) {
        let response
        try {
          response = await fetch(path, init)
        } catch (error) {
          if (error && error.name === 'AbortError') throw errorWithCode('ai-cancelled')
          throw errorWithCode('network', error && error.message ? error.message : 'Network request failed')
        }
        const payload = await readJson(response)
        if (!response.ok) {
          const code = payload && typeof payload.code === 'string' ? payload.code : 'http'
          const message = payload && typeof payload.message === 'string' ? payload.message : `HTTP ${response.status}`
          throw errorWithCode(code, message)
        }
        return normalizePayload(payload)
      }

      async function requestAiProgress(path, input, onProgress, signal) {
        let response
        try {
          response = await fetch(path, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              accept: `${AI_STREAM_MEDIA_TYPE}, application/json;q=0.9`,
            },
            body: JSON.stringify(input),
            signal,
          })
        } catch (error) {
          if (signal?.aborted || (error && error.name === 'AbortError')) throw errorWithCode('ai-cancelled')
          throw errorWithCode('ai-connection-lost')
        }
        const text = await readAiProgressResponse(response, onProgress, signal)
        return { text }
      }

      async function requestAudition(input, handlers, signal) {
        let response
        try {
          response = await fetch(`${BASE}/audition/stream`, {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              accept: `${AI_STREAM_MEDIA_TYPE}, application/json;q=0.9`,
            },
            body: JSON.stringify(input),
            signal,
          })
        } catch (error) {
          if (signal?.aborted || (error && error.name === 'AbortError')) throw errorWithCode('ai-cancelled')
          throw errorWithCode('ai-connection-lost')
        }
        return await readAuditionResponse(response, handlers, signal)
      }

      function readState() {
        return request(`${BASE}/state`, { headers: { accept: 'application/json' } })
      }

      function load() {
        if (loadPromise !== null) return loadPromise
        const epoch = mutationEpoch
        update({ status: 'loading', error: null })
        loadPromise = (async () => {
          try {
            const payload = await readState()
            if (epoch !== mutationEpoch) return
            update({ status: 'ready', ...payload, error: null })
          } catch (error) {
            if (epoch !== mutationEpoch) return
            update({ status: 'error', error })
          } finally {
            loadPromise = null
          }
        })()
        return loadPromise
      }

      async function refresh() {
        const epoch = mutationEpoch
        const requestedAt = refreshRequests
        const sequence = ++refreshSequence
        refreshInFlight += 1
        try {
          const payload = await readState()
          if (sequence !== refreshSequence) return
          if (epoch !== mutationEpoch || requestedAt !== refreshRequests) {
            refreshQueued = true
            return
          }
          refreshQueued = false
          update({ status: 'ready', ...payload, error: null })
        } catch {
          // Keep the last good snapshot; the next focus or explicit retry reads again.
        } finally {
          refreshInFlight -= 1
          if (refreshInFlight === 0 && activeMutations === 0 && refreshQueued) {
            refreshQueued = false
            void refresh()
          }
        }
      }

      async function mutate(path, body, apply) {
        activeMutations += 1
        if (refreshInFlight > 0) {
          refreshRequests += 1
          refreshQueued = true
        }
        update({ pending: snapshot.pending + 1 })
        try {
          const payload = await request(path, {
            method: 'POST',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: JSON.stringify(body),
          })
          const nextState = apply(payload, snapshot)
          mutationEpoch += 1
          update({ status: 'ready', personas: nextState.personas, selections: nextState.selections, error: null })
          if (channel !== null) channel.postMessage({ type: 'changed' })
          return { ...payload, personas: snapshot.personas, selections: snapshot.selections }
        } finally {
          update({ pending: snapshot.pending - 1 })
          activeMutations -= 1
          if (activeMutations === 0 && refreshInFlight === 0 && refreshQueued) {
            refreshQueued = false
            void refresh()
          }
        }
      }

      return {
        source: {
          getSnapshot: () => snapshot,
          subscribe: (listener) => {
            listeners.add(listener)
            return () => { listeners.delete(listener) }
          },
        },
        load,
        refresh,
        savePersona: (input) => mutate(`${BASE}/personas/save`, input, (payload, current) => {
          const saved = normalizePublicPersona(payload.savedPersona)
          if (saved === null) return { personas: current.personas, selections: current.selections }
          const index = current.personas.findIndex(persona => persona.id === saved.id)
          return {
            personas: index === -1
              ? [...current.personas, saved]
              : current.personas.map(persona => persona.id === saved.id ? saved : persona),
            selections: current.selections,
          }
        }),
        previewPersona: (input) => request(`${BASE}/personas/preview`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify(input),
        }),
        aiImportPersona: (input, onProgress, signal) => requestAiProgress(`${BASE}/personas/ai-import`, input, onProgress, signal),
        aiAssistPersona: (input, onProgress, signal) => requestAiProgress(`${BASE}/personas/ai-assist`, input, onProgress, signal),
        auditionChat: (input, handlers, signal) => requestAudition(input, handlers, signal),
        aiModels: async (signal) => {
          const payload = await request(`${BASE}/ai/models`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', accept: 'application/json' },
            body: '{}',
            signal,
          })
          return payload.aiModels
        },
        personaHistory: (id, signal) => request(`${BASE}/personas/history`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({ id }),
          signal,
        }),
        importPersonas: (input) => mutate(`${BASE}/personas/import`, input, (payload, current) => {
          const imported = (payload.importedPersonas ?? []).map(normalizePublicPersona).filter(persona => persona !== null)
          return { personas: [...current.personas, ...imported], selections: current.selections }
        }),
        deletePersona: (id) => mutate(`${BASE}/personas/delete`, { id }, (payload, current) => ({
          personas: current.personas.filter(persona => persona.id !== payload.deletedPersonaId),
          selections: payload.selections ?? current.selections,
        })),
        selectPersona: (sessionId, personaId) => mutate(`${BASE}/sessions/select`, { sessionId, personaId }, (payload, current) => ({
          personas: current.personas,
          selections: payload.selections ?? current.selections,
        })),
        focusPersona: (personaId) => {
          update({ focusPersonaId: typeof personaId === 'string' ? personaId : null })
        },
        clearFocusPersona: () => {
          if (snapshot.focusPersonaId !== null) update({ focusPersonaId: null })
        },
        dispose: () => {
          if (channel !== null) {
            if (channelListener !== null) channel.removeEventListener('message', channelListener)
            channel.close()
            channel = null
            channelListener = null
          }
        },
      }
    }
