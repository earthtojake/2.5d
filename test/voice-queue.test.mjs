import test from 'node:test'
import assert from 'node:assert/strict'
import { createVoices, VOICE } from '../src/sound/voice.js'

// A small stand-in for the audio graph, the browser's speech and the clock:
// recordings end when the test says so, and time moves when it is told to.
function rig({ speechEnds = true } = {}) {
  let now = 0
  const tasks = [], sources = [], said = [], log = []
  const node = () => ({ connect: n => n, gain: { value: 1 }, frequency: {}, type: '' })
  const ctx = {
    currentTime: 0,
    decodeAudioData: async () => ({ duration: 1 }),
    createBufferSource() {
      const s = { ...node(), started: false, ended: false,
        start() { s.started = true },
        stop() { if (s.ended) return; s.ended = true; s.onended?.() } }
      sources.push(s)
      return s
    },
    createGain: node, createBiquadFilter: node, createWaveShaper: node,
  }
  const a = { ctx, out: node() }
  const speech = {
    say(text, how, done) { said.push({ text, done }); log.push('say '+text); if (speechEnds === 'now') done() },
    cancel() { log.push('cancel') },
  }
  const voices = createVoices({
    audio: () => a, speech, walkie: { open() { log.push('open') }, close() { log.push('close') } },
    have: () => true, fetchClip: async () => new ArrayBuffer(8),
    clock: () => now, later: (f, s) => tasks.push({ at: now+s, f }),
  })
  async function settle() { for (let i = 0; i < 6; i++) await new Promise(r => setImmediate(r)) }
  // Let time pass, running what falls due.
  async function wait(s) {
    const end = now+s
    for (;;) {
      await settle()
      tasks.sort((x, y) => x.at-y.at)
      if (!tasks.length || tasks[0].at > end) break
      const t = tasks.shift()
      now = Math.max(now, t.at)
      t.f()
    }
    now = end
    await settle()
  }
  const live = () => sources.filter(s => s.started && !s.ended)
  return { voices, sources, said, log, wait, live, end: async s => { s.stop(); await settle() } }
}

test('one line at a time: the next starts only once the last is over', async () => {
  const r = rig()
  r.voices.play('relay/hello', { radio: true })
  r.voices.play('kai/onit')
  await r.wait(.01)
  assert.equal(r.live().length, 1)
  await r.wait(3)
  assert.equal(r.sources.length, 1, 'the second waits for the first to finish')
  await r.end(r.sources[0])
  await r.wait(VOICE.gap+.01)
  assert.equal(r.live().length, 1)
  assert.equal(r.sources.length, 2)
})

test('a pause lets the line being said finish and holds the rest', async () => {
  const r = rig()
  r.voices.play('girl/plea')
  r.voices.play('kai/onit')
  await r.wait(.01)
  r.voices.hold(true)
  await r.end(r.sources[0])
  await r.wait(VOICE.stale+5)
  assert.equal(r.sources.length, 1, 'nothing new starts while paused')
  r.voices.hold(false)
  await r.wait(.5)
  assert.equal(r.sources.length, 2)
})

test('a story line waits as long as it takes; a passing shout is dropped, captioned', async () => {
  const r = rig()
  const shown = []
  r.voices.play('relay/hello')
  r.voices.play('thug/fight', { shown: () => shown.push('shout') })
  r.voices.play('girl/s-1', { keep: true, shown: () => shown.push('story') })
  await r.wait(VOICE.stale+20)
  await r.end(r.sources[0])
  await r.wait(1)
  assert.deepEqual(shown, ['shout', 'story'], 'the shout was let go, the story line said')
  assert.equal(r.sources.length, 2)
})

test('urgent Relay cuts in over a shout, never over a story line', async () => {
  const r = rig()
  r.voices.play('thug/fight')
  await r.wait(.01)
  r.voices.play('relay/mugging', { radio: true, urgent: true })
  await r.wait(.5)
  assert.ok(r.sources[0].ended, 'the shout was cut')
  assert.equal(r.live().length, 1)

  const s = rig()
  s.voices.play('girl/s-1', { keep: true })
  await s.wait(.01)
  s.voices.play('relay/mugging', { radio: true, urgent: true })
  await s.wait(.5)
  assert.ok(!s.sources[0].ended, 'the story line goes on')
  assert.equal(s.sources.length, 1)
})

test('a conversation keeps its order whoever speaks', async () => {
  const r = rig({ speechEnds: 'now' })
  r.voices.say('First.', { keep: true })
  r.voices.say('Second.', { keep: true })
  r.voices.say('Relay closes.', { keep: true, rank: 2, radio: true })
  r.voices.say('Third?', { keep: true })
  await r.wait(10)
  assert.deepEqual(r.said.map(x => x.text), ['First.', 'Second.', 'Relay closes.', 'Third?'])
})

test('a read line is captioned as it is said, over the radio for Relay', async () => {
  const r = rig()
  let shown = 0
  r.voices.say('Logging that name.', { radio: true, rank: 2, keep: true, shown: () => shown++ })
  assert.equal(shown, 0)
  await r.wait(.3)
  assert.equal(shown, 1)
  assert.deepEqual(r.log.slice(0, 2), ['open', 'say Logging that name.'])
  r.said[0].done()
  await r.wait(.01)
  assert.ok(r.log.includes('close'))
  assert.equal(r.voices.busy, false)
})

test('a read line the browser never finishes still gives way', async () => {
  const r = rig()
  r.voices.say('A line the browser forgets.')
  r.voices.say('The next one.')
  await r.wait(1)
  assert.equal(r.said.length, 1)
  await r.wait(2+30*VOICE.speech+1)
  assert.equal(r.said.length, 2)
})

test('hush stops all and still captions what was waiting', async () => {
  const r = rig()
  const shown = []
  r.voices.play('relay/hello', { shown: () => shown.push(1) })
  r.voices.play('kai/onit', { shown: () => shown.push(2) })
  await r.wait(.01)
  r.voices.hush()
  await r.wait(1)
  assert.deepEqual(shown.sort(), [1, 2])
  assert.equal(r.live().length, 0)
  assert.equal(r.voices.busy, false)
})
