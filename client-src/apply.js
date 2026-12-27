    function apply(ctx) {
      const store = createWorkbenchStore()
      void store.load()
      ctx.effect(() => {
        if (typeof document === 'undefined' || document.head === null) return undefined
        const style = document.createElement('style')
        style.setAttribute('data-persona-workbench-style', '')
        style.textContent = CSS
        document.head.appendChild(style)
        return () => {
          if (style.parentNode !== null) style.parentNode.removeChild(style)
        }
      }, 'persona-workbench: styles')
      ctx.effect(() => () => { store.dispose() }, 'persona-workbench: dispose browser state')
      ctx.effect(() => () => { personaSpeechClose() }, 'persona-workbench: close speech audio')
      ctx.effect(() => personaNativeSpeechWatch(), 'persona-workbench: yield speech playback to DSH')
      ctx.effect(() => {
        const onBeforeUnload = (event) => {
          if (!workbenchDraftMemory.dirty) return
          event.preventDefault()
          event.returnValue = ''
        }
        window.addEventListener('beforeunload', onBeforeUnload)
        return () => { window.removeEventListener('beforeunload', onBeforeUnload) }
      }, 'persona-workbench: warn on unsaved draft')
      ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'persona-workbench: dictionaries')
      const t = ctx.locale.bind(NS)

      ctx.effect(() => {
        const onFocus = () => {
          const current = store.source.getSnapshot()
          if (current.status === 'ready') void store.refresh()
          else if (current.status === 'error') void store.load()
          void personaVoiceCatalogLoad(true)
        }
        const onVisibility = () => {
          if (document.visibilityState === 'visible') onFocus()
        }
        window.addEventListener('focus', onFocus)
        document.addEventListener('visibilitychange', onVisibility)
        return () => {
          window.removeEventListener('focus', onFocus)
          document.removeEventListener('visibilitychange', onVisibility)
        }
      }, 'persona-workbench: refresh on focus')

      ctx.effect(() => () => {
        try {
          if (ctx.layout.panelInfo.getSnapshot().activePanelId === PANEL_ID) ctx.layout.selectPanel(null)
        } catch {
          // The layout owner may already be disposing; the panel store also releases missing panels.
        }
      }, 'persona-workbench: leave panel on dispose')

      ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist',
        id: PANEL_ID,
        order: 30,
        locale: NS,
        label: () => t('panel.title'),
      }, PersonaPanelIcon))

      ctx.slots.inject('main', () => ctx.slots.register({
        name: 'main',
        key: PANEL_ID,
        locale: NS,
        inject: () => ({
          hooks: { personaWorkbench: store.source },
          savePersona: store.savePersona,
          previewPersona: store.previewPersona,
          aiImportPersona: store.aiImportPersona,
          aiAssistPersona: store.aiAssistPersona,
          auditionChat: store.auditionChat,
          aiModels: store.aiModels,
          personaHistory: store.personaHistory,
          importPersonas: store.importPersonas,
          deletePersona: store.deletePersona,
          retryLoad: store.load,
          refreshPersonas: store.refresh,
          clearFocusPersona: store.clearFocusPersona,
          localeSnapshot: () => ctx.locale.getSnapshot(),
          subscribeLocale: listener => ctx.locale.subscribe(listener),
          setLocale: id => ctx.locale.setLocale(id),
        }),
      }, PersonaWorkbenchPage))

      ctx.slots.inject('plugins.detail.section', () => ctx.slots.register({
        name: 'plugins.detail.section',
        id: PLUGIN_DETAIL_SECTION_ID,
        order: 80,
        locale: NS,
        inject: () => ({
          openWorkbench: () => openPersonaWorkbenchPanel(ctx.layout),
        }),
      }, PersonaPluginDetailEntry))

      ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
        name: 'conversation.input.dock',
        id: 'persona-workbench',
        order: 15,
        locale: NS,
        inject: sessionId => ({
          hooks: { personaWorkbench: store.source },
          selectPersona: personaId => store.selectPersona(sessionId, personaId),
          retryLoad: store.load,
          openWorkbench: (personaId) => {
            store.focusPersona(personaId)
            ctx.layout.selectPanel(PANEL_ID)
          },
        }),
      }, PersonaToolbar))

      ctx.slots.inject('conversation.session.header.actions', () => ctx.slots.register({
        name: 'conversation.session.header.actions',
        id: 'persona-workbench-avatar',
        order: -20,
        locale: NS,
        inject: () => ({
          hooks: { personaWorkbench: store.source },
        }),
      }, PersonaSessionHeaderAvatar))

      ctx.slots.inject('conversation.chat.assistant-actions', () => ctx.slots.register({
        name: 'conversation.chat.assistant-actions',
        id: 'persona-voice-read',
        order: 30,
        locale: NS,
        inject: () => ({
          hooks: { personaWorkbench: store.source },
        }),
      }, PersonaReadAloudAction))
    }

    return {
      inject: ['slots', 'locale', 'layout'],
      apply,
      __test: {
        locales: { zh, en },
        PERSONA_JSON_TEMPLATE,
        buildPersonaJsonTemplateDocument,
        buildAiImportPayload,
        buildAiAssistPayload,
        aiAssistBlankFields,
        aiAssistFieldBlank,
        aiFieldLimitIssues,
        aiAssistCurrentText,
        normalizeContextGroups,
        defaultContextGroups,
        estimateContextTokens,
        contextUsageSummary,
        sameDraft,
        mergeAiAssistSelection,
        parseAiResponse,
        mergeAiImportSource,
        aiDraftIssues,
        resolveDraftBaseline,
        validateDraft,
        dialogueError,
        relationshipNetworkError,
        parseProfileJson,
        parseProfileText,
        parseCharacterCardJsonText,
        parseCharacterCardPng,
        characterCardToImport,
        buildCharacterCard,
        insertCharacterCardPngText,
        stripCharacterCardPngChunks,
        dataUrlPngBytes,
        characterCardFileName,
        parseCardExampleDialogues,
        crc32,
        requestPersonaSpeech,
        personaNativeSpeechActive,
        personaNativeSpeechDetected,
        personaNativeSpeechSupportGetSnapshot,
        personaNativeSpeechGetSnapshot,
        personaNativeSpeechWatch,
        personaSpeechGetSnapshot,
        personaSpeechPlay,
        personaSpeechStartRequest,
        personaSpeechFinishRequest,
        personaSpeechStop,
        personaSpeechClose,
        normalizePersonaVoiceCatalog,
        personaVoiceLookup,
        personaVoiceRefLabel,
        personaVoiceCatalogLoad,
        personaVoiceCatalogGetSnapshot,
        personaVoiceCatalogStore,
        draftFromPersona,
        historyDraftFromEntry,
        historyDiff,
        personaOptionLabel,
        sessionPersona,
        clampAvatarView,
        avatarCropRect,
        avatarPreviewLayout,
        encodeAvatarWebp,
        avatarDragView,
        avatarZoomView,
        readAvatarDimensions,
        loadAvatarSource,
        normalizePayload,
        draftFromImportPreview,
        createWorkbenchStore,
        emptyAiProgress,
        normalizeAiProgress,
        formatAiElapsed,
        readAiProgressResponse,
        emptyAiDisplay,
        appendAiDisplay,
        displayFromAiResult,
        createAiDisplayBatcher,
        appendCappedText,
        textCodePointCount,
        stableRowKey,
        neutralizeMarkdownImages,
        aiOutputToMarkdown,
        markdownFenceFor,
        aiOutputLooksJson,
        AiMarkdown,
        AiThinkingBlock,
        AiRawOutput,
        AiResponsePanels,
        auditionDraftPayload,
        auditionDraftReady,
        auditionDraftMatches,
        auditionReducer,
        emptyAuditionState,
        readAuditionResponse,
        compareReducer,
        emptyCompareState,
        assignCompareSlots,
        compareDraftKey,
        compareDraftsDiffer,
        compareOutcome,
        compareReveal,
        addCompareTally,
        compareMessagePayload,
        AuditionPanel,
        normalizeAiModelRef,
        readAiModelPreference,
        writeAiModelPreference,
        normalizeAiModelCatalog,
        aiModelOptionValue,
        parseAiModelOptionValue,
        aiModelInCatalog,
        aiModelDisplayName,
        aiModelRequestSelection,
        AiModelPicker,
        PersonaHeader,
        PersonaListPane,
        ImportPreviewPanel,
        AiImportPanel,
        AiAssistPanel,
        PersonaEditorPanel,
        canShowPluginDetailEntry,
        openPersonaWorkbenchPanel,
        PersonaPluginDetailEntry,
        PLUGIN_DETAIL_SECTION_ID,
      },
    }
  },
})
