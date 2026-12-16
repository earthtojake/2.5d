// Fight and street events to one-shot cues. The game hands the cue sheet
// a list of recent events, each with a rising `seq` and the time `at` it
// happened; the cue sheet plays each one once. Variation comes from the
// sequence number, never from Math.random, so a replay sounds the same.
// Levels follow research/sound.md: light hits stay modest, parries and the
// Spider-Sense sit clear of the mix, the finisher gets the low end.

// Where a sound sits left-right, from the hero's yaw and the source.
function sideOf(e, hero) {
  if (e.x == null || hero.x == null) return 0
  const dx = e.x-hero.x, dz = e.z-hero.z
  const d = Math.hypot(dx, dz)
  if (d < .5) return 0
  const cos = Math.cos(hero.yaw ?? 0), sin = Math.sin(hero.yaw ?? 0)
  return Math.max(-.8, Math.min(.8, .87*(dx*cos-dz*sin)/Math.hypot(3, d)))
}

// Each entry plays a few shots: [clip, delay, gain, rate].
const takes = (name, n, seq) => name+(1+seq%n)
const wobble = seq => 1+.045*Math.sin(seq*2.71)

export const FIGHT_CUES = {
  hit: (e, s) => e.heavy
    ? [['heavy', 0, .62, wobble(s)], [takes('grunt', 4, s), .03, .26, .92+.1*Math.sin(s)]]
    : [[takes('punch', 4, s), 0, .4+.03*Math.min(e.combo ?? 0, 10), wobble(s)],
       ...(s%3 === 0 ? [[takes('grunt', 4, s), .02, .18, 1.05]] : [])],
  launch: (e, s) => [['heavy', 0, .5, 1.12], [takes('grunt', 4, s), .04, .22, 1.1]],
  slam: (e, s) => [['heavy', 0, .66, .86], ['fall', .05, .4, 1]],
  glance: (e, s) => [['parry', 0, .18, 1.3+.05*Math.sin(s)]],
  miss: (e, s) => [['whiff', 0, .2, wobble(s)]],
  swing: (e, s) => [['whiff', 0, .14, .9*wobble(s)]],
  telegraph: (e, s) => [[takes('sense', 4, s), 0, .34, 1]],
  window: () => [['tick', 0, .45, 1]],
  dodge: (e, s) => [['dodge', 0, .34, wobble(s)]],
  perfect: () => [['perfect', 0, .5, 1], ['dodge', 0, .28, .9]],
  parry: (e, s) => [['parry', 0, .58, wobble(s)], [takes('grunt', 4, s+1), .06, .2, 1.08]],
  deflect: () => [['parry', 0, .42, 1.18]],
  whiff: () => [['whiff', 0, .24, .8]],
  shot: (e, s) => [['shot', 0, .32, wobble(s)]],
  web: (e, s) => [['snap', 0, .26, 1.2], ['wrap', .05, .22, 1.1]],
  wrapped: () => [['wrap', 0, .44, .95]],
  disarm: () => [['wrap', 0, .3, 1.1], ['parry', .03, .16, 1.5]],
  unshield: () => [['heavy', 0, .4, 1.25], ['parry', .02, .3, .8]],
  zip: () => [['whip', 0, .28, 1.1], ['snap', .02, .22, 1.05]],
  ko: (e, s) => [['fall', .08, .5, wobble(s)], [takes('grunt', 4, s+2), 0, .24, .82]],
  hurt: (e, s) => [['heavy', 0, .38, .74], [takes('grunt', 4, s), .02, .3, .9]],
  finisher: () => [['finisher', 0, .72, 1], ['scratch', .5, .2, 1]],
  explode: () => [['finisher', 0, .62, .7], ['fall', .1, .4, .8]],
  scanner: () => [['scanner', 0, .3, 1]],
  clear: () => [['scratch', .35, .16, 1.1]],
}

export function cueFight(events, shot, hero, last) {
  let seq = last
  for (const e of events ?? []) {
    if (e.seq <= last) continue
    seq = Math.max(seq, e.seq)
    if (hero.t-e.at > .3) continue
    const cue = FIGHT_CUES[e.type]
    if (!cue) continue
    const side = sideOf(e, hero)
    for (const [clip, delay, gain, rate] of cue(e, e.seq)) shot(clip, delay, gain, side, rate)
  }
  return seq
}
