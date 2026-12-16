// Who sounds like whom. The browser's speech voices are sorted into
// women's and men's (novelty and robot voices left out), and each speaker
// gets one of them by name, with a pitch and pace of their own: Mr. Abernethy
// never sounds like Pip, and neither sounds like Relay. With a single voice
// on the device, pitch and pace alone tell them apart.

const NOVELTY = /bells|bubbles|bad news|good news|boing|cellos|jester|organ|superstar|trinoids|whisper|wobble|zarvox|bahh|albert|hysterical|deranged|pipe|grandma|grandpa|eddy|flo\b|reed|rocko|sandy|shelley|junior|ralph|kathy|princess/i
const WOMEN = /samantha|karen|moira|tessa|fiona|victoria|allison|ava|susan|zoe|serena|kate|martha|veena|female|aria|jenny|libby|sonia|zira|hazel|catherine|nicky|joanna|salli|kimberly|ivy|emma|amy|olivia|natasha|isha|nora|kendra|ruth/i
const MEN = /daniel|\balex\b|fred|\btom\b|oliver|arthur|rishi|aaron|gordon|\blee\b|\bmale|guy|ryan|david|mark|george|james|matthew|brian|joey|justin|russell|thomas|evan|nathan|liam|william/i

// A steady number from a name, so a person keeps their voice all game.
export function seed(name) {
  let h = 2166136261
  for (const c of String(name)) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return (h >>> 0) / 4294967296
}

export function sort(voices) {
  // Voices made on the device when there are any: they start at once and
  // say when they have finished; a server's voice may do neither.
  const all = voices.filter(v => /^en/i.test(v.lang) && !NOVELTY.test(v.name))
  const local = all.filter(v => v.localService)
  const english = local.length >= 2 ? local : all
  return {
    women: english.filter(v => WOMEN.test(v.name) && !/male/i.test(v.name.replace(/female/i, ''))),
    men: english.filter(v => MEN.test(v.name) && !/female/i.test(v.name)),
    any: english,
  }
}

// The base each role speaks from: the crew lower and quicker, the people
// saved a little higher and hurried, anyone else in between.
const ROLE = {
  crew: { pitch: .78, rate: 1.1, volume: .78 },
  victim: { pitch: 1.08, rate: 1.04, volume: .82 },
  other: { pitch: 1, rate: 1, volume: .8 },
}

// `femme` says which voices fit the figure on screen; null for anyone.
export function voiceFor(pool, name, role = 'other', femme = null, avoid = null) {
  const base = ROLE[role] ?? ROLE.other
  const s = seed(name), s2 = seed(name+'~')
  let list = femme === true ? pool.women : femme === false ? pool.men : pool.any
  if (!list.length) list = pool.any
  const others = list.filter(v => v !== avoid)
  if (others.length) list = others
  const voice = list.length ? list[Math.floor(s*list.length)] : null
  // Fewer voices than speakers: pitch and pace carry more of the difference.
  const spread = list.length > 2 ? .12 : .26
  return {
    voice,
    pitch: Math.max(.5, Math.min(1.6, base.pitch+(s2-.5)*2*spread)),
    rate: Math.max(.8, Math.min(1.3, base.rate+(s-.5)*.16)),
    volume: base.volume,
    polite: true,
  }
}
