    function useAvatarCropFlow(props) {
      const { busy, setBusy, selectedId, creating, setNotice, setActionError, setLeaveTarget } = props
      const [avatarSource, setAvatarSource] = useState(null)
      const [avatarError, setAvatarError] = useState(null)
      const avatarInputRef = useRef(null)
      const avatarButtonRef = useRef(null)
      const avatarSourceRef = useRef(null)
      avatarSourceRef.current = avatarSource

      const closeSource = () => {
        const source = avatarSourceRef.current
        avatarSourceRef.current = null
        setAvatarSource(null)
        if (source !== null) closeAvatarSource(source)
      }

      useEffect(() => {
        setAvatarError(null)
      }, [selectedId, creating])

      useEffect(() => {
        const source = avatarSourceRef.current
        if (source === null) return
        avatarSourceRef.current = null
        setAvatarSource(null)
        closeAvatarSource(source)
      }, [selectedId, creating])

      useEffect(() => () => {
        const source = avatarSourceRef.current
        avatarSourceRef.current = null
        if (source !== null) closeAvatarSource(source)
      }, [])

      const cancel = () => {
        closeSource()
        window.requestAnimationFrame(() => {
          if (avatarButtonRef.current !== null) avatarButtonRef.current.focus()
        })
      }

      const finish = () => {
        closeSource()
        setAvatarError(null)
        window.requestAnimationFrame(() => {
          if (avatarButtonRef.current !== null) avatarButtonRef.current.focus()
        })
      }

      const handleFile = async (event) => {
        const input = event.target
        const file = input.files && input.files[0]
        input.value = ''
        if (!file || busy !== null) return
        setNotice(null)
        setActionError(null)
        setAvatarError(null)
        setLeaveTarget(null)
        if (!/^image\/(?:png|jpeg|webp|gif)$/.test(file.type)) {
          setAvatarError(errorWithCode('avatar-invalid'))
          return
        }
        if (file.size > AVATAR_INPUT_MAX_BYTES) {
          setAvatarError(errorWithCode('avatar-source-too-large'))
          return
        }
        setBusy('avatar')
        try {
          const source = await loadAvatarSource(file)
          const previous = avatarSourceRef.current
          if (previous !== null) closeAvatarSource(previous)
          avatarSourceRef.current = source
          setAvatarSource(source)
        } catch (error) {
          setAvatarError(error)
        } finally {
          setBusy(null)
        }
      }

      return {
        source: avatarSource,
        error: avatarError,
        inputRef: avatarInputRef,
        buttonRef: avatarButtonRef,
        handleFile,
        cancel,
        finish,
      }
    }
