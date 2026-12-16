// Every combat timing in one place. Seconds unless the name says frames
// (1 frame = 1/60 s). Sources are research/combat.md §9 and
// the deep combat research §10. The studio published none of the windows,
// so all of these are starting values to tune in playtests.

// The danger sense warns before an attack lands. A shot from off screen gets
// longer, so the player can still find it.
export const SENSE = { onScreen: .75, offScreen: 1.5 }

// The three telegraph tiers. A T1 attack can be dodged or parried, T2 only
// parried (an amber ring that turns crimson for the last moment), T3 only
// dodged (a cyan ring). Windups are per attack, in the roster.
export const TIER = { any: 1, parry: 2, dodge: 3 }

export const DODGE = {
  // The side-step: a low slide with a hand down (research/combat-animation.md
  // §4.4); 4.5 m in a third of a second read as a teleport.
  time: .4,           // how long the dodge moves
  distance: 2.6,      // metres travelled
  // With no direction held: a back-flip away from the attacker.
  back: { time: .55, distance: 3, guard: .35 },
  // A perfect dodge of a close blow, or any charge: over the attacker's
  // head, to land at their back. Covered for the whole of it.
  vault: { time: .6, beyond: 1.3, close: 3 },
  guard: .15,         // invulnerable for the first part of a plain dodge
  perfect: .13,       // a dodge this close to contact is perfect
  slow: .3,           // world time scale after a perfect dodge
  slowTime: .45,      // held that long
  slowEase: .15,      // then eased back to full speed
  rest: .8,           // after any dodge the director holds attacks back this long
}

// A parry has to land in the crimson part of a T2 telegraph, or in the
// last moment before any T1 hit.
export const PARRY = { window: .2, stagger: 1.75, recover: .35, whiff: .45 }

// The four-hit string. Each hit winds up, is live, then recovers; the
// next press is buffered through the end of the current hit.
export const STRING = {
  hits: [
    { windup: .08, live: .06, recover: .16, damage: 1, knock: .4 },
    { windup: .08, live: .06, recover: .16, damage: 1, knock: .4 },
    { windup: .09, live: .06, recover: .17, damage: 1, knock: .5 },
    // The heavy last blow winds up longer: a spin or a dive needs it.
    { windup: .16, live: .08, recover: .22, damage: 1.5, knock: 3 },
  ],
  buffer: .2,
  reset: .6,       // idle this long and the string starts over
  reach: 2.2,      // a hit lands within this distance
  lunge: 4,        // a target this far beyond reach is closed on first
  lungeTime: .12,
}

// How blows push bodies (fight.js push; foe.js slides them to a stop).
export const KNOCK = { light: 1.6, heavy: 6, ko: 3.5, friction: 9, down: 1.8 }

export const LAUNCH = { hold: .3, rise: 4, float: 2.5, gravity: .3, slamPin: 5.5, airHits: 4 }

export const WEB = { shots: 6, refill: 1.75, wrapAt: 3, held: 4.5, strikeRange: 18, strikeTime: .3, wallPin: 2,
  // Web held past `hold` s acts on the target by what it is doing
  // (research/combat-web-gadgets.md §7.1-7.2): a gun yanked away, a far
  // enemy reeled in to `pullTo` m and punched, legs yanked from under one
  // in reach, a stunned one swung round and thrown, a downed one pinned.
  // A pin takes `pinAt` lines on him first, or a ground blow within
  // `pounded` s, and costs a second shot.
  hold: .25, yankRange: 15, pullTo: 1.2, pullTime: .3, pullStun: .5, yankDown: 1.2,
  throwSpeed: 9, throwReach: 7, pin: 3, pinAt: 2, pounded: 2.5 }

export const FOCUS = { perHit: 1/15, airBonus: 1.5, bars: 1, most: 3, finisher: 1, finisherTime: 2.7, healPerBar: 35 }

// Freeflow's rule: the chain lives while you keep hitting. A blow that
// lands on nobody, or a hit taken, ends it; so does 2 s without a hit.
export const COMBO = { idle: 2, special: 8 }

// Only the hero and the one hit freeze; the camera and everyone else keep
// moving. The studied footage showed no full-screen freeze.
export const HOLD = { light: 3, last: 5, launch: 5, heavy: 7, parry: 6, finisher: 8 }

// How hard each blow lands, by the chain's tier (combat variety
// research §10.3): frames of hit-stop, the push a weak blow may give
// (never enough to floor), and a short slow beat of the world as Freeflow
// starts, on each knockout and, longest, on the fight's last blow.
export const IMPACT = {
  stop: { weak: 2, flow: 3, critical: 4, heavy: 5, ko: 5, final: 6 },
  weakPush: 1.6,
  entry: { scale: .6, time: .2 }, ko: { scale: .5, time: .25 }, final: { scale: .35, time: .33 },
}

// A critical: a single press in the last `late` share of the whole blow
// (windup to recovery), or within `grace` s after it ends, lands harder
// and counts twice. Mashing never does, nor two blows running.
export const CRITICAL = { late: .15, grace: .05 }

export const HERO = { health: 100, flinch: .5, guardAfterHit: .6, shaken: .9 }

// How long each kind of blow on the hero holds him (combat variety
// research §14): a bullet a short flinch, a shove a stumble, a knockdown down on
// the floor and back up. `cancel` is how much of the flinch is left when
// Evade may cut it short (a knockdown only as he gets up); `back` is how
// far the blow throws him.
export const HURT = {
  face: { time: .5, back: .3 }, gut: { time: .55, back: .25 }, bat: { time: .7, back: .5 },
  shot: { time: .45, back: .15 }, shock: { time: .5, back: 0 }, heavy: { time: .8, back: .9 },
  knock: { time: 1.1, back: 1.8, guard: 1.3 },
  cancel: .25, getUp: .35,
}

export const DIRECTOR = {
  tokens: 1,
  opening: 1.6,        // nobody swings in the first moments of a fight
  afterHurt: 1.1,      // nor for a beat after the hero takes a hit
  surge: [6, 10],      // the intensity meter lets a second attacker in this often
  proximity: .4,       // standing next to an enemy this long earns it a turn
  pressure: 2.5,       // but no more often than this
  chase: 2.5,          // a token holder that chases longer than this can lose it
  ranged: { cooldown: [3, 4], window: [1.5, 2], shooters: 2, gap: .4, meleeSlow: 1.9 },
  airAfter: 3,         // air actions before each one may end the ranged cooldown
  airChance: .5,
  ring: 6,             // enemies allowed in the inner ring
  inner: [2.6, 4.5],   // the ring around the hero, metres
  outer: [6, 9],       // where the rest wait
  climb: 30,           // positioning iterations per enemy per decision
}

// Higher difficulty scales enemies, as the studied game's own settings do.
export const DIFFICULTY = {
  friendly: { health: .7, damage: .6, cadence: .8, window: 1.5, flank: 0, pincer: false },
  amazing: { health: 1, damage: 1, cadence: 1, window: 1, flank: .6, pincer: true },
  spectacular: { health: 1.3, damage: 1.4, cadence: 1.2, window: .85, flank: 1, pincer: true },
}

// The crowd's tactics (tactics.js; research/enemy-ai.md C1, C2, C10).
export const TACTICS = {
  turn: { normal: 8, shield: 2.2, brute: 3 },   // how fast a foe turns to face the hero, rad/s
  behind: 2,                                    // this far off the hero's facing is behind, rad
  flank: { radius: 3.4, orbit: 1.6, settle: .6, extra: .75, every: [7, 11] },
  pincer: { every: [10, 15], apart: 2.1, lead: .9, camping: 2.5 },
  morale: { wounded: .25, breather: 3, distance: 8, thin: 1/3, hesitate: .85 },
}
