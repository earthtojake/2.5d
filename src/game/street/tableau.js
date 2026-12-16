import { cast, palette } from '../../world/sidewalk/wardrobe.js'
import { ROSTER } from '../combat/roster.js'
import * as R from './react.js'
import { storyOf, stage, speaks } from './story.js'

// The picture an incident makes before the hero lands in it, and the
// person at its heart all the way through (research/street-stories.md,
// the Scene and After beats). Seen from up to a block away: a man backed
// against a wall with his hands up, three of them leaning in; a woman
// pulled toward a van; a deli owner with an arm round his neck; a bride
// crouched in the middle of a brawl in her dress. The crew are drawn as
// the fight will draw them (the same builds and colours, standing where
// the fight will start them), so landing among them changes nothing but
// who is looking at whom.
//
// Drawn by the city's own pedestrian renderer: each body is a still pose
// set through the same channels a fighter's blows use (react.js), or a
// walk or a run when they are going somewhere.

export const TABLEAU = { seen: 130, scenes: 2 }

const D = Math.PI/180
const heavies = new Set(['bulwark', 'breaker', 'colossus'])
const bump = k => Math.sin(Math.PI*Math.min(1, Math.max(0, k)))

// A recipe as the fight numbers its fighters: in order, one per head.
export const crewOf = recipe => (recipe ?? []).flatMap(([name, n]) => Array(n).fill(name))

// How fighter `k` of a story's crew is dressed: the crew's own look
// (scenes.js) for its kind of fighter, round in turn, with the lead in his
// own if he has one; without a look, the fight's plain pools (`looks`,
// figures.js LOOKS) and a colour by number. The fight's figures use the
// same call with the foe's id, so the crew seen from a perch are the crew
// fought, coat for coat.
export function crewLook(story, name, k, looks) {
  const type = ROSTER[name]
  const kind = heavies.has(name) ? 'heavy' : type?.kind === 'ranged' ? 'ranged' : 'melee'
  const own = story?.crew?.look
  const list = own?.[kind] ?? own?.melee
  let design, colour
  if (k === 0 && own?.lead && speaks(name)) [design, colour] = own.lead
  else if (list?.length) [design, colour] = list[k % list.length]
  else { const pool = looks[kind]; design = pool[k % pool.length]; colour = k % 4 }
  const size = name === 'colossus' ? 1.3 : heavies.has(name) ? 1.1 : 1
  return { design, dyes: palette(design, colour), scale: cast[design].height*size }
}

function arms(c, a, b, w = 1) {
  c.arms.w = w
  c.arms.at[0] = a
  c.arms.at[1] = b
}

// One body, posed. `s` is the figure's own seed, so a crew does not move
// in step; `gesture` colours how the saved talk.
export function posed(pose, t, s = 0, gesture = null) {
  const c = R.still(), w = Math.sin
  c.lead = 1
  switch (pose) {
    // The crew, before they notice anyone.
    case 'loom':
      R.stance(c, 1, .5)
      c.chest[0] += 8*D; c.chest[1] += 6*D*w(t*1.3+s); c.head[0] -= 4*D
      arms(c, [.14, 1.3+.05*w(t*2.3+s), .5], [-.18, 1.05, .22])
      break
    case 'watch':
      c.knee = .05; c.head[1] += .5*w(t*.5+s)
      arms(c, [-.04, 1.2, .26], [.04, 1.16, .24])
      break
    case 'hold':
      R.stance(c, 1, .4)
      c.chest[0] += 6*D; c.chest[1] += .1*w(t*3+s)
      arms(c, [.06, 1.28, .42], [-.12, 1.3, .38])
      break
    case 'drag':
      c.chest[0] -= 12*D; c.knee = .25
      R.stepping(c, t*.6+s, 0, -1, .8, .6)
      arms(c, [.1, 1.15, .5], [-.1, 1.15, .5])
      break
    case 'brawl': {
      const k = .5+.5*w(t*2.6+s*1.7)
      R.stance(c, 1, .8)
      c.chest[0] += (4+10*k)*D; c.body.roll += .03*w(t*1.9+s)
      arms(c, [.15, 1.32, .3+.3*k], [-.15, 1.32, .3+.3*k])
      break
    }
    case 'lounge':
      c.hips[2] += 4*D*w(t*.4+s); c.head[1] += .3*w(t*.35+s)
      arms(c, [.2, .92, .05], [-.2, .92, .05])
      break
    case 'tug':
      c.chest[0] -= 14*D; c.knee = .3
      c.off[0] += .08*Math.max(0, w(t*4+s))
      arms(c, [.06, 1.05, .48], [-.06, 1.05, .48])
      break
    case 'aim':
      R.stance(c, 1, .4)
      c.head[0] += 4*D; c.chest[1] += .03*w(t*1.1+s)
      arms(c, [.04, 1.42, .58], [-.06, 1.4, .5])
      break
    case 'clock':
      // An eye on the watch: the wrist up across the chest, head down.
      c.head[0] += 18*D; c.chest[0] += 4*D; c.hips[2] += 3*D
      arms(c, [.02, 1.24, .3], [-.08, 1.2, .26+.02*w(t*3+s)])
      break
    case 'roof':
      // A hand flat on the roof of a car (or an awning) not drawn, the
      // other on the hip.
      c.chest[0] += 6*D; c.hips[2] += 4*D; c.head[1] += .2*w(t*.6+s)
      arms(c, [.16, 1.58, .46], [-.24, .98, -.02])
      break
    case 'clipboard':
      // The board held up in one hand, the other writing on it.
      c.head[0] += 16*D; c.chest[0] += 3*D
      arms(c, [.02+.04*w(t*6+s), 1.42+.02*w(t*9+s), .34], [-.1, 1.36, .3])
      break
    case 'folded':
      c.chest[0] -= 3*D; c.knee = .04; c.head[1] += .25*w(t*.4+s)
      arms(c, [-.07, 1.2, .19], [.08, 1.22, .18])
      break
    case 'pour':
      // Crouched at the foot of the wall, tipping a can that is not drawn.
      c.knee = .85; c.off[2] -= .3; c.chest[0] += 32*D; c.head[0] -= 6*D
      arms(c, [.08, .74+.04*w(t*3+s), .46], [-.06, .82, .52])
      break
    case 'smash': {
      // Mid-swing over the head at something not there, again and again.
      const k = .5+.5*w(t*1.7+s)
      R.stance(c, 1, .9)
      c.chest[0] += (24*(1-k)-14*k)*D; c.head[0] += 8*(1-k)*D
      arms(c, [.06, 1+.95*k, .2+.4*(1-k)], [-.06, 1+.95*k, .2+.4*(1-k)])
      break
    }
    case 'pry':
      // Down at a car or a scaffold leg, working at something low.
      c.knee = .7; c.off[2] -= .24; c.chest[0] += 34*D
      arms(c, [.08, .86+.06*w(t*7+s), .48], [-.1, .88, .42])
      break
    case 'carry':
      c.chest[0] -= 6*D; c.knee = .18
      R.stepping(c, t*.6+s, 0, 1, .6, .5)
      arms(c, [.2, 1.02, .36], [-.2, 1.02, .36])
      break
    case 'snarl':
      c.knee = .65; c.off[2] -= .22; c.chest[0] += 32*D; c.head[0] -= 22*D
      c.off[0] += .03*w(t*5+s)
      arms(c, [.18, .74+.04*w(t*9+s), .46], [-.18, .74, .46])
      break
    // The person in the middle of it.
    case 'surrender':
      c.chest[0] -= 4*D; c.head[0] -= 4*D; c.chest[1] += .05*w(t*1.3+s)
      arms(c, [.28, 1.72, .06], [-.28, 1.72, .06])
      break
    case 'reach':
      // Pulled back by one arm, the other stretched for the car door.
      c.chest[0] += 16*D; c.knee = .22; c.off[2] -= .05*bump((t*.8+s) % 1)
      arms(c, [.12, 1.25, .64], [-.26, 1.02, -.36])
      break
    case 'defiant':
      c.chest[0] -= 5*D; c.head[0] -= 8*D; c.hips[2] += 6*D
      arms(c, [-.07, 1.25, .18], [.07, 1.27, .17])
      break
    case 'wave':
      c.off[2] += .03*bump((t*1.6+s) % 1)
      arms(c, [.3+.12*w(t*6+s), 1.86, .06], [-.3+.12*w(t*6+s+1), 1.86, .06])
      break
    case 'parcel':
      c.chest[0] -= 6*D; c.knee = .1; c.off[2] += .02*w(t*2+s)
      arms(c, [.13, 1.95, .06], [-.13, 1.95, .06])
      break
    case 'bound':
      // Sat on the ground, hands tied behind.
      c.knee = 1; c.off[2] -= .45; c.chest[0] += 6*D; c.chest[1] += .12*w(t*1.9+s)
      arms(c, [.14, .95, -.22], [-.14, .95, -.22])
      break
    case 'plead':
      c.chest[0] -= (8+3*w(t*1.7+s))*D; c.head[0] += 6*D; c.knee = .2
      c.off[0] += .05*w(t*1.1+s)
      arms(c, [.2, 1.45, .32], [-.2, 1.45, .32])
      break
    case 'cower':
      c.knee = 1; c.off[2] -= .32
      c.chest[0] += 38*D; c.chest[2] += 2*D*w(t*17+s); c.head[0] += 22*D
      arms(c, [.12, 1.62, -.02], [-.12, 1.64, -.04])
      break
    case 'crawl':
      c.knee = 1; c.off[2] -= .38
      c.chest[0] += 48*D; c.head[0] -= 10*D
      R.stepping(c, t*1.4+s, 0, -1, .5, .5)
      arms(c, [.2, .75+.05*w(t*5), .5], [-.2, .75-.05*w(t*5), .5])
      break
    case 'held':
      c.chest[1] += .25*w(t*4.5+s); c.chest[2] += .05*w(t*3.1+s); c.head[1] += .3*w(t*2.7+s)
      arms(c, [.06, 1.3, .3], [-.06, 1.32, .28])
      break
    case 'dragged':
      c.chest[0] -= 18*D; c.hips[0] -= 6*D; c.knee = .3
      c.feet[0][2] += .15; c.feet[1][2] -= .05
      c.chest[1] += .15*w(t*3.3+s)
      arms(c, [.08, 1.25, .5], [-.1, 1.2, .45])
      break
    case 'trapped':
      c.knee = .5; c.off[2] -= .2; c.chest[0] += 12*D; c.chest[2] += 4*D*w(t*2+s)
      arms(c, [.24, 1.78+.08*w(t*7+s), .02], [-.14, 1.15, .3])
      break
    case 'watching':
      c.knee = .25; c.chest[0] += 6*D
      c.off[2] += .03*bump((t*.7+s) % 3)
      arms(c, [.05, 1.62, .16], [-.05, 1.62, .16])
      break
    case 'sit':
      c.knee = 1; c.off[2] -= .45; c.off[0] += .1; c.chest[0] += 15*D
      arms(c, [.16, 1.3, .38], [-.16, 1.3, .38])
      break
    case 'phone':
      c.head[2] += 8*D; c.chest[1] += .1*w(t*.6+s)
      arms(c, [.08, 1.62, .05], [-.18, 1.0, .2])
      break
    case 'talk': case 'stay': {
      const k = w(t*2.3+s), calm = pose === 'stay' ? .5 : 1
      c.head[0] += .05*w(t*3+s)
      arms(c, [.17, 1.12+.08*k*calm, .36], [-.2, 1.0, .22])
      if (gesture === 'bow') c.chest[0] += 22*D*bump(((t+s) % 4)/1.2)
      else if (gesture === 'heart') c.arms.at[1] = [-.05, 1.38, .12]
      else if (gesture === 'wave') c.arms.at[0] = [.3, 1.75+.06*w(t*8), .1]
      else if (gesture === 'shrug') { c.arms.at[0] = [.32, 1.1, .3]; c.arms.at[1] = [-.32, 1.1, .3]; c.off[2] += .02*bump(((t+s) % 3)/.8) }
      else if (gesture === 'point') c.arms.at[0] = [.22, 1.45, .6]
      else if (gesture === 'hold') { c.arms.at[0] = [.08, 1.25, .18]; c.arms.at[1] = [-.08, 1.27, .17] }
      break
    }
  }
  return c
}

export function createTableau({ looks, tip }) {
  const figures = new Map()

  function figure(key, design, dyes, scale, seed, at) {
    let a = figures.get(key)
    if (!a || a.design !== design) {
      a = {
        design, role: 'wait', scale, dyes, side: 1, phase: 0, seed, stride: 1.25,
        aside: 0, glance: 0, alpha: 1, x: at.x, y: at.y, z: at.z, lastX: at.x, lastZ: at.z, yaw: at.yaw ?? 0,
        afterPose(a, t, bones, feet) { if (a.react) tip(bones, a.react.body, feet) },
      }
      figures.set(key, a)
    }
    a.used = true
    return a
  }
  // Standing in a pose, or on the move (`moving` m/s: a walk, or a run).
  function pose(a, at, yaw, name, t, gesture) {
    a.x = at.x; a.z = at.z; a.y = at.y ?? a.y
    a.role = 'wait'
    a.fight = { state: 'move', k: 0, hand: 1 }
    a.react = posed(name, t, a.seed, gesture)
    a.yaw = yaw+a.react.yaw
    a.lastX = a.x; a.lastZ = a.z
  }
  function move(a, at, yaw, run) {
    const moved = Math.hypot(at.x-a.lastX, at.z-a.lastZ)
    a.x = at.x; a.z = at.z; a.y = at.y ?? a.y
    a.lastX = a.x; a.lastZ = a.z
    a.fight = null; a.react = null
    a.role = run ? 'jog' : 'walk'
    a.phase += moved/(run ? 2.2 : 1.5)
    a.yaw = yaw
  }

  // A member of a crew, dressed as the fight will dress them (crewLook).
  function crewman(key, story, name, k, at) {
    const look = crewLook(story, name, k, looks)
    return figure(key, look.design, look.dyes, look.scale, (k*3.7) % 16, at)
  }
  function person(key, who, id, at) {
    const design = who.design ?? 2
    return figure(key, design, palette(design, id % 4), cast[design].height, (id*5.3) % 16, at)
  }

  // One incident waiting: its crew and its victim where the story puts them.
  function scene(zone, player, t, visible) {
    const story = storyOf(zone)
    const names = crewOf(zone.kind.recipe)
    const face = zone.face ?? Math.atan2(player.x-zone.spot.x, player.z-zone.spot.z)
    const y = zone.spot.y ?? 0
    if (zone.running !== undefined) {
      // Off down the street: the crew run in a line, and the one robbed is
      // left where it started, shouting after them.
      const dir = zone.dir ?? { x: 0, z: 1 }, yaw = Math.atan2(dir.x, dir.z)
      names.forEach((name, k) => {
        if (ROSTER[name]?.traits?.flying) return
        const back = 1.6*k, side = k ? (k % 2 ? .8 : -.8) : 0
        const at = { x: zone.spot.x-dir.x*back+dir.z*side, y, z: zone.spot.z-dir.z*back-dir.x*side }
        const a = crewman(`z${zone.id}c${k}`, story, name, k, at)
        move(a, at, yaw, true)
        visible.push(a)
      })
      if (story?.victim && !story.victim.unseen && zone.origin) {
        const at = { x: zone.origin.x, y, z: zone.origin.z }
        const a = person(`z${zone.id}v`, story.victim, zone.id, at)
        pose(a, at, yaw, 'plead', t)
        visible.push(a)
      }
      return
    }
    const st = stage(story, names, zone.spot, face)
    // Pulled toward the van: the holder and the one held sway that way.
    let sway = null
    if (st.victim?.van) {
      const dx = st.victim.van.x-zone.spot.x, dz = st.victim.van.z-zone.spot.z, d = Math.hypot(dx, dz) || 1
      const k = .35*Math.sin(t*.9)
      sway = { x: dx/d*k, z: dz/d*k }
    }
    st.crew.forEach((p, k) => {
      if (ROSTER[names[k]]?.traits?.flying) return
      const at = { x: p.x+(k === 0 && sway ? sway.x : 0), y, z: p.z+(k === 0 && sway ? sway.z : 0) }
      const a = crewman(`z${zone.id}c${k}`, story, names[k], k, at)
      pose(a, at, p.yaw, p.pose, t)
      visible.push(a)
    })
    if (st.victim) {
      const v = st.victim
      const at = { x: v.x+(sway?.x ?? 0), y, z: v.z+(sway?.z ?? 0) }
      const a = person(`z${zone.id}v`, story.victim, zone.id, at)
      pose(a, at, v.yaw, v.pose, t)
      visible.push(a)
    }
    if (st.companion) beside(zone, story, st.companion, st.companion.pose, t, visible)
  }

  // Someone with the victim (a daughter behind the counter): where the
  // scene put them, down low through the fight, up and watching after,
  // walking off a step behind the one saved, and gone when they go.
  function beside(zone, story, at, name, t, visible, walking = false) {
    const p = { x: at.x, y: zone.spot.y ?? 0, z: at.z }
    const a = person(`z${zone.id}w`, story.victim.with, zone.id+1, p)
    if (walking) move(a, p, at.yaw, false)
    else pose(a, p, at.yaw, name, t)
    visible.push(a)
  }
  let company = null
  function along(sc, v, t, player, visible) {
    const mine = v && v.id === sc.zone.id
    if (sc.over && (!mine || v.state === 'gone')) { company = null; return }
    const face = sc.zone.face ?? Math.atan2(player.x-sc.zone.spot.x, player.z-sc.zone.spot.z)
    const c = stage(sc.story, [], sc.zone.spot, face).companion
    if (!c) return
    if (company?.id !== sc.zone.id) company = { id: sc.zone.id, x: c.x, z: c.z, t }
    const dt = Math.min(.1, Math.max(0, t-company.t))
    company.t = t
    // Where they want to be: their place in the scene, or once the other
    // is walking away, a step behind them.
    const leaving = sc.over && ['leave', 'thank', 'flee'].includes(v.state) && v.moving > .05
    const to = leaving ? { x: v.x-Math.sin(v.yaw)*1.1+Math.cos(v.yaw)*.5, z: v.z-Math.cos(v.yaw)*1.1-Math.sin(v.yaw)*.5 } : c
    const d = Math.hypot(to.x-company.x, to.z-company.z), step = Math.min(d, 2.2*dt)
    if (d > 1e-3) { company.x += (to.x-company.x)/d*step; company.z += (to.z-company.z)/d*step }
    const walking = step > 1e-3
    const yaw = walking ? Math.atan2(to.x-company.x, to.z-company.z) : sc.over && mine ? Math.atan2(v.x-company.x, v.z-company.z) : c.yaw
    beside(sc.zone, sc.story, { x: company.x, z: company.z, yaw }, sc.over ? 'watching' : c.pose, t, visible, walking)
  }

  // The person being saved, as the story moves them (victim.js).
  const stances = { held: 'held', dragged: 'dragged', plead: 'plead', cower: 'cower', crawl: 'crawl',
    trapped: 'trapped', watch: 'watching', talk: 'talk', stay: 'stay', phone: 'phone', sit: 'sit', thank: 'talk' }
  function saved(v, story, t, visible) {
    const at = { x: v.x, y: v.y, z: v.z }
    const a = person(`v${v.id}`, story.victim, v.id, at)
    const going = v.state === 'flee' || v.state === 'leave' || (v.state === 'thank' && v.moving > .05)
    // Still where the scene showed them, they hold the scene's pose (hands
    // up at the till, tied to a bollard) rather than a general one.
    const still = (v.state === 'plead' || v.state === 'cower') && v.look
    if (going) move(a, at, v.yaw, v.state === 'flee' || v.running)
    else pose(a, at, v.yaw, still ? v.look : stances[v.state] ?? 'stay', t, v.state === 'talk' ? v.gesture : null)
    visible.push(a)
  }

  return function draw(t, life, player, visible) {
    for (const a of figures.values()) a.used = false
    const near = []
    for (const zone of life.zones ?? []) {
      if (zone.state !== 'waiting' || !storyOf(zone)) continue
      const d = Math.hypot(zone.spot.x-player.x, zone.spot.z-player.z)
      if (d < TABLEAU.seen) near.push([d, zone])
    }
    near.sort((a, b) => a[0]-b[0])
    for (const [, zone] of near.slice(0, TABLEAU.scenes)) scene(zone, player, t, visible)
    const v = life.victim
    if (v?.story && v.state !== 'gone') saved(v, v.story, t, visible)
    const sc = life.scene
    if (sc?.story?.victim?.with) along(sc, v, t, player, visible)
    else company = null
    for (const [key, a] of figures) if (!a.used) figures.delete(key)
  }
}
