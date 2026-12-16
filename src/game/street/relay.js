// Relay: the suit's own dispatcher, an AI voice in the ear that reads out
// new trouble as the police scanner brings it in, with how far it is and
// which way. Spoken by the browser's own speech (no files), shown as a
// caption too, and only while both Sound and the Relay switch are on. The
// switch is remembered in this browser.

const KEY = 'swing-relay'
const compass = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']

// The way from the hero to a spot in words. North is +z, as on the maps,
// and east is -x (the maps put +x on the left, facing north).
export function heading(from, to) {
  const a = Math.atan2(-(to.x-from.x), to.z-from.z)
  return compass[((Math.round(a/(Math.PI/4))%8)+8)%8]
}

export function distance(m) {
  if (m >= 1000) return (Math.round(m/100)/10)+' kilometres'
  return (Math.round(m/50)*50 || 50)+' metres'
}

// What Relay says about a new call, a runner and a call that went cold,
// and its own word on a story (story.js): close to one, a name logged, a
// lead to follow, what became of someone when the hero was too late.
export function line(news, hero) {
  if (news.type === 'scanner') {
    const what = news.text.replace(/[.!?\s]+$/, '')
    return `${what}. ${distance(Math.hypot(news.spot.x-hero.x, news.spot.z-hero.z))}, ${heading(hero, news.spot)}.`
  }
  if (news.type === 'running') return 'Suspect is on the move. Stay on them.'
  if (news.type === 'escaped') return 'We lost that one.'
  if (news.type === 'relay') return /[.!?]$/.test(news.text) ? news.text : news.text+'.'
  return null
}

import { sort, voiceFor } from './voices.js'

// How the people in a story sound when voiced: each their own voice
// (voices.js), never Relay's, and never over Relay.
export const VOICES = {
  crew: { pitch: .7, rate: 1.14, volume: .75, polite: true },
  victim: { pitch: 1.18, rate: 1.02, volume: .8, polite: true },
  other: { pitch: 1.05, rate: 1, volume: .8, polite: true },
}

export function createRelay() {
  let on = true
  try { on = localStorage.getItem(KEY) !== 'off' } catch {}
  let voice = null, pool = { women: [], men: [], any: [] }
  const speech = typeof speechSynthesis !== 'undefined' ? speechSynthesis : null
  function pick() {
    const all = speech?.getVoices?.() ?? []
    // A clear English voice made on the device: one fetched from a server
    // starts late and may never say it has finished. The browser's own
    // default otherwise.
    const local = all.filter(v => v.localService)
    const gb = list => list.find(v => /en-GB/i.test(v.lang) && /female|serena|kate|libby|sonia|hazel|martha|google uk/i.test(v.name))
    voice = gb(local) ?? local.find(v => /^en/i.test(v.lang)) ?? gb(all) ?? all.find(v => /^en/i.test(v.lang)) ?? null
    pool = sort(all)
  }
  pick()
  speech?.addEventListener?.('voiceschanged', pick)

  // `how` voices someone else in a story (VOICES): their own pitch and
  // pace, and polite, so they wait their turn rather than cut Relay off.
  // Relay's own lines come over the radio: `radio` hears when one starts
  // and ends, for the squelch and the roger beep.
  let radio = null
  function say(text, sound = true, how = null) {
    if (!on || !sound || !speech || !text) return
    if (how?.polite && (speech.speaking || speech.pending)) return
    const u = new SpeechSynthesisUtterance(text)
    const own = how?.voice ?? voice
    if (own) u.voice = own
    if (!how && radio) {
      u.onstart = () => radio.open()
      u.onend = u.onerror = () => radio.close()
    }
    u.rate = how?.rate ?? 1.06
    u.pitch = how?.pitch ?? .95
    u.volume = how?.volume ?? .9
    // A newer call cuts in over an older one, a moment after: a cancel()
    // straight before speak() can cut the new line too (Chrome).
    if (!how?.polite && (speech.speaking || speech.pending)) { speech.cancel(); setTimeout(() => speech.speak(u), 150) }
    else speech.speak(u)
  }

  // The voice queue's reader (sound/voice.js): one line in a voice of its
  // own, `done` when it is over. The queue already gives each line its
  // turn, so nothing is cut to make room: Chrome lets a cancel() land on
  // the line spoken straight after it, which then stops a word in. Only a
  // browser still stuck on an old line is told to stop, and given a moment
  // first. The line being said is held on to: Chrome stops telling a line's
  // end once nothing refers to it.
  let current = null
  const reader = speech ? {
    say(text, how, done) {
      const u = new SpeechSynthesisUtterance(text)
      const own = how?.voice ?? voice
      if (own) u.voice = own
      u.rate = how?.rate ?? 1.06
      u.pitch = how?.pitch ?? .95
      u.volume = how?.volume ?? .9
      u.onend = u.onerror = () => { if (current === u) current = null; done() }
      u.onstart = () => how?.started?.()
      const go = () => { current = u; speech.resume?.(); speech.speak(u) }
      if (speech.speaking || speech.pending) { speech.cancel(); setTimeout(go, 150) } else go()
    },
    cancel() { current = null; speech.cancel() },
    get speaking() { return speech.speaking },
  } : null

  return {
    say,
    reader,
    // The browser voice for a person in a story, kept for them all game.
    voiceOf(name, role, femme) { return voiceFor(pool, name, role, femme, voice) },
    // A person in a story, in a voice of their own.
    speak(text, sound, name, role, femme) {
      say(text, sound, voiceFor(pool, name, role, femme, voice))
    },
    set radio(r) { radio = r },
    get on() { return on },
    toggle() {
      on = !on
      try { on ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, 'off') } catch {}
      if (!on) speech?.cancel()
      return on
    },
    hush() { speech?.cancel() },
  }
}
