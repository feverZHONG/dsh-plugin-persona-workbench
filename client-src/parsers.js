    function normalizeProfileKey(text) {
      return String(text)
        .replace(/[（(][^（）()]*[）)]/g, '')
        .replace(/[\s_\-—–:：/\\|·•、，,。.;；!！?？"'“”‘’]+/g, '')
        .replace(/[*`~#]+/g, '')
        .toLowerCase()
    }

    function normalizeProfileValue(text) {
      return String(text).trim().toLowerCase().replace(/\s+/g, '')
    }

    function makeNormalizedMap(entries, normalize = normalizeProfileKey) {
      const map = new Map()
      for (const [canonical, aliases] of Object.entries(entries)) {
        for (const alias of aliases) map.set(normalize(alias), canonical)
      }
      return map
    }

    function cleanProfileInlineLine(line) {
      return String(line)
        .replace(/^(?:[-*+]|\d+[.、)])\s+/, '')
        .replace(/^[*_`]+/, '')
        .replace(/[*_`]+$/, '')
        .trim()
    }

    const PROFILE_FIELD_ALIASES = makeNormalizedMap({
      name: ['name', 'nickname', '角色名字', '角色名', '名字', '昵称', '名称'],
      origin: ['origin', 'source', 'work', 'workTitle', 'series', 'franchise', '原出处', '出处', '作品', '来源', '原作', '来自'],
      avatar: ['avatar', 'image', '角色头像', '头像', '形象'],
      gender: ['gender', 'sex', '角色性别', '性别'],
      species: ['species', 'race', '种族', '物种'],
      title: ['title', '称号', '头衔', '称谓'],
      aliases: ['aliases', 'alias', 'otherNames', '别名', '别称', '小名', '外号', '曾用名', '其他名字'],
      appearance: ['appearance', '外貌', '外观', '外观特征', '外形', '长相', '体貌'],
      prompt: ['prompt', 'settings', 'details', 'Persona details', '角色设定', '设定', '详细设定', '人设', '人设内容', '角色描述'],
      relationship: ['relationship', 'relation', '角色关系', '关系', '与用户关系', '和用户的关系'],
      birthday: ['birthday', 'birthDate', '出生日期', '生日', '出生年月日'],
      voice: ['voice', 'voiceId', 'Character voice', '角色声音', '声音', '音色', '语音'],
      personalitySurface: ['personalitySurface', 'surfacePersonality', '表面性格', '外在性格', '性格表面'],
      personalityCore: ['personalityCore', 'corePersonality', 'personality', '核心性格', '内在性格', '本质性格', '性格', '个性'],
      abilities: ['abilities', 'ability', 'capabilities', '能力', '特殊能力', '技能', '特长', '天赋'],
      weaknesses: ['weaknesses', 'weakness', '不擅长的事', '不擅长', '弱点', '短板', '缺陷'],
      likes: ['likes', 'like', '喜欢的东西', '喜欢的事物', '喜欢', '喜好', '爱好'],
      dislikes: ['dislikes', 'dislike', '讨厌的东西', '讨厌的事物', '讨厌', '厌恶', '不喜欢的东西'],
      background: ['background', 'Character background', '角色背景', '背景', '背景故事', '人物背景', '角色经历', '经历'],
      speechStyle: ['speechStyle', 'speakingStyle', '说话风格', '语言风格', '语气风格'],
      catchphrases: ['catchphrases', 'catchphrase', '口头禅', '口癖', '常用语'],
      emotionFeedback: ['emotionFeedback', 'emotionalFeedback', '情绪反馈', '情绪表现', '情感反馈'],
      relationships: ['relationships', 'relationshipNetwork', '人物关系', '关系网络', '关系网', '人际关系'],
      blockEmoji: ['blockEmoji', 'block_emoji', 'noEmoji', '屏蔽emoji', '屏蔽表情', '禁用emoji', '禁止emoji', '屏蔽表情符号'],
      blockTime: ['blockTime', 'block_time', 'noTime', '屏蔽时间', '禁用时间', '屏蔽时间感知', '时间屏蔽'],
      userAddress: ['userAddress', 'formOfAddress', 'address', '称呼', '对用户的称呼', '用户称呼', '称呼用户'],
      selfAddress: ['selfAddress', 'selfReference', '自称', '角色自称'],
      identity: ['identity', '身份', '角色身份'],
      dialogues: ['dialogues', 'dialogue', 'dialogueStyle', 'dialogStyle', '对话风格', '对话示例', '示例对话', '对话', '话风'],
      tags: ['tags', 'tag', '标签', '标签分类'],
      favorite: ['favorite', 'favourite', '收藏', '是否收藏'],
      contextGroups: ['contextGroups', 'context_groups', '注入分组', '上下文分组'],
      __ignored: [
        'description', 'summary', 'intro', 'introduction', 'about', 'Public summary',
        '角色简介', '简介', '角色介绍', '介绍', '对外简介',
        'characterType', 'character_type', 'type', 'category', '角色类型', '类型', '角色分类',
        'zodiac', '星座', '星象', 'mbti', 'MBTI', '人格类型',
        'deviceAddress', 'deviceTerm', '设备称呼', '设备',
        'greeting', 'opening', 'openingLine', '开场白', '开场',
      ],
    })

    const GENDER_VALUE_MAP = makeNormalizedMap({
      male: ['male', '男', '男性', '男生'],
      female: ['female', '女', '女性', '女生'],
      undisclosed: ['undisclosed', '暂不透露', '保密', '未透露', '未知', '不透露'],
    }, normalizeProfileValue)

    const RELATIONSHIP_VALUE_MAP = makeNormalizedMap({
      lover: ['lover', '恋人', '爱人', '情侣', '男友', '女友'],
      friend: ['friend', '朋友', '好友', '挚友'],
      family: ['family', '亲人', '家人', '亲属'],
      pet: ['pet', '宠物'],
      other: ['other', '其他', '其它'],
    }, normalizeProfileValue)

    const BOOLEAN_VALUE_MAP = makeNormalizedMap({
      true: ['true', '1', 'yes', 'y', 'on', '是', '开启', '启用', '屏蔽', '需要', '对', '√'],
      false: ['false', '0', 'no', 'n', 'off', '否', '关闭', '禁用', '不需要', '不用', '不打勾', '×', 'x'],
    })
    const EMOTION_NOTE_ALIASES = new Set(['note', 'notes', '备注', '补充说明', '补充', '说明'].map(alias => normalizeProfileKey(alias)))
    const EMOTION_KEY_MAP = makeNormalizedMap({
      happy: ['happy', 'joy', '开心', '高兴', '快乐'],
      sad: ['sad', 'sadness', '悲伤', '难过', '伤心'],
      angry: ['angry', 'anger', '愤怒', '生气'],
      fear: ['fear', 'fearful', '恐惧', '害怕'],
      jealous: ['jealous', 'jealousy', '嫉妒', '吃醋'],
      nervous: ['nervous', 'nervousness', '紧张', '焦虑'],
    })
    const EMOTION_TIER_MAP = makeNormalizedMap({
      mild: ['mild', 'low', 'base', 'normal', '普通', '轻度', '常态'],
      strong: ['strong', 'high', 'very', '强烈', '很强', '很'],
      extreme: ['extreme', 'max', 'intense', '极端', '极强', '十分'],
    })

    function normalizeProfileBoolean(value) {
      if (typeof value === 'boolean') return value
      if (typeof value === 'number') {
        if (value === 1) return true
        if (value === 0) return false
        return null
      }
      if (typeof value === 'string') {
        const mapped = BOOLEAN_VALUE_MAP.get(normalizeProfileKey(value))
        if (mapped === 'true') return true
        if (mapped === 'false') return false
      }
      return null
    }

    function normalizeProfileTags(value) {
      const parts = []
      if (Array.isArray(value)) {
        for (const item of value) {
          if (typeof item === 'string') parts.push(...item.split(/[,，、\n]/))
        }
      } else if (typeof value === 'string') {
        parts.push(...value.split(/[,，、\n]/))
      }
      const tags = []
      const seen = new Set()
      for (const part of parts) {
        const tag = part.trim()
        if (tag.length === 0) continue
        const key = tag.toLowerCase()
        if (seen.has(key)) continue
        seen.add(key)
        tags.push(tag)
      }
      return tags
    }

    function parseDialoguesText(text) {
      const rows = []
      let current = null
      let mode = null
      const questionPattern = /^(?:[-*+]\s*)?(?:\*\*|__)?(?:Q\d*|问题|问|用户|User|You)(?:\*\*|__)?\s*[:：]\s*(.*)$/i
      const answerPattern = /^(?:[-*+]\s*)?(?:\*\*|__)?(?:A\d*|回答|答|角色|Persona|Assistant)(?:\*\*|__)?\s*[:：]\s*(.*)$/i
      const flush = () => {
        if (current !== null) {
          const question = current.question.trim()
          const answer = current.answer.trim()
          if (question.length > 0 && answer.length > 0) rows.push({ question, answer })
        }
        current = null
        mode = null
      }
      for (const rawLine of String(text).split(/\r?\n/)) {
        const line = rawLine.trim()
        if (line.length === 0) {
          if (current !== null && mode !== null) current[mode] += '\n'
          continue
        }
        const questionMatch = questionPattern.exec(line)
        if (questionMatch !== null) {
          flush()
          current = { question: questionMatch[1].trim(), answer: '' }
          mode = 'question'
          continue
        }
        const answerMatch = answerPattern.exec(line)
        if (answerMatch !== null) {
          if (current === null) current = { question: '', answer: '' }
          current.answer = answerMatch[1].trim()
          mode = 'answer'
          continue
        }
        if (current !== null && mode !== null) {
          current[mode] = current[mode].length > 0 ? `${current[mode]}\n${line}` : line
        }
      }
      flush()
      return rows
    }

    function normalizeProfileDialogues(value) {
      if (typeof value === 'string') return parseDialoguesText(value)
      if (!Array.isArray(value)) return []
      const rows = []
      for (const item of value) {
        if (item === null || typeof item !== 'object' || Array.isArray(item)) continue
        const question = typeof item.question === 'string'
          ? item.question.trim()
          : typeof item.q === 'string'
            ? item.q.trim()
            : typeof item['问题'] === 'string'
              ? item['问题'].trim()
              : typeof item['问'] === 'string' ? item['问'].trim() : ''
        const answer = typeof item.answer === 'string'
          ? item.answer.trim()
          : typeof item.a === 'string'
            ? item.a.trim()
            : typeof item['回答'] === 'string'
              ? item['回答'].trim()
              : typeof item['答'] === 'string' ? item['答'].trim() : ''
        if (question.length > 0 && answer.length > 0) rows.push({ question, answer })
      }
      return rows
    }

    function normalizeProfileRelationships(value) {
      const rows = []
      const pushRow = (nameRaw, aliasRaw, relationRaw, detailRaw) => {
        const name = typeof nameRaw === 'string' ? nameRaw.trim() : ''
        const alias = typeof aliasRaw === 'string' ? aliasRaw.trim() : ''
        const relation = typeof relationRaw === 'string' ? relationRaw.trim() : ''
        const detail = typeof detailRaw === 'string' ? detailRaw.trim() : ''
        if (name.length === 0 || relation.length === 0) return
        rows.push({ name, alias, relation, detail })
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          if (item === null || typeof item !== 'object' || Array.isArray(item)) continue
          const name = item.name ?? item.characterName ?? item.character ?? item['角色名'] ?? item['角色']
          const alias = item.alias ?? item.nickname ?? item.nickName ?? item['别名'] ?? item['外号'] ?? item['昵称']
          const relation = item.relation ?? item.relationship ?? item.type ?? item['关系']
          const detail = item.detail ?? item.details ?? item.description ?? item.content ?? item['详细内容'] ?? item['详情']
          pushRow(name, alias, relation, detail)
        }
        return rows
      }
      if (typeof value !== 'string') return rows
      for (const rawLine of value.split(/\r?\n/)) {
        const line = cleanProfileInlineLine(rawLine)
        if (line.length === 0) continue
        let segments = line.split(/[|｜]/).map(segment => segment.trim()).filter(Boolean)
        if (segments.length < 2) {
          segments = line.split(/[；;]/).map(segment => segment.trim()).filter(Boolean)
        }
        if (segments.length < 2) continue
        const labeled = { name: '', alias: '', relation: '', detail: '' }
        const positional = []
        let hasLabeledSegment = false
        for (const segment of segments) {
          const match = /^([^:：]{1,20})[:：]\s*(.*)$/.exec(segment)
          if (match !== null) {
            const key = normalizeProfileKey(match[1])
            const text = match[2].trim()
            if (['角色名', '角色', '姓名', '名字', 'name', 'character'].includes(key)) { labeled.name = text; hasLabeledSegment = true }
            else if (['别名', '外号', '昵称', 'alias', 'aliases', 'nickname'].includes(key)) { labeled.alias = text; hasLabeledSegment = true }
            else if (['关系', 'relation', 'relationship'].includes(key)) { labeled.relation = text; hasLabeledSegment = true }
            else if (['详情', '详细内容', '内容', 'detail', 'details', 'description'].includes(key)) { labeled.detail = text; hasLabeledSegment = true }
            else positional.push(segment)
          } else positional.push(segment)
        }
        if (!hasLabeledSegment && positional.length >= 4) {
          labeled.name = positional.shift()
          labeled.alias = positional.shift()
          labeled.relation = positional.shift()
        }
        if (labeled.name.length === 0 && positional.length > 0) labeled.name = positional.shift()
        if (labeled.relation.length === 0 && positional.length > 0) labeled.relation = positional.shift()
        if (labeled.detail.length === 0 && positional.length > 0) labeled.detail = positional.join(' | ')
        pushRow(labeled.name, labeled.alias, labeled.relation, labeled.detail)
      }
      return rows
    }

    function normalizeProfileAvatar(value) {
      if (typeof value !== 'string') return ''
      const match = value.match(/data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+/)
      if (match === null || match[0].length > AVATAR_DATA_MAX) return ''
      return match[0]
    }

    function rawProfileFieldsFromObject(object) {
      const fields = {}
      for (const [key, value] of Object.entries(object)) {
        const field = PROFILE_FIELD_ALIASES.get(normalizeProfileKey(key))
        if (field === undefined) continue
        if (Object.prototype.hasOwnProperty.call(fields, field)) continue
        fields[field] = value
      }
      return fields
    }

    function buildImportedDraft(rawFields, fallbackText = '') {
      const fields = { ...rawFields }
      const extraText = typeof fallbackText === 'string' ? fallbackText.trim() : ''
      if (extraText.length > 0) {
        const existingPrompt = typeof fields.prompt === 'string' ? fields.prompt.trim() : ''
        fields.prompt = existingPrompt.length > 0 ? `${existingPrompt}\n\n${extraText}` : extraText
      }
      const partial = {}
      const filled = new Set()
      const stringFields = [
        'name', 'origin', 'userAddress', 'selfAddress', 'identity',
        'species', 'title', 'aliases', 'appearance',
        'personalitySurface', 'personalityCore', 'abilities', 'weaknesses', 'likes', 'dislikes',
        'background', 'speechStyle', 'catchphrases', 'prompt', 'voice',
      ]
      for (const field of stringFields) {
        if (!(field in fields)) continue
        const raw = fields[field]
        const value = typeof raw === 'string' ? raw.trim() : typeof raw === 'number' ? String(raw) : ''
        if (value.length === 0) continue
        partial[field] = value
        filled.add(field)
      }
      if ('gender' in fields && typeof fields.gender === 'string') {
        const rawGender = fields.gender.trim()
        if (rawGender.length > 0) {
          const mapped = GENDER_VALUE_MAP.get(normalizeProfileValue(rawGender))
          const gender = mapped === undefined ? rawGender : mapped
          partial.gender = gender
          filled.add('gender')
        }
      }
      if ('relationship' in fields && typeof fields.relationship === 'string') {
        const rawRelationship = fields.relationship.trim()
        if (rawRelationship.length > 0) {
          const mapped = RELATIONSHIP_VALUE_MAP.get(normalizeProfileValue(rawRelationship))
          const relationship = mapped === undefined ? rawRelationship : mapped
          partial.relationship = relationship
          filled.add('relationship')
        }
      }
      if ('birthday' in fields) {
        const birthday = normalizeBirthdayValue(fields.birthday)
        if (birthday !== null && (birthday.year.length > 0 || birthday.month.length > 0 || birthday.day.length > 0)) {
          partial.birthday = birthday
          filled.add('birthday')
        }
      }
      if ('emotionFeedback' in fields) {
        const emotionFeedback = normalizeEmotionFeedback(fields.emotionFeedback)
        if (emotionFeedbackFilled(emotionFeedback)) {
          partial.emotionFeedback = emotionFeedback
          filled.add('emotionFeedback')
        }
      }
      for (const field of ['blockEmoji', 'blockTime', 'favorite']) {
        if (!(field in fields)) continue
        const value = normalizeProfileBoolean(fields[field])
        if (value === true) {
          partial[field] = true
          filled.add(field)
        }
      }
      if ('contextGroups' in fields) {
        const value = fields.contextGroups
        if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
          partial.contextGroups = normalizeContextGroups(value)
          filled.add('contextGroups')
        }
      }
      if ('tags' in fields) {
        const tags = normalizeProfileTags(fields.tags)
        if (tags.length > 0) {
          partial.tagsText = tagsToText(tags)
          filled.add('tagsText')
        }
      }
      if ('dialogues' in fields) {
        const dialogues = normalizeProfileDialogues(fields.dialogues)
        if (dialogues.length > 0) {
          partial.dialogues = dialogues
          filled.add('dialogues')
        }
      }
      if ('relationships' in fields) {
        const relationships = normalizeProfileRelationships(fields.relationships)
        if (relationships.length > 0) {
          partial.relationships = relationships
          filled.add('relationships')
        }
      }
      if ('avatar' in fields) {
        const avatar = normalizeProfileAvatar(fields.avatar)
        if (avatar.length > 0) {
          partial.avatar = avatar
          filled.add('avatar')
        }
      }
      if (filled.size === 0) throw errorWithCode('profile-invalid')
      return {
        draft: {
          ...EMPTY_DRAFT,
          ...partial,
          voice: canonicalVoiceRef(typeof partial.voice === 'string' ? partial.voice : ''),
          birthday: partial.birthday ? { ...partial.birthday } : { year: '', month: '', day: '' },
          dialogues: Array.isArray(partial.dialogues) ? partial.dialogues.map(item => ({ ...item })) : [],
          contextGroups: normalizeContextGroups(partial.contextGroups),
          emotionFeedback: normalizeEmotionFeedback(partial.emotionFeedback),
          relationships: Array.isArray(partial.relationships) ? partial.relationships.map(item => ({ ...item })) : [],
        },
        filledFields: [...filled],
      }
    }

    function parseProfileJson(text) {
      let payload
      try {
        payload = JSON.parse(String(text).replace(/^\uFEFF/, ''))
      } catch {
        throw errorWithCode('profile-invalid-json')
      }
      let persona = payload
      if (Array.isArray(payload)) throw errorWithCode('profile-invalid')
      if (payload !== null && typeof payload === 'object') {
        if (payload.format === EXPORT_FORMAT && Array.isArray(payload.personas)) {
          if (payload.personas.length !== 1) throw errorWithCode('profile-multiple')
          persona = payload.personas[0]
        } else if (payload.persona !== null && typeof payload.persona === 'object' && !Array.isArray(payload.persona)) {
          persona = payload.persona
        }
      }
      if (persona === null || typeof persona !== 'object' || Array.isArray(persona)) {
        throw errorWithCode('profile-invalid')
      }
      return buildImportedDraft(rawProfileFieldsFromObject(persona))
    }

    function parseProfileText(text) {
      const fields = {}
      const preamble = []
      const leadingPreamble = []
      let firstFieldSeen = false
      let currentField = null
      let currentLines = []
      const singleLineFields = new Set(['name', 'origin', 'userAddress', 'selfAddress', 'identity', 'species', 'title', 'aliases', 'gender', 'relationship', 'voice', 'blockEmoji', 'blockTime', 'favorite'])
      const flush = () => {
        if (currentField === null) return
        if (!Object.prototype.hasOwnProperty.call(fields, currentField)) fields[currentField] = []
        else if (fields[currentField].length > 0) fields[currentField].push('')
        fields[currentField].push(...currentLines)
        currentField = null
        currentLines = []
      }
      const lines = String(text).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').split('\n')
      for (const rawLine of lines) {
        const trimmed = rawLine.trim()
        if (trimmed.length === 0) {
          if (currentField !== null) currentLines.push('')
          else {
            preamble.push('')
            if (!firstFieldSeen) leadingPreamble.push('')
          }
          continue
        }
        const headingMatch = /^(#{1,6})\s+(.*)$/.exec(trimmed)
        const bulleted = !headingMatch && /^(?:[-*+]|\d+[.、)])\s+/.test(trimmed)
        let candidate = headingMatch ? headingMatch[2].trim() : trimmed
        if (!headingMatch) candidate = candidate.replace(/^(?:[-*+]|\d+[.、)])\s+/, '')
        let labelField = null
        let rest = ''
        const colonMatch = /^([^:：]{1,40})[:：]\s*(.*)$/.exec(candidate)
        if (colonMatch !== null) {
          const field = PROFILE_FIELD_ALIASES.get(normalizeProfileKey(colonMatch[1]))
          if (field !== undefined) {
            labelField = field
            rest = colonMatch[2].replace(/^\s+|\s+$/g, '')
          }
        }
        if (labelField === null) {
          const field = PROFILE_FIELD_ALIASES.get(normalizeProfileKey(candidate))
          if (field !== undefined) labelField = field
        }
        if (labelField === null && headingMatch !== null) {
          flush()
          preamble.push(rawLine)
          if (!firstFieldSeen) leadingPreamble.push(rawLine)
          continue
        }
        if (labelField !== null && currentField === 'relationships'
          && (bulleted || /[；;|｜]/.test(candidate))) {
          labelField = null
          rest = ''
        }
        if (labelField !== null) {
          flush()
          currentField = labelField
          firstFieldSeen = true
          if (rest.length > 0) currentLines.push(rest)
          continue
        }
        if (currentField !== null) currentLines.push(rawLine.replace(/\s+$/, ''))
        else {
          preamble.push(rawLine)
          if (!firstFieldSeen) leadingPreamble.push(rawLine)
        }
      }
      flush()
      let fallbackLines = preamble.slice()
      const existingName = Array.isArray(fields.name) ? fields.name.join(' ').trim() : ''
      if (existingName.length === 0 && leadingPreamble.length > 0) {
        const firstLine = leadingPreamble.find(line => line.trim().length > 0)
        if (firstLine !== undefined) {
          const headingMatch = /^(#{1,6})\s+(.*)$/.exec(firstLine.trim())
          if (headingMatch !== null && headingMatch[1] === '#') {
            const candidate = headingMatch[2].replace(/[*_`]/g, '').trim()
            if (candidate.length > 0 && candidate.length <= LIMITS.name) {
              fields.name = [candidate]
              const firstIndex = preamble.indexOf(firstLine)
              if (firstIndex !== -1) {
                fallbackLines = [...preamble.slice(0, firstIndex), ...preamble.slice(firstIndex + 1)]
              }
            }
          }
        }
      }
      const rawFields = {}
      for (const [field, fieldLines] of Object.entries(fields)) {
        const normalizedLines = fieldLines.map(line => line.replace(/\s+$/, ''))
        if (singleLineFields.has(field)) {
          rawFields[field] = normalizedLines.map(cleanProfileInlineLine).filter(line => line.length > 0).join(' ')
        } else if (field === 'tags') {
          rawFields[field] = normalizedLines.map(cleanProfileInlineLine).filter(line => line.length > 0).join(',')
        } else {
          rawFields[field] = normalizedLines.join('\n').trim()
        }
      }
      const fallback = fallbackLines.filter(line => line.trim().length > 0).join('\n').trim()
      return buildImportedDraft(rawFields, fallback)
    }
