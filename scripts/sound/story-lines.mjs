// node scripts/sound/story-lines.mjs [out.json]
// The stories' own lines worth recording (scenes.js): what each crew shouts
// when the hero lands and when the fight turns, and the pleas of the one
// being hurt. Each goes to the recorded voice that fits who says it
// (voice-lines.js CAST) under an id from its words, art/voice/<voice>/s-<id>.mp3,
// so a caption and its recording always say the same thing (voice.js textId).
import { writeFileSync } from 'node:fs'
import { STORIES } from '../../src/game/street/scenes.js'
import { femme } from '../../src/game/street/story.js'
import { seed } from '../../src/game/street/voices.js'
import { castOf, textId } from '../../src/sound/voice.js'

// One direction for each run of lines said the same way, written once, and
// a short pause between lines for the cutter: tags cost as much as words.
const TAGS = { notice: '[shouting]', losing: '[nervous]', plea: '[scared]' }
const lines = {}, tagged = {}
const add = (voice, text, tag) => {
  const id = 's-'+textId(text)
  if ((lines[voice] ??= {})[id]) return
  lines[voice][id] = text
  ;((tagged[voice] ??= {})[tag] ??= []).push(text)
}
const crewVoice = (story, who, text) => who === 'lead'
  ? (femme(story, 'lead') ? 'queen' : 'boss')
  : femme(story, 'crew') ? 'queen' : seed(text) < .5 ? 'thug' : 'brute'

for (const story of Object.values(STORIES)) {
  for (const slot of ['notice', 'losing'])
    for (const l of story.barks?.[slot] ?? []) {
      const [who, text] = typeof l === 'string' ? ['any', l] : l
      add(crewVoice(story, who, text), text, TAGS[slot])
    }
  for (const l of story.pleas ?? []) {
    const [who, text] = typeof l === 'string' ? [story.victim?.name, l] : l
    add(castOf('victim', who, femme(story, 'victim')), text, TAGS.plea)
  }
}
// The lines in the order they are said in the take.
for (const v in lines) lines[v] = Object.fromEntries(Object.values(tagged[v]).flat().map(t => ['s-'+textId(t), t]))
let chars = 0
const takes = Object.fromEntries(Object.entries(tagged).map(([v, byTag]) => {
  const take = Object.entries(byTag).map(([tag, ts]) => tag+' '+ts.join(' [pause] ')).join(' [pause] ')
  chars += take.length
  return [v, take]
}))
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify({ lines, takes }, null, 1))
console.log(Object.entries(lines).map(([v, l]) => `${v} ${Object.keys(l).length} lines ${takes[v].length} chars`).join('\n'))
console.log('total', chars, 'chars ≈', Math.round(chars/2), 'credits')
