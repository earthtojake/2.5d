// The street factions' fighters, as data. Each fills one role from
// a modern open-city brawler's roster with an original design (research/combat-sm2-deep.md
// §10). Health is in light hits. Every attack names its telegraph tier
// (1 dodge or parry, 2 parry only, 3 dodge only), its windup in seconds,
// its reach in metres and its damage to the hero.
//
// Traits:
//   front     hits and webs from the front glance off
//   armour    light hits do not flinch it while it attacks
//   grounded  cannot be launched
//   webproof  webs and yanks fail
//   airOnly   takes damage only while airborne or stunned
//   breakout  breaks out of a ground string after this many hits
//   flying    out of melee reach until knocked down

export const ROSTER = {
  scrapper: {
    health: 6, speed: 5.2, range: 1.8, kind: 'melee',
    attacks: [
      { name: 'club', tier: 1, windup: .55, reach: 2, damage: 8, chain: 3, gap: .45 },
      { name: 'shove', tier: 2, windup: .85, reach: 1.8, damage: 10, weight: .25 },
    ],
  },
  darter: {
    health: 5, speed: 7, range: 7, kind: 'melee',
    attacks: [
      { name: 'lunge', tier: 1, windup: .5, reach: 8, damage: 10, dash: 7 },
      { name: 'flurry', tier: 2, windup: .8, reach: 2, damage: 12, weight: .4 },
    ],
  },
  spotter: {
    health: 4, speed: 4, range: 14, kind: 'ranged', disarm: true,
    attacks: [{ name: 'burst', tier: 1, windup: .6, reach: 30, damage: 5, rounds: 6, misses: 4 }],
  },
  sniper: {
    health: 4, speed: 3.5, range: 26, kind: 'ranged', disarm: true,
    attacks: [{ name: 'rail', tier: 3, windup: 1.8, reach: 60, damage: 25, window: 4/60 }],
  },
  bulwark: {
    health: 10, speed: 3.6, range: 1.8, kind: 'melee', traits: { front: true },
    attacks: [
      { name: 'bash', tier: 2, windup: .9, reach: 2, damage: 14 },
      { name: 'jab', tier: 1, windup: .5, reach: 1.8, damage: 7 },
    ],
  },
  breaker: {
    health: 30, speed: 4.2, range: 2.4, kind: 'melee', menace: true,
    traits: { armour: true, grounded: true }, lightScale: .5, stunScale: 2,
    attacks: [
      { name: 'chop', tier: 2, windup: 1, reach: 2.6, damage: 22, stun: 2 },
      { name: 'sweep', tier: 3, windup: 1, reach: 3.2, damage: 20, all: true },
      { name: 'charge', tier: 1, windup: .7, reach: 9, damage: 18, dash: 9 },
    ],
  },
  hound: {
    health: 8, speed: 8, range: 1.6, kind: 'melee',
    traits: { breakout: 2, airHelpless: true }, explodes: 1.5,
    attacks: [
      { name: 'bite', tier: 1, windup: .4, reach: 1.8, damage: 6, chain: 2, gap: .3 },
      { name: 'pounce', tier: 3, windup: .9, reach: 5, damage: 12, pin: 1 },
      { name: 'jam', tier: 0, windup: 1.2, reach: 6, damage: 0, jam: true, weight: .2 },
    ],
  },
  kite: {
    health: 3, speed: 6, range: 12, kind: 'ranged', traits: { flying: true },
    attacks: [{ name: 'beam', tier: 3, windup: 1.2, reach: 25, damage: 15 }],
  },
  trapper: {
    health: 6, speed: 4.5, range: 10, kind: 'ranged',
    attacks: [
      { name: 'gas', tier: 1, windup: .7, reach: 14, damage: 4, area: 3, linger: 3, whenStill: 1.5 },
      { name: 'net', tier: 3, windup: .8, reach: 16, damage: 6, whenAirborne: 3 },
    ],
  },
  cinder: {
    health: 12, speed: 4.5, range: 2, kind: 'melee',
    traits: { webproof: true, airOnly: true },
    attacks: [
      { name: 'spray', tier: 3, windup: .8, reach: 3.2, damage: 15, all: true },
      { name: 'brand', tier: 2, windup: .8, reach: 2, damage: 12 },
    ],
  },
  colossus: {
    health: 45, speed: 3.6, range: 2.6, kind: 'melee', menace: true,
    traits: { grounded: true, armour: true }, finisherShare: 1/3,
    attacks: [
      { name: 'slam', tier: 1, windup: .65, reach: 2.8, damage: 16, chain: 3, gap: .5, last: [2, 3] },
      { name: 'rush', tier: 3, windup: 1, reach: 14, damage: 24, dash: 14, heard: true },
    ],
  },
}

// Groups for street incidents, by how far the player has come.
export const RECIPES = {
  early: [['scrapper', 4], ['spotter', 1]],
  mid: [['scrapper', 3], ['bulwark', 1], ['spotter', 2], ['darter', 1]],
  late: [['scrapper', 3], ['darter', 1], ['trapper', 1], ['hound', 1], ['spotter', 1]],
  menace: [['breaker', 1], ['scrapper', 3]],
}
