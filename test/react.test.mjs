import test from 'node:test'
import assert from 'node:assert/strict'
import { reaction, knockedOut, knockedDown, KO, GETUP } from '../src/game/street/react.js'
import { createFight } from '../src/game/combat/fight.js'
import { pose } from '../src/world/sidewalk/pose.js'
import { Vector3 } from 'three'

test('a blow to the face throws the head back first, the chest after', () => {
  const early = reaction('snap', .03)
  assert.ok(early.head[0] < -.4, 'head snapped back')
  assert.ok(Math.abs(early.chest[0]) < Math.abs(early.head[0])/3, 'chest not yet')
  const later = reaction('snap', .07)
  assert.ok(later.chest[0] < -.2, 'chest follows')
  const done = reaction('snap', .5)
  assert.equal(done.head[0], 0)
})

test('a blow to the gut folds the body over it and holds', () => {
  for (const age of [.1, .3, .5]) assert.ok(reaction('fold', age).chest[0] > .5, 'folded at '+age)
  assert.ok(reaction('fold', .3).knee > .25, 'knees give')
})

test('a hook turns them away, then back', () => {
  assert.ok(reaction('spin', .35, 1).yaw > 1.5)
  assert.ok(Math.abs(reaction('spin', .89, 1).yaw) < .1)
})

// Ground poses are built in root space (the hips swung round the planted
// ankles), so the checks read the joints the renderer actually draws.
function joints(c) {
  const a = { design: 11, role: 'wait', scale: 1, side: 1, phase: 0, seed: 3, stride: 1.25, aside: 0, glance: 0,
    x: 0, y: 0, z: 0, yaw: 0, fight: { state: 'guard', k: 1, hand: 1 }, react: c }
  let bones = null
  a.afterPose = (a2, t, b) => { bones = b.map(m => m.clone()) }
  pose(a, 1, new Float32Array(16*12), 0)
  const at = (i, y, z = 0) => new Vector3(0, y, z).applyMatrix4(bones[i])
  return { head: at(2, 1.64), hips: at(0, .981), ankles: [at(4, .091), at(7, .091)] }
}

test('the knocked out buckle, tip from the feet, land, and lie', () => {
  const stand = joints(knockedOut(0)).head.y
  const buckle = knockedOut(KO.buckle)
  assert.ok(buckle.knee > .5, 'knees gone')
  assert.ok(joints(buckle).head.y > stand-.45, 'still upright on them')
  // Tipping over the planted feet: the ankles stay put while the head
  // comes down, faster as it goes, like a falling pole.
  const h = [.1, .2, .3].map(d => joints(knockedOut(KO.buckle+d)))
  const feet = joints(knockedOut(KO.buckle)).ankles
  for (const j of h) for (let i = 0; i < 2; i++) assert.ok(j.ankles[i].distanceTo(feet[i]) < .12, 'feet planted')
  assert.ok(h[0].head.y-h[1].head.y < h[1].head.y-h[2].head.y, 'accelerating')
  for (const age of [1.2, 3, 30]) {
    const j = joints(knockedOut(age))
    assert.ok(j.head.y < .45 && j.head.y > 0, 'flat on the street at '+age+': '+j.head.y.toFixed(2))
    assert.ok(j.hips.y < .4, 'hips down at '+age)
  }
})

test('the knocked down get up at the end of their time on the floor', () => {
  assert.ok(joints(knockedDown(1, GETUP+.2, {})).head.y < .5, 'down')
  const rising = joints(knockedDown(1.6, GETUP/2, {})).head.y
  assert.ok(rising > .5 && rising < 1.5, 'rising: '+rising.toFixed(2))
  assert.ok(joints(knockedDown(1.8, 0, {})).head.y > 1.55, 'up')
})

// A hero who turns to the nearest enemy, is moved by the fight, and taps
// Strike every `every` ticks.
function brawlFor(fight, ticks, every, watch) {
  const body = { position: { x: 0, y: 0, z: 0 }, facing: { x: 0, z: 1 }, airborne: false, speed: 0 }
  for (let i = 0; i < ticks && !fight.over; i++) {
    const near = fight.foes.find(f => f.live)
    if (near) {
      const d = Math.hypot(near.position.x-body.position.x, near.position.z-body.position.z) || 1
      body.facing = { x: (near.position.x-body.position.x)/d, z: (near.position.z-body.position.z)/d }
    }
    const out = fight.step(1/60, i > 60 && i % every === 0 ? { attack: true } : {}, body)
    body.position.x += out.shift.x; body.position.z += out.shift.z
    if (watch(out, body, i)) break
  }
}

// The fight sends what the body needs to take the blow.
test('a landed blow says where it came from and how it lands', () => {
  const fight = createFight({ seed: 3 })
  fight.start([['scrapper', 1]], { x: 0, y: 0, z: 0 })
  let hit = null, from = null
  brawlFor(fight, 900, 20, (out, body) => {
    hit = out.events.find(e => e.type === 'hit')
    if (hit) from = { ...body.position }
    return !!hit
  })
  assert.ok(hit, 'a hit')
  const away = { x: hit.foe.position.x-from.x, z: hit.foe.position.z-from.z }
  assert.ok(hit.dir.x*away.x+hit.dir.z*away.z > 0, 'away from the hero')
  assert.equal(hit.kind, 'jab')
  assert.equal(hit.part, 'head')
  assert.ok(['snap', 'ko'].includes(hit.react), hit.react)
  assert.ok(hit.foe.react?.name, 'the foe carries it')
})

test('a heavy blow slides them back instead of jumping them', () => {
  const fight = createFight({ seed: 5 })
  fight.start([['scrapper', 1]], { x: 0, y: 0, z: 0 })
  const foe = fight.foes[0]
  foe.health = 99
  let last = null, most = 0, heavy = false
  brawlFor(fight, 1500, 14, out => {
    const p = { x: foe.position.x, z: foe.position.z }
    // Only the frames the foe is not walking itself.
    if (last && (foe.state === 'down' || foe.state === 'flinch')) most = Math.max(most, Math.hypot(p.x-last.x, p.z-last.z))
    last = p
    if (out.events.some(e => e.type === 'hit' && e.heavy)) heavy = true
    return false
  })
  assert.ok(heavy, 'a heavy landed')
  assert.ok(most < .2, 'never more than 0.2 m in a frame: '+most.toFixed(2))
})
