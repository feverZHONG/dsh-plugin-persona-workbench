    const AVATAR_DEFAULT_VIEW = { zoom: 1, centerX: 0.5, centerY: 0.5 }
    const AVATAR_CROP_DPR_LIMIT = 2

    function avatarValidDimensions(width, height) {
      return typeof width === 'number' && typeof height === 'number'
        && Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0
    }

    function avatarFiniteNumber(value, fallback) {
      return typeof value === 'number' && Number.isFinite(value) ? value : fallback
    }

    function avatarClamp(value, minimum, maximum) {
      return Math.min(maximum, Math.max(minimum, value))
    }

    function clampAvatarView(view, width, height) {
      if (!avatarValidDimensions(width, height)) return { ...AVATAR_DEFAULT_VIEW }
      const candidate = view !== null && typeof view === 'object' ? view : AVATAR_DEFAULT_VIEW
      const zoom = avatarClamp(avatarFiniteNumber(candidate.zoom, 1), 1, AVATAR_ZOOM_MAX)
      const side = Math.min(width, height) / zoom
      const halfX = side / (2 * width)
      const halfY = side / (2 * height)
      return {
        zoom,
        centerX: avatarClamp(avatarFiniteNumber(candidate.centerX, 0.5), halfX, 1 - halfX),
        centerY: avatarClamp(avatarFiniteNumber(candidate.centerY, 0.5), halfY, 1 - halfY),
      }
    }

    function avatarCropRect(view, width, height) {
      if (!avatarValidDimensions(width, height)) {
        return { x: 0, y: 0, size: 0, outputSize: 1, zoom: 1, centerX: 0.5, centerY: 0.5 }
      }
      const safe = clampAvatarView(view, width, height)
      const size = Math.min(width, height) / safe.zoom
      const maxX = Math.max(0, width - size)
      const maxY = Math.max(0, height - size)
      return {
        x: avatarClamp(safe.centerX * width - size / 2, 0, maxX),
        y: avatarClamp(safe.centerY * height - size / 2, 0, maxY),
        size,
        outputSize: Math.min(AVATAR_OUTPUT_MAX_SIZE, Math.max(1, Math.round(size))),
        zoom: safe.zoom,
        centerX: safe.centerX,
        centerY: safe.centerY,
      }
    }

    function avatarPreviewLayout(view, width, height, viewportSize) {
      const safe = clampAvatarView(view, width, height)
      if (!avatarValidDimensions(width, height) || !(viewportSize > 0)) {
        return { view: safe, displayWidth: 0, displayHeight: 0, left: 0, top: 0 }
      }
      const scale = viewportSize / Math.min(width, height) * safe.zoom
      const displayWidth = width * scale
      const displayHeight = height * scale
      return {
        view: safe,
        displayWidth,
        displayHeight,
        left: viewportSize / 2 - safe.centerX * displayWidth,
        top: viewportSize / 2 - safe.centerY * displayHeight,
      }
    }

    function avatarDragView(view, width, height, viewportSize, deltaX, deltaY) {
      const layout = avatarPreviewLayout(view, width, height, viewportSize)
      if (!(layout.displayWidth > 0) || !(layout.displayHeight > 0)) {
        return clampAvatarView(view, width, height)
      }
      return clampAvatarView({
        zoom: layout.view.zoom,
        centerX: layout.view.centerX - avatarFiniteNumber(deltaX, 0) / layout.displayWidth,
        centerY: layout.view.centerY - avatarFiniteNumber(deltaY, 0) / layout.displayHeight,
      }, width, height)
    }

    function avatarZoomView(view, zoom, width, height) {
      const safe = clampAvatarView(view, width, height)
      return clampAvatarView({
        zoom: avatarFiniteNumber(zoom, safe.zoom),
        centerX: safe.centerX,
        centerY: safe.centerY,
      }, width, height)
    }

    function closeAvatarSource(source) {
      if (source === null || typeof source !== 'object') return
      if (source.bitmap !== null && typeof source.bitmap === 'object' && typeof source.bitmap.close === 'function') {
        source.bitmap.close()
      }
    }

    function avatarBytesAscii(bytes, offset, length) {
      if (offset < 0 || length < 0 || offset + length > bytes.length) return ''
      let text = ''
      for (let index = 0; index < length; index += 1) text += String.fromCharCode(bytes[offset + index])
      return text
    }

    function avatarUint16Le(bytes, offset) {
      return bytes[offset] | (bytes[offset + 1] << 8)
    }

    function avatarUint16Be(bytes, offset) {
      return (bytes[offset] << 8) | bytes[offset + 1]
    }

    function avatarUint32Le(bytes, offset) {
      return (bytes[offset]
        | (bytes[offset + 1] << 8)
        | (bytes[offset + 2] << 16)
        | (bytes[offset + 3] << 24)) >>> 0
    }

    function avatarUint32Be(bytes, offset) {
      return ((bytes[offset] << 24)
        | (bytes[offset + 1] << 16)
        | (bytes[offset + 2] << 8)
        | bytes[offset + 3]) >>> 0
    }

    function readJpegDimensions(bytes) {
      if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null
      let offset = 2
      while (offset + 3 < bytes.length) {
        if (bytes[offset] !== 0xff) return null
        while (offset < bytes.length && bytes[offset] === 0xff) offset += 1
        if (offset >= bytes.length) return null
        const marker = bytes[offset]
        offset += 1
        if (marker === 0xd9 || marker === 0xda) return null
        if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) continue
        if (offset + 2 > bytes.length) return null
        const length = avatarUint16Be(bytes, offset)
        if (length < 2 || offset + length > bytes.length) return null
        const isFrameHeader = (marker >= 0xc0 && marker <= 0xc3)
          || (marker >= 0xc5 && marker <= 0xc7)
          || (marker >= 0xc9 && marker <= 0xcb)
          || (marker >= 0xcd && marker <= 0xcf)
        if (isFrameHeader) {
          if (length < 7) return null
          const height = avatarUint16Be(bytes, offset + 3)
          const width = avatarUint16Be(bytes, offset + 5)
          return width > 0 && height > 0 ? { format: 'jpeg', width, height } : null
        }
        offset += length
      }
      return null
    }

    function readWebpDimensions(bytes) {
      if (bytes.length < 20 || avatarBytesAscii(bytes, 0, 4) !== 'RIFF'
        || avatarBytesAscii(bytes, 8, 4) !== 'WEBP') return null
      let offset = 12
      while (offset + 8 <= bytes.length) {
        const type = avatarBytesAscii(bytes, offset, 4)
        const length = avatarUint32Le(bytes, offset + 4)
        const data = offset + 8
        if (length > bytes.length - data) return null
        if (type === 'VP8X' && length >= 10) {
          const width = 1 + (bytes[data + 4] | (bytes[data + 5] << 8) | (bytes[data + 6] << 16))
          const height = 1 + (bytes[data + 7] | (bytes[data + 8] << 8) | (bytes[data + 9] << 16))
          return { format: 'webp', width, height }
        }
        if (type === 'VP8 ' && length >= 10
          && bytes[data + 3] === 0x9d && bytes[data + 4] === 0x01 && bytes[data + 5] === 0x2a) {
          const width = avatarUint16Le(bytes, data + 6) & 0x3fff
          const height = avatarUint16Le(bytes, data + 8) & 0x3fff
          return width > 0 && height > 0 ? { format: 'webp', width, height } : null
        }
        if (type === 'VP8L' && length >= 5 && bytes[data] === 0x2f) {
          const bits = avatarUint32Le(bytes, data + 1)
          return { format: 'webp', width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 }
        }
        offset = data + length + (length & 1)
      }
      return null
    }

    /** Read only the container header so obviously oversized images never reach a decoder. */
    function readAvatarDimensions(bytes) {
      if (!(bytes instanceof Uint8Array) || bytes.length < 10) return null
      if (bytes[0] === 0x89 && avatarBytesAscii(bytes, 1, 3) === 'PNG'
        && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) {
        if (bytes.length < 24 || avatarBytesAscii(bytes, 12, 4) !== 'IHDR') return null
        const width = avatarUint32Be(bytes, 16)
        const height = avatarUint32Be(bytes, 20)
        return width > 0 && height > 0 ? { format: 'png', width, height } : null
      }
      if (avatarBytesAscii(bytes, 0, 6) === 'GIF87a' || avatarBytesAscii(bytes, 0, 6) === 'GIF89a') {
        const width = avatarUint16Le(bytes, 6)
        const height = avatarUint16Le(bytes, 8)
        return width > 0 && height > 0 ? { format: 'gif', width, height } : null
      }
      if (bytes[0] === 0xff && bytes[1] === 0xd8) return readJpegDimensions(bytes)
      return readWebpDimensions(bytes)
    }

    async function loadAvatarSource(file) {
      let header
      try {
        header = readAvatarDimensions(new Uint8Array(await file.arrayBuffer()))
      } catch {
        throw errorWithCode('avatar-invalid')
      }
      if (header === null) throw errorWithCode('avatar-invalid')
      if (header.width > AVATAR_MAX_DIMENSION || header.height > AVATAR_MAX_DIMENSION
        || header.width * header.height > AVATAR_MAX_PIXELS) {
        throw errorWithCode('avatar-dimensions-too-large')
      }
      if (typeof createImageBitmap !== 'function') throw errorWithCode('avatar-invalid')
      let bitmap
      try {
        bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
      } catch {
        throw errorWithCode('avatar-invalid')
      }
      const width = bitmap.width
      const height = bitmap.height
      if (!avatarValidDimensions(width, height)) {
        closeAvatarSource({ bitmap })
        throw errorWithCode('avatar-invalid')
      }
      // Check the decoded dimensions too; a malformed header must not bypass the limits.
      if (width > AVATAR_MAX_DIMENSION || height > AVATAR_MAX_DIMENSION || width * height > AVATAR_MAX_PIXELS) {
        closeAvatarSource({ bitmap })
        throw errorWithCode('avatar-dimensions-too-large')
      }
      return {
        bitmap,
        width,
        height,
        fileName: typeof file.name === 'string' ? file.name : '',
        fileType: typeof file.type === 'string' ? file.type : '',
        fileSize: typeof file.size === 'number' ? file.size : 0,
        gif: file.type === 'image/gif',
      }
    }

    function canvasToBlob(canvas, type, quality) {
      return new Promise((resolve, reject) => {
        try {
          canvas.toBlob(result => {
            if (result === null) reject(errorWithCode('avatar-encode-failed'))
            else resolve(result)
          }, type, quality)
        } catch {
          reject(errorWithCode('avatar-encode-failed'))
        }
      })
    }

    function blobToDataUrl(blob) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => {
          if (typeof reader.result === 'string' && reader.result.length > 0) resolve(reader.result)
          else reject(errorWithCode('avatar-encode-failed'))
        }
        reader.onerror = () => { reject(errorWithCode('avatar-encode-failed')) }
        reader.readAsDataURL(blob)
      })
    }

    async function encodeAvatarWebp(source, view) {
      const crop = avatarCropRect(view, source.width, source.height)
      const sizes = []
      for (const candidate of [crop.outputSize, Math.min(crop.outputSize, 384), Math.min(crop.outputSize, 256)]) {
        const size = Math.max(1, Math.round(candidate))
        if (!sizes.includes(size)) sizes.push(size)
      }
      let pngFallback = false
      for (const size of sizes) {
        const canvas = document.createElement('canvas')
        canvas.width = size
        canvas.height = size
        const context = canvas.getContext('2d', { alpha: true })
        if (context === null) throw errorWithCode('avatar-encode-failed')
        context.clearRect(0, 0, size, size)
        context.imageSmoothingEnabled = true
        context.imageSmoothingQuality = 'high'
        context.drawImage(source.bitmap, crop.x, crop.y, crop.size, crop.size, 0, 0, size, size)
        let fallbackBlob = null
        if (!pngFallback) {
          for (const quality of AVATAR_WEBP_QUALITIES) {
            const blob = await canvasToBlob(canvas, 'image/webp', quality)
            if (blob.type === 'image/webp') {
              if (blob.size > AVATAR_STORED_MAX_BYTES) continue
              const dataUrl = await blobToDataUrl(blob)
              if (!dataUrl.startsWith(AVATAR_DATA_PREFIX) || dataUrl.length > AVATAR_DATA_MAX) continue
              return dataUrl
            }
            // Browsers without a WebP encoder silently return another type
            // (normally PNG). Keep that result and use PNG from here on.
            pngFallback = true
            fallbackBlob = blob
            break
          }
        }
        if (pngFallback) {
          const blob = fallbackBlob !== null && fallbackBlob.type === 'image/png'
            ? fallbackBlob
            : await canvasToBlob(canvas, 'image/png')
          if (blob.type !== 'image/png') continue
          if (blob.size > AVATAR_STORED_MAX_BYTES) continue
          const dataUrl = await blobToDataUrl(blob)
          if (!dataUrl.startsWith(AVATAR_PNG_DATA_PREFIX) || dataUrl.length > AVATAR_DATA_MAX) continue
          return dataUrl
        }
      }
      throw errorWithCode('avatar-encode-failed')
    }

    function AvatarCropDialog(props) {
      const { source, t, onCancel, onApply } = props
      const dialogRef = useRef(null)
      const stageRef = useRef(null)
      const canvasRef = useRef(null)
      const dragRef = useRef(null)
      const [view, setView] = useState(() => clampAvatarView(AVATAR_DEFAULT_VIEW, source.width, source.height))
      const [stageSize, setStageSize] = useState(320)
      const [busy, setBusy] = useState(false)
      const [actionError, setActionError] = useState(null)
      const crop = avatarCropRect(view, source.width, source.height)

      useEffect(() => {
        const dialog = dialogRef.current
        if (dialog === null) return undefined
        const previous = document.activeElement
        if (typeof dialog.showModal === 'function') {
          if (!dialog.open) dialog.showModal()
        } else {
          dialog.setAttribute('open', '')
        }
        return () => {
          if (dialog.open && typeof dialog.close === 'function') {
            try { dialog.close() } catch { /* the dialog may already be detached */ }
          }
          if (previous !== null && typeof previous.focus === 'function' && previous.isConnected) previous.focus()
        }
      }, [])

      useEffect(() => {
        const stage = stageRef.current
        if (stage === null) return undefined
        const measure = () => {
          const width = stage.clientWidth
          if (width > 0) setStageSize(width)
        }
        measure()
        if (typeof ResizeObserver === 'function') {
          const observer = new ResizeObserver(measure)
          observer.observe(stage)
          return () => { observer.disconnect() }
        }
        window.addEventListener('resize', measure)
        return () => { window.removeEventListener('resize', measure) }
      }, [])

      useEffect(() => {
        const canvas = canvasRef.current
        if (canvas === null || stageSize <= 0) return
        const dpr = Math.min(AVATAR_CROP_DPR_LIMIT, Math.max(1, window.devicePixelRatio || 1))
        const pixels = Math.max(1, Math.round(stageSize * dpr))
        if (canvas.width !== pixels) canvas.width = pixels
        if (canvas.height !== pixels) canvas.height = pixels
        const context = canvas.getContext('2d', { alpha: true })
        if (context === null) return
        context.clearRect(0, 0, pixels, pixels)
        context.imageSmoothingEnabled = true
        context.imageSmoothingQuality = 'high'
        context.drawImage(source.bitmap, crop.x, crop.y, crop.size, crop.size, 0, 0, pixels, pixels)
      }, [crop.x, crop.y, crop.size, source, stageSize])

      const changeZoom = (nextZoom) => {
        if (busy) return
        setView(avatarZoomView(view, nextZoom, source.width, source.height))
      }
      const resetView = () => {
        if (!busy) setView(clampAvatarView(AVATAR_DEFAULT_VIEW, source.width, source.height))
      }
      const finishPointer = (event) => {
        if (dragRef.current !== null && dragRef.current.pointerId === event.pointerId) dragRef.current = null
        if (event.currentTarget !== null && typeof event.currentTarget.releasePointerCapture === 'function') {
          try { event.currentTarget.releasePointerCapture(event.pointerId) } catch { /* capture may already be released */ }
        }
      }
      const handlePointerDown = (event) => {
        if (busy || (typeof event.button === 'number' && event.button !== 0)) return
        dragRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, view }
        if (typeof event.currentTarget.setPointerCapture === 'function') {
          try { event.currentTarget.setPointerCapture(event.pointerId) } catch { /* keyboard and synthetic input need no capture */ }
        }
        event.preventDefault()
      }
      const handlePointerMove = (event) => {
        const drag = dragRef.current
        if (drag === null || drag.pointerId !== event.pointerId) return
        setView(avatarDragView(drag.view, source.width, source.height, stageSize, event.clientX - drag.x, event.clientY - drag.y))
      }
      const handleKeyDown = (event) => {
        if (busy) return
        const step = event.shiftKey ? 24 : 8
        if (event.key === '+' || event.key === '=') {
          event.preventDefault()
          changeZoom(view.zoom + 0.1)
          return
        }
        if (event.key === '-' || event.key === '_') {
          event.preventDefault()
          changeZoom(view.zoom - 0.1)
          return
        }
        let deltaX = 0
        let deltaY = 0
        if (event.key === 'ArrowLeft') deltaX = -step
        else if (event.key === 'ArrowRight') deltaX = step
        else if (event.key === 'ArrowUp') deltaY = -step
        else if (event.key === 'ArrowDown') deltaY = step
        else return
        event.preventDefault()
        setView(avatarDragView(view, source.width, source.height, stageSize, deltaX, deltaY))
      }
      const cancel = () => { if (!busy) onCancel() }
      const apply = async () => {
        if (busy) return
        setBusy(true)
        setActionError(null)
        try {
          onApply(await encodeAvatarWebp(source, view))
        } catch (error) {
          setActionError(error)
          setBusy(false)
        }
      }

      return h('dialog', {
        ref: dialogRef,
        className: 'pw-avatarDialog',
        'aria-labelledby': 'pw-avatar-crop-title',
        onCancel: (event) => { event.preventDefault(); cancel() },
        onClick: (event) => { if (event.target === event.currentTarget) cancel() },
      },
      h('div', { className: 'pw-avatarDialogBody' },
        h('div', { className: 'pw-avatarDialogHead' },
          h('h2', { id: 'pw-avatar-crop-title', className: 'pw-avatarDialogTitle' }, t('avatarCrop.title')),
          h('p', { className: 'pw-hint' }, t('avatarCrop.hint'))),
        h('div', {
          ref: stageRef,
          className: 'pw-avatarCropStage',
          role: 'application',
          tabIndex: busy ? -1 : 0,
          'aria-label': t('avatarCrop.stageLabel'),
          onPointerDown: handlePointerDown,
          onPointerMove: handlePointerMove,
          onPointerUp: finishPointer,
          onPointerCancel: finishPointer,
          onLostPointerCapture: finishPointer,
          onKeyDown: handleKeyDown,
        },
        h('canvas', { ref: canvasRef, className: 'pw-avatarCropCanvas', 'aria-hidden': true }),
        h('span', { className: 'pw-avatarCropGuide', 'aria-hidden': true })),
        h('div', { className: 'pw-avatarCropControls' },
          h('button', {
            type: 'button',
            className: 'pw-btn pw-avatarCropZoom',
            disabled: busy || view.zoom <= 1,
            'aria-label': t('avatarCrop.zoomOut'),
            title: t('avatarCrop.zoomOut'),
            onClick: () => { changeZoom(view.zoom - 0.2) },
          }, '−'),
          h('input', {
            type: 'range',
            className: 'pw-avatarCropRange',
            min: 1,
            max: AVATAR_ZOOM_MAX,
            step: 0.01,
            value: view.zoom,
            disabled: busy,
            'aria-label': t('avatarCrop.zoom'),
            onChange: (event) => { changeZoom(Number(event.target.value)) },
          }),
          h('button', {
            type: 'button',
            className: 'pw-btn pw-avatarCropZoom',
            disabled: busy || view.zoom >= AVATAR_ZOOM_MAX,
            'aria-label': t('avatarCrop.zoomIn'),
            title: t('avatarCrop.zoomIn'),
            onClick: () => { changeZoom(view.zoom + 0.2) },
          }, '+'),
          h('button', {
            type: 'button',
            className: 'pw-btn',
            disabled: busy,
            onClick: resetView,
          }, t('avatarCrop.reset'))),
        h('p', { className: 'pw-avatarCropMeta' }, t('avatarCrop.output', { size: crop.outputSize })),
        source.gif ? h('p', { className: 'pw-hint' }, t('avatarCrop.gifHint')) : null,
        actionError !== null ? h('div', { className: 'pw-alert', role: 'alert' }, describeError(actionError, t)) : null,
        h('div', { className: 'pw-avatarCropActions' },
          h('button', {
            type: 'button',
            className: 'pw-btn',
            disabled: busy,
            onClick: cancel,
          }, t('avatarCrop.cancel')),
          h('button', {
            type: 'button',
            className: 'pw-btn pw-btnPrimary',
            disabled: busy,
            onClick: () => { void apply() },
          }, busy ? t('avatarCrop.applying') : t('avatarCrop.apply')))))
    }
