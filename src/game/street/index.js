import { createFight } from '../combat/fight.js'
import { createStreet, STREET } from './incidents.js'
import { createCalls } from './calls.js'
import { createStory } from './story.js'
import { grid, asphalt } from '../../world/street/map.js'
import { cordon } from '../../world/street/cordon.js'
import { TABLEAU } from './tableau.js'
import { Frustum, Matrix4, Vector3 } from 'three'

const view = new Frustum(), clip = new Matrix4(), point = new Vector3()
function seen(camera) {
  clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
  view.setFromProjectionMatrix(clip)
  return p => view.containsPoint(point.set(p.x, p.y+1, p.z))
}

// The street as the game sees it: trouble turns up as you travel, a fight
// starts when you reach it, friends ring now and then for a reason. Each
// incident is a small story (story.js): someone to save, a crew with
// something to say, and an ending that is the saved person's own. One
// fixed-step `step` per beat, all of it seeded, so replays stay exact.
// The fight moves the hero only by the small shifts of lunges and dodges;
// everything else about the body is still the motor's.

const onFoot = mode => mode === 'ground' || mode === 'land'
// How close to someone trapped Grip frees them.
export const RESCUE = { reach: 4.5 }
// Traffic is held off the junction whose picture is on the street: the
// scene waiting (from a little before its figures are drawn, so the cars
// go as it comes into view), the fight, and the saved person's walk over
// and goodbye. A waiting scene takes it within `take` of the hero and
// keeps it out to `keep`, so it does not flick on and off at the edge.
export const CORDON = { r: 32, take: TABLEAU.seen+10, keep: TABLEAU.seen+40 }

export function createStreetLife(ctx, { seed = 7 } = {}) {
  const street = createStreet({ seed })
  const calls = createCalls()
  const story = createStory({ seed })
  let fight = null, fights = 0, fightSeed = seed*977, ground = 0
  // A rescue under way: who, how long Grip has been held by them, how long is left.
  let rescue = null
  // Where the fight is, and the waiting zone holding the traffic back.
  let arena = null, held = null
  // The fight's events since the HUD last looked (warnings, hits, moves).
  const recent = []
  let last = null, quiet = 0
  // Everything the fight or the street said, for sound and the HUD. The
  // sequence number never goes back, so a reset cannot replay a cue.
  const said = []
  let seq = 0
  const news = []

  function say(e, at, where) {
    const p = e.foe?.position ?? where
    said.push({ ...e, foe: undefined, seq: ++seq, at, x: p?.x, z: p?.z })
    while (said.length > 24) said.shift()
  }

  // A real spot for trouble: the nearest street crossing. On the island,
  // one of its junctions (a few hundred metres at most from the wish); in
  // the other city, a crossing of an avenue and a cross street in the main
  // grid, on the road between the kerbs.
  function place(wish) {
    if (ctx.island) {
      let best = null, far = 400**2
      for (const j of ctx.junctions ?? []) {
        const d = (j.x-wish.x)**2+(j.z-wish.z)**2
        if (d < far) { far = d; best = j }
      }
      return best && { x: best.x, y: asphalt, z: best.z }
    }
    const g = grid(ctx.borough === true)
    const x = g.avenues.reduce((a, b) => Math.abs(b-wish.x) < Math.abs(a-wish.x) ? b : a)
    const z = g.crossings.reduce((a, b) => Math.abs(b-wish.z) < Math.abs(a-wish.z) ? b : a)
    if (x < g.left || x > g.right || z > g.bottom) return null
    return { x, y: asphalt, z }
  }

  function begin(recipe, spot, t) {
    fight = createFight({ seed: fightSeed++ })
    fight.start(recipe, spot, { spread: 6 })
    ground = spot.y ?? 0
    arena = spot
    closeOff(spot)
    say({ type: 'engage' }, t, spot)
  }

  function step(t, dt, motor, input, { busy = false, playing = 'rook', view = 0, camera = null } = {}) {
    const p = motor.position, v = motor.velocity
    const moved = last ? Math.hypot(p.x-last.x, p.z-last.z) : 0
    last = { x: p.x, z: p.z }
    const flat = Math.hypot(v.x, v.z)
    // The motor faces (sin yaw, cos yaw); the camera looks along (-sin, -cos).
    const heading = flat > 1 ? { x: v.x/flat, z: v.z/flat } : { x: Math.sin(motor.yaw), z: Math.cos(motor.yaw) }

    const hero = { x: p.x, y: p.y, z: p.z, heading, moved: Math.min(moved, 5) }
    for (const e of street.step(dt, hero, { busy: busy || !!fight, place })) {
      if (e.type === 'scanner') {
        news.push({ type: 'scanner', text: story.scanner(e.incident), spot: e.incident.spot, kind: e.incident.kind?.id })
        say(e, t, e.incident.spot)
        if (e.incident.kind.menace) calls.want('menaceNear')
      }
      if (e.type === 'close' || e.type === 'chatter') news.push(...story.heard(e))
      if (e.type === 'arrive' && e.incident.kind.rescue) {
        const { limit, help } = e.incident.kind.rescue
        rescue = { incident: e.incident, held: 0, left: limit }
        const said = story.arrive(e.incident, null, p, t)
        news.push(...(said.length ? said : [{ type: 'line', who: 'trapped', text: help }]))
        news.push({ type: 'tip', text: 'Hold Web (L / Y) by them to pull them free' })
      } else if (e.type === 'running') {
        news.push({ type: 'running', text: 'They\'re running. Catch up!' })
      } else if (e.type === 'arrive') {
        begin(e.incident.kind.recipe, e.incident.spot, t)
        news.push({ type: 'arrived', kind: e.incident.kind?.id })
        news.push(...story.arrive(e.incident, fight, p, t))
        // The first fights of a visit say how to fight.
        if (fights++ < 2) news.push({ type: 'tip', text: 'Strike J / X · Evade K / B · Web Strike I / Y · Web shooter L / RB · Finisher U / Y+B' })
      }
      if (e.type === 'escaped') news.push({ type: 'escaped', text: 'They got away' })
    }

    // Freeing someone: stand by them on the street and hold Web, webbing
    // the wreck and pulling them out (Grip would start a swing).
    if (rescue) {
      const { hold } = rescue.incident.kind.rescue
      const by = Math.hypot(p.x-rescue.incident.spot.x, p.z-rescue.incident.spot.z) < RESCUE.reach && onFoot(motor.action.mode)
      rescue.near = by
      const was = rescue.held
      rescue.held = by && input.web ? rescue.held+dt : Math.max(0, rescue.held-dt*.2)
      // A tug felt in the hands every so often while pulling.
      if (Math.floor(rescue.held*3) > Math.floor(was*3)) news.push({ type: 'feel', feel: [.35, .55, 70] })
      rescue.left -= dt
      if (rescue.held >= hold) finish('won', t)
      else if (rescue.left <= 0) finish('failed', t)
    }

    let out = null
    if (fight) {
      const body = {
        position: p,
        facing: { x: Math.sin(motor.yaw), z: Math.cos(motor.yaw) },
        airborne: !onFoot(motor.action.mode),
        speed: flat,
        // What the player can see: an attack from off screen warns longer.
        sees: camera ? seen(camera) : undefined,
      }
      // Fights happen on the street. From the air above it (a swing, a
      // leap, a ledge), the buttons are the traversal's, not the fight's.
      const grounded = p.y-ground < STREET.above
      out = fight.step(dt, grounded ? fightInput(input, view) : {}, body)
      recent.push(...out.events)
      for (const e of out.events) {
        const feel = e.type === 'hit' ? (e.heavy ? [.55, .8, 110] : [.15, .45, 50])
          : e.type === 'hurt' ? [.8, .5, 160] : e.type === 'parry' || e.type === 'perfect' ? [.4, .7, 90]
          : e.type === 'finisher' ? [.9, .9, 260] : null
        if (feel) news.push({ type: 'feel', feel })
      }
      if (recent.length > 64) recent.splice(0, recent.length-64)
      p.x += out.shift.x
      p.z += out.shift.z
      for (const e of out.events) {
        // The hero turns to whoever they strike, parry or zip to, as the
        // blow starts rather than when it lands.
        const toward = e.type === 'swing' ? e.target : e.foe
        if (toward && (e.type === 'swing' || e.type === 'hit' || e.type === 'parry' || e.type === 'launch' || e.type === 'zip' || e.type === 'finisher' || e.type === 'takedown'))
          motor.yaw = Math.atan2(toward.position.x-p.x, toward.position.z-p.z)
        street.heard(e)
        say(e, t, p)
      }
      news.push(...story.fight(out.events, fight, t))
      if (out.over) settle(out.over, t)
    }

    // The person in the middle of it: hiding, breaking free, coming over
    // after, and the ending they tell; a lead from it calls in more.
    for (const n of story.tick(t, dt, p, fight)) {
      if (n.type !== 'follow') { news.push(n); continue }
      const next = street.follow(n.kind, hero, { place, thread: { relay: n.relay, close: n.close, story: n.story } })
      if (next) {
        news.push({ type: 'scanner', text: story.scanner(next.incident), spot: next.incident.spot, kind: next.incident.kind?.id })
        say(next, t, next.incident.spot)
      }
    }

    closeOff(hold(p))

    const diving = !onFoot(motor.action.mode) && v.y < -30
    for (const e of calls.step(dt, { busy: busy || !!fight, diving, hero: playing })) {
      if (e.type === 'line') news.push({ type: 'line', who: e.who, text: e.text })
    }
    quiet += dt
    return out
  }

  // Which junction the traffic keeps off: the fight's or the rescue's,
  // else the one whose story is still playing out (the saved person
  // walking over, talking, walking off), else the nearest scene waiting
  // in sight. A runner on the move is left to the traffic.
  function hold(p) {
    if (fight) return arena
    if (rescue) return rescue.incident.spot
    const scene = story.scene
    if (scene) { held = null; return scene.zone.spot }
    const waiting = street.zones.filter(z => z.state === 'waiting' && z.running === undefined)
    const d = z => Math.hypot(z.spot.x-p.x, z.spot.z-p.z)
    if (held && (!waiting.includes(held) || d(held) > CORDON.keep)) held = null
    for (const z of waiting) if (d(z) < CORDON.take && (!held || d(z) < d(held))) held = z
    return held?.spot ?? null
  }
  function closeOff(spot) {
    if (spot) Object.assign(cordon, { x: spot.x, z: spot.z, r: CORDON.r })
    else cordon.r = 0
  }

  // The stick, turned from the view into the world, the way the motor does.
  function fightInput(input, yaw) {
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw)
    const x = input.x || 0, y = input.y || 0
    return {
      attack: input.attack, dodge: input.dodge, web: input.web, finisher: input.finisher,
      strike: input.strike, parry: input.parry,
      x: -fz*x+fx*y, z: fx*x+fz*y,
    }
  }

  function finish(outcome, t) {
    rescue = null
    settle(outcome, t)
  }

  function settle(outcome, t, p = last) {
    for (const e of street.settle(outcome)) {
      if (e.type === 'wave') {
        news.push({ type: 'wave', text: 'More of them' })
        begin(e.recipe, street.engaged.spot, t)
        story.wave(fight)
        return
      }
      fight = null
      const kind = e.incident.kind
      if (e.type === 'cleared') {
        const head = kind.rescue ? 'Rescued' : kind.freed ?? 'Street clear'
        news.push({ type: 'cleared', head, text: e.bonus ? head+' · ' + e.incident.bonus.text : head, bonus: e.bonus, bonusText: e.bonus ? e.incident.bonus.text : '' })
        news.push(...story.cleared(e.incident, p, t))
        if (!calls.want('firstClear') && e.cleared % 5 === 0) calls.want('milestone')
      } else if (kind.rescue) {
        news.push({ type: 'failed', text: 'Too late. They needed you sooner' })
        news.push(...story.failed(e.incident, t))
      } else {
        news.push({ type: 'failed', text: 'Down, not out' })
        news.push(...story.failed(e.incident, t))
        calls.want('beaten')
      }
    }
  }

  function reset() {
    street.reset()
    story.reset()
    fight = null; rescue = null; arena = null; held = null
    closeOff(null)
    last = null
  }

  return {
    step, reset,
    poll: () => news.shift(),
    // A one-off note for the HUD (a waypoint reached).
    notify: text => news.push({ type: 'note', text }),
    // A rescue under way, for the HUD and the figure of the person freed.
    get rescue() { return rescue },
    drain: () => recent.splice(0),
    // For a look in the capture build: a fight right where you stand.
    brawl: (recipe, near, t = 0) => { const spot = place(near); if (spot) begin(recipe, spot, t); return spot },
    get fight() { return fight },
    get incident() { return street.incident },
    // The person being saved (story.js, victim.js), for their figure.
    get victim() { return story.victim },
    // The incident being fought or just won, and its story: the figures
    // dress the crew by it (tableau.js crewLook) and keep anyone who was
    // with the victim in the picture.
    get scene() { return story.scene },
    // Every conflict zone waiting, for the maps.
    get zones() { return street.zones },
    get said() { return said },
    // A cue from outside the fight: a hound put down last goes off after
    // the fight is over (figures.js), and its bang still has to be heard.
    say,
    get cleared() { return street.cleared },
  }
}
