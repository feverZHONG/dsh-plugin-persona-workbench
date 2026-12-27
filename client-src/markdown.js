    // Markdown and model-output presentation. Prefer the shared DSH primitives
    // (theme-aware, sanitized, incremental) when available, and fall back to
    // plain pre-wrapped text so the workbench still works without them.

    function modelMarkdownLabels(t) {
      return {
        code: {
          copyLabel: t('workbench.markdownCopyCode'),
          copiedLabel: t('workbench.markdownCopiedCode'),
        },
        footnotes: t('workbench.markdownFootnotes'),
      }
    }

    function findClosingBacktickRun(line, start, run) {
      let index = start
      while (index < line.length) {
        if (line[index] !== '`') {
          index += 1
          continue
        }
        let length = 1
        while (line[index + length] === '`') length += 1
        if (length === run) return index
        index += length
      }
      return -1
    }

    function neutralizeImagesInLine(line) {
      let result = ''
      let index = 0
      while (index < line.length) {
        const char = line[index]
        if (char === '`') {
          let run = 1
          while (line[index + run] === '`') run += 1
          const close = findClosingBacktickRun(line, index + run, run)
          if (close !== -1) {
            result += line.slice(index, close + run)
            index = close + run
            continue
          }
          result += '`'.repeat(run)
          index += run
          continue
        }
        if (char === '!' && line[index + 1] === '[') {
          // Escape the bang so Markdown treats the image syntax as literal
          // text; the browser then has no URL to preload.
          result += '!\\['
          index += 2
          continue
        }
        result += char
        index += 1
      }
      return result
    }

    /** Canonicalize line endings and neutralize Markdown images outside code. */
    function neutralizeMarkdownImages(text) {
      const source = (typeof text === 'string' ? text : '').replace(/\r\n?/g, '\n')
      const lines = source.split('\n')
      const output = []
      let fenceChar = ''
      let fenceLength = 0
      for (const line of lines) {
        const match = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line)
        if (fenceLength > 0) {
          output.push(line)
          if (match !== null && match[1][0] === fenceChar
            && match[1].length >= fenceLength && match[2].trim().length === 0) {
            fenceLength = 0
            fenceChar = ''
          }
          continue
        }
        if (match !== null) {
          fenceChar = match[1][0]
          fenceLength = match[1].length
          output.push(line)
          continue
        }
        output.push(neutralizeImagesInLine(line))
      }
      return output.join('\n')
    }

    function markdownFenceFor(text) {
      const source = typeof text === 'string' ? text : ''
      let longest = 2
      for (const match of source.matchAll(/`+/g)) longest = Math.max(longest, match[0].length)
      const ticks = '`'.repeat(longest + 1)
      return { open: `${ticks}json`, close: ticks }
    }

    function aiOutputLooksJson(text) {
      const trimmed = String(text ?? '').trimStart()
      return trimmed.startsWith('{') || trimmed.startsWith('[')
    }

    /**
     * Display-only transformation of raw model output. JSON-shaped output is
     * wrapped in a collision-safe fenced block (and pretty-printed once the run
     * has completed); any other output is rendered as Markdown.
     */
    function aiOutputToMarkdown(text, complete) {
      const raw = typeof text === 'string' ? text : ''
      if (raw.trim().length === 0) return ''
      if (!aiOutputLooksJson(raw)) return raw
      let display = raw
      if (complete === true) {
        try {
          display = JSON.stringify(JSON.parse(raw), null, 2)
        } catch {
          display = raw
        }
      }
      const fence = markdownFenceFor(display)
      return `${fence.open}\n${display}\n${fence.close}`
    }

    function openModelMarkdownLink(href) {
      if (typeof href !== 'string' || !/^https?:\/\//i.test(href)) return
      try {
        window.open(href, '_blank', 'noopener,noreferrer')
      } catch {
        // A blocked popup leaves the link visible without navigating the workbench.
      }
    }

    function AiMarkdown(props) {
      const text = typeof props.text === 'string' ? props.text : ''
      const streaming = props.streaming === true
      const variant = props.variant === 'body' ? 'body' : 'compact'
      const t = props.t
      const labels = useMemo(() => modelMarkdownLabels(t), [t])
      if (DshMarkdownText === null) {
        return h('div', { className: 'pw-mdFallback' }, text)
      }
      const markdown = h(DshMarkdownText, {
        text: neutralizeMarkdownImages(text),
        streaming,
        labels,
        variant,
        omitHtml: true,
      })
      if (DshMarkdownDelegateProvider === null) return markdown
      return h(DshMarkdownDelegateProvider, { openExternalLink: openModelMarkdownLink }, markdown)
    }

    function AiThinkingBlock(props) {
      const content = typeof props.text === 'string' ? props.text : ''
      if (content.length === 0) return null
      const streaming = props.streaming === true
      const count = textCodePointCount(content)
      const summary = streaming
        ? props.t('workbench.aiThinkingStreaming', { count })
        : props.t('workbench.aiThinkingSummary', { count })
      const detailsProps = { className: 'pw-thinking' }
      if (typeof props.open === 'boolean') detailsProps.open = props.open
      if (typeof props.onToggle === 'function') {
        detailsProps.onToggle = (event) => { props.onToggle(event.currentTarget.open === true) }
      }
      return h('details', detailsProps,
        h('summary', { className: 'pw-thinkingSummary' },
          summary,
          props.truncated === true ? ` ${props.t('workbench.aiDisplayTruncated')}` : ''),
        h('div', { className: 'pw-thinkingBody' },
          h('p', { className: 'pw-thinkingNote' }, props.t('workbench.aiThinkingNote')),
          h(AiMarkdown, { text: content, streaming, t: props.t })))
    }

    function AiRawOutput(props) {
      const raw = typeof props.text === 'string' ? props.text : ''
      if (raw.length === 0) return null
      const streaming = props.streaming === true
      const markdown = aiOutputToMarkdown(raw, !streaming)
      return h('div', { className: 'pw-modelOutput' },
        h('div', { className: 'pw-modelOutputHead' },
          h('span', { className: 'pw-modelOutputTitle' }, props.t('workbench.aiOutputTitle')),
          h('span', { className: 'pw-modelOutputCount' },
            props.t('workbench.aiOutputCount', { count: textCodePointCount(raw) })),
          props.truncated === true
            ? h('span', { className: 'pw-modelOutputCount' }, props.t('workbench.aiDisplayTruncated'))
            : null),
        h(AiMarkdown, { text: markdown, streaming, t: props.t }))
    }

    /** Combined display used by AI import and AI assist panels. */
    function AiResponsePanels(props) {
      const reasoning = typeof props.reasoning === 'string' ? props.reasoning : ''
      const rawText = typeof props.rawText === 'string' ? props.rawText : ''
      if (reasoning.length === 0 && rawText.length === 0) return null
      return h('div', { className: 'pw-aiResponse' },
        reasoning.length > 0
          ? h(AiThinkingBlock, {
            text: reasoning,
            streaming: props.streaming === true,
            truncated: props.reasoningTruncated === true,
            t: props.t,
            open: props.thinkingOpen,
            onToggle: props.onThinkingToggle,
          })
          : null,
        rawText.length > 0
          ? h(AiRawOutput, {
            text: rawText,
            streaming: props.streaming === true,
            truncated: props.outputTruncated === true,
            t: props.t,
          })
          : null,
        props.incomplete === true
          ? h('p', { className: 'pw-hint pw-aiDisplayIncomplete', role: 'status' }, props.t('workbench.aiDisplayIncomplete'))
          : null)
    }
