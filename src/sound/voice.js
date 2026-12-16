import { seed } from '../game/street/voices.js'

// The recorded voices (voice-lines.js, art/voice/), played through the
// game's own mix. Files are fetched the first time a line is needed and
// kept. Relay's lines come over the walkie-talkie (walkie.js); everyone
// else is heard plainly, a little lower. One voice at a time: a new line
// waits for the one before, unless it is urgent.

let files = {}
try {
  files = import.meta.glob('../../art/voice/*/*.mp3', { query: '?url', import: 'default', eager: true })
} catch { /* Not built by Vite: no voices. */ }

// voice/id -> url
export const clips = Object.fromEntries(Object.entries(files).map(([k, url]) => {
  const m = /voice\/([^/]+)\/([^/]+)\.mp3$/.exec(k)
  return [m[1]+'/'+m[2], url]
}))

export const has = key => !!clips[key]

// Which recorded voice fits someone in a story: crew bosses and members
// by build and name, the people saved by build and how they are named.
export function castOf(role, name = '', femme = null, lead = false) {
  if (role === 'crew') {
    if (lead) return femme ? 'queen' : 'boss'
    return seed(name) < .5 ? 'thug' : 'brute'
  }
  const old = /^(Mr\.|Mrs\.|Grandma|Grandpa|Old )/.test(name)
  if (femme) return old ? 'lady' : 'girl'
  return old ? 'elder' : 'guy'
}

// A line from a set, chosen by a seed so it varies: 'plea' or 'plea2'.
export function pick(voice, base, n = Math.random()) {
  const two = clips[voice+'/'+base+'2']
  return two && n > .5 ? voice+'/'+base+'2' : voice+'/'+base
}

export function createVoices({ audio, walkie }) {
  const buffers = new Map()
  let playing = null, queue = [], until = 0

  async function load(key) {
    if (!buffers.has(key)) buffers.set(key, (async () => {
      const a = audio(); if (!a) return null
      const res = await fetch(clips[key])
      return a.ctx.decodeAudioData(await res.arrayBuffer())
    })().catch(() => { buffers.delete(key); return null }))
    return buffers.get(key)
  }

  async function play(key, { radio = false, urgent = false, gain = 1 } = {}) {
    if (!clips[key]) return false
    const a = audio(); if (!a) return false
    const now = a.ctx.currentTime
    if (playing && !urgent && now < until) {
      if (queue.length < 2) queue.push([key, { radio, gain }])
      return true
    }
    if (urgent) { try { playing?.stop() } catch {} queue = [] }
    const buffer = await load(key)
    if (!buffer) return false
    const src = a.ctx.createBufferSource(), g = a.ctx.createGain()
    src.buffer = buffer
    g.gain.value = gain
    let out = a.out
    // Over the radio: a narrow band and a little grit, like a handset.
    if (radio) {
      const hp = a.ctx.createBiquadFilter(), lp = a.ctx.createBiquadFilter(), drive = a.ctx.createWaveShaper()
      hp.type = 'highpass'; hp.frequency.value = 320
      lp.type = 'lowpass'; lp.frequency.value = 3400
      const curve = new Float32Array(256)
      for (let i = 0; i < 256; i++) { const x = i/128-1; curve[i] = Math.tanh(2.2*x)/Math.tanh(2.2) }
      drive.curve = curve
      hp.connect(lp).connect(drive).connect(g)
      out = hp
      walkie?.open()
    }
    if (out !== g) src.connect(out); else src.connect(g)
    g.connect(a.out)
    const start = a.ctx.currentTime+(radio ? .14 : 0)
    src.start(start)
    playing = src
    until = start+buffer.duration
    src.onended = () => {
      if (radio) walkie?.close()
      if (playing === src) playing = null
      const next = queue.shift()
      if (next) setTimeout(() => play(...next), 160)
    }
    return true
  }

  return {
    play,
    // Fetch the lines that come first, so the first call is not late.
    warm(keys) { for (const k of keys) if (clips[k]) load(k) },
    hush() { try { playing?.stop() } catch {} queue = [] },
    get busy() { const a = audio(); return !!playing && !!a && a.ctx.currentTime < until },
  }
}
