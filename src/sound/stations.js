import { lineup } from './radio.js'

// Songs in out/radio/ (see scripts/sound/radio.mjs), found when the client
// is built. None is fine: the radio is then the score and off. These files
// stay out of the repository. Vite replaces each glob with the files it
// finds; outside Vite (the Node tests) there is no glob, and no songs.
let files = {}, names = {}
try {
  files = import.meta.glob('../../out/radio/*.mp3', { query: '?url', import: 'default', eager: true })
  names = Object.values(import.meta.glob('../../out/radio/stations.json', { import: 'default', eager: true }))[0] ?? {}
} catch { /* Not built by Vite. */ }
export const stations = lineup(files, names)
