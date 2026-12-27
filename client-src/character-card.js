    const CHARACTER_CARD_EXTENSION_KEY = 'dsh-persona-workbench'
    const CHARACTER_CARD_EXTENSION_VERSION = 4
    const PNG_SIGNATURE = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

    function isCardRecord(value) {
      return value !== null && typeof value === 'object' && !Array.isArray(value)
    }

    function cardText(value) {
      return typeof value === 'string' ? value.trim() : ''
    }

    function readCharacterCardData(value) {
      if (!isCardRecord(value)) return null
      const spec = typeof value.spec === 'string' ? value.spec : ''
      if (spec === 'chara_card_v2' || spec === 'chara_card_v3') {
        if (!isCardRecord(value.data)) throw errorWithCode('character-card-invalid')
        return { spec, data: value.data, raw: value }
      }
      const dataFields = ['description', 'personality', 'scenario', 'first_mes', 'mes_example', 'system_prompt', 'creator_notes']
      if (isCardRecord(value.data)
        && typeof value.data.name === 'string'
        && dataFields.some(field => typeof value.data[field] === 'string')) {
        return { spec: spec || 'chara_card_v2', data: value.data, raw: value }
      }
      if (typeof value.name === 'string'
        && (typeof value.first_mes === 'string' || typeof value.mes_example === 'string')
        && (typeof value.description === 'string' || typeof value.personality === 'string')) {
        return { spec: 'chara_card_v1', data: value, raw: value }
      }
      return null
    }

    function parseCharacterCardJsonText(text) {
      const raw = String(text).replace(/^\uFEFF/, '')
      let value
      try {
        value = JSON.parse(raw)
      } catch {
        return null
      }
      return readCharacterCardData(value)
    }

    function parseCardExampleDialogues(text) {
      const raw = typeof text === 'string' ? text : ''
      if (raw.trim().length === 0) return []
      const normalized = raw
        .replace(/\r\n?/g, '\n')
        .split('\n')
        .filter(line => !/^\s*<START>\s*$/i.test(line))
        .map(line => line
          .replace(/^(\s*(?:[-*+]\s+)?)(?:\*\*|__)?\{\{user\}\}(?:\*\*|__)?\s*[:：]\s*/i, '$1User: ')
          .replace(/^(\s*(?:[-*+]\s+)?)(?:\*\*|__)?\{\{char\}\}(?:\*\*|__)?\s*[:：]\s*/i, '$1Assistant: '))
        .join('\n')
      return parseDialoguesText(normalized)
    }

    function bytesToBase64(bytes) {
      let binary = ''
      const chunkSize = 0x8000
      for (let offset = 0; offset < bytes.length; offset += chunkSize) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize))
      }
      return btoa(binary)
    }

    function base64ToBytes(text) {
      const normalized = String(text).replace(/\s+/g, '')
      if (normalized.length === 0) return new Uint8Array(0)
      const padded = normalized + '='.repeat((4 - normalized.length % 4) % 4)
      const binary = atob(padded)
      const bytes = new Uint8Array(binary.length)
      for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
      return bytes
    }

    function decodeCardTextPayload(text) {
      const raw = String(text).replace(/^\uFEFF/, '').trim()
      if (raw.length === 0) throw errorWithCode('character-card-invalid')
      if (raw.startsWith('{')) return raw
      const bytes = base64ToBytes(raw)
      return new TextDecoder('utf-8').decode(bytes).replace(/^\uFEFF/, '')
    }

    function readPngUint32(bytes, offset) {
      return ((bytes[offset] << 24)
        | (bytes[offset + 1] << 16)
        | (bytes[offset + 2] << 8)
        | bytes[offset + 3]) >>> 0
    }

    function writePngUint32(bytes, offset, value) {
      bytes[offset] = (value >>> 24) & 0xff
      bytes[offset + 1] = (value >>> 16) & 0xff
      bytes[offset + 2] = (value >>> 8) & 0xff
      bytes[offset + 3] = value & 0xff
    }

    function readPngType(bytes, offset) {
      return String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3])
    }

    function isPngBytes(bytes) {
      return bytes instanceof Uint8Array
        && bytes.length >= PNG_SIGNATURE.length
        && PNG_SIGNATURE.every((value, index) => bytes[index] === value)
    }

    function readPngChunks(bytes) {
      if (!isPngBytes(bytes)) throw errorWithCode('character-card-invalid')
      const chunks = []
      let offset = PNG_SIGNATURE.length
      while (offset + 12 <= bytes.length) {
        const length = readPngUint32(bytes, offset)
        if (length > bytes.length - offset - 12) throw errorWithCode('character-card-invalid')
        const type = readPngType(bytes, offset + 4)
        const end = offset + 12 + length
        chunks.push({
          type,
          data: bytes.subarray(offset + 8, offset + 8 + length),
          start: offset,
          end,
        })
        offset = end
        if (type === 'IEND') break
      }
      if (chunks.length === 0 || chunks[chunks.length - 1].type !== 'IEND') {
        throw errorWithCode('character-card-invalid')
      }
      return chunks
    }

    function pngChunkKeyword(chunk) {
      if (chunk.type !== 'tEXt' && chunk.type !== 'zTXt' && chunk.type !== 'iTXt') return ''
      const separator = chunk.data.indexOf(0)
      if (separator <= 0) return ''
      return String.fromCharCode(...chunk.data.subarray(0, separator))
    }

    function pngChunkCrcValid(bytes, chunk) {
      return crc32(bytes.subarray(chunk.start + 4, chunk.end - 4)) === readPngUint32(bytes, chunk.end - 4)
    }

    function isCharacterCardTextChunk(chunk) {
      const keyword = pngChunkKeyword(chunk)
      return keyword === 'chara' || keyword === 'ccv3'
    }

    function concatBytes(parts) {
      let length = 0
      for (const part of parts) length += part.length
      const result = new Uint8Array(length)
      let offset = 0
      for (const part of parts) {
        result.set(part, offset)
        offset += part.length
      }
      return result
    }

    function crc32(bytes) {
      let crc = 0xffffffff
      for (let index = 0; index < bytes.length; index += 1) {
        crc ^= bytes[index]
        for (let bit = 0; bit < 8; bit += 1) {
          crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1))
        }
      }
      return (crc ^ 0xffffffff) >>> 0
    }

    function makePngChunk(type, data) {
      const typeBytes = new TextEncoder().encode(type)
      const chunk = new Uint8Array(12 + data.length)
      writePngUint32(chunk, 0, data.length)
      chunk.set(typeBytes, 4)
      chunk.set(data, 8)
      writePngUint32(chunk, 8 + data.length, crc32(chunk.subarray(4, 8 + data.length)))
      return chunk
    }

    function createPngTextChunk(keyword, value) {
      const keywordBytes = new TextEncoder().encode(keyword)
      const valueBytes = new TextEncoder().encode(value)
      const data = new Uint8Array(keywordBytes.length + 1 + valueBytes.length)
      data.set(keywordBytes, 0)
      data[keywordBytes.length] = 0
      data.set(valueBytes, keywordBytes.length + 1)
      return makePngChunk('tEXt', data)
    }

    const CHARACTER_CARD_TEXT_CHUNK_LIMIT = 32

    async function inflatePngZlib(bytes, maxBytes = CHARACTER_CARD_METADATA_MAX_BYTES) {
      if (typeof DecompressionStream !== 'function') {
        throw errorWithCode('character-card-decompression-unavailable')
      }
      let reader
      try {
        reader = new Blob([bytes]).stream()
          .pipeThrough(new DecompressionStream('deflate'))
          .getReader()
      } catch {
        throw errorWithCode('character-card-decompression-unavailable')
      }
      const chunks = []
      let total = 0
      try {
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          if (!(value instanceof Uint8Array)) throw errorWithCode('character-card-invalid')
          if (value.byteLength > maxBytes - total) {
            try { await reader.cancel() } catch { /* the stream may already be closed */ }
            throw errorWithCode('character-card-too-large')
          }
          total += value.byteLength
          chunks.push(value)
        }
      } finally {
        reader.releaseLock()
      }
      return concatBytes(chunks)
    }

    async function pngChunkCardPayload(chunk, maxBytes = CHARACTER_CARD_METADATA_MAX_BYTES) {
      const keyword = pngChunkKeyword(chunk)
      if (keyword !== 'chara' && keyword !== 'ccv3') return null
      const separator = chunk.data.indexOf(0)
      if (chunk.type === 'tEXt') {
        const bytes = chunk.data.subarray(separator + 1)
        if (bytes.byteLength > maxBytes) throw errorWithCode('character-card-too-large')
        return { keyword, bytes: bytes.byteLength, text: new TextDecoder('utf-8').decode(bytes) }
      }
      if (chunk.type === 'zTXt') {
        if (separator + 2 > chunk.data.length || chunk.data[separator + 1] !== 0) return null
        const textBytes = await inflatePngZlib(chunk.data.subarray(separator + 2), maxBytes)
        return { keyword, bytes: textBytes.byteLength, text: new TextDecoder('utf-8').decode(textBytes) }
      }
      if (separator + 3 > chunk.data.length) return null
      const compressionFlag = chunk.data[separator + 1]
      const compressionMethod = chunk.data[separator + 2]
      let offset = separator + 3
      const languageEnd = chunk.data.indexOf(0, offset)
      if (languageEnd < 0) return null
      offset = languageEnd + 1
      const translatedEnd = chunk.data.indexOf(0, offset)
      if (translatedEnd < 0) return null
      offset = translatedEnd + 1
      let textBytes = chunk.data.subarray(offset)
      if (compressionFlag === 1) {
        if (compressionMethod !== 0) return null
        textBytes = await inflatePngZlib(textBytes, maxBytes)
      } else if (compressionFlag !== 0) {
        return null
      } else if (textBytes.byteLength > maxBytes) {
        throw errorWithCode('character-card-too-large')
      }
      return { keyword, bytes: textBytes.byteLength, text: new TextDecoder('utf-8').decode(textBytes) }
    }

    async function parseCharacterCardPng(bytes) {
      const chunks = readPngChunks(bytes)
      const candidates = []
      let decompressionUnavailable = false
      let remainingBytes = CHARACTER_CARD_METADATA_MAX_BYTES
      for (const chunk of chunks) {
        if (chunk.type !== 'tEXt' && chunk.type !== 'zTXt' && chunk.type !== 'iTXt') continue
        if (!isCharacterCardTextChunk(chunk)) continue
        // A damaged ancillary metadata chunk must not become a trusted card
        // candidate. CRC detects accidental corruption; it is not a signature.
        if (!pngChunkCrcValid(bytes, chunk)) continue
        try {
          const candidate = await pngChunkCardPayload(chunk, remainingBytes)
          if (candidate !== null) {
            if (candidates.length >= CHARACTER_CARD_TEXT_CHUNK_LIMIT) throw errorWithCode('character-card-too-large')
            remainingBytes -= candidate.bytes
            candidates.push(candidate)
          }
        } catch (error) {
          if (error && error.code === 'character-card-too-large') throw error
          if (error && error.code === 'character-card-decompression-unavailable') {
            decompressionUnavailable = true
          }
          // Try other text chunks when one payload is malformed or zlib is unavailable.
        }
      }
      for (const keyword of ['ccv3', 'chara']) {
        for (const candidate of candidates) {
          if (candidate.keyword !== keyword) continue
          try {
            const card = readCharacterCardData(JSON.parse(decodeCardTextPayload(candidate.text)))
            if (card !== null) return card
          } catch {
            // Continue to the next text chunk.
          }
        }
      }
      if (decompressionUnavailable && candidates.length === 0) {
        throw errorWithCode('character-card-decompression-unavailable')
      }
      throw errorWithCode('character-card-invalid')
    }

    function stripCharacterCardPngChunks(bytes) {
      const chunks = readPngChunks(bytes)
      const parts = [PNG_SIGNATURE]
      for (const chunk of chunks) {
        if (isCharacterCardTextChunk(chunk)) continue
        parts.push(bytes.subarray(chunk.start, chunk.end))
      }
      return concatBytes(parts)
    }

    function insertCharacterCardPngText(bytes, card) {
      const payload = bytesToBase64(new TextEncoder().encode(JSON.stringify(card)))
      const chunks = readPngChunks(bytes)
      const parts = [PNG_SIGNATURE]
      let inserted = false
      // V3 cards use the `ccv3` text chunk; V1/V2 keep `chara`. Both are
      // stripped before inserting, so one card never leaves a stale twin.
      const keyword = isCardRecord(card) && card.spec === 'chara_card_v3' ? 'ccv3' : 'chara'
      for (const chunk of chunks) {
        if (isCharacterCardTextChunk(chunk)) continue
        if (chunk.type === 'IHDR') {
          parts.push(bytes.subarray(chunk.start, chunk.end))
          parts.push(createPngTextChunk(keyword, payload))
          inserted = true
          continue
        }
        parts.push(bytes.subarray(chunk.start, chunk.end))
      }
      if (!inserted) throw errorWithCode('character-card-invalid')
      return concatBytes(parts)
    }

    function dataUrlPngBytes(dataUrl) {
      if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/png;base64,')) return null
      try {
        const bytes = base64ToBytes(dataUrl.slice(22))
        return isPngBytes(bytes) ? bytes : null
      } catch {
        return null
      }
    }

    function pngBytesToDataUrl(bytes) {
      return `data:image/png;base64,${bytesToBase64(bytes)}`
    }

    function characterCardBirthdayText(birthday) {
      if (!isCardRecord(birthday)) return ''
      const year = cardText(birthday.year)
      const month = cardText(birthday.month)
      const day = cardText(birthday.day)
      if (month.length > 0 && day.length > 0) return year.length > 0 ? `${year}-${month}-${day}` : `${month}-${day}`
      return year
    }

    function characterCardRelationshipNetworkText(relationships) {
      if (!Array.isArray(relationships)) return ''
      return relationships
        .map(item => {
          if (!isCardRecord(item)) return ''
          const name = cardText(item.name)
          if (name.length === 0) return ''
          const alias = cardText(item.alias)
          const relation = cardText(item.relation)
          const detail = cardText(item.detail)
          return `- ${name}${alias.length > 0 ? ` [alias: ${alias}]` : ''}${relation.length > 0 ? ` (${relation})` : ''}${detail.length > 0 ? `: ${detail}` : ''}`
        })
        .filter(line => line.length > 0)
        .join('\n')
    }

    function characterCardEmotionText(emotionFeedback) {
      if (!isCardRecord(emotionFeedback)) return ''
      const lines = []
      for (const [emotion] of EMOTION_OPTIONS) {
        const tiers = emotionFeedback[emotion]
        if (!isCardRecord(tiers)) continue
        for (const [tier] of EMOTION_TIER_OPTIONS) {
          const text = cardText(tiers[tier])
          if (text.length > 0) lines.push(`- ${emotion} / ${tier}: ${text}`)
        }
      }
      const note = cardText(emotionFeedback.note)
      if (note.length > 0) {
        if (lines.length > 0) lines.push('')
        lines.push(note)
      }
      return lines.join('\n')
    }

    function pushCardLine(sections, label, value) {
      const text = cardText(value)
      if (text.length > 0) sections.push(`${label}: ${text}`)
    }

    function pushCardBlock(sections, label, value) {
      const text = cardText(value)
      if (text.length > 0) sections.push(`${label}:\n${text}`)
    }

    function buildCharacterCardDescription(draft) {
      const sections = []
      pushCardLine(sections, 'Addresses the user as', draft.userAddress)
      pushCardLine(sections, 'Refers to itself as', draft.selfAddress)
      pushCardLine(sections, 'Source', draft.origin)
      pushCardLine(sections, 'Identity', draft.identity)
      pushCardLine(sections, 'Species', draft.species)
      pushCardLine(sections, 'Title', draft.title)
      pushCardLine(sections, 'Aliases', draft.aliases)
      pushCardLine(sections, 'Gender', draft.gender === 'undisclosed' ? '' : draft.gender)
      pushCardLine(sections, 'Birthday', characterCardBirthdayText(draft.birthday))
      pushCardLine(sections, 'Relationship with the user', draft.relationship)
      pushCardBlock(sections, 'Appearance', draft.appearance)
      pushCardBlock(sections, 'Abilities', draft.abilities)
      pushCardBlock(sections, 'Weaknesses', draft.weaknesses)
      pushCardBlock(sections, 'Likes', draft.likes)
      pushCardBlock(sections, 'Dislikes', draft.dislikes)
      pushCardBlock(sections, 'Speech style', draft.speechStyle)
      pushCardBlock(sections, 'Catchphrases', draft.catchphrases)
      pushCardBlock(sections, 'Relationship network', characterCardRelationshipNetworkText(draft.relationships))
      pushCardBlock(sections, 'Emotional feedback', characterCardEmotionText(draft.emotionFeedback))
      return sections.join('\n\n')
    }

    function buildCharacterCardPersonality(draft) {
      const sections = []
      pushCardLine(sections, 'Surface personality', draft.personalitySurface)
      pushCardLine(sections, 'Core personality', draft.personalityCore)
      return sections.join('\n\n')
    }

    function buildCharacterCardMesExample(draft) {
      const dialogues = Array.isArray(draft.dialogues) ? draft.dialogues : []
      return dialogues
        .map(item => {
          if (!isCardRecord(item)) return ''
          const question = cardText(item.question)
          const answer = cardText(item.answer)
          if (question.length === 0 || answer.length === 0) return ''
          return `<START>\n{{user}}: ${question}\n{{char}}: ${answer}`
        })
        .filter(block => block.length > 0)
        .join('\n\n')
    }

    function characterCardExtensionPersona(draft, includeAvatar) {
      const fields = {
        name: draft.name,
        origin: draft.origin,
        userAddress: draft.userAddress,
        selfAddress: draft.selfAddress,
        identity: draft.identity,
        species: draft.species,
        title: draft.title,
        aliases: draft.aliases,
        appearance: draft.appearance,
        gender: draft.gender,
        relationship: draft.relationship,
        birthday: draft.birthday !== null && typeof draft.birthday === 'object' ? { ...draft.birthday } : { year: '', month: '', day: '' },
        personalitySurface: draft.personalitySurface,
        personalityCore: draft.personalityCore,
        abilities: draft.abilities,
        weaknesses: draft.weaknesses,
        likes: draft.likes,
        dislikes: draft.dislikes,
        background: draft.background,
        speechStyle: draft.speechStyle,
        catchphrases: draft.catchphrases,
        emotionFeedback: normalizeEmotionFeedback(draft.emotionFeedback),
        relationships: relationshipsFromPersona(draft.relationships).map(item => ({ ...item })),
        dialogues: Array.isArray(draft.dialogues) ? draft.dialogues.map(item => ({ ...item })) : [],
        voice: draft.voice,
        blockEmoji: draft.blockEmoji === true,
        blockTime: draft.blockTime === true,
        tags: parseTagsText(draft.tagsText),
        favorite: draft.favorite === true,
        contextGroups: normalizeContextGroups(draft.contextGroups),
        prompt: draft.prompt,
      }
      if (includeAvatar) fields.avatar = draft.avatar
      return fields
    }

    function buildCharacterCard(draft, options = {}) {
      const name = cardText(draft.name)
      const description = buildCharacterCardDescription(draft)
      const personality = buildCharacterCardPersonality(draft)
      const scenario = cardText(draft.background)
      const mesExample = buildCharacterCardMesExample(draft)
      const systemPrompt = cardText(draft.prompt)
      const tags = parseTagsText(draft.tagsText)
      const extension = {
        version: CHARACTER_CARD_EXTENSION_VERSION,
        persona: characterCardExtensionPersona(draft, options.includeAvatar !== false),
      }
      const data = {
        name,
        description,
        personality,
        scenario,
        first_mes: '',
        mes_example: mesExample,
        creator_notes: 'Exported from DSH Persona Workbench. Full persona data is stored in extensions.dsh-persona-workbench.',
        system_prompt: systemPrompt,
        post_history_instructions: '',
        alternate_greetings: [],
        tags,
        creator: '',
        character_version: '',
        extensions: { [CHARACTER_CARD_EXTENSION_KEY]: extension },
      }
      const carryCheck = readCardCarry(draft.cardCarry)
      const carry = carryCheck.ok ? carryCheck.value : null
      if (carry !== null) {
        // Unmapped fields are written back verbatim; the workbench never
        // executes or injects them. Regenerated keys always win.
        for (const key of Object.keys(carry.data)) {
          if (key === 'extensions') continue
          cardCarrySet(data, key, cardCarryClone(carry.data[key]))
        }
        if (isCardRecord(carry.data.extensions)) {
          const mergedExtensions = cardCarryClone(carry.data.extensions)
          cardCarrySet(mergedExtensions, CHARACTER_CARD_EXTENSION_KEY, data.extensions[CHARACTER_CARD_EXTENSION_KEY])
          data.extensions = mergedExtensions
        }
      }
      const spec = carry !== null ? carry.spec : 'chara_card_v2'
      const specVersion = carry !== null ? carry.specVersion : '2.0'
      let result
      if (spec === 'chara_card_v3') {
        result = { spec, spec_version: specVersion, data }
      } else {
        result = {
          spec: 'chara_card_v2',
          spec_version: specVersion,
          name: data.name,
          description: data.description,
          personality: data.personality,
          scenario: data.scenario,
          first_mes: data.first_mes,
          mes_example: data.mes_example,
          data,
        }
      }
      if (carry !== null && isCardRecord(carry.root)) {
        for (const key of Object.keys(carry.root)) {
          cardCarrySet(result, key, cardCarryClone(carry.root[key]))
        }
      }
      return result
    }

    function characterCardToImport(card, options = {}) {
      if (!isCardRecord(card) || !isCardRecord(card.data)) throw errorWithCode('character-card-invalid')
      const data = card.data
      const fields = {}
      const description = cardText(data.description)
      const systemPrompt = cardText(data.system_prompt).replace(/\{\{original\}\}/gi, '').trim()
      const prompt = [description, systemPrompt].filter(part => part.length > 0).join('\n\n')
      if (prompt.length > 0) fields.prompt = prompt
      if (cardText(data.name).length > 0) fields.name = cardText(data.name)
      if (cardText(data.personality).length > 0) fields.personalityCore = cardText(data.personality)
      if (cardText(data.scenario).length > 0) fields.background = cardText(data.scenario)
      if (typeof data.mes_example === 'string') {
        const dialogues = parseCardExampleDialogues(data.mes_example)
        if (dialogues.length > 0) fields.dialogues = dialogues
      }
      if (Array.isArray(data.tags)) {
        const tags = normalizeProfileTags(data.tags)
        if (tags.length > 0) fields.tags = tags
      }
      if (typeof data.avatar === 'string' && data.avatar.trim().length > 0) fields.avatar = data.avatar.trim()
      if (typeof options.avatarDataUrl === 'string' && options.avatarDataUrl.length > 0) fields.avatar = options.avatarDataUrl
      const extension = isCardRecord(data.extensions)
        ? data.extensions[CHARACTER_CARD_EXTENSION_KEY]
        : undefined
      if (isCardRecord(extension) && isCardRecord(extension.persona)) {
        Object.assign(fields, extension.persona)
      }
      let result
      try {
        result = buildImportedDraft(fields)
      } catch (error) {
        if (error && error.code === 'profile-invalid') throw errorWithCode('character-card-invalid')
        throw error
      }
      // Diff against the card this draft would export without a carry, so
      // only content the workbench does not generate is kept verbatim.
      const baseline = buildCharacterCard(result.draft, { includeAvatar: false })
      const carried = deriveCardCarry(card, baseline)
      return {
        ...result,
        cardCarry: carried.carry,
        preservedFields: carried.preservedFields,
        preservedBytes: carried.preservedBytes,
        preservationIssue: carried.issue,
        cardSpec: card.spec,
      }
    }

    const WINDOWS_RESERVED_FILE_NAME = /^(?:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])$/i

    function characterCardFileName(name, extension) {
      let cleaned = Array.from(String(name)
        .trim()
        .replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_')
        .replace(/[. ]+$/g, ''))
        .slice(0, 80)
        .join('')
        .replace(/[. ]+$/g, '')
      if (cleaned.length === 0) cleaned = 'persona'
      // Windows reserves device names even when an extension follows.
      if (WINDOWS_RESERVED_FILE_NAME.test(cleaned.split('.')[0].replace(/[. ]+$/g, ''))) cleaned = `_${cleaned}`
      return `${cleaned}.${extension}`
    }
