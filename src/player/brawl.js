import * as T from 'three'
import { BLOWS, blowFor, dirOf, finisherFor, takedownFor } from '../game/combat/moves.js'

// The hero's fighting moves, laid over whatever pose the body already has
// (research/combat-animation.md §4.2–4.4, combat variety research §10,
// §14). A move is a list of keys: where the whole body sits and turns (a
// step in, a hop, a flip), how the hips, chest and head turn, and where
// each arm and leg points, in the body's own frame (feet on the floor,
// facing +Z, left along +X). Directions use the side's sign s (+1 left,
// -1 right) so one entry serves both hands; `off` and `base` are the other
// arm and leg. Nothing hangs idle: the hand not striking guards the chin
// or swings out to balance a kick, the leg not kicking is planted and bent
// under the body, and every blow steps in and turns the hips with it.
//
// One key is the contact (`c`): the moment the fight says the blow lands.
// The move is played fast enough to reach it then, holds there for the
// hit-stop, and comes home. Limbs point, rather than add angles, so a
// blow lands the same from a stand, a run or a fall.
//
// Where the target is decides which way the body faces at the contact
// (`face`, set with the blow in combat/moves.js): ahead for most blows, beside for a backfist or side kick,
// behind for a back elbow or mule kick. The street turns the hero to his
// target the moment a blow starts; the body turns from where it faced
// over the windup instead (see `pivot`), so a blow at someone behind is a
// back kick, not a snap round.

const L = (upper, fore) => ({ upper, fore })
// The low, wide guard the hero waits in, and a fist drawn to the chin.
const GUARD = { upper: s => [s*.55, -.6, .4], fore: s => [s*.15, .45, .9] }
const CHAMBER = { upper: s => [s*.35, -.75, -.2], fore: s => [s*.05, .95, .35] }
const STAND = { upper: () => [0, -1, .05], fore: () => [0, -1, -.05] }
const pose = (p, s) => ({ upper: p.upper(s), fore: p.fore(s) })
const guard = s => pose(GUARD, s), chamber = s => pose(CHAMBER, s)
// A straight punch down the centre line; an arm flung out and back to
// balance a kick; an arm swung back behind a lunge.
const straight = s => L([-s*.12, .12, 1], [-s*.1, .1, 1])
const balance = s => L([s*.85, .05, -.35], [s*.55, .45, -.3])
const reachBack = s => L([s*.35, -.4, -.85], [s*.2, -.2, -.95])
// Legs: the base, knee bent over the foot; a leg stepped forward; one
// pushing off behind; a knee drawn up in front, shin hanging.
const plant = s => L([s*.2, -.95, .12], [s*.06, -.96, -.22])
const lead = s => L([s*.16, -.85, .5], [s*.04, -.97, -.12])
const trail = s => L([s*.14, -.88, -.45], [s*.04, -.75, -.65])
const knee = s => L([s*.08, .2, 1], [s*.03, -.97, .1])
const tuck = s => ({ leg: L([s*.2, .2, 1], [0, -1, -.3]), base: L([-s*.2, .2, 1], [0, -1, -.3]) })
const spread = s => ({ arm: L([s*.8, .2, .2], [s*.8, .2, .3]), off: L([-s*.8, .2, .2], [-s*.8, .2, .3]) })
// In the air, the legs hang bent, one ahead of the other.
const dangle = s => ({ leg: L([s*.12, -.6, .6], [s*.03, -.95, -.25]), base: L([-s*.12, -.85, -.2], [-s*.03, -.7, -.7]) })
const stance = s => ({ leg: plant(s), base: plant(-s) })
// A mule kick: bowed forward over the base leg, heel driven straight back.
const mule = s => ({
  leg: L([s*.08, -.3, -1], [s*.04, -.22, -1]), base: L([-s*.15, -.92, .3], [-s*.04, -.96, -.25]),
  arm: L([s*.3, -.55, .75], [s*.1, -.25, .95]), off: L([-s*.3, -.55, .75], [-s*.1, -.25, .95]),
})

// A direction toward the target, as the body sees it once it has turned
// `yaw` degrees about its own up (for blows thrown mid-spin).
function turned(d, yaw) {
  const a = -yaw*Math.PI/180, c = Math.cos(a), n = Math.sin(a)
  return [d[0]*c+d[2]*n, d[1], -d[0]*n+d[2]*c]
}

export const MOVES = {}
// `up` marks a move that puts him on the floor: until that age he is down
// and the player cannot move him (game/play.js).
// A fall (`lies`) has the times it is lying flat and starts getting up:
// one from the side turns away from the blow over the first, holds that
// way on the floor, and comes round to the root as he rises.
function move(name, keys, { face = BLOWS[name]?.face ?? 'fwd', jitter = false, up = 0, lies = null } = {}) {
  const k = keys(1)
  const c = k.find(x => x.c)?.t ?? k[Math.max(1, k.length-2)].t
  MOVES[name] = { keys, c, rise: k[1].t, hold: k[k.length-2].t, length: k[k.length-1].t, face, jitter, up, lies }
}

// ---- punches (§4.3): every blow steps in and turns the hips and
// shoulders through it; the other hand comes up to guard.
move('jab', s => [
  { t: 0 },
  { t: .05, root: [-.05, 0, -.15], hips: 8, spine: [10, 12, 0], arm: chamber(s), off: guard(-s), ...stance(s) },
  { t: .12, c: true, root: [.35, 0, -.1], hips: -15, spine: [-26, 14, 0],
    arm: { upper: [-s*.06, .14, 1], fore: [-s*.1, .1, 1] }, off: chamber(-s), leg: lead(s), base: trail(-s) },
  { t: .22, root: [.3, 0, -.12], hips: -8, spine: [-12, 14, 0], arm: guard(s), off: guard(-s), leg: lead(s), base: plant(-s) },
  { t: .32 },
])
move('cross', s => [
  { t: 0 },
  { t: .06, root: [-.05, 0, -.16], hips: 15, spine: [18, 12, 0], arm: chamber(s), off: guard(-s), ...stance(s) },
  { t: .14, c: true, root: [.45, 0, -.08], hips: -35, spine: [-48, 18, 0],
    arm: { upper: [-s*.15, .12, 1], fore: [-s*.12, .08, 1] }, off: chamber(-s), leg: trail(s), base: lead(-s) },
  { t: .25, root: [.4, 0, -.12], hips: -15, spine: [-20, 16, 0], arm: guard(s), off: guard(-s), leg: plant(s), base: lead(-s) },
  { t: .36 },
])
move('hook', s => [
  { t: 0 },
  { t: .07, root: [0, 0, -.18], hips: 25, spine: [30, 10, -5],
    arm: { upper: [s*.8, -.2, -.1], fore: [s*.2, .4, .9] }, off: chamber(-s), ...stance(s) },
  { t: .15, c: true, root: [.3, -s*.1, -.12], hips: -40, spine: [-58, 12, 8],
    arm: { upper: [s*.95, .15, .3], fore: [-s*.95, .05, .35] }, off: chamber(-s), leg: lead(s), base: plant(-s) },
  { t: .27, root: [.3, -s*.1, -.12], hips: -18, spine: [-24, 14, 0], arm: guard(s), off: guard(-s), ...stance(s) },
  { t: .38 },
])
// A short elbow across the jaw: the point of it leads, the forearm folds.
move('elbow', s => [
  { t: 0 },
  { t: .06, root: [0, 0, -.14], hips: 18, spine: [24, 10, 0], arm: L([s*.6, -.5, .1], [s*.1, .55, .8]), off: guard(-s), ...stance(s) },
  { t: .14, c: true, root: [.3, -s*.05, -.14], hips: -38, spine: [-55, 14, 6],
    arm: L([-s*.05, .22, 1], [-s*.95, .1, -.3]), off: chamber(-s), leg: lead(s), base: trail(-s) },
  { t: .26, root: [.28, 0, -.12], hips: -14, spine: [-18, 10, 0], arm: guard(s), off: guard(-s), leg: lead(s), base: plant(-s) },
  { t: .36 },
])
// Level drops, the body dips toward the fist, and it rips into the ribs.
move('bodyhook', s => [
  { t: 0 },
  { t: .07, root: [0, s*.08, -.2], hips: 22, spine: [26, 22, -10], arm: L([s*.7, -.6, -.1], [s*.2, .3, .9]), off: guard(-s), ...stance(s) },
  { t: .17, c: true, root: [.3, -s*.05, -.3], hips: -40, spine: [-50, 30, -14], head: [-10, 0],
    arm: L([s*.85, -.4, .35], [-s*.8, .25, .55]), off: chamber(-s), leg: lead(s), base: trail(-s) },
  { t: .3, root: [.28, 0, -.15], hips: -15, spine: [-18, 12, 0], arm: guard(s), off: guard(-s), ...stance(s) },
  { t: .42 },
])
// The launcher: a dip, then up onto the toes, the fist through the chin.
move('uppercut', s => [
  { t: 0 },
  { t: .08, root: [.1, 0, -.3], spine: [15, 22, 0],
    arm: { upper: [s*.3, -.9, -.1], fore: [s*.1, .6, .8] }, off: guard(-s), leg: lead(s), base: plant(-s) },
  { t: .18, c: true, root: [.35, 0, .12], spine: [-22, -16, 0],
    arm: { upper: [s*.12, -.25, .95], fore: [s*.05, 1, .2] }, off: guard(-s),
    leg: L([s*.12, -.95, .25], [s*.03, -.98, -.1]), base: L([-s*.12, -.96, -.2], [-s*.03, -.9, -.4]) },
  { t: .35, root: [.35, 0, .05], spine: [-10, -6, 0],
    arm: { upper: [s*.2, .6, .7], fore: [s*.05, 1, .1] }, off: guard(-s), ...stance(s) },
  { t: .5 },
])
// Both hands take hold and pull down; the knee drives up into the gut.
move('knee', s => [
  { t: 0 },
  { t: .07, root: [.1, 0, -.1], spine: [0, 20, 0],
    arm: { upper: [s*.3, .3, 1], fore: [s*.1, .2, 1] }, off: { upper: [-s*.3, .3, 1], fore: [-s*.1, .2, 1] },
    leg: { upper: [s*.05, -.8, .5], fore: [0, -.9, -.4] }, base: plant(-s) },
  { t: .16, c: true, root: [.36, 0, .05], spine: [-10, -6, 0],
    arm: { upper: [s*.3, -.7, .6], fore: [s*.1, -.6, .8] }, off: { upper: [-s*.3, -.7, .6], fore: [-s*.1, -.6, .8] },
    leg: { upper: [s*.08, .85, .55], fore: [s*.05, -.7, .5] }, base: plant(-s) },
  { t: .28, root: [.4, 0, -.05], spine: [0, 10, 0], arm: guard(s), off: guard(-s),
    leg: { upper: [s*.05, -.6, .5], fore: [0, -.9, -.2] }, base: plant(-s) },
  { t: .42 },
])
// Both palms driven out from the hips: it shoves rather than cuts.
move('palm', s => [
  { t: 0 },
  { t: .08, root: [-.08, 0, -.22], hips: 6, spine: [0, 18, 0],
    arm: L([s*.45, -.75, -.35], [s*.1, .7, .7]), off: L([-s*.45, -.75, -.35], [-s*.1, .7, .7]), ...stance(s) },
  { t: .16, c: true, root: [.45, 0, -.18], body: [8, 0, 0], spine: [-6, 6, 0], head: [-6, 0],
    arm: L([s*.18, .05, 1], [s*.06, .35, .95]), off: L([-s*.18, .05, 1], [-s*.06, .35, .95]), leg: lead(s), base: trail(-s) },
  { t: .3, root: [.4, 0, -.15], spine: [0, 8, 0], arm: guard(s), off: guard(-s), leg: lead(s), base: plant(-s) },
  { t: .42 },
])
// Beside him: the arm folded across the chest whips out, back of the fist
// first, the eyes already on him.
move('backfist', s => [
  { t: 0 },
  { t: .05, root: [0, 0, -.1], spine: [-20, 6, 0], head: [0, 70],
    arm: L([-s*.4, -.1, .8], [-s*.7, .4, -.1]), off: guard(-s), ...stance(s) },
  { t: .13, c: true, root: [0, s*.3, -.08], hips: 12, spine: [28, 4, -6], head: [0, 75],
    arm: L([s*1, .18, .08], [s*.95, .25, -.12]), off: guard(-s), leg: L([s*.45, -.85, .1], [s*.1, -.98, 0]), base: plant(-s) },
  { t: .25, root: [0, s*.25, -.1], spine: [10, 4, 0], head: [0, 50], arm: guard(s), off: guard(-s), ...stance(s) },
  { t: .36 },
], { face: 'side' })
// Behind him: the elbow driven straight back into whoever is there, a
// look over the shoulder, a step back into it.
move('backelbow', s => [
  { t: 0 },
  { t: .05, root: [.05, 0, -.1], spine: [-18, 6, 0], head: [0, 40],
    arm: L([s*.4, -.5, .5], [s*.1, .5, .85]), off: guard(-s), ...stance(s) },
  { t: .12, c: true, root: [-.3, s*.05, -.12], hips: 22, spine: [40, -4, 0], head: [0, 80],
    arm: L([s*.3, .05, -1], [s*.15, .35, .9]), off: chamber(-s), leg: trail(s), base: plant(-s) },
  { t: .24, root: [-.25, 0, -.12], hips: 10, spine: [16, 0, 0], head: [0, 50], arm: guard(s), off: guard(-s), ...stance(s) },
  { t: .34 },
], { face: 'back' })
// Turning all the way round, the arm out like a club: the spin carries it.
move('spinfist', s => [
  { t: 0 },
  { t: .06, root: [0, 0, -.12], spine: [-24, 8, 0], arm: L([-s*.3, -.1, .9], [-s*.85, .3, .1]), off: guard(-s), ...stance(s) },
  { t: .2, c: true, root: [.25, s*.05, -.08], hips: 6, spine: [8, 4, -6], head: [0, 6],
    arm: L([s*.05, .18, 1], [-s*.12, .2, 1]), off: guard(-s), leg: lead(s), base: plant(-s) },
  { t: .32, root: [.2, 0, -.1], spine: [10, 4, 0], arm: guard(s), off: guard(-s), ...stance(s) },
  { t: .44 },
])
// Someone a few strides off: low, then the whole body behind the fist,
// the back leg long, the other arm swung back.
move('lungepunch', s => [
  { t: 0 },
  { t: .1, root: [-.05, 0, -.26], body: [8, 0, 0], hips: 14, spine: [16, 14, 0], arm: chamber(s), off: guard(-s), ...stance(s) },
  { t: .26, c: true, root: [.5, 0, -.1], body: [14, 0, 0], hips: -30, spine: [-40, 12, 0],
    arm: straight(s), off: reachBack(-s),
    leg: L([s*.12, -.55, .82], [s*.03, -.97, .2]), base: L([-s*.1, -.72, -.68], [-s*.04, -.45, -.89]) },
  { t: .4, root: [.45, 0, -.15], body: [4, 0, 0], hips: -12, spine: [-12, 10, 0], arm: guard(s), off: guard(-s), leg: lead(s), base: plant(-s) },
  { t: .54 },
])
// The same long step, the arm swung wide round into the jaw.
move('lungehook', s => [
  { t: 0 },
  { t: .1, root: [0, 0, -.2], hips: 25, spine: [32, 14, -5], arm: L([s*.85, -.25, -.2], [s*.2, .4, .9]), off: guard(-s), ...stance(s) },
  { t: .26, c: true, root: [.5, -s*.1, -.14], hips: -45, spine: [-60, 14, 8],
    arm: L([s*.95, .15, .3], [-s*.95, .05, .35]), off: chamber(-s),
    leg: L([s*.12, -.6, .78], [s*.03, -.97, .2]), base: L([-s*.1, -.72, -.68], [-s*.04, -.45, -.89]) },
  { t: .4, root: [.45, -s*.1, -.12], hips: -18, spine: [-24, 14, 0], arm: guard(s), off: guard(-s), leg: lead(s), base: plant(-s) },
  { t: .54 },
])
// Two running steps and a knee into the gut, both hands dragging him onto
// it; the base foot up on its toes.
move('runknee', s => [
  { t: 0 },
  { t: .1, root: [.1, 0, -.12], body: [10, 0, 0], hips: 10, spine: [10, 14, 0], arm: reachBack(s), off: guard(-s), leg: trail(s), base: lead(-s) },
  { t: .24, c: true, root: [.5, 0, .08], body: [-4, 0, 0], spine: [-8, -4, 0],
    leg: L([s*.06, .55, .84], [s*.03, -.92, -.3]), base: L([-s*.12, -.95, -.25], [-s*.03, -.9, -.45]),
    arm: L([s*.3, .3, .9], [s*.1, -.5, .85]), off: L([-s*.3, .3, .9], [-s*.1, -.5, .85]) },
  { t: .4, root: [.45, 0, -.06], leg: lead(s), base: plant(-s), arm: guard(s), off: guard(-s) },
  { t: .54 },
])
// A hop off the back foot, the fist cocked behind the ear, and the whole
// body coming down behind it.
move('leappunch', s => [
  { t: 0 },
  { t: .1, root: [0, 0, -.2], body: [6, 0, 0], hips: 16, spine: [20, 16, 0], arm: chamber(s), off: guard(-s), ...stance(s) },
  { t: .2, root: [.32, 0, .26], body: [-4, 0, 0], hips: 6, spine: [12, -4, 0],
    arm: L([s*.4, -.35, -.6], [s*.1, .85, .3]), off: L([-s*.3, .1, .9], [-s*.1, .3, .9]),
    leg: knee(s), base: L([-s*.1, -.8, -.55], [-s*.03, -.6, -.8]) },
  { t: .28, c: true, root: [.55, 0, .15], body: [8, 0, 0], hips: -22, spine: [-32, 16, 0],
    arm: L([-s*.1, .05, 1], [-s*.08, -.05, 1]), off: reachBack(-s),
    leg: L([s*.12, -.6, .78], [s*.03, -.97, .2]), base: L([-s*.1, -.7, -.7], [-s*.04, -.45, -.89]) },
  { t: .44, root: [.5, 0, -.05], hips: -10, spine: [-12, 10, 0], arm: guard(s), off: guard(-s), leg: lead(s), base: plant(-s) },
  { t: .58 },
])
// Shoulder first out of a sprint, the arm tucked across.
move('shoulder', s => [
  { t: 0 },
  { t: .05, root: [.1, 0, -.15], body: [16, 0, 0], hips: 20, spine: [26, 10, 0],
    arm: L([s*.25, -.9, .3], [-s*.35, .3, .9]), off: guard(-s), leg: lead(s), base: trail(-s) },
  { t: .12, c: true, root: [.5, 0, -.12], body: [22, 0, 0], hips: -10, spine: [-45, 14, 0], head: [-6, 0],
    arm: L([s*.2, -.92, .35], [-s*.4, .25, .88]), off: reachBack(-s),
    leg: L([s*.12, -.6, .78], [s*.03, -.97, .2]), base: trail(-s) },
  { t: .3, root: [.4, 0, -.1], body: [6, 0, 0], arm: guard(s), off: guard(-s), leg: lead(s), base: plant(-s) },
  { t: .44 },
])

// ---- kicks: hips and shoulders turn about a quarter together, the body
// leans away from the kicking leg, the arms swing to balance it.
move('frontkick', s => [
  { t: 0 },
  { t: .1, root: [-.04, 0, -.06], hips: 6, spine: [0, -8, 0], leg: knee(s), base: plant(-s), arm: guard(s), off: guard(-s) },
  { t: .2, c: true, root: [.25, 0, 0], hips: -18, spine: [-10, -16, 0], head: [8, 0],
    leg: L([s*.06, .25, 1], [s*.04, .3, 1]), base: plant(-s), arm: L([s*.5, -.5, -.4], [s*.3, .2, -.4]), off: guard(-s) },
  { t: .34, root: [.3, 0, -.05], leg: knee(s), base: plant(-s), arm: guard(s), off: guard(-s) },
  { t: .48 },
])
move('roundhouse', s => [
  { t: 0 },
  { t: .1, root: [.15, 0, -.05], hips: 10, spine: [12, 6, 0],
    leg: { upper: [s*.5, .2, .6], fore: [s*.2, -.9, .2] }, base: plant(-s),
    off: { upper: [-s*.5, -.3, -.8], fore: [-s*.3, .2, -.6] }, arm: guard(s) },
  { t: .22, c: true, root: [.4, -s*.1, 0], hips: -80, spine: [-60, -10, -25],
    leg: { upper: [s*.35, .5, .85], fore: [s*.2, .45, .9] }, base: pose(STAND, -s),
    arm: { upper: [s*.7, .2, -.6], fore: [s*.4, .3, -.6] }, off: { upper: [-s*.7, .2, -.6], fore: [-s*.4, .1, -.5] } },
  { t: .38, root: [.4, 0, -.08], hips: -30, spine: [-20, 6, -8],
    leg: { upper: [s*.2, -.5, .6], fore: [0, -.9, .2] }, base: plant(-s), arm: guard(s), off: guard(-s) },
  { t: .55 },
])
// The leg swung up high and straight, then chopped down through him.
move('axekick', s => [
  { t: 0 },
  { t: .07, root: [0, 0, -.08], leg: knee(s), base: plant(-s), arm: guard(s), off: guard(-s) },
  { t: .18, root: [.12, 0, .02], spine: [-6, -18, 0], leg: L([s*.1, .75, .6], [s*.06, .7, .65]), base: plant(-s),
    arm: balance(s), off: balance(-s) },
  { t: .3, c: true, root: [.3, 0, -.08], body: [12, 0, 0], spine: [0, 18, 0], head: [12, 0],
    leg: L([s*.08, -.3, .95], [s*.05, -.7, .7]), base: plant(-s), arm: guard(s), off: L([-s*.6, -.2, .5], [-s*.2, .4, .8]) },
  { t: .44, root: [.3, 0, -.12], leg: lead(s), base: plant(-s), arm: guard(s), off: guard(-s) },
  { t: .58 },
])
// Beside him: chambered knee, the heel driven out sideways, the body
// tipped away over the base leg.
move('sidekick', s => [
  { t: 0 },
  { t: .1, root: [0, -s*.05, -.06], spine: [16, -4, 10], head: [0, 75],
    leg: L([s*.75, .25, .25], [s*.05, -.95, .1]), base: plant(-s), arm: guard(s), off: guard(-s) },
  { t: .22, c: true, root: [0, s*.3, 0], body: [0, 0, 22*s], spine: [18, 0, 8], head: [0, 70],
    leg: L([s*1, .22, .05], [s*1, .28, 0]), base: plant(-s), arm: L([s*.5, -.4, .6], [s*.2, .3, .9]), off: balance(-s) },
  { t: .36, root: [0, s*.2, -.04], leg: L([s*.6, .1, .3], [s*.05, -.95, .1]), base: plant(-s), arm: guard(s), off: guard(-s) },
  { t: .5 },
], { face: 'side' })
// Behind him: bowed forward, the heel straight back into his gut.
move('backkick', s => [
  { t: 0 },
  { t: .08, root: [.05, 0, -.08], body: [10, 0, 0], head: [0, 30], leg: knee(s), base: plant(-s), arm: guard(s), off: guard(-s) },
  { t: .2, c: true, root: [-.15, 0, -.06], body: [42, 0, 0], spine: [8, -10, 0], head: [-35, 25], ...mule(s) },
  { t: .34, root: [-.1, 0, -.05], body: [12, 0, 0], leg: knee(s), base: plant(-s), arm: guard(s), off: guard(-s) },
  { t: .48 },
], { face: 'back' })
// The string's heavy: a full turn on one foot, the heel through the head
// at three quarters of it. The leg points at the target as the turned
// body sees it.
move('spinheel', s => {
  const at = [s*.2, .45, .88]
  return [
    { t: 0 },
    { t: .08, root: [.1, 0, -.2], body: [0, -40, 0], spine: [20, 14, 0], arm: guard(s), off: guard(-s), ...stance(s) },
    // Round on the base foot with the kicking knee drawn in and the arms
    // close, so the turn is quick; both open out only as the heel goes.
    { t: .25, root: [.3, 0, .15], body: [0, -210, 0], spine: [0, -10, -20],
      leg: L(turned([s*.15, .35, .9], -235*s), turned([s*.1, -.75, .6], -235*s)), base: plant(-s),
      arm: L([s*.5, -.3, .4], [s*.2, .6, .6]), off: L([-s*.5, -.3, .4], [-s*.2, .6, .6]) },
    { t: .34, c: true, root: [.5, 0, .2], body: [0, -280, 0], spine: [-20, -18, -25],
      leg: { upper: turned(at, -280*s), fore: turned(at, -280*s) }, base: pose(STAND, -s),
      arm: { upper: [s*.8, .1, 0], fore: [s*.7, .2, 0] }, off: { upper: [-s*.8, .1, 0], fore: [-s*.7, .2, 0] } },
    { t: .48, root: [.5, 0, 0], body: [0, -345, 0], spine: [-6, 10, 0], arm: guard(s), off: guard(-s), ...stance(s) },
    { t: .62, body: [0, -360, 0] },
  ]
})
// Acrobatic: a back flip, both feet up through the face. Limbs point in
// the turned body's frame: tipped back past upside down, its "down" is up
// and ahead, so that is where the legs point to meet the head.
move('flipkick', s => [
  { t: 0 },
  { t: .08, root: [.2, 0, -.35], spine: [0, 30, 0], arm: { upper: [s*.4, -.6, -.7], fore: [s*.2, -.4, -.8] },
    off: { upper: [-s*.4, -.6, -.7], fore: [-s*.2, -.4, -.8] }, ...stance(s) },
  { t: .26, c: true, root: [.5, 0, .6], body: [-150, 0, 0], spine: [0, -20, 0],
    leg: { upper: [s*.12, -.84, -.55], fore: [s*.1, -.84, -.55] }, base: { upper: [-s*.12, -.84, -.55], fore: [-s*.1, -.84, -.55] },
    arm: { upper: [s*.3, 1, -.2], fore: [s*.2, 1, -.1] }, off: { upper: [-s*.3, 1, -.2], fore: [-s*.2, 1, -.1] } },
  { t: .42, root: [.2, 0, .6], body: [-300, 0, 0], spine: [0, 10, 0],
    leg: { upper: [s*.2, -.2, 1], fore: [0, -1, -.2] }, base: { upper: [-s*.2, -.2, 1], fore: [0, -1, -.2] },
    arm: { upper: [s*.8, .2, .2], fore: [s*.8, .3, .2] }, off: { upper: [-s*.8, .2, .2], fore: [-s*.8, .3, .2] } },
  { t: .52, root: [0, 0, -.2], body: [-350, 0, 0], arm: guard(s), off: guard(-s), ...stance(s) },
  { t: .6, body: [-360, 0, 0] },
])
// Acrobatic finisher: coil low, hands to the floor, then out flat, both
// feet into the chest. Laid back flat, the body's "down" points ahead.
move('dropkick', s => [
  { t: 0 },
  { t: .2, root: [-.1, 0, -.3], body: [20, 0, 0], spine: [0, 35, 0],
    arm: { upper: [s*.3, -1, .5], fore: [s*.1, -1, .3] }, off: { upper: [-s*.3, -1, .5], fore: [-s*.1, -1, .3] },
    leg: { upper: [s*.1, -.5, .8], fore: [0, -.9, -.4] }, base: { upper: [-s*.1, -.5, .8], fore: [0, -.9, -.4] } },
  { t: .36, root: [.6, 0, .2], body: [-70, 0, 0], spine: [0, 0, 0],
    leg: { upper: [s*.1, -.9, .44], fore: [s*.08, -.9, .44] }, base: { upper: [-s*.1, -.9, .44], fore: [-s*.08, -.9, .44] },
    arm: { upper: [s*.4, .1, -.9], fore: [s*.4, .1, -.9] }, off: { upper: [-s*.4, .1, -.9], fore: [-s*.4, .1, -.9] } },
  { t: .42, c: true, root: [.8, 0, .25], body: [-85, 0, 0], spine: [0, -10, 0],
    leg: { upper: [s*.1, -.98, .2], fore: [s*.08, -.98, .2] }, base: { upper: [-s*.1, -.98, .2], fore: [-s*.08, -.98, .2] } },
  { t: .7, root: [.5, 0, -.3], body: [-10, 0, 0], spine: [0, 30, 0],
    arm: { upper: [s*.8, -.2, .4], fore: [s*.6, -.5, .4] }, off: { upper: [-s*.8, -.2, .4], fore: [-s*.6, -.5, .4] },
    leg: { upper: [s*.15, -.6, .7], fore: [0, -.9, -.3] }, base: { upper: [-s*.15, -.6, .7], fore: [0, -.9, -.3] } },
  { t: .95 },
])
// Off the ground at someone a few strides away: the knee up into the
// face, both hands pulling the head down onto it.
move('flyingknee', s => [
  { t: 0 },
  { t: .1, root: [-.05, 0, -.22], body: [10, 0, 0], spine: [0, 20, 0],
    arm: L([s*.35, -.7, -.45], [s*.2, -.3, -.8]), off: L([-s*.35, -.7, -.45], [-s*.2, -.3, -.8]), ...stance(s) },
  { t: .22, root: [.3, 0, .32], body: [-6, 0, 0], spine: [-10, -6, 0],
    leg: knee(s), base: L([-s*.1, -.85, -.4], [-s*.04, -.55, -.8]),
    arm: L([s*.35, 0, .9], [s*.1, .5, .85]), off: L([-s*.35, 0, .9], [-s*.1, .5, .85]) },
  { t: .3, c: true, root: [.55, 0, .4], body: [6, 0, 0], spine: [-14, 4, 0], head: [10, 0],
    leg: L([s*.05, .6, .8], [s*.03, -.9, -.35]), base: L([-s*.1, -.8, -.55], [-s*.04, -.5, -.85]),
    arm: L([s*.3, .35, .9], [s*.1, -.6, .8]), off: L([-s*.3, .35, .9], [-s*.1, -.6, .8]) },
  { t: .48, root: [.45, 0, 0], body: [4, 0, 0], leg: lead(s), base: plant(-s), arm: guard(s), off: guard(-s) },
  { t: .62 },
])
// A leaping turn into a kick, for someone off to the side or behind: the
// turn itself is the windup.
move('leapkick', s => [
  { t: 0 },
  { t: .1, root: [0, 0, -.25], spine: [-18, 16, 0], arm: L([-s*.5, -.2, .8], [-s*.3, .3, .9]), off: balance(-s), ...stance(s) },
  { t: .22, root: [.25, 0, .5], spine: [10, -4, 0],
    leg: L([s*.15, .2, .95], [s*.04, -.95, .2]), base: L([-s*.1, -.4, .9], [-s*.03, -.98, -.1]), arm: balance(s), off: balance(-s) },
  { t: .32, c: true, root: [.45, 0, .45], body: [0, 0, 14*s], spine: [6, -8, 6],
    leg: L([s*.3, .42, .86], [s*.22, .48, .85]), base: L([-s*.1, -.55, .7], [-s*.03, -.95, -.25]),
    arm: L([s*.6, .1, -.7], [s*.4, .3, -.6]), off: balance(-s) },
  { t: .5, root: [.4, 0, 0], leg: lead(s), base: plant(-s), arm: guard(s), off: guard(-s) },
  { t: .66 },
])
// Out of a sprint: down onto one hip, the leading foot sweeping his legs.
move('slidekick', s => [
  { t: 0 },
  { t: .06, root: [.2, 0, -.3], body: [-20, 0, 0], spine: [0, 20, 0], arm: guard(s),
    off: L([-s*.4, -.7, -.4], [-s*.1, -.95, -.1]), leg: knee(s), base: plant(-s) },
  { t: .2, c: true, root: [.9, 0, -.62], body: [-48, 0, 0], spine: [0, 24, 0], head: [20, 0],
    leg: L([s*.1, -.72, .68], [s*.06, -.7, .7]), base: L([-s*.3, -.75, .55], [-s*.05, -.1, -.99]),
    arm: guard(s), off: L([-s*.45, -.75, -.4], [-s*.15, -.95, -.2]) },
  { t: .4, root: [.9, 0, -.5], body: [-30, 0, 0], leg: L([s*.15, -.6, .8], [0, -.98, -.1]), base: plant(-s), arm: guard(s), off: guard(-s) },
  { t: .6 },
])

// ---- in the air, at a launched enemy.
move('airpunch', s => [
  { t: 0 },
  { t: .05, spine: [16, 6, 0], arm: chamber(s), off: guard(-s), ...dangle(s) },
  { t: .12, c: true, root: [.25, 0, 0], hips: -25, spine: [-40, 10, 0], arm: straight(s), off: chamber(-s), ...dangle(s) },
  { t: .24, spine: [-12, 6, 0], arm: guard(s), off: guard(-s), ...dangle(s) },
  { t: .34 },
])
move('airkick', s => [
  { t: 0 },
  { t: .07, body: [-10, 0, 0], leg: knee(s), base: L([-s*.12, -.85, -.2], [-s*.03, -.7, -.7]), arm: guard(s), off: guard(-s) },
  { t: .16, c: true, root: [.25, 0, .05], body: [-28, 0, 0], spine: [0, 10, 0],
    leg: L([s*.08, .2, 1], [s*.05, .25, 1]), base: L([-s*.1, -.2, .95], [-s*.03, -.95, .2]), arm: balance(s), off: balance(-s) },
  { t: .3, body: [-8, 0, 0], arm: guard(s), off: guard(-s), ...dangle(s) },
  { t: .42 },
])
move('airspin', s => {
  const at = [s*.2, .4, .9]
  // Arms kept in through the turn, out as it lands; the kicking knee drawn
  // up and pointed at him as the back comes round, then driven straight
  // out (a spinning back kick in the air).
  const tight = { arm: L([s*.5, -.3, .4], [s*.2, .6, .6]), off: L([-s*.5, -.3, .4], [-s*.2, .6, .6]) }
  const hang = L([-s*.12, -.85, -.2], [-s*.03, -.7, -.7])
  return [
    { t: 0 },
    { t: .05, body: [0, -35, 0], spine: [14, 10, 0], ...tight, ...dangle(s) },
    { t: .15, body: [0, -140, 0], leg: L(turned([s*.15, .2, .95], -140*s), turned([s*.1, -.85, -.5], -140*s)),
      base: hang, ...tight },
    { t: .22, c: true, root: [.2, 0, .05], body: [0, -195, 0], spine: [-14, -10, -18],
      leg: L(turned(at, -195*s), turned(at, -195*s)), base: hang,
      arm: L([s*.7, 0, -.2], [s*.5, .3, -.2]), off: L([-s*.7, 0, -.2], [-s*.5, .3, -.2]) },
    { t: .38, body: [0, -330, 0], arm: guard(s), off: guard(-s), ...dangle(s) },
    { t: .48, body: [0, -360, 0] },
  ]
})
// Both fists locked overhead and hammered down: he goes back to the floor.
move('airslam', s => [
  { t: 0 },
  { t: .12, root: [0, 0, .15], body: [-12, 0, 0], spine: [0, -16, 0],
    arm: L([s*.2, .95, .2], [-s*.2, .9, -.3]), off: L([-s*.2, .95, .2], [s*.2, .9, -.3]), ...dangle(s) },
  { t: .24, c: true, root: [.25, 0, .05], body: [30, 0, 0], spine: [0, 28, 0], head: [12, 0],
    arm: L([s*.12, -.35, .93], [s*.04, -.85, .5]), off: L([-s*.12, -.35, .93], [-s*.04, -.85, .5]),
    leg: L([s*.1, -.3, .9], [0, -.95, -.2]), base: L([-s*.1, -.3, .9], [0, -.95, -.2]) },
  { t: .38, body: [10, 0, 0], arm: guard(s), off: guard(-s), ...dangle(s) },
  { t: .5 },
])

// ---- at an enemy on the floor: a fist dropped on him from a hop,
// landing on one knee; a stamp.
move('groundpound', s => {
  const kneel = { leg: L([s*.18, -.4, .9], [s*.02, -.98, .1]), base: L([-s*.15, -.9, -.2], [-s*.04, -.2, -.98]) }
  return [
    { t: 0 },
    { t: .07, root: [.08, 0, .08], body: [-6, 0, 0], spine: [-10, -14, 0],
      arm: L([s*.4, .5, -.1], [s*.05, .95, .15]), off: balance(-s), ...stance(s) },
    // Dropping onto the knee, the fist coming over.
    { t: .15, root: [.18, 0, -.1], body: [12, 0, 0], spine: [-16, 4, 0], head: [10, 0],
      arm: L([s*.25, .25, .6], [s*.05, -.1, .95]), off: balance(-s), leg: lead(s), base: plant(-s) },
    { t: .22, c: true, root: [.35, 0, -.5], body: [32, 0, 0], spine: [-24, 22, 0], head: [20, 0],
      arm: L([s*.06, -.55, .83], [s*.02, -.97, .25]), off: L([-s*.7, -.1, -.5], [-s*.4, .2, -.6]), ...kneel },
    { t: .38, root: [.3, 0, -.45], body: [20, 0, 0], spine: [0, 12, 0], arm: guard(s), off: guard(-s), ...kneel },
    { t: .55 },
  ]
})
move('stomp', s => [
  { t: 0 },
  { t: .1, root: [.05, 0, .04], spine: [0, -8, 0], head: [20, 0],
    leg: L([s*.1, .45, .89], [s*.03, -.98, .1]), base: plant(-s), arm: guard(s), off: balance(-s) },
  { t: .2, c: true, root: [.25, 0, -.12], body: [8, 0, 0], spine: [-10, 16, 0], head: [30, 0],
    leg: L([s*.1, -.7, .7], [s*.03, -.99, .05]), base: plant(-s), arm: guard(s), off: balance(-s) },
  { t: .34, root: [.22, 0, -.1], leg: lead(s), base: plant(-s), arm: guard(s), off: guard(-s) },
  { t: .46 },
])
// A hop, and a knee dropped onto his chest, the shin trailing; the fist
// follows it down.
move('kneedrop', s => {
  const on = { leg: L([s*.1, -.75, .65], [s*.03, -.1, -.99]), base: L([-s*.2, -.4, .9], [-s*.03, -.99, .1]) }
  return [
    { t: 0 },
    { t: .1, root: [.15, 0, .2], body: [-4, 0, 0], spine: [0, -8, 0], leg: knee(s), base: plant(-s),
      arm: L([s*.5, .4, .3], [s*.3, .7, .2]), off: balance(-s) },
    { t: .22, c: true, root: [.4, 0, -.45], body: [10, 0, 0], spine: [-10, 26, 0], head: [22, 0], ...on,
      arm: L([s*.3, -.5, .8], [s*.1, -.6, .8]), off: L([-s*.6, .1, -.4], [-s*.4, .3, -.5]) },
    { t: .38, root: [.35, 0, -.4], body: [8, 0, 0], spine: [0, 18, 0], ...on, arm: guard(s), off: guard(-s) },
    { t: .55 },
  ]
})
// Down onto one knee with the elbow driven point first into him.
move('elbowdrop', s => {
  const kneel = { leg: L([s*.18, -.4, .9], [s*.02, -.98, .1]), base: L([-s*.15, -.9, -.2], [-s*.04, -.2, -.98]) }
  return [
    { t: 0 },
    { t: .12, root: [.1, 0, .1], spine: [-20, -10, 0], arm: L([s*.5, .15, -.25], [-s*.45, .5, .35]), off: guard(-s), ...stance(s) },
    { t: .24, c: true, root: [.35, 0, -.5], body: [28, 0, 0], spine: [-30, 30, -8], head: [18, 0],
      arm: L([s*.15, -.85, .5], [-s*.6, .1, .8]), off: L([-s*.5, -.4, .6], [-s*.2, -.9, .3]), ...kneel },
    { t: .4, root: [.3, 0, -.45], body: [18, 0, 0], spine: [0, 14, 0], arm: guard(s), off: guard(-s), ...kneel },
    { t: .56 },
  ]
})
// Crouched over him, both fists locked together and hammered down.
move('hammer', s => {
  const crouch = { leg: lead(s), base: L([-s*.15, -.9, -.2], [-s*.04, -.3, -.95]) }
  return [
    { t: 0 },
    { t: .12, root: [.15, 0, -.25], spine: [0, -12, 0], head: [10, 0],
      arm: L([s*.2, .95, .2], [-s*.2, .9, -.3]), off: L([-s*.2, .95, .2], [s*.2, .9, -.3]), ...crouch },
    { t: .22, c: true, root: [.3, 0, -.4], body: [22, 0, 0], spine: [0, 30, 0], head: [20, 0],
      arm: L([s*.12, -.5, .86], [s*.04, -.9, .4]), off: L([-s*.12, -.5, .86], [-s*.04, -.9, .4]), ...crouch },
    { t: .36, root: [.25, 0, -.32], body: [12, 0, 0], arm: guard(s), off: guard(-s), ...crouch },
    { t: .5 },
  ]
})
// A shield in the way: hands on its top edge, over him in a roll, and a
// mule kick into his back on landing (the fight carries the hero past).
move('vaultkick', s => [
  { t: 0 },
  { t: .08, root: [0, 0, -.25], spine: [0, 20, 0],
    arm: L([s*.2, .5, 1], [s*.1, .4, 1]), off: L([-s*.2, .5, 1], [-s*.1, .4, 1]), ...stance(s) },
  { t: .2, root: [0, 0, .85], body: [70, 0, 0],
    arm: L([s*.25, -1, .1], [s*.15, -1, 0]), off: L([-s*.25, -1, .1], [-s*.15, -1, 0]), ...tuck(s) },
  // Balled up tight over the top, so the feet come round close.
  { t: .3, root: [0, 0, 1], body: [200, 0, 0], ...spread(s),
    leg: L([s*.2, .7, .7], [0, -.45, -.9]), base: L([-s*.2, .7, .7], [0, -.45, -.9]) },
  // Coming down already folded for it: the kicking knee drawn under him,
  // the heel up behind.
  { t: .41, root: [-.05, 0, .38], body: [338, 0, 0], arm: guard(s), off: guard(-s),
    leg: L([s*.08, -.75, .35], [s*.04, .2, -.98]), base: L([-s*.15, -.2, .95], [-s*.04, -.95, -.25]) },
  { t: .5, c: true, root: [-.1, 0, -.06], body: [385, 0, 0], head: [-30, 20], ...mule(s) },
  { t: .64, root: [0, 0, -.05], body: [370, 0, 0], arm: guard(s), off: guard(-s), ...stance(s) },
  { t: .78, body: [360, 0, 0] },
])
// Web-assisted: the off hand puts a line on them and hauls them in while
// the near fist waits cocked at the hip, then the cross meets them as
// they come (the yank turns the off shoulder back, which already brings
// the punching one forward).
move('webcross', s => [
  { t: 0 },
  { t: .05, spine: [-6, -6, 0], arm: chamber(s), off: L([-s*.05, .18, 1], [0, .18, 1]), ...stance(s) },
  { t: .11, root: [.08, 0, -.1], hips: -10, spine: [-18, 10, 0], arm: L([s*.3, -.6, .3], [s*.05, .5, .85]),
    off: L([-s*.45, -.55, -.35], [-s*.1, .8, .3]), leg: plant(s), base: trail(-s) },
  { t: .18, c: true, root: [.4, 0, -.08], hips: -35, spine: [-48, 18, 0],
    arm: straight(s), off: chamber(-s), leg: trail(s), base: lead(-s) },
  { t: .3, root: [.38, 0, -.12], spine: [-18, 14, 0], arm: guard(s), off: guard(-s), ...stance(s) },
  { t: .4 },
])

// The web strike: carried along the line, the web hand still out along
// it and the other flung back for balance, the knees drawn up as he
// flies; both feet go out as the zip ends and he meets the target (the
// fight's zip lasts the contact).
move('flykick', s => [
  { t: 0 },
  { t: .06, root: [0, 0, .1], body: [-10, 0, 0], spine: [-14, -6, 0], head: [-8, 0],
    arm: L([s*.08, .35, .94], [s*.04, .38, .92]), off: L([-s*.5, -.1, -.85], [-s*.3, .1, -.95]), ...tuck(s) },
  { t: .2, root: [.1, 0, .25], body: [-24, 0, 0], spine: [-8, -10, 0], head: [-4, 0],
    arm: L([s*.1, .3, .95], [s*.05, .3, .95]), off: L([-s*.7, .1, -.7], [-s*.5, .3, -.8]), ...tuck(s) },
  { t: .3, c: true, root: [.25, 0, .2], body: [-30, 0, 0], spine: [0, -6, 0], head: [8, 0],
    arm: L([s*.5, .2, -.5], [s*.35, .4, -.5]), off: balance(-s),
    leg: L([s*.1, -.05, 1], [s*.06, -.02, 1]), base: L([-s*.1, -.05, 1], [-s*.06, -.02, 1]) },
  { t: .45, root: [.15, 0, -.05], body: [-6, 0, 0], spine: [0, 10, 0], head: [0, 0],
    arm: guard(s), off: guard(-s), leg: lead(s), base: plant(-s) },
  { t: .6 },
])

// ---- Focus's finishers (combat/moves.js FINISHERS): a beating played
// over the whole lock, each contact one of the fight's beats. Between
// the blows nothing hangs: the hand not striking guards or is cocked for
// the next, the base leg stays planted, and the body steps in after him.
// Standing in front of him: two hooks to the body, an uppercut, both
// hands out to put a web on him and yank him onto a knee, then a full
// spin and the heel through his head to the floor.
move('flurry', s => {
  const at = [s*.2, .45, .88]
  return [
    { t: 0 },
    { t: .14, root: [-.05, 0, -.2], hips: 12, spine: [14, 16, 0], head: [0, 0], arm: chamber(s), off: guard(-s), ...stance(s) },
    { t: .3, c: true, root: [.3, -s*.05, -.3], hips: -40, spine: [-50, 30, -14], head: [-10, 0],
      arm: L([s*.85, -.4, .35], [-s*.8, .25, .55]), off: chamber(-s), leg: lead(s), base: trail(-s) },
    { t: .42, root: [.3, 0, -.24], hips: 0, spine: [10, 22, 0], head: [-4, 0],
      arm: chamber(s), off: L([-s*.7, -.6, -.1], [-s*.2, .3, .9]), ...stance(s) },
    { t: .54, c: true, root: [.38, s*.05, -.3], hips: 40, spine: [50, 30, 14], head: [-10, 0],
      arm: chamber(s), off: L([-s*.85, -.4, .35], [s*.8, .25, .55]), leg: plant(s), base: lead(-s) },
    { t: .66, root: [.36, 0, -.3], hips: 10, spine: [15, 22, 0], head: [0, 0],
      arm: L([s*.3, -.9, -.1], [s*.1, .6, .8]), off: guard(-s), leg: lead(s), base: plant(-s) },
    { t: .8, c: true, root: [.5, 0, .1], hips: -20, spine: [-22, -16, 0], head: [-8, 0],
      arm: L([s*.12, -.25, .95], [s*.05, 1, .2]), off: guard(-s),
      leg: L([s*.12, -.95, .25], [s*.03, -.98, -.1]), base: L([-s*.12, -.96, -.2], [-s*.03, -.9, -.4]) },
    { t: .98, root: [.4, 0, -.06], body: [0, 0, 0], hips: 0, spine: [0, -4, 0], head: [0, 0],
      arm: L([s*.12, .2, 1], [s*.05, .25, 1]), off: L([-s*.12, .2, 1], [-s*.05, .25, 1]), ...stance(s) },
    { t: 1.16, root: [.2, 0, -.2], body: [-10, 0, 0], spine: [0, -10, 0],
      arm: L([s*.35, -.7, -.6], [s*.25, .2, .95]), off: L([-s*.35, -.7, -.6], [-s*.25, .2, .95]), leg: lead(s), base: trail(-s) },
    { t: 1.34, c: true, root: [.45, 0, .05], body: [0, 0, 0], spine: [-10, -6, 0],
      arm: L([s*.3, -.7, .6], [s*.1, -.6, .8]), off: L([-s*.3, -.7, .6], [-s*.1, -.6, .8]),
      leg: L([s*.08, .85, .55], [s*.05, -.7, .5]), base: plant(-s) },
    { t: 1.52, root: [.35, 0, -.1], body: [0, 0, 0], spine: [0, 10, 0], arm: guard(s), off: guard(-s), leg: lead(s), base: plant(-s) },
    { t: 1.68, root: [.4, 0, -.2], body: [0, -40, 0], spine: [20, 14, 0], arm: guard(s), off: guard(-s), ...stance(s) },
    { t: 1.86, root: [.55, 0, .15], body: [0, -200, 0], spine: [0, -10, -20],
      leg: L(turned([s*.4, .3, -.6], -200*s), turned([s*.3, -.5, -.6], -200*s)), base: plant(-s), ...spread(s) },
    { t: 1.98, c: true, root: [.7, 0, .2], body: [0, -290, 0], spine: [-20, -18, -25],
      leg: L(turned(at, -290*s), turned(at, -290*s)), base: pose(STAND, -s),
      arm: L([s*.8, .1, 0], [s*.7, .2, 0]), off: L([-s*.8, .1, 0], [-s*.7, .2, 0]) },
    { t: 2.2, root: [.7, 0, -.12], body: [0, -345, 0], spine: [-6, 14, 0], arm: guard(s), off: guard(-s), ...stance(s) },
    { t: 2.45, root: [.6, 0, -.08], body: [0, -360, 0], spine: [0, 6, 0], arm: guard(s), off: guard(-s), ...stance(s) },
    { t: 2.7, body: [0, -360, 0] },
  ]
})
// Behind him: turned into with an elbow (the body comes round over the
// windup, see pivot), the other fist, both hands on him and a knee, both
// fists on the back of his neck as he folds, then the leg swung high and
// the heel chopped down through him.
move('reversal', s => [
  { t: 0 },
  { t: .14, root: [0, 0, -.18], spine: [-20, 10, 0], head: [0, 30],
    arm: L([s*.6, -.5, .1], [s*.1, .55, .8]), off: guard(-s), ...stance(s) },
  { t: .34, c: true, root: [.25, -s*.05, -.14], hips: -38, spine: [-55, 14, 6], head: [0, 0],
    arm: L([-s*.05, .22, 1], [-s*.95, .1, -.3]), off: chamber(-s), leg: lead(s), base: trail(-s) },
  { t: .47, root: [.28, 0, -.15], hips: 5, spine: [14, 12, 0], arm: guard(s), off: chamber(-s), ...stance(s) },
  { t: .6, c: true, root: [.45, 0, -.1], hips: 35, spine: [48, 16, 0],
    arm: chamber(s), off: straight(-s), leg: lead(s), base: trail(-s) },
  { t: .76, root: [.4, 0, -.1], hips: 0, spine: [0, 14, 0],
    arm: L([s*.3, .3, 1], [s*.1, .2, 1]), off: L([-s*.3, .3, 1], [-s*.1, .2, 1]),
    leg: L([s*.05, -.95, .2], [0, -.9, -.4]), base: plant(-s) },
  { t: .92, c: true, root: [.45, 0, .05], spine: [-10, -6, 0],
    arm: L([s*.3, -.7, .6], [s*.1, -.6, .8]), off: L([-s*.3, -.7, .6], [-s*.1, -.6, .8]),
    leg: L([s*.08, .85, .55], [s*.05, -.7, .5]), base: plant(-s) },
  { t: 1.1, root: [.35, 0, .05], body: [0, 0, 0], spine: [0, -14, 0], head: [10, 0],
    arm: L([s*.2, .95, .2], [-s*.2, .9, -.3]), off: L([-s*.2, .95, .2], [s*.2, .9, -.3]), ...stance(s) },
  { t: 1.3, c: true, root: [.45, 0, -.25], body: [16, 0, 0], spine: [0, 30, 0], head: [20, 0],
    arm: L([s*.12, -.5, .86], [s*.04, -.9, .4]), off: L([-s*.12, -.5, .86], [-s*.04, -.9, .4]), leg: lead(s), base: plant(-s) },
  { t: 1.5, root: [.3, 0, -.06], body: [0, 0, 0], spine: [0, 0, 0], head: [0, 0],
    leg: knee(s), base: plant(-s), arm: guard(s), off: guard(-s) },
  { t: 1.68, root: [.32, 0, .02], spine: [-6, -18, 0], leg: L([s*.1, .9, .4], [s*.06, .95, .3]), base: plant(-s),
    arm: balance(s), off: balance(-s) },
  { t: 1.86, c: true, root: [.5, 0, -.08], body: [12, 0, 0], spine: [0, 18, 0], head: [14, 0],
    leg: L([s*.08, -.3, .95], [s*.05, -.7, .7]), base: plant(-s), arm: guard(s), off: L([-s*.6, -.2, .5], [-s*.2, .4, .8]) },
  { t: 2.1, root: [.45, 0, -.15], body: [4, 0, 0], spine: [0, 10, 0], head: [0, 0],
    leg: lead(s), base: plant(-s), arm: guard(s), off: guard(-s) },
  { t: 2.45, root: [.35, 0, -.1], body: [0, 0, 0], spine: [0, 6, 0], arm: guard(s), off: guard(-s), ...stance(s) },
  { t: 2.7 },
])
// On the floor: both wrists webbing him down, a second line at his legs,
// a hop and a knee dropped on his chest, a fist from there, then both
// fists locked and brought down.
move('pindown', s => {
  const low = { leg: lead(s), base: L([-s*.15, -.9, -.2], [-s*.04, -.3, -.95]) }
  const on = { leg: L([s*.1, -.75, .65], [s*.03, -.1, -.99]), base: L([-s*.2, -.4, .9], [-s*.03, -.99, .1]) }
  const pinning = L([-s*.3, -.6, .6], [-s*.1, -.9, .3])
  return [
    { t: 0 },
    { t: .12, root: [0, 0, .04], spine: [0, -10, 0], head: [10, 0],
      arm: L([s*.2, .6, .7], [s*.05, .7, .7]), off: L([-s*.2, .6, .7], [-s*.05, .7, .7]), ...stance(s) },
    { t: .28, c: true, root: [.1, 0, -.3], body: [18, 0, 0], spine: [0, 20, 0], head: [25, 0],
      arm: L([s*.2, -.5, .85], [s*.1, -.6, .8]), off: L([-s*.2, -.5, .85], [-s*.1, -.6, .8]), ...low },
    { t: .42, root: [.1, 0, -.26], body: [14, 0, 0], spine: [-14, 16, 0], head: [20, 0],
      arm: L([s*.2, -.2, .95], [s*.1, 0, 1]), off: guard(-s), ...low },
    { t: .56, c: true, root: [.15, 0, -.3], body: [16, 0, 0], spine: [-22, 22, 0], head: [24, 0],
      arm: L([s*.3, -.6, .75], [s*.2, -.7, .7]), off: guard(-s), ...low },
    { t: .78, root: [.25, 0, .25], body: [-4, 0, 0], spine: [0, -8, 0], head: [10, 0],
      leg: knee(s), base: plant(-s), arm: L([s*.5, .4, .3], [s*.3, .7, .2]), off: balance(-s) },
    { t: .98, c: true, root: [.45, 0, -.45], body: [10, 0, 0], spine: [-10, 26, 0], head: [22, 0], ...on,
      arm: L([s*.3, -.5, .8], [s*.1, -.6, .8]), off: L([-s*.6, .1, -.4], [-s*.4, .3, -.5]) },
    { t: 1.2, root: [.45, 0, -.42], body: [6, 0, 0], spine: [20, 10, 0], head: [20, 0], ...on,
      arm: L([s*.3, .9, -.2], [s*.05, .95, -.25]), off: pinning },
    { t: 1.38, c: true, root: [.47, 0, -.48], body: [20, 0, 0], spine: [-24, 26, 0], head: [24, 0], ...on,
      arm: L([s*.06, -.55, .83], [s*.02, -.97, .25]), off: pinning },
    { t: 1.6, root: [.45, 0, -.4], body: [4, 0, 0], spine: [0, -12, 0], head: [16, 0], ...on,
      arm: L([s*.2, .95, .2], [-s*.2, .9, -.3]), off: L([-s*.2, .95, .2], [s*.2, .9, -.3]) },
    { t: 1.82, c: true, root: [.47, 0, -.5], body: [24, 0, 0], spine: [0, 32, 0], head: [24, 0], ...on,
      arm: L([s*.12, -.5, .86], [s*.04, -.9, .4]), off: L([-s*.12, -.5, .86], [-s*.04, -.9, .4]) },
    { t: 2.08, root: [.45, 0, -.45], body: [14, 0, 0], spine: [0, 18, 0], head: [10, 0], ...on, arm: guard(s), off: guard(-s) },
    { t: 2.4, root: [.35, 0, -.15], body: [4, 0, 0], spine: [0, 8, 0], head: [0, 0], arm: guard(s), off: guard(-s), ...stance(s) },
    { t: 2.7 },
  ]
})
// Floating: a crouch and a leap up after him, a straight from each hand,
// a kick, both fists locked overhead and hammered down to send him to
// the street, then down after him onto one knee and a hand.
move('aircombo', s => {
  const landed = { arm: L([s*.2, -.9, .4], [s*.05, -.98, .1]), off: balance(-s),
    leg: L([s*.18, -.4, .9], [s*.02, -.98, .1]), base: L([-s*.15, -.9, -.2], [-s*.04, -.2, -.98]) }
  return [
    { t: 0 },
    { t: .14, root: [0, 0, -.3], body: [8, 0, 0], spine: [0, 20, 0], head: [-10, 0], arm: reachBack(s), off: reachBack(-s), ...stance(s) },
    { t: .32, root: [.15, 0, .7], body: [-6, 0, 0], spine: [0, -6, 0], head: [-14, 0],
      arm: chamber(s), off: guard(-s), leg: knee(s), base: L([-s*.1, -.85, -.4], [-s*.04, -.55, -.8]) },
    { t: .46, c: true, root: [.3, 0, .95], body: [0, 0, 0], hips: -25, spine: [-40, 4, 0], head: [-16, 0],
      arm: L([-s*.12, .35, .93], [-s*.1, .35, .93]), off: chamber(-s), ...dangle(s) },
    { t: .62, root: [.3, 0, 1.05], hips: 0, spine: [10, 0, 0], arm: guard(s), off: chamber(-s), ...dangle(s) },
    { t: .76, c: true, root: [.35, 0, 1.1], hips: 25, spine: [40, 4, 0],
      arm: chamber(s), off: L([s*.12, .35, .93], [s*.1, .35, .93]), ...dangle(s) },
    { t: .92, root: [.35, 0, 1.15], body: [-10, 0, 0], hips: 0, spine: [0, 0, 0], head: [-10, 0],
      leg: knee(s), base: L([-s*.12, -.85, -.2], [-s*.03, -.7, -.7]), arm: guard(s), off: guard(-s) },
    { t: 1.06, c: true, root: [.45, 0, 1.15], body: [-28, 0, 0], spine: [0, 10, 0],
      leg: L([s*.08, .3, .95], [s*.05, .35, .94]), base: L([-s*.1, -.2, .95], [-s*.03, -.95, .2]), arm: balance(s), off: balance(-s) },
    { t: 1.24, root: [.4, 0, 1.3], body: [-12, 0, 0], spine: [0, -16, 0], head: [-20, 0],
      arm: L([s*.2, .95, .2], [-s*.2, .9, -.3]), off: L([-s*.2, .95, .2], [s*.2, .9, -.3]), ...dangle(s) },
    { t: 1.42, c: true, root: [.5, 0, 1.1], body: [30, 0, 0], spine: [0, 28, 0], head: [12, 0],
      arm: L([s*.12, -.35, .93], [s*.04, -.85, .5]), off: L([-s*.12, -.35, .93], [-s*.04, -.85, .5]),
      leg: L([s*.1, -.3, .9], [0, -.95, -.2]), base: L([-s*.1, -.3, .9], [0, -.95, -.2]) },
    { t: 1.68, root: [.5, 0, .45], body: [10, 0, 0], spine: [0, 12, 0], head: [10, 0],
      arm: L([s*.6, .3, .2], [s*.4, .5, .2]), off: L([-s*.6, .3, .2], [-s*.4, .5, .2]), ...dangle(s) },
    { t: 1.86, root: [.5, 0, -.45], body: [18, 0, 0], spine: [0, 30, 0], head: [-10, 0], ...landed },
    { t: 2.2, root: [.5, 0, -.42], body: [14, 0, 0], spine: [0, 24, 0], head: [-6, 0], ...landed },
    { t: 2.45, root: [.4, 0, -.1], body: [2, 0, 0], spine: [0, 6, 0], head: [0, 0], arm: guard(s), off: guard(-s), ...stance(s) },
    { t: 2.7 },
  ]
})

// ---- the web-shooters (research/combat-web-gadgets.md §7.5). A tap is
// one hand out, wrist cocked; held, the line is used: reeled in to a
// punch, yanked, swung, pinned.
move('webshot', s => [
  { t: 0 },
  { t: .05, spine: [-18, 0, 0], arm: L([s*.05, .18, 1], [0, .18, 1]), off: guard(-s), ...stance(s) },
  { t: .1, c: true, root: [-.06, 0, 0], spine: [-14, -6, 0], arm: L([s*.08, .26, 1], [0, .3, .95]), off: guard(-s), ...stance(s) },
  { t: .2, spine: [-8, 0, 0], arm: guard(s), off: guard(-s), ...stance(s) },
  { t: .3 },
])
// A far one reeled in on the line, then the other fist meets him.
move('pullpunch', s => [
  { t: 0 },
  { t: .05, spine: [-20, 0, 0], arm: L([s*.05, .2, 1], [0, .2, 1]), off: guard(-s), ...stance(s) },
  { t: .16, root: [-.12, 0, -.1], body: [-8, 0, 0], spine: [22, -8, 0],
    arm: L([s*.4, -.6, -.45], [s*.1, .7, -.6]), off: chamber(-s), leg: lead(s), base: trail(-s) },
  { t: .3, c: true, root: [.4, 0, -.1], hips: 30, spine: [42, 14, 0],
    arm: reachBack(s), off: straight(-s), leg: trail(s), base: lead(-s) },
  { t: .42, root: [.35, 0, -.12], spine: [14, 10, 0], arm: guard(s), off: guard(-s), ...stance(s) },
  { t: .54 },
])
// The legs yanked out from under one in reach: both hands, a sit back.
move('yank', s => [
  { t: 0 },
  { t: .06, root: [.05, 0, -.1], spine: [-8, 14, 0],
    arm: L([s*.15, -.35, .92], [s*.05, -.3, .95]), off: L([-s*.15, -.35, .92], [-s*.05, -.3, .95]), leg: lead(s), base: plant(-s) },
  { t: .16, c: true, root: [-.25, 0, -.18], body: [-12, 0, 0], spine: [0, -12, 0],
    arm: L([s*.35, -.7, -.6], [s*.25, .2, .95]), off: L([-s*.35, -.7, -.6], [-s*.25, .2, .95]), leg: lead(s), base: trail(-s) },
  { t: .3, root: [-.2, 0, -.12], arm: guard(s), off: guard(-s), ...stance(s) },
  { t: .42 },
])
// A flyer hauled out of the air: arms up the line, then down hard.
move('yankdown', s => [
  { t: 0 },
  { t: .08, spine: [0, -14, 0], head: [-20, 0],
    arm: L([s*.2, .8, .55], [s*.1, .85, .5]), off: L([-s*.2, .8, .55], [-s*.1, .85, .5]), ...stance(s) },
  { t: .2, c: true, root: [0, 0, -.22], body: [15, 0, 0], spine: [0, 20, 0],
    arm: L([s*.4, -.8, -.4], [s*.2, -.3, .9]), off: L([-s*.4, -.8, -.4], [-s*.2, -.3, .9]), leg: lead(s), base: plant(-s) },
  { t: .34, root: [0, 0, -.12], arm: guard(s), off: guard(-s), ...stance(s) },
  { t: .46 },
])
// The gun yanked away: one hand out, then flung back over the shoulder.
move('disarm', s => [
  { t: 0 },
  { t: .07, spine: [-16, 0, 0], arm: L([s*.05, .2, 1], [0, .22, 1]), off: guard(-s), ...stance(s) },
  { t: .18, c: true, root: [-.15, 0, 0], spine: [30, -15, 0], head: [-6, 0],
    arm: L([s*.4, .6, -.7], [s*.2, .9, -.3]), off: guard(-s), leg: plant(s), base: trail(-s) },
  { t: .3, spine: [10, -4, 0], arm: guard(s), off: guard(-s), ...stance(s) },
  { t: .42 },
])
// A stunned one swung round on the line, a full turn, and let go into
// the others.
move('spinthrow', s => [
  { t: 0 },
  { t: .06, root: [0, 0, -.12], spine: [-10, 10, 0],
    arm: L([s*.12, .1, 1], [s*.05, .15, 1]), off: L([-s*.12, .1, 1], [-s*.05, .15, 1]), ...stance(s) },
  { t: .2, root: [0, 0, -.22], body: [0, -140, 0], spine: [20, 8, -12],
    arm: L([s*.45, .05, .9], [s*.4, .1, .9]), off: L([s*.1, .05, 1], [s*.3, .1, .95]), leg: lead(s), base: plant(-s) },
  { t: .36, root: [0, 0, -.22], body: [0, -290, 0], spine: [24, 6, -16],
    arm: L([s*.6, .15, .8], [s*.55, .2, .8]), off: L([s*.2, .1, .97], [s*.4, .15, .9]), leg: plant(s), base: lead(-s) },
  { t: .45, c: true, root: [.1, 0, -.12], body: [0, -360, 0], spine: [-30, 6, 0],
    arm: L([s*.2, .35, .95], [s*.1, .4, .9]), off: L([-s*.2, .35, .95], [-s*.1, .4, .9]), leg: lead(s), base: trail(-s) },
  { t: .6, body: [0, -360, 0], arm: guard(s), off: guard(-s), ...stance(s) },
  { t: .72, body: [0, -360, 0] },
])
// One on the floor pinned there: both wrists down at him.
move('webpin', s => {
  const low = { leg: lead(s), base: L([-s*.15, -.9, -.2], [-s*.04, -.3, -.95]) }
  return [
    { t: 0 },
    { t: .1, root: [0, 0, .05], spine: [0, -10, 0],
      arm: L([s*.2, .6, .7], [s*.05, .7, .7]), off: L([-s*.2, .6, .7], [-s*.05, .7, .7]), ...stance(s) },
    { t: .22, c: true, root: [.1, 0, -.3], body: [18, 0, 0], spine: [0, 20, 0], head: [25, 0],
      arm: L([s*.2, -.5, .85], [s*.1, -.6, .8]), off: L([-s*.2, -.5, .85], [-s*.1, -.6, .8]), ...low },
    { t: .4, root: [.1, 0, -.28], body: [14, 0, 0], arm: guard(s), off: guard(-s), ...low },
    { t: .55 },
  ]
})

// ---- evades (§4.4): a low slide to the side with a hand trailing on the
// ground; a back flip away; a vault over an attacker's head to land at
// his back. The fight moves the body; these lift, tip and turn it.
const slide = s => ({ root: [0, 0, -.35], body: [0, 0, -20*s], spine: [0, 25, 0],
  arm: L([s*.5, -.9, .2], [s*.2, -.95, .2]), off: guard(-s),
  leg: L([s*.45, -.85, .1], [s*.1, -1, 0]), base: L([-s*.2, -.6, .6], [-s*.05, -.97, -.2]) })
move('sidestep', s => [{ t: 0 }, { t: .08, ...slide(s) }, { t: .26, ...slide(s) }, { t: .4 }])
// The gunman's shot slipped, and a web sent back at him on the way.
move('countershot', s => {
  const shot = L([-s*.05, .2, 1], [0, .22, 1])
  return [{ t: 0 }, { t: .08, ...slide(s), off: shot }, { t: .14, c: true, ...slide(s), off: shot },
    { t: .28, ...slide(s) }, { t: .42 }]
})
move('backflip', s => [
  { t: 0 },
  { t: .06, root: [0, 0, -.2], spine: [0, 20, 0], arm: { upper: [s*.4, -.6, -.7], fore: [s*.2, -.4, -.8] },
    off: { upper: [-s*.4, -.6, -.7], fore: [-s*.2, -.4, -.8] }, ...stance(s) },
  { t: .16, root: [0, 0, .5], body: [-70, 0, 0], arm: { upper: [s*.4, .6, -.3], fore: [s*.25, .8, -.2] },
    off: { upper: [-s*.4, .6, -.3], fore: [-s*.25, .8, -.2] }, ...stance(s) },
  { t: .3, root: [0, 0, 1.1], body: [-195, 0, 0], ...tuck(s), ...spread(s) },
  { t: .45, root: [0, 0, .3], body: [-330, 0, 0],
    leg: { upper: [s*.15, -.8, .3], fore: [0, -1, 0] }, base: { upper: [-s*.15, -.8, .3], fore: [0, -1, 0] } },
  { t: .5, root: [0, 0, -.2], body: [-355, 0, 0], arm: guard(s), off: guard(-s) },
  { t: .55, body: [-360, 0, 0] },
])
move('vault', s => [
  { t: 0 },
  { t: .06, root: [0, 0, -.25], arm: { upper: [s*.2, .5, 1], fore: [s*.1, .4, 1] },
    off: { upper: [-s*.2, .5, 1], fore: [-s*.1, .4, 1] }, ...stance(s) },
  { t: .15, root: [0, 0, 1], body: [60, 0, 0], arm: { upper: [s*.2, .7, .7], fore: [s*.1, .9, .4] },
    off: { upper: [-s*.2, .7, .7], fore: [-s*.1, .9, .4] }, ...tuck(s) },
  { t: .28, root: [0, 0, 2], body: [180, 0, 0], arm: { upper: [s*.3, -1, 0], fore: [s*.2, -1, 0] },
    off: { upper: [-s*.3, -1, 0], fore: [-s*.2, -1, 0] }, ...tuck(s) },
  { t: .45, root: [0, 0, .8], body: [300, 0, 0], ...spread(s) },
  { t: .55, root: [0, 0, -.15], body: [355, 0, 0], arm: guard(s), off: guard(-s) },
  { t: .6, body: [360, 0, 0] },
])

// ---- taking a blow (combat variety research §14). Each takes the blow
// where it lands and from where it came: the head snapped back by a fist
// in the face, doubled over one to the gut, twisted away from one at the
// side, thrown forward by one in the back, a knee buckled by a club, a
// shoulder knocked back by a bullet, spun round by one from the side,
// rigid and shaking with a shock, stumbling back from a shove. `s` is the
// side the blow came from (+1 left).
move('hurtface', s => [
  { t: 0 },
  { t: .06, c: true, root: [-.22, 0, -.04], body: [-10, 0, 0], spine: [8, -22, 0], head: [-38, 12],
    arm: L([s*.5, -.2, .4], [s*.4, .5, .4]), off: L([-s*.55, -.3, .3], [-s*.3, .4, .5]),
    leg: L([s*.15, -.9, -.4], [s*.03, -.8, -.6]), base: plant(-s) },
  { t: .22, root: [-.3, 0, -.08], body: [-4, 0, 0], spine: [4, -6, 0], head: [-10, 4],
    arm: guard(s), off: L([-s*.3, -.4, .5], [-s*.2, .9, .3]), leg: trail(s), base: plant(-s) },
  { t: .48 },
])
move('hurtgut', s => {
  const clutch = { arm: L([s*.25, -.7, .6], [-s*.6, .1, .6]), off: L([-s*.25, -.7, .6], [s*.6, .1, .6]) }
  return [
    { t: 0 },
    { t: .07, c: true, root: [-.15, 0, -.14], body: [16, 0, 0], spine: [0, 40, 0], head: [10, 0], ...clutch,
      leg: L([s*.15, -.8, .5], [s*.03, -.95, -.25]), base: plant(-s) },
    { t: .3, root: [-.2, 0, -.18], body: [20, 0, 0], spine: [0, 34, 0], head: [6, 0], ...clutch, ...stance(s) },
    { t: .55 },
  ]
})
move('hurtside', s => [
  { t: 0 },
  { t: .06, c: true, root: [0, -s*.25, -.05], body: [0, -18, 14*s], spine: [-10, 6, 10], head: [-10, -30],
    arm: L([s*.6, .1, .2], [s*.4, .5, .1]), off: L([-s*.7, -.2, -.1], [-s*.5, .2, .2]),
    leg: L([s*.35, -.9, 0], [s*.1, -.99, 0]), base: plant(-s) },
  { t: .24, root: [0, -s*.32, -.06], body: [0, -8, 6*s], spine: [-4, 4, 4], arm: guard(s), off: guard(-s), ...stance(s) },
  { t: .5 },
])
move('hurtback', s => [
  { t: 0 },
  { t: .07, c: true, root: [.3, 0, -.03], body: [-6, 0, 0], spine: [0, -24, 0], head: [-26, 0],
    arm: L([s*.55, -.35, -.65], [s*.4, -.2, -.7]), off: L([-s*.55, -.35, -.65], [-s*.4, -.2, -.7]), leg: lead(s), base: trail(-s) },
  { t: .26, root: [.38, 0, -.08], body: [10, 0, 0], spine: [0, 12, 0], head: [6, 0], arm: guard(s), off: guard(-s), leg: lead(s), base: plant(-s) },
  { t: .5 },
])
move('hurtbat', s => {
  const buckled = { leg: L([s*.2, -.6, .5], [s*.03, -.4, -.9]), base: plant(-s) }
  return [
    { t: 0 },
    { t: .07, c: true, root: [-.3, -s*.15, -.2], body: [-8, -35, 10*s], spine: [12, -14, 14], head: [-30, -35],
      arm: L([s*.7, .3, -.1], [s*.5, .6, -.1]), off: L([-s*.4, -.6, .4], [-s*.1, -.6, .6]), ...buckled },
    { t: .32, root: [-.4, -s*.2, -.28], body: [6, -20, 4*s], spine: [4, 20, 4], head: [0, -10],
      arm: guard(s), off: L([-s*.3, -.7, .5], [-s*.1, -.95, .2]), ...buckled },
    { t: .7 },
  ]
})
// A hook to the jaw: the head whipped round away from it, the chest
// following, a step out to the side to stay up.
move('hurtjaw', s => [
  { t: 0 },
  { t: .06, c: true, root: [-.08, -s*.12, -.06], body: [0, -12, 6*s], spine: [-26, -4, 8], head: [-8, -55],
    arm: L([s*.6, -.1, .3], [s*.3, .6, .4]), off: L([-s*.7, -.3, .1], [-s*.5, .2, .2]),
    leg: L([s*.12, -.95, .1], [s*.03, -.98, -.1]), base: L([-s*.35, -.88, -.05], [-s*.08, -.99, 0]) },
  { t: .24, root: [-.12, -s*.2, -.06], body: [0, -6, 2*s], spine: [-8, 6, 2], head: [0, -15],
    arm: guard(s), off: L([-s*.4, -.4, .4], [-s*.2, .9, .3]), ...stance(s) },
  { t: .5 },
])
// Into the ribs: he folds toward the blow, the elbow clamped down over it.
move('hurtribs', s => [
  { t: 0 },
  { t: .07, c: true, root: [-.1, -s*.1, -.1], body: [6, 0, -6*s], spine: [10, 22, -12], head: [8, 15],
    arm: L([s*.3, -.85, .2], [-s*.3, .2, .9]), off: L([-s*.5, -.5, .4], [-s*.2, .7, .5]),
    leg: L([s*.2, -.85, .35], [s*.04, -.97, -.2]), base: plant(-s) },
  { t: .3, root: [-.15, -s*.12, -.12], body: [4, 0, -4*s], spine: [6, 18, -8], head: [4, 8],
    arm: L([s*.3, -.85, .25], [-s*.3, .25, .9]), off: guard(-s), ...stance(s) },
  { t: .55 },
])
// In the small of the back: arched, hips driven forward, a hand going to
// where it landed.
move('hurtkidney', s => [
  { t: 0 },
  { t: .07, c: true, root: [.22, 0, -.05], body: [-8, 0, 0], spine: [6, -26, 0], head: [-22, 10],
    arm: L([s*.3, -.7, -.6], [-s*.9, .2, -.3]), off: L([-s*.7, .1, .3], [-s*.5, .4, .4]), leg: lead(s), base: trail(-s) },
  { t: .26, root: [.3, 0, -.08], body: [6, 0, 0], spine: [4, 14, 0], head: [4, 0],
    arm: L([s*.3, -.7, -.6], [-s*.9, .2, -.3]), off: guard(-s), leg: lead(s), base: plant(-s) },
  { t: .5 },
])
// A bullet in the leg: it gives, he drops toward the other knee and grabs
// the thigh, then comes back up.
move('shotleg', s => {
  const drop = { leg: L([s*.15, -.55, .8], [s*.03, -.97, -.1]), base: L([-s*.12, -.75, -.3], [-s*.03, -.3, -.95]) }
  return [
    { t: 0 },
    { t: .06, c: true, root: [-.05, 0, -.18], body: [8, -10, 0], spine: [6, 20, 0], head: [-10, 0],
      arm: L([s*.2, -.9, .3], [s*.05, -.8, .6]), off: L([-s*.6, -.2, .3], [-s*.4, .3, .4]), ...drop },
    { t: .3, root: [-.05, 0, -.3], body: [10, -10, 0], spine: [0, 22, 0], arm: L([s*.2, -.9, .3], [s*.05, -.8, .6]), off: guard(-s), ...drop },
    { t: .62 },
  ]
})
// Shoved: thrown back off his feet, backpedalling, the arms thrown out
// for balance, until a step catches him.
move('shoved', s => [
  { t: 0 },
  { t: .08, c: true, root: [-.25, 0, -.04], body: [-12, 0, 0], spine: [0, -18, 0], head: [16, 0],
    arm: L([s*.6, .3, .6], [s*.4, .6, .6]), off: L([-s*.6, .2, .7], [-s*.4, .5, .7]),
    leg: L([s*.15, -.9, .4], [s*.04, -.97, -.1]), base: L([-s*.12, -.85, -.5], [-s*.03, -.9, -.4]) },
  { t: .3, root: [-.5, 0, -.08], body: [-6, 0, 0], spine: [0, -8, 0],
    arm: L([s*.8, .1, .3], [s*.6, .4, .3]), off: L([-s*.8, .2, .2], [-s*.6, .5, .2]),
    leg: L([s*.12, -.85, -.5], [s*.03, -.9, -.4]), base: plant(-s) },
  { t: .55, root: [-.55, 0, -.04], arm: guard(s), off: guard(-s), ...stance(s) },
  { t: .8 },
])
move('shotfront', s => {
  const hit = { arm: L([s*.4, -.6, -.6], [s*.2, -.7, -.6]), off: L([-s*.2, -.3, .9], [s*.95, .25, .1]) }
  return [
    { t: 0 },
    { t: .05, c: true, root: [-.12, 0, 0], spine: [22, -14, 0], head: [-14, -10], ...hit, ...stance(s) },
    { t: .2, root: [-.18, 0, -.04], spine: [12, 6, 0], ...hit, ...stance(s) },
    { t: .45 },
  ]
})
move('shotspin', s => [
  { t: 0 },
  { t: .06, c: true, root: [0, -s*.15, 0], body: [0, -70, 8*s], spine: [10, -10, 10], head: [-10, -20],
    arm: L([s*.8, .2, 0], [s*.6, .4, 0]), off: L([-s*.5, -.4, .4], [-s*.2, -.5, .6]),
    leg: L([s*.3, -.9, .1], [s*.08, -.99, 0]), base: plant(-s) },
  { t: .3, root: [0, -s*.3, -.12], body: [8, -100, 0], spine: [0, 24, 0],
    arm: L([s*.3, -.6, .6], [-s*.6, .2, .7]), off: L([-s*.3, -.7, .5], [s*.5, .1, .8]), ...stance(s) },
  { t: .55, root: [0, -s*.3, -.08], body: [0, -60, 0], arm: guard(s), off: guard(-s), ...stance(s) },
  { t: .8 },
])
move('shock', s => {
  const rigid = { root: [-.05, 0, .05], spine: [0, -18, 0], head: [-25, 0],
    arm: L([s*.6, -.45, .3], [s*.75, -.35, .3]), off: L([-s*.6, -.45, .3], [-s*.75, -.35, .3]),
    leg: L([s*.25, -.95, .1], [s*.1, -.99, 0]), base: L([-s*.25, -.95, .1], [-s*.1, -.99, 0]) }
  return [{ t: 0 }, { t: .04, c: true, ...rigid }, { t: .4, ...rigid }, { t: .5 }]
}, { jitter: true })
move('stagger', s => [
  { t: 0 },
  { t: .08, c: true, root: [-.35, 0, -.05], body: [-14, 0, 0], spine: [0, -14, 0], head: [-16, 0],
    arm: L([s*.8, .45, -.1], [s*.5, .8, .1]), off: L([-s*.75, .1, .4], [-s*.4, .6, .5]),
    leg: L([s*.12, -.8, -.55], [s*.03, -.7, -.7]), base: L([-s*.12, -.92, .35], [-s*.03, -.98, -.1]) },
  { t: .3, root: [-.55, 0, -.12], body: [-8, 0, 0], spine: [0, 10, 0],
    arm: L([s*.7, .2, .3], [s*.4, .6, .5]), off: balance(-s), leg: L([s*.12, -.9, .35], [s*.03, -.98, -.1]), base: trail(-s) },
  { t: .55, root: [-.6, 0, -.1], spine: [0, 12, 0], arm: guard(s), off: guard(-s), ...stance(s) },
  { t: .8 },
])
// Knocked down: off the feet onto the back, a beat there, then a kip-up
// into the guard (the fight's knockdown lasts 1.1 s).
move('knockdown', s => {
  const flat = { root: [-.2, 0, -.84], body: [-88, 0, 0], spine: [0, 6, 0], head: [12, 0],
    arm: L([s*.85, .25, .08], [s*.7, .45, .08]), off: L([-s*.85, .25, .08], [-s*.7, .45, .08]),
    leg: L([s*.15, -.95, .2], [s*.05, -.99, 0]), base: L([-s*.15, -.95, .2], [-s*.05, -.99, 0]) }
  return [
    { t: 0 },
    { t: .08, c: true, root: [-.15, 0, -.08], body: [-20, 0, 0], spine: [0, -18, 0], head: [-30, 0],
      arm: L([s*.7, .5, .2], [s*.5, .8, .2]), off: L([-s*.7, .5, .2], [-s*.5, .8, .2]),
      leg: L([s*.12, -.7, .7], [s*.03, -.9, .4]), base: plant(-s) },
    { t: .36, ...flat },
    { t: .66, ...flat },
    { t: .8, root: [-.2, 0, -.8], body: [-92, 0, 0], arm: L([s*.4, .9, .2], [s*.2, .3, .95]), off: L([-s*.4, .9, .2], [-s*.2, .3, .95]),
      leg: L([s*.1, .35, .93], [s*.03, -.6, .8]), base: L([-s*.1, .35, .93], [-s*.03, -.6, .8]) },
    { t: .92, root: [-.15, 0, -.45], body: [-35, 0, 0], spine: [0, 20, 0],
      arm: L([s*.4, -.6, .6], [s*.2, -.2, .95]), off: L([-s*.4, -.6, .6], [-s*.2, -.2, .95]),
      leg: L([s*.12, -.6, .8], [s*.03, -.95, -.2]), base: L([-s*.12, -.6, .8], [-s*.03, -.95, -.2]) },
    { t: 1.05, root: [-.1, 0, -.25], body: [8, 0, 0], spine: [0, 18, 0], arm: guard(s), off: guard(-s),
      leg: L([s*.25, -.8, .5], [s*.05, -.95, -.3]), base: L([-s*.25, -.8, .5], [-s*.05, -.95, -.3]) },
    { t: 1.2 },
  ]
}, { up: 1.05, lies: [.36, .66] })
// Knocked down from behind: face first, hands catching him, pushed up.
move('knockfwd', s => {
  // Face down: the body's ahead is the floor, so the arms lie out along
  // it, toward the head, the way they broke the fall.
  const flat = { root: [.2, 0, -.82], body: [84, 0, 0], head: [-24, 0],
    arm: L([s*.7, .55, .1], [s*.4, .85, .05]), off: L([-s*.7, .55, .1], [-s*.4, .85, .05]),
    leg: L([s*.12, -.98, .05], [s*.04, -.99, 0]), base: L([-s*.12, -.98, .05], [-s*.04, -.99, 0]) }
  return [
    { t: 0 },
    { t: .08, c: true, root: [.2, 0, -.05], body: [14, 0, 0], spine: [0, -20, 0], head: [-20, 0],
      arm: L([s*.5, -.3, -.7], [s*.4, -.2, -.8]), off: L([-s*.5, -.3, -.7], [-s*.4, -.2, -.8]), leg: lead(s), base: trail(-s) },
    { t: .36, ...flat },
    { t: .66, ...flat },
    { t: .85, root: [.15, 0, -.5], body: [45, 0, 0], spine: [0, 20, 0],
      arm: L([s*.3, -.4, .85], [s*.1, -.3, .95]), off: L([-s*.3, -.4, .85], [-s*.1, -.3, .95]),
      leg: L([s*.15, -.75, .65], [s*.03, -.25, -.97]), base: L([-s*.15, -.75, .65], [-s*.03, -.25, -.97]) },
    { t: 1.05, root: [.05, 0, -.25], body: [6, 0, 0], spine: [0, 18, 0], arm: guard(s), off: guard(-s),
      leg: L([s*.25, -.8, .5], [s*.05, -.95, -.3]), base: L([-s*.25, -.8, .5], [-s*.05, -.95, -.3]) },
    { t: 1.2 },
  ]
}, { up: 1.05, lies: [.36, .66] })
// Beaten: the legs go, the body falls away from the blow and lies still
// a long moment before he drags himself up.
move('deathfront', s => {
  const lying = { root: [-.25, 0, -.86], body: [-88, 0, 0], spine: [0, 4, 6], head: [0, 40],
    arm: L([s*.9, .3, .08], [s*.85, .4, .06]), off: L([-s*.85, .2, .06], [-s*.7, -.5, .06]),
    leg: L([s*.18, -.98, .05], [s*.06, -.99, 0]), base: L([-s*.08, -.96, .2], [-s*.02, -.99, .05]) }
  return [
    { t: 0 },
    { t: .1, c: true, root: [-.15, 0, -.1], body: [-18, 0, 0], spine: [0, -20, 0], head: [-35, 0],
      arm: L([s*.75, .45, .3], [s*.55, .7, .3]), off: L([-s*.6, .3, .5], [-s*.3, .6, .6]),
      leg: L([s*.15, -.8, .5], [s*.03, -.95, .2]), base: plant(-s) },
    { t: .3, root: [-.2, 0, -.55], body: [-45, 0, 0], spine: [0, 10, 0], head: [-20, 10],
      arm: L([s*.8, .3, .1], [s*.6, .5, .1]), off: L([-s*.7, .2, .3], [-s*.5, .4, .3]),
      leg: L([s*.15, -.5, .85], [s*.03, -.95, -.2]), base: L([-s*.15, -.5, .85], [-s*.03, -.95, -.2]) },
    { t: .62, ...lying },
    { t: 2.4, ...lying },
    { t: 2.9, root: [-.2, 0, -.4], body: [-15, 0, 0], spine: [0, 30, 0], head: [20, 0],
      arm: L([s*.3, -.9, .2], [s*.1, -.95, .2]), off: L([-s*.3, -.9, .2], [-s*.1, -.95, .2]),
      leg: L([s*.15, -.75, .65], [s*.03, -.25, -.97]), base: L([-s*.2, -.1, .98], [-s*.03, -.99, 0]) },
    { t: 3.3, root: [-.1, 0, -.2], arm: guard(s), off: guard(-s), ...stance(s) },
    { t: 3.6 },
  ]
}, { up: 3.3, lies: [.62, 2.4] })
move('deathback', s => {
  const lying = { root: [.3, 0, -.86], body: [86, 0, 0], spine: [0, 0, 8], head: [-10, 45],
    arm: L([s*.7, .7, -.08], [s*.5, .85, -.08]), off: L([-s*.5, -.8, -.12], [-s*.3, -.9, -.12]),
    leg: L([s*.12, -.98, .05], [s*.04, -.99, 0]), base: L([-s*.08, -.98, .05], [-s*.03, -.99, 0]) }
  const kneel = { leg: L([s*.15, -.75, .65], [s*.03, -.25, -.97]), base: L([-s*.15, -.75, .65], [-s*.03, -.25, -.97]) }
  return [
    { t: 0 },
    { t: .1, c: true, root: [.15, 0, -.06], body: [10, 0, 0], spine: [0, -22, 0], head: [-28, 0],
      arm: L([s*.5, -.3, -.7], [s*.4, -.2, -.8]), off: L([-s*.5, -.3, -.7], [-s*.4, -.2, -.8]), leg: lead(s), base: trail(-s) },
    { t: .35, root: [.15, 0, -.48], body: [8, 0, 0], spine: [0, 25, 0], head: [20, 0],
      arm: L([s*.2, -1, .1], [s*.1, -1, 0]), off: L([-s*.2, -1, .1], [-s*.1, -1, 0]), ...kneel },
    { t: .7, ...lying },
    { t: 2.4, ...lying },
    { t: 2.9, root: [.2, 0, -.45], body: [40, 0, 0], spine: [0, 20, 0],
      arm: L([s*.3, -.4, .85], [s*.1, -.3, .95]), off: L([-s*.3, -.4, .85], [-s*.1, -.3, .95]), ...kneel },
    { t: 3.3, root: [.05, 0, -.2], body: [5, 0, 0], arm: guard(s), off: guard(-s), ...stance(s) },
    { t: 3.6 },
  ]
}, { up: 3.3, lies: [.7, 2.4] })

// The single-pose moves as keys: up, held, home.
function simple(name, { rise, hold, length, spine = {}, arm, leg, both }) {
  move(name, s => {
    const at = { t: rise, spine: [spine.twist ?? 0, spine.lean ?? 0, spine.roll ?? 0] }
    if (arm) { at.arm = pose(arm, s); if (both) at.off = pose(arm, -s) }
    if (leg) { at.leg = pose(leg, s); if (both) at.base = pose(leg, -s) }
    if (!leg) Object.assign(at, stance(s))
    return [{ t: 0 }, at, { ...at, t: hold }, { t: length }]
  })
}
simple('kick', { rise: .12, hold: .24, length: .5, spine: { twist: -10, lean: -16 },
  leg: { upper: s => [s*.1, .55, 1], fore: s => [s*.05, .6, 1] } })
simple('block', { rise: .05, hold: .22, length: .34, spine: { lean: 4 },
  arm: { upper: s => [s*.38, .12, 1], fore: s => [-s*.22, 1, .3] }, both: true })
simple('shoot', { rise: .05, hold: .16, length: .3, spine: { twist: -18 },
  arm: { upper: s => [s*.05, .18, 1], fore: () => [0, .18, 1] } })
simple('recoil', { rise: .04, hold: .1, length: .35, spine: { twist: 8, lean: -20 } })

// The street turns the hero to whoever these are aimed at as they start
// (game/street/index.js); for the rest the body turns itself.
const SNAPS = new Set(['swing', 'parry', 'launch', 'zip', 'finisher', 'takedown'])
const HOLDS = { disarm: 'disarm', pull: 'pullpunch', yank: 'yank', yankdown: 'yankdown', throw: 'spinthrow', pin: 'webpin', tie: 'webpin', shot: 'webshot' }

// How a blow on the hero is taken: what it was, and from where. Each kind
// of blow has a few fitting reactions; the fight's count of blows taken
// (`index`) walks through them, so a thug swinging the same club three
// times lands on the jaw, the ribs, then the arm, never one twice running.
const REACTS = {
  front: { face: ['hurtface', 'hurtjaw'], gut: ['hurtgut', 'hurtribs'], bat: ['hurtbat', 'hurtjaw', 'hurtribs'] },
  beside: { face: ['hurtside', 'hurtjaw'], gut: ['hurtribs', 'hurtside'], bat: ['hurtbat', 'hurtside', 'hurtribs'] },
  back: ['hurtback', 'hurtkidney'],
  shot: { front: ['shotfront', 'shotleg'], other: ['shotspin', 'shotleg'] },
}
// Floored: away from the blow. From ahead he goes over backward, from
// behind onto his face; from the side he is spun, now to face the blow and
// over backward, now turned from it onto his face (`n` picks), the body
// turned through the fall (`face`, radians from the root, + to the left)
// so either way he lands on the far side from the man who hit him.
function fall(e, n, backward, forward) {
  const from = e.from ?? 'front'
  if (from !== 'left' && from !== 'right') return { name: from === 'back' ? forward : backward }
  const rel = e.rel ?? (from === 'left' ? 1 : -1)*Math.PI/2
  return n % 2 ? { name: forward, face: rel-Math.sign(rel)*Math.PI } : { name: backward, face: rel }
}
function hurtMove(e, count, last) {
  const from = e.from ?? 'front', how = e.how ?? 'face'
  const side = from === 'left' ? 1 : from === 'right' ? -1 : count % 2 ? 1 : -1
  const beside = from === 'left' || from === 'right'
  if (how === 'knock') return { ...fall(e, e.index ?? count, 'knockdown', 'knockfwd'), side }
  let pool
  if (how === 'heavy') pool = from === 'back' ? ['hurtback', 'hurtkidney'] : ['stagger', 'shoved']
  else if (how === 'shock') pool = ['shock']
  else if (how === 'shot') pool = REACTS.shot[from === 'front' ? 'front' : 'other']
  else if (from === 'back') pool = REACTS.back
  else pool = REACTS[beside ? 'beside' : 'front'][how] ?? REACTS.front.face
  const at = (e.index ?? count) % pool.length
  let name = pool[at]
  if (name === last && pool.length > 1) name = pool[(at+1) % pool.length]
  return { name, side }
}

// What the fight said, as the move the body plays, and with which side.
// A swing names its blow (combat/moves.js); without one, the string is
// read from its place (n from 1) and the combo. `turn` is where the
// target was from the way the body faced, in radians, + to the left.
// `last` is the reaction played last, kept from playing twice running.
export function moveFor(e, count = 0, last = null) {
  const aimed = (m, snap = SNAPS.has(e.type)) => e.turn === undefined ? m : { ...m, turn: e.turn, snap }
  switch (e.type) {
    case 'swing': {
      const n = Math.max(1, e.n ?? 1)
      const name = e.move ?? blowFor(n-1, e.combo ?? 0)
      return aimed({ name: MOVES[name] ? name : 'jab', side: e.side ?? (n % 2 ? -1 : 1), contact: e.contact })
    }
    // The fight picks these by where the man is and how he stands
    // (combat/moves.js); told nothing, the body picks the same way.
    case 'takedown': {
      const name = e.move ?? takedownFor({ state: e.state ?? e.foe?.state, air: e.air }, count)
      return aimed({ name: MOVES[name] ? name : 'flipkick', side: -1 })
    }
    case 'launch': return aimed({ name: 'uppercut', side: -1 })
    case 'dodge': case 'perfect': {
      const name = e.style === 'back' ? 'backflip' : e.style === 'vault' ? 'vault' : 'sidestep'
      return { name, side: count % 2 ? 1 : -1, dir: e.dir, time: e.time }
    }
    case 'countershot': return aimed({ name: 'countershot', side: count % 2 ? 1 : -1 }, false)
    case 'parry': case 'whiff': case 'deflect': return aimed({ name: 'block', side: -1 })
    case 'shot': return aimed({ name: 'webshot', side: count % 2 ? 1 : -1 }, false)
    case 'webhold': {
      const name = HOLDS[e.verb] ?? 'webshot'
      return aimed({ name, side: e.verb === 'pull' ? -1 : count % 2 ? 1 : -1, contact: e.contact }, false)
    }
    case 'zip': return aimed({ name: 'flykick', side: -1, contact: e.contact })
    case 'finisher': {
      const name = e.move ?? finisherFor({ state: e.state ?? e.foe?.state, dir: dirOf(e.turn ?? 0), air: e.air })
      return aimed({ name: MOVES[name] ? name : 'flurry', side: -1 })
    }
    case 'hurt': return hurtMove(e, count, last)
    case 'beaten': return { ...fall(e, count, 'deathfront', 'deathback'), side: count % 2 ? 1 : -1 }
  }
  return null
}

const ramp = x => x <= 0 ? 0 : x >= 1 ? 1 : x*x*(3-2*x)
// Cross-fades between moves (see brawl's cut): at least `cut` seconds,
// `quick` for a blow taken; `per` seconds for each metre the furthest
// hand or foot has to come back, up to `most`.
// A move comes in over `in` seconds.
const FADE = { cut: .12, quick: .06, per: .22, most: .3, in: .1 }
// How much of a move is showing at age t: in from the body's own pose,
// through the keys, then back out to it.
export function envelope(m, t) {
  if (t < 0 || t >= m.length) return 0
  if (t < m.rise) return ramp(t/m.rise)
  if (t < m.hold) return 1
  return 1-ramp((t-m.hold)/(m.length-m.hold))
}

// Each channel at age t, blended between the keys that set it: eased in
// to the contact (accelerating) and out of it, smooth elsewhere.
// A turn or a shift first set late in a move grows from nothing at its
// start (a vault tips over as it leaves the floor, not before); a limb
// has no such rest, and points as it is first set.
// How sharply a blow speeds into its contact and out of it: squared
// threw a fist most of its way in the last frame at a quick chain's pace,
// which reads as a jump rather than a punch.
const EASE = 1.25
const CHANNELS = ['root', 'body', 'hips', 'spine', 'head', 'arm', 'off', 'leg', 'base']
const ZERO = { root: [0, 0, 0], body: [0, 0, 0], hips: 0, spine: [0, 0, 0], head: [0, 0] }
export function sample(keys, t) {
  const out = {}
  for (const ch of CHANNELS) {
    const set = keys.filter(k => k[ch] !== undefined)
    if (!set.length) continue
    if (ZERO[ch] !== undefined && set[0].t > 0) set.unshift({ t: 0, [ch]: ZERO[ch] })
    let i = set.findIndex(k => k.t > t)-1
    if (i === -2) i = set.length-1
    const a = set[i], b = set[i+1]
    if (!a) { out[ch] = b[ch]; continue }
    if (!b) { out[ch] = a[ch]; continue }
    const x = (t-a.t)/(b.t-a.t)
    if (b.c) out[ch] = carry(set[i-1], a, b, null, ch, x, EASE)
    else if (a.c) out[ch] = carry(null, a, b, null, ch, x, -EASE)
    else out[ch] = carry(set[i-1], a, b, set[i+2], ch, x)
  }
  return out
}
function mix(a, b, x) {
  if (typeof a === 'number') return a+(b-a)*x
  if (Array.isArray(a)) return a.map((v, i) => v+(b[i]-v)*x)
  return { upper: mix(a.upper, b.upper, x), fore: mix(a.fore, b.fore, x) }
}
// Between two plain keys the body keeps its way through a key it passes
// on the way to the next, rather than stopping at each one: a flip turns
// at an even rate through its keys, a fall keeps falling. Each number
// leaves a key at the slope it came in at when it carries on the same way
// (a monotone cubic, so nothing swings past the keys), and stops at a
// key where it turns back, as at a blow's windup, and as a blow lets go.
// Into a contact (`hit`) it arrives at that many times its average speed
// over the stretch: still speeding up as it lands.
function carry(p, a, b, n, ch, x, hit = 0) {
  const h = b.t-a.t
  const into = p && !p.c ? a.t-p.t : 0, after = n && !n.c ? n.t-b.t : 0
  const x2 = x*x, x3 = x2*x
  const h00 = 2*x3-3*x2+1, h10 = x3-2*x2+x, h01 = 3*x2-2*x3, h11 = x3-x2
  const slope = (d0, d1, w0, w1) => d0*d1 > 0 ? 3*(w0+w1)/((2*w1+w0)/d0+(w1+2*w0)/d1) : 0
  const go = (vp, va, vb, vn) => {
    if (typeof va === 'number') {
      const d = (vb-va)/h
      // Out of a contact (`hit` below nought) it leaves at that speed and
      // slows to the next key.
      const ma = hit < 0 ? -hit*d : into ? Math.sign(d)*Math.min(Math.abs(slope((va-vp)/into, d, into, h)), 2.5*Math.abs(d)) : 0
      const mb = hit > 0 ? hit*d : after ? slope(d, (vn-vb)/after, h, after) : 0
      return h00*va+h10*h*ma+h01*vb+h11*h*mb
    }
    if (Array.isArray(va)) return va.map((v, k) => go(vp?.[k], v, vb[k], vn?.[k]))
    return { upper: swing(vp?.upper, va.upper, vb.upper, vn?.upper), fore: swing(vp?.fore, va.fore, vb.fore, vn?.fore) }
  }
  // A limb turns from one way to the next along the arc between them, at
  // the pace the same rule gives its angle: pointed by numbers mixed one
  // by one, a leg swung from in front to behind (a knee into a mule kick)
  // would pass through no direction at all and flip in a frame.
  const swing = (vp, va, vb, vn) => {
    const ua = unit(va), ub = unit(vb), ab = angle(ua, ub)
    if (ab < 1e-6) return ua
    // The angles before and after count on along the way when the limb
    // carries on the same way through the key, and back when it turns.
    const on = (u, v, w) => (v[0]-u[0])*(w[0]-v[0])+(v[1]-u[1])*(w[1]-v[1])+(v[2]-u[2])*(w[2]-v[2]) >= 0
    const up = vp && unit(vp), un = vn && unit(vn)
    const sp = up ? (on(up, ua, ub) ? -1 : 1)*angle(up, ua) : undefined
    const sn = un ? ab+(on(ua, ub, un) ? 1 : -1)*angle(ub, un) : undefined
    return arc(ua, ub, ab, go(sp, 0, ab, sn)/ab)
  }
  return go(into ? p[ch] : undefined, a[ch], b[ch], after ? n[ch] : undefined)
}
const unit = v => { const l = Math.hypot(...v) || 1; return v.map(x => x/l) }
const angle = (u, v) => Math.acos(Math.max(-1, Math.min(1, u[0]*v[0]+u[1]*v[1]+u[2]*v[2])))
function arc(u, v, ab, x) {
  // Straight opposite: round through a way at right angles to them both.
  if (ab > Math.PI-1e-3) {
    const side = Math.abs(u[1]) < .9 ? [0, 1, 0] : [1, 0, 0]
    const d = side[0]*u[0]+side[1]*u[1]+side[2]*u[2], m = unit(side.map((c, k) => c-d*u[k]))
    return x < .5 ? arc(u, m, Math.PI/2, x*2) : arc(m, v, Math.PI/2, x*2-1)
  }
  const sa = Math.sin(ab), wa = Math.sin((1-x)*ab)/sa, wb = Math.sin(x*ab)/sa
  return [u[0]*wa+v[0]*wb, u[1]*wa+v[1]*wb, u[2]*wa+v[2]*wb]
}
// An angle in (-pi, pi]; whole turns in degrees dropped (a flip ends where
// it began, so it fades out without turning back over).
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a))
const whole = a => a-360*Math.round(a/360)

// Which way the body faces, relative to where the root faces, at age t
// (radians, + to the left). From where it faced when the move began, it
// turns to its facing at the contact (ahead of the target, or beside or
// behind it), holds a move that strikes beside or behind until the move
// lets go, then comes round to the root. A fall from the side turns until
// he lies flat (`reach`) and holds it until he gets up (`keep`). A hit that turns the root again
// (a vault that lands past him) is carried the same way (`bias`).
export function pivot(p, m) {
  const a = p.age, reach = p.reach ?? m.c
  let o
  if (a <= reach) o = p.from+(p.face-p.from)*ramp(a/reach)
  else {
    const free = p.keep ?? (m.face === 'fwd' ? m.c : m.hold)
    o = a <= free ? p.face : p.face*(1-ramp((a-free)/Math.max(1e-6, m.length-free)))
  }
  if (p.bias) o += p.bias*(1-ramp((a-p.biasAt)/Math.max(1e-6, m.length-p.biasAt)))
  return o
}

const D = Math.PI/180
const qa = new T.Quaternion(), qb = new T.Quaternion(), qc = new T.Quaternion(), qd = new T.Quaternion()
const qf = new T.Quaternion(), qe = new T.Quaternion(), one = new T.Quaternion()
const euler = new T.Euler()
const tp = new T.Quaternion(), tr = new T.Quaternion()
const va = new T.Vector3(), vb = new T.Vector3(), vc = new T.Vector3(), vd = new T.Vector3()

export function brawl(root, bones) {
  const named = Object.fromEntries(bones.map(b => [b.name, b]))
  const bone = n => named[n]
  // Steps and hops move what carries the body (the model inside the root),
  // so where the hero stands is still the motor's.
  const carrier = root.children[0]
  const home = carrier?.position.clone()
  let playing = null, count = 0, offset = 0, slow = null, hurtLast = null
  // How high each ankle stands over the floor (the root) as the figure is
  // made: a move may bend and dip the body, but never push a foot into the
  // street (see floor()).
  root.updateMatrixWorld(true)
  const ankle = Math.min(...['_l', '_r'].map(k => {
    const f = bone('foot'+k)
    return f ? f.getWorldPosition(new T.Vector3()).y-root.getWorldPosition(new T.Vector3()).y : Infinity
  }))
  const pre = [0, 0]

  // Rotate a bone by `q`, given in world space, about its own pivot.
  function turnWorld(b, q) {
    b.parent.getWorldQuaternion(tp)
    tr.copy(tp).invert().multiply(q).multiply(tp)
    b.quaternion.premultiply(tr)
    b.updateWorldMatrix(false, true)
  }
  // A turn in `frame` (degrees, YXZ), as a world rotation.
  function turnIn(pitch, yaw, roll, frame) {
    euler.set(pitch*D, yaw*D, roll*D, 'YXZ')
    qe.setFromEuler(euler)
    return qb.copy(frame).multiply(qe).multiply(qd.copy(frame).invert())
  }
  // Point the bone at its child along `dir` (in `frame`), by `w`.
  function aim(b, child, dir, w, frame) {
    if (!b || !child || w <= 0) return
    b.updateWorldMatrix(true, false)
    child.updateWorldMatrix(false, false)
    b.getWorldPosition(va)
    child.getWorldPosition(vb)
    vb.sub(va).normalize()
    vc.set(...dir).normalize().applyQuaternion(frame)
    qa.setFromUnitVectors(vb, vc)
    turnWorld(b, qb.copy(one).slerp(qa, w))
  }
  function limb(part, s, w, to, frame) {
    const k = s > 0 ? '_l' : '_r'
    const [a, b, c] = part === 'arm' ? ['upperarm', 'lowerarm', 'hand'] : ['upperleg', 'lowerleg', 'foot']
    aim(bone(a+k), bone(b+k), to.upper, w, frame)
    aim(bone(b+k), bone(c+k), to.fore, w, frame)
  }

  // The floor. A move that drops the hips but keeps a leg straight would
  // push that foot through the street, so each ankle is held at the
  // floor: no lower than it stood before the move began (a foot on a step
  // stays on its step) and no lower than its height over the root. The
  // knee bends to make up the length, the way it bent already or else
  // forward and a little out; the foot keeps its own turn. Only a knee
  // that would go through the floor too (a kneel, a slide) lifts the
  // whole body.
  const fh = new T.Vector3(), fk = new T.Vector3(), fp = new T.Vector3(), fu = new T.Vector3(), fv = new T.Vector3()
  const fa = new T.Vector3(), fq = new T.Quaternion(), fw = new T.Quaternion(), fr = new T.Vector3()
  function stand(k, floor, ahead) {
    const thigh = bone('upperleg'+k), shin = bone('lowerleg'+k), foot = bone('foot'+k)
    if (!thigh || !shin || !foot) return
    foot.updateWorldMatrix(true, false)
    foot.getWorldPosition(fp)
    if (fp.y >= floor-1e-4) return
    thigh.getWorldPosition(fh)
    shin.getWorldPosition(fk)
    foot.getWorldQuaternion(fq)
    const l1 = fk.distanceTo(fh), l2 = fp.distanceTo(fk)
    fu.copy(fp).sub(fh).normalize()
    fv.copy(fk).sub(fh)
    fv.addScaledVector(fu, -fv.dot(fu))
    // On the floor, within the leg's reach of the hip.
    fp.y = floor
    const dy = fp.y-fh.y, most = Math.sqrt(Math.max(0, ((l1+l2)*.999)**2-dy*dy))
    const dx = fp.x-fh.x, dz = fp.z-fh.z, flat = Math.hypot(dx, dz)
    if (flat > most) { fp.x = fh.x+dx*most/flat; fp.z = fh.z+dz*most/flat }
    fu.copy(fp).sub(fh)
    const d = Math.max(1e-6, fu.length())
    fu.divideScalar(d)
    fv.addScaledVector(fu, -fv.dot(fu))
    if (fv.lengthSq() < 1e-6 || fv.dot(ahead) < 0) fv.copy(ahead).addScaledVector(fu, -ahead.dot(fu))
    fv.normalize()
    const cos = Math.min(1, Math.max(-1, (l1*l1+d*d-l2*l2)/(2*l1*d))), sin = Math.sqrt(1-cos*cos)
    fk.copy(fh).addScaledVector(fu, l1*cos).addScaledVector(fv, l1*sin)
    aim(thigh, shin, fr.copy(fk).sub(fh).toArray(), 1, one)
    shin.getWorldPosition(fk)
    aim(shin, foot, fr.copy(fp).sub(fk).toArray(), 1, one)
    foot.quaternion.copy(foot.parent.getWorldQuaternion(fw).invert().multiply(fq))
    foot.updateWorldMatrix(false, true)
  }
  // How far the lowest knee or ankle is under where it may go.
  function under(floors, ground) {
    let most = 0
    for (const [i, k] of ['_l', '_r'].entries()) {
      const shin = bone('lowerleg'+k), foot = bone('foot'+k)
      if (shin) most = Math.max(most, ground+ankle*.5-shin.getWorldPosition(fr).y)
      if (foot) most = Math.max(most, floors[i]-.01-foot.getWorldPosition(fr).y)
    }
    return most
  }
  function lift(by) {
    if (!carrier || by <= 0) return
    carrier.position.y += by
    carrier.updateWorldMatrix(true, true)
  }
  function floor() {
    if (!Number.isFinite(ankle)) return
    const ground = root.getWorldPosition(fr).y
    const floors = pre.map(y => Math.min(y, ground+ankle))
    for (const [i, k] of ['_l', '_r'].entries()) {
      const out = k === '_l' ? 1 : -1
      fa.set(out*.3, 0, 1).normalize().applyQuaternion(qf)
      stand(k, floors[i], fa)
    }
    lift(under(floors, ground))
  }

  // Cross-fades. A move cut into by another (a blow taken mid-kick, an
  // evade out of a punch, a dodge out of a knockdown) starts from the pose
  // the body was last shown in, not from the solvers' pose: for a moment
  // each bone turns from where it was to where the new move puts it, the
  // body from where it stood. A blow taken cuts in quickest, so it still
  // lands as a jolt; how long it takes grows with how far a hand or foot
  // has to come (a leg up in a spin kick is brought down, not teleported),
  // and it runs on after the new move ends if it has to.
  const KEPT = ['hip', 'spine_01', 'spine_02', 'head', 'upperarm_l', 'lowerarm_l', 'upperarm_r', 'lowerarm_r',
    'upperleg_l', 'lowerleg_l', 'foot_l', 'upperleg_r', 'lowerleg_r', 'foot_r'].map(bone).filter(Boolean)
  const ENDS = ['hand_l', 'hand_r', 'foot_l', 'foot_r', 'head'].map(bone).filter(Boolean)
  const hipBone = bone('hip')
  const shown = { on: false, q: KEPT.map(() => new T.Quaternion()), at: new T.Vector3(), ends: ENDS.map(() => new T.Vector3()) }
  let fade = null
  const bq = new T.Quaternion(), fo = new T.Vector3()
  // The pose as shown: the hip as it faces the world (the street may turn
  // the root under it as the next move starts), the rest as they bend;
  // the body's place and the hands and feet from the root, along the
  // world's axes.
  function keep() {
    root.getWorldPosition(fo)
    KEPT.forEach((b, i) => b === hipBone ? b.getWorldQuaternion(shown.q[i]) : shown.q[i].copy(b.quaternion))
    if (carrier) carrier.getWorldPosition(shown.at).sub(fo)
    ENDS.forEach((b, i) => b.getWorldPosition(shown.ends[i]).sub(fo))
    shown.on = true
  }
  // From standing too: the bones still hold the pose last shown, the
  // solvers' own.
  function cut(quick) {
    if (!shown.on) keep()
    fade = { q: shown.q.map(q => q.clone()), at: shown.at.clone(), ends: shown.ends.map(v => v.clone()),
      age: 0, time: 0, least: quick ? FADE.quick : FADE.cut }
  }
  // Over the pose the new move has just made, before the floor pass. The
  // gap between the two poses on the first frame is what fades, not the
  // old pose itself: the new move keeps its own way of moving under it, so
  // a spin begun from standing turns the way it spins rather than the
  // short way round to where it has got to.
  function blend(dt) {
    root.updateMatrixWorld(true)
    root.getWorldPosition(fo)
    if (!fade.time) {
      let far = 0
      ENDS.forEach((b, i) => { far = Math.max(far, b.getWorldPosition(va).sub(fo).distanceTo(fade.ends[i])) })
      fade.time = Math.min(FADE.most, Math.max(fade.least, far*FADE.per))
      KEPT.forEach((b, i) => {
        if (b === hipBone) b.getWorldQuaternion(bq)
        else bq.copy(b.quaternion)
        fade.q[i].multiply(bq.invert())
      })
      if (carrier) fade.at.sub(carrier.getWorldPosition(va).sub(fo))
    }
    fade.age += dt
    const x = ramp(fade.age/fade.time)
    if (x >= 1) { fade = null; return }
    if (carrier) {
      carrier.getWorldPosition(va).addScaledVector(fade.at, 1-x)
      carrier.position.copy(root.worldToLocal(va))
    }
    KEPT.forEach((b, i) => {
      bq.copy(fade.q[i]).slerp(one, x)
      if (b === hipBone) {
        // The gap is along the world's axes: turned into the hip's own.
        b.parent.getWorldQuaternion(qd)
        b.quaternion.premultiply(qd).premultiply(bq).premultiply(qd.invert())
      } else b.quaternion.premultiply(bq)
    })
    root.updateMatrixWorld(true)
  }

  function perform(next) {
    if (!next || !MOVES[next.name]) return
    const m = MOVES[next.name]
    // A move comes in over its first key alone, which at a quick chain's
    // pace (or in a blow taken) whips the arms up in a frame or two; it
    // comes in over a little real time instead (`come`), done by the
    // contact. From standing still there is nothing to fade from but the
    // body's own pose.
    const fresh = !shown.on
    if (fresh) {
      keep()
      // Kept now, after the street has turned the root to the target: as
      // it was shown, the body faced `turn` the other way.
      const turn = next.snap !== false ? next.turn ?? 0 : 0
      if (turn) {
        qd.setFromAxisAngle(va.set(0, 1, 0), -turn)
        shown.q[KEPT.indexOf(hipBone)]?.premultiply(qd)
        shown.at.applyQuaternion(qd)
        for (const e of shown.ends) e.applyQuaternion(qd)
      }
    }
    cut(next.quick)
    // Fast enough to reach the contact when the fight lands the blow, or
    // to fit an evade into the time the fight gives it.
    let rate = 1
    if (next.contact > 0) rate = Math.min(2.5, Math.max(1, m.c/next.contact))
    if (next.time > 0) rate = m.length/next.time
    if (!playing) rest()
    // The facing at the contact, relative to the root: ahead of the
    // target, or with it beside or behind; for a move the street does not
    // turn the hero for, the target is `turn` away from the root.
    const s = next.side, turn = next.turn ?? 0, snap = next.snap !== false
    let face = m.face === 'side' ? -s*Math.PI/2 : m.face === 'back' ? -s*Math.PI : 0
    if (!snap) face += turn
    // A fall from the side turns as he goes down, not by the contact.
    const turned = next.face !== undefined && m.lies
    if (turned) face = next.face
    // Where the body faced as it began: unchanged, though the root may
    // just have turned under it. The short way round to the facing.
    const was = offset-(snap ? turn : 0)
    const from = face+wrap(was-face)
    playing = { ...next, age: 0, rate, keys: m.keys(s), face, from, bias: 0, biasAt: 0, real: 0,
      reach: turned ? m.lies[0] : m.c, keep: turned ? m.lies[1] : undefined,
      come: next.contact > 0 ? Math.min(FADE.in, m.c/rate*.8) : FADE.in }
  }
  // Hit-stop: the blow holds on its contact for as many frames as the
  // fight holds it (more for a critical, a knockout, the last blow). A
  // hit that lands before the move reaches its contact brings it there.
  let freeze = 0
  function heard(events) {
    for (const e of events ?? []) {
      if (e.type === 'hit') {
        const mid = e.kind === 'hook' || e.kind === 'knee' || e.kind === 'roundhouse'
        freeze = Math.max(freeze, (e.stop ?? (e.heavy ? 7 : mid ? 4 : 3))/60)
        // A finisher's blow names its beat: the body is brought on to that
        // contact if it has fallen behind, so the blow it shows held in the
        // hit-stop is the one that landed.
        if (playing && e.finisher === playing.name && e.beat !== undefined) playing.age = Math.max(playing.age, e.beat)
        else if (playing && MOVES[playing.name].c > playing.age) playing.age = MOVES[playing.name].c
        // The street turns the root to whoever was hit; the body stays.
        if (playing && e.turn) {
          const m = MOVES[playing.name]
          const left = playing.bias ? playing.bias*(1-ramp((playing.age-playing.biasAt)/Math.max(1e-6, m.length-playing.biasAt))) : 0
          playing.bias = wrap(left-e.turn)
          playing.biasAt = playing.age
        }
        continue
      }
      // The world's slow beat on the fight's last blow takes the hero too.
      if (e.type === 'warp' && e.all) { slow = { scale: e.scale, left: e.time }; continue }
      const next = moveFor(e, count, hurtLast)
      if (!next) continue
      // A blow taken cuts in at once.
      if (e.type === 'hurt' || e.type === 'beaten') next.quick = true
      perform(next)
      count++
      if (e.type === 'hurt') hurtLast = next.name
    }
  }
  function rest() {
    if (!carrier || !home) return
    carrier.position.copy(home)
    carrier.updateWorldMatrix(false, true)
  }
  // The fighting stance (research/combat-animation.md §4.1): while a fight
  // is on, between and under the blows, the body never drops back to a
  // plain stand. Knees bent and the weight low, the lead shoulder turned
  // toward the enemy and both hands up, bouncing on the balls of the feet
  // and swaying a little side to side, the head steady on the target.
  // Every blow comes out of it and goes back into it. Walking about in a
  // fight, the legs are the walk's and the guard stays up top.
  const READY = { in: .16, out: .32, dip: .12, bob: .02, beat: 1.7, sway: .85, blade: 16, lean: 13 }
  const ready = { on: false, moving: 0, w: 0, t: 0 }
  function stance(on, moving = 0) { ready.on = !!on; ready.moving = Math.max(0, Math.min(1, moving)) }
  // How much of the stance shows under a move at its age: all of it as the
  // move comes in and goes, none at its height.
  let dipNow = 0
  function guardPose(g) {
    dipNow = 0
    if (g <= 0) return
    const t = ready.t, bob = Math.sin(t*2*Math.PI*READY.beat), sway = Math.sin(t*2*Math.PI*READY.sway)
    const s = 1, stand = 1-ready.moving
    dipNow = (-READY.dip*stand+READY.bob*bob)*g
    if (carrier && home && !playing) {
      carrier.position.set(home.x+sway*.025*g*stand, home.y+dipNow, home.z)
      carrier.updateWorldMatrix(true, true)
    }
    root.getWorldQuaternion(qc)
    qf.copy(qc)
    const hip = bone('hip')
    // Bladed: the lead (left) shoulder toward the target, the weight
    // rocking from foot to foot.
    if (hip) {
      hip.updateWorldMatrix(true, false)
      turnWorld(hip, turnIn(3*g, -READY.blade*s*g*stand, sway*2.5*g*stand, qc))
      euler.set(3*g*D, -READY.blade*s*g*stand*D, 0, 'YXZ')
      qf.multiply(qe.setFromEuler(euler))
    }
    const low = bone('spine_01'), chest = bone('spine_02') ?? low, head = bone('head')
    if (low) { low.updateWorldMatrix(true, false); turnWorld(low, turnIn(4*g, -4*s*g, 0, qf)) }
    if (chest) { chest.updateWorldMatrix(true, false); turnWorld(chest, turnIn((READY.lean+2*bob)*g, -6*s*g, -sway*2*g, qf)) }
    // The eyes stay on the enemy, over the turned shoulders.
    if (head) { head.updateWorldMatrix(true, false); turnWorld(head, turnIn(-(READY.lean*.6+1.5*bob)*g, (READY.blade+10)*s*g*stand, sway*2*g, qf)) }
    // The hands up and loose, a little circling in time with the bounce.
    const lift = .04*bob, roll = .03*sway
    limb('arm', s, g, { upper: [s*.5, -.55+lift, .55], fore: [s*.12, .55+lift, .85] }, qf)
    limb('arm', -s, g, { upper: [-s*.45, -.65-lift, .38+roll], fore: [-s*.18, .7, .7] }, qf)
    if (stand > 0) {
      limb('leg', s, g*stand, L([s*.2, -.9, .32], [s*.05, -.97, -.12]), qf)
      limb('leg', -s, g*stand, L([-s*.22, -.9, -.22], [-s*.05, -.9, -.42]), qf)
    }
  }

  // After the solvers have posed the body for this frame.
  function apply(dt) {
    ready.t += dt
    const goal = ready.on ? 1 : 0
    ready.w += Math.sign(goal-ready.w)*Math.min(Math.abs(goal-ready.w), dt/(goal ? READY.in : READY.out))
    if (!playing && !fade && ready.w <= 0) { offset = 0; shown.on = false; return false }
    // Where the feet stood before the move touched them: the body back
    // where the solvers put it, not where the last frame's step left it.
    rest()
    for (const [i, k] of ['_l', '_r'].entries()) pre[i] = bone('foot'+k)?.getWorldPosition(fr).y ?? 0
    // The hit-stop is real time, the fight's own frames: a frame that ends
    // it partway runs on for the rest, and what is left of it after the
    // last whole frame (a sum of sixtieths is never quite exact) is none,
    // or every blow would hold a frame longer than the fight does and a
    // finisher's beats fall further behind with each.
    const real = dt
    let shake = 0
    if (freeze > 1e-6) {
      const held = Math.min(freeze, dt)
      freeze -= held; dt -= held
      shake = .012*Math.sin(freeze*400)
    } else freeze = 0
    if (slow) { dt *= slow.scale; if ((slow.left -= real) <= 0) slow = null }
    if (playing) {
      const m = MOVES[playing.name]
      playing.age += dt*(playing.age < m.c ? playing.rate : Math.max(1, playing.rate*.6))
      playing.real += dt
      if (playing.age >= m.length) { playing = null; offset = 0 }
    }
    // The stance first, under whatever move is playing, then the move over it.
    const under = playing ? 1-envelope(MOVES[playing.name], playing.age) : 1
    guardPose(ready.w*under)
    if (playing) pose(MOVES[playing.name], shake)
    if (fade) blend(dt)
    if (!playing && !fade && ready.w <= 0) { rest(); shown.on = false; return false }
    root.getWorldQuaternion(qc)
    if (!playing) qf.copy(qc)
    floor()
    keep()
    return true
  }
  // The move's pose at its age, over the solvers' pose.
  function pose(m, shake) {
    let w = envelope(m, playing.age)
    if (playing.real < playing.come) w = Math.min(w, ramp(playing.real/playing.come))
    root.getWorldQuaternion(qc)
    // A side-step leans and reaches toward where it is going.
    if (playing.dir && playing.name === 'sidestep' && !playing.sided) {
      vd.set(1, 0, 0).applyQuaternion(qc)
      const left = vd.x*playing.dir.x+vd.z*playing.dir.z
      if (Math.abs(left) > .3) { playing.side = left > 0 ? 1 : -1; playing.keys = m.keys(playing.side) }
      playing.sided = true
    }
    const s = playing.side
    const at = sample(playing.keys, playing.age)
    // A shock: every muscle locked and shaking (30 Hz).
    if (m.jitter && at.spine) {
      const j = playing.age*2*Math.PI*30
      at.spine = [at.spine[0]+5*Math.sin(j), at.spine[1]+4*Math.sin(j*1.3), at.spine[2]+3*Math.sin(j*.7)]
    }
    const o = offset = pivot(playing, m)
    // The step, the hop, the flip: the whole body carried and turned. The
    // step goes the way the body faces.
    if (carrier && home) {
      const r = at.root ?? [0, 0, 0]
      const left = r[1]*w, ahead = (r[0]+shake)*w, c = Math.cos(o), n = Math.sin(o)
      carrier.position.set(home.x+left*c+ahead*n, home.y+r[2]*w+dipNow, home.z-left*n+ahead*c)
      carrier.updateWorldMatrix(true, true)
    }
    const hip = bone('hip')
    qf.copy(qc)
    if (hip && (at.body || o)) {
      const [p, y, r] = (at.body ?? [0, 0, 0]).map(whole)
      hip.updateWorldMatrix(true, false)
      turnWorld(hip, turnIn(p*w, y*s*w+o/D, r*w, qc))
      // Limbs then point in the turned body's own frame.
      euler.set(p*w*D, y*s*w*D+o, r*w*D, 'YXZ')
      qf.multiply(qe.setFromEuler(euler))
    }
    // Hips and chest turn through the blow; the head keeps the eyes on
    // the target.
    const low = bone('spine_01'), chest = bone('spine_02') ?? low, head = bone('head')
    if (low && at.hips) { low.updateWorldMatrix(true, false); turnWorld(low, turnIn(0, at.hips*s*w, 0, qf)) }
    const [twist, lean, roll] = at.spine ?? [0, 0, 0]
    if (chest && at.spine) {
      chest.updateWorldMatrix(true, false)
      // A negative twist brings the striking shoulder forward: turning
      // about +Y carries the right shoulder (-X) toward +Z.
      turnWorld(chest, turnIn(lean*w, twist*s*w, roll*s*w, qf))
    }
    if (head && (at.spine || at.head)) {
      head.updateWorldMatrix(true, false)
      const [hp, hy] = at.head ?? [0, 0]
      turnWorld(head, turnIn((hp-lean*.4)*w, (hy-twist*.55-(at.hips ?? 0)*.4)*s*w, 0, qf))
    }
    if (at.arm) limb('arm', s, w, at.arm, qf)
    if (at.off) limb('arm', -s, w, at.off, qf)
    if (at.leg) limb('leg', s, w, at.leg, qf)
    if (at.base) limb('leg', -s, w, at.base, qf)
  }
  // Down: on the floor after a knockdown or beaten, until he is getting up.
  const downed = () => !!playing && MOVES[playing.name].up > playing.age
  return { perform, heard, apply, stance, get ready() { return ready.w }, get playing() { return playing }, get offset() { return offset }, get downed() { return downed() } }
}
