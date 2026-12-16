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

// A written line's id, from its words: its recording, if any, is <voice>/s-<id>.
export function textId(text) {
  let h = 2166136261
  for (const c of String(text).trim()) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return (h >>> 0).toString(36)
}
// The recording of exactly these words, in whichever voice it was made.
const byText = Object.fromEntries(Object.keys(clips).filter(k => k.includes('/s-')).map(k => [k.split('/s-')[1], k]))
export const spoken = text => byText[textId(text)] ?? null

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

// Who comes first when two want to speak: Relay over the radio, then Kai,
// then everyone on the street.
const rank = key => key.startsWith('relay/') ? 2 : key.startsWith('kai/') ? 1 : 0
export const VOICE = { queue: 6, stale: 10, gap: .12 }

export function createVoices({ audio, walkie, talking = () => {} }) {
  const buffers = new Map()
  // `busy` is held from the moment a line is chosen (its file may still be
  // loading) until it ends, so two lines never start over each other.
  let playing = null, busy = false, queue = []

  async function load(key) {
    if (!buffers.has(key)) buffers.set(key, (async () => {
      const a = audio(); if (!a) return null
      const res = await fetch(clips[key])
      return a.ctx.decodeAudioData(await res.arrayBuffer())
    })().catch(() => { buffers.delete(key); return null }))
    return buffers.get(key)
  }

  function next() {
    playing = null
    const now = performance.now()/1000
    queue = queue.filter(q => now-q.at < VOICE.stale)
    const q = queue.shift()
    // Still busy through the breath between two lines.
    busy = !!q
    if (q) setTimeout(() => start(q.key, q.how), VOICE.gap*1000)
    else talking(false)
  }

  async function start(key, how) {
    busy = true
    talking(true)
    const buffer = await load(key)
    const a = audio()
    if (!buffer || !a) return next()
    const { radio = false, gain = 1 } = how
    const src = a.ctx.createBufferSource(), g = a.ctx.createGain()
    src.buffer = buffer
    g.gain.value = gain
    // Over the radio: a narrow band and a little grit, like a handset.
    if (radio) {
      const hp = a.ctx.createBiquadFilter(), lp = a.ctx.createBiquadFilter(), drive = a.ctx.createWaveShaper()
      hp.type = 'highpass'; hp.frequency.value = 300
      lp.type = 'lowpass'; lp.frequency.value = 3600
      const curve = new Float32Array(256)
      for (let i = 0; i < 256; i++) { const x = i/128-1; curve[i] = Math.tanh(1.8*x)/Math.tanh(1.8) }
      drive.curve = curve
      src.connect(hp).connect(lp).connect(drive).connect(g)
      walkie?.open()
    } else src.connect(g)
    g.connect(a.out)
    // The squelch first, then the voice, clear of it.
    src.start(a.ctx.currentTime+(radio ? .22 : .02))
    playing = { src, rank: rank(key), radio }
    src.onended = () => {
      if (radio) walkie?.close()
      if (playing?.src === src) next()
    }
  }

  // Play a line now, or as soon as the one speaking is done. A more
  // important line marked urgent cuts in over a lesser one; otherwise it
  // goes to the front of the line. Lines kept waiting too long are dropped.
  function play(key, how = {}) {
    if (!clips[key] || !audio()) return false
    if (!busy) { start(key, how); return true }
    const entry = { key, how, at: performance.now()/1000, rank: rank(key) }
    if (how.urgent && playing && playing.rank < entry.rank) {
      queue = queue.filter(q => q.rank >= entry.rank)
      queue.unshift(entry)
      try { playing.src.stop() } catch {}
      return true
    }
    // Waiting in order of who matters most, then who asked first.
    const at = queue.findIndex(q => q.rank < entry.rank)
    if (at < 0) queue.push(entry); else queue.splice(at, 0, entry)
    if (queue.length > VOICE.queue) queue.pop()
    return true
  }

  return {
    play,
    // Fetch the lines that come first, so the first call is not late.
    warm(keys) { for (const k of keys) if (clips[k]) load(k) },
    hush() { queue = []; try { playing?.src.stop() } catch {} },
    get busy() { return busy },
  }
}
