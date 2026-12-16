// node scripts/sound/voices.mjs <folder of takes> [story lines.json]
// With a lines file (story-lines.mjs) it cuts s-<voice>.mp3 takes into the
// stories' own lines, beside the clips already there. Otherwise it cuts each voice's recorded take (<voice>.mp3, made with ElevenLabs from
// src/sound/voice-lines.js `take`) at its pauses into one clip a line,
// art/voice/<voice>/<id>.mp3: trimmed, one loudness, mono, small.
import { mkdirSync, existsSync, rmSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
import { LINES as OWN } from '../../src/sound/voice-lines.js'

const from = process.argv[2]
if (!from) throw Error('Give the folder of takes')
const story = process.argv[3] ? JSON.parse(readFileSync(process.argv[3], 'utf8')).lines : null
const LINES = story ?? OWN
const out = fileURLToPath(new URL('../../art/voice/', import.meta.url))
const run = (args) => spawnSync('ffmpeg', ['-nostdin', '-hide_banner', '-y', ...args], { encoding: 'utf8' })

function length(file) {
  const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(run(['-i', file, '-f', 'null', '-']).stderr)
  return +m[1]*3600 + +m[2]*60 + +m[3]
}
// The gaps between lines: of every pause, the n-1 in order that sit
// closest to where the lines' word counts put the breaks, longer pauses
// preferred (a line can have a dramatic pause of its own).
function gaps(file, words) {
  const n = words.length, end = length(file)
  const err = run(['-i', file, '-af', detect, '-f', 'null', '-']).stderr
  const starts = [...err.matchAll(/silence_start: ([\d.]+)/g)].map(m => +m[1])
  const ends = [...err.matchAll(/silence_end: ([\d.]+)/g)].map(m => +m[1])
  const all = starts.map((s, i) => ({ s, e: ends[i] ?? s, d: (ends[i] ?? s)-s })).filter(g => g.s > .2 && g.e < end-.1)
  if (all.length < n-1) return null
  const total = words.reduce((a, b) => a+b, 0)
  let run_ = 0
  const want = words.slice(0, -1).map(w => (run_ += w)/total*end)
  // cost[i][j]: the best way to place breaks 0..i with break i at pause j.
  const cost = want.map(() => all.map(() => Infinity)), from = want.map(() => all.map(() => -1))
  const price = (i, j) => ((all[j].s+all[j].e)/2-want[i])**2 - 4*all[j].d
  for (let j = 0; j < all.length; j++) cost[0][j] = price(0, j)
  for (let i = 1; i < want.length; i++)
    for (let j = i; j < all.length; j++)
      for (let k = i-1; k < j; k++)
        if (cost[i-1][k]+price(i, j) < cost[i][j]) { cost[i][j] = cost[i-1][k]+price(i, j); from[i][j] = k }
  let j = cost.at(-1).indexOf(Math.min(...cost.at(-1)))
  const pick = []
  for (let i = want.length-1; i >= 0; i--) { pick.unshift(all[j]); j = from[i][j] }
  return pick
}
// Or simply the n-1 longest pauses, in order.
function longest(file, n) {
  const err = run(['-i', file, '-af', detect, '-f', 'null', '-']).stderr
  const starts = [...err.matchAll(/silence_start: ([\d.]+)/g)].map(m => +m[1])
  const ends = [...err.matchAll(/silence_end: ([\d.]+)/g)].map(m => +m[1])
  const all = starts.map((s, i) => ({ s, e: ends[i] ?? s })).filter(g => g.s > .2)
  return all.length < n-1 ? null : all.sort((a, b) => (b.e-b.s)-(a.e-a.s)).slice(0, n-1).sort((a, b) => a.s-b.s)
}
// How unevenly a set of cuts spreads the speech over the words: the spread
// of log seconds a word. The take is cut whichever way is evener.
function spread(cut, words, end) {
  if (!cut) return Infinity
  const edges = [0, ...cut.map(g => (g.s+g.e)/2), end]
  const r = words.map((w, i) => Math.log((edges[i+1]-edges[i])/w))
  const mean = r.reduce((a, b) => a+b, 0)/r.length
  return r.reduce((a, b) => a+(b-mean)**2, 0)
}

// A quick speaker leaves shorter breaths between lines: listen closer if
// the usual pauses are too few.
let detect = 'silencedetect=noise=-38dB:d=0.25'
const CLOSER = 'silencedetect=noise=-34dB:d=0.18'

let made = 0
for (const [voice, lines] of Object.entries(LINES)) {
  const file = `${from}/${story ? 's-' : ''}${voice}.mp3`
  if (!existsSync(file)) { console.warn('No take for', voice); continue }
  const ids = Object.keys(lines)
  const words = Object.values(lines).map(t => t.replace(/\[[^\]]*\]/g, '').trim().split(/\s+/).length+1.5)
  const options = ids.length > 1 ? [gaps(file, words), longest(file, ids.length)] : [[]]
  let cut = options.sort((x, y) => spread(x, words, length(file))-spread(y, words, length(file)))[0]
  if (!cut && ids.length > 1) {
    detect = CLOSER
    cut = [gaps(file, words), longest(file, ids.length)].sort((x, y) => spread(x, words, length(file))-spread(y, words, length(file)))[0]
    detect = 'silencedetect=noise=-38dB:d=0.25'
  }
  if (!cut) { console.warn(voice+': could not find', ids.length-1, 'pauses'); continue }
  const end = length(file)
  const dir = out+voice
  if (!story) rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  ids.forEach((id, i) => {
    const a = i ? Math.max(0, cut[i-1].e-.18) : 0
    const b = i < cut.length ? cut[i].s+.12 : end
    const r = run(['-ss', a.toFixed(3), '-to', b.toFixed(3), '-i', file,
      '-af', 'silenceremove=start_periods=1:start_threshold=-52dB:start_silence=0.07,areverse,silenceremove=start_periods=1:start_threshold=-52dB:start_silence=0.12,areverse,afade=t=in:d=0.012,loudnorm=I=-16:TP=-1.5,afade=t=out:st=0:d=0',
      '-ac', '1', '-ar', '32000', '-b:a', '64k', `${dir}/${id}.mp3`])
    if (r.status) throw Error(r.stderr.slice(-400))
    made++
  })
  console.log(voice, ids.length, 'clips')
}
console.log(made, 'clips in art/voice/')
