    const AI_MODEL_PREFERENCE_KEY = 'dsh.persona-workbench.ai-model.v1'
    const AI_MODEL_DEFAULT_VALUE = '__dsh_default_model__'

    function normalizeAiModelRef(value) {
      if (value === null || typeof value !== 'object' || Array.isArray(value)) return null
      const valid = part => typeof part === 'string' && part.length > 0 && part.length <= 200 && !/[\u0000-\u001f\u007f]/.test(part)
      if (!valid(value.provider) || !valid(value.model)) return null
      return { provider: value.provider, model: value.model }
    }

    function aiModelStorage(storage) {
      if (storage !== undefined) return storage
      try {
        return globalThis.localStorage
      } catch {
        return null
      }
    }

    function readAiModelPreference(storage) {
      try {
        const target = aiModelStorage(storage)
        if (target === null || typeof target?.getItem !== 'function') return null
        const raw = target.getItem(AI_MODEL_PREFERENCE_KEY)
        if (typeof raw !== 'string' || raw.length === 0 || raw.length > 1000) return null
        return normalizeAiModelRef(JSON.parse(raw))
      } catch {
        return null
      }
    }

    function writeAiModelPreference(choice, storage) {
      try {
        const target = aiModelStorage(storage)
        if (target === null) return
        const normalized = normalizeAiModelRef(choice)
        if (normalized === null) {
          if (typeof target.removeItem === 'function') target.removeItem(AI_MODEL_PREFERENCE_KEY)
        } else if (typeof target.setItem === 'function') {
          target.setItem(AI_MODEL_PREFERENCE_KEY, JSON.stringify(normalized))
        }
      } catch {
        // Storage can be unavailable or read-only; the in-memory choice still works.
      }
    }

    function normalizeAiModelCatalog(payload) {
      const empty = { catalogAvailable: false, providers: [], defaultSelection: null }
      if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) return empty
      const providers = []
      const seenProviders = new Set()
      if (Array.isArray(payload.providers)) {
        for (const provider of payload.providers.slice(0, 100)) {
          if (provider === null || typeof provider !== 'object' || Array.isArray(provider)) continue
          if (typeof provider.id !== 'string' || provider.id.length === 0 || provider.id.length > 200 || seenProviders.has(provider.id)) continue
          seenProviders.add(provider.id)
          const models = []
          const seenModels = new Set()
          if (Array.isArray(provider.models)) {
            for (const model of provider.models.slice(0, 500)) {
              if (model === null || typeof model !== 'object' || Array.isArray(model)) continue
              if (typeof model.id !== 'string' || model.id.length === 0 || model.id.length > 200 || seenModels.has(model.id)) continue
              seenModels.add(model.id)
              models.push({
                id: model.id,
                name: typeof model.name === 'string' && model.name.trim().length > 0 ? model.name.slice(0, 300) : model.id,
              })
            }
          }
          if (models.length === 0) continue
          providers.push({
            id: provider.id,
            name: typeof provider.name === 'string' && provider.name.trim().length > 0 ? provider.name.slice(0, 300) : provider.id,
            models,
          })
        }
      }
      const rawDefault = normalizeAiModelRef(payload.defaultSelection)
      const defaultSelection = rawDefault === null ? null : {
        ...rawDefault,
        available: providers.some(provider => provider.id === rawDefault.provider
          && provider.models.some(model => model.id === rawDefault.model)),
      }
      return { catalogAvailable: payload.catalogAvailable === true, providers, defaultSelection }
    }

    function aiModelOptionValue(choice) {
      const normalized = normalizeAiModelRef(choice)
      return normalized === null ? AI_MODEL_DEFAULT_VALUE : JSON.stringify(normalized)
    }

    function parseAiModelOptionValue(value) {
      if (value === AI_MODEL_DEFAULT_VALUE) return null
      try {
        return normalizeAiModelRef(JSON.parse(value))
      } catch {
        return null
      }
    }

    function aiModelInCatalog(catalog, choice) {
      const normalized = normalizeAiModelRef(choice)
      if (normalized === null) return false
      return catalog.providers.some(provider => provider.id === normalized.provider
        && provider.models.some(model => model.id === normalized.model))
    }

    function aiModelDisplayName(catalog, choice) {
      const normalized = normalizeAiModelRef(choice)
      if (normalized === null) return ''
      const provider = catalog.providers.find(item => item.id === normalized.provider)
      const model = provider?.models.find(item => item.id === normalized.model)
      if (provider !== undefined && model !== undefined) return `${provider.name} · ${model.name}`
      return `${normalized.provider} · ${normalized.model}`
    }

    function aiModelRequestSelection(choice) {
      const normalized = normalizeAiModelRef(choice)
      return normalized === null ? undefined : { provider: normalized.provider, model: normalized.model }
    }

    function AiModelPicker(props) {
      const { catalog, status, choice, disabled, onChoose, t, id = 'pw-ai-model' } = props
      const selected = normalizeAiModelRef(choice)
      const listed = selected !== null && aiModelInCatalog(catalog, selected)
      const ready = status === 'ready' && catalog.catalogAvailable === true
      const hint = status === 'loading'
        ? t('workbench.aiModelLoading')
        : selected !== null && !listed
          ? t('workbench.aiModelSavedHint')
          : ready && catalog.providers.length > 0
            ? t('workbench.aiModelHint')
            : ready
              ? t('workbench.aiModelEmpty')
              : t('workbench.aiModelUnavailable')
      const defaultLabel = catalog.defaultSelection === null
        ? t('workbench.aiModelFollowDefault')
        : t('workbench.aiModelFollowDefaultNamed', { model: aiModelDisplayName(catalog, catalog.defaultSelection) })
      const options = [h('option', { key: AI_MODEL_DEFAULT_VALUE, value: AI_MODEL_DEFAULT_VALUE }, defaultLabel)]
      if (selected !== null && !listed) {
        options.push(h('option', { key: AI_MODEL_DEFAULT_VALUE + ':saved', value: aiModelOptionValue(selected) },
          t('workbench.aiModelSavedChoice', { model: aiModelDisplayName(catalog, selected) })))
      }
      if (catalog.catalogAvailable === true) {
        for (const provider of catalog.providers) {
          options.push(h('optgroup', { key: provider.id, label: provider.name },
            provider.models.map(model => h('option', {
              key: `${provider.id}:${model.id}`,
              value: aiModelOptionValue({ provider: provider.id, model: model.id }),
            }, model.name))))
        }
      }
      return h('div', { className: 'pw-field pw-aiModelField' },
        h('label', { htmlFor: id }, h('span', null, t('workbench.aiModelLabel'))),
        h('select', {
          id,
          className: 'pw-input',
          value: aiModelOptionValue(selected),
          disabled,
          'aria-describedby': `${id}-hint`,
          onChange: (event) => { onChoose(parseAiModelOptionValue(event.target.value)) },
        }, options),
        h('p', { id: `${id}-hint`, className: 'pw-hint' }, hint))
    }
