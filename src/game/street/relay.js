// Relay: the suit's own dispatcher, an AI voice in the ear that reads out
// new trouble as the police scanner brings it in, with how far it is and
// which way. Spoken in its recorded voice, shown as a caption too, and
// only while both Sound and the Relay switch are on. The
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

// Relay is heard only in the recorded voice (art/voice/relay, made with
// ElevenLabs): a line with no recording is shown as a caption, never read
// by the browser's own voice, which sounds like another program and takes
// whatever accent the device has. The switch turns the voice off and on.
export function createRelay() {
  let on = true
  try { on = localStorage.getItem(KEY) !== 'off' } catch {}
  return {
    get on() { return on },
    toggle() {
      on = !on
      try { on ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, 'off') } catch {}
      return on
    },
  }
}
