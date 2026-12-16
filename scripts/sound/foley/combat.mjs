import { air, buffer, drift, edge, high, low, mix, random, range, rate, shape, strike, swell, tau, vary, write } from './dsp.mjs'
import { cloth } from './contact.mjs'

// Fight sounds, synthesized like the rest of the city. Insomniac found
// their first heavy impacts made the hero sound like a tank, so light
// hits here are mostly air and cloth with a small thump, and the sub
// boom is kept for the last blow of a string and for finishers
// (research/sound.md §2).

// A fast arm or leg through the air: band-passed noise sweeping up.
function whoosh(dst, start, len, gain, from, to) {
  const src = buffer(len)
  const flicker = drift(31)
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  const q = 1.7
  write(src, t => {
    const hz = from*(to/from)**(t/len)*(1+.07*flicker(t))
    const w = tau*hz/rate, alpha = Math.sin(w)/(2*q)
    const x = 2*random()-1
    const y = (alpha*(x-x2)+2*Math.cos(w)*y1-(1-alpha)*y2)/(1+alpha)
    x2 = x1; x1 = x; y2 = y1; y1 = y
    return y*Math.sqrt(3*(1+alpha)/alpha)
  })
  shape(src, t => swell(t/len, 0, 1, .55, .4)**1.6)
  mix(dst, src, gain, start)
}

// The moment of contact: a short bright click (knuckles on cloth), then
// the body's low thump.
function contact(dst, start, gain, body = 1) {
  const click = buffer(.02)
  air(click, 1, 3400, .9)
  air(click, .6, 6200, 1.1)
  shape(click, t => Math.exp(-t*420))
  mix(dst, click, .55*gain, start)
  strike(dst, start+.001, 1.9*gain*body, [[92, 1, .034], [141, -.6, .026], [233, .35, .018], [410, .2, .01]], vary(.06), 1, .002)
}

// Light hits: takes 0-3 differ by limb and weight.
export function punch(dst, take) {
  const [from, to, len, body] = [[420, 1500, .09, .9], [380, 1300, .1, 1], [460, 1700, .085, .85], [330, 1200, .12, 1.15]][take]
  whoosh(dst, 0, len, .5, from, to)
  contact(dst, len*.92, 1, body)
  const tail = buffer(.45)
  cloth(tail, take)
  mix(dst, tail, .35, len*.95)
  high(dst, 60)
  edge(dst, .002, .08)
}

// The last blow of a string, launchers and slams: longer swing, a deeper
// body and a sub boom underneath.
export function heavy(dst) {
  whoosh(dst, 0, .16, .62, 260, 1100)
  contact(dst, .15, 1.25, 1.4)
  strike(dst, .152, 2.2, [[52, 1, .11], [74, -.5, .07]], 1, 1, 0)
  const tail = buffer(.5)
  cloth(tail, 1)
  mix(dst, tail, .4, .16)
  high(dst, 32)
  edge(dst, .002, .12)
}

// A parry must never sound like a hit: a bright metallic clack and ring,
// with the attacker's arm knocked away underneath.
export function parry(dst) {
  const bell = [[1810, .8, .09], [2660, -.6, .14], [3930, .5, .11], [5210, -.35, .07], [7330, .2, .05]]
  strike(dst, .004, 1.1, bell, 1, 1, .0004)
  strike(dst, .006, .6, bell, 1.012, .6, .0004)
  const click = buffer(.015)
  air(click, 1, 5000, .8)
  shape(click, t => Math.exp(-t*600))
  mix(dst, click, .6)
  whoosh(dst, .01, .18, .3, 900, 300)
  high(dst, 180)
  edge(dst, .001, .15)
}

// Spider-Sense, two stages. The shimmer when a warning starts, and the
// tick when the window to answer opens. Takes keep it from repeating.
export function sense(dst, take) {
  const len = .42
  const base = [1320, 1480, 1240, 1570][take]
  const wob = drift(9)
  write(dst, t => {
    const env = swell(t/len, 0, 1, .25, .7)
    let s = 0
    for (const [k, g] of [[1, .5], [1.5, .3], [2.01, .25], [3.02, .12]]) s += g*Math.sin(tau*base*k*t*(1+.01*wob(t)))
    return s*env*(.6+.4*Math.sin(tau*23*t))*.32
  })
  air(dst, .05, 7000, 1.5, t => swell(t/len, 0, 1, .2, .6))
  edge(dst, .004, .12)
}
export function tick(dst) {
  strike(dst, .002, .55, [[4200, 1, .012], [6300, -.5, .008]], 1, 1, 0)
  strike(dst, .03, .3, [[4600, 1, .01]], 1, 1, 0)
  edge(dst, .001, .03)
}

// A missed swing, a dodge, and the slowed world of a perfect dodge:
// a rising rush that stops dead, with a low drop under it.
export function whiff(dst) {
  whoosh(dst, 0, .2, .55, 500, 1900)
  edge(dst, .002, .05)
}
export function dodge(dst) {
  whoosh(dst, 0, .28, .6, 220, 900)
  const tail = buffer(.3)
  cloth(tail, 3)
  mix(dst, tail, .3, .05)
  edge(dst, .003, .08)
}
export function perfect(dst) {
  const len = .55
  air(dst, .5, 1200, .7, t => (t < .32 ? (t/.32)**3 : Math.exp(-(t-.32)*40)))
  air(dst, .3, 3800, .9, t => (t < .32 ? (t/.32)**4 : Math.exp(-(t-.32)*50)))
  write(dst, t => t > .3 ? .45*Math.sin(tau*(90-60*(t-.3))*(t-.3))*Math.exp(-(t-.3)*6) : 0)
  low(dst, 9000)
  edge(dst, .01, .12)
}

// Webs: one shot hitting a body, and the wrap that sticks a foe down.
export function wrap(dst) {
  const wob = drift(41)
  air(dst, .5, 900, 1.6, t => swell(t/.5, 0, 1, .05, .5)*(1+.5*wob(t)))
  air(dst, .35, 2400, 2.2, t => swell(t/.5, 0, 1, .05, .6)*(1+.6*wob(t+1)))
  strike(dst, .01, .7, [[180, 1, .03], [330, -.5, .02]], 1, 1, 0)
  for (let i = 0; i < 9; i++) strike(dst, .04+i*.045*vary(.3), .2*vary(.4), [[2200*vary(.2), 1, .006]], 1, 1, 0)
  high(dst, 90)
  edge(dst, .002, .1)
}

// A body hitting the ground.
export function fall(dst) {
  strike(dst, .01, 2.2, [[68, 1, .07], [105, -.6, .05], [190, .35, .03], [320, .2, .015]], vary(.05), 1, .004)
  strike(dst, .09, .9, [[88, 1, .04], [160, -.4, .025]], 1, 1, .004)
  const tail = buffer(.5)
  cloth(tail, 0)
  mix(dst, tail, .4, .02)
  high(dst, 30)
  edge(dst, .002, .15)
}

// The finisher's blow: the boom the light hits never get.
export function finisher(dst) {
  whoosh(dst, 0, .2, .55, 200, 900)
  contact(dst, .19, 1.4, 1.6)
  strike(dst, .19, 3, [[44, 1, .22], [61, -.5, .15], [97, .3, .08]], 1, 1, 0)
  air(dst, .25, 260, .8, t => t > .19 ? Math.exp(-(t-.19)*7) : 0)
  high(dst, 25)
  edge(dst, .002, .25)
}

// Grunts without words: a voiced buzz through vowel formants, pitch
// falling, with breath. Takes are different voices and efforts.
export function grunt(dst, take) {
  const [f0, fall, len, vowel] = [[118, .2, .24, 'uh'], [146, .25, .2, 'ah'], [102, .15, .3, 'oh'], [165, .3, .18, 'eh']][take]
  const formants = { uh: [[640, 80], [1190, 90], [2390, 120]], ah: [[800, 80], [1150, 90], [2900, 120]],
    oh: [[450, 70], [800, 80], [2830, 120]], eh: [[530, 70], [1840, 100], [2480, 120]] }[vowel]
  const voice = buffer(len)
  const jitter = drift(30)
  let phase = 0
  write(voice, t => {
    const hz = f0*(1-fall*t/len)*(1+.02*jitter(t))
    phase += hz/rate
    phase -= Math.floor(phase)
    // A glottal-ish pulse: a sharp rise and a slow return.
    return (phase < .1 ? phase/.1 : 1-(phase-.1)/.9)-.5+.06*(2*random()-1)
  })
  const out = buffer(len)
  // Wide formants; the first carries most of a chest grunt's weight.
  for (const [[hz, width], g] of formants.map((f, i) => [f, [1, .55, .25][i]])) {
    const band = voice.slice()
    resonate(band, hz, hz/(width*2.5))
    mix(out, band, g)
  }
  shape(out, t => swell(t/len, 0, 1, .08, .55))
  mix(dst, out, 2)
  const breath = buffer(len)
  air(breath, .03, 1200, .9, t => swell(t/len, 0, 1, .05, .4))
  low(breath, 2500)
  mix(dst, breath)
  low(dst, 4200)
  edge(dst, .006, .06)
}

function resonate(dst, hz, q) {
  const w = tau*hz/rate, alpha = Math.sin(w)/(2*q)
  const b0 = alpha/(1+alpha), a1 = 2*Math.cos(w)/(1+alpha), a2 = -(1-alpha)/(1+alpha)
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let i = 0; i < dst.length; ++i) {
    const x = dst[i]
    const y = b0*(x-x2)+a1*y1+a2*y2
    x2 = x1; x1 = x; y2 = y1; y1 = y
    dst[i] = y
  }
}

// One round from a street gun: crack, body, and a short slap off the
// buildings. A burst is several of these from the cue sheet.
export function shot(dst) {
  const crack = buffer(.01)
  air(crack, 1, 2600, .5)
  shape(crack, t => Math.exp(-t*900))
  mix(dst, crack, 1.1)
  strike(dst, .001, 1.4, [[180, 1, .03], [340, -.5, .02], [900, .3, .01]], vary(.05), 1, 0)
  air(dst, .2, 700, .6, t => Math.exp(-t*18))
  mix(dst, dst.slice(0, Math.floor(rate*.2)), .25, .045)
  high(dst, 70)
  edge(dst, .0005, .12)
}

// The police scanner before an incident: squelch, a short beep, then
// band-limited static that a voice line can sit in.
export function scanner(dst) {
  air(dst, .25, 1500, .5, t => t < .08 ? 1 : t < .16 ? 0 : .5*(1+.3*Math.sin(tau*7*t)))
  write(dst, t => t > .1 && t < .22 ? .22*Math.sin(tau*1020*t) : 0)
  for (let i = 0; i < 20; i++) strike(dst, range(.2, .9), .12*vary(.5), [[range(2000, 4000), 1, .002]], 1, 1, 0)
  high(dst, 320)
  low(dst, 3200)
  edge(dst, .002, .08)
}

// A record scratch for comic beats and finishers: noise through a band
// that sweeps forward and back like a hand on vinyl.
export function scratch(dst) {
  const len = .36
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  write(dst, t => {
    const u = t/len
    const hz = 400+2600*Math.abs(Math.sin(tau*u*1.5))**1.5
    const w = tau*hz/rate, alpha = Math.sin(w)/(2*4)
    const x = 2*random()-1
    const y = (alpha*(x-x2)+2*Math.cos(w)*y1-(1-alpha)*y2)/(1+alpha)
    x2 = x1; x1 = x; y2 = y1; y1 = y
    return y*Math.sqrt(3*(1+alpha)/alpha)*.6*swell(u, 0, 1, .04, .2)
  })
  high(dst, 200)
  edge(dst, .002, .04)
}
