import { seed } from '../game/street/voices.js'

// The recorded voices (voice-lines.js, art/voice/), played through the
// game's own mix. Files are fetched the first time a line is needed and
// kept. Relay's lines come over the walkie-talkie (walkie.js); everyone
// else is heard plainly, a little lower. One voice at a time: a new line
// waits for the one before, urgent or not; urgent only goes first.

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
// then everyone on the street. Rank decides only which waiting lines an
// urgent one goes ahead of; otherwise lines are said in the order they came, so a
// conversation keeps its order.
const rank = key => key.startsWith('relay/') ? 2 : key.startsWith('kai/') ? 1 : 0
// `queue`: most lines waiting in a lane; `stale`: seconds a passing line (a
// bark, a whoop) may wait before it is dropped; a line of a story (`keep`)
// waits its turn. `gap`: the breath between two lines. `stall`: seconds the
// audio clock may stand still under a playing line before it gives way. `speech`: seconds
// allowed per letter of a line read by the browser once it has begun,
// should it never say it has finished: never cut while the browser still
// says it is talking, up to `most` a letter.
export const VOICE = { queue: 8, stale: 6, gap: .15, speech: .12, most: .3, late: 4, stall: 3 }

// How a voice carries in the street. A voice falls away with distance
// (inverse distance past `ref` metres, in three dimensions, so a crew
// below a rooftop is heard less than one beside you), loses its top end to
// the air, arrives a little late, and comes from where the speaker stands:
// left or right of the view, a little quieter behind. A shout carries
// further than talk: clear within `ref` metres, gone by `range` (talk
// carries as far as the crew can be overheard, incidents.js listen). A line
// is begun only within range and above `hear` (and only then captioned);
// one already being said is never cut: it fades as the hero goes.
export const AIR = {
  talk: { level: .9, ref: 14, range: 70 },
  shout: { level: 1, ref: 18, range: 150 },
  hear: .04,        // the quietest a line may be and still be begun
  sound: 343,       // metres a second: how late a far voice arrives
  muffle: 60,       // metres over which the air takes the top off a voice
  behind: .75,      // a voice from straight behind, this loud
  ear: 1.4,         // the hero's ears above their feet
  duck: .45,        // the street under Relay or Kai talking in the ear
}

// What a voice at `at` sounds like to a hero at `ear` facing `yaw` (the
// orbit camera's: looking down -Z at zero yaw, as scene.js).
export function carry(at, ear, kind = 'talk', yaw = ear.yaw ?? 0) {
  const k = AIR[kind] ?? AIR.talk
  const dx = at.x-ear.x, dy = (at.y ?? ear.y)+1.5-(ear.y+AIR.ear), dz = at.z-ear.z
  const d = Math.hypot(dx, dy, dz)
  const fall = 1/(1+Math.max(0, d-k.ref)/k.ref)
  const cos = Math.cos(yaw), sin = Math.sin(yaw)
  const flat = Math.hypot(dx, dz)
  // Across the view (-1 left, 1 right) and along it (1 ahead, -1 behind).
  const side = flat > .5 ? (dx*cos-dz*sin)/flat : 0
  const ahead = flat > .5 ? (-dx*sin-dz*cos)/flat : 1
  const back = 1-(1-AIR.behind)*Math.max(0, -ahead)
  // The last third of the range fades to nothing.
  const edge = Math.max(0, Math.min(1, (k.range-d)/(k.range*.3)))
  return {
    d,
    gain: k.level*fall*back*edge,
    pan: Math.max(-1, Math.min(1, side*.8*Math.min(1, flat/3))),
    cutoff: Math.max(1400, 16000*Math.exp(-d/AIR.muffle)),
    delay: d/AIR.sound,
  }
}

// Two lanes, each one voice at a time: in the ear (Relay over the radio,
// Kai himself) and on the street (everyone else, where they stand). Both
// may talk at once, as in life; the street steps back while the ear talks.
// A line is either a recording (`key`, voice-lines.js) or words for the
// browser to read (`text`) when there is no recording of them; the
// browser has one voice for the page, so read lines take turns across
// both lanes. `how`:
//   radio   over the walkie-talkie (Relay)
//   urgent  goes ahead of the lesser lines waiting (never cuts one talking)
//   keep    a story's line: never dropped for waiting, never cut
//   rank    who is speaking, for read lines (recordings say by their key)
//   at      where the speaker stands, {x,y,z} or a function giving it: on
//           the street lane; left out, a line is in the ear
//   loud    'shout' or 'talk' (AIR), how far it carries
//   shown   called once, as the line starts (or as a waiting line is
//           dropped while it could be heard), so its caption comes with it
//   gain    level of a recording
//   speak   the browser voice for a read line (relay.js voiceFor)
export function createVoices({ audio, walkie, talking = () => {}, speech = null,
  have = key => !!clips[key], fetchClip = key => fetch(clips[key]).then(r => r.arrayBuffer()),
  clock = () => performance.now()/1000, later = (f, s) => setTimeout(f, s*1000) }) {
  const buffers = new Map()
  let listener = null, held = false, heldAt = 0, reading = null, gen = 0
  const where = at => typeof at === 'function' ? at() : at
  const hearing = entry => {
    const at = entry.how.at && where(entry.how.at)
    return at && listener ? carry(at, listener, entry.how.loud, listener.yaw) : null
  }
  // Out of earshot: a street line that could not be heard from here.
  const faint = entry => { const c = hearing(entry); return !!c && c.gain < AIR.hear }

  async function load(key) {
    if (!buffers.has(key)) buffers.set(key, (async () => {
      const a = audio(); if (!a) return null
      return a.ctx.decodeAudioData(await fetchClip(key))
    })().catch(() => { buffers.delete(key); return null }))
    return buffers.get(key)
  }

  const show = entry => { const f = entry.how.shown; entry.how.shown = null; f?.() }
  const fresh = (q, now) => q.how.keep || now-q.at < VOICE.stale

  function lane(street) {
    // `busy` is held from the moment a line is chosen (its file may still be
    // loading) until it ends and its breath is over, so two never overlap.
    let playing = null, busy = false, queue = []
    const self = {
      get busy() { return busy }, get playing() { return playing }, get queue() { return queue },
      set queue(q) { queue = q },
      add, next, stop() { if (playing) playing.stop() },
    }

    function next() {
      playing = null
      const now = clock()
      // Too late, or walked out of earshot: a passing line is let go, its
      // caption shown if it could still be heard; a story's, only once
      // out of earshot, silently.
      const keep = []
      for (const q of queue) {
        if (street && faint(q)) { q.how.shown = null; continue }
        if (!fresh(q, now)) { show(q); continue }
        keep.push(q)
      }
      queue = keep
      // Paused: the line said is finished, the rest wait for the game. The
      // browser's one voice busy in the other lane: a read line waits for it.
      let q = held ? null : queue[0]
      if (q?.text && reading && reading !== self) { busy = false; later(() => { if (!busy && !playing) next() }, .3); return quiet() }
      if (q) queue.shift()
      busy = !!q
      const g = gen
      if (q) later(() => g === gen ? start(q) : (show(q), next()), VOICE.gap)
      else quiet()
    }
    function quiet() { if (!voices.left.busy && !voices.street.busy) talking(false); duck() }

    async function start(entry) {
      busy = true
      talking(true)
      duck()
      if (entry.text) return read(entry)
      const g0 = gen
      const buffer = await load(entry.key)
      const a = audio()
      if (!buffer || !a || g0 !== gen) { show(entry); return next() }
      const heard = street ? hearing(entry) : null
      if (heard && heard.gain < AIR.hear) { entry.how.shown = null; return next() }
      const { radio = false, gain = 1 } = entry.how
      const src = a.ctx.createBufferSource(), g = a.ctx.createGain()
      src.buffer = buffer
      g.gain.value = gain
      let place = null
      // Over the radio: only a touch of handset, the low end and the very top
      // taken off. The squelch and the hiss around it (walkie.js) say radio;
      // the recorded voice itself stays whole, breath and feeling and all,
      // never narrowed or driven into something that sounds made.
      if (radio) {
        const hp = a.ctx.createBiquadFilter(), lp = a.ctx.createBiquadFilter()
        hp.type = 'highpass'; hp.frequency.value = 160
        lp.type = 'lowpass'; lp.frequency.value = 7000
        src.connect(hp).connect(lp).connect(g)
        walkie?.open()
      } else if (heard) {
        // In the street: the air's filter, the distance and the side.
        const air = a.ctx.createBiquadFilter(), far = a.ctx.createGain()
        const pan = a.ctx.createStereoPanner ? a.ctx.createStereoPanner() : null
        air.type = 'lowpass'; air.frequency.value = heard.cutoff
        far.gain.value = heard.gain
        if (pan) pan.pan.value = heard.pan
        src.connect(air).connect(far)
        ;(pan ? far.connect(pan) : far).connect(g)
        place = { air, far, pan }
      } else src.connect(g)
      g.connect(street ? streetBus(a) : a.out)
      // The squelch first, then the voice, clear of it; a far voice late.
      const lead = (radio ? .22 : .02)+(heard ? Math.min(.35, heard.delay) : 0)
      src.start(a.ctx.currentTime+lead)
      show(entry)
      let over = false
      const finish = () => {
        if (over) return
        over = true
        if (radio) walkie?.close()
        if (playing === line) next()
      }
      const line = { stop: () => { try { src.stop() } catch {} finish() }, entry, place }
      playing = line
      src.onended = finish
      // The audio can stall under a line (a phone call, a headset changed):
      // its end never comes, and every line after it would wait for ever.
      // Watched on the audio's own clock, so a paused game or a hidden tab
      // (the clock held still on purpose) never cuts a line short: a line
      // gives way only once its end has passed unannounced, or when the
      // clock has stood still for a few seconds while said to be running.
      const ends = a.ctx.currentTime+lead+buffer.duration
      const watch = (still, seen) => later(() => {
        if (over) return
        const now = a.ctx.currentTime
        if (now >= ends+.5) return line.stop()
        const stuck = a.ctx.state !== 'suspended' && now <= seen
        if (stuck && still >= VOICE.stall/.5) return line.stop()
        watch(stuck ? still+1 : 0, now)
      }, .5)
      watch(0, a.ctx.currentTime)
    }

    // Words with no recording, read by the browser's own voice: over the
    // walkie-talkie for Relay, squelch first. The browser does not always say
    // when it has finished, so a line has at most its length in time. Read
    // in the street, a line is as loud as the distance lets it begin.
    function read(entry) {
      const { radio = false, speak = null } = entry.how
      if (!speech) { show(entry); return next() }
      const heard = street ? hearing(entry) : null
      if (heard && heard.gain < AIR.hear) { entry.how.shown = null; return next() }
      let done = false
      reading = self
      const line = { entry, stop: () => { speech.cancel(); finish() } }
      function finish() {
        if (done) return
        done = true
        if (reading === self) reading = null
        if (radio) walkie?.close()
        if (playing === line) next()
      }
      playing = line
      if (radio) walkie?.open()
      later(() => {
        if (done || playing !== line) return
        show(entry)
        const level = heard ? Math.min(1, heard.gain*1.5) : 1
        // A line's time runs from when the voice begins (a server's voice
        // can take a second or two), and a voice still talking is not cut.
        const asked = clock()
        let began = null
        speech.say(entry.text, { ...speak, volume: (speak?.volume ?? .9)*level, started: () => { began ??= clock() } }, finish)
        const patience = () => {
          if (done) return
          const now = clock(), n = entry.text.length
          const due = began === null ? now-asked >= VOICE.late : now-began >= 1.5+n*VOICE.speech
          const cap = now-asked >= VOICE.late+2+n*VOICE.most
          if (!due || (speech.speaking && !cap)) return later(patience, .5)
          finish()
        }
        later(patience, .5)
      }, radio ? .25 : heard ? Math.min(.35, heard.delay) : 0)
    }

    function add(entry) {
      if (!busy && !held && !queue.length && !(entry.text && reading && reading !== self)) { start(entry); return true }
      // Nothing is cut to make room, however urgent: a line begun is heard
      // to its end. Urgent goes ahead of the lesser lines waiting; anything
      // else is last in line.
      const at = entry.how.urgent ? queue.findIndex(q => q.rank < entry.rank) : -1
      if (at < 0) queue.push(entry); else queue.splice(at, 0, entry)
      // Too many waiting: the oldest passing line goes, never a story's.
      while (queue.length > VOICE.queue) {
        const i = queue.findIndex(q => !q.how.keep)
        if (i < 0) break
        show(queue[i])
        queue.splice(i, 1)
      }
      if (!busy && !playing) next()
      return true
    }
    return self
  }

  // The street's own bus, under the ear when it talks.
  let bus = null
  function streetBus(a) {
    if (!bus || bus.context !== a.ctx) { bus = a.ctx.createGain(); bus.connect(a.out) }
    return bus
  }
  function duck() {
    if (!bus) return
    const t = bus.context.currentTime
    bus.gain.setTargetAtTime(voices.left.busy ? AIR.duck : 1, t, voices.left.busy ? .06 : .35)
  }

  const voices = { left: lane(false), street: lane(true) }
  const laneOf = (entry) => entry.how.at ? voices.street : voices.left

  // A recorded line, now or as soon as the one speaking in its lane is done.
  function play(key, how = {}) {
    if (!have(key) || !audio()) return false
    const entry = { key, how: { ...how }, at: clock(), rank: rank(key) }
    if (entry.how.at && faint(entry)) return false
    return laneOf(entry).add(entry)
  }
  // Words with no recording, read out in their turn.
  function say(text, how = {}) {
    if (!text || !speech || !audio()) return false
    const entry = { text, how: { ...how }, at: clock(), rank: how.rank ?? 0 }
    if (entry.how.at && faint(entry)) return false
    return laneOf(entry).add(entry)
  }

  return {
    play, say,
    // Where the hero's ears are and which way the view faces: each frame.
    // A street line being said follows them: louder near, softer away,
    // from the side it is on.
    listen(at) {
      listener = at
      const line = voices.street.playing
      if (!line?.place) return
      const c = hearing(line.entry)
      if (!c) return
      const { air, far, pan } = line.place, t = far.context.currentTime
      far.gain.setTargetAtTime(c.gain, t, .08)
      air.frequency.setTargetAtTime(c.cutoff, t, .12)
      pan?.pan.setTargetAtTime(c.pan, t, .08)
    },
    // Fetch the lines that come first, so the first call is not late.
    warm(keys) { for (const k of keys) if (have(k)) load(k) },
    // Everything stops: Sound off. What was waiting still gets its caption.
    hush() {
      gen++
      for (const l of [voices.left, voices.street]) {
        const waiting = l.queue
        l.queue = []
        for (const q of waiting) show(q)
        l.stop()
      }
      if (!voices.left.busy && !voices.street.busy) talking(false)
    },
    // The game paused: finish the lines being said, hold the rest.
    // Time paused does not count against a line kept waiting.
    hold(on) {
      if (!!on === held) return
      held = !!on
      if (held) heldAt = clock()
      else for (const l of [voices.left, voices.street]) {
        for (const q of l.queue) q.at += clock()-heldAt
        if (!l.busy && l.queue.length) l.next()
      }
    },
    get busy() { return voices.left.busy || voices.street.busy },
    // For a look by hand (?debug): what each lane is saying and holding.
    get state() {
      const one = l => ({ busy: l.busy, playing: l.playing?.entry.key ?? l.playing?.entry.text ?? null,
        waiting: l.queue.map(q => q.key ?? q.text) })
      return { ear: one(voices.left), street: one(voices.street), reading: reading === voices.left ? 'ear' : reading === voices.street ? 'street' : null, held }
    },
  }
}
