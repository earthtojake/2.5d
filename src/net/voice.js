// Real-time peer-to-peer VoIP over trystero WebRTC media streams.
// Starts muted; unmuting captures the microphone once and enables its
// audio track so toggling mute is instant without renegotiating streams.
export function createVoice({
  net,
  getMic = () => navigator.mediaDevices?.getUserMedia({
    audio: {echoCancellation: true, noiseSuppression: true, autoGainControl: true}
  }),
  makeAudio = () => {
    const el = document.createElement('audio')
    el.autoplay = true
    el.playsInline = true
    return el
  },
  onChange
} = {}) {
  let stream = null
  let on = false
  let busy = false
  let error = null
  const peers = new Map() // userId -> audio element

  function syncTracks() {
    if (!stream) return
    for (const track of stream.getAudioTracks()) track.enabled = on
  }

  async function toggle() {
    if (busy) return on
    if (on) {
      on = false
      error = null
      syncTracks()
      onChange?.()
      return on
    }
    if (!stream) {
      if (!getMic) {
        error = 'Microphone unavailable'
        onChange?.()
        return false
      }
      busy = true
      try {
        stream = await getMic()
        error = null
        on = true
        syncTracks()
        net.setStream?.(stream)
      } catch (err) {
        on = false
        error = err?.name === 'NotAllowedError' ? 'Mic permission denied' : 'Microphone unavailable'
      } finally {
        busy = false
      }
      onChange?.()
      return on
    }
    on = true
    error = null
    syncTracks()
    onChange?.()
    return on
  }

  function attach(remoteStream, userId) {
    if (!userId || !remoteStream) return
    let el = peers.get(userId)
    if (!el) {
      el = makeAudio()
      peers.set(userId, el)
    }
    el.srcObject = remoteStream
    Promise.resolve(el.play?.()).catch(() => {})
  }

  function detach(userId) {
    const el = peers.get(userId)
    if (!el) return
    el.srcObject = null
    el.remove?.()
    peers.delete(userId)
  }

  function clearPeers() {
    for (const userId of [...peers.keys()]) detach(userId)
  }

  function stop() {
    on = false
    error = null
    if (stream) {
      net.setStream?.(null)
      for (const track of stream.getTracks?.() || []) track.stop()
      stream = null
    }
    clearPeers()
    onChange?.()
  }

  return {
    toggle,
    attach,
    detach,
    clearPeers,
    stop,
    get on() { return on },
    get error() { return error },
    get count() { return peers.size }
  }
}
