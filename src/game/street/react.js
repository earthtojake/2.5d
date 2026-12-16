// How a fighter's body moves (research/combat-animation.md §4.5, §4.7,
// the combat-variety notes §7, §13, §14, research/enemy-ai.md D):
// per-bone channels for the pedestrian rig, read by world/sidewalk/pose.js
// at the hips, chest and head mounts so the arms and legs follow, plus
// where each foot stands, where each fist goes, and a whole-body tip
// (`body`) for tumbling in the air.
//
// Angles are radians and follow pose.js: pitch + leans forward, so a head
// snapped back by a punch has a negative pitch; each of hips, chest and
// head also has a twist about its own long axis (index 3), which is how a
// body lying on its back rolls onto its side. `off` is metres [back, side,
// up] in the figure's own frame; `knee` 0..1 drops the hips. Feet are
// [side, lift, forward, plant] offsets from the stance (index 0 is the +x
// leg): a planted foot stays where it was on the street while the blow
// carries the rest of the body. Fists are targets in the chest's frame
// with a weight over the guard.
//
// Everything on the ground is posed in the figure's own frame rather than
// by tipping the whole body, so a fall, a lie and a get-up are one
// continuous movement over feet that stay where they stood.

const D = Math.PI/180
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smooth = k => { k = clamp(k); return k*k*(3-2*k) }
const bump = k => Math.sin(Math.PI*clamp(k))

// Channels at rest.
export function still() {
  return {
    hips: [0, 0, 0, 0], chest: [0, 0, 0, 0], head: [0, 0, 0, 0], off: [0, 0, 0], knee: 0,
    body: { pitch: 0, roll: 0, twist: 0, pivot: .95, lift: 0 }, yaw: 0,
    feet: [[0, 0, 0, 0], [0, 0, 0, 0]], kneeUp: 0, aim: 0,
    arms: { w: 0, at: [[0, 0, 0], [0, 0, 0]] },
  }
}

// ---- keyframes ----

// One key: degrees and metres, by name. h head, c chest, p hips, each
// [pitch, yaw, roll, twist]; o off; k knee; y turn of the whole figure;
// f feet; u which way the knees bend (+ up, - down); b whole-body tip
// [pitch, roll, twist]; a fists [weight, +x fist, -x fist].
const N = 38
function K(t, s = {}) {
  const v = new Array(N).fill(0)
  const put = (i, a) => { if (a) for (let j = 0; j < a.length; j++) v[i+j] = a[j] }
  put(0, s.h); put(4, s.c); put(8, s.p); put(12, s.o)
  v[15] = s.k ?? 0; v[16] = s.y ?? 0
  if (s.f) { put(17, s.f[0]); put(21, s.f[1]) }
  v[25] = s.u ?? 0
  put(26, s.b)
  if (s.a) { v[29] = s.a[0]; put(30, s.a[1]); put(33, s.a[2]) }
  return [t, v]
}
// Both fists the same, mirrored.
const both = (w, x, y, z) => [w, [x, y, z], [-x, y, z]]

// A key with no fists borrows the nearest key's, so the hands blend
// toward a place rather than in from the middle of the chest.
function table(...keys) {
  for (let i = 0; i < keys.length; i++) {
    const v = keys[i][1]
    if (v[29] > 0) continue
    const from = keys.slice(i+1).find(k => k[1][29] > 0) ?? keys.slice(0, i).reverse().find(k => k[1][29] > 0)
    if (from) for (let j = 30; j < 36; j++) v[j] = from[1][j]
  }
  return keys
}

// Blend between keys, smoothstep between each pair; past the end, hold.
function keys(list, t) {
  if (t <= list[0][0]) return list[0][1]
  for (let i = 1; i < list.length; i++) {
    const [t1, b] = list[i]
    if (t <= t1) {
      const [t0, a] = list[i-1]
      const k = smooth((t-t0)/(t1-t0))
      return a.map((v, j) => v+(b[j]-v)*k)
    }
  }
  return list[list.length-1][1]
}
const end = list => list[list.length-1][0]

// Add a key's values to the channels. `side` mirrors the whole pose
// (yaws, rolls and twists change sign, left and right swap). `turn`, when
// given, says which way the blow pushed in the figure's frame ({back,
// lat}: back 1 is straight back, lat 1 toward +x): the leans, the step
// and the slide written for a blow from the front go that way instead,
// so one from behind throws them forward and one from the side sideways.
// `gain` scales the whole thing (a brute only shudders).
function apply(c, v, side = 1, turn = null, gain = 1) {
  const cs = turn ? turn.back : 1, sn = turn ? turn.lat : 0, g = gain*D
  const lean = (to, i) => {
    const p = v[i]*g
    to[0] += p*cs; to[1] += v[i+1]*g*side; to[2] += v[i+2]*g*side+p*sn; to[3] += v[i+3]*g*side
  }
  lean(c.head, 0); lean(c.chest, 4); lean(c.hips, 8)
  c.off[0] += v[12]*gain*cs
  c.off[1] += (v[13]*side+v[12]*sn)*gain
  c.off[2] += v[14]*gain
  c.knee = Math.max(c.knee, v[15]*gain)
  c.yaw += v[16]*g*side
  for (let i = 0; i < 2; i++) {
    const o = 17+4*(side > 0 ? i : 1-i), f = c.feet[i]
    const x = v[o]*side, z = v[o+2]
    f[0] += (x*cs-z*sn)*gain
    f[1] += v[o+1]*gain
    f[2] += (x*sn+z*cs)*gain
    f[3] = Math.max(f[3], v[o+3])
  }
  c.kneeUp += v[25]
  const b = c.body
  b.pitch += v[26]*g*cs; b.roll += v[27]*g*side+v[26]*g*sn; b.twist += v[28]*g*side
  const w = v[29]*Math.min(1, gain*2)
  if (w > 0) {
    const arms = c.arms
    for (let i = 0; i < 2; i++) {
      const o = 30+3*(side > 0 ? i : 1-i), at = arms.at[i]
      const x = v[o]*side, y = v[o+1], z = v[o+2]
      const k = arms.w > 0 ? w : 1
      at[0] += (x-at[0])*k; at[1] += (y-at[1])*k; at[2] += (z-at[2])*k
    }
    arms.w = arms.w+w*(1-arms.w)
  }
  return c
}

// Fists ready to hit back, on top of whatever else.
function fists(c, w, a, b) {
  apply(c, K(0, { a: [w, a, b] })[1])
}

// ---- taking a blow ----

// Feet planted on the street (plant 1) while the blow carries the body,
// then a step to catch it.
const P = (x = 0, l = 0, z = 0, p = 1) => [x, l, z, p]

// Written for a blow from the front with the +x side leading. Names are
// how the body takes it; STYLE below says which blow plays which.
const TABLES = {
  // A light one to the face: the head goes, the chest two frames later.
  jab: table(K(0, { f: [P(), P()] }),
    K(.03, { h: [-22, 10, 3], c: [-2], o: [.01], f: [P(), P()] }),
    K(.08, { h: [-16, 8, 3], c: [-9, 4, 3], p: [-3], o: [.05], k: .08, f: [P(), P()], a: [.5, [.22, 1.44, .1], [-.13, 1.4, .22]] }),
    K(.2, { h: [-6, 3, 1], c: [-4, 2, 1], o: [.05], k: .06, f: [P(), P(0, .04, -.05, .5)], a: [.25, [.18, 1.4, .15], [-.12, 1.38, .25]] }),
    K(.38, {})),
  // A full blow to the face: head first, chest after, the guard flung
  // up, a step back to catch it.
  snap: table(K(0, { f: [P(), P()] }),
    K(.03, { h: [-32, 12, 4], c: [-4], o: [.03], f: [P(), P()] }),
    K(.07, { h: [-26, 10, 4], c: [-16, 6, 5], p: [-5], o: [.08], k: .1, f: [P(), P()], a: [.8, [.35, 1.48, -.02], [-.3, 1.42, .05]] }),
    K(.18, { h: [-14, 5, 2], c: [-10, 3, 2], p: [-4], o: [.1], k: .16, f: [P(), P(.02, .07, -.1, .5)], a: [.6, [.3, 1.45, .05], [-.25, 1.4, .1]] }),
    K(.3, { h: [-6, 2], c: [-4, 1], o: [.05], k: .1, f: [P(0, .03, -.04, .5), P(.02, 0, -.12, 0)], a: [.3, [.2, 1.4, .15], [-.15, 1.38, .2]] }),
    K(.45, {})),
  // Under the chin: the head goes up, the chest arches, up on the toes.
  uppercut: table(K(0, { f: [P(), P()] }),
    K(.04, { h: [-45], c: [-10], o: [0, 0, .03], f: [P(0, .02), P(0, .02)], a: [.7, [.32, 1.15, .12], [-.32, 1.15, .12]] }),
    K(.12, { h: [-42], c: [-22], p: [-6], o: [.05, 0, .05], f: [P(0, .04), P(0, .04)], a: [.8, [.38, 1.25, .05], [-.38, 1.25, .05]] }),
    K(.3, { h: [-16], c: [-8], o: [.06], k: .22, f: [P(0, .05, -.08, .5), P()], a: [.4, [.25, 1.3, .15], [-.25, 1.3, .15]] }),
    K(.6, {})),
  // An axe kick or a hammer blow coming down: head driven down, knees go.
  crush: table(K(0, { f: [P(), P()] }),
    K(.05, { h: [35], c: [15], k: .35, f: [P(), P()], a: [.6, [.3, 1.1, .3], [-.3, 1.1, .3]] }),
    K(.2, { h: [25], c: [20], k: .45, f: [P(), P()] }),
    K(.6, {})),
  // A hook to the head: turned away by it, a step round, back again.
  hook: table(K(0, { f: [P(), P()] }),
    K(.04, { h: [-10, 45, 12], c: [-2, 8, 4], f: [P(), P()] }),
    K(.12, { h: [-12, 50, 14], c: [-4, 25, 10], y: 30, o: [.02, .03], k: .12, f: [P(), P()], a: [.6, [.45, 1.42, .15], [-.1, 1.45, .25]] }),
    K(.3, { h: [-6, 25, 6], c: [4, 12, 6], y: 55, k: .18, f: [P(.08, .07, .04, .3), P()], a: [.4, [.35, 1.4, .2], [-.12, 1.4, .25]] }),
    K(.5, { h: [0, 8, 2], c: [4, 4, 2], y: 40, k: .1, f: [P(.08, 0, .04, 0), P(0, .05, 0, .3)] }),
    K(.72, {})),
  // To the gut: folded over it, both hands to it, held, then straightening.
  fold: table(K(0, { f: [P(), P()] }),
    K(.04, { h: [5], c: [18], p: [8], o: [.05], k: .2, f: [P(), P()], a: [.6, [.1, 1.1, .22], [-.1, 1.1, .22]] }),
    K(.1, { h: [15], c: [40], p: [12], o: [.1], k: .32, f: [P(), P()], a: [.9, [.08, 1.05, .2], [-.08, 1.08, .18]] }),
    K(.3, { h: [14], c: [38], p: [11], o: [.11], k: .32, f: [P(), P(0, .06, -.12, .4)] }),
    K(.55, { h: [12], c: [34], p: [10], o: [.1], k: .3, f: [P(0, 0, 0, .5), P(0, 0, -.14, 0)], a: [.8, [.08, 1.05, .2], [-.08, 1.08, .18]] }),
    K(.75, {})),
  // A hook or a kick to the head that spins them: turned right round,
  // two stagger steps, back.
  spin: table(K(0, { f: [P(), P()] }),
    K(.12, { h: [-15, 40, 12], c: [-4, 20, 12], o: [.04], k: .15, y: 45, f: [P(), P(0, .06, 0, .5)], a: [.8, [.5, 1.45, .2], [-.5, 1.45, .2]] }),
    K(.35, { h: [-8, 30, 8], c: [8, 10, 8], o: [.06], k: .2, y: 105, f: [P(.1, .08, -.05, 0), P(-.05, 0, .05, 0)], a: [.7, [.5, 1.4, .25], [-.45, 1.4, .2]] }),
    K(.55, { h: [5, 10, 4], c: [10, 4, 4], o: [.06], k: .15, y: 100, f: [P(.06, 0, -.04, 0), P(-.08, .07, -.1, 0)], a: [.3, [.3, 1.35, .25], [-.25, 1.35, .25]] }),
    K(.9, {})),
  // Shoved hard: thrown back, feet skidding with it, arms out for
  // balance, a step back to catch themselves.
  slide: table(K(0, {}),
    K(.04, { h: [-35], c: [-25], p: [-8], o: [.08], k: .2, a: both(.8, .4, 1.5, .25) }),
    K(.3, { h: [-20], c: [-20], p: [-6], o: [.12], k: .35, f: [P(0, 0, .08, 0), P(0, 0, .1, 0)] }),
    K(.5, { h: [-10], c: [-12], p: [-4], o: [.08], k: .35, f: [P(0, .09, -.12, 0), P(0, 0, .08, 0)], a: both(.6, .35, 1.45, .3) }),
    K(.7, { h: [-4], c: [-6], o: [.03], k: .2, f: [P(0, 0, -.14, 0), P(0, .05, -.02, 0)] }),
    K(.9, {})),
  // Hauled in on a web line: pitched forward, reaching, stumbling.
  yank: table(K(0, {}),
    K(.08, { h: [-10], c: [22], p: [10], o: [-.06], k: .15, f: [P(0, 0, -.1, 0), P(0, .08, .05, 0)], a: both(.8, .25, 1.3, .45) }),
    K(.22, { h: [-5], c: [18], p: [8], o: [-.05], k: .2, f: [P(0, .07, .1, 0), P(0, 0, .12, 0)] }),
    K(.4, {})),
  // The legs taken out from under them: feet kicked forward, the body
  // drops back, arms windmill, a hop to stay up.
  sweep: table(K(0, {}),
    K(.06, { h: [-20], c: [-25], p: [-15], o: [.12, 0, -.08], k: .3, f: [P(0, .12, .3, 0), P(0, .05, .15, 0)], a: both(.9, .45, 1.55, .1) }),
    K(.2, { h: [-15], c: [-20], p: [-10], o: [.1, 0, -.12], k: .45, f: [P(0, .05, .2, 0), P(0, 0, .1, 0)], a: both(.8, .45, 1.3, .3) }),
    K(.38, { h: [-5], c: [-5], o: [.03, 0, .02], k: .2, f: [P(0, .06, 0, 0), P(0, .03, 0, 0)] }),
    K(.55, {})),
  // A blow in the air: a short jolt.
  pop: table(K(0, {}),
    K(.05, { h: [-14, 6], c: [-10], k: .3, a: both(.6, .45, 1.55, .1) }),
    K(.18, {})),
  // A blow to someone already on the ground: everything jolts and flops.
  jolt: table(K(0, {}),
    K(.04, { h: [-12, 0, 0, 10], c: [-6, 0, 0, 6], o: [0, 0, .04], f: [P(0, .06), P(0, .04)] }),
    K(.12, { h: [4], c: [2], o: [0, 0, -.01] }),
    K(.3, {})),
}
export const LENGTH = Object.fromEntries(Object.entries(TABLES).map(([n, t]) => [n, end(t)]))
// The reactions that go the way the blow pushed.
const DIRECTED = new Set(['jab', 'snap', 'uppercut', 'slide', 'sweep', 'fold'])

// A standing reaction, `age` seconds in.
export function reaction(name, age, side = 1, c = still(), turn = null, gain = 1) {
  const list = TABLES[name]
  if (list && age < LENGTH[name]) apply(c, keys(list, age), side, DIRECTED.has(name) ? turn : null, gain)
  return c
}

// Which reaction a blow plays, from the move that landed it (moves.js)
// and what the fight called it (fight.js: snap, fold, spin, slide, fly,
// pop, ko).
const BY_MOVE = {
  jab: 'jab', backelbow: 'jab',
  cross: 'snap', flykick: 'snap', webcross: 'snap', lungepunch: 'snap',
  uppercut: 'uppercut', flipkick: 'uppercut',
  axekick: 'crush',
  hook: 'hook', elbow: 'hook', backfist: 'hook',
  roundhouse: 'spin', spinfist: 'spin', leapkick: 'spin', spinheel: 'spin',
  bodyhook: 'fold', knee: 'fold', backkick: 'fold',
  palm: 'slide', frontkick: 'slide', sidekick: 'slide', shoulder: 'slide', vaultkick: 'slide', flyingknee: 'slide',
  slidekick: 'sweep',
  // The web gadgets (fight.js webhold): legs yanked out from under them,
  // pinned where they lie, swung round and thrown.
  yank: 'sweep',
  groundpound: 'jolt', stomp: 'jolt', webpin: 'jolt',
  spinthrow: 'slide',
}
const BY_NAME = { snap: 'snap', fold: 'fold', spin: 'spin', slide: 'slide', pop: 'pop', fly: 'slide' }
export function styleOf(hit) {
  if (!hit) return null
  if (hit.name === 'pop') return 'pop'
  if (hit.name === 'slide' && BY_MOVE[hit.kind] !== 'spin') return 'slide'
  return BY_MOVE[hit.kind] ?? BY_NAME[hit.name] ?? (hit.part === 'body' ? 'fold' : 'snap')
}

// How a blow puts someone on the floor: thrown off their feet, folded
// down onto the knees, spun round and dropped, the legs taken out so they
// go down feet first, or toppled like a pole.
export function fallOf(hit) {
  if (!hit) return 'fly'
  if (hit.name === 'fly' || hit.kind === 'dropkick') return 'fly'
  const style = styleOf(hit)
  if (style === 'sweep') return 'swept'
  if (style === 'fold' || style === 'crush') return 'crumple'
  if (style === 'spin' || style === 'hook') return 'spin'
  return 'topple'
}

// ---- falling, lying and getting up ----

// Hips above the ankles when standing; a fall swings them down round the
// feet on this radius.
const HIGH = .963, ANKLE = .09, GROUND = .14, SIDE = .25

// The whole body leaning `lean` radians from upright toward `way` (0
// back, PI forward, PI/2 toward +x), turning about the planted feet like
// a pole: the hips swing round on their radius and every bone above them
// leans with them. Bent knees shorten the radius.
function topple(c, lean, way, knee = c.knee) {
  const r = HIGH-.25*knee-ANKLE
  const back = Math.cos(way), lat = Math.sin(way), s = Math.sin(lean)
  // On the back the hips rest a hand's width up; on a side, a shoulder's.
  const floor = GROUND+(SIDE-GROUND)*Math.abs(lat)
  c.off[0] += r*s*back; c.off[1] += r*s*lat
  c.off[2] += Math.max(r*(Math.cos(lean)-1), floor-(HIGH-.25*knee))
  for (const b of [c.hips, c.chest, c.head]) { b[0] -= lean*back; b[2] -= lean*lat }
}

// Which way a blow from `turn` puts someone down, as the way they fall
// and how they lie: pushed from the front they go over backwards onto
// their back, from behind onto their face, from the side onto that side.
export function wayOf(turn, style = 'topple') {
  if (style === 'crumple' || style === 'spin') return { way: Math.PI, lie: 'front' }
  // The legs taken out from under them: whichever way, onto the back.
  if (style === 'swept') return { way: 0, lie: 'back' }
  const back = turn?.back ?? 1, lat = turn?.lat ?? 0
  if (style === 'fly' || Math.abs(back) >= Math.abs(lat)*.8) return back >= 0 ? { way: 0, lie: 'back' } : { way: Math.PI, lie: 'front' }
  return { way: lat > 0 ? Math.PI/2 : -Math.PI/2, lie: lat > 0 ? 'right' : 'left' }
}

// How each one lies, with three variants (§4.5 R9): head turned, one
// knee up, an arm flung over the head. The first key of each get-up is
// the plain lie these vary.
const LIE = {
  back: [
    { h: [0, 0, 0, 35], a: [1, [.5, 1.2, -.14], [-.45, 1.3, -.14]], u: 2 },
    { h: [0, 0, 0, -25], f: [P(.05, .32, -.25, 0), P()], u: 3, a: [1, [.35, 1.75, -.14], [-.5, 1.15, -.14]] },
    { h: [0, 0, 0, 15], c: [0, 0, 0, 12], a: [1, [.15, 1.05, .1], [-.55, 1.45, -.14]], f: [P(), P(-.12, 0, .05, 0)] },
  ],
  front: [
    { h: [0, 0, 0, 70], a: [1, [.38, 1.6, .14], [-.3, 1.2, .14]] },
    { h: [0, 0, 0, -70], a: [1, [.25, .95, .1], [-.42, 1.55, .14]], f: [P(.08, 0, 0, 0), P(-.1, 0, 0, 0)] },
    { h: [0, 0, 0, 65], c: [0, 0, 0, -10], a: [1, [.4, 1.5, .14], [-.4, 1.45, .14]] },
  ],
  // Written lying on the +x side: knees drawn forward, the lower arm out
  // along the ground, the upper one over it, the chest rolled a little
  // past the side so the shoulder underneath is not driven into the street.
  side: [
    { h: [10], c: [0, 0, 0, 30], a: [1, [.18, 1.42, .35], [-.05, 1.2, .38]], f: [P(.22, 0, -.1, 0), P(.3, .04, -.16, 0)] },
    { h: [5], c: [0, 0, 0, 30], a: [1, [.2, 1.62, .2], [-.08, 1.05, .3]], f: [P(.1, 0, -.04, 0), P(.35, .05, -.2, 0)] },
    { h: [15], c: [0, 0, 0, 30], a: [1, [.18, 1.3, .38], [-.02, 1.35, .35]], f: [P(.3, 0, -.15, 0), P(.3, .03, -.12, 0)] },
  ],
}

// Getting up (§13): a thug in 0.9 s, a brute in 1.4. Off the back: roll
// to the side, a hand down, onto a knee, up. Off the front: push up, back
// onto the knees, a foot forward, up. Times are fractions of the rise;
// the first key is the plain lie, the last the guard.
export const GETUP = .9, RISE_HEAVY = 1.4
const RISE = {
  back: table(
    K(0, { o: [.87, 0, -.82], c: [-90], p: [-88], h: [-78], u: 2, a: both(1, .45, 1.25, -.14) }),
    K(.24, { o: [.85, 0, -.8], c: [-82, 0, 0, 65], p: [-85, 0, 0, 45], h: [-55, 0, 0, 30], u: 1, f: [P(.02, .12, -.38, 0), P(-.05, .05, -.32, 0)], a: [1, [.4, 1.25, -.05], [.2, 1.3, .25]] }),
    K(.45, { o: [.72, 0, -.74], c: [-30, 0, 0, 30], p: [-65, 0, 0, 25], h: [-10, 0, 0, 10], u: 1.5, f: [P(.06, 0, -.45, 0), P(-.06, .02, -.52, 0)], a: [1, [.32, .8, -.3], [-.15, 1.2, .35]] }),
    K(.66, { o: [.3, 0, -.42], c: [25], p: [8], h: [5], u: -.3, f: [P(.06, 0, -.06, 0), P(-.08, 0, -.55, 0)], a: [.9, [.12, .98, .38], [-.3, 1.15, .2]] }),
    K(.84, { o: [.08, 0, -.15], c: [14], h: [-4], k: .3, f: [P(.04, 0, .04, 0), P(-.05, 0, -.18, 0)], a: both(.5, .15, 1.3, .25) }),
    K(1, {})),
  front: table(
    K(0, { o: [-.87, 0, -.84], c: [90], p: [88], h: [65], u: -1, a: both(1, .35, 1.5, .14) }),
    K(.3, { o: [-.8, 0, -.72], c: [62], p: [84], h: [45], u: -1, a: both(1, .24, 1.12, .5) }),
    K(.55, { o: [-.22, 0, -.52], c: [48], p: [38], h: [20], u: -2, f: [P(.04, .02, -.32, 0), P(-.04, .02, -.32, 0)], a: both(1, .2, .92, .55) }),
    K(.76, { o: [-.08, 0, -.36], c: [28], p: [12], h: [5], u: -.4, f: [P(.06, 0, .22, 0), P(-.06, .01, -.36, 0)], a: [.9, [.12, .98, .38], [-.3, 1.15, .2]] }),
    K(.9, { o: [0, 0, -.12], c: [12], h: [-4], k: .3, f: [P(.04, 0, .1, 0), P(-.05, 0, -.12, 0)], a: both(.5, .15, 1.3, .25) }),
    K(1, {})),
}

// A standing reaction carried into a fall, given way by `gain` as the
// body goes over: what it leaves on the floor is nothing, so the body
// lands flat rather than bent through the street (and lifted clear of it
// whole). How far round it turned them stays, since that is where they
// now face.
function into(c, name, age, side, turn, gain) {
  const yaw = c.yaw, list = TABLES[name]
  reaction(name, age, side, c, turn, gain)
  c.yaw = yaw+(age < LENGTH[name] ? keys(list, age)[16]*D*side : 0)
}

// A topple or a crumple, `age` seconds after the blow, onto the floor.
// The blow's own reaction plays first (§4.5), so the fall reads as that
// blow; the knees go; the body tips from the feet, faster as it goes,
// lands, bounces once and settles. Returns how far over they are, 0
// standing to 1 flat.
export const KO = { react: .12, buckle: .35, land: .8, settle: .2, swept: .5, thrown: .42 }
function fall(age, style, turn, side, c, react = 'snap', spun = false) {
  const { way } = wayOf(turn, style)
  const back = Math.cos(way), lat = Math.sin(way)
  if (style === 'fly') {
    // Thrown off their feet, jack-knifed round the hips: the chest back
    // up toward the head, the legs up toward the feet, arms trailing; then
    // flat on landing. Off the feet over a fifth of a second: any quicker
    // and the head jumps a third of a metre between frames.
    const up = smooth(age/.2), land = smooth((age-KO.thrown)/.12), air = up*(1-land)
    topple(c, (70*up+20*land)*D, way, 0)
    c.off[2] += .32*bump(age/.48)
    c.chest[0] += 28*D*back*air; c.head[0] += 35*D*back*air; c.hips[0] += 10*D*back*air
    for (const f of c.feet) { f[1] += .42*air; f[2] += .12*back*air }
    c.kneeUp += 2
    fists(c, up*(1-land*.3), [.32, 1.6, .42], [-.32, 1.55, .42])
    if (spun) {
      // Swung round on a line and let go: one whole turn through the air
      // about the hips rather than the feet, landing square to the way it
      // was thrown. The figure turns about its feet, so the hips (and the
      // feet with them) are carried back the other way to stay put.
      const turned = age < KO.thrown ? 2*Math.PI*smooth(age/KO.thrown)*side : 0
      const s = Math.sin(turned), co = Math.cos(turned)
      const hx = c.off[1], hz = -c.off[0], nx = hx*co-hz*s, nz = hx*s+hz*co
      c.off[1] = nx; c.off[0] = -nz
      for (const f of c.feet) { f[0] += nx-hx; f[2] += nz-hz }
      c.yaw += turned
    }
    return (70*up+20*land)/90
  }
  if (style === 'swept') {
    // The legs taken out from under them: the feet kicked out the way they
    // face, the body dropping almost straight down behind them, arms
    // thrown up, and onto the back.
    const k = clamp(age/KO.swept), drop = k*k
    into(c, 'sweep', Math.min(age, .06), side, null, 1-drop)
    topple(c, 90*D*drop, way, 0)
    // The hips land nearer where they stood than a pole would put them.
    const r = (HIGH-ANKLE)*Math.sin(90*D*drop)*.45
    c.off[0] -= r*back; c.off[1] -= r*lat
    for (const f of c.feet) { f[2] += r*back*1.2; f[0] -= r*lat*1.2; f[1] += .2*bump(k) }
    c.kneeUp += 2*k
    fists(c, 1-smooth((age-KO.swept)/.15), [.45, 1.6, .2], [-.45, 1.55, .25])
    if (age > KO.swept) c.off[2] += .03*bump((age-KO.swept)/.12)
    return drop
  }
  if (style === 'crumple') {
    // Folded over the blow, down onto the knees, then over onto the face.
    const kneel = smooth((age-.08)/.32), over = clamp((age-.42)/.38), tip = over*over
    into(c, 'fold', Math.min(age, .1), side, null, 1-tip)
    c.knee = Math.max(c.knee, .3*(1-kneel))
    c.off[2] -= .42*kneel*(1-tip); c.off[0] -= .05*kneel*(1-tip)
    for (const f of c.feet) f[2] -= .34*kneel*(1-tip)
    c.kneeUp -= 1.5*kneel
    c.chest[0] += 35*D*kneel*(1-tip); c.head[0] += 25*D*kneel*(1-tip)
    topple(c, 90*D*tip, way, 0)
    // Hands out to break it.
    fists(c, kneel, [.15, 1.05, .25], [-.15, 1.05, .25])
    fists(c, tip, [.3, 1.4, .45], [-.3, 1.4, .45])
    return tip
  }
  // A topple, or a spin and a drop.
  const k = clamp((age-KO.buckle)/(KO.land-KO.buckle)), over = k*k
  if (style === 'spin') {
    into(c, 'spin', Math.min(age, .3), side, null, 1-over)
    c.yaw += 60*D*side*smooth((age-.2)/.35)
  } else into(c, react, age, side, turn, 1-over)
  const buckle = smooth((age-KO.react)/(KO.buckle-KO.react))
  c.knee = Math.max(c.knee*(1-buckle), .55*buckle*(1-smooth((age-KO.land)/.3)))
  // The chin drops going backwards; going forwards the back arches, the
  // head comes up and the hands go out to break it. Either way the curl
  // is away from the street the body is going down onto.
  const forward = Math.cos(way) < -.5
  c.chest[0] += (forward ? -10 : 15)*D*buckle; c.head[0] += (forward ? -25 : 20)*D*buckle
  let lean = 90*D*over
  if (age > KO.land) {
    const after = age-KO.land
    // The street stops it: the body bounces once up off it and settles,
    // the head a moment late coming down.
    lean = 90*D-4*D*Math.sin(clamp(after/KO.settle)*Math.PI)*Math.exp(-after*6)
    c.off[2] += .035*bump(after/.12)
    c.head[0] += 10*D*bump((after-.05)/.12)*Math.cos(way)
  }
  topple(c, lean, way)
  // Arms fly up as they go, slap down as they land.
  if (forward) fists(c, buckle*(1-smooth((age-KO.land)/.15)), [.28, 1.35, .5], [-.28, 1.35, .5])
  else fists(c, buckle*(1-smooth((age-KO.land)/.1)), [.45, 1.5, .25], [-.45, 1.5, .25])
  if (style === 'spin') c.kneeUp -= k
  else c.kneeUp += 2*k
  return Math.min(1, lean/(90*D))
}

const HEAD = { front: -25, back: 12 }

// Lie as `how` ('back', 'front', 'left', 'right'), variant `n`, faded in
// by `k` (the hands by `hands`). A final slump at 1.2 s: the limbs give
// up the last of it.
function lie(c, how, n, side, k, hands, slump) {
  const v = K(0, LIE[how === 'back' || how === 'front' ? how : 'side'][n % 3])[1]
  const s = how === 'left' ? -1 : how === 'right' ? 1 : side
  apply(c, v.map((x, i) => i >= 30 ? x : i === 29 ? x*hands : x*k), s)
  c.head[0] += 6*D*slump*(how === 'front' ? 1 : -1)
  c.off[2] -= .01*slump
  for (const at of c.arms.at) at[1] -= .04*slump
}

// Knocked out (§4.5): the fall for the blow that did it, then lie there.
// `style` from fallOf, `turn` the way the blow pushed, `variant` which
// way to lie.
//
// `yaw` is how far round the body already was when it went down (the
// blow before turned it): the fall starts from there instead of snapping
// back square first.
// How long after the blow each way down is flat on the street.
export const landing = (style, from) => from === 'air' ? 0 : style === 'fly' ? .48 :
  style === 'crumple' ? KO.land+.02 : style === 'swept' ? KO.swept : KO.land

export function knockedOut(age, { style = 'topple', react = 'snap', turn = null, side = 1, variant = 0, from, yaw = 0, spun = false } = {}, c = still()) {
  const { way, lie: how } = wayOf(turn, style)
  const landed = landing(style, from)
  c.yaw += yaw
  // The head comes up off the street as the body goes over, turned onto a
  // cheek face down, the chin a little in on the back, so it lands
  // already lying as it will lie.
  const head = (HEAD[how] ?? 0)*D
  if (from !== 'air') c.head[0] += head*fall(age, style, turn, side, c, react, spun)
  const down = from === 'air' ? 1 : smooth((age-landed)/.25)
  if (down > 0) {
    const base = still()
    topple(base, 90*D, way, 0)
    base.head[0] += head
    if (from === 'air') base.off[2] += .04*bump(age/.14)
    const after = age-landed
    lie(base, how, variant, side, smooth(after/.3), smooth(after/.12), smooth((after-1.2)/.6))
    base.yaw += c.yaw
    blendInto(c, base, down)
  }
  return c
}

// Knocked down but not out: the same fall, then up again over the last
// `rise` seconds of the `left` they have on the floor. The get-up never
// starts before the body has landed: a short time on the floor (a blast,
// a yank) gets a quicker get-up, and one too short even for the fall and
// a moment's lie plays the fall faster rather than two at once.
// For `total` seconds on the floor: how much faster than usual the fall
// plays (`pace`), when it is flat (`landed`, in real seconds) and how long
// the get-up takes (`rise`, the last of the total). A get-up quicker than
// LEAST throws the head up a third of a metre a frame.
const LEAST = .65
export function floorTimes(style, total, heavy = false, from) {
  const fell = landing(style, from)
  const pace = fell > 0 && total-LEAST < fell ? fell/Math.max(total-LEAST, fell*.5) : 1
  return { pace, landed: fell/pace, rise: Math.min(heavy ? RISE_HEAVY : GETUP, Math.max(LEAST, total-fell/pace)) }
}

export function knockedDown(age, left, { style = 'topple', react, turn = null, side = 1, heavy = false, from, yaw = 0, spun = false } = {}, c = still()) {
  const { pace, rise } = floorTimes(style, age+left, heavy, from)
  knockedOut(age*pace, { style, react, turn, side, variant: 0, from, yaw, spun }, c)
  if (left < rise) {
    const { lie: how } = wayOf(turn, style)
    const list = RISE[how === 'front' ? 'front' : 'back']
    const k = 1-left/rise
    const up = still()
    // Off a side, roll onto the back first: the get-up starts from there,
    // and the roll takes a little longer to come in than a plain start.
    const onSide = how === 'left' || how === 'right'
    const s = how === 'left' ? -1 : how === 'right' ? 1 : side
    apply(up, keys(list, onSide ? .2+.8*k : k), s)
    up.yaw = c.yaw*(1-smooth(k*1.5))
    const w = smooth(k*(onSide ? 2.5 : 6))
    blendInto(c, up, w)
  }
  return c
}

// c = c*(1-w) + o*w over every channel.
// Where the pedestrian renderer holds a fist with no other say over it
// (sidewalk/pose.js fightArm): the lead a little higher and further out.
export const guard = (s, lead) => s === lead ? [s*.15, 1.31, .2] : [s*.11, 1.36, .3]

export function blendInto(c, o, w, armW = w) {
  if (w <= 0 && armW <= 0) return c
  const mix = (a, b, w) => { for (let i = 0; i < a.length; i++) a[i] += (b[i]-a[i])*w }
  if (w > 0) {
    mix(c.hips, o.hips, w); mix(c.chest, o.chest, w); mix(c.head, o.head, w); mix(c.off, o.off, w)
    c.knee += (o.knee-c.knee)*w; c.yaw += (o.yaw-c.yaw)*w; c.kneeUp += (o.kneeUp-c.kneeUp)*w
    c.aim = (c.aim ?? 0)+((o.aim ?? 0)-(c.aim ?? 0))*w
    mix(c.feet[0], o.feet[0], w); mix(c.feet[1], o.feet[1], w)
    for (const k of ['pitch', 'roll', 'twist', 'pivot', 'lift']) c.body[k] += (o.body[k]-c.body[k])*w
  }
  // Arms: where a pose has no say over them (weight 0) they sit on the
  // guard, so blend the places they would actually be.
  const a = c.arms, b = o.arms
  if (armW > 0) {
    for (let i = 0; i < 2; i++) {
      const p = a.at[i], q = b.at[i], g = guard(i ? -1 : 1, c.lead ?? 1)
      for (let j = 0; j < 3; j++) {
        const from = g[j]+(q[j]-g[j])*b.w, to = g[j]+(p[j]-g[j])*a.w
        p[j] = to+(from-to)*armW
      }
    }
    a.w = 1
  }
  return c
}

// A deep copy, to hold a pose while the next one blends in.
export function copy(c) {
  return {
    hips: [...c.hips], chest: [...c.chest], head: [...c.head], off: [...c.off], knee: c.knee,
    body: { ...c.body }, yaw: c.yaw, feet: [[...c.feet[0]], [...c.feet[1]]], kneeUp: c.kneeUp, aim: c.aim ?? 0,
    arms: { w: c.arms.w, at: [[...c.arms.at[0]], [...c.arms.at[1]]] },
  }
}

// ---- standing, moving and fighting ----

// The fighting stance: the striking hand's side back, the other foot
// forward, knees soft, a little forward over them.
export function stance(c, hand, k = 1) {
  return apply(c, K(0, { c: [6, 10], p: [0, 14], h: [-3, -16], k: .14,
    f: [P(-.02, 0, -.13, 0), P(.03, 0, .13, 0)] })[1], hand, null, k)
}

// Feet stepping under a body on the move, any way it goes: a boxer's
// shuffle when slow or sideways, longer and higher strides when it runs
// in. `phase` counts cycles, `dx, dz` the way it goes in its own frame
// (unit), `speed` m/s, `k` how much. Each foot is planted for half a
// cycle, sliding back under the body as it passes, then lifts and swings
// through to the front; the body leans the way it goes.
export const strideFor = speed => clamp(.45+.28*speed, .45, 1.5)
export function stepping(c, phase, dx, dz, speed, k) {
  const stride = strideFor(speed), high = Math.min(.22, .05+.045*speed)
  for (let i = 0; i < 2; i++) {
    const q = (phase+.5*i) % 1
    const along = q < .5 ? .25-q : -.25+smooth((q-.5)*2)*.5
    const lift = q < .5 ? 0 : high*bump((q-.5)*2)
    const f = c.feet[i]
    f[0] += dx*along*stride*k; f[2] += dz*along*stride*k; f[1] += lift*k
  }
  c.knee = Math.max(c.knee, Math.min(.35, .16+.04*speed)*k)
  c.chest[0] += 3*D*Math.min(speed, 5)*dz*k; c.chest[2] -= 2*D*Math.min(speed, 5)*dx*k
  c.off[2] -= .012*Math.min(speed, 5)*Math.abs(Math.sin(2*Math.PI*phase))*k
  return c
}

// Body language (research/enemy-ai.md D). Each adds to the stance.
export const MOODS = {
  // Circling to flank: low and tight.
  flank: c => { c.knee = Math.max(c.knee, .25); fists(c, .5, [.1, 1.42, .22], [-.1, 1.42, .22]) },
  // Half of a pincer, waiting on the other: both fists drawn back.
  poised: (c, t) => { c.knee = Math.max(c.knee, .3); c.chest[0] += 10*D; c.off[2] += .015*Math.sin(t*7); fists(c, .9, [.25, 1.35, -.1], [-.25, 1.35, -.1]) },
  // Behind a shield: the lead arm out in front, chest over it.
  shield: (c, t, hand) => { c.knee = Math.max(c.knee, .2); c.chest[0] += 7*D; fists(c, .9, hand > 0 ? [.12, 1.38, .22] : [.1, 1.3, .45], hand > 0 ? [-.1, 1.3, .45] : [-.12, 1.38, .22]) },
  // Hurt and backing off: a hand on the ribs, bent over it.
  breather: (c, t, hand) => {
    c.chest[0] += 15*D; c.head[0] += 8*D; c.knee = Math.max(c.knee, .15); c.off[2] += .01*Math.sin(t*3)
    fists(c, .9, hand > 0 ? [.12, 1.0, .14] : [.2, 1.2, .3], hand > 0 ? [-.2, 1.2, .3] : [-.12, 1.0, .14])
  },
  // Losing their nerve: the guard down, looking round.
  wavering: (c, t) => { c.chest[0] -= 3*D; c.head[1] += 25*D*Math.sin(t*1.3); fists(c, .6, [.15, 1.12, .25], [-.15, 1.12, .25]) },
  // Stunned by a parry: arms hang, the head lolls, the knees wobble.
  dizzy: (c, t) => {
    c.knee = Math.max(c.knee, .3+.08*Math.sin(t*4)); c.chest[0] += 15*D; c.chest[2] += 10*D*Math.sin(t*2.2)
    c.head[0] += (18+10*Math.sin(t*3.1))*D; c.head[1] += 20*D*Math.sin(t*1.7)
    c.body.roll += .06*Math.sin(t*2.2)
    for (let i = 0; i < 2; i++) c.feet[i][1] += .05*Math.max(0, Math.sin(t*3.3+i*Math.PI))
    fists(c, .9, [.25, .95+.04*Math.sin(t*3), .1], [-.25, .95+.04*Math.sin(t*3+1), .1])
  },
  // Wrapped in webbing: arms pinned, feet together, writhing, a hop.
  webbed: (c, t) => {
    c.chest[1] += 12*D*Math.sin(t*7); c.chest[2] += 6*D*Math.sin(t*5); c.head[1] += 18*D*Math.sin(t*6+1)
    c.off[2] += .03*Math.max(0, Math.sin(t*4))
    c.feet[0][0] -= .06; c.feet[1][0] += .06
    fists(c, 1, [.2, 1.0, .03], [-.2, 1.0, .03])
  },
  // Hovering: legs hanging, arms out for balance, a slow bob.
  hover: (c, t) => {
    c.off[2] += .05*Math.sin(t*2); c.chest[0] += 10*D; c.knee = Math.max(c.knee, .15)
    c.feet[0][1] += .1; c.feet[1][1] += .14; c.feet[0][2] -= .04; c.feet[1][2] -= .1
    fists(c, .6, [.42, 1.25+.05*Math.sin(t*2.4), .1], [-.42, 1.25+.05*Math.sin(t*2.4+.5), .1])
  },
}

// Launched and juggled: lying in the air, tumbling slowly, flailing on
// the way up and flatter on the way down. `rising` 0..1.
export function juggled(c, t, rising, k = 1) {
  const up = still()
  topple(up, (70-25*rising)*D, 0, 0)
  up.off[2] += .1
  up.hips[0] += 20*D*rising; up.feet[0][1] += .25*rising; up.feet[1][1] += .3*rising
  up.feet[0][2] += .2*rising; up.feet[1][2] += .25*rising; up.kneeUp += 2
  up.body.roll = .15*Math.sin(t*2.3); up.body.pivot = .4
  fists(up, 1, [.45, 1.55+.1*Math.sin(t*11), .1], [-.45, 1.5+.1*Math.sin(t*11+2), .1])
  return blendInto(c, up, k)
}

// ---- attacks ----

// Every attack's look (§4.7): `draw` is the wind-up over its length (0
// to 1), ending drawn back and readable; the last moment of the wind-up
// drives into `hit`, which is the blow from contact on, in seconds,
// returning to the guard. Written for the +x hand.
const punch = {
  draw: table(K(0, {}),
    K(.6, { c: [-8, 35], p: [0, 12], o: [.06], k: .2, a: [1, [.22, 1.38, -.12], [-.12, 1.36, .3]] }),
    K(1, { c: [-9, 38], p: [0, 13], o: [.07], k: .22, a: [1, [.23, 1.39, -.14], [-.12, 1.36, .3]] })),
  hit: table(K(0, { c: [14, -25], p: [0, -15], o: [-.1], k: .15, f: [P(0, .02), P()], a: [1, [.03, 1.42, .62], [-.14, 1.36, .25]] }),
    K(.12, { c: [12, -22], p: [0, -13], o: [-.09], k: .15, a: [1, [.04, 1.41, .6], [-.14, 1.36, .25]] }),
    K(.45, {})),
}
const ATTACKS = {
  punch,
  // A club or a bat: up over the shoulder, down across the body.
  club: {
    draw: table(K(0, {}), K(1, { c: [-15, 30, -5], p: [0, 10], o: [.05], k: .15, a: [1, [.25, 1.88, -.2], [-.15, 1.38, .3]] })),
    hit: table(K(0, { c: [25, -30, 8], p: [5, -12], o: [-.1], k: .28, f: [P(0, .02), P()], a: [1, [-.15, 1.02, .52], [-.18, 1.2, .3]] }),
      K(.1, { c: [22, -28, 7], p: [4, -11], o: [-.09], k: .28, a: [1, [-.18, .98, .48], [-.2, 1.18, .28]] }),
      K(.5, {})),
  },
  // Both hands into the chest.
  shove: {
    draw: table(K(0, {}), K(1, { c: [-5], o: [.08], k: .3, a: both(1, .15, 1.3, .1) })),
    hit: table(K(0, { c: [18], o: [-.15], k: .2, f: [P(), P(0, .02, .15)], a: both(1, .18, 1.35, .6) }), K(.15, { c: [16], o: [-.14], k: .2, f: [P(), P(0, 0, .15)] }), K(.5, {})),
  },
  // A flurry: crouched and tight, then fists going like pistons.
  flurry: {
    draw: table(K(0, {}), K(1, { c: [12, 10], h: [-8], k: .35, a: both(1, .12, 1.4, .18) })),
    hit: table(K(0, { c: [15, -15], o: [-.08], k: .3, a: [1, [.04, 1.4, .6], [-.12, 1.4, .2]] }),
      K(.08, { c: [15, 15], o: [-.08], k: .3, a: [1, [.12, 1.4, .2], [-.04, 1.4, .6]] }),
      K(.16, { c: [15, -15], o: [-.08], k: .3, a: [1, [.04, 1.4, .6], [-.12, 1.4, .2]] }),
      K(.24, { c: [15, 15], o: [-.08], k: .3, a: [1, [.12, 1.4, .2], [-.04, 1.4, .6]] }),
      K(.55, {})),
  },
  // A charge: crouched, head down, pawing; then the shoulder goes in.
  charge: {
    draw: table(K(0, {}), K(1, { c: [30], h: [-15], p: [10], k: .5, o: [.05], f: [P(-.02, 0, -.2), P(.03, 0, .15)], a: both(1, .25, 1.05, -.15) })),
    hit: table(K(0, { c: [35, 20], h: [-12], p: [12], o: [-.2], k: .3, f: [P(0, .05, -.1), P(0, 0, .2)], a: both(1, .35, 1.3, .45) }),
      K(.15, { c: [30, 18], h: [-10], o: [-.18], k: .3, a: both(1, .33, 1.3, .42) }),
      K(.55, {})),
  },
  // A shield driven forward with the shoulder behind it.
  bash: {
    draw: table(K(0, {}), K(1, { c: [10, -15], k: .32, o: [.06], a: [1, [.12, 1.38, .2], [-.1, 1.32, .3]] })),
    hit: table(K(0, { c: [15, 10], o: [-.18], k: .25, f: [P(), P(0, .02, .18)], a: [1, [.12, 1.38, .25], [-.08, 1.36, .65]] }),
      K(.15, { c: [14, 8], o: [-.16], k: .25, f: [P(), P(0, 0, .18)] }), K(.5, {})),
  },
  // Both fists together over the head, brought down like a hammer.
  hammer: {
    draw: table(K(0, {}), K(1, { c: [-18], h: [-10], o: [.04], k: .1, a: both(1, .06, 1.95, -.05) })),
    hit: table(K(0, { c: [40], h: [15], o: [-.1], k: .45, f: [P(), P(0, .02, .12)], a: both(1, .06, .95, .55) }),
      K(.15, { c: [38], h: [14], o: [-.1], k: .45, a: both(1, .07, .92, .52) }), K(.6, {})),
  },
  // Wide and low across everything in front.
  sweep: {
    draw: table(K(0, {}), K(1, { c: [10, 60], p: [0, 25], k: .35, o: [.04], a: [1, [.45, 1.15, -.15], [.3, 1.2, -.05]] })),
    hit: table(K(0, { c: [18, -60], p: [0, -25], k: .4, o: [-.05], a: [1, [-.3, 1.0, .42], [-.45, .95, .35]] }),
      K(.15, { c: [18, -66], p: [0, -27], k: .4, a: [1, [-.38, 1.0, .3], [-.5, .95, .2]] }), K(.6, {})),
  },
  // Teeth first, hands clawing.
  bite: {
    draw: table(K(0, {}), K(1, { c: [25], h: [-5], k: .35, a: both(1, .2, 1.15, .35) })),
    hit: table(K(0, { c: [35], h: [10], o: [-.25], k: .25, f: [P(), P(0, .03, .15)], a: both(1, .15, 1.3, .6) }), K(.35, {})),
  },
  // Right down, then a leap.
  pounce: {
    draw: table(K(0, {}), K(1, { c: [40], h: [-20], k: .6, o: [.06], a: both(1, .25, 1.0, -.2) })),
    hit: table(K(0, { c: [20], h: [-10], o: [-.25, 0, .25], f: [P(0, .15, -.05), P(0, .15, -.05)], a: both(1, .2, 1.6, .5) }),
      K(.2, { c: [25], o: [-.2, 0, .1], k: .3, a: both(1, .2, 1.4, .5) }), K(.6, {})),
  },
  // A hand to the ear, the gadget held out.
  jam: {
    draw: table(K(0, {}), K(1, { h: [5, 0, 15], c: [0, 10], a: [1, [.14, 1.58, .06], [-.08, 1.25, .35]] })),
    hit: table(K(0, { h: [5, 0, 15], c: [5, 10], a: [1, [.14, 1.58, .06], [-.05, 1.35, .5]] }), K(.6, {})),
  },
  // Palms together at the chest, charging, thrust out.
  beam: {
    draw: table(K(0, {}), K(1, { c: [-5], h: [-4], a: both(1, .05, 1.3, .25) })),
    hit: table(K(0, { c: [8], o: [-.06], a: both(1, .05, 1.42, .65) }), K(.25, { c: [6], a: both(1, .06, 1.42, .62) }), K(.6, {})),
  },
  // A throw: drawn back and up, released forward and high.
  throw: {
    draw: table(K(0, {}), K(1, { c: [-10, 35], p: [0, 12], o: [.05], k: .15, a: [1, [.25, 1.6, -.28], [-.2, 1.4, .4]] })),
    hit: table(K(0, { c: [15, -25], p: [0, -12], o: [-.08], k: .15, f: [P(0, .03), P(0, 0, .1)], a: [1, [.05, 1.5, .6], [-.2, 1.15, .15]] }),
      K(.12, { c: [14, -22], o: [-.08], k: .15, a: [1, [.02, 1.35, .55], [-.2, 1.15, .15]] }), K(.5, {})),
  },
  // The nozzle at the hip, swept across.
  spray: {
    draw: table(K(0, {}), K(1, { c: [5, 50], p: [0, 18], k: .2, a: [1, [.2, 1.05, .25], [.1, 1.1, .3]] })),
    hit: table(K(0, { c: [8, 30], k: .2, a: [1, [.1, 1.08, .4], [0, 1.1, .42]] }),
      K(.3, { c: [8, -50], p: [0, -18], k: .2, a: [1, [-.2, 1.08, .35], [-.28, 1.1, .3]] }), K(.6, {})),
  },
  // A palm to the hip, then out at the face.
  brand: {
    draw: table(K(0, {}), K(1, { c: [-5, 30], k: .18, o: [.04], a: [1, [.2, 1.0, -.1], [-.15, 1.35, .3]] })),
    hit: table(K(0, { c: [14, -20], o: [-.1], k: .15, a: [1, [.05, 1.38, .62], [-.15, 1.3, .25]] }), K(.12, {
      c: [12, -18], o: [-.09], k: .15, a: [1, [.05, 1.38, .6], [-.15, 1.3, .25]] }), K(.45, {})),
  },
}
// Which look each roster attack (combat/roster.js) has.
export const ATTACK_STYLE = {
  swing: 'punch', jab: 'punch', club: 'club', shove: 'shove', lunge: 'charge', flurry: 'flurry',
  bash: 'bash', chop: 'hammer', slam: 'hammer', sweep: 'sweep', charge: 'charge', rush: 'charge',
  bite: 'bite', pounce: 'pounce', jam: 'jam', beam: 'beam', gas: 'throw', net: 'throw',
  spray: 'spray', brand: 'brand', burst: 'aim', rail: 'aim',
}
const look = name => ATTACKS[ATTACK_STYLE[name]] ?? punch

// Seconds before contact the drive starts.
const DRIVE = .2

// The wind-up, `k` 0..1 through it with `left` seconds to go: drawn
// back, readable, then driven into the blow just as it lands. A charge
// paws at the ground while it waits.
export function windup(k, left, hand, name, c = still(), t = 0) {
  const a = look(name)
  const v = keys(a.draw, k)
  const drive = smooth(1-left/DRIVE)
  apply(c, drive > 0 ? v.map((x, i) => x+(a.hit[0][1][i]-x)*drive) : v, hand)
  if (ATTACK_STYLE[name] === 'charge' && drive <= 0) {
    c.off[2] += .03*Math.abs(Math.sin(t*6))*smooth(k*3)
    c.feet[0][1] += .05*Math.max(0, Math.sin(t*6))*smooth(k*3)
  }
  return c
}

// The blow from contact on, `age` seconds.
export function strike(age, hand, name, c = still()) {
  const a = look(name)
  return apply(c, keys(a.hit, age), hand)
}

// ---- guns (§14: aim 0.6, shot 0.1, recover 0.4) ----

// Low and ready: both hands on the gun at the waist, muzzle down.
export function ready(c, hand, k = 1) {
  fists(c, k, hand > 0 ? [.06, 1.08, .32] : [-.02, 1.1, .3], hand > 0 ? [.02, 1.1, .3] : [-.06, 1.08, .32])
  c.chest[0] += 5*D*k
  return c
}

// Drawn from the hip, `k` 0..1: the gun hand down to the holster and up.
export function draw(c, hand, k) {
  const at = smooth(k*2), up = smooth(k*2-1)
  const hip = hand > 0 ? [.22, .95, -.02] : [-.22, .95, -.02]
  fists(c, at*(1-up), hand > 0 ? hip : [-.15, 1.3, .25], hand > 0 ? [.15, 1.3, .25] : hip)
  ready(c, hand, up)
  return c
}

// Aimed down the gun line: arms out at shoulder height, head down to the
// sights, bladed to the gun side. `up` is the elevation to the target,
// `across` how far it is round from the way the body faces (both
// radians), `k` how far up into the aim.
//
// The chest, hips and head yaws pose.js reads are each the whole turn
// from the figure's facing, not a turn on top of the bone below, so the
// aim sets them outright rather than adding to the stance: the chest
// squares to the target plus the blade, and the fists swing back by the
// blade inside the chest, so the gun points where the target is
// whichever hand holds it. A `long` gun (the rail shooter's rifle) is
// held with the gun hand back by the shoulder, where the stock sits, and
// the other out along the barrel.
const BLADE = 14*D
export function aim(c, hand, up, across, k = 1, long = false) {
  const to = clamp(across, -.9, .9), blade = BLADE*hand
  c.chest[1] += (to+blade-c.chest[1])*k
  c.hips[1] += (to*.5+blade*1.3-c.hips[1])*k
  c.head[1] += (to-c.head[1])*k
  c.chest[0] -= up*.8*k
  c.head[0] += (8*D-up*.2)*k
  const y = 1.42+.2*up, s = Math.sin(blade), co = Math.cos(blade)
  const swing = ([x, h, z]) => [x*co-z*s, h, x*s+z*co]
  const gun = swing(long ? [0, y-.03, .36] : [0, y, .58])
  const other = swing(long ? [-.02*hand, y-.05, .64] : [-.035*hand, y-.02, .52])
  fists(c, k, hand > 0 ? gun : other, hand > 0 ? other : gun)
  c.knee = Math.max(c.knee, .12*k)
  c.aim = Math.max(c.aim ?? 0, k)
  return c
}

// A shot's kick, `age` seconds after it: muzzle up, the shoulders back.
// A rail is one big kick that rocks them back a step.
export function recoil(c, age, big = false) {
  const kick = Math.exp(-age*(big ? 9 : 26))*smooth(age/.02)
  const s = big ? 2.2 : 1
  c.chest[0] -= 6*D*kick*s; c.head[0] -= 4*D*kick*s; c.off[0] += .02*kick*s
  const a = c.arms
  if (a.w > 0) for (const at of a.at) { at[1] += .06*kick*s; at[2] -= .05*kick*s }
  if (big) c.feet[0][2] -= .1*smooth(age/.15)*(1-smooth((age-.4)/.3))
  return c
}

// A reload, `k` 0..1: the spare hand down to the belt and back, eyes on
// the gun.
export function reload(c, hand, k) {
  const away = bump(k/.8), w = smooth(k*5)*(1-smooth((k-.8)/.2))
  const gun = [.06*hand, 1.18, .3], spare = [-.02*hand-.16*hand*away, 1.2-.22*away, .3-.28*away]
  fists(c, w, hand > 0 ? gun : spare, hand > 0 ? spare : gun)
  c.head[0] += 22*D*w*away
  return c
}

// The rounds of a burst land this far apart.
export const BURST = { gap: .075, kicks: .5, reload: .9 }
