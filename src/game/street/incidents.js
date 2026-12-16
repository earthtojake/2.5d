import { random } from '../combat/fight.js'
import { overheard, takes } from './scenes.js'

// Trouble on the street. Like the 2018 game, something happens every few
// hundred metres of travel: a scanner call first, then a marker. Ignored,
// it ends on its own; reached, it becomes a fight. The mix of fighters
// grows with how many the player has already dealt with. Each kind has a
// small story of its own (scenes.js): seen from a way off, the crew can be
// overheard before they notice anyone, and a lead from one can send the
// hero on to the next (`follow`). The street does not repeat itself: a
// kind just seen is held back for a while, and a kind with more than one
// story tells the one told longest ago.
// Sources: research/missions.md (T3, crimes), research/street-stories.md.

export const STREET = {
  every: [300, 1000],   // metres travelled between incidents
  first: 150,           // the first comes sooner
  near: [70, 160],      // how far ahead of the hero it happens
  reach: 25,            // within this of the spot the fight starts
  above: 4,             // ...and no higher than this over the street
  expires: 420,         // ignored this long, it is over
  calm: 20,             // seconds of quiet after one ends
  zones: 3,             // conflict zones waiting around the city at once
  apart: 120,           // no closer than this to another
  menaceEvery: 6,       // every sixth incident brings a menace
  scene: 120,           // within this the scene is set, facing the way the hero comes
  listen: 60,           // within this, or perched above, the crew can be overheard
  chatter: 3.5,         // seconds between the lines overheard
  lead: [140, 220],     // how far ahead a lead's follow-up turns up
  recent: 3,            // a kind in the last this many incidents...
  again: .15,           // ...is this much less likely to come up again (never twice running)
}

// What can happen. `level` is the earliest point at which it turns up
// (incidents already cleared), and `recipe` is the fight.
export const KINDS = [
  // Groups of 5 to 8, as the games run them (combat-freeflow.md), with
  // reinforcements arriving on the bigger jobs.
  { id: 'mugging', level: 0, recipe: [['scrapper', 3]], scanner: 'Mugging in progress' },
  { id: 'brawl', level: 0, recipe: [['scrapper', 5], ['spotter', 1]], scanner: 'Large fight reported' },
  { id: 'robbery', level: 2, recipe: [['scrapper', 4], ['spotter', 2]], wave: [['scrapper', 3], ['darter', 1]], scanner: 'Store robbery, suspects armed' },
  { id: 'standoff', level: 4, recipe: [['bulwark', 1], ['spotter', 2], ['scrapper', 3]], wave: [['scrapper', 3], ['bulwark', 1]], scanner: 'Armed group holding a corner' },
  { id: 'pack', level: 6, recipe: [['hound', 2], ['trapper', 1], ['scrapper', 3]], wave: [['darter', 2], ['scrapper', 2]], scanner: 'Dogs and a crew, units hanging back' },
  { id: 'cinders', level: 8, recipe: [['cinder', 2], ['scrapper', 4]], wave: [['cinder', 1], ['scrapper', 3]], scanner: 'Arson, several suspects' },
  { id: 'menace', level: 5, recipe: [['breaker', 1], ['scrapper', 4]], menace: true, scanner: 'Heavy suspect, do not engage' },
  // Not every call is a fight. A rescue: get there in time and hold Web
  // by the person to pull them free. `hold` seconds of it, `limit` seconds
  // from arriving before it is too late.
  { id: 'crash', level: 0, rescue: { hold: 1.6, limit: 40, help: 'Get me out of here!' }, scanner: 'Car crash, driver trapped' },
  { id: 'collapse', level: 2, rescue: { hold: 2.2, limit: 35, help: 'My leg, I can\'t move it!' }, scanner: 'Scaffold collapse, worker pinned' },
  { id: 'stuck', level: 4, rescue: { hold: 1.4, limit: 30, help: 'Please, it\'s jammed!' }, scanner: 'Delivery van fire, driver stuck inside' },
  // A fight with someone to protect: the hostage is safe when it is won.
  { id: 'hostage', level: 3, recipe: [['scrapper', 4], ['spotter', 1]], civilian: true, freed: 'Hostage safe', scanner: 'Hostage taken outside a corner store' },
  // A runner: the trouble moves off down the street once you are close,
  // and gets away if you do not catch up.
  { id: 'snatch', level: 1, recipe: [['darter', 1], ['scrapper', 2]], flee: { speed: 7, from: 90, most: 50 }, scanner: 'Bag snatcher on foot, heading downtown' },
  // Someone being taken, a car with a child in it, a stall shaken down.
  { id: 'carjack', level: 2, recipe: [['scrapper', 2], ['darter', 1]], scanner: 'Carjacking, child in the back' },
  { id: 'grab', level: 3, recipe: [['scrapper', 3], ['bulwark', 1], ['spotter', 1]], scanner: 'Woman forced toward a van' },
  { id: 'racket', level: 4, recipe: [['bulwark', 1], ['scrapper', 3], ['spotter', 1]], scanner: 'Food stall being shaken down' },
]

// A rescue's own bonus: be quick about it.
const QUICK = { id: 'swift', text: 'Free them within 12 seconds', test: s => s.time <= 12 }

// Optional goals that make a fight a little game of its own.
export const BONUSES = [
  { id: 'combo', text: 'Reach a 15-hit combo', test: s => s.bestCombo >= 15 },
  { id: 'clean', text: 'Take no damage', test: s => s.damage === 0 },
  { id: 'quick', text: 'Finish within 90 seconds', test: s => s.time <= 90 },
  { id: 'webs', text: 'Wrap up 3 enemies', test: s => s.wrapped >= 3 },
  { id: 'air', text: 'Launch 3 enemies', test: s => s.launched >= 3 },
  { id: 'parry', text: 'Parry 3 attacks', test: s => s.parried >= 3 },
]

export function createStreet({ seed = 1 } = {}) {
  const rand = random(seed)
  const between = ([low, high]) => low+(high-low)*rand()
  let travelled = 0, next = STREET.first, quiet = 0, cleared = 0, count = 0
  // Conflict zones: up to STREET.zones waiting around the city at once,
  // each until reached or ignored too long. The one being fought is apart.
  const zones = []
  let engaged = null, near = { x: 0, z: 0 }
  const events = []
  // What the street has told lately: the kinds of the last few incidents,
  // when each story last turned up, and which of its conversations it had.
  const recent = [], told = new Map(), talked = new Map()

  function choose() {
    count++
    if (count % STREET.menaceEvery === 0 && cleared >= KINDS.find(k => k.menace).level) return KINDS.find(k => k.menace)
    const open = KINDS.filter(k => !k.menace && k.level <= cleared)
    // Not the kind just seen while there is another; less of any seen
    // lately; and newer kinds more often once they unlock.
    const fresh = open.length > 1 ? open.filter(k => k.id !== recent.at(-1)) : open
    const weights = fresh.map(k => (1+k.level/2)*(recent.includes(k.id) ? STREET.again : 1))
    let pick = rand()*weights.reduce((a, b) => a+b, 0)
    for (let i = 0; i < fresh.length; i++) if ((pick -= weights[i]) <= 0) return fresh[i]
    return fresh.at(-1)
  }

  // Which of a kind's stories this one is: the one told longest ago (or
  // never), ties broken by the draw. A follow-up is the story its lead
  // named. Either way it is noted as told, with the conversation the crew
  // have this time: the other one from last time.
  function tell(zone, story) {
    if (!story) {
      const list = takes(zone.kind.id), from = Math.floor(rand()*list.length)
      let when = Infinity
      for (let i = 0; i < list.length; i++) {
        const id = list[(from+i) % list.length], at = told.get(id) ?? -1
        if (at < when) { when = at; story = id }
      }
      if (story !== zone.kind.id) zone.thread = { story }
    }
    told.set(story, zone.id)
    zone.talk = talked.has(story) ? talked.get(story)+1 : zone.id
    talked.set(story, zone.talk)
    recent.push(zone.kind.id)
    if (recent.length > STREET.recent) recent.shift()
  }

  const away = (hero, z) => Math.hypot(hero.x-z.spot.x, hero.z-z.spot.z)
  function nearest() {
    let best = null, far = Infinity
    for (const z of zones) { const d = away(near, z); if (d < far) { far = d; best = z } }
    return best
  }

  // `hero` is where the hero is and which way they are heading; `place`
  // turns a wish for a point ahead into a real spot on the street, or null
  // when there is none.
  function step(dt, hero, { busy = false, place } = {}) {
    events.length = 0
    near = hero
    quiet = Math.max(0, quiet-dt)
    if (engaged) {
      engaged.stats.time += dt
      return events
    }
    for (let i = zones.length-1; i >= 0; i--) {
      const zone = zones[i]
      zone.age += dt
      let d = away(hero, zone)
      // The scene is set the first time the hero is near enough to see it,
      // with its front to the way they came.
      if (d < STREET.scene && zone.face === undefined) zone.face = Math.atan2(hero.x-zone.spot.x, hero.z-zone.spot.z)
      // A runner sets off once the hero closes in, straight away from them
      // along the street's own axis, and is gone after a while.
      const flee = zone.kind.flee
      if (flee && (zone.running || d < flee.from)) {
        if (!zone.running) {
          zone.running = 0
          zone.origin = zone.spot
          const dx = zone.spot.x-hero.x, dz = zone.spot.z-hero.z
          zone.dir = Math.abs(dx) > Math.abs(dz) ? { x: Math.sign(dx), z: 0 } : { x: 0, z: Math.sign(dz) || 1 }
          zone.spot = { ...zone.spot }
          events.push({ type: 'running', incident: zone })
        }
        zone.running += dt
        zone.spot.x += zone.dir.x*flee.speed*dt
        zone.spot.z += zone.dir.z*flee.speed*dt
        d = away(hero, zone)
        if (zone.running > flee.most && d > STREET.reach) {
          zones.splice(i, 1)
          events.push({ type: 'escaped', incident: zone })
          continue
        }
      }
      // Only on the street itself: swinging overhead, or on a roof above,
      // is not arriving. The HUD asks you to drop down.
      const low = hero.y === undefined || hero.y-zone.spot.y < STREET.above
      zone.overhead = d <= STREET.reach && !low
      if (d <= STREET.reach && low && !engaged) {
        zones.splice(i, 1)
        engaged = zone
        zone.face ??= Math.atan2(hero.x-zone.spot.x, hero.z-zone.spot.z)
        zone.state = 'fighting'
        zone.stats = { time: 0, bestCombo: 0, damage: 0, wrapped: 0, launched: 0, parried: 0 }
        if (zone.kind.rescue) zone.bonus = QUICK
        events.push({ type: 'arrive', incident: zone })
      } else if (zone.age > STREET.expires) {
        zones.splice(i, 1)
        events.push({ type: 'escaped', incident: zone })
      } else {
        // Near enough to hear, and nobody has noticed yet: the crew talk.
        // A runner is off once the hero is close, so it is heard from further.
        if (d < (zone.kind.flee ? STREET.scene : STREET.listen) && zone.running === undefined) {
          if (!zone.close) { zone.close = true; events.push({ type: 'close', incident: zone }) }
          const lines = overheard(zone).length
          zone.ear = (zone.ear ?? .8)-dt
          zone.heard ??= 0
          if (zone.ear <= 0 && zone.heard < lines) {
            events.push({ type: 'chatter', incident: zone, line: zone.heard++ })
            zone.ear = STREET.chatter
          }
        }
      }
    }
    if (engaged || busy || quiet > 0 || zones.length >= STREET.zones) return events
    travelled += hero.moved ?? 0
    if (travelled < next) return events
    const ahead = between(STREET.near)
    const wish = { x: hero.x+(hero.heading?.x ?? 0)*ahead, y: hero.y ?? 0, z: hero.z+(hero.heading?.z ?? 1)*ahead }
    const spot = place ? place(wish) : wish
    // Not on top of trouble already waiting.
    if (!spot || zones.some(z => Math.hypot(z.spot.x-spot.x, z.spot.z-spot.z) < STREET.apart)) return events
    const kind = choose()
    const zone = {
      id: count, kind, spot, age: 0, state: 'waiting',
      bonus: BONUSES[Math.floor(rand()*BONUSES.length)],
    }
    tell(zone)
    zones.push(zone)
    travelled = 0
    next = between(STREET.every)
    events.push({ type: 'scanner', incident: zone, text: kind.scanner })
    return events
  }

  // A lead from someone saved: a kind of trouble a little way ahead of
  // the hero, whatever is already waiting. `thread` carries what Relay
  // says of it, how it closes, and the story it is when that is not the
  // kind's own (scenes.js), so the chatter, the scene and the person saved
  // are the ones the lead promised.
  function follow(id, hero, { place, thread } = {}) {
    const kind = KINDS.find(k => k.id === id)
    if (!kind) return null
    const ahead = between(STREET.lead)
    const wish = { x: hero.x+(hero.heading?.x ?? 0)*ahead, y: hero.y ?? 0, z: hero.z+(hero.heading?.z ?? 1)*ahead }
    const spot = place ? place(wish) : wish
    if (!spot) return null
    count++
    const zone = { id: count, kind, spot, age: 0, state: 'waiting', bonus: BONUSES[Math.floor(rand()*BONUSES.length)], thread }
    tell(zone, thread?.story ?? kind.id)
    zones.push(zone)
    return { type: 'scanner', incident: zone, text: kind.scanner }
  }

  // The fight reports back as it goes.
  function heard(event) {
    const s = engaged?.stats
    if (!s) return
    if (event.type === 'hit') s.bestCombo = Math.max(s.bestCombo, event.combo)
    if (event.type === 'hurt') s.damage += event.damage
    if (event.type === 'wrapped') s.wrapped++
    if (event.type === 'launch') s.launched++
    if (event.type === 'parry') s.parried++
  }

  // A wave cleared: bring the next one if the kind has one, else done.
  function settle(outcome) {
    const incident = engaged
    if (!incident) return []
    if (outcome === 'won' && incident.kind.wave && !incident.waved) {
      incident.waved = true
      return [{ type: 'wave', incident, recipe: incident.kind.wave }]
    }
    const bonus = outcome === 'won' && incident.bonus.test(incident.stats)
    if (outcome === 'won') cleared++
    const done = { type: outcome === 'won' ? 'cleared' : 'failed', incident, bonus, cleared }
    engaged = null
    quiet = STREET.calm
    return [done]
  }

  function reset() {
    travelled = 0
    next = STREET.first
    quiet = 0
    engaged = null
    zones.length = 0
  }

  return {
    step, heard, settle, reset, follow,
    // The one being fought, else the nearest one waiting.
    get incident() { return engaged ?? nearest() },
    get engaged() { return engaged },
    // Every zone waiting, for the maps.
    get zones() { return zones },
    get cleared() { return cleared },
    set cleared(n) { cleared = n },
  }
}
