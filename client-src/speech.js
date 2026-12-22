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
    const personaNativeSpeechSupportStore = {
      detected: false,
      listeners: new Set(),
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

    function personaNativeSpeechDetected(root) {
      const scope = root === undefined ? (typeof document === 'undefined' ? null : document) : root
      if (scope === null || scope === undefined || typeof scope.querySelector !== 'function') return false
      try {
        return scope.querySelector('[data-read-aloud]') !== null
      } catch {
        return false
      }
    }

    function personaNativeSpeechSupportSubscribe(listener) {
      personaNativeSpeechSupportStore.listeners.add(listener)
      return () => { personaNativeSpeechSupportStore.listeners.delete(listener) }
    }

    function personaNativeSpeechSupportGetSnapshot() {
      return personaNativeSpeechSupportStore.detected
    }

    function personaNativeSpeechSupportPublish(detected) {
      if (personaNativeSpeechSupportStore.detected === detected) return
      personaNativeSpeechSupportStore.detected = detected
      for (const listener of [...personaNativeSpeechSupportStore.listeners]) listener()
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
      personaNativeSpeechSupportPublish(active || personaNativeSpeechDetected())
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
        personaNativeSpeechSupportPublish(false)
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

    function usePersonaNativeSpeechSupported() {
      return useSyncExternalStore(personaNativeSpeechSupportSubscribe, personaNativeSpeechSupportGetSnapshot)
    }

    const personaVoiceCatalogStore = {
      snapshot: { status: 'loading', sources: [] },
      listeners: new Set(),
      promise: null,
    }

    function personaVoiceCatalogSubscribe(listener) {
      personaVoiceCatalogStore.listeners.add(listener)
      return () => { personaVoiceCatalogStore.listeners.delete(listener) }
    }

    function personaVoiceCatalogGetSnapshot() {
      return personaVoiceCatalogStore.snapshot
    }

    function personaVoiceCatalogPublish(snapshot) {
      personaVoiceCatalogStore.snapshot = snapshot
      for (const listener of [...personaVoiceCatalogStore.listeners]) listener()
    }

    function normalizePersonaVoice(raw, sourceId) {
      if (typeof raw === 'string' && raw.trim().length > 0) {
        const id = raw.trim()
        return { id, ref: voiceRef(sourceId, id) }
      }
      if (raw === null || typeof raw !== 'object' || typeof raw.id !== 'string' || raw.id.trim().length === 0) return null
      const id = raw.id.trim()
      return {
        id,
        ref: voiceRef(sourceId, id),
        locale: typeof raw.locale === 'string' ? raw.locale : '',
        gender: typeof raw.gender === 'string' ? raw.gender : '',
      }
    }

    function normalizePersonaVoiceSource(raw, fallbackId) {
      if (raw === null || typeof raw !== 'object') return null
      const id = typeof raw.id === 'string' && raw.id.trim().length > 0
        ? raw.id.trim()
        : fallbackId
      if (typeof id !== 'string' || id.length === 0) return null
      const voices = Array.isArray(raw.voices)
        ? raw.voices.map(voice => normalizePersonaVoice(voice, id)).filter(voice => voice !== null)
        : []
      const seen = new Set()
      const unique = voices.filter(voice => {
        if (seen.has(voice.id)) return false
        seen.add(voice.id)
        return true
      })
      return {
        id,
        name: typeof raw.name === 'string' && raw.name.trim().length > 0 ? raw.name.trim() : id,
        availability: raw.availability === 'ready' ? 'ready' : 'unavailable',
        reason: typeof raw.reason === 'string' ? raw.reason : '',
        voices: unique,
      }
    }

    function normalizePersonaVoiceCatalog(payload) {
      const received = Array.isArray(payload && payload.sources) ? payload.sources : []
      const sources = received.map(source => normalizePersonaVoiceSource(source)).filter(source => source !== null)
      if (!received.some(source => source && source.id === 'dsh')) {
        const legacy = normalizePersonaVoiceSource({
          id: 'dsh',
          name: typeof (payload && payload.providerName) === 'string' ? payload.providerName : '',
          availability: payload && payload.availability,
          reason: payload && payload.availability === 'ready' ? '' : 'tts-unavailable',
          voices: payload && Array.isArray(payload.voices) ? payload.voices : [],
        }, 'dsh')
        if (legacy !== null) {
          const index = sources.findIndex(source => source.id === 'dsh')
          if (index === -1) sources.unshift(legacy)
          else sources[index] = legacy
        }
      }
      return { status: 'ready', sources }
    }

    function personaVoiceCatalogLoad(force = false) {
      if (personaVoiceCatalogStore.promise !== null) return personaVoiceCatalogStore.promise
      if (!force && personaVoiceCatalogStore.snapshot.status === 'ready') {
        return Promise.resolve(personaVoiceCatalogStore.snapshot)
      }
      const pending = (async () => {
        try {
          const response = await fetch(`${BASE}/tts`, { headers: { accept: 'application/json' } })
          const payload = await readJson(response)
          if (!response.ok || payload === null || typeof payload !== 'object') throw new Error('TTS catalog unavailable')
          personaVoiceCatalogPublish(normalizePersonaVoiceCatalog(payload))
        } catch {
          if (personaVoiceCatalogStore.snapshot.status !== 'ready') {
            personaVoiceCatalogPublish({ status: 'error', sources: [] })
          }
        }
        return personaVoiceCatalogStore.snapshot
      })()
      personaVoiceCatalogStore.promise = pending
      void pending.finally(() => {
        if (personaVoiceCatalogStore.promise === pending) personaVoiceCatalogStore.promise = null
      })
      return pending
    }

    function personaVoiceLookup(catalog, ref) {
      const parsed = parseVoiceRef(ref)
      if (parsed.voice.length === 0) return null
      const normalizedRef = voiceRef(parsed.source, parsed.voice)
      const source = catalog.sources.find(item => item.id === parsed.source)
      const voice = source && source.voices.find(item => item.id === parsed.voice)
      return {
        ref: normalizedRef,
        id: parsed.voice,
        sourceId: parsed.source,
        sourceName: source ? source.name : parsed.source,
        source,
        voice,
        available: voice !== undefined && source !== undefined && source.availability === 'ready',
      }
    }

    function personaVoiceRefLabel(info, t) {
      if (info === null) return ''
      const name = info.sourceId === 'dsh'
        ? (info.id === 'stella' || info.id === 'tide'
          ? t(`workbench.voiceName.${info.id}`)
          : info.id)
        : info.id.replace(/Neural$/, '').split('-').pop()
      if (info.voice === undefined) return name
      const locale = typeof info.voice.locale === 'string' && info.voice.locale.length > 0
        ? t(`workbench.voiceLocale.${info.voice.locale}`)
        : ''
      const gender = info.voice.gender === 'female' || info.voice.gender === 'male'
        ? t(`workbench.voiceGender.${info.voice.gender}`)
        : ''
      return [name, locale, gender].filter(part => part.length > 0).join(' · ')
    }

    function usePersonaVoiceCatalog() {
      const snapshot = useSyncExternalStore(personaVoiceCatalogSubscribe, personaVoiceCatalogGetSnapshot)
      useEffect(() => { void personaVoiceCatalogLoad() }, [])
      return snapshot
    }
