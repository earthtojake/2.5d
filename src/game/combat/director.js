import { DIRECTOR, DODGE } from './tuning.js'

// Who may attack, and when. Insomniac's rules from their GDC 2019 combat AI
// talk: one melee turn (a token) at a time, given to whoever has waited
// longest and stands best placed; a turn can be stolen from an enemy that
// has chased too long; standing next to an enemy for a moment gives it a
// turn anyway; an intensity meter now and then lets a second attacker in;
// after the hero dodges everyone holds off for a beat. Shooters take turns
// inside a firing window that alternates with a cooldown, and the cooldown
// nearly doubles while melee is going on. A hero who stays in the air
// keeps rolling a chance to end the cooldown early, so the air is never
// a safe place to wait.
export function createDirector(random) {
  const between = ([low,high]) => low+(high-low)*random()
  const ranged = { open: false, timer: between(DIRECTOR.ranged.cooldown), gap: 0, shooters: 0 }
  let rest = 0, surge = between(DIRECTOR.surge), surging = 0, airs = 0, pressed = 0
  // The hero's recent actions, to stop cancelling turns when one is spammed.
  const recent = []

  function reset() {
    ranged.open = false
    ranged.timer = between(DIRECTOR.ranged.cooldown)
    surging = airs = pressed = 0
    rest = DIRECTOR.opening
    surge = between(DIRECTOR.surge)
    recent.length = 0
  }

  // Score a melee enemy's claim to the next turn: time waited, how close
  // it already is to striking range, and a bonus for menaces.
  function claim(foe, distance) {
    const ready = Math.max(0, 1-Math.abs(distance-foe.type.range)/8)
    return foe.waited+2*ready+(foe.type.menace ? 1.5 : 0)
  }

  function step(dt, foes, hero, now) {
    rest = Math.max(0, rest-dt)
    pressed = Math.max(0, pressed-dt)
    surge -= dt
    if (surging > 0) surging -= dt
    if (surge <= 0) { surging = 1.5; surge = between(DIRECTOR.surge) }

    const melee = foes.filter(f => f.live && f.kind === 'melee')
    const holders = melee.filter(f => f.turn)
    const engaged = holders.length > 0
    const most = DIRECTOR.tokens+(surging > 0 ? 1 : 0)

    // Steal a turn from an enemy that has chased without arriving.
    for (const f of holders) {
      if (f.state === 'move' && f.chasing > DIRECTOR.chase && melee.some(o => !o.turn && o.ready)) f.turn = false
    }
    // Standing next to an enemy hands it a turn of its own: the closest
    // one, and only as one attacker more than usual, so camping in a crowd
    // is punished without the whole crowd swinging at once.
    let count = melee.filter(f => f.turn).length
    const pressing = melee.filter(f => !f.turn && f.ready && f.close > DIRECTOR.proximity)
      .sort((a,b) => a.distance-b.distance)[0]
    if (pressing && count < DIRECTOR.tokens+1 && pressed <= 0 && rest <= 0) {
      pressed = DIRECTOR.pressure
      pressing.turn = true
      pressing.waited = 0
      pressing.close = 0
      count++
    }
    if (rest <= 0 && count < most) {
      const waiting = melee.filter(f => !f.turn && f.ready)
        .map(f => [f, claim(f, f.distance)]).sort((a,b) => b[1]-a[1])
      for (const [f] of waiting) {
        if (count >= most) break
        f.turn = true
        f.waited = 0
        count++
      }
    }

    // The shooters' window.
    const shooters = foes.filter(f => f.live && f.kind === 'ranged')
    ranged.timer -= dt
    ranged.gap = Math.max(0, ranged.gap-dt)
    if (ranged.timer <= 0) {
      ranged.open = !ranged.open
      ranged.shooters = 0
      ranged.timer = ranged.open ?
        between(DIRECTOR.ranged.window)*(engaged ? .8 : 1) :
        between(DIRECTOR.ranged.cooldown)*(engaged ? DIRECTOR.ranged.meleeSlow : 1)
    }
    if (ranged.open && rest <= 0) {
      // Shooters the player can see go first.
      const queue = shooters.filter(f => !f.turn && f.ready).sort((a,b) => (b.seen-a.seen) || (b.waited-a.waited))
      for (const f of queue) {
        if (ranged.shooters >= DIRECTOR.ranged.shooters || ranged.gap > 0) break
        f.turn = true
        f.waited = 0
        ranged.shooters++
        ranged.gap = DIRECTOR.ranged.gap
      }
    }
    for (const f of foes) if (f.live && !f.turn) f.waited += dt
  }

  // A hero action. Dodges always rest the attackers; the rest of the
  // cancel list withdraws turns that have not started swinging, unless
  // the hero leans on the same action over and over.
  function heard(action, foes, now, airborne) {
    recent.push([action, now])
    while (recent.length && now-recent[0][1] > 4) recent.shift()
    if (action === 'dodge') rest = DODGE.rest
    if (airborne) {
      airs++
      if (airs > DIRECTOR.airAfter && !ranged.open && random() < DIRECTOR.airChance) ranged.timer = 0
    } else airs = 0
    const spammed = recent.filter(([a]) => a === action).length > 3
    if (spammed && action !== 'dodge') return
    for (const f of foes) {
      if (f.turn && (f.state === 'move' || f.state === 'wait') && !f.type.menace) {
        f.turn = false
        f.waited *= .5
      }
    }
  }

  // Hold every new turn back for at least this long.
  function breathe(seconds) { rest = Math.max(rest, seconds) }

  return { step, heard, reset, breathe, get open() { return ranged.open }, get resting() { return rest > 0 } }
}

// Where each enemy wants to stand. Insomniac dropped a fixed fight circle
// as robotic in favour of reservations and a small hill climb; this keeps
// the idea cheaply. Up to DIRECTOR.ring enemies hold spots on an inner
// ring, the rest wait further out, and each keeps the bearing it already
// has unless that crowds a neighbour.
export function placements(foes, hero) {
  const live = foes.filter(f => f.live && !f.type.traits?.flying)
  const bearing = f => Math.atan2(f.position.x-hero.x, f.position.z-hero.z)
  const inner = live.filter(f => f.turn || f.kind === 'melee').slice(0, DIRECTOR.ring)
  const outer = live.filter(f => !inner.includes(f))
  const spots = new Map()
  for (const [group, [low, high]] of [[inner, DIRECTOR.inner], [outer, DIRECTOR.outer]]) {
    const sorted = group.map(f => [f, bearing(f)]).sort((a,b) => a[1]-b[1])
    const gap = Math.min(1.1, 2*Math.PI/Math.max(1, sorted.length))
    // Push neighbours apart until no two are closer than the gap.
    for (let pass = 0; pass < DIRECTOR.climb && sorted.length > 1; pass++) {
      let moved = false
      for (let i = 0; i < sorted.length; i++) {
        const a = sorted[i], b = sorted[(i+1)%sorted.length]
        let d = b[1]-a[1]
        if (i === sorted.length-1) d += 2*Math.PI
        if (d < gap) { a[1] -= (gap-d)/2; b[1] += (gap-d)/2; moved = true }
      }
      if (!moved) break
    }
    for (const [f, angle] of sorted) {
      const range = f.kind === 'ranged' ? Math.max(high, f.type.range*.7) :
        f.turn ? Math.max(f.type.range*.8, 1.2) : low+(high-low)*.5
      spots.set(f, { x: hero.x+Math.sin(angle)*range, z: hero.z+Math.cos(angle)*range })
    }
  }
  return spots
}
