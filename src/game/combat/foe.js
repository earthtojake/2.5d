import { LAUNCH, WEB, TIER, TACTICS, SENSE, KNOCK } from './tuning.js'
import { ROSTER } from './roster.js'

const GRAVITY = 23.5
const flat = (a, b) => Math.hypot(a.x-b.x, a.z-b.z)

// One street fighter. The state machine follows the shape of Insomniac's
// "use combo" behaviour: wait, approach, perform, end. Turns come from the
// director; everything else is the enemy's own.
//   move      heading for its spot, or for the hero once it has a turn
//   windup    telegraphing an attack; a hit now cancels it unless armoured
//   recover   after an attack, open to punishment
//   flinch    knocked back a little by a hit
//   stagger   stunned by a parry; free hits
//   air       launched; floats while the hero keeps juggling
//   webbed    wrapped up
//   down      on the ground after a heavy hit or a fall
//   out       beaten
export function createFoe(id, name, position, scale) {
  const type = ROSTER[name]
  const traits = type.traits ?? {}
  return {
    id, name, type, traits,
    position: { x: position.x, y: position.y+(traits.flying ? 6 : 0), z: position.z },
    ground: position.y, rise: 0,
    health: type.health*scale.health, most: type.health*scale.health,
    live: true, state: 'move', timer: 0, kind: type.kind,
    turn: false, waited: 0, ready: false, close: 0, chasing: 0, distance: Infinity, seen: 1,
    attack: null, chain: 0, webs: 0, held: 0, struck: 0,
    armed: !!type.disarm, shield: !!traits.front, facing: null, grounded: !traits.flying,
    plan: null, morale: 1,
  }
}

// Choose the next attack. Some only make sense in the moment: gas for a
// hero who stands still, a net for one who stays up in the air.
// A shooter without its gun falls back on its fists.
const fists = { name: 'swing', tier: 1, windup: .55, reach: 1.8, damage: 6 }

export function choose(foe, hero, random) {
  if (foe.type.kind === 'ranged' && !foe.armed && foe.type.disarm) return fists
  const options = foe.type.attacks.filter(a =>
    (!a.whenStill || hero.still >= a.whenStill) &&
    (!a.whenAirborne || hero.aloft >= a.whenAirborne))
  if (!options.length) return null
  const weight = a => a.weight ?? 1
  let pick = random()*options.reduce((sum, a) => sum+weight(a), 0)
  for (const a of options) if ((pick -= weight(a)) <= 0) return a
  return options.at(-1)
}

// A pushed body slides to a stop on the ground (friction KNOCK.friction),
// and one thrown up (a finisher) flies first.
function slide(foe, dt) {
  const v = foe.vel
  if (!v) return
  foe.position.x += v.x*dt
  foe.position.z += v.z*dt
  if (v.y || foe.flown > 0) {
    foe.flown = Math.max(0, (foe.flown ?? 0)+v.y*dt)
    v.y -= GRAVITY*dt
    if (foe.flown <= 0) { foe.flown = 0; v.y = 0 }
    if (foe.state !== 'air') foe.position.y = foe.ground+foe.flown
  }
  if (!foe.flown) {
    const speed = Math.hypot(v.x, v.z), drop = Math.min(speed, KNOCK.friction*dt)
    if (speed > 0) { v.x -= v.x/speed*drop; v.z -= v.z/speed*drop }
    if (speed-drop < .01 && !v.y) foe.vel = null
  }
}

export function stepFoe(foe, dt, hero, spot, fight) {
  if (!foe.live) {
    if (foe.held > 0) { foe.held--; return }
    // Beaten in the air: the height it was floating at becomes a fall, or
    // the body would hang there for good.
    if (foe.rise > 0) {
      foe.flown = (foe.flown ?? 0)+foe.rise
      foe.rise = 0
      foe.vel ??= { x: 0, z: 0, y: 0 }
    }
    slide(foe, dt)
    if (foe.fuse > 0 && (foe.fuse -= dt) <= 0) fight.explode(foe)
    return
  }
  if (foe.held > 0) { foe.held--; return }
  slide(foe, dt)
  const {position} = foe
  const toHero = { x: hero.position.x-position.x, z: hero.position.z-position.z }
  foe.distance = Math.hypot(toHero.x, toHero.z)
  // Turning takes time, the more so behind a shield or for a brute, so
  // getting round one is a real answer.
  const want = Math.atan2(toHero.x, toHero.z)
  if (foe.facing === null) foe.facing = want
  else {
    const rate = foe.shield ? TACTICS.turn.shield : foe.type.menace ? TACTICS.turn.brute : TACTICS.turn.normal
    const d = Math.atan2(Math.sin(want-foe.facing), Math.cos(want-foe.facing))
    foe.facing += Math.max(-rate*dt, Math.min(rate*dt, d))
  }
  foe.close = foe.distance < 2.2 && foe.kind === 'melee' ? foe.close+dt : 0
  foe.timer -= dt
  const cadence = fight.scale.cadence*foe.morale

  // Airborne enemies fall unless the hero keeps them up.
  if (foe.state === 'air') {
    const float = foe.float > 0 ? LAUNCH.gravity : 1
    foe.float -= dt
    foe.rise = Math.max(0, foe.rise+foe.lift*dt)
    foe.lift -= GRAVITY*float*dt
    if (foe.rise <= 0 && foe.lift < 0) {
      foe.rise = 0
      enter(foe, 'down', foe.pin ? LAUNCH.slamPin : .9)
      foe.pin = false
    }
    position.y = foe.ground+foe.rise
    return
  }
  if (foe.traits.flying && foe.grounded) position.y = foe.ground
  if (foe.timer > 0 && (foe.state === 'flinch' || foe.state === 'stagger' ||
      foe.state === 'webbed' || foe.state === 'down')) return
  if (foe.state === 'flinch' || foe.state === 'stagger' || foe.state === 'webbed' || foe.state === 'down') {
    foe.state = 'move'
    foe.turn = false
  }

  if (foe.state === 'windup') {
    if (foe.attack.dash) {
      // A charge closes the gap during the last moment of its windup.
      const t = Math.min(1, dt/Math.max(foe.timer, dt))
      const step = Math.max(0, foe.distance-1.2)*t*.25
      position.x += toHero.x/foe.distance*step
      position.z += toHero.z/foe.distance*step
    }
    if (foe.timer <= 0) fight.contact(foe, foe.attack)
    return
  }
  if (foe.state === 'recover') {
    if (foe.timer > 0) return
    const {attack} = foe
    if (attack?.chain && ++foe.chain < attack.chain && foe.distance < attack.reach*1.6) {
      // The last blow of a chain can come with a different telegraph.
      const tier = attack.last && foe.chain === attack.chain-1 ? attack.last[Math.floor(fight.random()*attack.last.length)] : attack.tier
      windup(foe, {...attack, tier, windup: attack.gap}, fight)
      return
    }
    foe.chain = 0
    foe.turn = false
    foe.state = 'move'
    return
  }

  // Moving: to its spot while waiting, to the hero with a turn.
  if (foe.turn && !foe.attack) foe.attack = choose(foe, hero, fight.random)
  if (foe.turn && !foe.attack) foe.turn = false
  const goal = foe.turn ? null : spot
  let tx, tz, gap
  if (goal) {
    tx = goal.x-position.x
    tz = goal.z-position.z
    gap = Math.hypot(tx, tz)
  } else {
    tx = toHero.x
    tz = toHero.z
    gap = foe.distance-foe.attack.reach*.85
  }
  foe.ready = !foe.turn && foe.plan?.kind !== 'breather' && (goal ? gap < 1.5 : true)
  if (foe.turn && foe.distance <= foe.attack.reach) {
    foe.chasing = 0
    // Half of a pincer waits, in reach, for its partner (tactics.js).
    if (foe.plan?.kind === 'pincer') { foe.plan.poised = true; return }
    windup(foe, foe.attack, fight)
    return
  }
  foe.chasing = foe.turn ? foe.chasing+dt : 0
  if (gap > .2) {
    const speed = Math.min(foe.type.speed*(goal ? .7 : 1)*cadence, gap/dt)
    const length = Math.hypot(tx, tz) || 1
    position.x += tx/length*speed*dt
    position.z += tz/length*speed*dt
  }
}

// `lead`, when given, is the whole warning (a pincer's shared one).
// A flanker from behind warns longer; so does a first blow thrown from
// off screen, since the player cannot see it coming.
export function windup(foe, attack, fight, lead) {
  foe.attack = attack
  foe.state = 'windup'
  const behind = foe.plan?.kind === 'flank'
  foe.timer = lead ?? attack.windup/(fight.scale.cadence*foe.morale)+(behind ? TACTICS.flank.extra : 0)
  if (behind || (!foe.chain && foe.seen === 0)) foe.timer = Math.max(foe.timer, SENSE.offScreen)
  if (behind) foe.plan = null
  fight.emit({ type: 'telegraph', foe, tier: attack.tier, time: foe.timer, attack: attack.name, behind })
}

export function enter(foe, state, time) {
  foe.state = state
  foe.timer = time
  if (state !== 'windup') foe.attack = state === 'recover' ? foe.attack : null
  if (state !== 'recover') foe.struck = 0
  if (state === 'flinch' || state === 'stagger' || state === 'webbed' || state === 'down' || state === 'air') foe.chain = 0
}

// Can this attack be answered this way? Tier 1: either. Tier 2: parry only.
// Tier 3: dodge only. Tier 0 is not an attack on the hero (the hound's jam).
export const parryable = attack => attack.tier === TIER.any || attack.tier === TIER.parry
export const dodgeable = attack => attack.tier === TIER.any || attack.tier === TIER.dodge
export const webbable = foe => !foe.traits.webproof
export const wrapAt = foe => foe.traits.flying ? 1 : WEB.wrapAt
export { flat }
