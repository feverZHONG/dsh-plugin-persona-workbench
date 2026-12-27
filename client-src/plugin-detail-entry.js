    const PLUGIN_PACKAGE_NAME = '@feverZHONG/dsh-plugin-persona-workbench'
    const PLUGIN_DETAIL_SECTION_ID = 'persona-workbench.open'

    /**
     * The shortcut belongs only to this bundle's own detail page, and only when
     * the core row that registers the workbench panel is running.
     */
    function canShowPluginDetailEntry(subject) {
      if (subject === null || typeof subject !== 'object' || subject.kind !== 'bundle') return false
      const pkg = subject.pkg
      if (pkg === null || typeof pkg !== 'object' || pkg.name !== PLUGIN_PACKAGE_NAME) return false
      return Array.isArray(pkg.rows) && pkg.rows.some(row =>
        row !== null && typeof row === 'object'
        && row.rowId === PANEL_ID
        && row.enabled === true)
    }

    /** Select the workbench's existing main panel without changing the Session. */
    function openPersonaWorkbenchPanel(layout) {
      if (layout === null || typeof layout !== 'object' || typeof layout.selectPanel !== 'function') return false
      try {
        layout.selectPanel(PANEL_ID)
        return true
      } catch {
        return false
      }
    }

    function PersonaPluginDetailEntry(props) {
      const { t, subject, openWorkbench } = props
      const [openFailed, setOpenFailed] = useState(false)
      if (!canShowPluginDetailEntry(subject)) return null
      const open = () => {
        let opened = false
        try {
          opened = typeof openWorkbench === 'function' && openWorkbench() === true
        } catch {
          opened = false
        }
        setOpenFailed(!opened)
      }
      return h('section', {
        className: 'pw-detailEntry',
        'aria-labelledby': 'persona-workbench-detail-entry-title',
      },
      h('div', { className: 'pw-detailEntryMain' },
        h('span', { className: 'pw-detailEntryIcon', 'aria-hidden': true }, h(PersonaGlyph, { size: 20 })),
        h('div', { className: 'pw-detailEntryCopy' },
          h('h2', {
            id: 'persona-workbench-detail-entry-title',
            className: 'pw-detailEntryTitle',
          }, t('workbench.detailTitle')),
          h('p', { className: 'pw-detailEntryHint' }, t('workbench.detailDescription')),
        ),
      ),
      h('div', { className: 'pw-detailEntryActions' },
        h('button', {
          type: 'button',
          className: 'pw-btn pw-btnPrimary',
          onClick: open,
        }, t('workbench.detailOpen')),
      ),
      openFailed ? h('p', { className: 'pw-alert', role: 'alert' }, t('workbench.detailUnavailable')) : null)
    }
