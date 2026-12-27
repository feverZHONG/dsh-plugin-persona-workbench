// Lossless card-carry rules shared by the Host and the generated Web Client.
// These helpers are pure JSON: the Client build inlines them after stripping
// export keywords, so this module must not import Node or browser APIs.

/** Version of the preserved-original block stored on a persona. */
export const CARD_CARRY_VERSION = 1
/** UTF-8 bytes of the whole serialized carry block allowed per persona. */
export const CARD_CARRY_MAX_BYTES = 2 * 1024 * 1024
/** Maximum nesting depth accepted inside the inert JSON block. */
export const CARD_CARRY_MAX_DEPTH = 32
export const CARD_CARRY_SPEC_V2 = 'chara_card_v2'
export const CARD_CARRY_SPEC_V3 = 'chara_card_v3'
/** The workbench's own extension key is regenerated on every export. */
export const CARD_CARRY_OWN_EXTENSION = 'dsh-persona-workbench'
/** Card `data` keys rebuilt from the editable draft; never carried. */
export const CARD_CARRY_REGENERATED_DATA_KEYS = Object.freeze([
  'name', 'description', 'personality', 'scenario', 'mes_example', 'system_prompt', 'tags',
])
/** Card root keys rebuilt from the draft or the exported card shape. */
export const CARD_CARRY_REGENERATED_ROOT_KEYS = Object.freeze([
  'spec', 'spec_version', 'data', 'name', 'description', 'personality', 'scenario', 'first_mes', 'mes_example',
])

function cardCarryOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key)
}

function cardCarryIsRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function cardCarrySet(target, key, value) {
  Object.defineProperty(target, key, { value, enumerable: true, configurable: true, writable: true })
}

/** Deep-clone JSON data without mutating either side. */
export function cardCarryClone(value) {
  if (value === undefined) return undefined
  return JSON.parse(JSON.stringify(value))
}

/** Structure-only inspection; returns 'ok' | 'too-deep' | 'invalid'. */
export function inspectCardCarryJson(value, depth = 0, ancestors = null) {
  if (depth > CARD_CARRY_MAX_DEPTH) return 'too-deep'
  if (value === null) return 'ok'
  const type = typeof value
  if (type === 'string' || type === 'boolean') return 'ok'
  if (type === 'number') return Number.isFinite(value) ? 'ok' : 'invalid'
  if (type !== 'object') return 'invalid'
  if (Array.isArray(value)) {
    const stack = ancestors === null ? new Set() : ancestors
    if (stack.has(value)) return 'invalid'
    stack.add(value)
    for (const item of value) {
      const result = inspectCardCarryJson(item, depth + 1, stack)
      if (result !== 'ok') return result
    }
    stack.delete(value)
    return 'ok'
  }
  const proto = Object.getPrototypeOf(value)
  if (proto !== Object.prototype && proto !== null) return 'invalid'
  const stack = ancestors === null ? new Set() : ancestors
  if (stack.has(value)) return 'invalid'
  stack.add(value)
  for (const key of Object.keys(value)) {
    const result = inspectCardCarryJson(value[key], depth + 1, stack)
    if (result !== 'ok') return result
  }
  stack.delete(value)
  return 'ok'
}

/** Serialized UTF-8 size; Infinity when the value cannot be serialized. */
export function cardCarryJsonBytes(value) {
  try {
    return new TextEncoder().encode(JSON.stringify(value)).length
  } catch {
    return Infinity
  }
}

/** Key-order-insensitive JSON equality; used to skip values that equal the export defaults. */
export function sameCardCarryValue(left, right) {
  if (left === right) return true
  if (typeof left !== typeof right) return false
  if (left === null || right === null) return false
  if (Array.isArray(left) || Array.isArray(right)) {
    if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) return false
    for (let index = 0; index < left.length; index += 1) {
      if (!sameCardCarryValue(left[index], right[index])) return false
    }
    return true
  }
  if (typeof left === 'object') {
    if (!cardCarryIsRecord(left) || !cardCarryIsRecord(right)) return false
    const leftKeys = Object.keys(left)
    const rightKeys = Object.keys(right)
    if (leftKeys.length !== rightKeys.length) return false
    for (const key of leftKeys) {
      if (!cardCarryOwn(right, key) || !sameCardCarryValue(left[key], right[key])) return false
    }
    return true
  }
  return false
}

/**
 * Strictly validate a stored or submitted carry block.
 * Returns { ok: true, value: cloned|null, bytes } or { ok: false, code }.
 */
export function readCardCarry(value) {
  if (value === null || value === undefined) return { ok: true, value: null, bytes: 0 }
  if (!cardCarryIsRecord(value)) return { ok: false, code: 'card-carry-invalid' }
  if (value.version !== CARD_CARRY_VERSION) return { ok: false, code: 'card-carry-invalid' }
  if (value.spec !== CARD_CARRY_SPEC_V2 && value.spec !== CARD_CARRY_SPEC_V3) return { ok: false, code: 'card-carry-invalid' }
  if (typeof value.specVersion !== 'string' || value.specVersion.length === 0 || value.specVersion.length > 32) return { ok: false, code: 'card-carry-invalid' }
  if (!cardCarryIsRecord(value.data) || !cardCarryIsRecord(value.root)) return { ok: false, code: 'card-carry-invalid' }
  for (const key of CARD_CARRY_REGENERATED_DATA_KEYS) {
    if (cardCarryOwn(value.data, key)) return { ok: false, code: 'card-carry-invalid' }
  }
  if (cardCarryOwn(value.data, 'extensions')) {
    const extensions = value.data.extensions
    if (!cardCarryIsRecord(extensions)) return { ok: false, code: 'card-carry-invalid' }
    if (cardCarryOwn(extensions, CARD_CARRY_OWN_EXTENSION)) return { ok: false, code: 'card-carry-invalid' }
  }
  for (const key of CARD_CARRY_REGENERATED_ROOT_KEYS) {
    if (cardCarryOwn(value.root, key)) return { ok: false, code: 'card-carry-invalid' }
  }
  const inspected = inspectCardCarryJson(value)
  if (inspected === 'too-deep') return { ok: false, code: 'card-carry-too-large' }
  if (inspected !== 'ok') return { ok: false, code: 'card-carry-invalid' }
  const cloned = {
    version: CARD_CARRY_VERSION,
    spec: value.spec,
    specVersion: value.specVersion,
    data: cardCarryClone(value.data),
    root: cardCarryClone(value.root),
  }
  const bytes = cardCarryJsonBytes(cloned)
  if (bytes > CARD_CARRY_MAX_BYTES) return { ok: false, code: 'card-carry-too-large' }
  return { ok: true, value: cloned, bytes }
}

/** Human-readable list of preserved keys, e.g. `extensions.some-tool`. */
export function describeCardCarryFields(carry) {
  const fields = []
  if (!cardCarryIsRecord(carry)) return fields
  if (cardCarryIsRecord(carry.data)) {
    for (const key of Object.keys(carry.data)) {
      if (key === 'extensions' && cardCarryIsRecord(carry.data.extensions)) {
        for (const extensionKey of Object.keys(carry.data.extensions)) fields.push(`extensions.${extensionKey}`)
      } else {
        fields.push(key)
      }
    }
  }
  if (cardCarryIsRecord(carry.root)) {
    for (const key of Object.keys(carry.root)) fields.push(`root.${key}`)
  }
  return fields
}

/**
 * Build the inert carry block from an imported card by diffing it against the
 * workbench-generated baseline for the same draft. Values identical to the
 * baseline are skipped, so importing our own export never creates a carry.
 * Returns { carry, preservedFields, preservedBytes, issue }.
 */
export function deriveCardCarry(card, baselineCard) {
  const empty = { carry: null, preservedFields: [], preservedBytes: 0, issue: null }
  if (!cardCarryIsRecord(card) || !cardCarryIsRecord(card.data) || !cardCarryIsRecord(baselineCard)) return empty
  const baselineData = cardCarryIsRecord(baselineCard.data) ? baselineCard.data : {}
  const baselineExtensions = cardCarryIsRecord(baselineData.extensions) ? baselineData.extensions : {}
  const preservedData = {}
  for (const key of Object.keys(card.data)) {
    if (CARD_CARRY_REGENERATED_DATA_KEYS.includes(key)) continue
    if (key === 'extensions') {
      const extensions = card.data.extensions
      if (!cardCarryIsRecord(extensions)) continue
      const kept = {}
      for (const extensionKey of Object.keys(extensions)) {
        if (extensionKey === CARD_CARRY_OWN_EXTENSION) continue
        if (cardCarryOwn(baselineExtensions, extensionKey)
          && sameCardCarryValue(extensions[extensionKey], baselineExtensions[extensionKey])) continue
        cardCarrySet(kept, extensionKey, cardCarryClone(extensions[extensionKey]))
      }
      if (Object.keys(kept).length > 0) cardCarrySet(preservedData, 'extensions', kept)
      continue
    }
    if (cardCarryOwn(baselineData, key) && sameCardCarryValue(card.data[key], baselineData[key])) continue
    cardCarrySet(preservedData, key, cardCarryClone(card.data[key]))
  }
  const preservedRoot = {}
  if (card.spec !== 'chara_card_v1') {
    const raw = cardCarryIsRecord(card.raw) ? card.raw : card
    for (const key of Object.keys(raw)) {
      if (CARD_CARRY_REGENERATED_ROOT_KEYS.includes(key)) continue
      if (cardCarryOwn(baselineCard, key) && sameCardCarryValue(raw[key], baselineCard[key])) continue
      cardCarrySet(preservedRoot, key, cardCarryClone(raw[key]))
    }
  }
  if (Object.keys(preservedData).length === 0 && Object.keys(preservedRoot).length === 0) return empty
  const spec = card.spec === CARD_CARRY_SPEC_V3 ? CARD_CARRY_SPEC_V3 : CARD_CARRY_SPEC_V2
  const rawSource = cardCarryIsRecord(card.raw) ? card.raw : card
  const rawSpecVersion = typeof rawSource.spec_version === 'string' ? rawSource.spec_version : ''
  const specVersion = rawSpecVersion.length > 0 && rawSpecVersion.length <= 32
    ? rawSpecVersion
    : (spec === CARD_CARRY_SPEC_V3 ? '3.0' : '2.0')
  const candidate = { version: CARD_CARRY_VERSION, spec, specVersion, data: preservedData, root: preservedRoot }
  const preservedFields = describeCardCarryFields(candidate)
  const checked = readCardCarry(candidate)
  if (!checked.ok) {
    const bytes = cardCarryJsonBytes(candidate)
    return { carry: null, preservedFields, preservedBytes: Number.isFinite(bytes) ? bytes : 0, issue: checked.code }
  }
  return { carry: checked.value, preservedFields, preservedBytes: checked.bytes, issue: null }
}
