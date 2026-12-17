import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { STORIES, RELAY } from '../src/game/street/scenes.js'
import { textId } from '../src/sound/voice.js'
import { LINES } from '../src/sound/voice-lines.js'

// Relay is only ever heard in her recorded voice (relay.js): every word she
// says on the walkie, the stories' calls, leads, endings and her stock
// lines, has a recording of exactly those words in art/voice/relay. A line
// added or changed without one would come up as text alone.
const plain = t => String(t).replace(/\[[^\]]*\]/g, '').toLowerCase().replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim()
const stock = new Set(Object.values(LINES.relay).map(plain))
const recorded = t => stock.has(plain(t)) || existsSync(new URL(`../art/voice/relay/s-${textId(t)}.mp3`, import.meta.url))

test('every line Relay says on the walkie has a recording', () => {
  const said = []
  for (const s of Object.values(STORIES)) {
    said.push(...(s.relay ?? []), s.failed?.relay)
    for (const a of s.after ?? []) if (a.lead) said.push(a.lead.relay, a.lead.close)
  }
  for (const v of Object.values(RELAY)) said.push(...[].concat(v))
  const missing = said.filter(t => t && !recorded(t))
  assert.deepEqual(missing, [], 'recorded in Relay\'s voice')
})
