window.__ModuleLoader__.load({
  id: '@feverZHONG/dsh-plugin-persona-workbench',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useMemo, useRef, useState, useSyncExternalStore } = React

    // DSH's shared UI primitives are part of the browser module table. They are
    // optional here: if a future host changes the module, the workbench keeps
    // running with the plain-text fallback instead of failing to load.
    const dshUiPrimitives = (() => {
      for (const id of ['@deepseek-ai/dsh-client-ui-primitives/client', '@deepseek-ai/dsh-client-ui-primitives']) {
        try {
          const loaded = require(id)
          // MarkdownText is memo-wrapped, so it is a React component object
          // rather than a plain function.
          if (loaded !== null && typeof loaded === 'object'
            && loaded.MarkdownText !== undefined && loaded.MarkdownText !== null) return loaded
        } catch {
          // Try the next known module id.
        }
      }
      return null
    })()
    const DshMarkdownText = dshUiPrimitives === null ? null : dshUiPrimitives.MarkdownText
    const DshMarkdownDelegateProvider = dshUiPrimitives === null ? null : dshUiPrimitives.MarkdownDelegateProvider

    const NS = 'persona-workbench'
    const PANEL_ID = 'persona-workbench'
    const BASE = 'persona-workbench'
