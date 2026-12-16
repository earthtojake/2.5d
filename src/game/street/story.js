import { cast } from '../../world/sidewalk/wardrobe.js'
import { random } from '../combat/fight.js'
import { RELAY, overheard, storyOf } from './scenes.js'
import { createVictim, stepVictim, thank, depart, VICTIM } from './victim.js'

// Turning an incident into a small story (research/street-stories.md A,
// the beats): the call, the scene from a way off, a few overheard lines
// from a perch, the crew noticing, the fight with its shouting, the person
// saved coming over to say their piece, and now and then a lead to the
// next one. Everything here is seeded by the incident's own number, so a
// replay hears the same words.

export const STORY = {
  gap: 2.5,         // seconds between any two barks...
  urgent: 1.2,      // ...or between an urgent one (notice, losing, down, flee) and the last
  own: 8,           // seconds before the same voice barks again, unless urgent
  every: [4, 7],    // seconds between the crew's idle shouting in a fight
  tire: 1.5,        // once a slot's lines have all been said, this much longer between
                    // its lines for each one said again
  hurt: .35,        // chance a crew member crows when the hero is hit
  down: .55,        // chance one of the crew says something as they go down
  plea: 6,          // seconds between the victim's pleas
  stale: 2,         // an urgent bark not said by now is dropped
  line: 2.8,        // seconds between the lines of an ending
  wait: 1,          // the ending waits as long as the walk over takes, and this more...
  most: 20,         // ...but never longer than this
  shout: 25,        // still waiting, and the hero within this: wait on (up to `most`)
  linger: 3,        // seconds after the last line before they go
  keep: 90,         // seconds a saved person stays in the picture
  far: 140,         // and no further than this from the hero
  follow: 4,        // seconds after a failure before its lead comes in
}

export const WARN = 'Behind you!'

// Scene poses the victim holds on their feet (and so starts the fight
// pleading); the rest are low down (cowering).
const STANDING = new Set(['plead', 'surrender', 'reach', 'defiant', 'wave', 'parcel'])

// An incident's story is its lead's when it came from one (scenes.js).
export { storyOf }

// One of a list, the same each time for the same seed and salt.
export function pick(list, seed, salt = 0) {
  if (!list?.length) return null
  return list[Math.floor(random((seed*7919+salt*104729+17)|0)()*list.length)]
}

// The ending for one incident: seeded by the incident, and never the same
// one twice running for the same kind when there is another.
export function chooseEnding(story, seed, id, last = -1) {
  const list = story?.after
  if (!list?.length) return { index: -1, ending: null }
  let index = Math.floor(random((seed*31337+id*7451+3)|0)()*list.length)
  if (index === last && list.length > 1) index = (index+1) % list.length
  return { index, ending: list[index] }
}

// Who says a line, and in which voice: the crew's lead and members by
// their names, the victim by theirs, anyone else as named.
export function voiceOf(story, line) {
  const [who, text] = typeof line === 'string' ? ['victim', line] : line
  if (who === 'lead') return { name: story.crew?.lead ?? 'Crew', voice: 'crew', femme: femme(story, 'lead'), text }
  if (who === 'crew') return { name: story.crew?.member ?? 'Crew', voice: 'crew', femme: femme(story, 'crew'), text }
  if (who === 'victim') return { name: story.victim?.name ?? 'Victim', voice: 'victim', femme: femme(story, 'victim'), text }
  const other = story.victim?.with?.name === who ? looks(story.victim.with.design) : null
  return { name: who, voice: 'other', femme: other, text }
}

// Whether a speaker's figure is a woman's (the painted lip in the
// sidewalk wardrobe), so a voice can fit who is seen; null when unknown.
const looks = design => cast[design] ? !!cast[design].lip : null
export function femme(story, who) {
  if (who === 'victim') return looks(story?.victim?.design)
  const own = story?.crew?.look
  if (who === 'lead' && own?.lead) return looks(own.lead[0])
  return own?.melee?.length ? looks(own.melee[0][0]) : false
}

// Not every member of a crew talks: a dog does not.
export const speaks = name => name !== 'hound' && name !== 'kite'

// The picture before the fight: where the victim and each of the crew
// stand and which way they face, around the spot, with the side the hero
// came from (`face`, the bearing from the spot to the hero) in front.
// `names` are the crew's fighter types in the order the fight numbers
// them, so the fight can begin with everyone where they were seen. Each
// crew has a picture of its own (research/street-stories.md A1: a crime is
// told by its scene, not by its words), all of it bodies and where they
// stand, with nothing built around them: a robbery is a line of them facing
// a doorway with the owner's hands up, a carjacking a man held by the arm
// at a car that is not drawn, a shakedown a man writing on a clipboard.
// Positions are (u, v) in metres: u to the hero's right, v toward the hero.
export function stage(story, names, spot, face) {
  const c = Math.cos(face), s = Math.sin(face)
  const at = (u, v) => ({ x: spot.x+u*c+v*s, z: spot.z-u*s+v*c })
  const look = (p, q) => Math.atan2(q.x-p.x, q.z-p.z)
  const n = names.length, crew = Array(n).fill(null)
  const put = (u, v, pose, yaw) => { const p = at(u, v); p.pose = pose; p.yaw = yaw ?? face; return p }
  const toward = (p, q) => { p.yaw = look(p, q); return p }
  // Anyone the picture has no place for stands off to the sides, watching.
  const spare = () => {
    let j = 0
    for (let k = 0; k < n; k++) {
      if (crew[k]) continue
      const side = j % 2 ? -1 : 1
      crew[k] = put(side*(3+.9*Math.floor(j/2)), 1.4, 'watch', face+side*.6)
      j++
    }
  }
  const ranged = k => names[k] === 'spotter' || names[k] === 'sniper' || names[k] === 'trapper'
  let victim = null, companion = null
  switch (story?.scene) {
    case 'cornered': {
      victim = put(0, -1.5, story.victim?.pose ?? 'plead', face)
      for (let k = 0; k < Math.min(n, 3); k++) {
        // Not square in front of them: the hero sees the victim through
        // the gap between the first two.
        const a = -.48+k*.95
        crew[k] = toward(put(1.9*Math.sin(a), -1.5+1.9*Math.cos(a), 'loom'), victim)
      }
      break
    }
    case 'shelter': {
      // A bus shelter not drawn, its bench along the line of the street.
      // She sits on it; the lead has sat down right beside her, one leans
      // on the shelter's end with a hand up on it, and the third stands
      // over her, between her and anyone coming.
      victim = put(-.2, -1.9, 'sit', face)
      if (n > 0) crew[0] = toward(put(.65, -1.85, 'sit'), victim)
      if (n > 1) crew[1] = toward(put(-1.7, -1.6, 'roof'), victim)
      if (n > 2) crew[2] = toward(put(.1, -.7, 'loom'), victim)
      break
    }
    case 'cashpoint': {
      // A cash machine in the wall, not drawn. The old man faces it, one
      // hand out to the keys; the lead stands pressed close behind him,
      // one reads the last receipt, and one keeps an eye on the street.
      victim = put(0, -2.6, 'reach', face+Math.PI)
      if (n > 0) crew[0] = toward(put(.25, -1.75, 'loom'), victim)
      if (n > 1) crew[1] = put(-1.3, -1.9, 'clipboard', face-.6)
      if (n > 2) crew[2] = put(2.5, .6, 'watch', face+.5)
      break
    }
    case 'pub': {
      // Two darts teams squared up across the pavement, a line each side
      // of the view, and the landlady in the gap between them, both arms
      // up, calling time.
      victim = put(0, -1.3, 'wave')
      for (let k = 0; k < n; k++) {
        const side = k % 2 ? 1 : -1, j = Math.floor(k/2)
        crew[k] = put(side*(1.7+.25*j), -2.5+1.2*j, j === 1 ? 'loom' : 'brawl', face-side*Math.PI/2)
      }
      victim.yaw = face-Math.PI/2
      break
    }
    case 'horseshoe': {
      // A busker down over his guitar, and a stag do round him in a
      // horseshoe open to the street: the lead stamping at the case, one
      // with a phone up filming it, the rest jostling in.
      victim = put(0, -1.8, 'cower', face)
      if (n > 0) crew[0] = toward(put(.9, -2.5, 'smash'), victim)
      for (let k = 1; k < n; k++) {
        const a = n > 2 ? -1.9+3.8*(k-1)/(n-2) : 0
        const p = put(2.2*Math.sin(a), -1.8-2.2*Math.cos(a), ranged(k) ? 'aim' : k % 2 ? 'brawl' : 'loom')
        crew[k] = toward(p, victim)
      }
      break
    }
    case 'handbag': {
      // An old woman knocked down on the pavement, still reaching; the
      // one with her bag already turning to run with it, the other two
      // standing over her.
      victim = put(-.4, -1.5, 'sit', face)
      if (n > 0) { crew[0] = put(1.9, -.4, 'carry', face+Math.PI*.6) }
      if (n > 1) crew[1] = toward(put(-1.4, -2.3, 'loom'), victim)
      if (n > 2) crew[2] = toward(put(.6, -2.4, 'loom'), victim)
      if (crew[0]) victim.yaw = look(victim, crew[0])
      break
    }
    case 'doorway': {
      // The shop is behind the owner. The crew make a line across its
      // front, guns on him; the lead minds her watch; the last of them is
      // the lookout, turned to the street. His daughter is down behind him.
      victim = put(0, -2.3, 'surrender', face)
      companion = put(.6, -3, 'cower', face)
      const line = Math.max(0, n-1)
      for (let k = 0; k < line; k++) {
        const p = put((k-(line-1)/2)*1.15, -.7+(k % 2)*.2, k === 0 ? 'clock' : ranged(k) ? 'aim' : 'loom')
        crew[k] = k === 0 ? p : toward(p, victim)
        if (k === 0) p.yaw = look(p, victim)+.5
      }
      if (n) crew[n-1] = put(2.9, 1.3, 'watch', face+.5)
      break
    }
    case 'cardoor': {
      // A car along the line of view, not drawn: its driver's side to the
      // hero's left. One brother has the door and a hand on the roof; the
      // other drags the mother back from it by the arm while she reaches
      // for the back door, where her boy is.
      const door = at(-.9, -.6), back = at(-.9, -1.7)
      victim = toward(put(-1.8, -2, 'reach'), back)
      if (n > 0) crew[0] = toward(put(-2.5, -2.6, 'tug'), victim)
      if (n > 1) crew[1] = toward(put(-1.6, -.55, 'roof'), door)
      if (n > 2) crew[2] = put(1.9, .9, 'watch', face-.3)
      break
    }
    case 'held': {
      for (let k = 0; k < n; k++) {
        if (k === 0) { crew[k] = put(0, 0, 'hold', face); continue }
        const j = k-1, side = j % 2 ? -1 : 1, a = side*(1.15+.55*Math.floor(j/2))
        crew[k] = put(2.6*Math.sin(a), 2.6*Math.cos(a)-.6, 'watch', face+a*.4)
      }
      victim = put(0, .45, 'held', face)
      break
    }
    case 'dragged': {
      const van = at(3.6, -1.8)
      const holder = put(1.8, -.9, 'drag')
      victim = put(1.15, -.45, 'dragged')
      holder.yaw = look(holder, victim)
      victim.yaw = look(victim, holder)
      if (n > 0) crew[0] = holder
      if (n > 1) crew[1] = put(3.1, -1.1, 'watch', face)
      for (let k = 2; k < n; k++) {
        const j = k-2, side = j % 2 ? -1 : 1
        crew[k] = put(1+side*(1.4+.8*Math.floor(j/2)), 1.6, 'watch', face)
      }
      victim.van = van
      break
    }
    case 'stall': {
      // The stall is behind the seller. The lead writes her up on his
      // clipboard; two stand either side of him with their arms folded;
      // one leans on the stall's awning; the rest watch the street. She
      // stands her ground, arms crossed.
      victim = put(0, -1.7, 'defiant', face)
      if (n > 0) crew[0] = toward(put(.25, -.35, 'clipboard'), victim)
      if (n > 1) crew[1] = toward(put(-1.3, -.7, 'folded'), victim)
      if (n > 2) crew[2] = toward(put(1.5, -.8, 'folded'), victim)
      if (n > 3) crew[3] = put(-1.2, -2.5, 'roof', face+Math.PI)
      break
    }
    case 'surrounded': {
      victim = put(0, -.3, 'cower', face)
      const ring = story.crew?.stance ?? 'brawl'
      for (let k = 0; k < n; k++) {
        const a = k/n*2*Math.PI+.3
        crew[k] = put(2.5*Math.sin(a), -.3+2.5*Math.cos(a), ring)
      }
      for (let k = 0; k < n; k++) {
        // Pairs squaring up to each other; the odd one out at the victim.
        const other = ring === 'brawl' ? crew[k ^ 1] : null
        crew[k].yaw = look(crew[k], other ?? victim)
      }
      break
    }
    case 'circled': {
      // A courier with his parcel held up out of reach, the dogs in a
      // ring at his feet, and their handlers standing well back enjoying it.
      victim = put(0, -1, 'parcel', face)
      const dogs = names.map((name, k) => name === 'hound' ? k : -1).filter(k => k >= 0)
      dogs.forEach((k, j) => {
        const a = (j+.5)/dogs.length*2*Math.PI+.4
        crew[k] = toward(put(1.3*Math.sin(a), -1+1.3*Math.cos(a), 'snarl'), victim)
      })
      let j = 0
      for (let k = 0; k < n; k++) {
        if (crew[k]) continue
        const a = -1.1+j*.75
        crew[k] = toward(put(3.6*Math.sin(a), -1+3.6*Math.cos(a), 'lounge'), victim)
        j++
      }
      break
    }
    case 'cans': {
      // Two of them crouched at the building's foot pouring from cans; two
      // more keep the watchman off, who is waving his arms at them a few
      // metres along; the rest watch the street.
      const pour = []
      for (let k = 0; k < Math.min(2, n); k++) {
        pour.push(crew[k] = put(-.4+k*1.8, -2.7+k*.15, 'pour', face+Math.PI+(k ? -.5 : .5)))
      }
      victim = put(-3.6, -.9, 'wave')
      victim.yaw = look(victim, pour[0] ?? at(0, -2.7))
      if (n > 2) crew[2] = toward(put(-2.4, -1.3, 'loom'), victim)
      if (n > 3) crew[3] = toward(put(-2.6, .1, 'loom'), victim)
      break
    }
    case 'smash': {
      // The heavy mid-swing at the shopfront, the owner down behind him
      // with her arms over her head, his men in a half ring watching him.
      const heavy = put(0, -1, 'smash', face+Math.PI-.7)
      if (n > 0) crew[0] = heavy
      victim = put(1.9, -2.7, 'cower', face)
      for (let k = 1; k < n; k++) {
        const a = -1.3+(k-1)*(2.6/Math.max(1, n-2))
        crew[k] = toward(put(2.7*Math.sin(a), -1+2.7*Math.cos(a), k % 2 ? 'folded' : 'watch'), heavy)
      }
      break
    }
    case 'corner': {
      for (let k = 0; k < n; k++) {
        if (k === 0) { crew[k] = put(0, -.4, 'lounge', face); continue }
        const side = k % 2 ? 1 : -1
        crew[k] = put(side*1.7*Math.ceil(k/2), -1.3, k % 3 ? 'lounge' : 'watch', face+side*.2)
      }
      break
    }
    case 'guard': {
      // A line across a lock-up door with their arms folded, the biggest
      // in front of it, the shooters out at the ends. Whoever is shut in
      // is only a voice.
      if (n > 0) crew[0] = put(0, -1.5, 'folded', face)
      let j = 0
      for (let k = 1; k < n; k++) {
        if (ranged(k)) { const side = j++ % 2 ? -1 : 1; crew[k] = put(side*3, .3, 'aim', face+side*.25) }
      }
      j = 0
      for (let k = 1; k < n; k++) {
        if (crew[k]) continue
        const side = j % 2 ? -1 : 1
        crew[k] = put(side*(1.2+.9*Math.floor(j/2)), -2+.15*j, 'folded', face)
        j++
      }
      break
    }
    case 'loading': {
      // A chain passing crates from a stack to a van, the lead with her
      // eye on her watch, the shooters on the gate, and the lock-keeper
      // sat tied up against a bollard.
      const van = at(3, -2.5)
      if (n > 0) crew[0] = put(.2, -.9, 'clock', face+Math.PI+.3)
      let j = 0
      for (let k = 1; k < n; k++) {
        if (!ranged(k)) continue
        const side = j++ % 2 ? -1 : 1
        crew[k] = put(side*2.8, .8, 'watch', face+side*.3)
      }
      j = 0
      for (let k = 1; k < n; k++) {
        if (crew[k]) continue
        crew[k] = toward(put(-1.6+j*1.3, -2.3+.1*j, 'carry'), van)
        j++
      }
      victim = put(-2.9, -3.2, 'bound', face)
      break
    }
    case 'workshop': {
      // Two cars being taken apart, not drawn, along the line of view.
      // The mechanic made to work at one with the lead standing over him;
      // two at the other; one carrying a part off; the shooters by the gate.
      const a = at(-1.9, -1.7), b = at(1.9, -1.7)
      victim = toward(put(-1.1, -1.6, 'pry'), a)
      if (n > 0) crew[0] = toward(put(-.3, -.9, 'loom'), victim)
      if (n > 1) crew[1] = toward(put(1.1, -1.3, 'pry'), b)
      if (n > 2) crew[2] = toward(put(2.6, -2.2, 'pry'), b)
      if (n > 3) crew[3] = put(.4, -2.8, 'carry', face)
      let j = 0
      for (let k = 4; k < n; k++) {
        const side = j++ % 2 ? -1 : 1
        crew[k] = put(side*3, 1, 'watch', face+side*.4)
      }
      break
    }
    case 'site': {
      // A scaffold behind them, not drawn. The heavy swings at its legs,
      // two crouch sawing at the bolts, two keep the street; the foreman
      // stands in front of the heavy with his hands up, talking.
      const heavy = put(-1.4, -1.9, 'smash', face+Math.PI)
      if (n > 0) crew[0] = heavy
      if (n > 1) crew[1] = put(.7, -2.3, 'pry', face+Math.PI)
      if (n > 2) crew[2] = put(1.9, -2.4, 'pry', face+Math.PI-.3)
      if (n > 3) crew[3] = put(2, .6, 'folded', face)
      if (n > 4) crew[4] = put(-2.8, .5, 'folded', face)
      victim = toward(put(-1.2, -.4, 'plead'), heavy)
      break
    }
    case 'tug': {
      if (n > 0) crew[0] = put(0, 0, 'tug', face)
      victim = put(0, .85, 'tug', face+Math.PI)
      for (let k = 1; k < n; k++) {
        const side = k % 2 ? 1 : -1
        crew[k] = toward(put(side*1.9, -.8, 'lounge'), victim)
      }
      break
    }
    case 'trapped':
      victim = put(0, 0, 'trapped', face)
      break
  }
  spare()
  if (story?.victim?.unseen) victim = null
  if (!story?.victim?.with) companion = null
  return { victim, crew, companion }
}

// Shouting rationed (research §R3): one bark every couple of seconds at
// most and one voice not twice inside eight, unless it is urgent (the
// crew noticing the hero, losing, one going down, the last one running).
// A slot that has said all its lines goes quieter with each one it says
// again, so a long fight runs out of things to shout rather than looping.
// Each slot works through its lines in turn from a seeded start, so a
// fight does not repeat itself, skipping any not for this speaker: a
// line marked 'lead' is the lead's alone, one marked 'crew' anyone's but
// his. A plea is the victim's and comes back as written, [who, text] and all.
export function fits(item, lead) {
  if (!Array.isArray(item)) return true
  return item[0] === 'lead' ? lead : item[0] === 'crew' ? !lead : true
}
export function createBarks(seed = 1) {
  let last = -Infinity
  const own = new Map(), turn = new Map(), said = new Map(), when = new Map()
  return {
    say(story, slot, who, t, urgent = false, lead = false) {
      const plea = slot === 'plea'
      const list = plea ? story?.pleas : story?.barks?.[slot]
      if (!list?.length) return null
      if (t-last < (urgent ? STORY.urgent : STORY.gap)) return null
      if (!urgent && t-(own.get(who) ?? -Infinity) < STORY.own) return null
      const again = (said.get(slot) ?? 0)-list.length
      if (!urgent && again >= 0 && t-(when.get(slot) ?? -Infinity) < STORY.every[0]+STORY.tire*again) return null
      const k = turn.get(slot) ?? Math.floor(random((seed*977+slot.length*131)|0)()*list.length)
      for (let i = 0; i < list.length; i++) {
        const item = list[(k+i) % list.length]
        if (!plea && !fits(item, lead)) continue
        turn.set(slot, k+i+1)
        said.set(slot, (said.get(slot) ?? 0)+1)
        when.set(slot, t)
        last = t
        own.set(who, t)
        return plea || typeof item === 'string' ? item : item[1]
      }
      return null
    },
    // The victim's one warning goes out over anything but an urgent bark.
    free: t => t-last >= STORY.urgent,
    mark(t, who) { last = t; if (who) own.set(who, t) },
    // How many of a slot's lines have been said this fight.
    said: slot => said.get(slot) ?? 0,
    reset() { last = -Infinity; own.clear(); turn.clear(); said.clear(); when.clear() },
  }
}

// The story of the street over a visit: who is on stage, what has been
// said, the ending under way, and the leads to come.
export function createStory({ seed = 7 } = {}) {
  const rand = random(seed*53+11)
  const barks = createBarks(seed)
  const told = new Map()    // the last ending each story told
  let active = null, victim = null, after = null, ended = -Infinity
  let staged = null         // the incident the victim came from
  let script = [], follows = []
  const relayed = new Set()

  const say = (story, line, at) => ({ type: 'say', ...voiceOf(story, line), ...(at ? { x: at.x, y: at.y, z: at.z } : {}) })
  const relay = text => ({ type: 'relay', text })
  const queue = (at, news) => script.push({ at, news })

  // What Relay calls it: a lead's own words, else one of the kind's.
  function scanner(zone) {
    if (zone.thread?.relay) return zone.thread.relay
    return pick(storyOf(zone)?.relay, seed, zone.id) ?? zone.kind.scanner
  }

  // Before the fight: close enough to see it, and close enough to hear.
  function heard(e) {
    const zone = e.incident, story = storyOf(zone)
    if (!story) return []
    if (e.type === 'close' && !relayed.has(zone)) {
      relayed.add(zone)
      return story.chatter ? [relay(pick(RELAY.close, seed, zone.id))] : []
    }
    if (e.type === 'chatter') {
      const line = overheard(zone)[e.line]
      return line ? [say(story, line, zone.spot)] : []
    }
    return []
  }

  function crewName(story, f) {
    if (!story.crew) return 'Crew'
    if (story.crew.names?.[f.id]) return story.crew.names[f.id]
    return f.id === active?.lead ? story.crew.lead : story.crew.member
  }
  function bark(slot, f, t, urgent) {
    const story = active?.story
    if (!story || !f) return null
    const text = barks.say(story, slot, f.id, t, urgent, f.id === active.lead)
    return text ? { type: 'say', name: crewName(story, f), voice: 'crew', femme: femme(story, f.id === active.lead ? 'lead' : 'crew'), text, slot, lead: f.id === active.lead, x: f.position.x, y: f.position.y, z: f.position.z } : null
  }

  // The hero lands: the crew take their places as they were seen, the
  // victim is where they were, and the lead shouts.
  function arrive(zone, fight, hero, t) {
    const story = storyOf(zone)
    zone.face ??= Math.atan2(hero.x-zone.spot.x, hero.z-zone.spot.z)
    active = null; victim = null; after = null
    script = script.filter(s => s.news.type === 'relay' || s.news.type === 'follow')
    barks.reset()
    if (!story) return []
    const foes = fight?.foes ?? []
    const st = stage(story, foes.map(f => f.name), zone.spot, zone.face)
    for (const f of foes) {
      const p = st.crew[f.id]
      if (p && !f.traits?.flying) { f.position.x = p.x; f.position.z = p.z }
    }
    const talkers = foes.filter(f => speaks(f.name))
    active = { zone, story, n: foes.length, lead: talkers[0]?.id ?? 0, next: t+STORY.every[0], plea: t+2.2, pending: [] }
    staged = zone
    const v = st.victim
    if (v && !zone.kind.flee) {
      const state = zone.kind.rescue ? 'trapped' : v.pose === 'held' ? 'held' : v.pose === 'dragged' ? 'dragged'
        : STANDING.has(v.pose) ? 'plead' : 'cower'
      victim = createVictim(story, { ...v, y: zone.spot.y, id: zone.id }, state, { holder: 0, crew: foes.length })
    }
    const out = []
    if (fight && story.barks) {
      const lead = foes.find(f => f.id === active.lead)
      const b = bark('notice', lead, t, true)
      if (b) out.push(b)
    }
    if (story.pleas && victim && !zone.kind.rescue) queue(t+1.4, say(story, ['victim', pick(story.pleas, seed, zone.id+1)], victim))
    if (zone.kind.rescue && story.pleas) out.push(say(story, ['victim', story.pleas[0]], zone.spot))
    return out
  }

  // A new wave: more of them, the same story.
  function wave(fight) {
    if (!active) return
    active.n = fight.foes.length
    active.losing = active.fled = false
    const talkers = fight.foes.filter(f => speaks(f.name))
    if (talkers.length) active.lead = talkers[0].id
  }

  // In the fight: the crew shout at the hero and at each other.
  function fightHeard(events, fight, t) {
    const out = []
    if (!active?.story.barks || !fight) return out
    const urgent = (slot, f) => active.pending.push({ slot, f, at: t })
    for (const e of events) {
      if (e.type === 'ko') {
        if (speaks(e.foe.name) && (e.foe.id === active.lead || rand() < STORY.down)) urgent('down', e.foe)
        const live = fight.foes.filter(f => f.live && speaks(f.name))
        if (!active.losing && e.left*2 <= active.n && e.left > 1 && live.length) {
          active.losing = true
          const rest = live.filter(f => f.id !== active.lead)
          const pool = rest.length ? rest : live
          urgent('losing', pool[Math.floor(rand()*pool.length)])
        }
        if (e.left === 1 && !active.fled && live.length === 1) {
          active.fled = true
          urgent('flee', live[0])
        }
      } else if (e.type === 'hurt' && e.foe && speaks(e.foe.name) && rand() < STORY.hurt) {
        const b = bark('fight', e.foe, t, false)
        if (b) out.push(b)
      }
    }
    // Urgent ones go first, in order, as the gap allows; stale ones drop.
    active.pending = active.pending.filter(p => t-p.at <= STORY.stale)
    while (active.pending.length) {
      const p = active.pending[0]
      const b = bark(p.slot, p.f, t, true)
      if (!b) break
      out.push(b)
      active.pending.shift()
    }
    // The victim, while still in it, begs.
    const pleading = victim ? ['held', 'dragged', 'plead', 'cower', 'crawl'].includes(victim.state) : active.story.victim?.unseen
    if (pleading && t >= active.plea) {
      active.plea = t+STORY.plea
      const line = barks.say(active.story, 'plea', 'victim', t, false)
      if (line) out.push({ ...say(active.story, typeof line === 'string' ? ['victim', line] : line, victim), slot: 'plea' })
    }
    if (t >= active.next) {
      active.next = t+STORY.every[0]+(STORY.every[1]-STORY.every[0])*rand()
      const standing = fight.foes.filter(f => f.live && speaks(f.name) && (f.state === 'move' || f.state === 'windup'))
      if (standing.length) {
        const b = bark('fight', standing[Math.floor(rand()*standing.length)], t, false)
        if (b) out.push(b)
      }
    }
    return out
  }

  // It is over and won: the person saved comes over, and an ending is
  // chosen for them.
  function cleared(zone, hero, t) {
    const story = storyOf(zone)
    active = null
    if (!story) return []
    const { index, ending } = chooseEnding(story, seed, zone.id, told.get(story) ?? -1)
    told.set(story, index)
    ended = t
    // A runner caught down the street: the one robbed catches up.
    if (!victim && story.victim && !story.victim.unseen) {
      const back = zone.dir ? { x: -zone.dir.x, z: -zone.dir.z } : { x: 0, z: -1 }
      victim = createVictim(story, { x: zone.spot.x+back.x*14, y: zone.spot.y, z: zone.spot.z+back.z*14, id: zone.id }, 'thank')
    }
    if (victim && victim.state !== 'gone') thank(victim, ending)
    after = { zone, story, ending, at: t, started: false, ended: t, wait: walkOver(victim, hero) }
    return []
  }

  // Lost: Relay says what became of them (nobody dies on these streets),
  // and a failure that leaves a trail sends the hero after it.
  function failed(zone, t) {
    const story = storyOf(zone)
    active = null
    after = null
    ended = t
    if (!story) return []
    const out = []
    // Still in their hands: taken, and the trail goes on. Already clear of
    // them: a small mercy, and no trail.
    const held = victim?.state === 'held' || victim?.state === 'dragged'
    const next = story.failed?.follow && (held || !victim) ? story.failed.follow : null
    const free = story.failed?.follow && !next
    const text = free ? RELAY.free.replace('{name}', victim.name) : story.failed?.relay
    if (text) out.push(relay(text))
    if (next) follows.push({ at: t+STORY.follow, ...next, near: zone.spot })
    if (victim) {
      if (held && next) victim.state = 'gone'
      else if (victim.state === 'trapped') victim = null
      else { victim.leave = 'walk'; depart(victim) }
    }
    return out
  }

  // How long the person saved takes to walk up to a hero who stays put
  // (victim.js: a jog from further off, a walk for the last few metres),
  // and a moment over: past that, the hero has gone somewhere.
  function walkOver(v, hero) {
    if (!v || v.state === 'gone' || !hero) return 0
    const d = Math.hypot(v.x-hero.x, v.z-hero.z)
    const jog = Math.max(0, d-VICTIM.far), walk = Math.max(0, Math.min(d, VICTIM.far)-VICTIM.talk)
    return Math.min(STORY.most, jog/VICTIM.hurry+walk/VICTIM.walk+STORY.wait)
  }

  // Every beat: the victim moves, the ending plays out line by line, and
  // the saved person leaves the picture in time.
  function tick(t, dt, hero, fight) {
    const out = []
    if (victim) {
      for (const e of stepVictim(victim, dt, { foes: fight?.foes ?? null, hero })) {
        if (e.type === 'warn' && active?.story && barks.free(t)) {
          barks.mark(t)
          out.push(say(active.story, ['victim', WARN], victim))
        }
      }
    }
    // The ending is said face to face, once they have walked up (research
    // §R5: the thanks is a beat of its own). A hero who has gone off before
    // that hears a line called after them if still in earshot when the
    // wait runs out, and otherwise Relay passing the thanks on.
    if (after && !after.started) {
      const here = !victim || victim.state === 'talk' || victim.state === 'gone'
      const gap = victim ? Math.hypot(victim.x-hero.x, victim.z-hero.z) : 0
      const waited = t-after.at
      const late = waited > after.wait && (gap > STORY.shout || waited > STORY.most)
      if (here || late) {
        after.started = true
        let at = t+.4
        const lines = after.ending?.lines ?? []
        if (here) for (const line of lines) { queue(at, say(after.story, line, victim)); at += STORY.line }
        else if (gap <= STORY.shout && lines.length) { queue(at, say(after.story, lines[0], victim)); at += STORY.line }
        const missed = !here && gap > STORY.shout
        if (missed) {
          const name = after.story.victim?.name ?? 'They'
          queue(at, relay(pick(RELAY.missed, seed, after.zone.id).replace('{name}', name)))
          at += STORY.line
        }
        // The thread that brought the hero here closes first, whatever
        // this one leaves; then any new lead, or Relay signs off.
        const lead = after.ending?.lead, thread = after.zone.thread
        if (thread?.close) { queue(at, relay(thread.close)); at += STORY.line }
        if (lead) queue(at, { type: 'follow', ...lead, near: after.zone.spot })
        else if (!thread?.close && !missed) queue(at, relay(pick(RELAY.safe, seed, after.zone.id)))
        after.ended = at+STORY.linger
      }
    }
    if (after?.started && !after.departed && t >= after.ended) {
      after.departed = true
      if (victim && (victim.state === 'talk' || victim.state === 'thank')) depart(victim)
    }
    // Out of the picture: gone, far behind, or long enough after.
    if (victim && !fight) {
      const far = Math.hypot(victim.x-hero.x, victim.z-hero.z) > STORY.far
      const old = !active && t-ended > STORY.keep
      if (victim.state === 'gone' || far || old) victim = null
    }
    if (after?.departed && !victim) after = null
    for (let i = 0; i < script.length;) {
      if (script[i].at <= t) { out.push(script[i].news); script.splice(i, 1) } else i++
    }
    for (let i = 0; i < follows.length;) {
      if (follows[i].at <= t) { out.push({ type: 'follow', ...follows[i] }); follows.splice(i, 1) } else i++
    }
    return out
  }

  function reset() {
    active = null; victim = null; after = null; staged = null
    script = []; follows = []
    relayed.clear()
    barks.reset()
  }

  return {
    scanner, heard, arrive, wave, fight: fightHeard, cleared, failed, tick, reset,
    // For the figures: the one saved, the incident being fought, and the
    // incident whose picture is still on the street (fought, or just won).
    get victim() { return victim },
    get active() { return active },
    get scene() {
      const zone = active?.zone ?? after?.zone ?? (victim ? staged : null)
      return zone ? { zone, story: storyOf(zone), over: !active } : null
    },
  }
}
