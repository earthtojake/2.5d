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
// then everyone on the street. Rank decides only who an urgent line may cut
// in over; otherwise lines are said in the order they came, so a
// conversation keeps its order.
const rank = key => key.startsWith('relay/') ? 2 : key.startsWith('kai/') ? 1 : 0
// `queue`: most lines waiting; `stale`: seconds a passing line (a bark, a
// whoop) may wait before it is dropped; a line of a story (`keep`) always
// waits its turn. `gap`: the breath between two lines. `speech`: seconds
// allowed per letter of a line read by the browser, should it never say
// it has finished.
export const VOICE = { queue: 8, stale: 6, gap: .15, speech: .09 }

// One voice at a time, recorded or read out. A line is either a recording
// (`key`, voice-lines.js) or words for the browser to read (`text`) when
// there is no recording of them. `how`:
//   radio   over the walkie-talkie (Relay)
//   urgent  may cut in over a lesser line still talking (not a story's)
//   keep    a story's line: never dropped for waiting, never cut
//   rank    who is speaking, for read lines (recordings say by their key)
//   shown   called once, as the line starts (or, if it never will, as it
//           is dropped), so its caption comes up with its voice
//   gain    level of a recording
//   speak   the browser voice for a read line (relay.js voiceFor)
export function createVoices({ audio, walkie, talking = () => {}, speech = null,
  have = key => !!clips[key], fetchClip = key => fetch(clips[key]).then(r => r.arrayBuffer()),
  clock = () => performance.now()/1000, later = (f, s) => setTimeout(f, s*1000) }) {
  const buffers = new Map()
  // `busy` is held from the moment a line is chosen (its file may still be
  // loading) until it ends and its breath is over, so two never overlap.
  let playing = null, busy = false, held = false, heldAt = 0, queue = []
  // Bumped by hush(): a line still loading or in its breath is let go.
  let gen = 0

  async function load(key) {
    if (!buffers.has(key)) buffers.set(key, (async () => {
      const a = audio(); if (!a) return null
      return a.ctx.decodeAudioData(await fetchClip(key))
    })().catch(() => { buffers.delete(key); return null }))
    return buffers.get(key)
  }

  const show = entry => { const f = entry.how.shown; entry.how.shown = null; f?.() }
  const fresh = (q, now) => q.how.keep || now-q.at < VOICE.stale

  function next() {
    playing = null
    const now = clock()
    for (const q of queue) if (!fresh(q, now)) show(q)
    queue = queue.filter(q => fresh(q, now))
    // Paused: the line said is finished, the rest wait for the game.
    const q = held ? null : queue.shift()
    busy = !!q
    const g = gen
    if (q) later(() => g === gen ? start(q) : (show(q), next()), VOICE.gap)
    else talking(false)
  }

  async function start(entry) {
    busy = true
    talking(true)
    if (entry.text) return read(entry)
    const g0 = gen
    const buffer = await load(entry.key)
    const a = audio()
    if (!buffer || !a || g0 !== gen) { show(entry); return next() }
    const { radio = false, gain = 1 } = entry.how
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
    show(entry)
    const line = { stop: () => { try { src.stop() } catch {} }, entry }
    playing = line
    src.onended = () => {
      if (radio) walkie?.close()
      if (playing === line) next()
    }
  }

  // Words with no recording, read by the browser's own voice: over the
  // walkie-talkie for Relay, squelch first. The browser does not always say
  // when it has finished, so a line has at most its length in time.
  function read(entry) {
    const { radio = false, speak = null } = entry.how
    if (!speech) { show(entry); return next() }
    let done = false
    const line = { entry, stop: () => { speech.cancel(); finish() } }
    function finish() {
      if (done) return
      done = true
      if (radio) walkie?.close()
      if (playing === line) next()
    }
    playing = line
    if (radio) walkie?.open()
    later(() => {
      if (done || playing !== line) return
      show(entry)
      speech.say(entry.text, speak, finish)
      later(finish, 2+entry.text.length*VOICE.speech)
    }, radio ? .25 : 0)
  }

  function add(entry) {
    if (!busy && !held) { start(entry); return true }
    const p = playing?.entry
    if (entry.how.urgent && p && !p.how.keep && p.rank < entry.rank) {
      queue.unshift(entry)
      playing.stop()
      return true
    }
    // Urgent: ahead of the lesser lines waiting. Otherwise last in line.
    const at = entry.how.urgent ? queue.findIndex(q => q.rank < entry.rank) : -1
    if (at < 0) queue.push(entry); else queue.splice(at, 0, entry)
    // Too many waiting: the oldest passing line goes, never a story's.
    while (queue.length > VOICE.queue) {
      const i = queue.findIndex(q => !q.how.keep)
      if (i < 0) break
      show(queue[i])
      queue.splice(i, 1)
    }
    return true
  }

  // A recorded line, now or as soon as the one speaking is done.
  function play(key, how = {}) {
    if (!have(key) || !audio()) return false
    return add({ key, how: { ...how }, at: clock(), rank: rank(key) })
  }
  // Words with no recording, read out in their turn.
  function say(text, how = {}) {
    if (!text || !speech || !audio()) return false
    return add({ text, how: { ...how }, at: clock(), rank: how.rank ?? 0 })
  }

  return {
    play, say,
    // Fetch the lines that come first, so the first call is not late.
    warm(keys) { for (const k of keys) if (have(k)) load(k) },
    // Everything stops: Sound off. What was waiting still gets its caption.
    hush() {
      gen++
      const waiting = queue
      queue = []
      for (const q of waiting) show(q)
      if (playing) playing.stop()
      else if (!busy) talking(false)
    },
    // The game paused: finish the line being said, hold the rest.
    // Time paused does not count against a line kept waiting.
    hold(on) {
      if (!!on === held) return
      held = !!on
      if (held) heldAt = clock()
      else for (const q of queue) q.at += clock()-heldAt
      if (!held && !busy && queue.length) next()
    },
    get busy() { return busy },
  }
}
