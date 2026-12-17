import test from 'node:test'
import assert from 'node:assert/strict'
import { createVoices, VOICE, AIR, carry } from '../src/sound/voice.js'

// A small stand-in for the audio graph, the browser's speech and the clock:
// recordings end when the test says so, and time moves when it is told to.
function rig({ speechEnds = true, frozen = false } = {}) {
  let now = 0
  const tasks = [], sources = [], said = [], log = []
  const param = v => ({ value: v, setTargetAtTime(x) { this.value = x } })
  const node = () => ({ connect: n => n, context: ctx, gain: param(1), frequency: param(0), pan: param(0), type: '' })
  // The audio clock keeps time with the test's, unless it is frozen (a
  // stalled device) or suspended (the game paused).
  const ctx = {
    state: 'running',
    get currentTime() { return frozen ? 0 : now },
    decodeAudioData: async () => ({ duration: 30 }),
    createBufferSource() {
      const s = { ...node(), started: false, ended: false,
        start() { s.started = true },
        stop() { if (s.ended) return; s.ended = true; s.onended?.() } }
      sources.push(s)
      return s
    },
    createGain: node, createBiquadFilter: node, createWaveShaper: node, createStereoPanner: node,
  }
  const a = { ctx, out: node() }
  const speech = {
    speaking: false,
    say(text, how, done) { said.push({ text, how, done }); log.push('say '+text); if (speechEnds === 'now') done() },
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
  return { voices, sources, said, log, wait, live, speech, ctx, end: async s => { s.stop(); await settle() } }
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

test('urgent Relay never cuts a line in progress; it goes first in the queue', async () => {
  const r = rig()
  r.voices.play('thug/fight')
  r.voices.play('kai/onit')
  await r.wait(.01)
  r.voices.play('relay/mugging', { radio: true, urgent: true })
  await r.wait(.5)
  assert.ok(!r.sources[0].ended, 'the shout goes on')
  assert.equal(r.sources.length, 1)
  await r.end(r.sources[0])
  await r.wait(.5)
  assert.equal(r.sources.length, 2)
  assert.deepEqual(r.log.slice(0, 1), ['open'], 'Relay went ahead of Kai')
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

const here = { x: 0, y: 0, z: 0, yaw: 0 }

test('a voice carries: nearer is louder, above is further, a shout further than talk', () => {
  const near = carry({ x: 0, y: 0, z: -5 }, here), far = carry({ x: 0, y: 0, z: -60 }, here)
  assert.ok(near.gain > far.gain*4)
  assert.ok(far.cutoff < near.cutoff, 'the air takes the top off a far voice')
  assert.ok(far.delay > near.delay)
  const below = carry({ x: 0, y: -60, z: -10 }, here), level = carry({ x: 0, y: 0, z: -10 }, here)
  assert.ok(below.gain < level.gain/2, 'a crew 60 m below a rooftop is heard less')
  const talk = carry({ x: 0, y: 0, z: -80 }, here, 'talk'), shout = carry({ x: 0, y: 0, z: -80 }, here, 'shout')
  assert.ok(talk.gain < AIR.hear && shout.gain > AIR.hear, 'at 80 m a shout carries, talk does not')
})

test('a voice comes from its side, and from behind a little softer', () => {
  // Looking down -Z at zero yaw: +X is to the right.
  assert.ok(carry({ x: 10, y: 0, z: 0 }, here).pan > .5)
  assert.ok(carry({ x: -10, y: 0, z: 0 }, here).pan < -.5)
  const ahead = carry({ x: 0, y: 0, z: -10 }, here), behind = carry({ x: 0, y: 0, z: 10 }, here)
  assert.ok(Math.abs(ahead.pan) < .01)
  assert.ok(behind.gain < ahead.gain)
  // Turned to face +X, the same voice is ahead.
  assert.ok(Math.abs(carry({ x: 10, y: 0, z: 0 }, { ...here, yaw: -Math.PI/2 }).pan) < .01)
})

test('walking away, a line being said fades and is never cut', async () => {
  const r = rig()
  r.voices.listen({ ...here })
  r.voices.play('thug/s-1', { at: { x: 0, y: 0, z: -8 }, loud: 'shout' })
  await r.wait(.5)
  const line = r.live()[0]
  assert.ok(line, 'it began')
  let last = Infinity
  const far = []
  for (let z = 0; z <= 300; z += 30) {
    r.voices.listen({ ...here, z })
    await r.wait(.1)
    assert.ok(!line.ended, 'still being said at '+z+' m')
    far.push(carry({ x: 0, y: 0, z: -8 }, { ...here, z }, 'shout').gain)
  }
  for (const g of far) { assert.ok(g <= last); last = g }
})

test('a line that would begin out of earshot is not begun, nor captioned', async () => {
  const r = rig()
  let shown = 0
  r.voices.listen({ ...here })
  const ok = r.voices.play('girl/s-1', { at: { x: 0, y: 0, z: -200 }, loud: 'talk', shown: () => shown++ })
  await r.wait(1)
  assert.equal(ok, false)
  assert.equal(r.sources.length, 0)
  assert.equal(shown, 0)
})

test('Relay in the ear and the street talk at once', async () => {
  const r = rig()
  r.voices.listen({ ...here })
  r.voices.play('girl/s-1', { at: { x: 2, y: 0, z: -4 }, keep: true })
  r.voices.play('relay/mugging', { radio: true })
  await r.wait(.5)
  assert.equal(r.live().length, 2)
})

test('the browser has one voice: read lines take turns across the lanes', async () => {
  const r = rig()
  r.voices.listen({ ...here })
  r.voices.say('Relay reads this.', { radio: true, rank: 2, keep: true })
  r.voices.say('Someone close says this.', { at: { x: 0, y: 0, z: -3 }, keep: true })
  await r.wait(1)
  assert.equal(r.said.length, 1)
  r.said[0].done()
  await r.wait(1)
  assert.equal(r.said.length, 2)
  assert.ok(r.said[1].how.volume > 0 && r.said[1].how.volume <= 1)
})

test('a recording whose end never comes still gives way', async () => {
  const r = rig({ frozen: true })
  r.voices.play('relay/hello', { radio: true })
  r.voices.play('relay/copy', { radio: true, keep: true })
  await r.wait(1)
  assert.equal(r.sources.length, 1)
  // The audio stalls: the clock stands still and the first never ends.
  await r.wait(VOICE.stall+1)
  assert.equal(r.sources.length, 2, 'the next line began once the clock had stood still a while')
  assert.ok(r.log.includes('close'), 'the walkie let go')
})

test('a paused game holds the audio clock and the line is not cut', async () => {
  const r = rig({ frozen: true })
  r.ctx.state = 'suspended'
  r.voices.play('relay/hello', { radio: true })
  await r.wait(20)
  assert.ok(!r.sources[0].ended, 'a held clock is not a stall')
})

test('a slow voice still talking is not cut for running long', async () => {
  const r = rig()
  r.voices.say('A line a slow voice from a server takes its time over.', { keep: true })
  r.voices.say('The next one.', { keep: true })
  await r.wait(.1)
  // The voice begins two seconds late and is still talking well past its time.
  await r.wait(2)
  r.said[0].how.started()
  r.speech.speaking = true
  await r.wait(10)
  assert.equal(r.said.length, 1, 'not cut while it talks')
  r.speech.speaking = false
  r.said[0].done()
  await r.wait(1)
  assert.equal(r.said.length, 2)
})
