    function PersonaListPane(props) {
      const { t, personas, filteredPersonas, query, favoritesOnly, usage, selectedId, creating, rowDisabled, actions } = props
      const filtering = query.trim().length > 0 || favoritesOnly
      const listChildren = personas.length === 0
        ? h('div', { className: 'pw-empty' },
          h('div', { className: 'pw-emptyMark' }, h(PersonaGlyph, { size: 32 })),
          h('p', { className: 'pw-emptyTitle' }, t('workbench.emptyTitle')),
          h('p', { className: 'pw-emptyText' }, t('workbench.emptyBody')))
        : filteredPersonas.length === 0
          ? h('div', { className: 'pw-empty' },
            h('div', { className: 'pw-emptyMark' }, h(PersonaGlyph, { size: 32 })),
            h('p', { className: 'pw-emptyTitle' }, t('workbench.noMatchTitle')),
            h('p', { className: 'pw-emptyText' }, t('workbench.noMatchBody')))
          : h('div', { className: 'pw-list' }, filteredPersonas.map(persona => {
          const isSelected = !creating && selectedId === persona.id
          const summary = persona.identity.length > 0
            ? persona.identity
            : persona.background.length > 0
              ? persona.background.replace(/\s+/g, ' ').slice(0, 80)
              : persona.prompt.replace(/\s+/g, ' ').slice(0, 80)
          const tags = Array.isArray(persona.tags) ? persona.tags : []
          const tagSummary = tags.slice(0, 3).join(' · ') + (tags.length > 3 ? ' …' : '')
          const count = usage.get(persona.id) || 0
          const labelDuplicated = personaOptionLabel(persona, personas) !== personaOptionLabel(persona)
          return h('button', {
            key: persona.id,
            type: 'button',
            className: isSelected ? 'pw-row pw-rowActive' : 'pw-row',
            'aria-pressed': isSelected,
            disabled: rowDisabled,
            onClick: () => { actions.onSelect(persona.id) },
          },
          h('span', { className: 'pw-rowTitle', title: personaOptionLabel(persona, personas) },
            typeof persona.avatar === 'string' && persona.avatar.length > 0
              ? h('img', { className: 'pw-rowAvatarInline', src: persona.avatar, alt: '', 'aria-hidden': true })
              : null,
            persona.favorite === true ? h('span', { className: 'pw-rowStar', 'aria-hidden': true }, '★ ') : null,
            persona.name),
          typeof persona.origin === 'string' && persona.origin.length > 0
            ? h('span', { className: 'pw-rowOrigin', title: persona.origin }, t('workbench.originRow', { origin: persona.origin }))
            : null,
          labelDuplicated
            ? h('span', { className: 'pw-rowId', title: persona.id }, `#${persona.id.slice(0, 8)}`)
            : null,
          h('span', { className: 'pw-rowMeta', title: summary }, summary),
          tags.length > 0 ? h('span', { className: 'pw-rowTags', title: tags.join(', ') }, tagSummary) : null,
          count > 0 ? h('span', { className: 'pw-rowUsage' }, t('workbench.usage', { count })) : null)
        }))

      const listTools = personas.length > 0
        ? h('div', { className: 'pw-listTools' },
          h('input', {
            className: 'pw-input',
            type: 'search',
            value: query,
            placeholder: t('workbench.searchPlaceholder'),
            'aria-label': t('workbench.searchPlaceholder'),
            onChange: (event) => { actions.onQueryChange(event.target.value) },
          }),
          h('label', { className: 'pw-check' },
            h('input', {
              type: 'checkbox',
              checked: favoritesOnly,
              onChange: (event) => { actions.onFavoritesChange(event.target.checked) },
            }),
            h('span', null, t('workbench.favoritesOnly'))))
        : null

      return h('section', { className: 'pw-card pw-listPane', 'aria-label': t('workbench.listTitle') },
        h('div', { className: 'pw-listHeader' },
          h('h2', null, t('workbench.listTitle')),
          h('span', { className: 'pw-count' }, filtering
            ? t('workbench.listCountFiltered', { shown: filteredPersonas.length, total: personas.length })
            : t('workbench.listCount', { count: personas.length }))),
        listTools,
        listChildren)
    }
