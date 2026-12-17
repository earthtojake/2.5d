import test from 'node:test'
import assert from 'node:assert/strict'
import { legs, rings } from '../src/game/routes/course.js'
import { legSplits } from '../src/game/routes/splits.js'
import { legs as manhattanLegs, rings as manhattanRings } from '../src/game/routes/manhattan.js'

test('legSplits computes per-leg durations, cumulative times, and PB deltas for both cities', () => {
  const splits = Array.from({ length: rings.length }, (_, i) => (i + 1) * 300)
  const first = legSplits(splits, null, legs)
  assert.equal(first.length, legs.length)
  assert.deepEqual(first.map(l => l.name), ['The Drop', 'The Water', 'West Side', 'Downtown', 'The Bridge'])
  assert.deepEqual(first.map(l => l.time), [600, 600, 600, 1800, 1500])
  assert.deepEqual(first.map(l => l.at), [600, 1200, 1800, 3600, 5100])
  assert.ok(first.every(l => l.delta === null))

  const prev = splits.slice()
  const faster = splits.slice()
  for (let i = 1; i < faster.length; i++) faster[i] -= 50
  for (let i = 3; i < faster.length; i++) faster[i] += 100
  const compared = legSplits(faster, prev, legs)
  assert.equal(compared[0].delta, -50)
  assert.equal(compared[1].delta, 100)
  assert.equal(compared[2].delta, 0)

  const mSplits = Array.from({ length: manhattanRings.length }, (_, i) => (i + 1) * 250)
  const mLegs = legSplits(mSplits, null, manhattanLegs)
  assert.equal(mLegs.length, manhattanLegs.length)
  assert.equal(mLegs[0].name, manhattanLegs[0].name)
  assert.equal(mLegs.at(-1).at, mSplits.at(-1))
  assert.equal(mLegs.reduce((sum, l) => sum + l.time, 0), mSplits.at(-1))
})

test('legSplits returns empty array for missing or incomplete splits', () => {
  assert.deepEqual(legSplits(null, null, legs), [])
  assert.deepEqual(legSplits([100, 200], null, legs), [])
  assert.deepEqual(legSplits([100, 200], null, []), [])
})
