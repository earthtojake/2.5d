import * as T from 'three'
import { INSIDE } from './inside/rooms.js'
import { kit } from './inside/kit.js'
import { person, pose, wrap } from './inside/folk.js'
import { STORIES, advance, objective } from './inside/stories.js'

export { INSIDE }

// Inside a place (places.js): a room of its own (inside/rooms.js) walked in
// the third person while the city waits. Kai himself comes in from the
// street, the same body and the same walk, and the view follows him. The
// people there go about their business, turn to him and talk with their
// hands; each place has a short story to work through (inside/stories.js)
// and something to do. Kai can hop up onto things, not much more: there
// are people about.
//
// Controls are the street's: the stick or WASD moves relative to the
// view, a drag or the right stick turns the view, Space or Ⓐ jumps, E or
// the swing button talks and uses, Esc or walking back out of the door
// leaves.

const SAVE = 'swing-places'
const saved = () => { try { return JSON.parse(localStorage.getItem(SAVE)) || {} } catch { return {} } }
const keep = (k, v) => { try { const b = saved(); b[k] = v; localStorage.setItem(SAVE, JSON.stringify(b)) } catch {} }

const CREWS = ['The Smooth Talkers', 'Quick Eddie’s crew', 'The Tollmen', 'Frankie Red’s couriers',
  'The Matchmen', 'Dogface Fenn’s dogs', 'The Rooftop Kings', 'The Collector’s men']

// How Kai moves indoors, metres and seconds.
export const WALK = { walk: 2.3, run: 5, accel: 14, turn: 10, jump: 6.4, again: 5.2, gravity: 20, step: .42, body: .3,
  camera: 4.3, height: 1.5, reach: 2.8 }

const css = `
body.indoors :is(.ink-street,.ink-places,.ink-route,.ink-city,.ink-controls .cue){visibility:hidden}
.ink-inside{position:fixed;inset:0;z-index:35;pointer-events:none;font:500 15px/1.35 'Barlow',sans-serif;color:var(--paper,#ffedcf)}
.ink-inside[hidden]{display:none}
.ink-inside .title{position:absolute;left:50%;top:clamp(14px,3vh,30px);transform:translateX(-50%);text-align:center;
  font:italic 800 clamp(24px,3.2vw,40px)/.95 'Barlow Condensed',sans-serif;text-transform:uppercase;
  text-shadow:-2px 1.5px var(--misprint,#ff5367),0 2px 8px #0008}
.ink-inside .title small{display:block;font:600 13px 'Barlow',sans-serif;text-transform:none;letter-spacing:.02em;opacity:.8;text-shadow:0 1px 4px #000a}
.ink-inside .goal{position:absolute;left:clamp(12px,2vw,28px);top:clamp(14px,3vh,30px);max-width:min(330px,40vw);padding:8px 12px;
  background:#161328d8;border-left:4px solid var(--misprint,#ff5367)}
.ink-inside .goal b{display:block;font:italic 800 13px 'Barlow Condensed',sans-serif;text-transform:uppercase;letter-spacing:.04em;color:var(--misprint,#ff5367)}
.ink-inside .goal span{font-weight:600}
.ink-inside .goal.done{border-color:var(--sun,#ffbd75)} .ink-inside .goal.done b{color:var(--sun,#ffbd75)}
.ink-inside .tag{position:absolute;left:0;top:0;transform:translate(-50%,-100%);padding:2px 8px;white-space:nowrap;
  background:#161328d0;font:italic 800 14px 'Barlow Condensed',sans-serif;text-transform:uppercase;letter-spacing:.03em;transition:opacity .2s}
.ink-inside .tag.thing{color:var(--sun,#ffbd75)}
.ink-inside .tag.next{background:var(--misprint,#ff5367);color:#fff}
.ink-inside .tag.next::before{content:'◆ '}
.ink-inside .say{position:absolute;left:50%;bottom:clamp(84px,16vh,150px);transform:translateX(-50%);max-width:min(640px,86vw);
  padding:10px 16px;background:#161328e8;border-left:4px solid var(--sun,#ffbd75);text-align:left}
.ink-inside .say[hidden]{display:none}
.ink-inside .say b{display:block;color:var(--sun,#ffbd75);font:italic 800 14px 'Barlow Condensed',sans-serif;text-transform:uppercase}
.ink-inside .say i{display:block;margin-top:4px;font-size:11px;opacity:.6;font-style:normal}
.ink-inside .prompt{position:absolute;left:50%;bottom:clamp(40px,8vh,80px);transform:translateX(-50%);padding:5px 12px;
  background:var(--paper,#ffedcf);color:var(--ink,#221c2d);font:italic 800 15px 'Barlow Condensed',sans-serif;text-transform:uppercase}
.ink-inside .prompt[hidden]{display:none}
.ink-inside .banner{position:absolute;left:50%;top:34%;transform:translate(-50%,-50%);text-align:center;padding:14px 26px;
  background:#161328ee;border-top:3px solid var(--sun,#ffbd75);border-bottom:3px solid var(--sun,#ffbd75);max-width:min(560px,86vw)}
.ink-inside .banner[hidden]{display:none}
.ink-inside .banner b{display:block;font:italic 800 clamp(26px,3.4vw,42px)/1 'Barlow Condensed',sans-serif;text-transform:uppercase;color:var(--sun,#ffbd75)}
.ink-inside .keys{position:absolute;right:14px;bottom:12px;font-size:12px;opacity:.75;text-align:right}
`

// A picture drawn into a target with a depth buffer (the city's canvas has
// none), then onto the screen with a filmic curve and a vignette.
function finisher(renderer) {
  const size = new T.Vector2()
  const target = new T.WebGLRenderTarget(1, 1, { samples: 4, type: T.HalfFloatType })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms: { map: { value: target.texture }, grain: { value: 0 } },
    depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D map;uniform float grain;varying vec2 v;
      vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+grain)*43758.5453);}
      void main(){vec3 c=texture2D(map,v).rgb*1.05;c=aces(c);
        float d=distance(v,vec2(.5));c*=1.-.42*smoothstep(.35,.85,d);
        c=pow(c,vec3(1./2.2));c+=(hash(v*900.)-.5)*.018;gl_FragColor=vec4(c,1.);}`,
  }))
  quad.frustumCulled = false
  const screen = new T.Scene(); screen.add(quad)
  const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  return {
    draw(scene, camera, t) {
      renderer.getDrawingBufferSize(size)
      if (target.width !== size.x || target.height !== size.y) target.setSize(size.x, size.y)
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
      quad.material.uniforms.grain.value = t%10
      renderer.render(screen, flat)
    },
    dispose() { target.dispose() },
  }
}

export function createInterior({ renderer, read, onLeave, tune = null, hero = () => null, device = () => '', low = false }) {
  const style = document.createElement('style'); style.textContent = css; document.head.append(style)
  const hud = document.createElement('div')
  hud.className = 'ink-inside'; hud.hidden = true
  hud.innerHTML = `<div class="title"></div><div class="goal"><b></b><span></span></div><div class="tags"></div>
    <div class="say" hidden></div><div class="prompt" hidden></div><div class="banner" hidden></div><div class="keys"></div>`
  document.body.append(hud)
  const q = s => hud.querySelector(s)
  const title = q('.title'), tags = q('.tags'), sayEl = q('.say'), prompt = q('.prompt'), goal = q('.goal'), banner = q('.banner'), keys = q('.keys')
  const touch = matchMedia?.('(pointer: coarse)').matches

  const camera = new T.PerspectiveCamera(55, 1, .05, 200)
  let film = null
  let scene = null, place = null, open = false, frame = 0, last = 0, clock = 0
  let room = null, people = [], spots = [], solids = [], bag = null
  // Kai: where he stands, how he moves, and what of the city we borrowed.
  const at = new T.Vector3(), vel = new T.Vector3()
  let heading = 0, grounded = true, jumps = 0, airAge = 0, landAge = 9, impact = 0
  let camYaw = Math.PI, camLift = .28, idleLook = 9, kai = null, lent = null
  const action = { mode: 'ground', age: 0, velocity: vel, hand: 0, anchor: null, wall: null, support: null, grade: null, sample: null,
    impact: 0, tension: 0, dive: false, touchdown: Infinity, rise: 0, crest: 0, boundary: false, ascent: null, hoist: null,
    holdDist: 0, releaseRise: 0, move: null, moveAge: 0, flow: 0, releaseQuality: 0, releaseAge: Infinity, hang: 0,
    speed: 0, swivel: 0, cornerLeft: null, cornerRight: null, runWall: null }
  // What is being said, line by line, and the mini-game in play.
  let talk = [], talkUntil = 0, play = null, bannerUntil = 0

  function build(pl) {
    const r = pl.room, inside = INSIDE[pl.id]
    scene = new T.Scene()
    scene.background = new T.Color(r.wall).multiplyScalar(.15)
    scene.fog = new T.Fog(scene.background, r.d*1.6, r.d*3)
    const k = kit(scene, low ? 0 : 1)
    room = r
    // Light: the room's own colour from above, a key that casts shadows,
    // and whatever lamps the room hangs (rooms.js).
    scene.add(new T.HemisphereLight(r.light, 0x2a2230, .9))
    scene.add(new T.AmbientLight(r.light, .15))
    const key = new T.DirectionalLight(r.light, 1.6)
    key.position.set(r.w*.18, r.h*2.2, -r.d*.25); key.target.position.set(0, 0, r.d*.1)
    scene.add(key, key.target)
    if (!low) {
      const s = Math.max(r.w, r.d)*.62
      key.castShadow = true; key.shadow.mapSize.set(2048, 2048)
      Object.assign(key.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: .5, far: r.h*4+r.d })
      key.shadow.bias = -.0006; key.shadow.normalBias = .02; key.shadow.radius = 4
    }
    inside.build(k, r)
    // The door out, lit from the street, with a sign over it.
    k.box(1.7, 2.5, .06, new T.MeshStandardMaterial({ color: 0x000000, emissive: 0xfff0d0, emissiveIntensity: 1.2 }), 0, 1.25, -r.d/2+.04, { cast: false })
    k.box(1.95, .12, .12, new T.MeshStandardMaterial({ color: 0x2a2018 }), 0, 2.56, -r.d/2+.06)
    k.sign('EXIT', 0, 2.85, -r.d/2+.05, .6, .2, 0, { fg: 0x3aff6a, bg: 0x0a1a0e, glow: 2, w: 256, h: 96, font: '800 72px Barlow,sans-serif' })
    solids = k.solids
    people = inside.people.map((p, i) => {
      const body = person(p.look)
      const f = { yaw: p.yaw ?? 0, home: p.yaw ?? 0, talk: 0, walk: 0, sit: !!p.sit, work: !!p.work, fold: !!p.fold, toward: null, cheer: 0, leg: 0 }
      body.root.position.set(p.at[0], p.y ?? 0, p.at[1])
      scene.add(body.root)
      return { ...p, body, f, x: p.at[0], z: p.at[1], said: 0, i }
    })
    spots = [
      ...people.map(p => ({ who: p, name: p.name, verb: 'Talk to', get x() { return p.x }, get z() { return p.z }, y: (p.y ?? 0)+(p.sit ? 1.6 : 2.15) })),
      ...inside.things.map(t => ({ thing: t, x: t.at[0], z: t.at[1], y: 1.9, name: t.name,
        verb: t.kind === 'bag' ? 'Hit' : t.kind === 'react' ? 'Play' : t.kind === 'booth' ? 'Put on a record in the' : t.kind === 'patch' ? 'Sit in the' : 'Look at' })),
    ]
    // The heavy bag hangs where it is to be hit.
    for (const t of inside.things) if (t.kind === 'bag') {
      bag = new T.Group(); bag.position.set(t.at[0], 1.85, t.at[1]); scene.add(bag)
      const m = new T.Mesh(new T.CapsuleGeometry(.28, .8, 6, 16), new T.MeshStandardMaterial({ color: 0x7a2a20, roughness: .55 }))
      m.position.y = -.55; m.castShadow = true; bag.add(m)
      bag.swing = 0; bag.spin = 0
      solids.push({ x: t.at[0], z: t.at[1], w: .55, d: .55, top: 9 })
    }
    tags.replaceChildren(...spots.map(s => { const e = document.createElement('div'); e.className = 'tag'+(s.thing ? ' thing' : ''); e.textContent = s.name; s.el = e; return e }))
    keys.textContent = device() === 'gamepad'
      ? 'Left stick: move · Right stick: look · Ⓐ: jump · RT: talk / use · Ⓑ or the door: leave'
      : touch ? 'Drag: look · Swing: talk / use · Jump: hop · walk out of the door to leave'
        : 'WASD: move · Mouse: look · Space: jump · E: talk / use · Esc or the door: leave'
  }

  // --- Kai -----------------------------------------------------------------

  // Bring Kai's body in from the street, lit for indoors, and send it back.
  function borrow() {
    const h = hero()
    kai = h?.actor ?? null
    if (!kai) return
    const u = h.u ?? {}
    lent = { parent: kai.root.parent, pos: kai.root.position.clone(), yaw: kai.root.rotation.y, u,
      was: Object.fromEntries(['night', 'dusk', 'solar_active', 'lightCount', 'lit', 'vision'].filter(n => u[n]).map(n => [n, u[n].value])),
      sun: u.sun?.value.clone() }
    lent.parent?.remove(kai.root)
    scene.add(kai.root)
    if (u.sun) u.sun.value.set(.35, .8, -.45).normalize()
    if (u.night) u.night.value = .22
    if (u.dusk) u.dusk.value = 0
    if (u.solar_active) u.solar_active.value = 0
    if (u.lightCount) u.lightCount.value = 0
    if (u.vision) u.vision.value = 0
  }
  function giveBack() {
    if (!kai || !lent) return
    scene?.remove(kai.root)
    lent.parent?.add(kai.root)
    kai.root.position.copy(lent.pos); kai.root.rotation.y = lent.yaw
    for (const [n, v] of Object.entries(lent.was)) lent.u[n].value = v
    if (lent.sun) lent.u.sun.value.copy(lent.sun)
    kai = lent = null
  }

  // The floor or the top of whatever is under him, and whether he is boxed
  // in by something too tall to step onto.
  function under(x, z, y) {
    let top = 0
    for (const s of solids) if (Math.abs(x-s.x) < s.w-.08 && Math.abs(z-s.z) < s.d-.08 && s.top <= y+WALK.step) top = Math.max(top, s.top)
    return top
  }
  function move(input, dt) {
    const r = room
    const x = input.x || 0, y = input.y || 0
    const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw)
    let ix = -fz*x+fx*y, iz = fx*x+fz*y
    const push = Math.min(1, Math.hypot(ix, iz))
    const busy = talk.length > 0
    const speed = busy ? 0 : push*(input.run ? WALK.run : WALK.walk)
    if (push > .05) { const n = Math.hypot(ix, iz); ix /= n; iz /= n }
    const tx = push > .05 ? ix*speed : 0, tz = push > .05 ? iz*speed : 0
    const a = Math.min(1, dt*(grounded ? WALK.accel : 6))
    vel.x += (tx-vel.x)*a; vel.z += (tz-vel.z)*a
    if (push > .05 && !busy) heading += wrap(Math.atan2(ix, iz)-heading)*Math.min(1, dt*WALK.turn)
    // Jumps: a hop, and one more in the air.
    if (input.jumpDown && !busy && (grounded || jumps < 2)) {
      vel.y = grounded ? WALK.jump : WALK.again
      jumps = grounded ? 1 : 2; grounded = false; airAge = 0
    }
    if (!grounded) { vel.y -= WALK.gravity*dt; airAge += dt }
    let nx = at.x+vel.x*dt, nz = at.z+vel.z*dt, ny = at.y+vel.y*dt
    // Walls of the room, then furniture taller than a step.
    nx = Math.max(-r.w/2+WALK.body, Math.min(r.w/2-WALK.body, nx))
    nz = Math.max(-r.d/2+WALK.body, Math.min(r.d/2-WALK.body, nz))
    for (const s of solids) {
      if (s.top <= ny+WALK.step) continue
      const dx = nx-s.x, dz = nz-s.z
      if (Math.abs(dx) < s.w && Math.abs(dz) < s.d) {
        if (s.w-Math.abs(dx) < s.d-Math.abs(dz)) nx = s.x+Math.sign(dx || 1)*s.w
        else nz = s.z+Math.sign(dz || 1)*s.d
      }
    }
    for (const p of people) {
      const py = p.body.root.position.y
      if (Math.abs(ny-py) > 1.2) continue
      const dx = nx-p.x, dz = nz-p.z, d = Math.hypot(dx, dz)
      if (d < .6) { nx = p.x+dx/(d || 1)*.6; nz = p.z+dz/(d || 1)*.6 }
    }
    ny = Math.min(ny, r.h-1.95)
    const floor = under(nx, nz, Math.max(ny, at.y))
    if (ny <= floor) {
      if (!grounded) { impact = Math.max(0, -vel.y); landAge = 0 }
      ny = floor; vel.y = 0; grounded = true; jumps = 0
    } else if (grounded && ny > floor+.05) {
      // Walked off an edge.
      grounded = false; airAge = .3; jumps = 1
    } else if (grounded) ny = floor
    at.set(nx, ny, nz)
    landAge += dt
    // What the body reads: the motor's modes.
    const was = action.mode
    action.mode = !grounded ? (vel.y > 0 && airAge < .3 ? 'jump' : 'air') : landAge < .22 ? 'land' : 'ground'
    if (action.mode !== was) action.age = 0
    action.age += dt
    action.impact = impact
    action.touchdown = grounded ? 0 : Infinity
    action.speed = Math.hypot(vel.x, vel.z)
  }

  // The view sits behind and above Kai, turned by hand, and swings round
  // behind him by itself when he walks and the view is left alone.
  function view(look, dt) {
    const r = room
    const dx = look?.dx ?? 0, dy = look?.dy ?? 0
    camYaw += dx
    camLift = Math.max(-.25, Math.min(1.1, camLift-dy))
    idleLook = Math.abs(dx)+Math.abs(dy) > .0005 ? 0 : idleLook+dt
    if (idleLook > 1.2 && Math.hypot(vel.x, vel.z) > 1) camYaw += wrap(heading+Math.PI-camYaw)*Math.min(1, dt*1.6)
    const focus = new T.Vector3(at.x, at.y+WALK.height, at.z)
    // In a conversation, draw in over his shoulder.
    const dist = talk.length ? WALK.camera*.72 : WALK.camera
    const c = Math.cos(camLift)
    let px = focus.x+Math.sin(camYaw)*c*dist, pz = focus.z+Math.cos(camYaw)*c*dist, py = focus.y+Math.sin(camLift)*dist
    // Keep the lens inside the room.
    const m = .25
    const k = Math.min(1,
      px > r.w/2-m ? (r.w/2-m-focus.x)/(px-focus.x) : px < -r.w/2+m ? (-r.w/2+m-focus.x)/(px-focus.x) : 1,
      pz > r.d/2-m ? (r.d/2-m-focus.z)/(pz-focus.z) : pz < -r.d/2+m ? (-r.d/2+m-focus.z)/(pz-focus.z) : 1,
      py > r.h-.2 ? (r.h-.2-focus.y)/(py-focus.y) : 1)
    px = focus.x+(px-focus.x)*k; pz = focus.z+(pz-focus.z)*k; py = focus.y+(py-focus.y)*k
    camera.position.set(px, Math.max(.3, py), pz)
    camera.lookAt(focus)
  }

  // --- Talking and doing -----------------------------------------------------

  function say(lines, hold) {
    talk = lines.map(([who, text]) => ({ who, text, hold }))
    next()
  }
  function next() {
    const l = talk[0]
    if (!l) { sayEl.hidden = true; return }
    sayEl.hidden = false
    const more = talk.length > 1 ? `${device() === 'gamepad' ? 'RT' : touch ? 'Tap Swing' : 'E'} · next` : ''
    sayEl.replaceChildren(Object.assign(document.createElement('b'), { textContent: l.who }), l.text,
      ...(more ? [Object.assign(document.createElement('i'), { textContent: more })] : []))
    talkUntil = clock+(l.hold ?? Math.min(7, 2.6+l.text.length*.05))
    for (const p of people) p.f.talk = p.name === l.who ? talkUntil-clock : 0
  }
  // A single line that waits on nothing: the person says it with their
  // hands, the box shows it a while, and Kai can walk off or keep playing.
  let noteUntil = 0
  function line(who, text, hold) {
    if (talk.length) return
    sayEl.hidden = false
    sayEl.replaceChildren(Object.assign(document.createElement('b'), { textContent: who }), text)
    noteUntil = clock+(hold ?? Math.min(6, 2.4+text.length*.045))
    for (const p of people) if (p.name === who) p.f.talk = noteUntil-clock
  }
  function shift() {
    talk.shift()
    if (talk.length) next()
    else { sayEl.hidden = true; for (const p of people) p.f.talk = 0 }
  }

  function story(key, scores) {
    const all = saved().stories ?? {}
    const r = advance(all, place.id, key, scores)
    if (!r.lines) return false
    keep('stories', r.saved)
    say(r.lines)
    if (r.closed) {
      bannerUntil = clock+5.5
      banner.hidden = false
      banner.replaceChildren(Object.assign(document.createElement('b'), { textContent: 'Case closed' }), STORIES[place.id].done)
      for (const p of people) p.f.cheer = 2
    }
    showGoal()
    return true
  }
  function showGoal() {
    const all = saved().stories ?? {}
    const s = STORIES[place.id], done = all[place.id]?.done
    goal.classList.toggle('done', !!done)
    goal.querySelector('b').textContent = s ? (done ? 'Case closed · ' : 'Case · ')+s.title : ''
    goal.querySelector('span').textContent = objective(all, place.id).replace(/^Case closed: /, '')
    goal.hidden = !s
    const step = s && !done ? s.steps[all[place.id]?.step ?? 0] : null
    for (const sp of spots) sp.el.classList.toggle('next', !!step && (step.who ?? step.thing) === sp.name)
  }

  function use(s) {
    if (talk.length) { shift(); return }
    if (s.who) {
      const p = s.who
      if (story(p.name)) return
      line(p.name, p.lines[p.said++ % p.lines.length])
      return
    }
    const th = s.thing, kind = th.kind
    if (kind === 'bag') {
      if (!play || play.kind !== 'bag') { play = { kind: 'bag', until: clock+10, hits: 0 }; line('Coach Mabry', 'Ten seconds. Go! Hit it, hit it, hit it.', 1.4) }
      if (play.kind === 'bag' && clock < play.until) {
        play.hits++
        kai?.fight?.perform?.({ name: play.hits%2 ? 'jab' : 'cross', side: play.hits%2 ? 1 : -1, turn: 0, quick: true })
        if (bag) { bag.swing += .18; bag.spin += (Math.random()-.5)*.6 }
        line('Heavy bag', play.hits+' hits · '+(play.until-clock).toFixed(1)+' s', 1)
      }
      return
    }
    if (kind === 'react') {
      if (!play || play.kind !== 'react') { play = { kind: 'react', go: clock+1+Math.random()*2.2 }; line('Reflex cabinet', 'Wait for GREEN, then press again…', 4); return }
      if (clock < play.go) { line('Reflex cabinet', 'Too soon! Press again to retry.'); play = null; return }
      const ms = Math.round((clock-play.go)*1000), b = saved().react
      if (!b || ms < b) keep('react', ms)
      play = null
      if (story(th.name, { react: ms })) return
      line('Reflex cabinet', ms+' ms. '+(!b || ms < b ? 'New best!' : 'Best: '+b+' ms.')+' Wren whistles.')
      return
    }
    if (story(th.name)) return
    if (kind === 'board') { line('Most wanted', CREWS.join(' · '), 7); return }
    if (kind === 'booth') {
      const s2 = tune?.()
      line('Listening booth', s2 ? 'Now playing: '+(s2.name ?? 'the score')+(s2.by ? ' — '+s2.by : '') : 'The speaker crackles. Turn the sound on to listen.')
      return
    }
    line(th.name, th.lines[(th.said = (th.said ?? -1)+1) % th.lines.length])
  }

  // --- The frame -------------------------------------------------------------

  function loop(now) {
    if (!open) return
    frame = requestAnimationFrame(loop)
    const t = now*.001, dt = Math.min(.05, last ? t-last : 0); last = t
    clock += dt
    const { input, look } = read(dt)
    move(input, dt)
    // Leaving: walk back out of the door.
    const r = room
    if (at.z < -r.d/2+.75 && Math.abs(at.x) < 1 && vel.z < -.5 && grounded) return leave()
    view(look, dt)
    // Kai's body, posed by the same solvers as in the street.
    if (kai) {
      kai.root.position.copy(at)
      kai.root.rotation.y = heading
      kai.update(t, dt, action.speed, false, action)
    }
    // People: look at Kai when he is near, walk their rounds when he isn't.
    for (const p of people) {
      const f = p.f, py = p.body.root.position.y
      const dx = at.x-p.x, dz = at.z-p.z, d = Math.hypot(dx, dz)
      const speaking = talk.length && talk[0].who === p.name
      f.toward = d < 4 || speaking ? Math.atan2(dx, dz) : null
      if (p.route && !(d < 2.5 || speaking)) {
        p.leg ??= 0
        const [gx, gz] = p.route[(p.leg+1) % p.route.length]
        const ex = gx-p.x, ez = gz-p.z, ed = Math.hypot(ex, ez)
        if (ed < .1) p.leg = (p.leg+1) % p.route.length
        else { const v = Math.min(ed, 1.1*dt); p.x += ex/ed*v; p.z += ez/ed*v; f.yaw += wrap(Math.atan2(ex, ez)-f.yaw)*Math.min(1, dt*6) }
        f.walk = 1.1
      } else f.walk = 0
      f.talk = Math.max(0, f.talk-dt); f.cheer = Math.max(0, f.cheer-dt)
      p.body.root.position.set(p.x, py, p.z)
      pose(p.body, f, t, dt)
    }
    if (bag) {
      bag.swing *= Math.exp(-dt*1.4); bag.spin *= Math.exp(-dt*2)
      bag.rotation.x = Math.sin(clock*3.2)*bag.swing; bag.rotation.z = Math.cos(clock*2.7)*bag.swing*.5; bag.rotation.y += bag.spin*dt
    }
    // The nearest thing ahead of him, to talk to or use.
    let near = null, nd = WALK.reach
    const hx = Math.sin(heading), hz = Math.cos(heading)
    for (const s of spots) {
      const dx = s.x-at.x, dz = s.z-at.z, d = Math.hypot(dx, dz)
      const ahead = (hx*dx+hz*dz)/(d || 1)
      if (d < nd && (ahead > .2 || d < 1.2)) { nd = d; near = s }
    }
    const button = device() === 'gamepad' ? 'RT' : touch ? 'Swing' : 'E'
    prompt.hidden = !near && !talk.length
    if (talk.length) prompt.textContent = button+' · next'
    else if (near) prompt.textContent = button+' · '+near.verb+' '+near.name
    if (input.gripDown && (near || talk.length)) use(near)
    if (talk.length && clock > talkUntil) shift()
    if (!talk.length && clock > noteUntil) sayEl.hidden = true
    // The cabinet's light and the bag's bell.
    if (play?.kind === 'react' && clock >= play.go && !play.shown) { play.shown = true; line('Reflex cabinet', 'GREEN! Press now!', 3) }
    if (play?.kind === 'bag' && clock >= play.until) {
      const b = saved().bag ?? 0, hits = play.hits
      if (hits > b) keep('bag', hits)
      play = null
      if (!story('Heavy bag', { bag: hits })) line('Coach Mabry', hits+' clean hits. '+(hits > b ? 'Best I’ve seen from you.' : 'Your best is '+b+'. Again.'), 4)
    }
    if (clock > bannerUntil) banner.hidden = true
    // Name tags over people and things close by.
    const size = renderer.getSize(new T.Vector2())
    camera.aspect = size.x/size.y; camera.updateProjectionMatrix()
    const v = new T.Vector3()
    for (const s of spots) {
      v.set(s.x, s.y, s.z).project(camera)
      const d = Math.hypot(s.x-at.x, s.z-at.z)
      const show = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 && (d < 7 || s.el.classList.contains('next') && d < 16)
      s.el.style.display = show ? '' : 'none'
      if (show) {
        s.el.style.opacity = d < 5 ? '1' : '.75'
        s.el.style.transform = `translate(${(v.x*.5+.5)*innerWidth}px,${(-v.y*.5+.5)*innerHeight}px) translate(-50%,-100%)`
      }
    }
    film.draw(scene, camera, t)
  }

  let shadows = null
  function enter(pl) {
    if (open) return
    place = pl; build(pl)
    title.innerHTML = ''
    title.append(pl.name, Object.assign(document.createElement('small'), { textContent: pl.blurb }))
    at.set(0, 0, -pl.room.d/2+1.4); vel.set(0, 0, 0); heading = 0; camYaw = Math.PI; camLift = .28
    grounded = true; jumps = 0; landAge = 9; last = 0; play = null; talk = []; noteUntil = 0; sayEl.hidden = true; banner.hidden = true
    film ??= finisher(renderer)
    shadows = { on: renderer.shadowMap.enabled, type: renderer.shadowMap.type }
    renderer.shadowMap.enabled = !low; renderer.shadowMap.type = T.PCFSoftShadowMap
    borrow()
    if (kai) { kai.root.position.copy(at); kai.root.rotation.y = heading; kai.update(0, 0, 0, true, action) }
    showGoal()
    open = true; hud.hidden = false
    frame = requestAnimationFrame(loop)
  }
  function leave() {
    if (!open) return
    open = false; hud.hidden = true
    cancelAnimationFrame(frame)
    giveBack()
    if (shadows) { renderer.shadowMap.enabled = shadows.on; renderer.shadowMap.type = shadows.type }
    scene?.traverse(o => {
      o.geometry?.dispose?.()
      for (const m of [].concat(o.material ?? [])) { for (const t of ['map', 'emissiveMap']) m[t]?.dispose?.(); m.dispose?.() }
      o.shadow?.map?.dispose?.()
    })
    scene = null; people = []; spots = []; bag = null
    onLeave?.(place)
  }
  return { enter, leave, get open() { return open }, get place() { return place },
    // For checking by hand (?debug): put Kai somewhere, facing `h`.
    put(x, z, h = heading, y = 0) { at.set(x, y, z); heading = h; camYaw = h+Math.PI; vel.set(0, 0, 0) },
    // For checking by hand (?debug): where Kai is and what he is doing.
    get state() { return open ? { at: at.toArray().map(n => +n.toFixed(2)), mode: action.mode, heading: +heading.toFixed(2), talk: talk.map(l => l.who), kai: !!kai } : null } }
}
