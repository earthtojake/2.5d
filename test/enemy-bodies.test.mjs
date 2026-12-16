import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3, Matrix4 } from 'three'
import * as R from '../src/game/street/react.js'
import { LOOKS, streetFigures, animate } from '../src/game/street/figures.js'
import { visibility } from '../src/world/sidewalk/routes.js'
import { ROSTER } from '../src/game/combat/roster.js'
import { BLOWS } from '../src/game/combat/moves.js'
import { createFoe, stepFoe } from '../src/game/combat/foe.js'
import { createFight } from '../src/game/combat/fight.js'
import { pose } from '../src/world/sidewalk/pose.js'
import { cast } from '../src/world/sidewalk/wardrobe.js'

// The joints the pedestrian renderer draws for a fighter in pose `c`, in
// the figure's own frame (it faces +z, its lead side is +x).
const hipY = .981, ankleY = .091, wristY = .809
function joints(c, a = {}) {
  a = { design: 11, role: 'wait', scale: 1, side: 1, phase: 0, seed: 3, stride: 1.25, aside: 0, glance: 0,
    x: 0, y: 0, z: 0, yaw: 0, fight: { state: 'guard', k: 1, hand: 1 }, react: c, ...a }
  let bones = null
  const before = a.afterPose
  a.afterPose = (a2, t, b, feet) => { before?.(a2, t, b, feet); bones = b.map(m => m.clone()) }
  const buffer = new Float32Array(16*12)
  pose(a, 1, buffer, 0)
  a.afterPose = before
  const d = cast[a.design]
  const at = (i, x, y, z = 0) => new Vector3(x, y, z).applyMatrix4(bones[i])
  return {
    buffer, bones, head: at(2, 0, 1.64), hips: at(0, 0, hipY), shoulder: at(1, 0, 1.414),
    ankles: [at(4, d.hip, ankleY), at(7, -d.hip, ankleY)],
    fists: [at(11, d.shoulder, wristY-.09), at(14, -d.shoulder, wristY-.09)],
    elbows: [at(9, d.shoulder, 1.09), at(12, -d.shoulder, 1.09)],
    luggage: bones[15].determinant(),
  }
}

test('every attack in the roster has a wind-up and a blow of its own', () => {
  const names = new Set(['swing'])
  for (const type of Object.values(ROSTER)) for (const a of type.attacks) names.add(a.name)
  for (const name of names) {
    assert.ok(R.ATTACK_STYLE[name], name+' has a look')
    // Drawn back, then driven out: the striking fist goes somewhere.
    const drawn = joints(R.windup(1, .5, 1, name)), hit = joints(R.strike(.04, 1, name))
    const moved = Math.max(...[0, 1].map(i => drawn.fists[i].distanceTo(hit.fists[i])))
    assert.ok(moved > .15, name+' moves a hand into the blow: '+moved.toFixed(2))
  }
})

test('every blow the hero lands has a reaction to play', () => {
  for (const [kind, blow] of Object.entries(BLOWS)) {
    const style = R.styleOf({ name: blow.react, kind, part: blow.part })
    assert.ok(style && R.LENGTH[style] > 0, kind+' reacts')
    for (const age of [0, .05, .15, .4]) {
      const c = R.reaction(style, age, 1, R.still(), { back: .6, lat: .8 })
      assert.ok(joints(c).buffer.every(Number.isFinite), kind+' poses at '+age)
    }
  }
})

test('the knocked out fall the way the blow pushed them', () => {
  const lie = turn => joints(R.knockedOut(3, { style: 'topple', turn })).head
  assert.ok(lie({ back: 1, lat: 0 }).z < -1, 'hit from the front: on their back, head behind')
  assert.ok(lie({ back: -1, lat: 0 }).z > 1, 'hit from behind: on their face, head ahead')
  assert.ok(lie({ back: 0, lat: 1 }).x > 1, 'hit from the side: over to +x')
  assert.ok(lie({ back: 0, lat: -1 }).x < -1, 'and to -x')
  // A gut punch folds them forward onto their knees and face.
  assert.ok(joints(R.knockedOut(3, { style: 'crumple', turn: { back: 1, lat: 0 } })).head.z > 1)
})

test('every way down lies on the street, not in it, and gets back up', () => {
  for (const style of ['topple', 'fly', 'spin', 'crumple', 'swept']) for (const turn of [{ back: 1, lat: 0 }, { back: -1, lat: 0 }, { back: 0, lat: 1 }, { back: .2, lat: -1 }]) {
    for (const variant of [0, 1, 2]) {
      const j = joints(R.knockedOut(4, { style, turn, variant }))
      assert.ok(j.head.y > .03 && j.head.y < .45, style+' lies with the head on the street: '+j.head.y.toFixed(2))
      assert.ok(j.hips.y > .05 && j.hips.y < .4, style+' hips down')
      for (const f of j.fists) assert.ok(f.y > -.02, style+' hands not under the street')
      for (const e of j.elbows) assert.ok(e.y > 0, style+' elbows not under the street')
    }
    for (const heavy of [false, true]) {
      const rise = heavy ? R.RISE_HEAVY : R.GETUP
      let low = 9
      for (let left = rise; left >= 0; left -= rise/10) {
        const j = joints(R.knockedDown(1+rise-left, left, { style, turn: { back: 1, lat: .3 }, heavy }))
        low = Math.min(low, j.head.y)
        assert.ok(j.buffer.every(Number.isFinite))
      }
      const up = joints(R.knockedDown(1+rise, 0, { style, heavy }))
      assert.ok(low < .5 && up.head.y > 1.55, style+(heavy ? ' heavy' : '')+' gets up: '+up.head.y.toFixed(2))
    }
  }
})

test('a body beaten in the air comes down', () => {
  const foe = createFoe(0, 'scrapper', { x: 0, y: 0, z: 0 }, 1)
  // Juggled up, then finished there (fight.js puts the beaten 'out').
  foe.state = 'out'; foe.rise = 2.2; foe.position.y = 2.2; foe.live = false
  for (let i = 0; i < 180; i++) stepFoe(foe, 1/60, null, null, { explode() {} })
  assert.ok(Math.abs(foe.position.y-foe.ground) < 1e-6, 'back on the street: '+foe.position.y)
})

test('a gunman aims down the gun line and the gun kicks', () => {
  for (const hand of [1, -1]) {
    const c = R.aim(R.still(), hand, 0, 0, 1), aimed = joints(c)
    for (const f of aimed.fists) {
      assert.ok(f.z > .45, 'arms out toward the target: '+f.z.toFixed(2))
      assert.ok(Math.abs(f.y-aimed.shoulder.y) < .12, 'at shoulder height')
    }
    // Bladed to the gun side, the gun itself still straight down the line.
    assert.ok(c.chest[1]*hand > .15, 'shoulders bladed')
    assert.ok(Math.abs(aimed.fists[0].x+aimed.fists[1].x)/2 < .06, 'the gun on the line')
    const kicked = joints(R.recoil(R.aim(R.still(), hand, 0, 0, 1), .03))
    for (let i = 0; i < 2; i++) assert.ok(kicked.fists[i].y > aimed.fists[i].y+.03, 'the kick lifts the gun')
    // Aiming up: the hands follow.
    const up = joints(R.aim(R.still(), hand, .5, 0, 1))
    assert.ok(up.fists[0].y > aimed.fists[0].y+.15, 'aims up')
  }
})

test('fighters carry nothing and wear nothing that holds a prop', () => {
  for (const pool of Object.values(LOOKS)) for (const design of pool) {
    assert.equal(cast[design].prop ?? 'none', 'none', 'design '+design)
    assert.ok(Math.abs(joints(R.still(), { design }).luggage) < 1e-9, 'luggage folded away on '+design)
  }
})

// A real fight drawn every frame: nothing vanishes, nothing goes through
// the street, nothing jumps, and bodies fall no faster than gravity.
test('in a real fight every figure stays whole and moves smoothly', () => {
  const fight = createFight({ seed: 4 })
  fight.start([['scrapper', 3], ['spotter', 1], ['breaker', 1], ['bulwark', 1], ['hound', 1]], { x: 0, y: 0, z: 0 }, { spread: 6 })
  const ctx = {}
  streetFigures(ctx, { fight, incident: null })
  const body = { position: { x: 0, y: 0, z: 0 }, facing: { x: 0, z: 1 }, airborne: false, speed: 0 }
  const last = new Map(), world = new Matrix4(), v = new Vector3()
  let t = 0, frames = 0, worst = 0, fallen = 0
  for (let i = 0; i < 60*60 && !fight.over; i++) {
    t += 1/60
    const near = fight.foes.filter(f => f.live).sort((a, b) =>
      Math.hypot(a.position.x-body.position.x, a.position.z-body.position.z)-Math.hypot(b.position.x-body.position.x, b.position.z-body.position.z))[0]
    if (near) {
      const d = Math.hypot(near.position.x-body.position.x, near.position.z-body.position.z) || 1
      body.facing = { x: (near.position.x-body.position.x)/d, z: (near.position.z-body.position.z)/d }
    }
    fight.hero.health = 100
    const out = fight.step(1/60, i > 60 ? { attack: i % 9 === 0, web: i % 53 === 0, dodge: i % 71 === 0 } : {}, body)
    body.position.x += out.shift.x; body.position.z += out.shift.z
    const visible = []
    for (const visit of ctx.sidewalkGuests) visit(t, 1/60, { position: { x: 0, y: 3, z: -6 } }, body.position, visible)
    const seen = new Set(visible.map(a => a.foe).filter(Boolean))
    for (const f of fight.foes) if (!f.gone && f.live) assert.ok(seen.has(f), f.name+' is drawn')
    for (const a of visible) {
      if (!a.foe) continue
      frames++
      const j = joints(a.react, a)
      assert.ok(j.buffer.every(Number.isFinite), 'finite')
      world.makeRotationY(a.yaw).scale(v.set(a.scale, a.scale, a.scale)).setPosition(a.x, a.y, a.z)
      const head = j.head.clone().applyMatrix4(world), hips = j.hips.clone().applyMatrix4(world)
      assert.ok(Math.min(head.y-.1, hips.y-.08) > (a.ground ?? 0)-.04, a.foe.name+' '+a.foe.state+' above the street')
      const prev = last.get(a)
      if (prev && a.alpha > .3) {
        const root = Math.hypot(a.x-prev.x, a.y-prev.y, a.z-prev.z)
        worst = Math.max(worst, head.distanceTo(prev.head)-root, hips.distanceTo(prev.hips)-root)
        // Visual gravity: the body may not drop faster than it would fall.
        const vy = (a.y-prev.y)*60
        if (prev.vy !== undefined && vy < prev.vy) fallen = Math.max(fallen, (prev.vy-vy)*60)
      }
      last.set(a, { head, hips, x: a.x, y: a.y, z: a.z, vy: (a.y-(prev?.y ?? a.y))*60 })
    }
  }
  assert.ok(frames > 1000, 'a fight was drawn')
  assert.ok(worst < .5, 'no joint jumps more than half a metre in a frame: '+worst.toFixed(2))
  assert.ok(fallen < 9.81*1.6, 'nothing falls faster than gravity: '+fallen.toFixed(1))
})

// Where the gun points, through the real per-frame path (figures.js then
// the pedestrian renderer): the bearing from between the shoulders to
// between the fists, in the world.
function gunLine(hand, hero, ages) {
  const f = { id: hand > 0 ? 1 : 2, state: 'move', timer: .6, position: { x: 0, y: 0, z: 0 }, ground: 0,
    type: { kind: 'ranged', disarm: true }, armed: true, attack: { name: 'burst', rounds: 6 }, react: null, held: 0 }
  const a = { design: 24, role: 'wait', scale: 1, side: hand, phase: 0, seed: 3, stride: 1.25, aside: 0, glance: 0,
    x: 0, y: 0, z: 0, clock: 0, face: 0, solid: true }
  let t = 0
  const run = n => { for (let i = 0; i < n; i++) { t += 1/60; a.clock += 1/60; animate(a, f, t, 1/60, { player: hero, now: t, blast: null }) } }
  const read = () => {
    a.yaw = a.face+a.react.yaw
    const j = joints(a.react, a), world = new Matrix4().makeRotationY(a.yaw).setPosition(a.x, a.y, a.z)
    const sh = j.shoulder.clone().applyMatrix4(world)
    const mid = j.fists[0].clone().add(j.fists[1]).multiplyScalar(.5).applyMatrix4(world)
    const d = mid.sub(sh)
    return { across: Math.atan2(d.x, d.z), up: Math.atan2(d.y, Math.hypot(d.x, d.z)) }
  }
  run(60)
  f.state = 'windup'; f.timer = 0
  run(36)
  const out = [read()]
  f.state = 'strike'
  let at = 0
  for (const age of ages) { run(Math.round((age-at)*60)); at = age; out.push(read()) }
  return out
}

test('a gunman points the gun at the hero, whichever hand and wherever the hero is', () => {
  for (const hand of [1, -1]) for (const off of [0, .5, -.5]) {
    const hero = { x: Math.sin(off)*8, y: 0, z: Math.cos(off)*8 }
    for (const g of gunLine(hand, hero, [.05, .2, .4])) {
      const miss = Math.atan2(Math.sin(g.across-off), Math.cos(g.across-off))
      assert.ok(Math.abs(miss) < .1, 'hand '+hand+' at '+off+': off the hero by '+miss.toFixed(2))
    }
  }
  // Up on a ledge: the gun comes up after him.
  const level = gunLine(1, { x: 0, y: 0, z: 8 }, [])[0], high = gunLine(1, { x: 0, y: 4, z: 8 }, [])[0]
  assert.ok(high.up > level.up+.15, 'aims up: '+level.up.toFixed(2)+' to '+high.up.toFixed(2))
})

test('fighters behind the hero or at his feet are drawn whole, street walkers there still give way', () => {
  const fight = createFight({ seed: 2 })
  fight.start([['scrapper', 2]], { x: 0, y: 0, z: 0 }, { spread: 4 })
  const ctx = {}
  streetFigures(ctx, { fight, incident: null })
  const player = { x: 0, y: 0, z: 0 }, eye = { x: 0, y: 2.2, z: -6 }
  const visible = []
  for (const visit of ctx.sidewalkGuests) visit(1, 1/60, { position: eye }, player, visible)
  const a = visible.find(v => v.foe)
  assert.ok(a?.solid, 'fight figures are marked solid')
  // On the camera line just behind the hero, beside and behind him, and
  // lying at his feet.
  for (const [x, z] of [[0, -1.5], [0, -2.5], [.3, -1], [0, .45], [.5, 0]]) {
    const at = { ...a, x, z, y: 0 }
    assert.ok(visibility(at, eye, player) >= .9, 'fighter at '+x+','+z+' drawn: '+visibility(at, eye, player).toFixed(2))
    const walker = { ...at, solid: undefined, foe: undefined }
    if (z < 0 && x === 0) assert.ok(visibility(walker, eye, player) < .5, 'a walker there still clears the shot')
  }
  // The camera inside one still clears it.
  assert.ok(visibility({ ...a, x: eye.x, z: eye.z, y: 0 }, eye, player) < .2, 'camera inside')
})

test('the web gadgets each put a body down their own way', () => {
  // Legs yanked out: feet first, onto the back, the way it was pulled from.
  const yank = { name: 'snap', kind: 'yank', part: 'legs', dir: { x: 0, z: 1 } }
  assert.equal(R.styleOf(yank), 'sweep')
  assert.equal(R.fallOf(yank), 'swept')
  const turn = { back: 1, lat: 0 }
  const flat = joints(R.knockedOut(3, { style: 'swept', turn }))
  assert.ok(flat.head.z < -.8 && flat.head.y < .45, 'on the back, head behind: '+flat.head.z.toFixed(2))
  // The feet go out in front before the body comes down.
  const early = joints(R.knockedOut(.2, { style: 'swept', turn }))
  assert.ok(early.ankles.some(p => p.z > .15), 'feet kicked out: '+early.ankles.map(p => p.z.toFixed(2)))
  // Pinned where they lie: a jolt.
  assert.equal(R.styleOf({ name: 'snap', kind: 'webpin', part: 'body' }), 'jolt')
  // Swung round and thrown: a whole turn in the air about the hips, then
  // landing just as a plain throw does.
  let turned = 0, last = 0, hips = null, wander = 0
  for (let age = 0; age < .42; age += 1/60) {
    const c = R.knockedOut(age, { style: 'fly', turn, spun: true })
    turned = Math.max(turned, Math.abs(c.yaw))
    const j = joints(c, { yaw: c.yaw })
    const at = j.hips.clone().applyMatrix4(new Matrix4().makeRotationY(c.yaw))
    if (hips && age > .15) wander = Math.max(wander, at.distanceTo(hips))
    hips = at; last = c.yaw
  }
  assert.ok(turned > 3, 'spins: '+turned.toFixed(2))
  assert.ok(wander < .2, 'about the hips, not the feet: '+wander.toFixed(2))
  const a = joints(R.knockedOut(3, { style: 'fly', turn, spun: true })), b = joints(R.knockedOut(3, { style: 'fly', turn }))
  assert.ok(a.head.distanceTo(b.head) < .05, 'lands as a throw does')
  // Through the figures: the one swung round spins, the one it is thrown
  // into is only knocked flying.
  for (const [was, spins] of [['webbed', true], ['move', false]]) {
    const f = { id: 1, state: was, timer: 1, position: { x: 0, y: 0, z: 0 }, ground: 0, type: { kind: 'melee' }, react: null, held: 0, live: true }
    const fig = { design: 11, role: 'wait', scale: 1, side: 1, phase: 0, seed: 3, stride: 1.25, aside: 0, glance: 0, x: 0, y: 0, z: 0, clock: 0, face: 0 }
    let t = 0, most = 0
    for (let i = 0; i < 60; i++) {
      t += 1/60; fig.clock += 1/60
      if (i === 10) { f.state = 'down'; f.react = { name: 'fly', kind: 'spinthrow', part: 'body', t0: t, dir: { x: 1, z: 0 }, side: 1 } }
      animate(fig, f, t, 1/60, { player: { x: 0, y: 0, z: -2 }, now: t, blast: null })
      most = Math.max(most, Math.abs(fig.react.yaw))
    }
    assert.equal(most > 2, spins, was+' then thrown: turned '+most.toFixed(2))
  }
})

test('a spin KO turns the body round without whipping it', () => {
  // Hooked round first, then put away with a spin kick: the fall goes on
  // from where the hook left them.
  const f = { id: 1, state: 'flinch', timer: .5, position: { x: 0, y: 0, z: 0 }, ground: 0, type: { kind: 'melee' },
    react: { name: 'spin', kind: 'hook', part: 'head', t0: 0, dir: { x: 0, z: 1 }, side: 1 }, held: 0, live: true }
  const a = { design: 11, role: 'wait', scale: 1, side: 1, phase: 0, seed: 3, stride: 1.25, aside: 0, glance: 0,
    x: 0, y: 0, z: 0, clock: 0, face: Math.PI, solid: true }
  const hero = { x: 0, y: 0, z: 1 }
  let t = 0, prev = null, worst = 0, spin = 0
  for (let i = 0; i < 150; i++) {
    t += 1/60; a.clock += 1/60
    if (i === 15) {
      f.state = 'out'; f.live = false
      f.react = { name: 'spin', kind: 'roundhouse', part: 'head', t0: t, dir: { x: 0, z: 1 }, side: 1 }
    }
    animate(a, f, t, 1/60, { player: hero, now: t, blast: null })
    a.yaw = a.face+a.react.yaw
    const j = joints(a.react, a)
    const head = j.head.applyMatrix4(new Matrix4().makeRotationY(a.yaw))
    if (prev && i > 15) {
      worst = Math.max(worst, head.distanceTo(prev.head))
      spin = Math.max(spin, Math.abs(Math.atan2(Math.sin(a.yaw-prev.yaw), Math.cos(a.yaw-prev.yaw))))
    }
    prev = { head, yaw: a.yaw }
  }
  assert.ok(worst < .25, 'the head moves at most a quarter metre a frame: '+worst.toFixed(2))
  assert.ok(spin < .2, 'the body turns at most .2 rad a frame: '+spin.toFixed(2))
})

// One blow put through the figures exactly as a fight draws it, every
// frame for 3.5 s: how far the body had to be lifted clear of the street
// after posing (figures.js tip), and how far the head went in a frame.
function downed(kind, dir, state, { heavy = false, before = 'move', floor = 1.8 } = {}) {
  const blow = BLOWS[kind] ?? { react: kind === 'spinthrow' ? 'fly' : 'snap', part: 'body' }
  const f = { id: 1, state: before, timer: 1.8, position: { x: 0, y: 0, z: 0 }, ground: 0,
    type: { kind: 'melee', menace: heavy }, react: null, held: 0, live: true }
  const fight = { foes: [f], now: 0 }, ctx = {}
  streetFigures(ctx, { fight, incident: null })
  const worst = { lift: 0, liftAt: 0, step: 0, stepAt: 0 }
  let t = 0, prev = null
  for (let i = 0; i < 60*3.5; i++) {
    t += 1/60; fight.now = t
    if (i === 10) {
      f.state = state; f.live = state !== 'out'; f.timer = state === 'down' ? floor : 0
      f.react = { name: blow.react ?? 'snap', kind, part: blow.part ?? 'head', t0: t, dir, side: 1 }
    }
    if (state === 'down' && i > 10) { f.timer = Math.max(0, f.timer-1/60); if (f.timer <= 0) f.state = 'move' }
    const visible = []
    for (const visit of ctx.sidewalkGuests) visit(t, 1/60, { position: { x: 0, y: 3, z: -6 } }, { x: 0, y: 0, z: -1.5 }, visible)
    const a = visible[0]
    if (!a || i < 11) continue
    let raw = 0, tipped = 0, head = null
    pose({ ...a, afterPose: (x, tt, b) => { raw = b[0].elements[13] } }, 1, null, 0)
    pose({ ...a, afterPose: (x, tt, b, feet) => { a.afterPose(x, tt, b, feet); tipped = b[0].elements[13]; head = new Vector3(0, 1.64, 0).applyMatrix4(b[2]) } }, 1, null, 0)
    head.applyMatrix4(new Matrix4().makeRotationY(a.yaw)).add(new Vector3(a.x, a.y, a.z))
    const age = a.clock-a.since
    if (tipped-raw > worst.lift) { worst.lift = tipped-raw; worst.liftAt = age }
    if (prev && head.distanceTo(prev) > worst.step) { worst.step = head.distanceTo(prev); worst.stepAt = age }
    prev = head
  }
  return worst
}

test('every body lands on the street itself, never lifted onto it, and never jumps', () => {
  const kinds = [...Object.keys(BLOWS), 'yank', 'spinthrow', 'webpin']
  const dirs = { front: { x: 0, z: 1 }, back: { x: 0, z: -1 }, side: { x: 1, z: 0 } }
  for (const heavy of [false, true]) for (const state of ['out', 'down']) for (const kind of kinds) for (const [name, dir] of Object.entries(dirs)) {
    const what = `${heavy ? 'heavy ' : ''}${kind} from the ${name}, ${state}`
    const w = downed(kind, dir, state, { heavy })
    // A body bent through the street gets hoisted whole: legs in the air.
    assert.ok(w.lift < .06, `${what}: lifted ${w.lift.toFixed(2)} m at ${w.liftAt.toFixed(2)} s`)
    assert.ok(w.step < .25, `${what}: head jumped ${w.step.toFixed(2)} m at ${w.stepAt.toFixed(2)} s`)
  }
  // Swung round on a line and thrown, and a short knockdown.
  for (const [name, dir] of Object.entries(dirs)) {
    const spun = downed('spinthrow', dir, 'down', { before: 'webbed' })
    assert.ok(spun.lift < .06 && spun.step < .25, `spin throw from the ${name}: ${spun.lift.toFixed(2)} m, ${spun.step.toFixed(2)} m a frame`)
    const short = downed('yank', dir, 'down', { heavy: true, floor: 1.2 })
    assert.ok(short.lift < .06 && short.step < .25, `yanked down briefly from the ${name}: ${short.lift.toFixed(2)} m, ${short.step.toFixed(2)} m a frame`)
  }
})

test('a short knockdown lands before it starts to get up', () => {
  const head = c => joints(c).head
  for (const style of ['topple', 'fly', 'spin', 'crumple', 'swept']) for (const heavy of [false, true]) for (const total of [1.2, 1.6]) {
    const opts = { style, react: style === 'crumple' ? 'fold' : style === 'swept' ? 'sweep' : 'snap', turn: { back: 1, lat: 0 }, heavy }
    const { pace, landed, rise } = R.floorTimes(style, total, heavy)
    assert.ok(total-rise >= landed-1e-9, `${style} ${total} s: the get-up starts at ${(total-rise).toFixed(2)} s, landed at ${landed.toFixed(2)} s`)
    let prev = null, worst = 0, at = 0
    for (let age = 0; age <= total+1e-9; age += 1/60) {
      const left = Math.max(0, total-age)
      const c = R.knockedDown(age, left, opts)
      // Until it has landed, the body is only falling.
      if (age < landed) {
        const falling = R.knockedOut(age*pace, { ...opts, variant: 0 })
        assert.ok(head(c).distanceTo(head(falling)) < 1e-6, `${style} ${total} s: getting up at ${age.toFixed(2)} s, before landing`)
      }
      const h = head(c)
      if (prev && h.distanceTo(prev) > worst) { worst = h.distanceTo(prev); at = age }
      prev = h
    }
    assert.ok(worst < .2, `${style}${heavy ? ' heavy' : ''} down ${total} s: head jumps ${worst.toFixed(2)} m at ${at.toFixed(2)} s`)
    assert.ok(head(R.knockedDown(total, 0, opts)).y > 1.55, `${style} ${total} s: up at the end`)
  }
})

test('a line already on a man does not jerk him as he goes down; one thrown on him lying does', () => {
  for (const [webs, tie, jerks] of [[1, false, false], [0, false, false], [1, true, true]]) {
    const f = { id: 1, state: 'move', timer: 3, position: { x: 0, y: 0, z: 0 }, ground: 0, type: { kind: 'melee' }, react: null, held: 0, live: true, webs }
    const a = { design: 11, role: 'wait', scale: 1, side: 1, phase: 0, seed: 3, stride: 1.25, aside: 0, glance: 0, x: 0, y: 0, z: 0, clock: 0, face: 0 }
    const plain = { ...a }, g = { ...f, webs: 0 }
    let t = 0, most = 0
    for (let i = 0; i < 90; i++) {
      t += 1/60; a.clock += 1/60; plain.clock += 1/60
      if (i === 10) for (const x of [f, g]) { x.state = 'down'; x.react = { name: 'snap', kind: 'cross', part: 'head', t0: t, dir: { x: 0, z: 1 }, side: 1 } }
      // The tie (fight.js): a line across a man already on the floor.
      if (tie && i === 60) f.webs++
      const view = { player: { x: 0, y: 0, z: -2 }, now: t, blast: null }
      animate(a, f, t, 1/60, view); animate(plain, g, t, 1/60, view)
      most = Math.max(most, Math.abs(a.react.head[3]-plain.react.head[3]), Math.abs(a.react.off[2]-plain.react.off[2]))
    }
    assert.equal(most > .01, jerks, `${webs} line${webs === 1 ? '' : 's'} on him${tie ? ', tied lying' : ''}: ${most.toFixed(3)}`)
  }
})
