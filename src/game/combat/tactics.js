import { TACTICS } from './tuning.js'

// Crowd tactics on top of the director's turns (research/enemy-ai.md, C1,
// C2, C10). Each is a plan a foe carries for a while; the director still
// owns who may swing, and every warning keeps its full lead.
//   flank     one foe walks round to the hero's back and, having stood
//             there a moment, attacks with a longer warning. Turning to
//             face it calls it off.
//   pincer    two foes on opposite sides swing together; one perfect Evade
//             beats both, an early one only the first.
//   breather  a badly hurt foe backs off to the outer ring for a while.
// And when the crew is thinned to a third, the rest waver: slower windups
// and steps. Everything rolls through the fight's own random, so replays
// stay the same.
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a))

export function createTactics(random, level) {
  const between = ([low, high]) => low+(high-low)*random()
  let flankAt = between(TACTICS.flank.every), pincerAt = between(TACTICS.pincer.every)
  let start = 0, wavered = false

  function reset(count) {
    flankAt = between(TACTICS.flank.every)
    pincerAt = between(TACTICS.pincer.every)
    start = count
    wavered = false
  }

  const bearing = (f, hero) => Math.atan2(f.position.x-hero.x, f.position.z-hero.z)
  const melee = foes => foes.filter(f => f.live && f.kind === 'melee' && !f.type.traits?.flying)

  // `body` is the hero's body: position and facing. `fight` emits and
  // starts the synchronised windups.
  function step(dt, foes, body, director, fight) {
    const hero = body.position
    const ahead = Math.atan2(body.facing.x, body.facing.z)
    const crew = melee(foes)
    const held = crew.some(f => f.turn)

    // Plans end on their own: when the foe is hit out of it, beaten, or
    // the moment has passed.
    for (const f of foes) {
      const plan = f.plan
      if (!plan) continue
      plan.age += dt
      if (!f.live || f.state === 'flinch' || f.state === 'stagger' || f.state === 'webbed' ||
          f.state === 'down' || f.state === 'air' || plan.age > plan.most) {
        if (plan.kind === 'pincer' && plan.mate?.plan?.kind === 'pincer') plan.mate.plan = null
        f.plan = null
      }
    }

    // Flank: once in a while, the waiting foe nearest the hero's back.
    if ((flankAt -= dt) <= 0) {
      flankAt = between(TACTICS.flank.every)
      if (random() < level.flank && crew.length >= 3 && !crew.some(f => f.plan?.kind === 'flank')) {
        const back = ahead+Math.PI
        const pick = crew.filter(f => !f.turn && !f.plan && f.ready && !f.type.menace && !f.shield)
          .sort((a, b) => Math.abs(wrap(bearing(a, hero)-back))-Math.abs(wrap(bearing(b, hero)-back)))[0]
        if (pick) {
          pick.plan = { kind: 'flank', age: 0, most: 8, angle: bearing(pick, hero), back: 0, faced: 0 }
          fight.emit({ type: 'flank', foe: pick })
        }
      }
    }
    for (const f of crew) {
      const plan = f.plan
      if (plan?.kind !== 'flank') continue
      const behind = Math.abs(wrap(bearing(f, hero)-ahead)) > TACTICS.behind
      plan.back = behind ? plan.back+dt : 0
      // Facing round to it is the answer, unless it is already swinging.
      if (plan.seenBehind && !behind && f.state !== 'windup') {
        if ((plan.faced += dt) > .4) { f.plan = null; if (f.turn && f.state === 'move') f.turn = false; continue }
      } else plan.faced = 0
      if (behind) plan.seenBehind = true
      // Walk round the ring towards the back, never across the hero.
      const step = TACTICS.flank.orbit*dt
      plan.angle += Math.max(-step, Math.min(step, wrap(ahead+Math.PI-plan.angle)))
      if (plan.back >= TACTICS.flank.settle && !f.turn && !held && !director.resting) {
        f.turn = true
        f.waited = 0
      }
    }

    // Pincer: two foes on opposite sides take turns together. A hero who
    // plants their feet in the middle of a crowd draws it sooner; once due,
    // it keeps waiting for its moment rather than giving up.
    pincerAt -= dt*((body.speed ?? 0) < .5 ? TACTICS.pincer.camping : 1)
    if (pincerAt <= 0) {
      // It takes over from a turn not yet swung; never cuts into a swing.
      const swinging = crew.some(f => f.state === 'windup' || f.state === 'recover' || f.plan?.kind === 'pincer')
      if (level.pincer && !swinging && !director.resting) {
        const ready = crew.filter(f => (f.ready || f.turn) && !f.plan && !f.type.menace && !f.shield)
        let pair = null
        for (let i = 0; i < ready.length && !pair; i++) for (let j = i+1; j < ready.length && !pair; j++) {
          if (Math.abs(wrap(bearing(ready[i], hero)-bearing(ready[j], hero))) >= TACTICS.pincer.apart) pair = [ready[i], ready[j]]
        }
        if (pair) {
          const [a, b] = pair
          for (const f of crew) if (f.turn && !pair.includes(f)) f.turn = false
          for (const [f, mate] of [[a, b], [b, a]]) {
            f.plan = { kind: 'pincer', age: 0, most: 4, mate, poised: false }
            f.turn = true
            f.waited = 0
          }
          fight.emit({ type: 'pincer', foes: pair })
          pincerAt = between(TACTICS.pincer.every)
        }
      }
    }
    // Both in reach: swing together, on the longer of the two windups.
    for (const f of crew) {
      const plan = f.plan
      if (plan?.kind !== 'pincer' || !plan.poised || plan.mate.plan?.kind !== 'pincer') continue
      if (!plan.mate.plan.poised) {
        // A partner that cannot get there in time leaves this one alone.
        if ((plan.waiting = (plan.waiting ?? 0)+dt) > 1.2) { plan.mate.plan = null; plan.mate.turn = false; f.plan = null; fight.swingNow(f) }
        continue
      }
      const pair = [f, plan.mate]
      const lead = Math.max(TACTICS.pincer.lead, ...pair.map(p => p.attack.windup/fight.scale.cadence+.15))
      for (const p of pair) { p.plan = null; fight.swingNow(p, lead) }
    }

    // Breather: a badly hurt foe that is not swinging steps out.
    for (const f of foes) {
      if (!f.live || f.type.menace || f.turn || f.plan || f.rested || f.state !== 'move') continue
      if (f.health <= f.most*TACTICS.morale.wounded) {
        f.rested = true
        f.plan = { kind: 'breather', age: 0, most: TACTICS.morale.breather }
        fight.emit({ type: 'retreat', foe: f })
      }
    }
    // Waver: a crew thinned to a third hesitates.
    const live = foes.filter(f => f.live).length
    if (!wavered && start >= 4 && live <= start*TACTICS.morale.thin) {
      wavered = true
      for (const f of foes) if (f.live && !f.type.menace) f.morale = TACTICS.morale.hesitate
      fight.emit({ type: 'waver' })
    }
  }

  // Where a foe with a plan stands, overriding the ring.
  function spot(f, hero) {
    const plan = f.plan
    if (plan?.kind === 'flank' && !f.turn) {
      return { x: hero.x+Math.sin(plan.angle)*TACTICS.flank.radius, z: hero.z+Math.cos(plan.angle)*TACTICS.flank.radius }
    }
    if (plan?.kind === 'breather') {
      const a = bearing(f, hero), r = TACTICS.morale.distance
      return { x: hero.x+Math.sin(a)*r, z: hero.z+Math.cos(a)*r }
    }
    return null
  }

  return { step, spot, reset }
}
