    function PersonaHeader(props) {
      const { t, localeActive, headerDisabled, creating, busy, personaCount, refs, actions } = props
      const { aiTriggerRef, profileInputRef, fileInputRef } = refs
      return h('header', { className: 'pw-heading' },
        h('div', { className: 'pw-headingText' },
          h('h1', null, t('workbench.title')),
          h('p', { className: 'pw-subtitle' }, t('workbench.subtitle')),
          h('p', { className: 'pw-hint pw-securityNotice' }, t('workbench.securityNotice'))),
        h('div', { className: 'pw-actions' },
          h('select', {
            className: 'pw-select',
            defaultValue: '',
            disabled: headerDisabled,
            title: t('workbench.templatePick'),
            'aria-label': t('workbench.templatePick'),
            onChange: (event) => {
              const templateId = event.target.value
              event.target.value = ''
              if (templateId !== '') actions.onTemplate(templateId)
            },
          },
          h('option', { value: '' }, t('workbench.templatePick')),
          TEMPLATES.map(template => h('option', { key: template.id, value: template.id }, template.label(t)))),
          h('button', {
            ref: aiTriggerRef,
            type: 'button',
            className: 'pw-btn pw-btnAccent',
            disabled: headerDisabled,
            title: t('workbench.aiImportTitle'),
            onClick: actions.onAiImport,
          }, t('workbench.aiImport')),
          h('button', {
            type: 'button',
            className: 'pw-btn',
            disabled: headerDisabled,
            title: t('workbench.importProfileTitle'),
            onClick: () => { if (profileInputRef.current !== null) profileInputRef.current.click() },
          }, busy === 'import-profile' ? t('workbench.importProfileBusy') : t('workbench.importProfile')),
          h('button', {
            type: 'button',
            className: 'pw-btn',
            disabled: headerDisabled,
            title: t('workbench.jsonTemplateTitle'),
            onClick: actions.onTemplateDownload,
          }, t('workbench.jsonTemplate')),
          h('button', {
            type: 'button',
            className: 'pw-btn',
            disabled: headerDisabled,
            title: t('workbench.importTitle'),
            onClick: () => { if (fileInputRef.current !== null) fileInputRef.current.click() },
          }, busy === 'import' ? t('workbench.importing') : t('workbench.import')),
          h('button', {
            type: 'button',
            className: 'pw-btn',
            disabled: headerDisabled || personaCount === 0,
            title: t('workbench.exportTitle'),
            onClick: actions.onExportJson,
          }, t('workbench.export')),
          h('button', {
            type: 'button',
            className: 'pw-btn pw-btnPrimary',
            disabled: headerDisabled || creating,
            onClick: actions.onNew,
          }, t('workbench.new')),
          h(LanguageSwitcher, { active: localeActive, setLocale: actions.onChangeLocale, t }),
          h('input', {
            ref: profileInputRef,
            type: 'file',
            accept: 'application/json,.json,.md,.markdown,.txt,.png,text/plain,text/markdown,image/png',
            style: { display: 'none' },
            disabled: headerDisabled,
            onChange: (event) => { void actions.onProfileFile(event) },
          }),
          h('input', {
            ref: fileInputRef,
            type: 'file',
            accept: 'application/json,.json',
            style: { display: 'none' },
            disabled: headerDisabled,
            onChange: (event) => { void actions.onJsonImport(event) },
          })))
    }
