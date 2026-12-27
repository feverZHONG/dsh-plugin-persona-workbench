    function PersonaEditorPanel(props) {
      const { t, view, refs, actions } = props
      const {
        creating, selected, personas, draft, setDraft, busy, pending, dirty,
        leaveTarget, actionError, notice, previewText, previewError, confirmDelete,
        avatarError, handleAvatarFile, voiceCatalog,
      } = view
      const {
        historyTriggerRef, aiAssistTriggerRef, confirmCancelRef, deleteButtonRef,
        previewTriggerRef, previewPanelRef, avatarInputRef, avatarButtonRef,
      } = refs
      const title = creating ? t('workbench.newTitle') : t('workbench.editTitle')
      const locked = busy !== null || pending > 0
      const requiredFieldsReady = draft.name.trim().length > 0
        && draft.userAddress.trim().length > 0
        && draft.prompt.trim().length > 0
      const canSave = !locked && dirty && requiredFieldsReady
      const canPreview = !locked && requiredFieldsReady
      const draftName = draft.name.trim().toLowerCase()
      const draftOrigin = draft.origin.trim().toLowerCase()
      const duplicateIdentity = draftName.length > 0 && personas.some(persona => {
        if (!creating && selected !== undefined && persona.id === selected.id) return false
        const name = typeof persona.name === 'string' ? persona.name.trim().toLowerCase() : ''
        const origin = typeof persona.origin === 'string' ? persona.origin.trim().toLowerCase() : ''
        return name === draftName && origin === draftOrigin
      })
      const editorChildren = []
      const clearFieldMessages = actions.onClearMessages

      if (leaveTarget !== null) {
        editorChildren.push(h('div', { key: 'leave', className: 'pw-callout' },
          h('div', null,
            h('strong', null, t('workbench.leaveTitle')),
            h('p', null, t('workbench.leaveBody'))),
          h('div', { className: 'pw-actions' },
            h('button', { type: 'button', className: 'pw-btn pw-btnPrimary', onClick: actions.onApplyLeave }, t('workbench.leaveDiscard')),
            h('button', { type: 'button', className: 'pw-btn', onClick: actions.onClearLeave }, t('workbench.leaveStay')))))
      }

      if (actionError !== null) {
        editorChildren.push(h('div', { key: 'error', className: 'pw-alert', role: 'alert' }, describeError(actionError, t)))
      }

      if (notice !== null) {
        editorChildren.push(h('div', { key: 'notice', className: 'pw-notice', role: 'status' }, notice))
      }

      if (duplicateIdentity) {
        editorChildren.push(h('div', { key: 'duplicateIdentity', className: 'pw-callout', role: 'status' },
          h('p', null, t('workbench.duplicateIdentity'))))
      }

      const carriedFieldCount = describeCardCarryFields(draft.cardCarry).length
      if (carriedFieldCount > 0) {
        editorChildren.push(h('p', { key: 'cardCarry', className: 'pw-hint' },
          t('workbench.cardCarryHint', { count: carriedFieldCount })))
      }

      const {
        coreFields, profileFields, characterFields, detailFields, relationsFields,
        dialogueFields, guardFields, metaFields, contextFields, optionalFilledCount,
      } = buildEditorFields({
        draft,
        setDraft,
        locked,
        t,
        clearFieldMessages,
        avatarInputRef,
        avatarButtonRef,
        avatarError,
        handleAvatarFile,
        voiceCatalog,
      })
      const contextGroupState = normalizeContextGroups(draft.contextGroups)
      const activeContextGroups = CONTEXT_GROUPS.filter(key => contextGroupState[key] !== false).length

      editorChildren.push(
        h('section', { key: 'coreSection', className: 'pw-section' },
          h('h3', { className: 'pw-sectionTitle' },
            h('span', { className: 'pw-sectionIcon', 'aria-hidden': true }, '🧩'),
            h('span', null, t('workbench.sectionCore'))),
          coreFields),
        h('details', {
          key: 'contextSection',
          className: 'pw-advanced',
          onToggle: () => { window.dispatchEvent(new Event('persona-workbench:resize')) },
        },
          h('summary', { className: 'pw-advancedSummary' },
            h('span', { className: 'pw-chevron', 'aria-hidden': true }, '▸'),
            h('span', { className: 'pw-sectionIcon', 'aria-hidden': true }, '🧭'),
            h('span', null, t('workbench.sectionContext')),
            h('span', { className: 'pw-advancedCount' }, t('workbench.contextGroupsActive', {
              count: activeContextGroups,
              total: CONTEXT_GROUPS.length,
            }))),
          h('div', { className: 'pw-advancedBody' }, contextFields)),
        h('details', {
          key: 'advancedSection',
          className: 'pw-advanced',
          onToggle: () => { window.dispatchEvent(new Event('persona-workbench:resize')) },
        },
          h('summary', { className: 'pw-advancedSummary' },
            h('span', { className: 'pw-chevron', 'aria-hidden': true }, '▸'),
            h('span', { className: 'pw-sectionIcon', 'aria-hidden': true }, '⚙️'),
            h('span', null, t('workbench.sectionAdvanced')),
            optionalFilledCount > 0
              ? h('span', { className: 'pw-advancedCount' }, t('workbench.advancedFilled', { count: optionalFilledCount }))
              : null),
          h('div', { className: 'pw-advancedBody' },
            h('section', { key: 'profileGroup', className: 'pw-advancedGroup' },
              h('h4', { className: 'pw-subsectionTitle' },
                h('span', { className: 'pw-sectionIcon', 'aria-hidden': true }, '👤'),
                h('span', null, t('workbench.sectionProfile'))),
              profileFields),
            h('section', { key: 'characterGroup', className: 'pw-advancedGroup' },
              h('h4', { className: 'pw-subsectionTitle' },
                h('span', { className: 'pw-sectionIcon', 'aria-hidden': true }, '🧠'),
                h('span', null, t('workbench.sectionCharacter'))),
              characterFields),
            h('section', { key: 'detailGroup', className: 'pw-advancedGroup' },
              h('h4', { className: 'pw-subsectionTitle' },
                h('span', { className: 'pw-sectionIcon', 'aria-hidden': true }, '📋'),
                h('span', null, t('workbench.sectionDetails'))),
              detailFields),
            h('section', { key: 'relationsGroup', className: 'pw-advancedGroup' },
              h('h4', { className: 'pw-subsectionTitle' },
                h('span', { className: 'pw-sectionIcon', 'aria-hidden': true }, '🤝'),
                h('span', null, t('workbench.sectionRelations'))),
              relationsFields),
            h('section', { key: 'dialogueGroup', className: 'pw-advancedGroup' },
              h('h4', { className: 'pw-subsectionTitle' },
                h('span', { className: 'pw-sectionIcon', 'aria-hidden': true }, '💬'),
                h('span', null, t('workbench.sectionDialogue'))),
              dialogueFields),
            h('section', { key: 'guardGroup', className: 'pw-advancedGroup' },
              h('h4', { className: 'pw-subsectionTitle' },
                h('span', { className: 'pw-sectionIcon', 'aria-hidden': true }, '🚫'),
                h('span', null, t('workbench.sectionGuards'))),
              guardFields),
            h('section', { key: 'metaGroup', className: 'pw-advancedGroup' },
              h('h4', { className: 'pw-subsectionTitle' },
                h('span', { className: 'pw-sectionIcon', 'aria-hidden': true }, '🏷️'),
                h('span', null, t('workbench.sectionMeta'))),
              metaFields))))

      if (previewError !== null) {
        editorChildren.push(h('div', { key: 'previewError', className: 'pw-alert', role: 'alert' }, describeError(previewError, t)))
      }

      if (previewText !== null) {
        const previewUsage = contextUsageSummary(draft, previewText, t)
        const previewListSeparator = t('workbench.previewListSeparator')
        const nearLimitText = previewUsage.nearLimit
          .map(row => `${row.label} ${row.characters}/${row.limit}`)
          .join(previewListSeparator)
        const largestText = previewUsage.largest
          .map(row => `${row.label} ${row.characters}`)
          .join(previewListSeparator)
        editorChildren.push(h('div', {
          key: 'previewPanel',
          ref: previewPanelRef,
          tabIndex: -1,
          className: 'pw-preview',
          role: 'region',
          'aria-label': t('workbench.previewTitle'),
        },
          h('div', { className: 'pw-previewHeader' },
            h('div', { className: 'pw-previewTitle' },
              h('h3', null, t('workbench.previewTitle')),
              h('span', { className: 'pw-counter' }, t('workbench.previewUsage', {
                characters: previewUsage.characters,
                tokens: previewUsage.tokens,
                groups: previewUsage.activeGroups,
                totalGroups: previewUsage.totalGroups,
              }))),
            h('button', {
              type: 'button',
              className: 'pw-link',
              disabled: locked,
              onClick: actions.onClosePreview,
            }, t('workbench.previewClose'))),
          h('p', { className: 'pw-hint' }, t('workbench.previewHint')),
          previewUsage.nearLimit.length > 0
            ? h('div', { className: 'pw-callout' },
              h('p', null, t('workbench.previewNearLimit', { fields: nearLimitText })))
            : null,
          previewUsage.largest.length > 0
            ? h('p', { className: 'pw-hint' }, t('workbench.previewLargestFields', { fields: largestText }))
            : null,
          h('pre', { className: 'pw-previewBody' }, previewText),
          h('p', { className: 'pw-hint' }, t('workbench.previewTokenHint'))))
      }

      if (confirmDelete && !creating && selected !== undefined) {
        editorChildren.push(h('div', {
          key: 'deleteConfirm',
          className: 'pw-callout',
          role: 'group',
          'aria-label': t('workbench.confirmDelete'),
          onKeyDown: (event) => {
            if (event.key !== 'Escape') return
            event.stopPropagation()
            actions.onCancelDelete()
          },
        },
          h('p', null, t('workbench.deleteConfirm', { name: personaOptionLabel(selected, personas) })),
          dirty ? h('p', null, t('workbench.deleteConfirmDirty')) : null,
          h('div', { className: 'pw-actions' },
            h('button', {
              type: 'button',
              className: 'pw-btn pw-btnDanger',
              disabled: locked,
              onClick: () => { void actions.onDeleteConfirm() },
            }, busy === 'delete' ? t('workbench.deleting') : t('workbench.confirmDelete')),
            h('button', {
              ref: confirmCancelRef,
              type: 'button',
              className: 'pw-btn',
              disabled: locked,
              onClick: actions.onCancelDelete,
            }, t('workbench.cancel')))))
      } else {
        const rowActions = [
          h('button', {
            key: 'save',
            type: 'button',
            className: 'pw-btn pw-btnPrimary',
            disabled: !canSave,
            onClick: () => { void actions.onSave() },
          }, busy === 'save' ? t('workbench.saving') : t('workbench.save')),
          h('button', {
            key: 'preview',
            type: 'button',
            ref: previewTriggerRef,
            className: 'pw-btn',
            disabled: !canPreview,
            onClick: () => { void actions.onPreview() },
          }, busy === 'preview' ? t('workbench.previewing') : t('workbench.preview')),
          h('button', {
            key: 'discard',
            type: 'button',
            className: 'pw-btn',
            disabled: locked || (!dirty && !creating),
            onClick: actions.onDiscard,
          }, creating ? t('workbench.cancel') : t('workbench.discard')),
        ]
        if (!creating) {
          rowActions.push(h('button', {
            key: 'duplicate',
            type: 'button',
            className: 'pw-btn',
            disabled: locked,
            onClick: actions.onDuplicate,
          }, t('workbench.duplicate')))
          rowActions.push(h('button', {
            key: 'delete',
            ref: deleteButtonRef,
            type: 'button',
            className: 'pw-btn pw-btnDanger',
            disabled: locked,
            onClick: actions.onDeleteClick,
          }, busy === 'delete' ? t('workbench.deleting') : t('workbench.delete')))
        }
        editorChildren.push(h('div', { key: 'actions', className: 'pw-actions' }, rowActions))
      }

      return h('section', { className: 'pw-card pw-editor', 'aria-label': title },
        h('div', { className: 'pw-editorHeader' },
          h('h2', null, title),
          h('div', { className: 'pw-editorHeaderMeta' },
            !creating
              ? h('button', {
                ref: historyTriggerRef,
                type: 'button',
                className: 'pw-btn',
                disabled: locked,
                title: t('workbench.historyTitle'),
                onClick: actions.onOpenHistory,
              }, t('workbench.history'))
              : null,
            h('button', {
              ref: aiAssistTriggerRef,
              type: 'button',
              className: 'pw-btn pw-btnAccent',
              disabled: locked,
              title: t('workbench.aiAssistTitle'),
              onClick: actions.onOpenAiAssist,
            }, t('workbench.aiAssist')),
            h('select', {
              className: 'pw-select',
              defaultValue: '',
              disabled: locked || draft.name.trim().length === 0,
              title: t('workbench.exportCard'),
              'aria-label': t('workbench.exportCard'),
              onChange: (event) => {
                const format = event.target.value
                event.target.value = ''
                if (format === 'json' || format === 'png') void actions.onExportCharacterCard(format)
              },
            },
              h('option', { value: '' }, t('workbench.exportCard')),
              h('option', { value: 'json' }, t('workbench.exportCardJson')),
              h('option', { value: 'png' }, t('workbench.exportCardPng'))),
            dirty ? h('span', { className: 'pw-dirty' }, t('workbench.dirty')) : null)),
        editorChildren)
    }
