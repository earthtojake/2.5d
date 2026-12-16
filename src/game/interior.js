import * as T from 'three'

// Inside a place (places.js): a room of its own, walked on foot in the first
// person while the city waits. People to talk to, one thing to do, a door
// out. The same controls as outside: the stick or WASD walks (A and D turn),
// a drag looks, E (or the swing button) talks and uses, Esc leaves.
//
// Rooms are laid out in metres from the middle of the floor, the door on
// the near wall (-z), the far wall at +z.

const BEST = 'swing-places'
const best = () => { try { return JSON.parse(localStorage.getItem(BEST)) || {} } catch { return {} } }
const keep = (k, v) => { try { const b = best(); b[k] = v; localStorage.setItem(BEST, JSON.stringify(b)) } catch {} }

const CREWS = ['The Smooth Talkers', 'Quick Eddie’s crew', 'The Tollmen', 'Frankie Red’s couriers',
  'The Matchmen', 'Dogface Fenn’s dogs', 'The Rooftop Kings', 'The Collector’s men']

// Who is in each place, what they say, and what is there to use. Props are
// [x, z, width, height, depth, colour]; solid unless `pass` is set.
export const INSIDE = {
  bank: {
    props: [[0, 3, 14, 1.15, 1.2, 0x8a5a36], [0, 7.4, 4.2, 4.2, .5, 0x9aa1a8], [-8.5, -3, 1.6, .9, 4, 0x6a4a2e], [8.5, -3, 1.6, .9, 4, 0x6a4a2e]],
    people: [
      { name: 'Teller Abiola', at: [-3, 4.2], color: 0x2e4a7a, lines: ['Next, please. Oh. You’re not here to open an account, are you.', 'The vault runs on a time lock. Opens at nine, shuts at five, and nobody gets in between.', 'Mr. Halloran says we’ve never been robbed. Mr. Halloran says a lot of things.'] },
      { name: 'Guard Pruitt', at: [6.5, -4], color: 0x26303a, lines: ['Thirty-one years on this door.', 'If anyone ever tries the vault, they’ll come through the roof. Mark my words.'] },
    ],
    things: [{ kind: 'note', name: 'Vault door', at: [0, 7.1], lines: ['A wheel the size of a tractor tyre. TIME LOCK ENGAGED.', 'Scratches by the hinge. Someone has been measuring it.'] }],
  },
  diner: {
    props: [[0, 2.2, 10, 1.05, .9, 0xe0423c], [-6, -2, 1.8, .8, 1.8, 0x3a7a78], [-6, 1.5, 1.8, .8, 1.8, 0x3a7a78], [5.5, 4, 3, 1.6, .8, 0xcfd3d6]],
    people: [
      { name: 'Dolores', at: [1.5, 3.4], color: 0xd9a441, lines: ['Sit anywhere, hon. Coffee’s fresh, as of Tuesday.', 'You look like you fell off a building. Twice.', 'The kid at table four says he saw you on the news.'] },
      { name: 'Cabbie Lou', at: [-6, -.2], color: 0x5a5a3a, lines: ['Forty years driving this city. Never seen traffic like a guy on a rope.', 'Somebody’s been casing the savings bank on the avenue. I see the same van every night.'] },
    ],
    things: [{ kind: 'pie', name: 'Counter', at: [3.5, 2.2], lines: ['Dolores slides over a slice of cherry pie. On the house.'] }],
  },
  gym: {
    props: [[3, 3, 6, 1, 6, 0x2a4f8a, true], [-6, 5, 2.4, .5, 1.2, 0x333333]],
    people: [
      { name: 'Coach Mabry', at: [-5, 1], color: 0x7a2a2a, lines: ['Hands up. Chin down. You swing like you’ve got a rope to catch you.', 'Hit the heavy bag. Ten seconds. Let’s see what you’ve got.', 'Fight night’s coming. Somebody’s fixing the bouts, and I want to know who.'] },
    ],
    things: [{ kind: 'bag', name: 'Heavy bag', at: [-4, -3] }],
  },
  arcade: {
    props: [[-6.5, -2, 1, 1.9, 1, 0x3b2d7a], [-6.5, 0, 1, 1.9, 1, 0x7a2d6a], [-6.5, 2, 1, 1.9, 1, 0x2d6a7a], [6.5, 2, 1, 1.9, 1, 0x7a5a2d], [0, 5, 4, 1, 1, 0x4a3a2a]],
    people: [
      { name: 'Token', at: [0, 4], color: 0x4fd1ff, lines: ['Tokens are a dollar. The claw machine is rigged. You didn’t hear it from me.', 'High score on Comet Run has been the same initials since 1994.'] },
      { name: 'Wren', at: [5, -1], color: 0xff7a3a, lines: ['Bet you can’t beat my reaction time on the cabinet by the door.'] },
    ],
    things: [{ kind: 'react', name: 'Reflex cabinet', at: [6.5, 2] }],
  },
  precinct: {
    props: [[0, 2.5, 6, 1.2, 1.2, 0x4a3a2a], [-7.5, 3, .3, 2.2, 4, 0x223040], [6, -3, 2, .8, 1, 0x5a4a3a]],
    people: [
      { name: 'Sergeant Okafor', at: [0, 3.6], color: 0x2d5fa8, lines: ['You again. The scanner lights up and twenty minutes later there you are.', 'Off the record: thank you. On the record: stop hanging off our cars.', 'If you want to know who runs what, the board’s by the wall.'] },
    ],
    things: [{ kind: 'board', name: 'Most wanted board', at: [-7.2, 3] }],
  },
  clinic: {
    props: [[-5, 3, 2, .7, 1, 0xffffff], [-1.5, 3, 2, .7, 1, 0xffffff], [4, -2, 3, 1.1, .8, 0x3aa58e]],
    people: [
      { name: 'Nurse Achterberg', at: [4, -1], color: 0x3aa58e, lines: ['You brought half my patients in this month. Sit. Let me look at that.', 'Mrs. Nguyen asked after you. She says you owe her a visit.', 'Hannah’s arm is healing. She told everyone you caught her phone before it hit the ground.'] },
      { name: 'Tony', at: [-1.5, 4.2], color: 0x8a6a4a, lines: ['They took Gina’s bag and you went after them like a train. We won’t forget it.'] },
    ],
    things: [{ kind: 'patch', name: 'Treatment chair', at: [4, -2.8], lines: ['The nurse cleans the cuts and tapes the ribs. Good as new. Mostly.'] }],
  },
  museum: {
    props: [[-6, 0, 2, 1.1, 2, 0x8a6b3c], [0, 0, 2, 1.1, 2, 0x8a6b3c], [6, 0, 2, 1.1, 2, 0x8a6b3c], [0, 6.5, 6, 3, .6, 0x6a5038]],
    people: [
      { name: 'Night guard Emeka', at: [9, -5], color: 0x262a40, lines: ['Closing in ten. Ten minutes, I mean. Take your time.', 'The emerald in the case by the stairs is insured for more than this building.', 'Someone asked me last week what time the alarms reset. I didn’t like his face.'] },
    ],
    things: [
      { kind: 'note', name: 'The first bridge', at: [-6, 0], lines: ['Plaque: Fourteen years to build. Twenty-seven men lost. Opened to a crowd of a hundred and fifty thousand.'] },
      { kind: 'note', name: 'The Harbour Emerald', at: [0, 0], lines: ['Plaque: Brought ashore in 1911 and never once sold. On loan from a family who will not give their name.'] },
      { kind: 'note', name: 'Street signs, 1890–1970', at: [6, 0], lines: ['Plaque: Every name on these signs was somebody’s. The city kept them when it changed them.'] },
    ],
  },
  records: {
    props: [[-4.5, 0, 1.2, 1, 6, 0x4a2a1a], [0, 0, 1.2, 1, 6, 0x4a2a1a], [4.5, 3.5, 2, 2.2, 2, 0x2a1a10]],
    people: [
      { name: 'Ines at the till', at: [3, -3], color: 0xf2a83a, lines: ['Everything in the back crate is a dollar. Everything in the front crate is a lie.', 'The booth’s free. Put something on.'] },
    ],
    things: [{ kind: 'booth', name: 'Listening booth', at: [4.5, 2.2] }],
  },
}

const css = `
body.indoors :is(.ink-street,.ink-places,.ink-route,.ink-city){visibility:hidden}
.ink-inside{position:fixed;inset:0;z-index:35;pointer-events:none;font:500 15px/1.35 'Barlow',sans-serif;color:var(--paper,#ffedcf)}
.ink-inside[hidden]{display:none}
.ink-inside .title{position:absolute;left:50%;top:clamp(14px,3vh,30px);transform:translateX(-50%);text-align:center;
  font:italic 800 clamp(24px,3.2vw,40px)/.95 'Barlow Condensed',sans-serif;text-transform:uppercase;
  text-shadow:-2px 1.5px var(--misprint,#ff5367),0 2px 8px #0008}
.ink-inside .title small{display:block;font:600 13px 'Barlow',sans-serif;text-transform:none;letter-spacing:.02em;opacity:.8;text-shadow:0 1px 4px #000a}
.ink-inside .tag{position:absolute;left:0;top:0;transform:translate(-50%,-100%);padding:2px 8px;white-space:nowrap;
  background:#161328d0;font:italic 800 14px 'Barlow Condensed',sans-serif;text-transform:uppercase;letter-spacing:.03em}
.ink-inside .tag.thing{color:var(--sun,#ffbd75)}
.ink-inside .say{position:absolute;left:50%;bottom:clamp(84px,16vh,150px);transform:translateX(-50%);max-width:min(640px,86vw);
  padding:10px 16px;background:#161328e8;border-left:4px solid var(--sun,#ffbd75);text-align:left}
.ink-inside .say[hidden]{display:none}
.ink-inside .say b{display:block;color:var(--sun,#ffbd75);font:italic 800 14px 'Barlow Condensed',sans-serif;text-transform:uppercase}
.ink-inside .prompt{position:absolute;left:50%;bottom:clamp(40px,8vh,80px);transform:translateX(-50%);padding:5px 12px;
  background:var(--paper,#ffedcf);color:var(--ink,#221c2d);font:italic 800 15px 'Barlow Condensed',sans-serif;text-transform:uppercase}
.ink-inside .prompt[hidden]{display:none}
.ink-inside .keys{position:absolute;right:14px;bottom:12px;font-size:12px;opacity:.75;text-align:right}
.ink-inside .dot{position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px;border-radius:50%;background:var(--paper,#ffedcf);opacity:.7}
`

export function createInterior({ renderer, read, onLeave, tune = null }) {
  const style = document.createElement('style'); style.textContent = css; document.head.append(style)
  const hud = document.createElement('div')
  hud.className = 'ink-inside'; hud.hidden = true
  hud.innerHTML = `<div class="title"></div><div class="dot"></div><div class="tags"></div>
    <div class="say" hidden></div><div class="prompt" hidden></div>
    <div class="keys">WASD or stick: walk · A/D or drag: turn · E or Ⓐ: talk / use · Esc, Menu or the door: leave</div>`
  document.body.append(hud)
  const q = s => hud.querySelector(s)
  const title = q('.title'), tags = q('.tags'), say = q('.say'), prompt = q('.prompt')

  const camera = new T.PerspectiveCamera(70, 1, .05, 200)
  let scene = null, room = null, place = null, open = false, frame = 0, last = 0
  let yaw = 0, spot = new T.Vector3(), solids = [], spots = [], people = [], sayUntil = 0, game = null

  function box(w, h, d, color, x, y, z, side = T.FrontSide) {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshLambertMaterial({ color, side }))
    m.position.set(x, y, z); scene.add(m); return m
  }
  function figure(p) {
    const g = new T.Group()
    const body = new T.Mesh(new T.CylinderGeometry(.24, .3, 1.15, 10), new T.MeshLambertMaterial({ color: p.color }))
    body.position.y = .95
    const legs = new T.Mesh(new T.CylinderGeometry(.22, .2, .5, 8), new T.MeshLambertMaterial({ color: 0x2a2633 }))
    legs.position.y = .25
    const head = new T.Mesh(new T.SphereGeometry(.2, 14, 10), new T.MeshLambertMaterial({ color: 0xc98a62 }))
    head.position.y = 1.72
    g.add(body, legs, head)
    g.position.set(p.at[0], 0, p.at[1])
    scene.add(g)
    return g
  }

  function build(pl) {
    const r = pl.room, inside = INSIDE[pl.id]
    scene = new T.Scene()
    scene.background = new T.Color(r.wall).multiplyScalar(.4)
    scene.add(new T.HemisphereLight(r.light, 0x2a2230, 1.6))
    const lamp = new T.PointLight(r.light, 30, r.w*1.4); lamp.position.set(0, r.h-.4, 0); scene.add(lamp)
    // Floor, walls and ceiling: a box seen from inside.
    room = box(r.w, r.h, r.d, r.wall, 0, r.h/2, 0, T.BackSide)
    box(r.w, .02, r.d, r.floor, 0, .01, 0)
    // A trim band round the walls and the door, lit, on the near wall.
    for (const [w, d, x, z] of [[r.w, .05, 0, r.d/2-.03], [r.w, .05, 0, -r.d/2+.03], [.05, r.d, r.w/2-.03, 0], [.05, r.d, -r.w/2+.03, 0]])
      box(w, .3, d, r.trim, x, 1.1, z)
    const door = box(1.6, 2.4, .08, 0xfff3d6, 0, 1.2, -r.d/2+.05)
    door.material = new T.MeshBasicMaterial({ color: 0xfff3d6 })
    // Ceiling lamps.
    for (let x = -r.w/2+3; x < r.w/2-2; x += 5) box(1.2, .08, 1.2, 0xffffff, x, r.h-.05, 0).material = new T.MeshBasicMaterial({ color: r.light })
    solids = []
    for (const [x, z, w, h, d, c, pass] of inside.props) {
      box(w, h, d, c, x, h/2, z)
      if (!pass) solids.push({ x, z, w: w/2+.3, d: d/2+.3 })
    }
    people = inside.people.map(p => ({ ...p, mesh: figure(p), said: 0 }))
    spots = [
      ...people.map(p => ({ who: p, x: p.at[0], z: p.at[1], name: p.name, verb: 'Talk to' })),
      ...inside.things.map(t => {
        box(.5, .5, .5, r.trim, t.at[0], 1.4, t.at[1]).material = new T.MeshBasicMaterial({ color: r.trim, transparent: true, opacity: .0 })
        return { thing: t, x: t.at[0], z: t.at[1], name: t.name, verb: t.kind === 'bag' ? 'Hit' : t.kind === 'react' ? 'Play' : t.kind === 'booth' ? 'Put on' : 'Look at' }
      }),
    ]
    // The heavy bag and the cabinet screen get bodies of their own.
    for (const t of inside.things) {
      if (t.kind === 'bag') {
        const bag = new T.Mesh(new T.CylinderGeometry(.3, .3, 1.15, 16), new T.MeshLambertMaterial({ color: 0x8a2a20 }))
        bag.position.set(t.at[0], 1.25, t.at[1]); scene.add(bag)
        box(.04, r.h-1.8, .04, 0x222222, t.at[0], 1.8+(r.h-1.8)/2, t.at[1])
        solids.push({ x: t.at[0], z: t.at[1], w: .55, d: .55 })
      }
    }
    tags.replaceChildren(...spots.map(s => { const e = document.createElement('div'); e.className = 'tag'+(s.thing ? ' thing' : ''); e.textContent = s.name; s.el = e; return e }))
  }

  // What a thing does when used. Mini-games keep their state on `play`.
  let play = null
  function use(s, t) {
    const th = s.thing
    if (s.who) {
      const p = s.who
      line(p.name, p.lines[p.said++ % p.lines.length], t)
      return
    }
    const kind = th.kind
    if (kind === 'bag') {
      if (!play || play.kind !== 'bag') { play = { kind: 'bag', until: t+10, hits: 0 }; line('Heavy bag', 'Ten seconds. Go! Mash E.', t, 1.2) }
      if (play.kind === 'bag' && t < play.until) { play.hits++; line('Heavy bag', play.hits+' hits · '+(play.until-t).toFixed(1)+' s', t, 1) }
      return
    }
    if (kind === 'react') {
      if (!play || play.kind !== 'react') { play = { kind: 'react', go: t+1+Math.random()*2.2 }; line('Reflex cabinet', 'Wait for GREEN, then press E…', t, 4); return }
      if (t < play.go) { line('Reflex cabinet', 'Too soon! Press E to try again.', t); play = null; return }
      const ms = Math.round((t-play.go)*1000), b = best().react
      if (!b || ms < b) keep('react', ms)
      line('Reflex cabinet', ms+' ms. '+(!b || ms < b ? 'New best!' : 'Best: '+b+' ms.')+' Wren whistles.', t)
      play = null
      return
    }
    if (kind === 'board') { line('Most wanted', CREWS.join(' · '), t, 7); return }
    if (kind === 'booth') {
      const s2 = tune?.()
      line('Listening booth', s2 ? 'Now playing: '+(s2.name ?? 'the score')+(s2.by ? ' — '+s2.by : '') : 'The speaker crackles. Turn the sound on to listen.', t)
      return
    }
    line(th.name, th.lines[(th.said = (th.said ?? -1)+1) % th.lines.length], t, 5)
  }
  function line(who, text, t, hold) {
    say.hidden = false
    say.replaceChildren(Object.assign(document.createElement('b'), { textContent: who }), text)
    sayUntil = t+(hold ?? Math.min(6, 2.4+text.length*.045))
  }

  function loop(now) {
    if (!open) return
    frame = requestAnimationFrame(loop)
    const t = now*.001, dt = Math.min(.05, last ? t-last : 0); last = t
    const { input, look } = read(dt)
    const r = place.room
    // Turn by drag, and by A/D; walk on the stick's forward axis.
    yaw += (look?.dx ?? 0)*.005 + (input.x || 0)*2.2*dt
    const speed = input.run ? 5.2 : 3
    const fwd = input.y || 0
    let nx = spot.x - Math.sin(yaw)*fwd*speed*dt, nz = spot.z + Math.cos(yaw)*fwd*speed*dt
    nx = Math.max(-r.w/2+.45, Math.min(r.w/2-.45, nx))
    nz = Math.max(-r.d/2+.45, Math.min(r.d/2-.45, nz))
    for (const s of solids) {
      const dx = nx-s.x, dz = nz-s.z
      if (Math.abs(dx) < s.w && Math.abs(dz) < s.d) {
        if (s.w-Math.abs(dx) < s.d-Math.abs(dz)) nx = s.x+Math.sign(dx || 1)*s.w
        else nz = s.z+Math.sign(dz || 1)*s.d
      }
    }
    for (const p of people) {
      const dx = nx-p.at[0], dz = nz-p.at[1], d = Math.hypot(dx, dz)
      if (d < .6) { nx = p.at[0]+dx/(d || 1)*.6; nz = p.at[1]+dz/(d || 1)*.6 }
    }
    spot.set(nx, 0, nz)
    // Leaving: walk back into the door, or Esc.
    if (nz < -r.d/2+.9 && Math.abs(nx) < 1.1 && fwd > .2 && Math.cos(yaw) < -.5) return leave()
    camera.position.set(spot.x, 1.62, spot.z)
    camera.lookAt(spot.x-Math.sin(yaw), 1.55, spot.z+Math.cos(yaw))
    // People turn to face you when you are close, and breathe.
    for (const p of people) {
      const dx = spot.x-p.at[0], dz = spot.z-p.at[1]
      if (Math.hypot(dx, dz) < 4) p.mesh.rotation.y = Math.atan2(dx, dz)
      p.mesh.position.y = Math.sin(t*1.7+p.at[0])*.015
    }
    // The nearest thing in front, to talk to or use.
    let near = null, nd = 2.4
    for (const s of spots) {
      const dx = s.x-spot.x, dz = s.z-spot.z, d = Math.hypot(dx, dz)
      const ahead = (-Math.sin(yaw)*dx+Math.cos(yaw)*dz)/(d || 1)
      if (d < nd && ahead > .35) { nd = d; near = s }
    }
    prompt.hidden = !near
    if (near) prompt.textContent = 'E · '+near.verb+' '+near.name
    if (near && (input.gripDown || input.jumpDown)) use(near, t)
    // Cabinet light and the bag's bell.
    if (play?.kind === 'react' && t >= play.go && !play.shown) { play.shown = true; line('Reflex cabinet', 'GREEN! Press E!', t, 3) }
    if (play?.kind === 'bag' && t >= play.until) {
      const b = best().bag ?? 0
      if (play.hits > b) keep('bag', play.hits)
      line('Coach Mabry', play.hits+' clean hits. '+(play.hits > b ? 'Best I’ve seen from you.' : 'Your best is '+b+'. Again.'), t, 4)
      play = null
    }
    if (t > sayUntil) say.hidden = true
    // Name tags over people and things.
    const size = renderer.getSize(new T.Vector2())
    camera.aspect = size.x/size.y; camera.updateProjectionMatrix()
    for (const s of spots) {
      const v = new T.Vector3(s.x, s.who ? 2.15 : 1.9, s.z).project(camera)
      const show = v.z < 1 && Math.hypot(s.x-spot.x, s.z-spot.z) < 12
      s.el.style.display = show ? '' : 'none'
      if (show) s.el.style.transform = `translate(${(v.x*.5+.5)*innerWidth}px,${(-v.y*.5+.5)*innerHeight}px) translate(-50%,-100%)`
    }
    renderer.setRenderTarget(null)
    renderer.render(scene, camera)
  }

  function enter(pl, t0 = performance.now()) {
    if (open) return
    place = pl; build(pl)
    title.innerHTML = ''
    title.append(pl.name, Object.assign(document.createElement('small'), { textContent: pl.blurb }))
    spot.set(0, 0, -pl.room.d/2+1.6); yaw = 0; last = 0; play = null; sayUntil = 0; say.hidden = true
    open = true; hud.hidden = false
    frame = requestAnimationFrame(loop)
  }
  function leave() {
    if (!open) return
    open = false; hud.hidden = true
    cancelAnimationFrame(frame)
    scene?.traverse(o => { o.geometry?.dispose?.(); o.material?.dispose?.() })
    scene = null
    onLeave?.(place)
  }
  return { enter, leave, get open() { return open }, get place() { return place } }
}
