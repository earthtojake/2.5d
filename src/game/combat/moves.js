// The hero's blows, as the fight and the body both need them
// (research/combat-animation.md §4.3, the combat variety research
// §10). The fight reads where a blow lands (`part`), how the enemy reacts
// (`react`), how hard it pushes them (m/s), the range the hero stops at
// and when it lands (`c`, seconds at speed 1, the same contact key as the
// body's move in player/brawl.js); the body plays the move of the same
// name.
//
// The games studied pick each strike from a bucket keyed by distance
// band, the target's direction from the hero's facing and the combo tier,
// and about half of their blows hit someone behind or beside the hero.
// These blows carry the same keys:
//   band   close (in reach), far (a lunge), run (out of a sprint), air (a
//          launched target), ground (a downed one), stun (a staggered or
//          webbed one), shield (over a guard), web (pulled in first);
//          a list for a blow that serves more than one
//   dirs   where the target is: fwd, side, back
//   tiers  weak (hits 1-2), flow (3-11), focus (12 and on)
//   ender  may be the heavy fourth blow of a string
//   step   how far the body itself travels into the blow; range+step is
//          the distance the blow suits best
//   face   which way the body faces at the contact: beside or behind it
//          for a blow at someone there (side, back); ahead otherwise
//   most   the fastest the body can throw it, in times its keys' pace,
//          with no hand or foot past about 36 m/s (0.6 m in a frame);
//          MOST when not set
export const BLOWS = {
  // Forward, close.
  jab:        { part: 'head', react: 'snap', push: 1.6, range: .85, c: .12, step: .35, band: 'close', dirs: ['fwd'], tiers: ['weak', 'flow'], most: 1.8 },
  cross:      { part: 'head', react: 'snap', push: 2.0, range: .85, c: .14, step: .45, band: 'close', dirs: ['fwd'], tiers: ['weak', 'flow', 'focus'], most: 1.6 },
  hook:       { part: 'head', react: 'spin', push: 2.0, range: .85, c: .15, step: .3, band: 'close', dirs: ['fwd', 'side'], tiers: ['weak', 'flow', 'focus'], most: 2 },
  elbow:      { part: 'head', react: 'spin', push: 1.8, range: .55, c: .14, step: .3, band: 'close', dirs: ['fwd'], tiers: ['weak', 'flow', 'focus'], most: 2.1 },
  bodyhook:   { part: 'body', react: 'fold', push: 1.6, range: .75, c: .17, step: .3, band: 'close', dirs: ['fwd', 'side'], tiers: ['flow', 'focus'] },
  uppercut:   { part: 'head', react: 'launch', push: 0, range: .85, c: .18, step: .35, band: 'close', dirs: ['fwd'], tiers: ['flow', 'focus'] },
  knee:       { part: 'body', react: 'fold', push: 1.2, range: .6, c: .16, step: .4, band: 'close', dirs: ['fwd'], tiers: ['flow', 'focus'], most: 1.9 },
  palm:       { part: 'body', react: 'slide', push: 3.2, range: .75, c: .16, step: .45, band: 'close', dirs: ['fwd'], tiers: ['flow', 'focus'], most: 2 },
  frontkick:  { part: 'body', react: 'slide', push: 3.6, range: 1.1, c: .2, step: .25, band: 'close', dirs: ['fwd'], tiers: ['flow', 'focus'] },
  roundhouse: { part: 'head', react: 'spin', push: 2.4, range: 1.15, c: .22, step: .4, band: 'close', dirs: ['fwd', 'side'], tiers: ['flow', 'focus'], ender: true },
  axekick:    { part: 'head', react: 'snap', push: 1.4, range: 1.05, c: .3, step: .3, band: 'close', dirs: ['fwd'], tiers: ['flow', 'focus'], ender: true, falls: 'down', most: 1.6 },
  spinheel:   { part: 'head', react: 'slide', push: 6, range: 1.15, c: .34, step: .5, band: ['close', 'far'], dirs: ['fwd', 'side', 'back'], tiers: ['flow', 'focus'], ender: true, spins: true, most: 1.8 },
  flipkick:   { part: 'head', react: 'snap', push: 1.6, range: 1, c: .26, step: .5, band: 'close', dirs: ['fwd'], tiers: ['flow', 'focus'], ender: true, most: 1.8 },
  // Beside the hero.
  backfist:   { part: 'head', react: 'spin', push: 1.8, range: .9, c: .13, step: .15, band: 'close', dirs: ['side'], tiers: ['weak', 'flow', 'focus'], face: 'side', most: 1.4 },
  sidekick:   { part: 'body', react: 'slide', push: 4, range: 1.15, c: .22, step: .2, band: ['close', 'far'], dirs: ['side'], tiers: ['flow', 'focus'], ender: true, face: 'side' },
  // Behind the hero: about half of the studied library.
  backelbow:  { part: 'head', react: 'snap', push: 1.6, range: .5, c: .12, step: .25, band: 'close', dirs: ['back'], tiers: ['weak', 'flow', 'focus'], face: 'back', most: 1.7 },
  backkick:   { part: 'body', react: 'fold', push: 2.6, range: 1, c: .2, step: .2, band: 'close', dirs: ['back'], tiers: ['weak', 'flow', 'focus'], face: 'back', most: 1.4 },
  spinfist:   { part: 'head', react: 'spin', push: 2.2, range: .9, c: .2, step: .25, band: 'close', dirs: ['back'], tiers: ['flow', 'focus'] },
  // A lunge at someone further off; the fight carries the distance.
  lungepunch: { part: 'head', react: 'slide', push: 3, range: .85, c: .26, step: .2, band: 'far', dirs: ['fwd', 'side', 'back'], tiers: ['weak', 'flow', 'focus'] },
  lungehook:  { part: 'head', react: 'spin', push: 2.6, range: .85, c: .26, step: .3, band: 'far', dirs: ['fwd', 'side', 'back'], tiers: ['weak', 'flow', 'focus'] },
  runknee:    { part: 'body', react: 'fold', push: 2, range: .6, c: .24, step: .4, band: ['far', 'run'], dirs: ['fwd', 'side'], tiers: ['flow', 'focus'], most: 2.2 },
  leappunch:  { part: 'head', react: 'snap', push: 2.8, range: .85, c: .28, step: .5, band: 'far', dirs: ['fwd', 'side', 'back'], tiers: ['weak', 'flow', 'focus'], most: 1.5 },
  flyingknee: { part: 'head', react: 'slide', push: 3.4, range: .6, c: .3, step: .3, band: 'far', dirs: ['fwd'], tiers: ['flow', 'focus'], ender: true, final: true, most: 1.6 },
  leapkick:   { part: 'head', react: 'spin', push: 3, range: 1.1, c: .32, step: .3, band: 'far', dirs: ['side', 'back'], tiers: ['flow', 'focus'], ender: true, spins: true, most: 1.7 },
  dropkick:   { part: 'body', react: 'fly', push: 9, lift: 3.5, range: 1, c: .42, step: .8, band: 'far', dirs: ['fwd'], tiers: ['focus'], ender: true, final: true, most: 1.7 },
  webcross:   { part: 'head', react: 'snap', push: 2.0, range: .85, c: .18, step: .45, band: 'web', dirs: ['fwd', 'side'], tiers: ['weak', 'flow', 'focus'], pull: 1.5, most: 2 },
  // Out of a sprint: a run attack starts the chain at two.
  shoulder:   { part: 'body', react: 'slide', push: 4.5, range: .6, c: .12, step: .3, band: 'run', dirs: ['fwd'], tiers: ['weak', 'flow', 'focus'], starts: 2, most: 2.2 },
  slidekick:  { part: 'legs', react: 'snap', push: 1, range: .9, c: .2, step: .9, band: 'run', dirs: ['fwd'], tiers: ['weak', 'flow', 'focus'], starts: 2, falls: 'down', floors: true, most: 2.2 },
  // A target floating after a launcher.
  airpunch:   { part: 'head', react: 'pop', push: 0, range: .85, c: .12, step: .2, band: 'air', dirs: ['fwd', 'side', 'back'], tiers: ['weak', 'flow', 'focus'], most: 1.8 },
  airkick:    { part: 'body', react: 'pop', push: 0, range: 1, c: .16, step: .2, band: 'air', dirs: ['fwd', 'side', 'back'], tiers: ['weak', 'flow', 'focus'], most: 1.7 },
  airspin:    { part: 'head', react: 'pop', push: 0, range: 1, c: .22, step: .2, band: 'air', dirs: ['fwd', 'side', 'back'], tiers: ['flow', 'focus'], spins: true, most: 1.7 },
  airslam:    { part: 'body', react: 'pop', push: 0, range: .9, c: .24, step: .2, band: 'air', dirs: ['fwd', 'side', 'back'], tiers: ['flow', 'focus'], ender: true, slams: true, most: 1.5 },
  // A target on the floor (a ground takedown, without the lock).
  groundpound:{ part: 'body', react: 'snap', push: 0, range: .7, c: .22, step: .3, band: 'ground', dirs: ['fwd', 'side', 'back'], tiers: ['weak', 'flow', 'focus'], ground: 2, most: 2 },
  stomp:      { part: 'body', react: 'snap', push: 0, range: .6, c: .2, step: .25, band: 'ground', dirs: ['fwd', 'side', 'back'], tiers: ['weak', 'flow', 'focus'], ground: 1.5 },
  kneedrop:   { part: 'body', react: 'snap', push: 0, range: .6, c: .22, step: .35, band: 'ground', dirs: ['fwd', 'side', 'back'], tiers: ['flow', 'focus'], ground: 2, most: 1.9 },
  elbowdrop:  { part: 'body', react: 'snap', push: 0, range: .65, c: .24, step: .3, band: 'ground', dirs: ['fwd', 'side', 'back'], tiers: ['weak', 'flow', 'focus'], ground: 1.8, most: 2 },
  hammer:     { part: 'body', react: 'snap', push: 0, range: .7, c: .22, step: .25, band: 'ground', dirs: ['fwd', 'side', 'back'], tiers: ['weak', 'flow', 'focus'], ground: 1.5, most: 1.6 },
  // A shield in front: over it, and a kick into his back.
  vaultkick:  { part: 'body', react: 'slide', push: 4, range: 1, c: .5, step: 0, band: 'shield', dirs: ['fwd', 'side'], tiers: ['flow', 'focus'], over: 1.2, most: 1.9 },
  // Where the web strike lands (fight.js zip): the feet meet him as the
  // zip ends (tuning.js WEB.strikeTime).
  flykick:    { part: 'head', react: 'snap', push: 2.4, range: 1, c: .3, step: .2, band: 'zip', dirs: ['fwd'], tiers: ['weak', 'flow', 'focus'], most: 2.4 },
  // Where a held web's reel-in lands (fight.js webHold); never picked.
  pullpunch:  { part: 'head', react: 'snap', push: 2.4, range: 1.2, c: .3, step: 0, band: 'line', dirs: [], tiers: [] },
}

// Focus's finishers (fight.js finish): a short beating played over the
// whole lock rather than one blow, picked by where the man is and how he
// stands. Each beat is a blow the body lands (`t`, seconds from the start,
// the same contact keys as the body's move of that name in
// player/brawl.js); he is held where he is between them and only the
// last of them puts him down. `kind` names the blow it looks like, so
// the figure, the sound and the hud take it as that blow.
//   flurry    standing, ahead: two to the body, an uppercut, a web yank
//             into a knee, a spinning heel to the floor
//   reversal  behind: turned into with an elbow, a cross, a knee, a
//             double fist on the back of the neck, an axe kick to finish
//   pindown   on the floor: webbed down twice, a knee dropped on him, a
//             fist, both fists
//   aircombo  floating: up after him, a punch each hand, a kick, and
//             hammered back down to the street
const beat = (t, kind, part, react) => ({ t, kind, part, react })
export const FINISHERS = {
  flurry: [beat(.3, 'bodyhook', 'body', 'fold'), beat(.54, 'bodyhook', 'body', 'fold'), beat(.8, 'uppercut', 'head', 'snap'),
    beat(1.34, 'knee', 'body', 'fold'), beat(1.98, 'spinheel', 'head', 'slide')],
  reversal: [beat(.34, 'elbow', 'head', 'spin'), beat(.6, 'cross', 'head', 'snap'), beat(.92, 'knee', 'body', 'fold'),
    beat(1.3, 'hammer', 'body', 'fold'), beat(1.86, 'axekick', 'head', 'snap')],
  pindown: [beat(.28, 'webpin', 'body', 'snap'), beat(.56, 'webpin', 'legs', 'snap'), beat(.98, 'kneedrop', 'body', 'snap'),
    beat(1.38, 'groundpound', 'body', 'snap'), beat(1.82, 'hammer', 'body', 'snap')],
  aircombo: [beat(.46, 'airpunch', 'head', 'pop'), beat(.76, 'airpunch', 'head', 'pop'), beat(1.06, 'airkick', 'body', 'pop'),
    beat(1.42, 'airslam', 'body', 'pop')],
}
// Which finisher: a man in the air (or the hero up there with him) gets
// the air combo; one on the floor is pinned and beaten there; one behind
// is turned into; anyone else gets the flurry.
export function finisherFor({ state, dir = 'fwd', air = false } = {}) {
  if (state === 'air' || air) return 'aircombo'
  if (state === 'down') return 'pindown'
  if (dir === 'back') return 'reversal'
  return 'flurry'
}
// The free takedown at x8 (fight.js takedown): one blow, picked the same
// way, `count` turning over the pairs. `c` is its contact.
export const TAKEDOWNS = { flipkick: .26, dropkick: .42, airslam: .24, kneedrop: .22, webpin: .22 }
export function takedownFor({ state, air = false } = {}, count = 0) {
  if (state === 'air' || air) return 'airslam'
  if (state === 'down') return count % 2 ? 'webpin' : 'kneedrop'
  return count % 2 ? 'flipkick' : 'dropkick'
}

// The body's own reach at contact: a fist, a foot. The hero's root must
// travel the rest (fight.js).
export const CLOSE = 2.2      // within the string's reach (tuning.js STRING.reach): no lunge
export const RUN = { speed: 5, within: 3 }

// The combo tiers (combat variety research §3, §9). Hits 1 and
// 2 are weak; Freeflow starts on the 3rd and quickens to the 11th; focus
// from the 12th. `n` is the number this hit will be.
export const CHAIN = { flow: 3, focus: 12 }
export const tierOf = n => n >= CHAIN.focus ? 'focus' : n >= CHAIN.flow ? 'flow' : 'weak'
// Strikes speed up as the chain grows.
export function speedOf(n) {
  if (n >= CHAIN.focus) return 1.35
  return 1+.25*Math.min(1, Math.max(0, (n-CHAIN.flow)/8))
}
// The body plays a move this much faster than its keys, so a fight
// windup is its contact key over this.
export const PACE = 1.5
export const windupOf = (name, n = 1) => (BLOWS[name]?.c ?? .12)/PACE/speedOf(n)

// How far the body turns into a blow (radians): the street turns the hero
// to his target as it starts, and the body comes round from where it
// faced (`rel` from it, + to the left) to its facing at the contact.
export function pivotOf(name, side = -1, rel = 0) {
  const face = BLOWS[name]?.face
  const at = face === 'side' ? -side*Math.PI/2 : face === 'back' ? -side*Math.PI : 0
  return Math.abs(Math.atan2(Math.sin(at+rel), Math.cos(at+rel)))
}
// The time a blow takes to land (fight.js swing): the string's `base`,
// quickening with the chain, but no quicker than the body can throw it,
// and that longer by the turn into it (TURN seconds a radian), the turn
// and the swing together still under the limb speed `most` keeps to. A
// jab at a man ahead is as quick as ever; one at a man behind, which
// spins the hero half round as he throws it, takes about a tenth of a
// second more.
export const MOST = 2.5
export const TURN = .035
export function windupFor(name, n = 1, base = .08, rel = 0, side = -1) {
  const spec = BLOWS[name]
  return Math.max(base/speedOf(n), spec.c/(spec.most ?? MOST)+TURN*pivotOf(name, side, rel))
}

// Where the target is from the hero's facing, `rel` in radians, positive
// to the left: within 45 degrees ahead, beyond 135 behind, else beside.
export function dirOf(rel) {
  const a = Math.abs(rel)
  return a <= Math.PI/4 ? 'fwd' : a >= Math.PI*3/4 ? 'back' : 'side'
}
// Which side is nearer the target: +1 left, -1 right.
export const sideOf = rel => rel >= 0 ? 1 : -1

// The legacy strings: four of four, turned over with the combo. Still the
// fallback for a body told only a blow's place (player/brawl.js moveFor).
export const STRINGS = [
  ['jab', 'cross', 'hook', 'spinheel'],
  ['jab', 'knee', 'roundhouse', 'dropkick'],
  ['cross', 'hook', 'flipkick', 'spinheel'],
  ['webcross', 'jab', 'roundhouse', 'dropkick'],
]
export function blowFor(n, combo = 0) {
  const set = STRINGS[Math.floor(combo/4) % STRINGS.length]
  return set[n % set.length]
}

// Pick the next strike (a pure function, deterministic). `ctx`:
//   d        flat distance to the target, m
//   rel      target angle from the hero's facing, rad, + left
//   n        the number this hit will be in the chain (1 and on)
//   place    its place in the four-hit string (0..3); 3 is the heavy
//   speed    the hero's ground speed, m/s
//   state    the target's state (down, air, stagger, webbed, ...)
//   shield   the target guards the hero's side with a shield
//   glanced  the last blow glanced off that shield
//   folded   the target is still folded over from a body blow
//   final    the last standing enemy, worth a flying finish
//   recent   the blows already used, oldest first
// Returns { move, side, dir, band, tier }.
export function pick(ctx) {
  const { d = 1, rel = 0, n = 1, place = 0, speed = 0, state, shield = false, glanced = false, folded = false, final = false } = ctx
  const recent = ctx.recent ?? []
  const dir = dirOf(rel)
  const tier = tierOf(n)
  const heavy = place === 3 && tier !== 'weak'
  let band = d <= CLOSE ? 'close' : 'far'
  let pool
  if (state === 'down') { band = 'ground'; pool = names('ground', dir, tier) }
  else if (state === 'air') {
    band = 'air'
    pool = names('air', dir, tier).filter(m => heavy ? BLOWS[m].ender : !BLOWS[m].ender)
  } else if (final) {
    band = 'final'
    pool = ['dropkick', 'flyingknee']
  } else if (shield && (tier !== 'weak' || glanced)) {
    // Over the guard: with the chain going, or once a blow has bounced
    // off it (the glance ends the chain, so a lone shield could otherwise
    // never be got past).
    band = 'shield'
    pool = ['vaultkick']
  }
  else if (speed > RUN.speed && d < RUN.within && place === 0 && dir === 'fwd') { band = 'run'; pool = names('run', dir, tier) }
  else if (state === 'stagger' || state === 'webbed') {
    // A free target: a beatdown, a flurry to the body and head.
    band = 'stun'
    pool = heavy ? ['uppercut', 'spinheel', 'axekick', 'flipkick'] : ['knee', 'bodyhook', 'elbow', 'cross', 'hook', 'uppercut']
  } else if (band === 'far' && n === 1 && dir === 'fwd') {
    // A chain opens with a jab thrown off the lunge: the first contact
    // comes quickest.
    pool = ['jab']
  } else if (folded && band === 'close' && dir === 'fwd' && tier !== 'weak' && !heavy) pool = ['uppercut', 'knee', 'elbow']
  else {
    // The enders (the spins, the flying kicks) are kept for the heavy
    // fourth blow, so they stay rare and the lunges between them vary.
    pool = names(band, dir, tier).filter(m => heavy === !!BLOWS[m].ender)
    // Nothing of its own here: any of this band's blows.
    if (!pool.length) pool = names(band, dir, tier)
    // A target pulled in by the web first.
    if (band === 'far' && dir !== 'back' && !heavy) pool.push('webcross')
  }
  if (!pool.length) pool = names(band === 'far' ? 'far' : 'close', 'fwd', tier)
  // Never the same blow twice running; keep the last three out while the
  // pool allows; then the blow whose own reach best fits the gap, the one
  // least lately used among those near it.
  let open = pool.filter(m => !recent.slice(-3).includes(m))
  if (!open.length) open = pool.filter(m => m !== recent.at(-1))
  // Still nothing: any blow that goes this way, near or far.
  if (!open.length) open = [...names('close', dir, tier), ...names('far', dir, tier)].filter(m => m !== recent.at(-1))
  if (!open.length) open = names('close', 'fwd', tier).filter(m => m !== recent.at(-1))
  const fit = m => Math.abs(d-(BLOWS[m].range+BLOWS[m].step))
  const best = Math.min(...open.map(fit))
  const age = m => { const i = recent.lastIndexOf(m); return i < 0 ? Infinity : recent.length-i }
  const near = open.filter(m => fit(m) <= best+.8)
  // Ties (none thrown lately) turn over with the chain.
  let move = near[n % near.length]
  for (const m of near) if (age(m) > age(move)) move = m
  // The limb nearer the target strikes. A spin turns toward its own side,
  // so it goes the short way round.
  const s = dir === 'fwd' && !BLOWS[move].spins ? (place % 2 ? 1 : -1) : sideOf(rel)
  return { move, side: s, dir, band, tier, heavy }
}

function names(band, dir, tier) {
  return Object.keys(BLOWS).filter(m => {
    const b = BLOWS[m]
    return [].concat(b.band).includes(band) && b.dirs.includes(dir) && b.tiers.includes(tier)
  })
}

// How a blow on the hero lands (combat variety research §14;
// combat-web-gadgets.md §5). The roster names attacks; this says what
// each does to a body: a fist to the face, a blow to the gut, a club, a
// shove that throws him back, a knockdown, a bullet, a shock.
export const HURTS = {
  club: 'bat', shove: 'heavy', lunge: 'gut', flurry: 'face', burst: 'shot', rail: 'shot',
  bash: 'heavy', jab: 'face', chop: 'knock', sweep: 'knock', charge: 'knock', bite: 'gut',
  pounce: 'knock', beam: 'shot', gas: 'gut', net: 'heavy', spray: 'shock', brand: 'face',
  slam: 'knock', rush: 'knock', swing: 'face', blast: 'knock',
}
export function hurtOf(attack = {}, kind) {
  return attack.hurt ?? HURTS[attack.name] ??
    (kind === 'ranged' ? 'shot' : attack.dash || attack.damage >= 18 ? 'knock' : 'face')
}
// Where a blow came from, relative to the hero's facing: front within
// 60 degrees, back beyond 120, else the side (+1 left, -1 right).
export function fromOf(rel) {
  const a = Math.abs(rel)
  return a <= Math.PI/3 ? 'front' : a >= Math.PI*2/3 ? 'back' : rel > 0 ? 'left' : 'right'
}
