    // UI-only stable keys for editable rows. The symbol property is copied by
    // object spread, ignored by JSON serialization, and never sent to the Host.
    const ROW_KEY_SYMBOL = Symbol('persona-workbench.row-key')
    let nextRowKey = 1
    const fallbackRowKeys = typeof WeakMap === 'function' ? new WeakMap() : null

    function stableRowKey(row) {
      if (row === null || typeof row !== 'object') return `row-${nextRowKey++}`
      const existing = row[ROW_KEY_SYMBOL]
      if (Number.isInteger(existing)) return `row-${existing}`
      const key = nextRowKey
      nextRowKey += 1
      if (Object.isExtensible(row)) {
        try {
          Object.defineProperty(row, ROW_KEY_SYMBOL, {
            value: key,
            enumerable: true,
            configurable: true,
            writable: true,
          })
          return `row-${key}`
        } catch {
          // Fall through to the side-table fallback for exotic objects.
        }
      }
      if (fallbackRowKeys !== null) {
        let fallback = fallbackRowKeys.get(row)
        if (fallback === undefined) {
          fallback = key
          fallbackRowKeys.set(row, fallback)
        }
        return `row-${fallback}`
      }
      return `row-${key}`
    }
