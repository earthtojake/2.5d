// The radio, as in a car in an open-world game: the game's own score is the
// first station, then any songs of your own in out/radio/, then off. Every
// station plays on whether you listen or not, so coming back to one drops
// you in mid-song, as live radio does. The music always gives way to the
// game: a duck follows the loudness of the effects, and a fight takes a
// little more off the top.

export const OFF = { id: 'off', name: 'Radio off', by: '' }
export const SCORE = { id: 'score', name: 'Rooftops', by: 'Swingverse Stories score' }

// A song file → a station, named from stations.json when it is listed
// there, else from an "Artist - Title.mp3" file name.
export function station(file, url, listed) {
  const own = listed?.[file.split('/').pop()]
  if (own) return { id: file.split('/').pop(), url, name: own.name, by: own.by }
  const base = file.split('/').pop().replace(/\.mp3$/i, '')
  const cut = base.indexOf(' - ')
  return cut > 0
    ? { id: base, url, name: base.slice(cut+3), by: base.slice(0, cut) }
    : { id: base, url, name: base, by: '' }
}

export function lineup(files = {}, listed = {}) {
  const songs = Object.entries(files).sort(([a], [b]) => a.localeCompare(b)).map(([f, url]) => station(f, url, listed))
  return [SCORE, ...songs, OFF]
}

// One step along the dial, wrapping round.
export function tune(list, id, step) {
  const at = Math.max(0, list.findIndex(s => s.id === id))
  return list[(at+step+list.length) % list.length]
}

// The song after this one when a song ends: the next station that plays
// a song, past the score and off, wrapping round. Itself if it is the only
// song.
export function following(list, id) {
  const at = Math.max(0, list.findIndex(s => s.id === id))
  for (let i = 1; i <= list.length; i++) {
    const s = list[(at+i) % list.length]
    if (s.url) return s
  }
  return list[at]
}

// Where a station is in its song now. Each starts at its own point of a
// shared clock, so two songs are never at the same place.
export function onAir(id, clock, duration) {
  let h = 2166136261
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  const phase = ((h >>> 0) / 4294967296) * duration
  return (clock+phase) % duration
}

// How far to bring the music down, in decibels, for the effects' loudness
// (RMS in dBFS) and whether a fight is on. Above the threshold every
// decibel of effects takes .4 of a decibel off the music, up to the limit.
// Measured in play: swinging runs about -32 dBFS (left alone), a dive -30,
// a punch -18 to -13 (about 6 dB off), so a combo does not pump the song.
export const DUCK = { threshold: -30, ratio: .4, most: 8, fight: 3, attack: .03, release: .45 }
export function duck(effects, fighting = false) {
  const over = Math.max(0, effects-DUCK.threshold)
  return Math.min(DUCK.most, over*DUCK.ratio)+(fighting ? DUCK.fight : 0)
}

// The burst of static between stations: band-passed noise, a fraction of a second.
export function crackle(ctx, out, at = ctx.currentTime) {
  const length = Math.round(ctx.sampleRate*.22)
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  let seed = 12345
  for (let i = 0; i < length; i++) {
    seed = (Math.imul(seed, 1103515245)+12345) >>> 0
    const t = i/length
    data[i] = ((seed/4294967296)*2-1)*Math.sin(Math.PI*t)**.6*(.6+.4*Math.sin(t*90))
  }
  const source = ctx.createBufferSource()
  source.buffer = buffer
  const band = ctx.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = 2400
  band.Q.value = .8
  const level = ctx.createGain()
  level.gain.value = .16
  source.connect(band).connect(level).connect(out)
  source.start(at)
}

// The choice of station, kept in this browser.
// A new player starts on `first` (the score, or off on the published site).
const key = 'swing-radio-2'
export function remembered(list, first = list[0]) {
  try {
    const id = localStorage.getItem(key)
    return list.find(s => s.id === id) ?? first
  } catch { return first }
}
export function remember(s) {
  try { localStorage.setItem(key, s.id) } catch { /* This page only. */ }
}
