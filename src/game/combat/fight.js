import { DODGE, PARRY, STRING, LAUNCH, WEB, FOCUS, COMBO, HOLD, HERO, DIFFICULTY, TIER, DIRECTOR, KNOCK, IMPACT, CRITICAL, HURT } from './tuning.js'
import { RECIPES } from './roster.js'
import { createDirector, placements } from './director.js'
import { createFoe, stepFoe, enter, windup, parryable, dodgeable, webbable, wrapAt, flat } from './foe.js'
import { createTactics } from './tactics.js'
import { BLOWS, CHAIN, FINISHERS, TAKEDOWNS, pick, speedOf, tierOf, hurtOf, fromOf, dirOf, finisherFor, takedownFor, windupFor } from './moves.js'

// A seeded generator, so a fight replays exactly from the same inputs.
export function random(seed) {
  let s = seed|0
  return () => {
    s = (s+0x6d2b79f5)|0
    let t = Math.imul(s^(s >>> 15), s|1)
    t ^= t+Math.imul(t^(t >>> 7), t|61)
    return ((t^(t >>> 14)) >>> 0)/4294967296
  }
}

const GRAVITY = 23.5
// Four buttons, as in Freeflow (research/combat-freeflow.md §B). The
// situation picks the move: Strike closes, strings, launches or zips;
// Evade dodges, or parries an attack that can be parried; Focus finishes
// an enemy in reach, or heals when nobody is.
const presses = ['attack', 'dodge', 'web', 'finisher', 'strike', 'parry']
// Web Strike and Evade together: one of them pressed now, the other held.
const chord = (pressed, input) => (pressed.strike && input.dodge) || (pressed.dodge && input.strike)
// How far Strike reaches to zip to an enemy grows with the combo.
// It starts past the string's own lunge (reach 2.2 + lunge 4 m).
export const WARP = [{ combo: 0, range: 10 }, { combo: 5, range: 14 }, { combo: 15, range: 18 }]
export const warpRange = combo => WARP.reduce((r, w) => combo >= w.combo ? w.range : r, WARP[0].range)

// One street fight: the hero's side of the combat and every enemy in it.
// It knows nothing about rendering or the city. Each tick it takes the
// hero's body (position, facing, airborne) and buttons, and gives back how
// the fight moves the hero, the time scale for everyone else, and a list
// of events for sound, effects and the HUD.
//
// Hero moves:
//   Strike     four-hit string; closes a short gap with a lunge, zips to
//              an enemy further off (lands as the first hit); held, a
//              launcher: the target and the hero go up and float
//   Evade      a perfect dodge (late) is invulnerable and slows the world;
//              in the last moment of a parryable attack, a parry instead
//   Web        tapped, stick a web; enough of them wrap an enemy up.
//              Held, act on the target: yank a gun away, reel a far one
//              in and punch, yank one in reach off his feet, swing a
//              stunned one into the others, pin one who is down
//   Focus      a finisher on the enemy in reach; with nobody to finish, a heal
export function createFight({ seed = 1, difficulty = 'amazing' } = {}) {
  const rand = random(seed)
  const scale = DIFFICULTY[difficulty] ?? DIFFICULTY.amazing
  const director = createDirector(rand)
  const tactics = createTactics(rand, scale)
  const foes = []
  const events = []
  const before = {}
  const hero = {
    health: HERO.health, focus: 0, bars: FOCUS.bars, combo: 0, idle: 0,
    state: 'ready', timer: 0, hit: 0, queued: false, held: 0, holding: 0,
    guard: 0, webs: WEB.shots, refill: 0, target: null, aloft: 0, still: 0,
    position: { x: 0, y: 0, z: 0 }, slow: 0, float: 0, jammed: 0,
    // Which way the body faces, the blows already thrown (for variety),
    // presses waiting out a hit-stop, and the rhythm of the last blow.
    facing: { x: 0, z: 1 }, recent: [], buffer: {}, presses: 0, late: false, readyAt: -1,
    webDown: null, webFired: false, warp: null, reel: null, cancel: 0,
  }
  let now = 0, over = null, streak = { foe: null, count: 0 }
  let shift = { x: 0, y: 0, z: 0 }, lunge = null
  // A finisher or takedown under way: who, its blows still to land, and
  // what the last does to him (see finish).
  let finishing = null, takedowns = 0

  const emit = event => events.push({ ...event, t: now })

  function start(recipe, around, { facing = 0, spread = 9 } = {}) {
    foes.length = 0
    director.reset()
    over = null
    finishing = null
    const mix = typeof recipe === 'string' ? RECIPES[recipe] : recipe
    let id = 0
    for (const [name, count] of mix) {
      for (let i = 0; i < count; i++) {
        const angle = facing+(id*2.399963)%(2*Math.PI)
        const r = spread*(.7+.5*rand())
        foes.push(createFoe(id++, name, { x: around.x+Math.sin(angle)*r, y: around.y, z: around.z+Math.cos(angle)*r }, scale))
      }
    }
    tactics.reset(foes.length)
    emit({ type: 'engage', count: foes.length })
    return foes
  }

  // Soft lock: the enemy that best matches where the hero is facing,
  // nearer ones first. Enemies about to strike are favoured, so a press
  // goes to the threat.
  function aim(body, range) {
    let best = null, score = Infinity
    // The stick says who, when it is pushed; otherwise the way the hero faces.
    const steer = hero.steer ?? body.facing
    const can = f => f.live && !(f.traits.flying && !f.grounded && range < WEB.strikeRange) &&
      flat(f.position, body.position) <= range
    // Anyone standing within a lunge.
    const standing = foes.some(f => can(f) && f.state !== 'down' &&
      flat(f.position, body.position) <= STRING.reach+STRING.lunge)
    for (const f of foes) {
      if (!can(f)) continue
      const d = flat(f.position, body.position)
      const dx = (f.position.x-body.position.x)/(d || 1), dz = (f.position.z-body.position.z)/(d || 1)
      const along = dx*steer.x+dz*steer.z
      // One on the floor is a target (a ground blow) when nobody is left
      // standing near, or the stick points straight at him. Otherwise
      // anyone standing comes first, wherever he is: the hero just floored
      // this one and still faces him, and mashing would keep beating a man
      // who is down.
      const down = f.state !== 'down' ? 0 : standing && !(hero.steer && along > .9) ? 20 : 1.5
      const s = d+6*(1-along)-(f.state === 'windup' ? 1.5 : 0)+down
      if (s < score) { score = s; best = f }
    }
    return best
  }

  // Where a point is from the way `body` faces, in radians, + to the left
  // (the facing turned toward +X), in (-pi, pi].
  function relOf(body, p) {
    const f = body.facing ?? hero.facing
    const a = Math.atan2(p.x-body.position.x, p.z-body.position.z)-Math.atan2(f.x, f.z)
    return Math.atan2(Math.sin(a), Math.cos(a))
  }
  // Is the hero at this enemy's back (or side), out of his guard?
  function behindOf(foe) {
    return Math.cos(foe.facing-Math.atan2(hero.position.x-foe.position.x, hero.position.z-foe.position.z)) < .35
  }
  // The last one standing, worn down with a chain going: the blow that
  // ends the fight is a flying one (combat variety research §10.2). A
  // brute is beaten the long way.
  // Not a shield still facing him: that is got past first.
  function lastStand(foe) {
    return !!foe && hero.combo >= 2 && !foe.type.menace && foe.health <= (foe.most ?? foe.health)*.5 &&
      !(foe.shield && !behindOf(foe)) && foes.filter(f => f.live).length === 1
  }
  // The world's slow beat: on Freeflow starting, a knockout, the last blow.
  function warp(kind, all = false) {
    const w = IMPACT[kind]
    if (hero.warp && hero.warp.scale <= w.scale && hero.warp.left > w.time*.5) return
    hero.warp = { scale: w.scale, left: w.time }
    emit({ type: 'warp', kind, scale: w.scale, time: w.time, all })
  }

  // The hero lands a blow. `crit` counts twice and floors; `final` ends
  // the fight with the last one standing.
  function strike(foe, power, { air = false, heavy = false, crit = false, final = false } = {}) {
    if (!foe?.live) return false
    const behind = behindOf(foe)
    const helpless = foe.state === 'stagger' || foe.state === 'webbed' || foe.state === 'air' || foe.state === 'down'
    if (foe.shield && !behind && !helpless) {
      emit({ type: 'glance', foe, why: 'shield' })
      hero.glanced = foe
      hold(HOLD.light, foe)
      // A blow into a guard ends the chain: get round him, or over him.
      if (hero.combo) { hero.combo = 0; hero.spent = 0; emit({ type: 'lapse', why: 'guard' }) }
      return false
    }
    if (foe.traits.airOnly && foe.state !== 'air' && foe.state !== 'stagger') {
      emit({ type: 'glance', foe, why: 'fire' })
      return false
    }
    // Where the blow lands and how the body takes it (moves.js): the figure
    // plays it from foe.react, and foe.vel carries the push.
    const move = hero.move && BLOWS[hero.move] ? hero.move : 'jab'
    const blow = BLOWS[move]
    const ground = !!blow.ground && foe.state === 'down'
    const tier = tierOf(hero.combo+1)
    let damage = power*(foe.type.lightScale && !heavy && !helpless ? foe.type.lightScale : 1)
    if (foe.state === 'stagger' && foe.type.stunScale) damage *= foe.type.stunScale
    if (ground) { damage *= blow.ground; foe.pounded = now }
    if (final) damage = Math.max(damage, foe.health)
    const lethal = foe.health-damage <= 0
    foe.health -= damage
    const was = hero.combo
    // A run attack opens a chain at two, as in Freeflow.
    hero.combo = Math.max(hero.combo+(crit ? 2 : 1), blow.starts ?? 0)
    hero.idle = 0
    gain(FOCUS.perHit*(air ? FOCUS.airBonus : 1)*(crit ? 2 : 1))
    // A hound breaks out of a string on the ground after a couple of hits.
    streak = streak.foe === foe ? { foe, count: streak.count+1 } : { foe, count: 1 }
    // Hit-stop by how much the blow matters: a weak opener barely, the
    // fight's last blow longest.
    const stop = IMPACT.stop
    const frames = final ? stop.final : lethal ? stop.ko : heavy ? stop.heavy : crit ? stop.critical : tier === 'weak' ? stop.weak : stop.flow
    hold(frames, foe)
    const d = flat(foe.position, hero.position) || 1
    const dir = { x: (foe.position.x-hero.position.x)/d, z: (foe.position.z-hero.position.z)/d }
    const side = hero.side ?? (hero.hit % 2 ? 1 : -1)
    // Hits one and two of a chain only rock him (they never floor).
    const weak = tier === 'weak' && !heavy && !crit && !blow.starts
    let react = lethal ? 'ko' : air ? 'pop' : heavy ? (blow.react === 'fly' ? 'fly' : 'slide') : blow.react
    if (react === 'launch') react = 'snap'
    if (weak && (react === 'slide' || react === 'fly')) react = 'snap'
    if (ground && !lethal) react = 'snap'
    const pushed = weak ? Math.min(blow.push || KNOCK.light, IMPACT.weakPush) : blow.push
    foe.react = { name: react, t0: now, dir, side, part: blow.part, kind: move }
    emit({ type: 'hit', foe, n: hero.hit, combo: hero.combo, heavy, air, damage, dir, part: blow.part, kind: move, side,
      push: pushed, react, stop: frames, crit, final, ground, turn: relOf({ position: hero.position }, foe.position) })
    if (was < CHAIN.flow && hero.combo >= CHAIN.flow && !lethal) warp('entry')
    if (foe.health <= 0) {
      if (final) push(foe, dir, Math.max(blow.push, KNOCK.heavy), Math.max(blow.lift ?? 0, 3))
      else push(foe, dir, ground ? 0 : heavy ? Math.max(blow.push, KNOCK.heavy) : KNOCK.ko, ground ? 0 : blow.lift)
      beat(foe)
      warp(final ? 'final' : 'ko', final)
      return true
    }
    if (foe.state === 'windup' && !foe.traits.armour) {
      emit({ type: 'interrupt', foe })
      foe.turn = false
    }
    if (foe.state === 'air') {
      if (blow.slams && heavy) {
        // Hammered back down to the floor, and kept there.
        foe.float = 0
        foe.lift = -12
        foe.pin = true
      } else {
        foe.float = Math.max(foe.float, .6)
        foe.lift = Math.max(foe.lift, 2.5)
      }
    } else if (ground) {
      // Kept on the floor a little longer.
      foe.timer = Math.max(foe.timer, .7)
    } else if ((heavy || crit || blow.floors) && !weak && !foe.traits.armour) {
      push(foe, dir, Math.max(blow.push, heavy ? KNOCK.heavy : 2), blow.lift)
      enter(foe, 'down', KNOCK.down)
    } else if (!foe.traits.armour || helpless) {
      if (!helpless) enter(foe, 'flinch', react === 'fold' ? .55 : react === 'spin' ? .6 : .4)
      push(foe, dir, pushed || KNOCK.light)
    }
    if (foe.traits.breakout && !air && streak.count >= foe.traits.breakout && foe.state !== 'stagger') {
      streak.count = 0
      push(foe, { x: -dir.x, z: -dir.z }, 4)
      enter(foe, 'move', 0)
      foe.turn = true
      emit({ type: 'breakout', foe })
    }
    return true
  }

  function beat(foe) {
    foe.live = false
    foe.turn = false
    foe.state = 'out'
    if (foe.type.explodes) {
      foe.fuse = foe.type.explodes
      emit({ type: 'fuse', foe, time: foe.fuse })
    }
    emit({ type: 'ko', foe, left: foes.filter(f => f.live).length })
    if (!foes.some(f => f.live)) {
      over = 'won'
      emit({ type: 'clear', combo: hero.combo })
    }
  }

  // A blow sends the body sliding (foe.js runs it down with friction)
  // rather than jumping it: 6 m/s slides about 2 m in two thirds of a second.
  function push(foe, dir, speed, lift = 0) {
    foe.vel = { x: dir.x*speed, z: dir.z*speed, y: lift }
  }

  function hold(frames, foe) {
    hero.held = Math.max(hero.held, frames)
    if (foe) foe.held = Math.max(foe.held, frames)
  }

  function gain(amount) {
    hero.focus = Math.min(hero.bars, hero.focus+amount)
  }

  // An enemy's attack reaches the end of its windup.
  function contact(foe, attack) {
    const cadence = scale.cadence
    if (attack.jam) {
      hero.jammed = 6
      emit({ type: 'jam', foe })
      enter(foe, 'recover', .8/cadence)
      return
    }
    const reach = attack.reach*(attack.all ? 1 : 1.15)
    const inReach = attack.dash || foe.kind === 'ranged' ? foe.distance <= attack.reach : foe.distance <= reach
    const dodging = hero.state === 'dodge'
    const safe = !inReach ||
      (hero.guard > 0 && (dodgeable(attack) || !inReach)) ||
      hero.state === 'finisher' ||
      // Just hit: a moment of cover from everything, so a crowd cannot
      // stun-lock (the games give a beat of grace after each hit taken).
      hero.shaken > 0 ||
      (dodging && dodgeable(attack) && hero.perfect)
    if (safe) emit({ type: 'dodged', foe, attack: attack.name })
    else {
      let damage = attack.damage
      if (attack.rounds) damage *= Math.max(0, attack.rounds-Math.round(attack.misses/scale.damage))/attack.rounds
      hurt(foe, attack, damage*scale.damage)
    }
    enter(foe, 'recover', (attack.chain ? .15 : .6)/cadence)
    // The blow was thrown, landed or not: the figure plays its swing.
    foe.struck++
  }

  // The hero is hit. How the blow lands (a fist to the face, the gut, a
  // club, a bullet, a shove, a knockdown) and where it came from decide
  // how long it holds him and how far it throws him; the body plays the
  // same (player/brawl.js).
  function hurt(foe, attack, damage) {
    hero.health = Math.max(0, hero.health-damage)
    hero.combo = 0; hero.spent = 0
    const how = hurtOf(attack, foe?.kind)
    const kind = HURT[how] ?? HURT.face
    const rel = foe ? relOf({ position: hero.position }, foe.position) : 0
    const from = foe ? fromOf(rel) : 'front'
    hero.state = 'flinch'
    hero.timer = kind.time+(attack.pin ?? 0)
    hero.cancel = how === 'knock' ? HURT.getUp : HURT.cancel
    hero.guard = Math.max(HERO.guardAfterHit, kind.guard ?? 0)+(attack.pin ?? 0)
    hero.shaken = Math.max(HERO.shaken, kind.guard ?? 0)
    hero.queued = false
    hero.hit = 0
    lunge = null
    // Thrown back from the blow (a shove or a knockdown a good way).
    let dir = { x: -hero.facing.x, z: -hero.facing.z }
    if (foe) {
      const d = flat(foe.position, hero.position) || 1
      dir = { x: (hero.position.x-foe.position.x)/d, z: (hero.position.z-foe.position.z)/d }
    }
    if (kind.back > 0) lunge = { x: dir.x*kind.back, z: dir.z*kind.back, time: how === 'knock' ? .35 : .18 }
    // How many blows he has taken: the body walks its reactions by it.
    const index = hero.hurts = (hero.hurts ?? -1)+1
    emit({ type: 'hurt', foe, attack: attack.name, damage, health: hero.health, how, from, rel, dir, index })
    director.heard('hit', foes, now, false)
    director.breathe(DIRECTOR.afterHurt)
    if (hero.health <= 0) {
      over = 'lost'
      emit({ type: 'beaten', foe, how, from, rel, dir })
    }
  }

  function explode(foe) {
    emit({ type: 'explode', foe })
    for (const f of foes) {
      if (f.live && flat(f.position, foe.position) < 3.5) {
        f.health -= 4
        enter(f, 'down', 1.2)
        if (f.health <= 0) beat(f)
      }
    }
    if (flat(hero.position, foe.position) < 3.5 && hero.guard <= 0 && hero.state !== 'finisher') {
      hurt(foe, { name: 'blast' }, 15*scale.damage)
    }
  }

  // ---- the hero's moves ----

  function begin(state, time) {
    hero.state = state
    hero.timer = time
  }

  // One blow of the string. Which blow is the situation's
  // (moves.js pick): how far the target is and where (ahead, beside,
  // behind), whether he is down, floating, stunned or behind a shield,
  // the chain's tier and the blows already thrown. Its time is the
  // string's, quickening as the chain grows; a critical (`crit`) lands
  // harder and counts twice.
  function swing(body, crit = false) {
    if (hero.idle > STRING.reset || hero.hit >= STRING.hits.length) hero.hit = 0
    const base = STRING.hits[hero.hit]
    const target = aim(body, STRING.reach+STRING.lunge)
    hero.target = target
    hero.struck = false
    const n = hero.combo+1
    const rel = target ? relOf(body, target.position) : 0
    const d = target ? flat(target.position, body.position) : 1
    const final = lastStand(target)
    const choice = pick({
      d, rel, n, place: hero.hit, speed: body.speed ?? 0, state: target?.state,
      shield: !!target?.shield && !behindOf(target), glanced: !!target && hero.glanced === target,
      folded: target?.react?.name === 'fold' && now-target.react.t0 < .5,
      final, recent: hero.recent,
    })
    hero.move = choice.move
    hero.side = choice.side
    if (choice.band === 'shield') hero.glanced = null
    hero.recent.push(choice.move)
    if (hero.recent.length > 8) hero.recent.shift()
    const spec = BLOWS[hero.move]
    // The body throws it no faster than it can (moves.js windupFor), so
    // a long blow, or one the body must turn round into, takes a little
    // longer to land.
    const pace = speedOf(n)
    const windup = windupFor(hero.move, n, base.windup, rel, choice.side)
    const heavy = (choice.heavy || crit || final) && choice.band !== 'ground'
    const blow = { windup, live: base.live, recover: base.recover/pace, damage: base.damage, heavy, crit, final }
    hero.blow = blow
    begin('string', blow.windup+blow.live+blow.recover)
    if (target) {
      const to = { x: (target.position.x-body.position.x)/(d || 1), z: (target.position.z-body.position.z)/(d || 1) }
      let travel = d-spec.range
      // Over a shield: on past him, to kick him in the back.
      if (spec.over) travel = d+spec.over
      // The web-pull cross yanks them in first, so the hero steps less.
      if (spec.pull && target.live && target.grounded !== false && travel > .3) {
        const pull = Math.min(spec.pull, travel-.1)
        push(target, { x: -to.x, z: -to.z }, Math.sqrt(2*KNOCK.friction*pull))
        travel -= pull
      }
      if (travel > .05) {
        lunge = { x: to.x*travel, z: to.z*travel,
          time: spec.over ? windup*.8 : d > STRING.reach ? Math.max(STRING.lungeTime, windup*.7) : Math.max(.08, windup+blow.live*.5) }
      }
    }
    // The body (player/brawl.js) plays the same blow with the same limb,
    // timed to land on `contact`, turning from where it faced (`turn`).
    emit({ type: 'swing', n: hero.hit, target, combo: hero.combo, move: hero.move, side: choice.side,
      contact: blow.windup, dir: choice.dir, band: choice.band, tier: choice.tier, turn: rel, crit, final, pace })
    hero.hit++
    hero.presses = 0
    hero.late = false
    // Never two criticals running: a steady beat that happens to match
    // the blows cannot land every one.
    hero.critLast = crit
  }

  // Three evades (research/combat-animation.md §4.4): a side-step along the
  // stick; with no direction, a back-flip away from what is coming; and a
  // vault over a close attacker on a perfect dodge, or over any charge.
  function dodge(body, input) {
    let dx = input.x ?? 0, dz = input.z ?? 0
    const steered = !!(dx || dz)
    const threat = foes.filter(f => f.live && f.state === 'windup').sort((a, b) => a.timer-b.timer)[0]
    const window = DODGE.perfect*scale.window
    const perfect = foes.some(f => f.live && f.state === 'windup' && dodgeable(f.attack) &&
      f.timer <= window && f.distance <= f.attack.reach*1.3)
    hero.perfect = perfect
    let style = 'side', distance = DODGE.distance, time = DODGE.time, guard = DODGE.guard
    const near = threat && flat(threat.position, body.position)
    if (threat && threat.kind === 'melee' && !threat.traits.flying &&
        (threat.attack?.dash || perfect && near < DODGE.vault.close)) {
      // Over their head to their back.
      style = 'vault'
      const d = near || 1
      dx = (threat.position.x-body.position.x)/d; dz = (threat.position.z-body.position.z)/d
      distance = d+DODGE.vault.beyond
      time = guard = DODGE.vault.time
    } else if (!steered) {
      style = 'back'
      if (threat) {
        const d = near || 1
        dx = (body.position.x-threat.position.x)/d; dz = (body.position.z-threat.position.z)/d
      } else { dx = -body.facing.x; dz = -body.facing.z }
      distance = DODGE.back.distance; time = DODGE.back.time; guard = DODGE.back.guard
    }
    const length = Math.hypot(dx, dz) || 1
    lunge = { x: dx/length*distance, z: dz/length*distance, time }
    begin('dodge', time)
    hero.guard = perfect ? Math.max(time, DODGE.time) : guard
    hero.dodgeStyle = style
    hero.hit = 0
    if (perfect) {
      hero.slow = DODGE.slowTime+DODGE.slowEase
      gain(.15)
    }
    emit({ type: perfect ? 'perfect' : 'dodge', style, dir: { x: dx/length, z: dz/length }, time })
    director.heard('dodge', foes, now, body.airborne)
    // A gunman's shot slipped at the last moment is answered with a web
    // to his hands on the way past (combat-web-gadgets.md §7.3).
    if (perfect && threat?.kind === 'ranged' && webbable(threat) && hero.webs > 0) {
      hero.webs--
      threat.webs++
      emit({ type: 'countershot', foe: threat, turn: relOf(body, threat.position), left: hero.webs })
      if (threat.armed && threat.webs >= 2) {
        threat.armed = false
        threat.kind = 'melee'
        threat.turn = false
        emit({ type: 'disarm', foe: threat })
      }
    }
  }

  function parry(body) {
    const window = PARRY.window*scale.window
    const foe = foes.filter(f => f.live && f.state === 'windup' && parryable(f.attack) &&
      f.timer <= window && (f.distance <= f.attack.reach*1.3 || f.kind === 'ranged'))
      .sort((a, b) => a.timer-b.timer)[0]
    if (!foe) {
      begin('whiff', PARRY.whiff)
      emit({ type: 'whiff' })
      return
    }
    begin('parry', PARRY.recover)
    gain(.2)
    hold(HOLD.parry, foe)
    if (foe.kind === 'ranged') {
      enter(foe, 'recover', .8)
      emit({ type: 'deflect', foe })
      return
    }
    enter(foe, 'stagger', foe.attack?.stun ?? PARRY.stagger)
    foe.reeled = 0
    foe.turn = false
    emit({ type: 'parry', foe, turn: relOf(body, foe.position) })
  }

  function web(body) {
    if (hero.webs <= 0) { emit({ type: 'empty' }); return }
    const foe = aim(body, WEB.strikeRange)
    hero.webs--
    begin('shoot', .18)
    emit({ type: 'shot', foe, left: hero.webs, turn: foe ? relOf(body, foe.position) : 0 })
    if (!foe) return
    director.heard('web', foes, now, body.airborne)
    if (!webbable(foe)) { emit({ type: 'glance', foe, why: 'webproof' }); return }
    foe.webs++
    if (foe.shield && foe.webs >= 2) {
      foe.shield = false
      foe.webs = 0
      enter(foe, 'stagger', 1.2)
      emit({ type: 'unshield', foe })
      return
    }
    if (foe.armed && foe.kind === 'ranged') {
      foe.armed = false
      foe.kind = 'melee'
      foe.turn = false
      enter(foe, 'flinch', .5)
      emit({ type: 'disarm', foe })
      return
    }
    if (foe.traits.flying && !foe.grounded) {
      foe.grounded = true
      enter(foe, 'down', 2.5)
      emit({ type: 'grounded', foe })
      return
    }
    if (foe.webs >= wrapAt(foe)) {
      foe.webs = 0
      foe.turn = false
      enter(foe, 'webbed', WEB.held)
      emit({ type: 'wrapped', foe })
    }
  }

  // Web held: one verb by what the target is doing (combat-web-gadgets.md
  // §7.2). Each costs a shot.
  function webHold(body) {
    if (hero.webs <= 0) { emit({ type: 'empty' }); return }
    const foe = aim(body, WEB.yankRange)
    if (!foe) return web(body)
    hero.webs--
    hero.target = foe
    const d = flat(foe.position, body.position) || 1
    const turn = relOf(body, foe.position)
    const to = { x: (foe.position.x-body.position.x)/d, z: (foe.position.z-body.position.z)/d }
    director.heard('web', foes, now, body.airborne)
    // The line leaves the wrist like any shot (its sound, its web count);
    // the verb says what it then does.
    emit({ type: 'shot', foe, left: hero.webs, turn, held: true })
    const say = (verb, more = {}) => emit({ type: 'webhold', verb, foe, turn, left: hero.webs, ...more })
    if (!webbable(foe)) {
      begin('webhold', .3)
      say('shot')
      emit({ type: 'glance', foe, why: 'webproof' })
      return
    }
    hero.idle = 0
    if (foe.armed && foe.kind === 'ranged') {
      // The gun yanked out of his hands; he stumbles in after it.
      foe.armed = false
      foe.kind = 'melee'
      foe.turn = false
      enter(foe, 'flinch', .7)
      push(foe, { x: -to.x, z: -to.z }, 3)
      begin('webhold', .35)
      say('disarm')
      emit({ type: 'disarm', foe })
      return
    }
    if (foe.traits.flying && !foe.grounded) {
      foe.grounded = true
      enter(foe, 'down', 2.5)
      begin('webhold', .35)
      say('yankdown')
      emit({ type: 'grounded', foe })
      return
    }
    if (foe.type.menace) {
      // Too heavy to move: the line only checks him.
      enter(foe, 'flinch', .3)
      begin('webhold', .3)
      say('shot')
      emit({ type: 'glance', foe, why: 'heavy' })
      return
    }
    if (foe.state === 'down' && d <= STRING.reach+1.5) {
      // A man only just put down is tied first, a line across him. With
      // two on him, or once he has been beaten on the floor, the next hold
      // pins him out of the fight, for a second shot: the web alone is
      // slow, the fists and the web together quick.
      const pounded = now-(foe.pounded ?? -1e9) < WEB.pounded
      if (!(foe.webs >= WEB.pinAt || pounded) || hero.webs < 1) {
        foe.webs++
        begin('webhold', .3)
        say('tie')
        return
      }
      hero.webs--
      foe.webs = 0
      begin('webhold', .45)
      hold(HOLD.finisher, foe)
      say('pin')
      foe.health -= WEB.pin
      hero.combo++
      gain(FOCUS.perHit)
      foe.react = { name: 'snap', t0: now, dir: to, side: 1, part: 'body', kind: 'webpin' }
      if (foe.health <= 0 || !foe.type.finisherShare) beat(foe)
      else foe.timer = Math.max(foe.timer, 1.5)
      return
    }
    // Wrapped, or reeling from a parry or a beating, but not from the
    // pull's own stagger: a line cannot reel a man in and throw him too.
    const reeling = foe.state === 'stagger' && !(foe.reeled > now)
    if ((foe.state === 'webbed' || reeling) && d <= STRING.reach+1) {
      // Swung round and thrown into whoever is nearest.
      const into = foes.filter(f => f.live && f !== foe && flat(f.position, foe.position) < WEB.throwReach)
        .sort((a, b) => flat(a.position, foe.position)-flat(b.position, foe.position))[0]
      const at = into ?? { position: { x: body.position.x+to.x*4, z: body.position.z+to.z*4 } }
      const g = flat(at.position, foe.position) || 1
      const dir = { x: (at.position.x-foe.position.x)/g, z: (at.position.z-foe.position.z)/g }
      begin('webhold', .55)
      say('throw', { into })
      hero.combo += into ? 2 : 1
      gain(FOCUS.perHit*2)
      foe.health -= 2
      foe.react = { name: 'fly', t0: now, dir, side: 1, part: 'body', kind: 'spinthrow' }
      push(foe, dir, WEB.throwSpeed, 3)
      if (foe.health <= 0) beat(foe)
      else enter(foe, 'down', 2)
      if (into) {
        into.health -= 1
        into.react = { name: 'fly', t0: now, dir, side: 1, part: 'body', kind: 'spinthrow' }
        push(into, dir, 5, 2)
        if (into.health <= 0) beat(into)
        else { enter(into, 'down', 1.6); into.turn = false }
      }
      return
    }
    if (d > STRING.reach) {
      // Reeled in to a fist (the fight carries him in; heroTick lands it).
      const travel = Math.max(0, d-WEB.pullTo)
      hero.reel = { foe, x: -to.x*travel, z: -to.z*travel, time: WEB.pullTime }
      enter(foe, 'stagger', WEB.pullTime+WEB.pullStun)
      foe.reeled = now+WEB.pullTime+WEB.pullStun
      foe.turn = false
      hero.move = 'pullpunch'
      hero.side = -1
      hero.hit = 1
      hero.struck = false
      hero.blow = { windup: WEB.pullTime, live: .06, recover: .2, damage: 1, heavy: false }
      begin('string', WEB.pullTime+.26)
      say('pull', { contact: WEB.pullTime })
      return
    }
    // In reach: the legs yanked out from under him, the line left on him.
    enter(foe, 'down', WEB.yankDown)
    foe.webs++
    foe.turn = false
    push(foe, { x: -to.x, z: -to.z }, 2)
    foe.react = { name: 'snap', t0: now, dir: to, side: 1, part: 'legs', kind: 'yank' }
    hero.combo++
    gain(FOCUS.perHit)
    begin('webhold', .4)
    say('yank')
  }

  function zip(body, range = WEB.strikeRange) {
    const foe = aim(body, range)
    if (!foe) return false
    const d = flat(foe.position, body.position)
    const travel = Math.max(0, d-STRING.reach*.7)
    lunge = { x: (foe.position.x-body.position.x)/d*travel, z: (foe.position.z-body.position.z)/d*travel,
      y: Math.max(0, foe.position.y-body.position.y), time: WEB.strikeTime }
    hero.target = foe
    hero.hit = 0
    begin('zip', WEB.strikeTime)
    emit({ type: 'zip', foe, turn: relOf(body, foe.position), contact: WEB.strikeTime })
    director.heard('strike', foes, now, body.airborne)
    return true
  }

  function launch(body) {
    const foe = aim(body, STRING.reach+.5)
    if (!foe || foe.traits.grounded) return false
    enter(foe, 'air', 0)
    foe.turn = false
    foe.lift = Math.sqrt(2*GRAVITY*LAUNCH.rise)
    foe.float = LAUNCH.float
    hero.target = foe
    hero.hit = 0
    hero.float = LAUNCH.float
    lunge = { x: 0, z: 0, y: LAUNCH.rise, time: .3 }
    begin('launch', .35)
    hold(HOLD.launch, foe)
    emit({ type: 'launch', foe, turn: relOf(body, foe.position) })
    director.heard('launch', foes, now, true)
    return true
  }

  function finish(body) {
    if (hero.focus < FOCUS.finisher) return
    const foe = aim(body, STRING.reach+STRING.lunge)
    if (!foe) return
    hero.focus -= FOCUS.finisher
    const turn = relOf(body, foe.position)
    const move = finisherFor({ state: foe.state, dir: dirOf(turn), air: !!body.airborne })
    hero.target = foe
    begin('finisher', FOCUS.finisherTime)
    emit({ type: 'finisher', foe, move, state: foe.state, turn })
    director.heard('finisher', foes, now, body.airborne)
    lay(foe, move, FINISHERS[move], FOCUS.finisherTime, foe.type.finisherShare ?? 0, 2)
  }

  // A finisher's blows land on the body's beats (moves.js FINISHERS), not
  // all at once as it starts: he is held where he stands, floats or lies,
  // each blow rocks him, and the last puts him down (a big one loses his
  // share and is floored). Held between them, he cannot answer back.
  // Each blow's hit carries its beat (`beat`, the body's contact time) so
  // the body can hold the blow that landed.
  function lay(foe, move, beats, time, share, down) {
    if (foe.state !== 'air' && foe.state !== 'down') enter(foe, 'stagger', time)
    foe.turn = false
    foe.held = Math.max(foe.held, 2)
    finishing = { foe, move, beats, time, share, down, next: 0 }
  }
  function finishBeat() {
    const f = finishing, foe = f.foe
    // A whisker early: the clock is a sum of sixtieths, and a beat on a
    // frame's mark should land on that frame, not the next.
    const age = f.time-hero.timer+1e-6
    while (f.next < f.beats.length && age >= f.beats[f.next].t) {
      const b = f.beats[f.next++], last = f.next === f.beats.length
      if (!foe.live) continue
      const d = flat(foe.position, hero.position) || 1
      const dir = { x: (foe.position.x-hero.position.x)/d, z: (foe.position.z-hero.position.z)/d }
      const side = f.next % 2 ? 1 : -1, air = foe.state === 'air', ground = foe.state === 'down'
      const turn = relOf({ position: hero.position }, foe.position)
      if (!last) {
        foe.react = { name: b.react, t0: now, dir, side, part: b.part, kind: b.kind }
        hold(HOLD.light, foe)
        emit({ type: 'hit', foe, n: hero.hit, combo: hero.combo, heavy: false, air, damage: 0, dir, part: b.part,
          kind: b.kind, side, push: 0, react: b.react, stop: HOLD.light, crit: false, final: false, ground, turn, finisher: f.move, beat: b.t })
        continue
      }
      foe.held = 0
      const damage = f.share ? foe.most*f.share : foe.health
      foe.health -= damage
      const lethal = foe.health <= 0
      const react = lethal ? 'ko' : b.react
      foe.react = { name: react, t0: now, dir, side, part: b.part, kind: b.kind }
      hold(HOLD.finisher, foe)
      emit({ type: 'hit', foe, n: hero.hit, combo: hero.combo, heavy: true, air, damage, dir, part: b.part,
        kind: b.kind, side, push: lethal ? KNOCK.heavy : 0, react, stop: HOLD.finisher, crit: false, final: false, ground, turn, finisher: f.move, beat: b.t })
      if (air) {
        // Hammered back down to the floor.
        foe.float = 0
        if (lethal) push(foe, dir, 2, -10)
        else { foe.lift = -12; foe.pin = true }
      } else if (lethal && !ground) push(foe, dir, KNOCK.heavy, 2)
      if (lethal) {
        beat(foe)
        warp(over ? 'final' : 'ko', !!over)
      } else if (!air) enter(foe, 'down', f.down)
    }
    if (f.next >= f.beats.length || !foe.live) finishing = null
    else foe.held = Math.max(foe.held, 2)
  }

  // Evade answers every warning, and the attack decides how: one that
  // can be dodged is dodged (a perfect dodge if late); one that can only
  // be parried is parried.
  function evade(body, input) {
    const window = PARRY.window*scale.window
    const parryNow = foes.some(f => f.live && f.state === 'windup' && parryable(f.attack) && !dodgeable(f.attack) &&
      f.timer <= window && (f.distance <= f.attack.reach*1.3 || f.kind === 'ranged'))
    return parryNow ? parry(body) : dodge(body, input)
  }

  // Focus: at x8 and every 8 hits after, a takedown that costs nothing
  // and keeps the chain (Freeflow's special); otherwise a finisher on
  // someone in reach, or a heal when nobody is.
  function focus(body) {
    if (specialReady() && aim(body, STRING.reach+STRING.lunge)) return takedown(body)
    if (hero.focus >= FOCUS.finisher && aim(body, STRING.reach+STRING.lunge)) return finish(body)
    return heal()
  }
  function specialReady() { return hero.combo >= (hero.spent ?? 0)+COMBO.special }
  function takedown(body) {
    const foe = aim(body, STRING.reach+STRING.lunge)
    hero.spent = hero.combo
    hero.target = foe
    hero.idle = 0
    const turn = relOf(body, foe.position)
    const move = takedownFor({ state: foe.state, air: !!body.airborne }, takedowns++)
    begin('finisher', .6)
    emit({ type: 'takedown', foe, move, state: foe.state, turn })
    director.heard('finisher', foes, now, body.airborne)
    // One blow, on the body's contact: a big one takes it as a heavy blow
    // and goes down; anyone else is out.
    lay(foe, move, [{ t: TAKEDOWNS[move], kind: move, part: 'body', react: 'fly' }], .6, (foe.type.finisherShare ?? 0)*.6, 1.6)
  }

  // Strike: zip to an enemy past the string's reach, or swing.
  function attack(body, crit = false) {
    if (!hero.jammed) {
      const range = Math.min(WEB.strikeRange, warpRange(hero.combo))
      const far = aim(body, range)
      if (far && flat(far.position, body.position) > STRING.reach+STRING.lunge && zip(body, range)) return
    }
    return swing(body, crit)
  }

  function heal() {
    // Nothing to spend it on: the press is answered, not swallowed.
    if (hero.focus < 1 || hero.health >= HERO.health) { emit({ type: 'nofocus' }); return }
    hero.focus -= 1
    hero.health = Math.min(HERO.health, hero.health+FOCUS.healPerBar)
    emit({ type: 'heal', health: hero.health })
  }

  // ---- the tick ----

  function step(dt, input = {}, body) {
    events.length = 0
    now += dt
    hero.position = body.position
    if (body.facing) hero.facing = body.facing
    hero.aloft = body.airborne ? hero.aloft+dt : 0
    hero.still = (body.speed ?? 0) < 1 && !body.airborne ? hero.still+dt : 0
    const pressed = {}
    for (const key of presses) {
      pressed[key] = !!input[key] && !before[key]
      before[key] = !!input[key]
    }
    // Web: a tap fires as it is let go, a hold acts once it has been
    // down long enough.
    if (pressed.web) { hero.webDown = 0; hero.webFired = false }
    else if (input.web && hero.webDown !== null) hero.webDown += dt
    if (hero.webDown !== null) {
      if (!input.web) {
        if (!hero.webFired) pressed.webTap = true
        hero.webDown = null
      } else if (!hero.webFired && hero.webDown >= WEB.hold) {
        pressed.webHold = true
        hero.webFired = true
      }
    }
    shift = { x: 0, y: 0, z: 0 }
    const push = Math.hypot(input.x ?? 0, input.z ?? 0)
    hero.steer = push > .3 ? { x: input.x/push, z: input.z/push } : null
    if (over) return result()

    // Slow motion after a perfect dodge, for everyone but the hero.
    let world = 1
    if (hero.slow > 0) {
      hero.slow -= dt
      world = hero.slow > DODGE.slowEase ? DODGE.slow : DODGE.slow+(1-DODGE.slow)*(1-hero.slow/DODGE.slowEase)
    }
    // A blow's slow beat (warp).
    if (hero.warp) {
      world = Math.min(world, hero.warp.scale)
      if ((hero.warp.left -= dt) <= 0) hero.warp = null
    }
    // An enemy reeled in on a line.
    if (hero.reel) {
      const r = hero.reel, t = Math.min(dt, r.time), share = t/Math.max(r.time, dt)
      r.foe.position.x += r.x*share; r.foe.position.z += r.z*share
      r.x -= r.x*share; r.z -= r.z*share
      if ((r.time -= t) <= 0 || !r.foe.live) hero.reel = null
    }

    // Refill webs and let the combo lapse.
    if (hero.webs < WEB.shots && (hero.refill += dt) >= WEB.refill) { hero.webs++; hero.refill = 0 }
    hero.idle += dt
    if (hero.idle > COMBO.idle && hero.combo) { hero.combo = 0; hero.spent = 0; emit({ type: 'lapse' }) }
    hero.guard = Math.max(0, hero.guard-dt)
    hero.shaken = Math.max(0, (hero.shaken ?? 0)-dt)
    hero.jammed = Math.max(0, hero.jammed-dt)
    hero.float = Math.max(0, hero.float-dt)
    hero.holding = input.attack ? hero.holding+dt : 0

    // A press during hit-stop waits for it to end, rather than being lost.
    if (hero.held > 0) {
      hero.held--
      for (const k in pressed) if (pressed[k]) hero.buffer[k] = true
    } else {
      for (const k in hero.buffer) pressed[k] = true
      hero.buffer = {}
      heroTick(dt, input, pressed, body)
    }

    // The danger sense: a tick as each attack's last moment opens.
    const spots = placements(foes, body.position)
    for (const f of foes) {
      const was = f.state === 'windup' ? f.timer : null
      stepFoe(f, dt*world, hero, tactics.spot(f, body.position) ?? spots.get(f), fight)
      if (was !== null && f.state === 'windup' && f.attack.tier !== 0) {
        const edge = (f.attack.tier === TIER.parry ? PARRY.window : DODGE.perfect)*scale.window
        if (was > edge && f.timer <= edge) emit({ type: 'window', foe: f, tier: f.attack.tier })
      }
      f.seen = body.sees ? +body.sees(f.position) : 1
    }
    director.step(dt*world, foes, body.position, now)
    tactics.step(dt*world, foes, body, director, fight)
    return result(world)
  }

  function heroTick(dt, input, pressed, body) {
    hero.timer -= dt
    const busy = hero.state !== 'ready'
    // Lunges, dodges and zips move the hero over their time.
    if (lunge) {
      const t = Math.min(dt, lunge.time)
      const share = t/Math.max(lunge.time, dt)
      shift = { x: lunge.x*share, y: (lunge.y ?? 0)*share, z: lunge.z*share }
      lunge.x -= shift.x; lunge.z -= shift.z
      if (lunge.y) lunge.y -= shift.y
      lunge.time -= t
      if (lunge.time <= 0) lunge = null
    }

    if (finishing) {
      if (hero.state === 'finisher') finishBeat()
      else {
        // Knocked out of it: he is let go.
        const foe = finishing.foe
        if (foe.live && foe.state === 'stagger') foe.timer = Math.min(foe.timer, .4)
        finishing = null
      }
    }
    if (hero.state === 'string') {
      const blow = hero.blow
      const elapsed = blow.windup+blow.live+blow.recover-hero.timer
      if (!hero.struck && elapsed >= blow.windup) {
        hero.struck = true
        const target = hero.target
        if (target?.live && flat(target.position, body.position) <= STRING.reach+.6 &&
            Math.abs(target.position.y-body.position.y) < 2.5) {
          strike(target, blow.damage, { air: target.state === 'air', heavy: !!blow.heavy, crit: !!blow.crit, final: !!blow.final })
        } else {
          emit({ type: 'miss' })
          if (hero.combo) { hero.combo = 0; hero.spent = 0; emit({ type: 'lapse', why: 'miss' }) }
        }
      }
      if (pressed.attack) {
        // One press, in the last moment of the whole blow: the next lands
        // as a critical.
        hero.presses++
        if (hero.timer <= (blow.windup+blow.live+blow.recover)*CRITICAL.late) hero.late = true
        if (hero.timer < STRING.buffer) hero.queued = true
      }
      // Hold the button through the first blow for a launcher.
      if (hero.hit === 1 && hero.holding >= LAUNCH.hold && !hero.struck && launch(body)) return
    }
    if (hero.state === 'zip' && hero.timer <= 0) {
      const foe = hero.target
      if (foe?.traits.flying && !foe.grounded) {
        foe.grounded = true
        enter(foe, 'down', 2.5)
        emit({ type: 'grounded', foe })
      }
      hero.blow = STRING.hits[0]
      hero.hit = 1
      hero.move = 'flykick'
      if (foe?.live) strike(foe, 1)
      begin('string', STRING.hits[0].recover)
      hero.struck = true
      return
    }
    if (busy && hero.timer > 0) {
      // Evade cuts any blow short, its windup included, a web move, or
      // the end of a flinch (a knockdown only as he gets up).
      // The finisher's two buttons, a beat apart: the second lands while
      // the first has only just begun.
      if (chord(pressed, input) && !hero.jammed && (hero.state === 'dodge' || hero.state === 'zip' || hero.state === 'string') &&
          (specialReady() || hero.focus >= FOCUS.finisher) && aim(body, STRING.reach+STRING.lunge+WEB.strikeRange)) {
        hero.queued = false
        lunge = null
        return focus(body)
      }
      if ((pressed.dodge || pressed.parry) && (hero.state === 'string' || hero.state === 'webhold' ||
          hero.state === 'flinch' && hero.timer <= hero.cancel)) {
        hero.queued = false
        hero.reel = null
        return pressed.parry ? parry(body) : evade(body, input)
      }
      // Web Strike out of a landed blow: on to the next one.
      if (pressed.strike && !hero.jammed && hero.state === 'string' && hero.struck) {
        const next = aim(body, WEB.strikeRange)
        if (next && next !== hero.target && zip(body, WEB.strikeRange)) { hero.queued = false; return }
      }
      // Focus cuts short the end of a blow that has landed, so a takedown
      // flows straight out of the chain.
      if (pressed.finisher && !hero.jammed && hero.state === 'string' && hero.struck &&
          (specialReady() || hero.focus >= FOCUS.finisher) && aim(body, STRING.reach+STRING.lunge)) {
        hero.queued = false
        return focus(body)
      }
      return
    }
    if (hero.state === 'string' && hero.queued) {
      hero.queued = false
      return swing(body, hero.presses === 1 && hero.late && !hero.critLast)
    }
    if (busy) {
      if (hero.state === 'string') {
        if (hero.hit >= STRING.hits.length) hero.hit = 0
        hero.readyAt = now
      }
      hero.state = 'ready'
    }

    // Ready: read the buttons, most urgent first. Web Strike and Evade
    // pressed together are the finisher, as in the open-city games.
    if (chord(pressed, input) && !hero.jammed) return focus(body)
    if (pressed.dodge) return evade(body, input)
    if (pressed.parry) return parry(body)
    if (pressed.finisher && !hero.jammed) return focus(body)
    if (pressed.webHold) return webHold(body)
    if (pressed.webTap) return web(body)
    // Web Strike: zip to the enemy in front and kick, from any distance in
    // the line's reach; with nobody there, it says so.
    if (pressed.strike) {
      if (!hero.jammed && zip(body, WEB.strikeRange)) return
      emit({ type: 'nostrike' })
      return
    }
    if (pressed.attack) {
      // Just after a blow ends, with no press during it: in rhythm.
      const crit = hero.combo > 0 && hero.presses === 0 && now-hero.readyAt <= CRITICAL.grace && !hero.critLast
      return attack(body, crit)
    }
    if (hero.holding >= LAUNCH.hold && input.attack && launch(body)) return
  }

  function result(world = 1) {
    return {
      shift, scale: world, events: [...events], over,
      float: hero.float > 0 ? LAUNCH.gravity : 1,
      // While a move plays the fight steers the hero, not the stick.
      lock: hero.state !== 'ready' && hero.state !== 'shoot',
    }
  }

  // Start a foe's windup now (tactics.js: a pincer swings on a shared lead).
  // A pair is answered by one Evade, so neither blow may be parry-only.
  function swingNow(foe, lead) {
    if (!foe.attack) return
    const attack = lead !== undefined && foe.attack.tier === TIER.parry ? { ...foe.attack, tier: TIER.any } : foe.attack
    windup(foe, attack, fight, lead)
  }

  const fight = {
    start, step, contact, explode, emit, scale, foes, hero, director, swingNow,
    random: rand,
    get over() { return over },
    get now() { return now },
  }
  return fight
}
