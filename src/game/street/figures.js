import { Matrix4, Vector3 } from 'three'
import * as R from './react.js'
import { createProps, kitOf } from './props.js'
import { createTableau, crewLook } from './tableau.js'

// The people in a fight are drawn by the city's own pedestrian renderer:
// the same instanced, painted figures as everyone on the pavement, so a
// thug looks like he walked out of the street. Their bodies come from
// react.js: each blow lands bone by bone and the way it pushed (a face
// snaps back, a gut folds, a hook turns them round, a shove skids them),
// every attack winds up where you can read it, gunmen draw, aim down the
// line, kick with each shot and reload, and the beaten fall the way the
// blow sent them, lie there, and get up again if they can.

// Builds with nothing in their hands: a design's prop (a phone, a paper)
// would stay in a fist or float by the shoulder.
export const LOOKS = { melee: [11, 19, 16, 25], ranged: [24, 22], heavy: [9, 23, 15] }
const heavies = new Set(['bulwark', 'breaker', 'colossus'])

const tilt = new Matrix4(), lift = new Matrix4(), drop = new Matrix4(), spin = new Matrix4(), twist = new Matrix4()
function lean(bones, angle, pivot = .95, roll = 0, turn = 0) {
  if (!angle && !roll && !turn) return
  lift.makeTranslation(0, pivot, 0)
  drop.makeTranslation(0, -pivot, 0)
  tilt.makeRotationX(angle)
  if (roll) tilt.multiply(spin.makeRotationZ(roll))
  if (turn) tilt.multiply(twist.makeRotationY(turn))
  const m = lift.multiply(tilt).multiply(drop)
  for (const b of bones) b.premultiply(m)
}

// The beaten stay down for the rest of the fight and after it (§4.5 R8):
// a body fades only once it is far from the camera or a minute old, and
// the oldest go first when there are too many.
const BODIES = { far: 40, old: 60, fade: 1.2, most: 24, friction: 9 }
const GRAVITY = 23.5
// The fastest a figure turns to face where the fight has it facing, rad/s
// (the fight's own normal turn is 8).
const TURN = 10

// The whole posed body tipped about a height (tumbling in the air), then
// lifted clear of the street if any of it went through: the points the
// pose reports (pose.js returns them as `feet`), each with a little of
// the body round it.
const point = new Vector3()
function tip(bones, body, feet) {
  lean(bones, body.pitch, body.pivot, body.roll, body.twist)
  let low = 0
  if (feet) {
    const m = body.pitch || body.roll || body.twist ? tilt : null
    const test = (x, y, z, r) => {
      point.set(x, y-body.pivot, z)
      if (m) point.applyMatrix4(m)
      low = Math.min(low, point.y+body.pivot-r)
    }
    const [f, g] = feet
    test(f.cx, f.cy, f.cz, .1); test(f.ax, f.ay-.1, f.az, .1)
    for (const s of [f, g]) { test(s.kx, s.ky, s.kz, .05); test(s.ex, s.ey, s.ez, .04); test(s.sx, s.sy, s.sz, .06) }
  }
  const up = body.lift-low
  if (up) for (const b of bones) b.elements[13] += up
}

// The way a push goes in a figure's own frame, facing `yaw`: back 1 is
// straight back, lat 1 toward its +x side.
function local(dir, yaw) {
  const s = Math.sin(yaw), c = Math.cos(yaw)
  const fwd = dir.x*s+dir.z*c, lat = dir.x*c-dir.z*s
  const n = Math.hypot(fwd, lat) || 1
  return { back: -fwd/n, lat: lat/n }
}
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a))
const smooth = k => { k = Math.min(1, Math.max(0, k)); return k*k*(3-2*k) }

// How long one pose takes to give way to the next, by what it was.
const BLEND = { out: .06, down: .08, windup: .16, strike: .14, air: .1 }

// How someone goes down: by a blow just now (its own fall, the way it
// pushed), or by something else: a blast throws them away from it, a
// finisher or takedown off their feet away from the hero, a landing from
// the air is already flat.
function falling(a, f, hit, state, view) {
  const fresh = hit && view.now-(hit.t0 ?? -9) < .15
  const blast = view.blast && view.now-view.blast.at < .2 &&
    Math.hypot(f.position.x-view.blast.x, f.position.z-view.blast.z) < 4.5 ? view.blast : null
  const from = blast ?? view.player
  const away = { x: f.position.x-from.x, z: f.position.z-from.z }
  const d = Math.hypot(away.x, away.z) || 1
  return {
    style: fresh ? R.fallOf(hit) : blast || state === 'out' ? 'fly' : 'topple',
    react: fresh ? R.styleOf(hit) : 'snap',
    turn: fresh && a.turn ? a.turn : local({ x: away.x/d, z: away.z/d }, a.face ?? 0),
    from: a.from === 'air' || a.y-(f.ground ?? 0) > .4 ? 'air' : undefined,
    // Swung round on a web line and thrown (fight.js webhold); the one
    // the body is thrown into is knocked flying, not spun.
    spun: !!(fresh && hit.kind === 'spinthrow' && (a.from === 'webbed' || a.from === 'stagger')),
    // However far round the last blow had turned them: the fall starts
    // from there rather than unwinding it in the few frames of the blend.
    yaw: a.last?.yaw ?? 0,
  }
}

// One frame of a fighter's body: sets a.react (the channels) and a.fight
// (what pose.js needs for the arms). `view` is { player, now, blast }.
export function animate(a, f, t, dt, view) {
  const c = R.still(), hand = f.id % 2 ? 1 : -1
  c.lead = hand
  a.hand = hand
  a.gun = null
  const state = f.state === 'recover' && f.struck > 0 ? 'strike' : f.state
  const ground = f.ground ?? 0
  // A new blow: where it pushed them from, in their own frame then.
  const hit = f.react
  if (hit !== a.hit) {
    a.hit = hit; a.hitAt = a.clock
    a.turn = hit?.dir ? local(hit.dir, a.face ?? 0) : null
    a.drift = [0, 0]
    // A blow over a blow: the last one gives way fast, not at once.
    if (a.last) { a.held = R.copy(a.last); a.heldAt = a.clock; a.heldFor = .09 }
  }
  // A new state: hold the last pose a moment while the next blends in,
  // so nothing snaps.
  if (state !== a.state) {
    const was = a.state
    a.from = was; a.state = state
    a.held = a.last && !(was === 'windup' && state === 'strike') ? R.copy(a.last) : null
    a.heldAt = a.clock; a.heldFor = BLEND[state] ?? .1
    if (state === 'out' && was === 'down') {
      // Finished off on the floor: the same fall goes on, and anyone
      // half up goes back down. Getting up had turned them back toward
      // the fight; they go down facing the way they are now rather than
      // whirling back round to where they first fell.
      a.heldFor = .35
      if (a.fall && a.last) {
        const lying = R.knockedOut(a.clock-(a.since ?? 0), { ...a.fall, side: hand, variant: f.id % 3, yaw: 0 })
        a.fall = { ...a.fall, yaw: a.last.yaw-lying.yaw }
      }
    } else {
      a.since = a.clock
      if (state === 'down' || state === 'out') a.fall = falling(a, f, hit, state, view)
    }
  }
  const age = a.clock-(a.since ?? 0)
  const since = a.clock-(a.hitAt ?? -99)
  const style = R.styleOf(hit)
  const reacting = hit && style && R.LENGTH[style] && since < R.LENGTH[style] && hit.name !== 'ko'
  const helpless = state === 'stagger' || state === 'webbed'
  const gain = f.traits?.armour && !helpless ? .35 : 1
  const armed = f.type?.kind === 'ranged' && f.armed && f.type.disarm
  // What the body is doing inside its state (a blow playing, a mood, a
  // reload). When that changes the last pose gives way, as it does
  // between states.
  let mode = state

  if (state === 'out' || state === 'down') {
    const fall = a.fall ?? { style: 'topple', react: 'snap', turn: null, long: 1 }
    const opts = { ...fall, side: hand, variant: f.id % 3, heavy: !!f.type?.menace }
    if (state === 'out') R.knockedOut(age, opts, c)
    else R.knockedDown(age, f.timer, opts, c)
    // Hit again on the floor: it all jolts. A line thrown across them
    // (fight.js tie) jerks them a little.
    if (hit && since < R.LENGTH.jolt && a.hitAt > a.since) R.reaction('jolt', since, hand, c)
    // Only a line that lands once they are lying: one already on them, or
    // the one a yank leaves as it takes the legs, is part of the fall.
    if ((f.webs ?? 0) > (a.webs ?? 0) && age > 0) a.tiedAt = a.clock
    if (a.clock-(a.tiedAt ?? -9) < R.LENGTH.jolt) R.reaction('jolt', a.clock-a.tiedAt, hand, c, null, .6)
    // A hound with a lit fuse shakes where it lies.
    if (f.fuse > 0) { c.chest[3] += .08*Math.sin(t*41); c.head[3] += .12*Math.sin(t*37); c.off[2] += .01*Math.abs(Math.sin(t*29)) }
  } else if (state === 'air') {
    R.juggled(c, t, smooth((f.lift ?? 0)/4), smooth(age/.15))
    if (hit?.name === 'pop' && since < R.LENGTH.pop) R.reaction('pop', since, hit.side ?? hand, c)
  } else {
    R.stance(c, hand, f.type?.menace ? 1.4 : 1)
    // Chained punches come from either hand; a bat stays in the one hand.
    const chain = f.attack?.chain && a.kit !== 'bat' ? (f.chain % 2 ? -hand : hand) : hand
    const name = f.attack?.name
    if (armed && (state === 'windup' || state === 'strike')) aimed(a, f, c, hand, state, age, view)
    else if (state === 'windup') {
      R.windup(Math.min(1, age/Math.max(.05, age+f.timer)), f.timer, chain, name, c, t)
    } else if (state === 'strike') R.strike(age, chain, name, c)
    else if (state === 'stagger') R.MOODS.dizzy(c, t)
    else if (state === 'webbed') R.MOODS.webbed(c, t)
    else if (state === 'flinch' && !reacting) {
      // Flinching with no blow to play: both hands up over the face. Set
      // here rather than by the old arm switch, so it crossfades in and
      // out like everything else.
      const y = 1.53+.03*Math.sin(t*23)
      mode += ':cover'
      c.arms = { w: 1, at: [[.1, y, .17], [-.1, y, .17]] }
    }
    else if (state === 'move') {
      if (armed) {
        if (a.clock < .8) R.draw(c, hand, a.clock/.8)
        else R.ready(c, hand)
        const after = a.clock-(a.shotAt ?? -99)-R.BURST.kicks
        if (after > 0 && after < R.BURST.reload) { R.reload(c, hand, after/R.BURST.reload); mode += ':reload' }
      }
      const plan = f.plan?.kind
      const mood = f.traits?.flying && !f.grounded ? 'hover' : plan === 'breather' ? 'breather' :
        plan === 'pincer' && f.plan.poised ? 'poised' : plan === 'flank' ? 'flank' :
        f.shield ? 'shield' : f.morale < 1 ? 'wavering' : null
      if (mood) { R.MOODS[mood](c, t, hand); mode += ':'+mood }
    }
    if (reacting) mode += ':'+style
    if (reacting) R.reaction(style, since, hit.side ?? hand, c, a.turn, state === 'windup' || state === 'strike' ? gain*.5 : gain)
    // Hauled in on a line (moves.js webcross): pulled toward the hero.
    if (since >= 0 && a.yankAt !== undefined && a.clock-a.yankAt < R.LENGTH.yank) R.reaction('yank', a.clock-a.yankAt, hand, c)
    // On the move: steps the way the body goes.
    if (a.stepping > 0 && a.way) R.stepping(c, a.shuffle, a.way[0], a.way[1], a.speed, a.stepping)
  }
  if (mode !== a.mode && a.mode !== undefined && a.last && age > 0) {
    a.held = R.copy(a.last); a.heldAt = a.clock; a.heldFor = .16
  }
  a.mode = mode
  // How many lines are on them, kept in every state, so the count a body
  // goes down with is not news when it lands.
  a.webs = f.webs ?? 0
  // Feet planted when the blow came stay where they were on the street.
  if (a.drift) for (let i = 0; i < 2; i++) {
    const foot = c.feet[i], p = foot[3]
    if (p > 0) { foot[0] -= a.drift[0]*p; foot[2] -= a.drift[1]*p }
    foot[3] = 0
  }
  // Hit-stop holds the body on the blow; it trembles there.
  if (f.held > 0 && hit) c.off[0] += .012*Math.sin(t*95)
  // The last pose gives way to this one.
  // The arms take a little longer than the body: a fall can start crisp,
  // but fists do not teleport into it.
  if (a.held) {
    const k = (a.clock-a.heldAt)/a.heldFor, arm = (a.clock-a.heldAt)/Math.max(a.heldFor, .18)
    if (arm >= 1) a.held = null
    else R.blendInto(c, a.held, 1-smooth(Math.min(1, k)), 1-smooth(arm))
  }
  a.last = c
  a.react = c
  a.fight = { state: 'guard', k: 1, hand }
}

// A gunman's wind-up and shot (§14): up from the ready into the aim down
// the gun line, the head down to the sights; then a kick for every round,
// and the reload once they lower it.
function aimed(a, f, c, hand, state, age, view) {
  const toX = view.player.x-f.position.x, toZ = view.player.z-f.position.z
  const across = wrap(Math.atan2(toX, toZ)-(a.face ?? 0))
  const up = Math.atan2((view.player.y ?? 0)+1.2-(a.y+1.4*a.scale), Math.hypot(toX, toZ) || 1)
  const rail = f.attack?.name === 'rail'
  // Where the gun is pointed, for the prop in the hand (props.js): the
  // hero's chest, the kick of the last round and how long since it went.
  const gun = a.gun = a.sights ??= { target: new Vector3(), at: new Vector3() }
  gun.target.set(view.player.x, (view.player.y ?? 0)+1.2, view.player.z)
  gun.shot = Infinity; gun.kick = 0; gun.round = 0
  if (state === 'windup') {
    const k = smooth(age/.3)
    R.ready(c, hand, 1-k)
    R.aim(c, hand, up, across, k, rail)
    gun.aim = c.aim
    return
  }
  if (a.shotAt === undefined || a.shotAt < a.since) a.shotAt = a.since
  const rounds = f.attack?.rounds ?? 1, gap = rail ? 1 : R.BURST.gap
  const lower = smooth((age-(rounds*gap+.15))/.25)
  R.ready(c, hand, lower)
  R.aim(c, hand, up, across, 1-lower, rail)
  for (let i = 0; i < rounds; i++) if (age >= i*gap) {
    const after = age-i*gap
    R.recoil(c, after, rail)
    if (after < gun.shot) { gun.shot = after; gun.round = i }
    gun.kick = Math.max(gun.kick, Math.exp(-after*(rail ? 9 : 26))*smooth(after/.02))
  }
  gun.aim = c.aim
}

// The way a fighter moves its feet: stepping whichever way the body goes,
// shorter and lower when slow or sideways, nothing extra while knocked
// about. Always the fighter's own steps rather than the street's walk
// cycle, so the stance, a step and a stride run into each other.
function steps(a, f, dt, moved) {
  a.role = 'wait'
  const busy = f.state !== 'move' && f.state !== 'windup' && f.state !== 'recover'
  const speed = dt > 0 ? Math.hypot(moved.x, moved.z)/dt : 0
  a.speed = (a.speed ?? 0)+(speed-(a.speed ?? 0))*Math.min(1, dt*10)
  if (busy || a.speed < .3 || (f.traits?.flying && !f.grounded)) { a.stepping = Math.max(0, (a.stepping ?? 0)-dt*5); return }
  const face = a.face ?? 0, s = Math.sin(face), c = Math.cos(face)
  // Turning the way it steps takes a moment, so a change of direction
  // swings the feet round rather than flipping them.
  if (speed > .05) {
    const k = Math.min(1, dt*8), w = a.way ??= [0, 0]
    w[0] += ((moved.x*c-moved.z*s)/(speed*dt)-w[0])*k
    w[1] += ((moved.x*s+moved.z*c)/(speed*dt)-w[1])*k
  }
  a.stepping = Math.min(1, (a.stepping ?? 0)+dt*5)
  a.shuffle = (a.shuffle ?? 0)+a.speed*dt/R.strideFor(a.speed)
}

// Someone to save, and the crew around them before the fight: the scene
// an incident makes from a block away, then the person at its heart
// through the fight and after it (tableau.js draws them; story.js and
// victim.js move them). Built from the same looks the fight's figures
// use, so the crew seen from a perch are the crew fought.
export function streetFigures(ctx, life) {
  let scene = null
  function civilian(t, player, visible) {
    scene ??= createTableau({ looks: LOOKS, tip })
    scene(t, life, player, visible)
  }

  const people = new Map()
  // The beaten stay where they fell after the fight is over, then fade.
  const bodies = []
  let fight = null, blast = null
  const blown = new WeakSet()
  const guests = ctx.sidewalkGuests ??= []
  // What the fighters carry: drawn over their hands, let go on the street.
  const props = ctx.fightProps = createProps(ctx, GRAVITY)
  // The weapon goes when the hand loses it: a gun snatched away on a line
  // (fight.js disarm) flies to the hero; anything still held is let go as
  // they are put away, in the fight or as it ends. Knocked down, they
  // keep hold of it and get up with it.
  function release(a, f, player) {
    if (!a.kit || a.lost) return
    if (a.kit !== 'bat' && !f.armed) props.drop(a, player, a.ground)
    else if (f.state === 'out') props.drop(a, null, a.ground)
  }
  guests.push((t, dt, camera, player, visible) => {
    props.begin(dt, camera)
    const now = life.fight
    // The fight is over (cleared, lost, or a wave begun): everyone in it
    // stays where they are. The beaten lie there; anyone still standing
    // finishes what they were doing and walks off, fading as they go,
    // rather than vanishing in a frame.
    if (now !== fight) {
      for (const a of people.values()) {
        if (a.going >= 1) continue
        a.endAt = t
        if (a.foe.live) walkOff(a)
        bodies.push(a)
      }
      people.clear()
      fight = now
    }
    // A hound going off throws everyone near it (fight.js explode).
    if (fight) for (const f of fight.foes) {
      if (f.fuse !== undefined && f.fuse <= 0 && !blown.has(f)) {
        blown.add(f)
        blast = { x: f.position.x, z: f.position.z, at: fight.now }
      }
    }
    const view = { player, now: fight?.now ?? t, blast }
    for (let i = bodies.length-1; i >= 0; i--) {
      const a = bodies[i], f = a.foe
      // Nothing counts the fight's hit-stop down once the fight is gone:
      // the last blow holds its frames here, the clock stopped on it as
      // it is in the fight, and then the body lies still.
      if (f.held > 0) f.held = Math.max(0, f.held-dt*60)
      // The last one down finishes falling and sliding after the fight.
      a.clock += f.held > 0 ? 0 : dt
      const v = f.vel
      if (v) {
        const speed = Math.hypot(v.x, v.z), drop = Math.min(speed, BODIES.friction*dt)
        const was = { x: a.x, z: a.z }
        a.x += v.x*dt; a.z += v.z*dt
        if (speed > drop) { v.x -= v.x/speed*drop; v.z -= v.z/speed*drop } else f.vel = null
        if (a.leaving !== undefined) travel(a, { x: a.x-was.x, z: a.z-was.z })
      }
      if (a.leaving !== undefined) leave(a, f, dt, player)
      // A hound put down last still has its fuse lit, and nothing in the
      // fight left to burn it: it burns here and the hound goes off the
      // way it would have in the fight (the blast itself is the fight's,
      // and that is over: nothing is hurt by it).
      if (f.fuse !== undefined && !blown.has(f)) {
        if (f.fuse > 0) f.fuse -= dt
        if (f.fuse <= 0) {
          f.fuse = 0
          blown.add(f)
          blast = view.blast = { x: a.x, z: a.z, at: view.now }
          // The fight would have said so; it is gone, so the street does,
          // and the blast is heard as it would have been in the fight.
          life.say?.({ type: 'explode', after: true }, t, { x: a.x, z: a.z })
        }
      }
      if (blown.has(f)) a.going = (a.going ?? 0)+dt/.3
      settle(a, a.ground, dt)
      animate(a, f, t, dt, view)
      release(a, f, player)
      if (blown.has(f)) thrown(a)
      a.yaw = (a.face ?? a.yaw ?? 0)+a.react.yaw
      const far = Math.hypot(a.x-camera.position.x, a.z-camera.position.z) > BODIES.far
      const old = t-a.endAt > BODIES.old, crowded = i < bodies.length-BODIES.most
      if (far || old || crowded) a.going = (a.going ?? 0)+dt/BODIES.fade
      if (a.going >= 1) { bodies.splice(i, 1); continue }
      a.alpha = 1-(a.going ?? 0)
      a.role = 'wait'
      visible.push(a)
    }
    civilian(t, player, visible)
    if (!fight) return
    for (const f of fight.foes) {
      if (!f.live && f.state !== 'down' && f.state !== 'out') continue
      let a = people.get(f.id)
      if (!a) {
        // Dressed as the scene dressed them from the perch (the crew's own
        // look, scenes.js), so landing among them changes nobody's coat.
        const look = crewLook(life.scene?.story, f.name, f.id, LOOKS)
        a = {
          design: look.design, role: 'wait', scale: look.scale, dyes: look.dyes,
          side: f.id % 2 ? 1 : -1, phase: 0, seed: (f.id*3.7) % 16, stride: 1.25,
          aside: 0, glance: 0, alpha: 1, x: f.position.x, y: f.position.y, z: f.position.z,
          lastX: f.position.x, lastZ: f.position.z, foe: f, ground: f.ground ?? f.position.y,
          clock: 0, vy: 0, solid: true, kit: kitOf(f.type),
          // Already disarmed when first drawn: nothing in the hand to throw.
          lost: f.type?.disarm && !f.armed,
          afterPose(a, t, bones, feet) {
            if (a.react) tip(bones, a.react.body, feet)
            props.hold(a, bones)
          },
        }
        people.set(f.id, a)
      }
      // The figure's own clock stops while a blow holds (hit-stop).
      a.clock += f.held > 0 ? 0 : dt
      // A hound that has gone off is gone.
      if (blown.has(f)) {
        a.going = (a.going ?? 0)+dt/.3
        if (a.going >= 1) continue
      }
      // Face the way the fight says they face (it turns them at their own
      // rate, slow behind a shield or for a brute), except when knocked
      // about.
      // Back on their feet after lying or flying, the fight may have them
      // facing somewhere else by now: they turn to it, quickly, rather than
      // the whole body flipping round in one frame.
      if (f.state !== 'down' && f.state !== 'out' && f.state !== 'air') {
        const want = f.facing ?? Math.atan2(player.x-f.position.x, player.z-f.position.z)
        if (a.face === undefined || dt <= 0) a.face = want
        else a.face += Math.max(-TURN*dt, Math.min(TURN*dt, wrap(want-a.face)))
      }
      const moved = { x: f.position.x-a.lastX, z: f.position.z-a.lastZ }
      a.lastX = f.position.x
      a.lastZ = f.position.z
      a.x = f.position.x
      a.z = f.position.z
      a.ground = f.ground ?? a.ground
      settle(a, f.position.y, dt)
      travel(a, moved)
      // Hauled in on a web line: a push toward the hero, standing.
      const v = f.vel
      if (v && v !== a.pulled && f.live && f.state !== 'down' && f.state !== 'air') {
        a.pulled = v
        if ((player.x-f.position.x)*v.x+(player.z-f.position.z)*v.z > 1.5) a.yankAt = a.clock
      }
      steps(a, f, dt, moved)
      animate(a, f, t, dt, view)
      a.yaw = (a.face ?? 0)+a.react.yaw
      // The weapon goes when the hand loses it: a gun snatched away on a
      // line (fight.js disarm) flies to the hero; anything still held is
      // let go as they are put away. Knocked down, they keep hold of it
      // and get up with it.
      release(a, f, player)
      if (a.going) thrown(a)
      // Fade out anyone the camera is inside, and a hound that went off.
      const gap = Math.hypot(a.x-camera.position.x, a.z-camera.position.z, a.y+1-camera.position.y)
      a.alpha = Math.min(1, Math.max(0, (gap-.3)*2.6))*(1-(a.going ?? 0))
      if (a.alpha > .01) visible.push(a)
    }
  })
}

// Travel since the last blow, in the figure's own frame, for the feet
// that stay planted.
function travel(a, moved) {
  if (!a.drift) return
  const s = Math.sin(a.face ?? 0), c = Math.cos(a.face ?? 0)
  a.drift[0] = Math.max(-.45, Math.min(.45, a.drift[0]+moved.x*c-moved.z*s))
  a.drift[1] = Math.max(-.45, Math.min(.45, a.drift[1]+moved.x*s+moved.z*c))
}

// A hound that went off is thrown by its own blast: up off the street and
// back down onto it as it goes, not floating away.
function thrown(a) {
  const k = Math.min(1, a.going)
  a.react.off[2] += .35*Math.sin(Math.PI*k)
  a.react.off[0] += .4*k
}

// Still standing when the fight ends (the hero beaten, or the fight
// called off): whatever they were in the middle of plays out, a swing
// comes down, a web or a daze holds them a moment, a man knocked down
// gets up; then they turn their back on it and walk off, fading once
// they are on their way. `turn` rad/s, `speed` m/s, `fade` s, after
// walking `after` s; `most` s before they go whatever they are doing,
// except lying down, which they get up from (`floor` s at most).
const LEAVE = { turn: 4, speed: 1.4, fade: .7, after: .35, most: 3, busy: .6, floor: 3 }
function walkOff(a) {
  const f = a.foe
  a.leaving = 0
  a.walked = 0
  // In the air with nothing to keep them there: down they come, and up.
  if (f.state === 'air') { f.state = 'down'; f.timer = Math.max(f.timer ?? 0, 1.6) }
  else if (f.state === 'down') f.timer = Math.min(f.timer ?? 0, LEAVE.floor)
  else if (f.state !== 'down') f.timer = f.state === 'move' ? 0 : Math.min(f.timer ?? 0, LEAVE.busy)
}
function leave(a, f, dt, player) {
  a.leaving += dt
  if (f.state !== 'move') {
    f.timer = (f.timer ?? 0)-dt
    if (f.timer > 0 && (f.state === 'down' || a.leaving < LEAVE.most)) return
    f.state = 'move'; f.timer = 0
  }
  // Away from the hero, coming round at a walk's pace and setting off
  // as they come round rather than spinning on the spot first.
  const want = Math.atan2(a.x-player.x, a.z-player.z)
  if (a.face === undefined) a.face = want
  const left = wrap(want-a.face)
  a.face += Math.max(-LEAVE.turn*dt, Math.min(LEAVE.turn*dt, left))
  const go = LEAVE.speed*Math.max(0, Math.cos(left))
  a.pace = (a.pace ?? 0)+(go-(a.pace ?? 0))*Math.min(1, dt*3)
  const moved = { x: Math.sin(a.face)*a.pace*dt, z: Math.cos(a.face)*a.pace*dt }
  a.x += moved.x; a.z += moved.z
  f.position.x = a.x; f.position.z = a.z
  travel(a, moved)
  steps(a, f, dt, moved)
  if (a.pace > .5) a.walked += dt
  if (a.walked > LEAVE.after || a.leaving > LEAVE.most+1) a.going = (a.going ?? 0)+dt/LEAVE.fade
}

// Height: up at once, but down no faster than a fall, so a body beaten in
// the air or a flyer brought down drops rather than vanishing to the
// street.
function settle(a, y, dt) {
  if (y >= a.y-.001) { a.y = y; a.vy = 0; return }
  a.vy = (a.vy ?? 0)-GRAVITY*dt
  a.y = Math.max(y, a.y+a.vy*dt)
  if (a.y <= y) a.vy = 0
}
