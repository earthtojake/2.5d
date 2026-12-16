import { AdditiveBlending, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh,
  Matrix4, PlaneGeometry, Quaternion, ShaderMaterial, Vector3 } from 'three'
import { Batch } from '../../world/batch.js'
import { shoulder, wristY } from '../../world/sidewalk/pattern.js'
import { cast } from '../../world/sidewalk/wardrobe.js'

// What the street's fighters carry. The pedestrian figures carry nothing
// in a fight (pose.js folds their luggage away), so the weapons are drawn
// here, over the hand the fighter holds them in: a machine pistol for a
// spotter, a long rifle for the rail shooter, a bat for a club. A gun
// flashes at the muzzle for every round the figure kicks for; snatched
// away on a line it flies to the hero; and whatever a fighter holds is
// let go when they are put away, to land and lie on the street.
//
// Each kit is written in the hand's own frame: the fist at the origin,
// +z out along the barrel (up the bat), +y the top of the gun.
export const KITS = {
  smg: { muzzle: [0, .05, .28], flash: .32, life: .045, lie: .022 },
  rifle: { muzzle: [0, .05, .8], flash: .6, life: .08, lie: .03 },
  bat: { lie: .034, raise: 40*Math.PI/180 },
}

// The kit a fighter of this roster type carries, if any.
export function kitOf(type) {
  const attacks = type?.attacks ?? []
  if (type?.disarm && type.kind === 'ranged') return attacks.some(a => a.name === 'rail') ? 'rifle' : 'smg'
  if (attacks.some(a => a.name === 'club')) return 'bat'
  return null
}

const IRON = { color: 0x1c1d21, kind: 'iron' }, GRIP = { color: 0x2b2a2c, kind: 'plain' }
const FURNITURE = { color: 0x3a3c32, kind: 'paint' }, WOOD = { color: 0x9a6c44, kind: 'wood' }
const TAPE = { color: 0x1d1a1f, kind: 'cloth' }

export function shapes() {
  const smg = new Batch()
    .beam([0, .045, -.06], [0, .045, .17], .036, .055, IRON)
    .rod([0, .05, .16], [0, .05, .28], .01, IRON, 8)
    .beam([0, .025, -.01], [0, -.075, -.035], .03, .026, GRIP)
    .beam([0, .02, .08], [0, -.13, .09], .024, .02, IRON)
    .box(0, .078, .02, .012, .012, .03, IRON)
  const rifle = new Batch()
    .beam([0, -.005, -.36], [0, .035, -.07], .036, .09, FURNITURE)
    .beam([0, .045, -.09], [0, .045, .22], .042, .06, IRON)
    .beam([0, .035, .22], [0, .035, .52], .04, .045, FURNITURE)
    .rod([0, .05, .2], [0, .05, .8], .011, IRON, 8)
    .rod([0, .105, -.05], [0, .105, .17], .019, IRON, 10)
    .box(0, .083, .0, .014, .03, .02, IRON).box(0, .083, .12, .014, .03, .02, IRON)
    .beam([0, .025, -.01], [0, -.075, -.04], .03, .028, GRIP)
    .beam([0, .02, .09], [0, -.085, .1], .03, .022, IRON)
  const bat = new Batch()
    .rod([0, 0, -.075], [0, 0, -.05], .022, TAPE, 10)
    .rod([0, 0, -.05], [0, 0, .2], .015, TAPE, 8, .017)
    .rod([0, 0, .2], [0, 0, .32], .017, WOOD, 8, .02)
    .rod([0, 0, .32], [0, 0, .56], .02, WOOD, 10, .033)
    .rod([0, 0, .56], [0, 0, .8], .033, WOOD, 10, .031)
  return { smg, rifle, bat }
}

const W = new Vector3(), P = new Vector3(), U = new Vector3(), B = new Vector3()
const X = new Vector3(), Y = new Vector3(), Z = new Vector3(), A = new Vector3()

// The prop in a posed hand, in the figure's own space: `bones` as pose.js
// leaves them, `s` the hand's side. A gun points along the hand, and
// as the figure comes up into the aim (`gun.aim` 0..1) round onto the
// line from the fist to `gun.at` (the target, in the same space), the
// kick tipping the muzzle up. A bat stands up out of the fist.
export function inHand(kit, bones, design, s, gun, out = new Matrix4()) {
  const h = shoulder(s)+2, x = cast[design].shoulder*s
  W.set(x, wristY, 0).applyMatrix4(bones[h])
  P.set(x, wristY-.09, 0).applyMatrix4(bones[h])
  B.subVectors(P, W).normalize()
  const grip = P.add(W).multiplyScalar(.5)
  U.set(0, 1, 0).transformDirection(bones[1])
  const aim = gun ? Math.min(1, Math.max(0, gun.aim ?? 0)) : 0
  if (aim > 0 && gun.at) {
    A.copy(gun.at).sub(grip).normalize()
    B.multiplyScalar(1-aim).addScaledVector(A, aim).normalize()
  }
  if (gun?.kick) B.addScaledVector(U, .35*gun.kick).normalize()
  // The top of the gun: up with the arm held out in front, turned with
  // the arm the least way from there (forward with it hanging, back with
  // it raised), so it only flips with the forearm pointing straight back
  // through the body.
  A.set(0, 0, 1).transformDirection(bones[1])
  Y.copy(U).applyQuaternion(Q.setFromUnitVectors(A, B))
  Y.addScaledVector(B, -Y.dot(B)).normalize()
  X.crossVectors(Y, B)
  Z.copy(B)
  const raise = KITS[kit].raise
  if (raise) {
    const c = Math.cos(raise), n = Math.sin(raise)
    Z.multiplyScalar(c).addScaledVector(Y, n)
    Y.multiplyScalar(c).addScaledVector(B, -n)
  }
  return out.makeBasis(X, Y, Z).setPosition(grip)
}

// The figure's own space to the world, as pose.js places it.
export function placing(a, out = new Matrix4()) {
  const s = a.scale ?? 1
  return out.makeRotationY(a.yaw ?? 0).scale(W.set(s, s, s)).setPosition(a.x, a.y, a.z)
}

// The muzzle of a gun held at `m`.
export const muzzleOf = (kit, m, out = new Vector3()) => out.fromArray(KITS[kit].muzzle).applyMatrix4(m)

// The fastest a held prop turns in the hand, rad/s.
const TURN = 20

// Lying on the street: the long axis level the way it was going, the gun
// on its side.
function flat(q, out) {
  Z.set(0, 0, 1).applyQuaternion(q)
  Z.y = 0
  if (Z.lengthSq() < 1e-4) Z.set(1, 0, 0).applyQuaternion(q).setY(0)
  if (Z.lengthSq() < 1e-4) Z.set(0, 0, 1)
  Z.normalize()
  X.set(0, 1, 0)
  Y.crossVectors(Z, X)
  return out.setFromRotationMatrix(M.makeBasis(X, Y, Z))
}

const M = new Matrix4(), N = new Matrix4(), Q = new Quaternion(), S = new Vector3()
const smooth = x => (x = Math.min(1, Math.max(0, x)), x*x*(3-2*x))

// Each kit's bounding box, corner by corner.
let corners = null
function box(kit) {
  corners ??= Object.fromEntries(Object.entries(shapes()).map(([name, batch]) => {
    const g = batch.geometry()
    g.computeBoundingBox()
    const { min, max } = g.boundingBox
    return [name, Array.from({ length: 8 }, (_, i) =>
      new Vector3(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z))]
  }))
  return corners[kit]
}

// A held prop kept out of the street (`ground` its height): as the fist
// comes down to it, lying or pushing up off it, the prop is laid level
// on its side, further if any of it would still be under the street;
// anything left under it is lifted clear. `level` false only lifts.
const C = new Vector3(), F = new Quaternion(), G = new Quaternion(), O = new Vector3()
const lowest = (kit, m) => {
  let low = Infinity
  for (const corner of box(kit)) low = Math.min(low, C.copy(corner).applyMatrix4(m).y)
  return low
}
export function clear(kit, m, ground, level = true) {
  if (level) {
    m.decompose(O, G, S)
    let w = smooth((.45*S.x-(O.y-ground))/(.3*S.x))
    if (w > 0 || lowest(kit, m) < ground) {
      flat(G, F)
      for (; w < 1; w = Math.min(1, w+.25)) {
        m.compose(O, Q.copy(G).slerp(F, w), S)
        if (lowest(kit, m) >= ground) break
      }
      if (w >= 1) m.compose(O, F, S)
    }
  }
  const low = lowest(kit, m)
  if (low < ground+.005) m.elements[13] += ground+.005-low
  return m
}

// `gravity` the street's own (figures.js), so a dropped gun falls as the
// bodies do.
export function createProps(ctx, gravity = 23.5) {
  const draw = ctx.scene && ctx.material ? meshes(ctx) : null
  const loose = [], held = [], flashes = []
  let frame = 0, eye = null, step = 1/60

  // Each frame, before any fighter is posed: what lies on the street.
  function begin(dt, camera) {
    frame++
    step = dt
    eye = camera?.position ?? null
    held.length = 0; flashes.length = 0
    draw?.clear()
    for (let i = loose.length-1; i >= 0; i--) {
      const p = loose[i]
      p.age += dt
      if (!p.landed) {
        p.v.y -= gravity*dt
        p.at.addScaledVector(p.v, dt)
        Q.setFromAxisAngle(p.spin, p.rate*dt)
        p.q.premultiply(Q)
        const floor = p.ground+KITS[p.kit].lie*p.size
        if (p.at.y <= floor) {
          p.at.y = floor; p.landed = p.age; p.from.copy(p.q); flat(p.q, p.rest)
          p.v.y = 0
        }
      } else {
        const slide = Math.max(0, 1-7*dt)
        p.v.x *= slide; p.v.z *= slide
        p.at.addScaledVector(p.v, dt)
        p.q.slerpQuaternions(p.from, p.rest, smooth((p.age-p.landed)/.14))
      }
      const away = eye ? Math.hypot(p.at.x-eye.x, p.at.z-eye.z) > 70 : false
      if (p.age > 40 || away || i < loose.length-12) p.going = (p.going ?? 0)+dt/.5
      if (p.going >= 1) { loose.splice(i, 1); continue }
      const k = p.size*(1-(p.going ?? 0))
      M.compose(p.at, p.q, S.set(k, k, k))
      draw?.add(p.kit, M)
    }
  }

  // In a posed fighter's hand (pose.js afterPose, after the body is
  // tipped): `a.kit`, `a.hand` and `a.gun` from figures.js. Posed twice
  // in a frame (a shadow pass) it is drawn once, where it was last posed.
  function hold(a, bones) {
    // Fading as they walk off at the end of a fight, the prop goes with
    // them, shrinking as loose props do, rather than vanishing half way.
    const fade = 1-Math.min(1, a.going ?? 0)
    if (!a.kit || a.lost || fade <= 0 || (a.coverage ?? 1) < .5*fade) return
    const root = placing(a, N)
    const gun = a.gun
    if (gun) gun.at.copy(gun.target).applyMatrix4(M.copy(root).invert())
    inHand(a.kit, bones, a.design, a.hand ?? 1, gun, M)
    const world = (a.propAt ??= new Matrix4()).multiplyMatrices(root, M)
    const ground = a.ground ?? a.y
    clear(a.kit, world, ground)
    // The hand turns what it holds no faster than TURN: laid level by the
    // street or swung through an awkward reach, it turns round rather
    // than flipping over in a frame.
    world.decompose(O, Q, S)
    S.multiplyScalar(fade)
    const turned = a.propQ ??= Q.clone()
    if (a.propFrame === frame-1 || a.propFrame === frame) {
      if (a.propFrame !== frame) turned.rotateTowards(Q, TURN*step)
    } else turned.copy(Q)
    clear(a.kit, world.compose(O, turned, S), ground, false)
    if (a.propFrame === frame) draw?.write(a.kit, a.propIndex, world)
    else {
      a.propFrame = frame
      a.propIndex = draw ? draw.add(a.kit, world) : -1
      held.push(a)
    }
    // A round just fired: a flash at the muzzle, turned to the eye.
    const life = KITS[a.kit].life
    if (gun && life && gun.shot < life && a.flashFrame !== frame) {
      a.flashFrame = frame
      const at = muzzleOf(a.kit, world, a.muzzle ??= new Vector3())
      const glow = 1-gun.shot/life
      Z.set(0, 0, 1).transformDirection(world)
      flashes.push({ at, glow, along: Z.clone() })
      if (draw && eye) draw.flash(at, Z, eye, KITS[a.kit].flash*(a.scale ?? 1), glow, a.seed+gun.round)
    }
  }

  // Let go of what `a` holds, last drawn at a.propAt: thrown to land at
  // the feet of `toward` (the hero, when it is snatched away on a line),
  // or dropped where they fall.
  function drop(a, toward, ground) {
    if (!a.kit || a.lost) return null
    a.lost = true
    const at = new Vector3(), q = new Quaternion(), size = new Vector3()
    if (a.propAt) a.propAt.decompose(at, q, size)
    else { at.set(a.x, a.y+1.1*(a.scale ?? 1), a.z); size.setScalar(a.scale ?? 1) }
    const p = { kit: a.kit, at, q, from: new Quaternion(), rest: new Quaternion(), size: size.x,
      v: new Vector3(), spin: new Vector3(), rate: 0, ground: ground ?? a.ground ?? a.y, age: 0, landed: 0 }
    if (toward) {
      // Hauled through the air to land a step short of the hero.
      const dx = toward.x-at.x, dz = toward.z-at.z, d = Math.hypot(dx, dz) || 1
      const time = Math.min(.6, .28+d*.03), stop = Math.min(.9, d*.5)
      p.v.set((dx-dx/d*stop)/time, (p.ground-at.y)/time+.5*gravity*time, (dz-dz/d*stop)/time)
      p.spin.set(1, 0, 0).applyQuaternion(q)
      p.rate = 15
    } else {
      // Let go as the body goes: a little out to the side and down.
      const r = ((a.seed ?? 0)*7.31) % 1, way = (a.yaw ?? 0)+(r < .5 ? 1 : -1)*Math.PI/2
      p.v.set(Math.sin(way)*.9, 1.4, Math.cos(way)*.9)
      p.spin.set(Math.cos(way), 0, -Math.sin(way))
      p.rate = 6+4*r
    }
    loose.push(p)
    return p
  }

  return { begin, hold, drop, loose, held, flashes }
}

// The drawing, one instanced mesh a kit and one for the flashes.
function meshes(ctx) {
  const material = ctx.material({ name: 'Fight props', dynamic: true, side: DoubleSide })
  const made = shapes(), layers = {}
  for (const [kit, batch] of Object.entries(made)) {
    const mesh = new InstancedMesh(batch.geometry(), material, 32)
    mesh.name = 'Street fight • '+kit
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.userData.dynamic = true
    mesh.count = 0
    ctx.scene.add(mesh)
    layers[kit] = mesh
  }
  const glow = new InstancedBufferAttribute(new Float32Array(16), 1).setUsage(DynamicDrawUsage)
  const plane = new PlaneGeometry(1, 1)
  plane.setAttribute('glow', glow)
  const flash = new InstancedMesh(plane, new ShaderMaterial({
    vertexShader: `attribute float glow; varying vec2 q; varying float g;
      void main(){ q=uv*2.-1.; g=glow; gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.); }`,
    // A hot core with a few ragged spikes, gone in a frame or two.
    fragmentShader: `varying vec2 q; varying float g;
      void main(){ float r=length(q), a=atan(q.y,q.x);
        float spikes=pow(max(0.,cos(a*2.5)),8.)*max(0.,1.-r)+pow(max(0.,cos(a*4.+1.)),12.)*max(0.,1.-r*1.3)*.6;
        float core=exp(-r*r*14.);
        float k=g*min(1.,core*1.4+spikes)*(1.-smoothstep(.7,1.,r));
        gl_FragColor=vec4(vec3(1.,.74,.38)*k+vec3(.45)*core*g,k); }`,
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
  }), 16)
  flash.name = 'Street fight • muzzle flashes'
  flash.instanceMatrix.setUsage(DynamicDrawUsage)
  flash.frustumCulled = false
  flash.count = 0
  ctx.scene.add(flash)
  const at = new Vector3(), x = new Vector3(), y = new Vector3(), z = new Vector3(), m = new Matrix4()
  const touched = layer => { layer.instanceMatrix.needsUpdate = true; layer.visible = true }
  return {
    clear() {
      for (const layer of Object.values(layers)) { layer.count = 0; layer.visible = false }
      flash.count = 0; flash.visible = false
    },
    add(kit, matrix) {
      const layer = layers[kit]
      if (layer.count >= 32) return -1
      layer.setMatrixAt(layer.count, matrix)
      touched(layer)
      return layer.count++
    },
    write(kit, i, matrix) {
      if (i < 0) return
      layers[kit].setMatrixAt(i, matrix)
      layers[kit].instanceMatrix.needsUpdate = true
    },
    flash(muzzle, along, eye, size, k, seed) {
      if (flash.count >= 16) return
      at.copy(muzzle).addScaledVector(along, size*.32)
      z.subVectors(eye, at).normalize()
      x.set(0, 1, 0).cross(z)
      if (x.lengthSq() < 1e-6) x.set(1, 0, 0)
      x.normalize(); y.crossVectors(z, x)
      const roll = seed*2.39996, c = Math.cos(roll), s = Math.sin(roll), w = size*(.8+.35*k)
      m.makeBasis(x.clone().multiplyScalar(c).addScaledVector(y, s).multiplyScalar(w),
        y.multiplyScalar(c).addScaledVector(x, -s).multiplyScalar(w), z).setPosition(at)
      flash.setMatrixAt(flash.count, m)
      glow.setX(flash.count++, k)
      glow.needsUpdate = true
      touched(flash)
    },
  }
}
