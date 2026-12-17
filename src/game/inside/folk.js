import * as T from 'three'

// The people inside (interior.js): jointed bodies with faces, hair and the
// clothes of their job, posed by hand each frame. They breathe and shift
// their weight, turn their head and then their body toward Kai when he
// comes close, talk with their hands, and some walk a round of their own.
//
// A look is { skin, hair, style, top, bottom, shoes, wear: [...], height,
// build }: `style` is 'short', 'bun', 'long', 'bald' or 'cap'; `wear` adds
// 'apron', 'tie', 'badge', 'glasses', 'vest', 'scrubs', 'gloves', 'hat'.

const lit = (color, rough = .75, metal = 0) => new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal })
const capsule = (r, len) => new T.CapsuleGeometry(r, len, 6, 12)

function limb(mat, r, len, r2 = r) {
  // A joint at the top, the limb hanging down from it.
  const joint = new T.Group()
  const m = new T.Mesh(r2 === r ? capsule(r, len) : new T.CylinderGeometry(r, r2, len+r, 12), mat)
  m.position.y = -len/2
  m.castShadow = true
  joint.add(m)
  return joint
}

export function person(look) {
  const L = { skin: 0xc98a62, hair: 0x2a1a12, style: 'short', top: 0x445566, bottom: 0x2a2633, shoes: 0x1a1414,
    wear: [], height: 1, build: 1, ...look }
  const skin = lit(L.skin, .6), top = lit(L.top, .8), bottom = lit(L.bottom, .85), shoes = lit(L.shoes, .4, .1)
  const hair = lit(L.hair, .7)
  const root = new T.Group()
  const body = new T.Group(); root.add(body)
  const w = L.build
  // Hips and torso.
  const hips = new T.Group(); hips.position.y = .95; body.add(hips)
  const pelvis = new T.Mesh(capsule(.15*w, .12), bottom); pelvis.rotation.z = Math.PI/2; pelvis.castShadow = true; hips.add(pelvis)
  const chest = new T.Group(); chest.position.y = .08; hips.add(chest)
  const torso = new T.Mesh(capsule(.17*w, .36), L.wear.includes('scrubs') ? lit(L.top, .9) : top)
  torso.position.y = .28; torso.scale.set(1, 1, .72); torso.castShadow = true; chest.add(torso)
  // Head on a neck.
  const neck = new T.Group(); neck.position.y = .58; chest.add(neck)
  const throat = new T.Mesh(new T.CylinderGeometry(.055, .06, .12, 10), skin); throat.position.y = .04; neck.add(throat)
  const head = new T.Group(); head.position.y = .2; neck.add(head)
  const skull = new T.Mesh(new T.SphereGeometry(.115, 24, 18), skin); skull.scale.set(.92, 1.08, 1); skull.castShadow = true; head.add(skull)
  const jaw = new T.Mesh(new T.SphereGeometry(.085, 16, 12), skin); jaw.position.set(0, -.06, .03); jaw.scale.set(1, .8, 1); head.add(jaw)
  const nose = new T.Mesh(new T.ConeGeometry(.018, .05, 8), skin); nose.rotation.x = Math.PI/2; nose.position.set(0, -.005, .115); head.add(nose)
  const eye = lit(0x1a1410, .2), white = lit(0xf4efe6, .3)
  for (const s of [-1, 1]) {
    const e = new T.Mesh(new T.SphereGeometry(.018, 10, 8), white); e.position.set(s*.04, .02, .098); e.scale.z = .5; head.add(e)
    const p = new T.Mesh(new T.SphereGeometry(.009, 8, 6), eye); p.position.set(s*.04, .02, .107); head.add(p)
    const brow = new T.Mesh(new T.BoxGeometry(.04, .008, .01), hair); brow.position.set(s*.042, .052, .102); brow.rotation.z = -s*.1; head.add(brow)
    const ear = new T.Mesh(new T.SphereGeometry(.025, 8, 6), skin); ear.position.set(s*.108, 0, 0); ear.scale.set(.5, 1, .8); head.add(ear)
  }
  const mouth = new T.Mesh(new T.BoxGeometry(.04, .008, .01), lit(0x6a2a2a, .5)); mouth.position.set(0, -.055, .1); head.add(mouth)
  // Hair.
  if (L.style !== 'bald') {
    const cap = new T.Mesh(new T.SphereGeometry(.124, 20, 12, 0, Math.PI*2, 0, Math.PI*.55), hair)
    cap.position.y = .012; cap.rotation.x = -.25; cap.scale.set(.96, 1.08, 1.06); cap.castShadow = true; head.add(cap)
    if (L.style === 'bun') { const b = new T.Mesh(new T.SphereGeometry(.06, 12, 10), hair); b.position.set(0, .09, -.1); head.add(b) }
    if (L.style === 'long') { const b = new T.Mesh(capsule(.1, .16), hair); b.position.set(0, -.09, -.06); b.scale.set(1.15, 1, .6); head.add(b) }
    if (L.style === 'cap') {
      const c = new T.Mesh(new T.SphereGeometry(.13, 18, 10, 0, Math.PI*2, 0, Math.PI*.5), lit(L.capColor ?? 0x2a4a8a, .6))
      c.position.y = .02; head.add(c)
      const bill = new T.Mesh(new T.CylinderGeometry(.12, .12, .015, 18, 1, false, -Math.PI/2, Math.PI), lit(L.capColor ?? 0x2a4a8a, .6))
      bill.position.set(0, .03, .07); head.add(bill)
    }
  }
  if (L.wear.includes('glasses')) {
    const g = lit(0x111111, .3, .6)
    for (const s of [-1, 1]) { const r = new T.Mesh(new T.TorusGeometry(.024, .004, 6, 16), g); r.position.set(s*.042, .02, .11); head.add(r) }
  }
  if (L.wear.includes('hat')) {
    const h = lit(L.hatColor ?? 0x1c2433, .6)
    const crown = new T.Mesh(new T.CylinderGeometry(.115, .125, .1, 18), h); crown.position.y = .12; head.add(crown)
    const brim = new T.Mesh(new T.CylinderGeometry(.16, .16, .012, 20), h); brim.position.set(0, .08, .03); head.add(brim)
  }
  // Arms: shoulder, elbow, hand.
  const arms = [-1, 1].map(s => {
    const shoulder = limb(top, .055*w, .24); shoulder.position.set(s*.22*w, .5, 0); chest.add(shoulder)
    const elbow = limb(L.wear.includes('scrubs') ? skin : top, .048*w, .22, .042*w); elbow.position.y = -.27; shoulder.add(elbow)
    const hand = new T.Mesh(new T.SphereGeometry(.045, 12, 10), L.wear.includes('gloves') ? lit(0xb02020, .5) : skin)
    hand.position.y = -.27; hand.scale.set(.8, 1.1, .6); elbow.add(hand)
    return { shoulder, elbow, s }
  })
  // Legs: hip, knee, foot.
  const legs = [-1, 1].map(s => {
    const hip = limb(bottom, .07*w, .36); hip.position.set(s*.09*w, -.02, 0); hips.add(hip)
    const knee = limb(bottom, .06*w, .36, .05*w); knee.position.y = -.42; hip.add(knee)
    const foot = new T.Mesh(new T.BoxGeometry(.1, .07, .24), shoes); foot.position.set(0, -.42, .05); foot.castShadow = true; knee.add(foot)
    return { hip, knee, s }
  })
  // What they wear over it.
  if (L.wear.includes('apron')) {
    const a = new T.Mesh(new T.BoxGeometry(.3*w, .6, .02), lit(L.apron ?? 0xf2efe6, .9)); a.position.set(0, .05, .13*w); chest.add(a)
  }
  if (L.wear.includes('tie')) {
    const t = new T.Mesh(new T.BoxGeometry(.05, .32, .015), lit(L.tieColor ?? 0x8a1e2a, .5)); t.position.set(0, .34, .125*w); chest.add(t)
  }
  if (L.wear.includes('vest')) {
    const v = new T.Mesh(capsule(.175*w, .3), lit(L.vestColor ?? 0x222222, .8)); v.position.y = .3; v.scale.set(1.04, 1, .78); chest.add(v)
  }
  if (L.wear.includes('badge')) {
    const b = new T.Mesh(new T.CircleGeometry(.03, 6), lit(0xd8b24a, .3, .8)); b.position.set(-.08, .42, .128*w); chest.add(b)
  }
  root.scale.setScalar(L.height)
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true } })
  return { root, body, hips, chest, neck, head, arms, legs, mouth, look: L }
}

// Pose a person for this frame. `f` keeps their state: `yaw` (where the body
// faces), `talk` (seconds left of talking), `walk` (metres a second along
// their path), `sit`, `work` (a hand busy at a counter), `toward` (yaw to
// the one they are looking at, or null), and `cheer` (seconds of a cheer).
export function pose(p, f, t, dt) {
  const ph = f.phase ??= Math.random()*10
  const k = t+ph
  // Turn the head first, then the body, toward whoever they look at.
  let headTurn = 0
  if (f.toward != null) {
    const d = wrap(f.toward-f.yaw)
    if (Math.abs(d) > .7 && !f.sit) f.yaw += Math.sign(d)*Math.min(Math.abs(d)-.6, dt*2.4)
    headTurn = Math.max(-1, Math.min(1, wrap(f.toward-f.yaw)))
  } else if (f.home != null && !f.walk) {
    const d = wrap(f.home-f.yaw); f.yaw += Math.sign(d)*Math.min(Math.abs(d), dt*1.2)
  }
  p.root.rotation.y = f.yaw
  p.neck.rotation.y += (headTurn*.9-p.neck.rotation.y)*Math.min(1, dt*6)
  const breathe = Math.sin(k*1.6)
  p.chest.scale.set(1+breathe*.008, 1+breathe*.012, 1+breathe*.01)
  const [la, ra] = p.arms, [ll, rl] = p.legs
  if (f.walk > .05) {
    // A walk: legs swing from the hip, knees bend on the way through.
    f.stride = (f.stride ?? 0)+dt*f.walk*3.2
    const s = Math.sin(f.stride), c = Math.cos(f.stride)
    ll.hip.rotation.x = s*.5; rl.hip.rotation.x = -s*.5
    ll.knee.rotation.x = Math.max(0, -c)*.7+.05; rl.knee.rotation.x = Math.max(0, c)*.7+.05
    la.shoulder.rotation.x = -s*.4; ra.shoulder.rotation.x = s*.4
    la.elbow.rotation.x = -.25; ra.elbow.rotation.x = -.25
    la.shoulder.rotation.z = -.08; ra.shoulder.rotation.z = .08
    p.body.position.y = Math.abs(Math.cos(f.stride))*.035
    p.hips.rotation.y = s*.08; p.chest.rotation.y = -s*.12
    return
  }
  p.body.position.y = 0
  if (f.sit) {
    ll.hip.rotation.x = rl.hip.rotation.x = -1.5
    ll.knee.rotation.x = rl.knee.rotation.x = 1.5
    p.hips.position.y = .5
  } else {
    // Weight on one leg, then the other, every few seconds.
    const shift = Math.sin(k*.35)
    p.hips.position.y = .95-Math.abs(shift)*.01
    p.hips.rotation.z = shift*.035
    ll.hip.rotation.x = rl.hip.rotation.x = 0
    ll.hip.rotation.z = -.03+shift*.02; rl.hip.rotation.z = .03+shift*.02
    ll.knee.rotation.x = Math.max(0, shift)*.12; rl.knee.rotation.x = Math.max(0, -shift)*.12
  }
  p.hips.rotation.y = 0; p.chest.rotation.y = headTurn*.15
  // Arms: at rest, at work, talking with the hands, or up in a cheer.
  const talking = f.talk > 0
  if (f.cheer > 0) {
    for (const a of [la, ra]) { a.shoulder.rotation.z = a.s*(2.5+Math.sin(k*9)*.2); a.shoulder.rotation.x = 0; a.elbow.rotation.x = -.3 }
  } else if (f.work) {
    for (const a of [la, ra]) {
      a.shoulder.rotation.x = -.9+Math.sin(k*3+a.s)*.08; a.shoulder.rotation.z = a.s*.12
      a.elbow.rotation.x = -.8+Math.sin(k*4+a.s*2)*.12
    }
  } else if (f.fold) {
    for (const a of [la, ra]) { a.shoulder.rotation.x = -.5; a.shoulder.rotation.z = a.s*.05; a.elbow.rotation.x = -1.9 }
    la.shoulder.rotation.y = .5; ra.shoulder.rotation.y = -.5
  } else {
    for (const a of [la, ra]) {
      const g = talking ? Math.sin(k*4.2+a.s*1.3) : 0
      a.shoulder.rotation.x = talking ? -.35+g*.25 : Math.sin(k*1.1+a.s)*.03
      a.shoulder.rotation.z = a.s*(.07+(talking ? .12+g*.08 : 0))
      a.shoulder.rotation.y = 0
      a.elbow.rotation.x = talking ? -.9-g*.3 : -.12
    }
  }
  // Lips move while they talk.
  p.mouth.scale.y = talking ? 1+Math.abs(Math.sin(k*14))*3 : 1
  if (talking) p.head.rotation.x = Math.sin(k*3.1)*.05
  else p.head.rotation.x += (-p.head.rotation.x)*Math.min(1, dt*3)
}

export const wrap = a => Math.atan2(Math.sin(a), Math.cos(a))
