    const PERSONA_NATIVE_SPEECH_SELECTOR = '[data-read-aloud="loading"], [data-read-aloud="playing"]'

    const personaSpeechStore = {
      snapshot: { key: null, phase: 'idle' },
      listeners: new Set(),
      context: null,
      source: null,
      generation: 0,
    }

    const personaNativeSpeechStore = {
      active: false,
      listeners: new Set(),
      observer: null,
    }

    function personaSpeechSubscribe(listener) {
      personaSpeechStore.listeners.add(listener)
      return () => { personaSpeechStore.listeners.delete(listener) }
    }

    function personaSpeechGetSnapshot() {
      return personaSpeechStore.snapshot
    }

    function personaSpeechSet(key, phase) {
      const current = personaSpeechStore.snapshot
      if (current.key === key && current.phase === phase) return
      personaSpeechStore.snapshot = { key, phase }
      for (const listener of [...personaSpeechStore.listeners]) listener()
    }

    function personaSpeechStop() {
      personaSpeechStore.generation += 1
      const source = personaSpeechStore.source
      if (source !== null) {
        source.onended = null
        try { source.stop() } catch {}
        try { source.disconnect() } catch {}
      }
      personaSpeechStore.source = null
      personaSpeechSet(null, 'idle')
    }

    function personaNativeSpeechSubscribe(listener) {
      personaNativeSpeechStore.listeners.add(listener)
      return () => { personaNativeSpeechStore.listeners.delete(listener) }
    }

    function personaNativeSpeechGetSnapshot() {
      return personaNativeSpeechStore.active
    }

    function personaNativeSpeechActive(root) {
      const scope = root === undefined ? (typeof document === 'undefined' ? null : document) : root
      if (scope === null || scope === undefined || typeof scope.querySelector !== 'function') return false
      try {
        return scope.querySelector(PERSONA_NATIVE_SPEECH_SELECTOR) !== null
      } catch {
        return false
      }
    }

    function personaNativeSpeechPublish(active) {
      if (personaNativeSpeechStore.active === active) return
      personaNativeSpeechStore.active = active
      for (const listener of [...personaNativeSpeechStore.listeners]) listener()
    }

    function personaSpeechYield() {
      personaSpeechStop()
      const controller = personaSpeechRequest.controller
      if (controller !== null) controller.abort()
    }

    function personaNativeSpeechRefresh() {
      const active = personaNativeSpeechActive()
      personaNativeSpeechPublish(active)
      if (!active) return
      if (personaSpeechStore.snapshot.phase !== 'idle' || personaSpeechStore.source !== null
        || personaSpeechRequest.controller !== null) {
        personaSpeechYield()
      }
    }

    function personaNativeSpeechWatch() {
      personaNativeSpeechRefresh()
      if (typeof document === 'undefined' || typeof MutationObserver !== 'function') return () => {}
      const target = document.body || document.documentElement
      if (target === null || target === undefined || personaNativeSpeechStore.observer !== null) return () => {}
      let observer
      try {
        observer = new MutationObserver(personaNativeSpeechRefresh)
        observer.observe(target, {
          subtree: true,
          childList: true,
          attributes: true,
          attributeFilter: ['data-read-aloud'],
        })
      } catch {
        return () => {}
      }
      personaNativeSpeechStore.observer = observer
      return () => {
        if (personaNativeSpeechStore.observer !== observer) return
        observer.disconnect()
        personaNativeSpeechStore.observer = null
        personaNativeSpeechPublish(false)
      }
    }

    function personaSpeechUnlock() {
      if (typeof AudioContext !== 'function') return null
      if (personaSpeechStore.context === null) personaSpeechStore.context = new AudioContext()
      const context = personaSpeechStore.context
      if (context.state === 'suspended') void context.resume()
      return context
    }

    async function personaSpeechPlay(key, audioBase64) {
      if (personaNativeSpeechActive()) {
        personaSpeechStop()
        return false
      }
      let bytes
      try {
        bytes = base64ToBytes(audioBase64)
      } catch {
        throw errorWithCode('tts-failed')
      }
      const context = personaSpeechUnlock()
      if (context === null) throw errorWithCode('tts-failed')
      personaSpeechStop()
      const generation = personaSpeechStore.generation
      personaSpeechSet(key, 'loading')
      try {
        const buffer = await context.decodeAudioData(bytes.slice().buffer)
        if (generation !== personaSpeechStore.generation || personaNativeSpeechActive()) {
          if (generation === personaSpeechStore.generation) personaSpeechStop()
          return false
        }
        if (context.state === 'suspended') await context.resume()
        if (generation !== personaSpeechStore.generation || personaNativeSpeechActive()) {
          if (generation === personaSpeechStore.generation) personaSpeechStop()
          return false
        }
        const source = context.createBufferSource()
        source.buffer = buffer
        source.connect(context.destination)
        source.onended = () => {
          if (generation !== personaSpeechStore.generation) return
          personaSpeechStore.source = null
          personaSpeechSet(null, 'idle')
        }
        personaSpeechStore.source = source
        source.start()
        personaSpeechSet(key, 'playing')
        return true
      } catch {
        if (generation === personaSpeechStore.generation) {
          personaSpeechStore.source = null
          personaSpeechSet(null, 'idle')
        }
        throw errorWithCode('tts-failed')
      }
    }

    function personaSpeechClose() {
      personaSpeechStop()
      const context = personaSpeechStore.context
      personaSpeechStore.context = null
      if (context !== null) void context.close()
    }

    const personaSpeechRequest = {
      controller: null,
      sequence: 0,
    }

    function personaSpeechStartRequest() {
      if (personaSpeechRequest.controller !== null) personaSpeechRequest.controller.abort()
      personaSpeechStop()
      personaSpeechRequest.sequence += 1
      const controller = new AbortController()
      personaSpeechRequest.controller = controller
      return { sequence: personaSpeechRequest.sequence, signal: controller.signal }
    }

    function personaSpeechRequestCurrent(sequence) {
      return sequence === personaSpeechRequest.sequence
    }

    function personaSpeechFinishRequest(sequence) {
      if (sequence === personaSpeechRequest.sequence) personaSpeechRequest.controller = null
    }

    async function requestPersonaSpeech(path, body, signal) {
      let response
      try {
        response = await fetch(`${BASE}${path}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify(body),
          signal,
        })
      } catch (error) {
        if (error && error.name === 'AbortError') throw error
        throw errorWithCode('network', error && error.message ? error.message : 'Network request failed')
      }
      const payload = await readJson(response)
      if (!response.ok) {
        const code = payload && typeof payload.code === 'string' ? payload.code : 'http'
        const message = payload && typeof payload.message === 'string' ? payload.message : `HTTP ${response.status}`
        throw errorWithCode(code, message)
      }
      if (payload === null || typeof payload !== 'object'
        || typeof payload.audio !== 'string' || payload.audio.length === 0) {
        throw errorWithCode('tts-failed')
      }
      return payload
    }

    function usePersonaSpeechState() {
      return useSyncExternalStore(personaSpeechSubscribe, personaSpeechGetSnapshot)
    }

    function usePersonaNativeSpeechState() {
      return useSyncExternalStore(personaNativeSpeechSubscribe, personaNativeSpeechGetSnapshot)
    }

    const personaTtsStore = {
      snapshot: {
        status: 'loading',
        available: false,
        voices: [],
        providerName: '',
        availability: 'unavailable',
      },
      listeners: new Set(),
      promise: null,
    }

    function personaTtsSubscribe(listener) {
      personaTtsStore.listeners.add(listener)
      return () => { personaTtsStore.listeners.delete(listener) }
    }

    function personaTtsGetSnapshot() {
      return personaTtsStore.snapshot
    }

    function personaTtsPublish(snapshot) {
      personaTtsStore.snapshot = snapshot
      for (const listener of [...personaTtsStore.listeners]) listener()
    }

    function personaTtsLoad() {
      if (personaTtsStore.promise !== null) return personaTtsStore.promise
      personaTtsStore.promise = (async () => {
        try {
          const response = await fetch(`${BASE}/tts`, { headers: { accept: 'application/json' } })
          const payload = await readJson(response)
          if (!response.ok || payload === null || typeof payload !== 'object') throw new Error('TTS unavailable')
          const voices = Array.isArray(payload.voices) ? payload.voices.filter(voice => typeof voice === 'string') : []
          const availability = typeof payload.availability === 'string' ? payload.availability : 'unavailable'
          personaTtsPublish({
            status: 'ready',
            available: availability === 'ready' && voices.length > 0,
            voices,
            providerName: typeof payload.providerName === 'string' ? payload.providerName : '',
            availability,
          })
        } catch {
          personaTtsPublish({
            status: 'error',
            available: false,
            voices: [],
            providerName: '',
            availability: 'unavailable',
          })
          personaTtsStore.promise = null
        }
        return personaTtsStore.snapshot
      })()
      return personaTtsStore.promise
    }

    function usePersonaTtsStatus() {
      const snapshot = useSyncExternalStore(personaTtsSubscribe, personaTtsGetSnapshot)
      useEffect(() => { void personaTtsLoad() }, [])
      return snapshot
    }
