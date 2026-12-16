// The score as moods (art/music): Roam, the default, dreamy and wide open;
// Chase, once a call is in and the hero is on the way; Fight; and Calm,
// indoors or after a long stand still. Each streams from its file (a decoded
// three-minute song would hold ~70 MB), loops, and crossfades into the next.
// Roam opens up with speed: muffled at a walk, bright and full in a swing.

let files = {}
try {
  files = import.meta.glob('../../art/music/*.mp3', { query: '?url', import: 'default', eager: true })
} catch { /* Not built by Vite: no moods. */ }
export const MOODS = Object.fromEntries(Object.entries(files).map(([k, url]) => [/([^/]+)\.mp3$/.exec(k)[1], url]))

// The score sits well under the game: about 9 dB below full.
export const LEVEL = .36

export const MOOD = {
  near: 320,       // a call within this many metres, and moving, is a chase
  moving: 6,       // metres a second
  quiet: 25,       // seconds standing still before Calm
  settle: 1.6,     // seconds a new mood must be wanted before it plays
  leave: 4,        // seconds after a fight before the fight music goes
  fade: 2.6, fast: .7,
}

// The mood a moment calls for. `quiet` is how long the hero has stood still.
export function moodOf(state, quiet = 0) {
  if (state.fighting) return 'fight'
  if (state.call != null && state.call < MOOD.near && state.speed > MOOD.moving) return 'chase'
  if (quiet > MOOD.quiet) return 'calm'
  return 'roam'
}

// How open Roam sounds at a speed: a low-pass cut-off in hertz.
export const brightness = speed => 1800+16200*Math.min(1, Math.max(0, (speed-2)/26))**1.5

export function createMoods(ctx) {
  const out = ctx.createGain()
  const tone = ctx.createBiquadFilter()
  tone.type = 'lowpass'
  tone.frequency.value = 18000
  tone.connect(out)
  const tracks = new Map()
  let current = null, wanted = 'roam', since = 0, last = null, quiet = 0, fought = -Infinity
  let held = null, on = false, bed = null

  function track(name) {
    if (!MOODS[name]) return null
    if (!tracks.has(name)) {
      const el = new Audio(MOODS[name])
      el.loop = true
      el.preload = 'auto'
      el.crossOrigin = 'anonymous'
      const gain = ctx.createGain()
      gain.gain.value = 0
      ctx.createMediaElementSource(el).connect(gain).connect(name === 'roam' ? tone : out)
      tracks.set(name, { el, gain, off: null })
    }
    return tracks.get(name)
  }
  function play(name, fade) {
    if (name === current) return
    const now = ctx.currentTime
    for (const [n, t] of tracks) {
      if (n === name) continue
      t.gain.gain.setTargetAtTime(0, now, fade/3)
      clearTimeout(t.off)
      t.off = setTimeout(() => t.el.pause(), fade*1000+200)
    }
    const t = track(name)
    current = name
    if (!t) return
    clearTimeout(t.off)
    t.el.play().catch(() => {})
    t.gain.gain.setTargetAtTime(LEVEL, now, fade/3)
  }
  function silence() {
    for (const t of tracks.values()) { t.gain.gain.cancelScheduledValues(0); t.gain.gain.value = 0; t.el.pause() }
    current = null
  }

  return {
    get available() { return !!MOODS.roam },
    get mood() { return current },
    // Feed the score's bed, which is remade whenever sound starts again.
    connect(to) { if (bed !== to) { try { out.disconnect() } catch {} out.connect(to); bed = to } },
    // A mood held from outside (a place's interior); null lets go.
    hold(name) { held = name; if (on && name) play(name, MOOD.fade) },
    update(state, enabled) {
      if (!enabled) { if (on) silence(); on = false; return }
      on = true
      const dt = last == null ? 0 : Math.max(0, Math.min(.5, state.t-last))
      last = state.t
      quiet = state.speed < 1.5 ? quiet+dt : 0
      if (state.fighting) fought = state.t
      let want = held ?? moodOf(state, quiet)
      // The fight music outlasts the last blow a little.
      if (!held && want !== 'fight' && state.t-fought < MOOD.leave) want = 'fight'
      if (want !== wanted) { wanted = want; since = 0 } else since += dt
      if (want !== current && (current == null || want === 'fight' || since >= MOOD.settle))
        play(want, want === 'fight' ? MOOD.fast : MOOD.fade)
      tone.frequency.setTargetAtTime(brightness(state.speed), ctx.currentTime, .6)
    },
    stop() { silence(); on = false; last = null },
  }
}
