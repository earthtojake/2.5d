import test from 'node:test'
import assert from 'node:assert/strict'
import { streetFigures } from '../src/game/street/figures.js'
import { createFight } from '../src/game/combat/fight.js'

// A real fight drawn through the street figures, as the game draws it,
// until `end(i, fight)` says it is over; then, as street/index.js does,
// the fight is dropped (life.fight = null) and the street goes on being
// drawn for `after` seconds. Returns every frame's figures.
function play(recipe, { seed = 4, health = 1, end = (i, fight) => fight.over, after = 3, beaten = false } = {}) {
  const fight = createFight({ seed })
  fight.start(recipe, { x: 0, y: 0, z: 0 }, { spread: 6 })
  for (const f of fight.foes) f.health = Math.min(f.health, health)
  const life = { fight, incident: null }, ctx = {}
  streetFigures(ctx, life)
  const body = { position: { x: 0, y: 0, z: 0 }, facing: { x: 0, z: 1 }, airborne: false, speed: 0 }
  const camera = { position: { x: 0, y: 3, z: -6 } }
  const frames = []
  let t = 0, ended = null
  // Beaten: the hero stands there and takes it until the fight is lost.
  if (beaten) fight.hero.health = 10
  const visit = () => {
    const visible = []
    for (const g of ctx.sidewalkGuests) g(t, 1/60, camera, body.position, visible)
    frames.push({ t, ended, figures: visible.filter(a => a.foe).map(a => ({
      a, foe: a.foe, alpha: a.alpha, x: a.x, z: a.z, off: [...a.react.off], held: a.foe.held, fuse: a.foe.fuse,
      state: a.foe.state, live: a.foe.live,
    })), held: [...ctx.fightProps.held], loose: ctx.fightProps.loose.map(p => ({ ...p, at: p.at.clone() })) })
  }
  for (let i = 0; i < 60*90 && !ended; i++) {
    t += 1/60
    const near = fight.foes.filter(f => f.live).sort((a, b) =>
      Math.hypot(a.position.x-body.position.x, a.position.z-body.position.z)-Math.hypot(b.position.x-body.position.x, b.position.z-body.position.z))[0]
    if (near) {
      const d = Math.hypot(near.position.x-body.position.x, near.position.z-body.position.z) || 1
      body.facing = { x: (near.position.x-body.position.x)/d, z: (near.position.z-body.position.z)/d }
    }
    if (!beaten) fight.hero.health = 100
    const out = fight.step(1/60, i > 30 && !beaten ? { attack: i % 9 === 0 } : {}, body)
    body.position.x += out.shift.x; body.position.z += out.shift.z
    // Settled in the same frame, before anything is drawn (index.js).
    if (end(i, fight)) { life.fight = null; ended = t }
    visit()
  }
  assert.ok(ended, 'the fight ended')
  for (let i = 0; i < 60*after; i++) { t += 1/60; visit() }
  return { frames, ended, fight, ctx, hero: body.position }
}

// One figure's frames after the fight, from `from` seconds after its end.
const track = (frames, foe, from = 0) =>
  frames.filter(fr => fr.ended !== null && fr.t-fr.ended >= from).map(fr => fr.figures.find(g => g.foe === foe)).filter(Boolean)

test('the last one down lies still once the fight is over, and lets go of the bat', () => {
  for (const seed of [1, 2, 3]) {
    const { frames, fight, ctx } = play([['scrapper', 2]], { seed })
    assert.equal(fight.over, 'won')
    const at = frames.findIndex(fr => fr.ended !== null), last = frames[at].figures
    assert.ok(last.length === 2, 'both still drawn as the fight ends')
    // What the fight leaves undone: the final blow's hit-stop, and the
    // last one's bat still in his fist the frame before.
    assert.ok(last.some(g => g.held > 0), 'the last blow ends the fight inside its hit-stop')
    assert.equal(frames[at-1].loose.length, 1, 'one bat still held as the last blow lands')
    for (const f of fight.foes) {
      const after = track(frames, f, 1.5)
      assert.ok(after.length > 60, f.name+' still lies there')
      // No hit-stop left over from the last blow: it lies still.
      const xs = after.map(g => g.off[0])
      const range = Math.max(...xs)-Math.min(...xs)
      assert.ok(range < .001, 'seed '+seed+' '+f.name+' lies still: off[0] range '+range.toFixed(4))
      assert.equal(after.at(-1).held, 0, 'the hit-stop ran out')
    }
    // Both bats let go and lying flat on the street, none still in a fist.
    const end = frames.at(-1)
    assert.equal(end.held.length, 0, 'nothing held by the beaten')
    assert.equal(end.loose.length, 2, 'both bats on the street')
    for (const p of end.loose) {
      assert.equal(p.kit, 'bat')
      assert.ok(p.landed > 0, 'landed')
      assert.ok(Math.abs(p.at.y-p.ground) < .1, 'lies on the street: '+(p.at.y-p.ground).toFixed(3))
    }
    assert.ok(ctx.fightProps.loose.every(p => p.v.y === 0))
  }
})

test('a hound put down last goes off after the fight, and does not shake for ever', () => {
  for (const seed of [1, 2, 3]) {
    const { frames, fight } = play([['hound', 1]], { seed, after: 3 })
    assert.equal(fight.over, 'won')
    const [hound] = fight.foes
    const first = track(frames, hound)
    assert.ok(first.length > 0 && first[0].fuse > 0, 'the fuse is lit as the fight ends')
    assert.ok(hound.fuse <= 0, 'and it burns down')
    // Gone a moment after it goes off, fading over a few frames rather
    // than vanishing; never shaking past its fuse.
    const lit = hound.type.explodes
    const gone = frames.findIndex(fr => fr.ended !== null && !fr.figures.some(g => g.foe === hound))
    assert.ok(gone > 0, 'the hound went off')
    assert.ok(frames[gone].t-frames[gone].ended < lit+.6, 'within its fuse')
    let alpha = 1
    for (const g of first) { assert.ok(alpha-g.alpha < .1, 'fades, alpha '+g.alpha.toFixed(2)); alpha = g.alpha }
    assert.ok(alpha < .1, 'faded out before it went')
  }
})

test('when a fight ends with them standing, they walk off and fade, never popping out', () => {
  for (const [seed, beaten] of [[1, true], [2, true], [1, false], [2, false], [3, false], [4, false]]) {
    // Lost (the hero beaten), or called off mid-fight with some up, some
    // swinging, some knocked down, a gunman with his gun.
    const { frames, hero, fight } = play([['scrapper', 2], ['darter', 2], ['spotter', 1], ['breaker', 1]], beaten ?
      { seed, health: 99, after: 6, beaten } : { seed, health: 99, end: i => i === 60*6, after: 6 })
    if (beaten) assert.equal(fight.over, 'lost')
    const ended = frames.find(fr => fr.ended !== null)
    const standing = ended.figures.filter(g => g.live)
    assert.ok(standing.length >= 3, 'seed '+seed+': several still standing as it ends ('+standing.length+')')
    // Frame to frame, nobody's alpha drops by more than .1, and nobody
    // drawn with alpha over .1 is missing the next frame.
    for (let i = frames.indexOf(ended); i+1 < frames.length; i++) {
      const next = new Map(frames[i+1].figures.map(g => [g.foe, g]))
      for (const g of frames[i].figures) {
        const n = next.get(g.foe)
        const drop = g.alpha-(n ? n.alpha : 0)
        assert.ok(drop <= .1, 'seed '+seed+' '+g.foe.name+' ('+g.state+') fades, alpha '+g.alpha.toFixed(2)+' -> '+(n ? n.alpha.toFixed(2) : 'gone'))
      }
    }
    // They go, away from the hero, on their feet.
    const end = frames.at(-1)
    for (const g of standing) {
      assert.ok(!end.figures.some(e => e.foe === g.foe), g.foe.name+' has walked off')
      const seen = track(frames, g.foe)
      const away = seen.at(-1), d0 = Math.hypot(g.x-hero.x, g.z-hero.z), d1 = Math.hypot(away.x-hero.x, away.z-hero.z)
      assert.ok(d1 > d0+.3, g.foe.name+' walked away from the hero: '+d0.toFixed(2)+' -> '+d1.toFixed(2))
      assert.equal(away.state, 'move')
      for (const s of seen) assert.ok([s.x, s.z, ...s.off].every(Number.isFinite), 'finite')
    }
    // The beaten stay.
    for (const g of ended.figures.filter(g => !g.live)) assert.ok(end.figures.some(e => e.foe === g.foe), g.foe.name+' still lies there')
  }
})
