// The person at the heart of an incident, as the simulation sees them
// (research/street-stories.md D, the victim states). Seeded and fixed-step
// like everything else on the street; story.js moves them, tableau.js
// draws them.
//
//   held      kept in front of the man holding them, wherever he goes,
//             until he is hit hard enough to lose his grip
//   dragged   the same, pulled toward the van
//   plead     standing, hands up, begging; free once the crew turn away
//   cower     down low with the arms over the head, free the same way
//   crawl     shuffling back from a crew member who came too close
//   flee      running clear of the fight down the street's own axis
//   watch     safe at the edge, eyes on the fight
//   trapped   pinned in a wreck until the hero pulls them out
//   thank     walking (or running) to the hero once it is over
//   talk      saying their piece, turned to the hero
//   leave     walking off; sit, phone and stay are the other ways out
//   gone      taken, or out of the picture

export const VICTIM = {
  flee: 5,          // m/s, running clear
  crawl: .7,        // m/s, backing off on the ground
  walk: 1.4,        // m/s, the last steps over to say thanks, or walking off
  hurry: 5,         // m/s, running back to the one who saved them, as fast as
                    // they ran off: a hero who waits is not left in dead air...
  far: 3,           // ...from further than this; the last steps are walked
  lag: 2.5,         // talking, and the hero this much further off: they follow
  safe: 14,         // metres they run before they stop to watch
  near: 1.6,        // a crew member this close makes them back off
  clear: 3,         // nobody standing within this...
  alone: 2.5,       // ...for this long and they make a break for it
  talk: 2.4,        // how far from the hero they stop to talk
  hold: .45,        // how far in front of the man holding them
  gone: 16,         // walking off this far and they are out of it
}

// The holder loses his grip when he is struck, knocked about, webbed or
// down. Winding up a blow of his own he keeps hold: the hostage is his
// shield, and getting them out means hitting him first (research §D1).
const LOOSE = new Set(['flinch', 'stagger', 'air', 'webbed', 'down', 'out'])
// Not standing: these do not count as crowding anyone.
const FLOORED = new Set(['down', 'out', 'air', 'webbed'])
const flat = (a, b) => Math.hypot(a.x-b.x, a.z-b.z)
const look = (from, to) => Math.atan2(to.x-from.x, to.z-from.z)

export function createVictim(story, at, state, { holder = null, crew = 0 } = {}) {
  return {
    story, name: story.victim.name, design: story.victim.design, id: at.id ?? 0,
    state, x: at.x, y: at.y ?? 0, z: at.z, yaw: at.yaw ?? 0,
    holder, crew, alone: 0, clock: 0, warned: false, target: null, moving: 0,
    gesture: null, leave: null, left: 0,
    // How the scene showed them (tableau.js), kept until their state
    // first changes: back to cowering after a crawl is cowering, not the
    // hands-up of the scene they have left.
    look: at.pose ?? null, first: state,
  }
}

// Run clear down whichever axis of the street takes them furthest from
// the fight (the city's streets run along x and z).
function runFrom(v, from) {
  const dx = v.x-from.x, dz = v.z-from.z
  const dir = Math.abs(dx) > Math.abs(dz) ? { x: Math.sign(dx) || 1, z: 0 } : { x: 0, z: Math.sign(dz) || 1 }
  v.target = { x: v.x+dir.x*VICTIM.safe, z: v.z+dir.z*VICTIM.safe }
  v.state = 'flee'
}

// Move toward a point at a speed; true once there.
function toward(v, to, speed, dt, stop = 0) {
  const d = flat(v, to)
  v.moving = 0
  if (d <= stop+1e-3) return true
  const s = Math.min(speed*dt, d-stop)
  v.x += (to.x-v.x)/d*s
  v.z += (to.z-v.z)/d*s
  v.yaw = look(v, to)
  v.moving = s/Math.max(dt, 1e-6)
  return d-s <= stop+1e-3
}

// One step. `foes` is the fight's list (or none), `hero` where the hero
// stands. Returns what happened that the story should hear about.
export function stepVictim(v, dt, { foes = null, hero }) {
  const out = []
  v.clock += dt
  if (v.look && v.state !== v.first) v.look = null
  const live = foes ? foes.filter(f => f.live) : []
  const centre = live.length ? {
    x: live.reduce((s, f) => s+f.position.x, 0)/live.length,
    z: live.reduce((s, f) => s+f.position.z, 0)/live.length,
  } : hero
  switch (v.state) {
    case 'held': case 'dragged': {
      const h = foes?.find(f => f.id === v.holder)
      if (!h || !h.live || LOOSE.has(h.state)) {
        runFrom(v, h ? h.position : centre)
        out.push({ type: 'free' })
        break
      }
      const yaw = h.facing ?? look(h.position, hero)
      v.x = h.position.x+Math.sin(yaw)*VICTIM.hold
      v.z = h.position.z+Math.cos(yaw)*VICTIM.hold
      v.yaw = yaw
      break
    }
    case 'plead': case 'cower': case 'crawl': {
      if (!foes) { runFrom(v, hero); out.push({ type: 'free' }); break }
      let close = null, nearest = Infinity
      for (const f of live) {
        if (FLOORED.has(f.state)) continue
        const d = flat(v, f.position)
        if (d < nearest) { nearest = d; close = f }
      }
      v.alone = nearest > VICTIM.clear ? v.alone+dt : 0
      // Half the crew down, or the rest all busy with the hero: a break for it.
      if (live.length*2 <= (v.crew || 1) || v.alone >= VICTIM.alone) {
        runFrom(v, centre)
        out.push({ type: 'free' })
        break
      }
      if (close && nearest < VICTIM.near) {
        if (v.state !== 'crawl') v.rest = v.state
        v.state = 'crawl'
        const away = { x: v.x+(v.x-close.position.x), z: v.z+(v.z-close.position.z) }
        toward(v, away, VICTIM.crawl, dt)
        v.yaw = look(v, close.position)
      } else if (v.state === 'crawl') v.state = v.rest ?? 'cower'
      break
    }
    case 'flee':
      if (toward(v, v.target, VICTIM.flee, dt)) { v.state = 'watch'; out.push({ type: 'safe' }) }
      break
    case 'watch':
      v.moving = 0
      v.yaw = look(v, live.length ? centre : hero)
      break
    case 'thank': {
      const far = flat(v, hero) > VICTIM.far
      if (toward(v, hero, far ? VICTIM.hurry : VICTIM.walk, dt, VICTIM.talk)) {
        v.state = 'talk'
        v.moving = 0
        out.push({ type: 'arrived' })
      }
      v.running = far
      break
    }
    case 'talk':
      // Still saying their piece: a hero who steps off is followed.
      if (flat(v, hero) > VICTIM.talk+VICTIM.lag) { v.state = 'thank'; break }
      v.moving = 0
      v.yaw = look(v, hero)
      break
    case 'stay': case 'phone': case 'sit':
      v.moving = 0
      if (v.state !== 'sit') v.yaw = look(v, hero)
      break
    case 'leave': {
      // Straight away from the hero, far enough to be out of it: a target
      // short of that and they would stop in the road, walking on the spot.
      if (!v.target) {
        const d = flat(v, hero) || 1, go = VICTIM.gone+2
        v.target = { x: v.x+(v.x-hero.x)/d*go, z: v.z+(v.z-hero.z)/d*go }
      }
      toward(v, v.target, VICTIM.walk, dt)
      v.left += v.moving*dt
      if (v.left > VICTIM.gone) { v.state = 'gone'; out.push({ type: 'gone' }) }
      break
    }
  }
  // Whoever is about to be hit from out of sight, the victim sees it
  // coming: once a fight, at most (research §D1).
  if (!v.warned && foes && v.state !== 'held' && v.state !== 'dragged' && v.state !== 'gone') {
    if (live.some(f => f.state === 'windup' && f.seen === 0)) {
      v.warned = true
      out.push({ type: 'warn' })
    }
  }
  return out
}

// Over: come to the hero and say thanks, then go the way the ending says.
export function thank(v, ending) {
  v.state = 'thank'
  v.gesture = ending?.gesture ?? null
  v.leave = ending?.leave ?? 'walk'
  v.target = null
  v.left = 0
}

// The lines are said: off they go.
export function depart(v) {
  if (v.state === 'gone') return
  const how = v.leave ?? 'walk'
  v.target = null
  v.state = how === 'walk' ? 'leave' : how
}
