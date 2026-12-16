// npm run radio -- "/path/Artist - Title.mp3" ...
// Your own music for the in-game radio. Each track is copied into
// out/radio/ (ignored by git: these files are yours and never part of the
// repository), brought to one loudness under the score so the fight and
// the city stay on top. Files get plain names that any server can serve;
// stations.json beside them keeps each song's title and artist.
// With no files, lists the stations already there. --clear empties it first.
import { mkdirSync, readdirSync, rmSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, extname, join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const out = fileURLToPath(new URL('../../out/radio/', import.meta.url))
// The score sits at about -16 LUFS. Songs go a little under it.
const target = -18
const args = process.argv.slice(2)
if (args[0] === '--clear') { rmSync(out, { recursive: true, force: true }); args.shift() }
mkdirSync(out, { recursive: true })

function loudness(file) {
  const r = spawnSync('ffmpeg', ['-nostdin', '-hide_banner', '-i', file, '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8' })
  const m = [...r.stderr.matchAll(/^\s+I:\s+(-?[\d.]+) LUFS/gm)].at(-1)
  if (!m) throw Error('Could not measure ' + file)
  return +m[1]
}

// "Artist - Title (anything in brackets).mp3" → "Artist - Title"
function name(file) {
  return basename(file, extname(file)).replace(/\s*[([][^)\]]*[)\]]\s*/g, ' ').replace(/[\\/:*?"<>|]/g, '').trim()
}

for (const file of args) {
  if (!existsSync(file)) { console.error('Missing', file); process.exitCode = 1; continue }
  const level = loudness(file)
  const gain = (target - level).toFixed(1)
  const title = name(file)
  const slug = title.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  const dest = join(out, slug + '.mp3')
  const cut = title.indexOf(' - ')
  const listed = existsSync(join(out, 'stations.json')) ? JSON.parse(readFileSync(join(out, 'stations.json'), 'utf8')) : {}
  listed[slug + '.mp3'] = cut > 0 ? { name: title.slice(cut+3), by: title.slice(0, cut) } : { name: title, by: '' }
  writeFileSync(join(out, 'stations.json'), JSON.stringify(listed, null, 2))
  // A limiter keeps any loud master from clipping after the change.
  const r = spawnSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-i', file, '-map', '0:a',
    '-af', `volume=${gain}dB,alimiter=limit=0.89:level=false`, '-c:a', 'libmp3lame', '-b:a', '192k', dest], { stdio: 'inherit' })
  if (r.status !== 0) { process.exitCode = 1; continue }
  console.log(`${title}  ${level} LUFS → ${loudness(dest)} LUFS  (${basename(dest)})`)
}
const stations = readdirSync(out).filter(f => f.endsWith('.mp3')).sort()
console.log(stations.length ? 'Stations: ' + stations.join(', ') : 'No stations yet.')
