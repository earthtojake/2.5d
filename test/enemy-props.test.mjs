import test from 'node:test'
import assert from 'node:assert/strict'
import { Euler, Matrix4, Vector3 } from 'three'
import { streetFigures } from '../src/game/street/figures.js'
import { KITS, kitOf, inHand, muzzleOf, shapes } from '../src/game/street/props.js'
import { ROSTER } from '../src/game/combat/roster.js'
import { createFoe } from '../src/game/combat/foe.js'
import { pose } from '../src/world/sidewalk/pose.js'
import { cast } from '../src/world/sidewalk/wardrobe.js'

const wristY = .809

// One fighter drawn through the street figures, frame by frame, as the
// game draws it: `script(i, f)` moves the fight on before each frame.
function street(name, id, hero, script, frames) {
  const f = createFoe(id, name, { x: 0, y: 0, z: 0 }, { health: 1 })
  f.facing = Math.atan2(hero.x, hero.z)
  const fight = { foes: [f], now: 0 }, ctx = {}
  streetFigures(ctx, { fight, incident: null })
  const camera = { position: { x: hero.x-2, y: 2.5, z: hero.z-3 } }
  let t = 0
  const out = []
  for (let i = 0; i < frames; i++) {
    t += 1/60; fight.now = t
    script(i, f, t)
    const visible = []
    for (const visit of ctx.sidewalkGuests) visit(t, 1/60, camera, hero, visible)
    let bones = null
    // Posed as company.js poses them: the figure itself, so what it keeps
    // from frame to frame (the prop's turn in the hand) is kept.
    for (const a of visible) {
      const own = a.afterPose
      a.afterPose = (x, tt, b, feet) => { own(x, tt, b, feet); bones = b.map(m => m.clone()) }
      pose(a, t, null, 0)
      a.afterPose = own
    }
    // Everything as it was this frame: the figure and the props move on.
    const a = visible.find(v => v.foe === f)
    out.push({ i, t, f, a: a && { ...a, propAt: a.propAt?.clone() }, bones,
      held: [...ctx.fightProps.held], flashes: ctx.fightProps.flashes.map(x => ({ ...x, at: x.at.clone() })), loose: ctx.fightProps.loose.map(p => ({ ...p, at: p.at.clone() })) })
  }
  return out
}

// The posed fist, in the world: the hand bone's middle.
function fist(frame) {
  const { a, bones } = frame, s = a.hand, h = s > 0 ? 11 : 14, x = cast[a.design].shoulder*s
  const w = new Vector3(x, wristY, 0).applyMatrix4(bones[h]), p = new Vector3(x, wristY-.09, 0).applyMatrix4(bones[h])
  const root = new Matrix4().makeRotationY(a.yaw).scale(new Vector3(a.scale, a.scale, a.scale)).setPosition(a.x, a.y, a.z)
  return w.add(p).multiplyScalar(.5).applyMatrix4(root)
}

test('each fighter type carries its own weapon, and only those', () => {
  assert.equal(kitOf(ROSTER.spotter), 'smg')
  assert.equal(kitOf(ROSTER.sniper), 'rifle')
  assert.equal(kitOf(ROSTER.scrapper), 'bat')
  for (const name of Object.keys(ROSTER)) if (!['spotter', 'sniper', 'scrapper'].includes(name)) {
    assert.equal(kitOf(ROSTER[name]), null, name+' carries nothing')
  }
  // The shapes build, each with a fist-sized grip at the origin.
  for (const [kit, batch] of Object.entries(shapes())) {
    const g = batch.geometry()
    g.computeBoundingBox()
    assert.ok(g.attributes.position.count > 20, kit+' has a shape')
    assert.ok(g.boundingBox.containsPoint(new Vector3(0, 0, 0)) || kit === 'bat', kit+' is held at the fist')
  }
})

test('a gun is drawn in the gun hand and its muzzle lies on the line to the hero', () => {
  for (const [name, id] of [['spotter', 1], ['spotter', 2], ['sniper', 3], ['sniper', 4]]) {
    for (const hero of [{ x: 0, y: 0, z: 7 }, { x: 4, y: 0, z: 6 }, { x: -3, y: 2, z: 9 }]) {
      const attack = ROSTER[name].attacks[0]
      const frames = street(name, id, hero, (i, f) => {
        if (i === 20) { f.state = 'windup'; f.attack = attack; f.timer = .6 }
        if (i === 60) { f.state = 'strike'; f.timer = .5 }
      }, 75)
      const kit = kitOf(ROSTER[name])
      // Up in the aim, before the first round: the gun is in the fist and
      // its bore runs to the hero's chest.
      const aimed = frames[59]
      assert.equal(aimed.held.length, 1, name+' holds a gun')
      const m = aimed.a.propAt, grip = new Vector3().setFromMatrixPosition(m)
      assert.ok(grip.distanceTo(fist(aimed)) < .02, 'in the hand: '+grip.distanceTo(fist(aimed)).toFixed(3))
      const chest = new Vector3(hero.x, hero.y+1.2, hero.z), muzzle = muzzleOf(kit, m)
      const bore = new Vector3(0, 0, 1).transformDirection(m)
      const to = chest.clone().sub(muzzle), along = to.dot(bore)
      const miss = to.clone().addScaledVector(bore, -along).length()
      assert.ok(along > 3, name+' points at the hero, not away')
      assert.ok(miss < .1, `${name} ${id} at ${hero.x},${hero.z}: the bore misses the chest by ${miss.toFixed(3)} m`)
      // Out ahead of the fist, by the gun's length.
      assert.ok(Math.abs(muzzle.distanceTo(grip)-Math.hypot(...KITS[kit].muzzle)*aimed.a.scale) < 1e-6)
      // The rounds: a flash at the muzzle on each, and only then.
      const fired = frames.slice(60).filter(fr => fr.flashes.length)
      assert.ok(fired.length >= 1, name+' flashes')
      for (const fr of fired) {
        const at = muzzleOf(kit, fr.a.propAt)
        assert.ok(fr.flashes[0].at.distanceTo(at) < 1e-6, 'the flash is at the muzzle')
        assert.ok(fr.flashes[0].glow > 0 && fr.flashes[0].glow <= 1)
      }
      assert.equal(frames.slice(0, 60).filter(fr => fr.flashes.length).length, 0, 'no flash before the shot')
    }
  }
})

test('a gun snatched away on a line flies to the hero and lies on the street at his feet', () => {
  const hero = { x: 1, y: 0, z: 8 }
  const frames = street('spotter', 1, hero, (i, f) => {
    // fight.js disarm: the gun goes, and the gunman fights on with fists.
    if (i === 30) f.armed = false
  }, 120)
  assert.equal(frames[29].held.length, 1, 'held before')
  assert.equal(frames[31].held.length, 0, 'gone from the hand')
  const thrown = frames[31].loose
  assert.equal(thrown.length, 1)
  const start = thrown[0].at
  // It travels toward the hero, in the air, then lands short of him.
  const mid = frames[45].loose[0], end = frames[119].loose[0]
  assert.ok(mid.at.y > .3, 'up in the air on the way')
  const d = p => Math.hypot(p.x-hero.x, p.z-hero.z)
  assert.ok(d(mid.at) < d(start), 'coming to him')
  assert.ok(end.landed > 0 && end.landed < .8, 'landed in under a second: '+end.landed)
  assert.ok(d(end.at) < 1.4 && d(end.at) > .3, 'at his feet, not in him: '+d(end.at).toFixed(2))
  assert.ok(Math.abs(end.at.y-KITS.smg.lie) < .01, 'on the street: '+end.at.y.toFixed(3))
  // Lying flat on its side, not stood on its muzzle.
  const along = new Vector3(0, 0, 1).applyQuaternion(end.q)
  assert.ok(Math.abs(along.y) < .05, 'level: '+along.y.toFixed(3))
  // Snatched once: nothing more is thrown.
  assert.equal(frames[119].loose.length, 1)
})

test('a club is held through a fight, kept on the floor, and let go when put away', () => {
  const hero = { x: 0, y: 0, z: 2 }
  const frames = street('scrapper', 2, hero, (i, f, t) => {
    if (i === 10) { f.state = 'windup'; f.attack = ROSTER.scrapper.attacks[0]; f.timer = .55; f.chain = 1 }
    if (i === 43) { f.state = 'strike'; f.timer = .3 }
    if (i === 70) { f.state = 'down'; f.timer = 1.8; f.react = { name: 'snap', kind: 'cross', part: 'head', t0: t, dir: { x: 0, z: -1 }, side: 1 } }
    if (i === 150) { f.state = 'out'; f.live = false }
  }, 260)
  for (const fr of frames.slice(1, 150)) {
    assert.equal(fr.held.length, 1, 'held at frame '+fr.i)
    const grip = new Vector3().setFromMatrixPosition(fr.a.propAt)
    // In the fist on its feet, chained swings and all; on the floor it may
    // be lifted a little clear of the street.
    const near = fr.i < 70 ? .02 : .12
    assert.ok(grip.distanceTo(fist(fr)) < near, 'in the bat hand at frame '+fr.i+': '+grip.distanceTo(fist(fr)).toFixed(3))
  }
  // Put away: it leaves the hand and comes to rest on the street.
  assert.equal(frames[152].held.length, 0)
  const bat = frames[259].loose[0]
  assert.ok(bat && bat.landed > 0, 'landed')
  assert.ok(Math.abs(bat.at.y-KITS.bat.lie) < .01, 'on the street: '+bat.at.y.toFixed(3))
  assert.ok(Math.hypot(bat.at.x-frames[259].a.x, bat.at.z-frames[259].a.z) < 2.5, 'by the body')
})

test('the prop frame is a true rotation whatever the hand is doing', () => {
  // inHand from any posed hand: orthonormal, right-handed.
  const bones = Array.from({ length: 16 }, () => new Matrix4())
  for (let k = 0; k < 40; k++) {
    for (const b of bones) b.makeRotationFromEuler(new Euler(k*.7, k*1.3, k*.4)).setPosition(k*.01, 0, 0)
    for (const kit of Object.keys(KITS)) {
      const m = inHand(kit, bones, 11, k % 2 ? 1 : -1, k % 3 ? { aim: .5, at: new Vector3(1, 2, 3), kick: .3 } : null)
      assert.ok(Math.abs(m.determinant()-1) < 1e-6, 'rigid')
    }
  }
})

test('whatever is held stays in the hand and out of the street, knocked down and getting up', () => {
  const geo = Object.fromEntries(Object.entries(shapes()).map(([k, b]) => [k, b.geometry()]))
  for (const [name, id] of [['spotter', 1], ['spotter', 2], ['sniper', 3], ['scrapper', 1], ['scrapper', 2]]) {
    for (const dir of [{ x: 0, z: 1 }, { x: 0, z: -1 }, { x: 1, z: 0 }]) {
      const frames = street(name, id, { x: 0, y: 0, z: 3 }, (i, f, t) => {
        if (i === 10) { f.state = 'down'; f.timer = 3; f.react = { name: 'snap', kind: 'cross', part: 'head', t0: t, dir, side: 1 } }
        if (i > 10) f.timer = Math.max(0, f.timer-1/60)
        if (i > 10 && f.timer <= 0) f.state = 'move'
      }, 240)
      let low = 9, off = 0, step = 0, last = null
      const v = new Vector3()
      for (const fr of frames) {
        const m = fr.a.propAt, pos = geo[fr.a.kit].attributes.position
        for (let j = 0; j < pos.count; j++) low = Math.min(low, v.fromBufferAttribute(pos, j).applyMatrix4(m).y)
        off = Math.max(off, new Vector3().setFromMatrixPosition(m).distanceTo(fist(fr)))
        const end = new Vector3(0, 0, .6).applyMatrix4(m)
        if (last) step = Math.max(step, end.distanceTo(last))
        last = end
      }
      const what = `${name} ${id} pushed ${dir.x},${dir.z}`
      assert.ok(low > -.005, `${what}: through the street by ${(-low).toFixed(3)} m`)
      assert.ok(off < .12, `${what}: ${off.toFixed(3)} m off the fist`)
      assert.ok(step < .32, `${what}: swung ${step.toFixed(3)} m in a frame`)
    }
  }
})
