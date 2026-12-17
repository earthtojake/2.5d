import * as T from 'three'
import { paint, surface } from './kit.js'

// Every place's room (places.js names them; interior.js walks them): who is
// there, what there is to look at or use, and how the room is built.
// Rooms are laid out in metres from the middle of the floor, the door on
// the near wall (-z) at x = 0, the far wall at +z.
//
// A person is { name, at: [x, z], look (folk.js), yaw (which way they face;
// 0 is +z, toward the far wall), lines, and how they stand: work, fold,
// sit, y (standing on something) or route (a round they walk) }.
// A thing is { kind, name, at, lines }.

const FAR = 0, NEAR = Math.PI, LEFT = -Math.PI/2, RIGHT = Math.PI/2
const brass = () => paint(0xc8a24a, { metal: .9, rough: .3 })
const steel = () => paint(0xb8bec6, { metal: .85, rough: .3 })
const black = () => paint(0x16161a, { rough: .5 })

const SKIN = [0x8a5a3c, 0xc98a62, 0xe8b896, 0x5a3a28, 0xa86e4a, 0xf0c8a8]

export const INSIDE = {
  bank: {
    people: [
      { name: 'Teller Abiola', at: [-3, 4.2], yaw: NEAR, work: true,
        look: { skin: SKIN[0], hair: 0x111111, style: 'bun', top: 0x2e4a7a, wear: ['badge'] },
        lines: ['Next, please. Oh. You’re not here to open an account, are you.', 'The vault runs on a time lock. Opens at nine, shuts at five, and nobody gets in between.', 'Mr. Halloran says we’ve never been robbed. Mr. Halloran says a lot of things.'] },
      { name: 'Guard Pruitt', at: [7.6, -4.5], yaw: LEFT, fold: true,
        look: { skin: SKIN[2], hair: 0xd8d8d8, style: 'cap', capColor: 0x1e2633, top: 0x26303a, bottom: 0x1e2633, wear: ['badge', 'tie'], build: 1.12 },
        lines: ['Thirty-one years on this door.', 'If anyone ever tries the vault, they’ll come through the roof. Mark my words.'] },
      { name: 'Mr. Delacroix', at: [2.5, 1.9], yaw: FAR,
        look: { skin: SKIN[3], hair: 0x222222, style: 'short', top: 0x4a3a2a, bottom: 0x2a2420, wear: ['hat', 'glasses'], hatColor: 0x2a2018 },
        lines: ['Forty minutes in this line. Forty. For a roll of quarters.', 'Don’t mind me. I’m only depositing my life savings, very slowly.'] },
    ],
    things: [{ kind: 'note', name: 'Vault door', at: [0, 6.6], lines: ['A wheel the size of a tractor tyre. TIME LOCK ENGAGED.', 'The steel is a foot thick. Fifty years of fingerprints on the wheel.'] }],
    build(k, r) {
      const marble = paint(0, { map: surface('marble', 0xe8e2d6, 0x9a8e80, r.w/3), rough: .25 })
      k.shell(r, { floor: marble, walls: paint(0, { map: surface('paper', 0xd8c8a8, 0xb89a6a, 3), rough: .9 }),
        ceiling: paint(0xf4ecd8, { rough: .9 }), wainscot: paint(0, { map: surface('wood', 0x6a3e22, 0x3a2010, 2), rough: .5 }) })
      // Coffered ceiling.
      for (let x = -9; x <= 9; x += 3) k.box(.25, .35, r.d, paint(0xe8dcc0), x, r.h-.17, 0, { cast: false })
      for (let z = -6; z <= 6; z += 3) k.box(r.w, .35, .25, paint(0xe8dcc0), 0, r.h-.17, z, { cast: false })
      const stone = paint(0, { map: surface('marble', 0xf2ede4, 0xb0a290, 1), rough: .3 })
      for (const x of [-6, 6]) for (const z of [-3.5, 1]) k.column(x, z, r.h, stone, .38)
      // The teller counter, marble on wood, brass bars over it, a window each.
      k.counter(0, 3, 14, 1.1, 1.15, paint(0, { map: surface('wood', 0x5a3018, 0x2a1408, 2), rough: .5 }), marble)
      const bars = brass()
      for (let x = -6.9; x <= 6.9; x += .14) {
        if ([-3, 0, 3].some(w => Math.abs(x-w) < .55)) continue
        k.cyl(.012, .012, 1, bars, x, 1.7, 2.6, { seg: 6, cast: false })
      }
      k.box(14, .08, .1, bars, 0, 2.22, 2.6)
      for (const w of [-3, 0, 3]) {
        k.sign('WINDOW '+(w/3+2), w, 2.42, 2.6, .9, .22, NEAR, { fg: 0x2a1a0a, bg: 0xd8b24a, glow: .4, font: '700 54px Barlow,sans-serif' })
        k.box(.35, .02, .25, paint(0xf2efe6), w-.2, 1.19, 3, { cast: false })
      }
      // The vault, round and polished, in a frame of steel.
      const v = steel()
      k.box(4.6, 4.4, .4, paint(0x4a4a50, { metal: .7, rough: .4 }), 0, 2.2, 7.8)
      const door = new T.Mesh(new T.CylinderGeometry(1.9, 1.9, .5, 48), v); door.rotation.x = Math.PI/2; door.position.set(0, 2.15, 7.5); door.castShadow = true; k.scene.add(door)
      const ring = new T.Mesh(new T.TorusGeometry(1.6, .06, 10, 48), brass()); ring.position.set(0, 2.15, 7.24); k.scene.add(ring)
      const wheel = new T.Group(); wheel.position.set(0, 2.15, 7.12); k.scene.add(wheel)
      wheel.add(new T.Mesh(new T.TorusGeometry(.6, .05, 10, 32), brass()))
      for (let i = 0; i < 3; i++) { const s = new T.Mesh(new T.BoxGeometry(1.3, .07, .07), brass()); s.rotation.z = i*Math.PI/3; wheel.add(s) }
      wheel.add(new T.Mesh(new T.CylinderGeometry(.16, .16, .14, 20), brass()).rotateX(Math.PI/2))
      for (let i = 0; i < 12; i++) { const a = i/12*Math.PI*2; k.cyl(.07, .07, .08, brass(), Math.cos(a)*1.75, 2.15+Math.sin(a)*1.75, 7.23).rotation.x = Math.PI/2 }
      k.block(0, 7.4, 4.6, 1, 4.4)
      k.sign('HALLORAN & VEY · EST. 1902', 0, 5.4, 7.97, 6, .6, NEAR, { fg: 0xd8b24a, bg: 0x1a1410, glow: .8 })
      // A clock over the door, benches, a rug, plants and paintings.
      const clock = new T.Mesh(new T.CylinderGeometry(.5, .5, .08, 32), paint(0xf6f0e2)); clock.rotation.x = Math.PI/2; clock.position.set(0, 4.2, -7.95); k.scene.add(clock)
      for (const a of [0, 1.9]) { const h = k.box(.03, .38, .02, black(), 0, 4.2, -7.9, { cast: false }); h.rotation.z = a; h.geometry = new T.BoxGeometry(1, 1, 1).translate(0, .4, 0) }
      for (const x of [-8.8, 8.8]) {
        k.box(.9, .45, 3.6, paint(0, { map: surface('wood', 0x5a3018, 0x2a1408, 1), rough: .5 }), x, .225, -2, { solid: true })
        k.box(.12, .6, 3.6, paint(0x5a3018, { rough: .5 }), x+Math.sign(x)*.4, .7, -2)
      }
      k.rug(0, -2.5, 3, 9, 0x7a1e22, 0xd8b24a)
      for (const [x, z] of [[-10, 7], [10, 7], [-10, -7], [10, -7]]) k.plant(x, z, 1.4)
      k.picture(-10.97, 3.6, 4, 2.4, 1.6, 0x3a5a7a, RIGHT)
      k.picture(10.97, 3.6, 4, 2.4, 1.6, 0x7a5a3a, LEFT)
      k.picture(-10.97, 3.6, -3, 1.6, 2.2, 0x5a3a4a, RIGHT)
      for (const x of [-5, 0, 5]) k.pendant(x, -1, r.h, 0xffd9a0, { drop: 2, shade: 0xc8a24a, power: 22, range: 14 })
      k.lamp(0, 4, 5.5, 0xffe2b0, 16, 10)
    },
  },

  diner: {
    people: [
      { name: 'Dolores', at: [1.5, 3.4], yaw: NEAR, work: true,
        look: { skin: SKIN[2], hair: 0xc87a3a, style: 'bun', top: 0xd9a441, bottom: 0x2a2633, wear: ['apron'], apron: 0xffffff },
        lines: ['Sit anywhere, hon. Coffee’s fresh, as of Tuesday.', 'You look like you fell off a building. Twice.', 'The kid at table four says he saw you on the news.'] },
      { name: 'Cabbie Lou', at: [-6.9, -.65], yaw: FAR, sit: true,
        look: { skin: SKIN[4], hair: 0x555555, style: 'cap', capColor: 0x5a5a3a, top: 0x5a5a3a, bottom: 0x3a3a30, build: 1.15 },
        lines: ['Forty years driving this city. Never seen traffic like a guy on a rope.', 'Somebody’s been casing the savings bank on the avenue. I see the same van every night.'] },
      { name: 'Kid at table four', at: [5.25, -1.95], yaw: RIGHT, sit: true,
        look: { skin: SKIN[1], hair: 0x3a2010, style: 'short', top: 0x3a8a4a, bottom: 0x3a4a6a, height: .82 },
        lines: ['It’s you! It’s really you! Can you do the thing? The rope thing?', 'My mom says I can’t have a rope.'] },
    ],
    things: [
      { kind: 'pie', name: 'Counter', at: [3.5, 1.9], lines: ['Dolores slides over a slice of cherry pie. On the house.', 'Coffee, black, in a mug older than you are.'] },
      { kind: 'note', name: 'Corner booth', at: [-5.6, 3.2], lines: ['A booth with a view of the door and the street.'] },
      { kind: 'note', name: 'Jukebox', at: [6.7, -3.6], lines: ['B7: “Moonlight on the Avenue”. Somebody plays it every night at two.'] },
    ],
    build(k, r) {
      k.shell(r, { floor: paint(0, { map: surface('tile', 0xf2ede4, 0x1a1a1a, r.w/2), rough: .35 }),
        walls: paint(0, { map: surface('plaster', 0x3a8a86, 0, 2), rough: .8 }), wainscot: paint(0xe9e0cf, { rough: .5 }) })
      // A chrome strip all round at the dado.
      for (const [len, x, z, yaw] of [[r.w, 0, r.d/2-.03, 0], [r.w, 0, -r.d/2+.03, 0], [r.d, r.w/2-.03, 0, RIGHT], [r.d, -r.w/2+.03, 0, RIGHT]])
        k.box(len, .06, .03, steel(), x, 1.1, z, { yaw, cast: false })
      // The counter and its stools.
      k.counter(0, 2.2, 10, .8, 1.05, paint(0xe0423c, { rough: .4 }), paint(0, { map: surface('marble', 0xf2efe6, 0xc8c0b0, 2), rough: .2 }))
      k.box(10, .05, .02, steel(), 0, .9, 1.79, { cast: false })
      for (let x = -4.2; x <= 4.2; x += 1.2) k.stool(x, 1.25)
      // The back bar: pie case, coffee urns, shelves, the menu board.
      k.counter(0, 4.6, 10, .7, .95, paint(0xcfd3d6, { metal: .5, rough: .4 }), steel())
      const glass = new T.MeshPhysicalMaterial({ color: 0xffffff, transmission: .9, roughness: .05, thickness: .1, transparent: true, opacity: .35 })
      k.box(1.6, .6, .6, glass, 3.5, 1.25, 4.6, { cast: false })
      for (let i = 0; i < 3; i++) k.cyl(.22, .22, .06, paint(0xa82a2a, { rough: .6 }), 3+i*.5, 1.0, 4.6)
      for (const x of [-3.5, -2.8]) { k.cyl(.2, .2, .7, steel(), x, 1.3, 4.6); k.cyl(.04, .04, .2, black(), x, 1.75, 4.6) }
      for (const y of [2.1, 2.7]) k.box(6, .04, .3, paint(0xcfd3d6, { metal: .5 }), -1, y, 4.85)
      for (let i = 0; i < 9; i++) k.cyl(.05, .04, .12, paint([0xf2efe6, 0x3a6aa8, 0xd8a441][i%3]), -3.6+i*.6, 2.18, 4.85)
      k.sign('THE NIGHT OWL', 0, 3.3, 4.97, 5, .9, NEAR, { fg: 0xff5a6a, bg: 0x101018, glow: 2.2 })
      k.sign('PIE · COFFEE · ALL NIGHT', 3.8, 2.6, 4.97, 2.4, .5, NEAR, { fg: 0xfff3d6, bg: 0x1e5a58, glow: .8, font: 'italic 800 50px "Barlow Condensed",sans-serif' })
      // Booths down the left wall, a window over each.
      const seat = paint(0xc82a2a, { rough: .45 }), table = paint(0, { map: surface('marble', 0xe8e2d6, 0xb0a290, 1), rough: .2 })
      for (const z of [-2.6, .4, 3.4]) {
        for (const s of [-1, 1]) {
          k.box(1.7, .45, .55, seat, -6.9, .225, z+s*1.05, { solid: true, pad: .1 })
          k.box(1.7, .8, .18, seat, -6.9, .85, z+s*1.3)
        }
        k.table(-6.9, z, 1.4, .8, 0, .76, { top: table })
        k.window(-7.97, 2, z, 1.8, 1.3, RIGHT, 0x2a3a6a)
        k.cyl(.05, .05, .14, paint(0xd8d8d8), -6.7, .86, z)
      }
      // Two tables on the right, the jukebox, windows either side of the door.
      for (const [x, z] of [[6, -1.95], [6, 1.2]]) {
        k.table(x, z, 1, 1, 0, .76, { top: table })
        k.chair(x-.75, z, RIGHT, 0xc82a2a); k.chair(x+.75, z, LEFT, 0xc82a2a)
      }
      k.box(1, 1.6, .7, paint(0xd8a441, { metal: .6, rough: .3 }), 6.9, .8, -3.6, { solid: true })
      k.box(.7, .5, .02, paint(0xff8a3a, { glow: 2 }), 6.55, 1.25, -3.6, { yaw: LEFT, cast: false })
      for (const x of [-4.5, 4.5]) k.window(x, 2, -4.97, 3, 1.6, 0, 0x3a2a5a)
      k.sign('OPEN', 4.5, 2.95, -4.9, .8, .3, 0, { fg: 0xff4a6a, bg: 0x101018, glow: 2.5 })
      for (let x = -5; x <= 5; x += 2.5) k.pendant(x, 2.2, r.h, 0xfff0d0, { drop: .7, shade: 0xe0423c, power: 8, range: 6 })
      for (const z of [-2.6, .4, 3.4]) k.pendant(-6.9, z, r.h, 0xffe2b0, { drop: .9, shade: 0x1e5a58, power: 6, range: 5 })
      k.lamp(0, 3.5, -2, 0xfff0d0, 14, 12)
    },
  },

  gym: {
    people: [
      { name: 'Coach Mabry', at: [-5, 1], yaw: RIGHT, fold: true,
        look: { skin: SKIN[3], hair: 0xbbbbbb, style: 'bald', top: 0x7a2a2a, bottom: 0x2a2a2a, build: 1.18 },
        lines: ['Hands up. Chin down. You swing like you’ve got a rope to catch you.', 'Hit the heavy bag. Ten seconds. Let’s see what you’ve got.', 'Fight night’s coming. Somebody’s fixing the bouts, and I want to know who.'] },
      { name: 'Danny Ruiz', at: [3, 3.5], yaw: NEAR, y: .62, work: true,
        look: { skin: SKIN[4], hair: 0x111111, style: 'short', top: 0xd0d0d0, bottom: 0x1a3a8a, wear: ['gloves'], build: 1.05 },
        lines: ['Not now. I’m working.', 'Two rounds. That’s all anybody ever wants from me.'] },
      { name: 'Rosa', at: [-6, 5.4], yaw: NEAR, sit: true,
        look: { skin: SKIN[5], hair: 0x5a3018, style: 'long', top: 0x2a8a6a, bottom: 0x1a1a1a },
        lines: ['Five more reps. Then five more. Then I’m going home.'] },
    ],
    things: [{ kind: 'bag', name: 'Heavy bag', at: [-4, -3] }],
    build(k, r) {
      k.shell(r, { floor: paint(0, { map: surface('wood', 0x9a7450, 0x5a3a20, r.w/3), rough: .55 }),
        walls: paint(0, { map: surface('brick', 0x7a3a2a, 0x3a2a22, 3), rough: .9 }), ceiling: paint(0x3a3a3a, { rough: .9 }) })
      // The ring: a raised canvas, posts and three ropes a side.
      k.box(6, .6, 6, paint(0x2a4f8a, { rough: .8 }), 3, .3, 3, { solid: true, pad: .05 })
      k.box(5.8, .02, 5.8, paint(0xd8d0c0, { rough: .95 }), 3, .61, 3, { cast: false })
      const rope = [paint(0xd94b3d), paint(0xf2efe6), paint(0x2a4f8a)]
      for (const [px, pz] of [[0, 0], [6, 0], [0, 6], [6, 6]]) k.cyl(.07, .07, 1.5, paint(0xb8bcc2, { metal: .8 }), px, 1.3, pz)
      for (let i = 0; i < 3; i++) {
        const y = .95+i*.35
        k.box(6, .04, .04, rope[i], 3, y, 0, { cast: false }); k.box(6, .04, .04, rope[i], 3, y, 6, { cast: false })
        k.box(.04, .04, 6, rope[i], 0, y, 3, { cast: false }); k.box(.04, .04, 6, rope[i], 6, y, 3, { cast: false })
      }
      // Steps up to the ring.
      k.box(1, .3, .6, paint(0x3a3a3a), 1, .15, -.4, { solid: true, pad: .05 })
      // The heavy bag on its chain, a speed bag, a bench and weights.
      k.cyl(.02, .02, r.h-1.85, paint(0x888888, { metal: .9 }), -4, 1.85+(r.h-1.85)/2, -3, { cast: false })
      k.box(.9, 1.2, .5, paint(0x1a1a1a), -8.7, .6, -5, { solid: true })
      k.cyl(.12, .12, .03, paint(0x5a5a5a, { metal: .7 }), -7.5, 1.9, -5.5)
      k.box(.5, .4, 1.4, black(), -6, .2, 5.4, { solid: true, pad: .1 })
      for (const z of [-1, 0, 1]) for (const s of [-1, 1]) k.cyl(.18, .18, .06, paint(0x111111), -8.6, .2+(z+1)*.25, 3+s*.3)
      // Lockers, a mirror wall, banners and posters.
      for (let i = 0; i < 6; i++) {
        k.box(.6, 1.9, .5, paint(0x5a6a72, { metal: .6, rough: .4 }), -6.3+i*.62, .95, 6.72, { solid: true, pad: .1 })
        k.box(.3, .02, .01, black(), -6.3+i*.62, 1.6, 6.46, { cast: false })
      }
      k.box(.03, 2, 6, paint(0xb8c4cc, { metal: .35, rough: .15 }), 8.95, 1.6, -2, { cast: false })
      k.sign('BRASS KNUCKLE BOXING CLUB', 0, 3.8, 6.96, 8, .9, NEAR, { fg: 0xd94b3d, bg: 0x1a1414, glow: .9 })
      k.picture(-8.97, 2.6, 1, 1.1, 1.6, 0xd9a441, RIGHT)
      k.picture(-8.97, 2.6, -1.5, 1.1, 1.6, 0x3a6aa8, RIGHT)
      for (const [x, z] of [[-4, -3], [3, 3], [-4, 4], [5, -4]]) k.pendant(x, z, r.h, 0xffd9a8, { drop: 1.2, shade: 0x2a2a2a, power: 16, range: 9 })
    },
  },

  arcade: {
    people: [
      { name: 'Token', at: [0, 4.4], yaw: NEAR, work: true,
        look: { skin: SKIN[1], hair: 0x4fd1ff, style: 'short', top: 0x1a1a2a, bottom: 0x2a2a3a, wear: ['glasses'] },
        lines: ['Tokens are a dollar. The claw machine is rigged. You didn’t hear it from me.', 'High score on Comet Run has been the same initials since 1994.'] },
      { name: 'Wren', at: [4.6, -.4], yaw: RIGHT,
        look: { skin: SKIN[5], hair: 0xff7a3a, style: 'long', top: 0xff7a3a, bottom: 0x2a2a3a },
        lines: ['Bet you can’t beat my reaction time on the cabinet by the door.'] },
      { name: 'Marcus', at: [-5.6, 0], yaw: LEFT, work: true,
        look: { skin: SKIN[0], hair: 0x111111, style: 'cap', capColor: 0xd8a441, top: 0x3a3a8a, bottom: 0x2a2a2a, height: .9 },
        lines: ['Shh. Shh. Level nine. Don’t talk to me.', 'AW, COME ON.'] },
    ],
    things: [
      { kind: 'react', name: 'Reflex cabinet', at: [5.9, 2] },
      { kind: 'note', name: 'Comet Run', at: [-5.9, 2], lines: ['HIGH SCORE  1  V.E.X.  9,999,990', 'Every other name on the board has changed. That one hasn’t moved in thirty years.'] },
    ],
    build(k, r) {
      k.shell(r, { floor: paint(0, { map: surface('carpet', 0x241a3e, 0xff4fd8, r.w/4), rough: 1 }),
        walls: paint(0x1c1430, { rough: .9 }), ceiling: paint(0x100c1c), skirting: paint(0xff4fd8, { glow: 1.2 }) })
      const bodies = [0x3b2d7a, 0x7a2d6a, 0x2d6a7a, 0x7a5a2d, 0x2d7a4a, 0x8a2a2a]
      const cab = (x, z, yaw, i, name) => {
        const c = Math.cos(yaw), s = Math.sin(yaw), at = (a, b) => [x+a*s+b*c, z+a*c-b*s]
        k.box(.8, 1.9, .8, paint(bodies[i%bodies.length], { rough: .4 }), x, .95, z, { yaw, solid: true, pad: .15 })
        const [sx, sz] = at(.42, 0)
        const screen = k.box(.6, .48, .02, new T.MeshStandardMaterial({ color: 0x000000, emissive: [0x4fd1ff, 0xff4fd8, 0x7aff6a, 0xffd94f][i%4], emissiveIntensity: 1.8 }), sx, 1.45, sz, { yaw, cast: false })
        screen.rotation.x = 0
        const [px, pz] = at(.5, 0)
        k.box(.78, .08, .3, paint(0x111111), px, 1.02, pz, { yaw })
        const [mx, mz] = at(.415, 0)
        k.sign(name, mx, 1.78, mz, .7, .2, yaw, { fg: 0xfff3d6, bg: bodies[i%bodies.length], glow: 1.6, font: 'italic 800 70px "Barlow Condensed",sans-serif' })
      }
      const names = ['COMET RUN', 'STAR LANE', 'BLOCK DROP', 'NEON 500', 'HEX HUNT', 'TIDE RIDER', 'REFLEX', 'PIN BALL']
      for (let i = 0; i < 4; i++) cab(-6.5, -3+i*1.7, RIGHT, i, names[i === 3 ? 0 : i+1])
      for (let i = 0; i < 4; i++) cab(6.5, -3+i*1.7, LEFT, i+2, names[i === 3 ? 6 : 3+i])
      // The claw machine and the prize counter.
      const glass = new T.MeshPhysicalMaterial({ color: 0xffffff, transmission: .9, roughness: .05, transparent: true, opacity: .25 })
      k.box(1.2, .9, 1.2, paint(0xff4fd8, { rough: .4 }), -2.5, .45, -1, { solid: true })
      k.box(1.2, 1.1, 1.2, glass, -2.5, 1.45, -1, { cast: false })
      for (let i = 0; i < 12; i++) k.ball(.12, paint([0xffd94f, 0x4fd1ff, 0xff7a3a, 0x7aff6a][i%4]), -2.9+(i%4)*.27, 1.05, -1.3+Math.floor(i/4)*.27)
      k.counter(0, 5, 5, .8, 1.05, paint(0x4a3a2a), paint(0xff4fd8, { glow: .4, rough: .3 }))
      for (let i = 0; i < 14; i++) k.ball(.1, paint([0xffd94f, 0x4fd1ff, 0xff7a3a, 0x7aff6a][i%4]), -2+i*.3, 2.2+Math.sin(i)*.1, 5.85)
      k.box(5, .04, .3, paint(0x3a2a4a), 0, 2.05, 5.85)
      k.sign('NEON COMET', 0, 3.2, 5.97, 5, .9, NEAR, { fg: 0xff4fd8, bg: 0x0c0818, glow: 2.6 })
      k.sign('PRIZES', 0, 1.55, 5.42, 1.6, .3, NEAR, { fg: 0x4fd1ff, bg: 0x0c0818, glow: 2 })
      // Neon strips on the ceiling, coloured lights.
      for (const x of [-3, 3]) k.box(.08, .04, r.d-1, paint(x < 0 ? 0xff4fd8 : 0x4fd1ff, { glow: 3 }), x, r.h-.05, 0, { cast: false })
      k.lamp(-4, 3.3, 0, 0xff4fd8, 18, 10); k.lamp(4, 3.3, 0, 0x4fd1ff, 18, 10)
      k.lamp(0, 3.3, 4, 0xb08cff, 12, 8)
    },
  },

  precinct: {
    people: [
      { name: 'Sergeant Okafor', at: [0, 3.6], yaw: NEAR, work: true,
        look: { skin: SKIN[0], hair: 0x111111, style: 'short', top: 0x2d5fa8, bottom: 0x1e2633, wear: ['badge', 'tie'], tieColor: 0x111111, build: 1.1 },
        lines: ['You again. The scanner lights up and twenty minutes later there you are.', 'Off the record: thank you. On the record: stop hanging off our cars.', 'If you want to know who runs what, the board’s by the wall.'] },
      { name: 'Detective Reyes', at: [5.1, 3.2], yaw: RIGHT, sit: true,
        look: { skin: SKIN[4], hair: 0x2a1a12, style: 'short', top: 0xe8e2d6, bottom: 0x3a3a3a, wear: ['tie', 'vest'], vestColor: 0x5a4a3a },
        lines: ['I’ve got eleven open cases and one coffee. Make it quick.', 'The good tips come from the diner. Everybody talks to Dolores.'] },
      { name: 'Officer Walsh', at: [-3, -3], yaw: NEAR, route: [[-3, -3], [3, -3], [3, -1], [-3, -1]],
        look: { skin: SKIN[2], hair: 0xc8a06a, style: 'cap', capColor: 0x1e2633, top: 0x2d5fa8, bottom: 0x1e2633, wear: ['badge'] },
        lines: ['Evening.', 'Keep it moving, pal. Oh. It’s you. Keep it moving anyway.'] },
    ],
    things: [{ kind: 'board', name: 'Most wanted board', at: [-8.4, 3] }],
    build(k, r) {
      k.shell(r, { floor: paint(0, { map: surface('tile', 0xb7b2a6, 0x8a8478, r.w/2), rough: .5 }),
        walls: paint(0, { map: surface('plaster', 0xc8ccc4, 0, 2), rough: .9 }), wainscot: paint(0x3d4a5c, { rough: .6 }) })
      // The front desk, raised, with a rail and a bell.
      k.counter(0, 2.5, 6, 1.1, 1.25, paint(0, { map: surface('wood', 0x4a3a2a, 0x2a1a10, 2), rough: .5 }), paint(0x2a2a2a, { rough: .4 }))
      k.box(6.2, .5, .1, paint(0x4a3a2a), 0, 1.5, 1.9)
      k.cyl(.06, .08, .05, brass(), 1.5, 1.3, 2.2)
      k.sign('9TH PRECINCT', 0, 3.4, 5.97, 5, .8, NEAR, { fg: 0xe8f0ff, bg: 0x2d5fa8, glow: .6 })
      // A flag, a city seal, and the board of crews.
      k.cyl(.03, .03, 2.6, brass(), -2.6, 1.3, 5.5)
      k.box(.9, .6, .02, paint(0x2d5fa8), -2.15, 2.3, 5.5, { cast: false })
      k.box(.03, 2, 3.4, paint(0xa88a5a, { rough: 1 }), -8.97, 2, 3, { cast: false })
      const crew = [0xd94b3d, 0x3aa58e, 0xd8a441, 0x7a5aa8, 0x4fd1ff, 0xff7a3a, 0x8a8a8a, 0x1a1a1a]
      for (let i = 0; i < 8; i++) k.box(.02, .45, .38, paint(crew[i], { rough: .8 }), -8.94, 2.5-Math.floor(i/4)*.8, 1.75+(i%4)*.83, { cast: false })
      // Detectives' desks, files, a water cooler, the holding cell.
      for (const [x, z] of [[6, 3.2], [6, 0]]) {
        k.table(x, z, 1.6, .9, 0x5a4a3a, .76)
        k.box(.5, .35, .05, paint(0x222222), x+.3, .95, z+.2, { cast: false })
        k.box(.48, .32, .02, paint(0x4fd1ff, { glow: .6 }), x+.3, .95, z+.17, { cast: false })
        k.box(.35, .1, .3, paint(0xe8e2d6), x-.3, .83, z, { cast: false })
        k.chair(x-.9, z, RIGHT, 0x2a2a2a)
      }
      for (let i = 0; i < 3; i++) k.box(.6, 1.4, .6, paint(0x6a7480, { metal: .6, rough: .4 }), 8.5, .7, -4.5+i*.65, { solid: true, pad: .1 })
      k.cyl(.17, .17, 1.1, paint(0xe8e8e8), -8.3, .55, -4.5, { solid: true })
      k.cyl(.15, .15, .4, new T.MeshPhysicalMaterial({ color: 0x9ad0ff, transmission: .8, transparent: true, opacity: .6 }), -8.3, 1.3, -4.5)
      for (let z = -1.2; z <= 1.2; z += .15) k.cyl(.015, .015, 3, steel(), -7, 1.5, z+4.2, { seg: 6, cast: false })
      k.block(-7, 4.2, .2, 2.6, 3)
      k.box(3, .5, .4, paint(0x5a4a3a), -6, .25, -4.8, { solid: true })
      // Fluorescent panels.
      for (const x of [-5, 0, 5]) for (const z of [-2.5, 2.5]) {
        k.box(1.2, .04, .4, paint(0xe8f0ff, { glow: 2.5 }), x, r.h-.03, z, { cast: false })
        k.lamp(x, r.h-.3, z, 0xe8f0ff, 7, 7)
      }
    },
  },

  clinic: {
    people: [
      { name: 'Nurse Achterberg', at: [4, -1], yaw: LEFT,
        look: { skin: SKIN[2], hair: 0xd8b06a, style: 'bun', top: 0x3aa58e, bottom: 0x3aa58e, wear: ['scrubs', 'badge'] },
        lines: ['You brought half my patients in this month. Sit. Let me look at that.', 'Mrs. Nguyen asked after you. She says you owe her a visit.', 'Hannah’s arm is healing. She told everyone you caught her phone before it hit the ground.'] },
      { name: 'Tony', at: [-1.5, 2.9], yaw: FAR, sit: true,
        look: { skin: SKIN[1], hair: 0x2a1a12, style: 'short', top: 0x8a6a4a, bottom: 0x2a2a3a },
        lines: ['They took Gina’s bag and you went after them like a train. We won’t forget it.'] },
      { name: 'Mrs. Nguyen', at: [-5, 3.75], yaw: NEAR, sit: true, y: .22,
        look: { skin: SKIN[5], hair: 0xd8d8d8, style: 'bun', top: 0xe8e2f0, bottom: 0xe8e2f0, wear: ['glasses'], height: .9 },
        lines: ['Sit with me a minute. The food here is terrible.', 'My grandson says you’re on the computer. On the internet.'] },
    ],
    things: [{ kind: 'patch', name: 'Treatment chair', at: [4, -2.8], lines: ['The nurse cleans the cuts and tapes the ribs. Good as new. Mostly.'] }],
    build(k, r) {
      k.shell(r, { floor: paint(0, { map: surface('tile', 0xe6ece8, 0xd0dcd6, r.w/2), rough: .3 }),
        walls: paint(0, { map: surface('plaster', 0xcfe3e0, 0, 2), rough: .9 }), wainscot: paint(0x3aa58e, { rough: .5 }) })
      // Beds with rails and curtains on the far wall.
      for (const x of [-5, -1.5]) {
        k.box(1, .55, 2.1, paint(0xd8dcdf, { metal: .5, rough: .4 }), x, .28, 4.6, { solid: true, pad: .1 })
        k.box(.95, .14, 2, paint(0xffffff, { rough: .9 }), x, .62, 4.6)
        k.box(.7, .1, .4, paint(0xf2f2f2, { rough: 1 }), x, .74, 5.35)
        k.box(.95, .06, 1.2, paint(0xa8c8e8, { rough: 1 }), x, .72, 4.2)
        k.box(.04, .9, .04, steel(), x+.5, .45, 3.6); k.box(.04, .9, .04, steel(), x-.5, .45, 3.6)
        const curtain = paint(0x9ad0c0, { rough: 1, side: T.DoubleSide, opacity: .9 })
        k.box(.03, 2.2, 2.4, curtain, x+.95, 1.6, 4.6, { cast: false })
        k.box(.05, .05, 2.6, steel(), x+.95, 2.75, 4.6, { cast: false })
        k.window(x, 2.2, 5.97, 1.4, 1.2, NEAR, 0x3a4a7a)
      }
      k.chair(-1.5, 2.9, FAR, 0x3aa58e)
      // The treatment corner: a chair, a trolley, a lamp.
      k.box(.8, .6, 1.6, paint(0x3aa58e, { rough: .5 }), 4, .3, -2.8, { solid: true, pad: .1 })
      k.box(.8, .5, .2, paint(0x3aa58e, { rough: .5 }), 4, .75, -3.55)
      k.box(.6, .8, .4, steel(), 5.4, .4, -2.4, { solid: true, pad: .1 })
      for (let i = 0; i < 4; i++) k.cyl(.03, .03, .1, paint([0xffffff, 0xd94b3d, 0x3a6aa8, 0xd8a441][i]), 5.25+i*.1, .86, -2.4)
      k.cyl(.02, .02, 1.6, steel(), 5, 1.1, -3.6); k.cyl(.15, .2, .15, steel(), 4.6, 1.9, -3.3)
      // Reception, cabinets, a cross over the door, chairs to wait in.
      k.counter(-5, -2, 3, .7, 1.05, paint(0xf2f2f2), paint(0x3aa58e, { rough: .4 }))
      for (let i = 0; i < 4; i++) k.box(.55, 2, .4, paint(0xf2f2f2, { rough: .4 }), 7.6, 1, 1+i*.6, { solid: true, pad: .1 })
      for (let i = 0; i < 4; i++) k.chair(-1+i*.6, -5.4, FAR, 0x3aa58e)
      k.sign('+', 0, 3.2, -5.97, .7, .7, 0, { fg: 0xd94b3d, bg: 0xf4fffb, glow: .8, w: 128, h: 128, font: '900 120px Barlow,sans-serif' })
      k.sign('SAINT AGNES FREE CLINIC', 0, 3.3, 5.97, 5, .5, NEAR, { fg: 0x3aa58e, bg: 0xf4fffb, glow: .3 })
      for (const x of [-4.5, 0, 4.5]) for (const z of [-2.5, 2.5]) {
        k.box(1.2, .04, .4, paint(0xf4fffb, { glow: 2 }), x, r.h-.03, z, { cast: false })
        k.lamp(x, r.h-.3, z, 0xf4fffb, 6, 7)
      }
      k.plant(-7.3, -5.3, 1.2)
    },
  },

  museum: {
    people: [
      { name: 'Night guard Emeka', at: [9, -5], yaw: LEFT, fold: true,
        look: { skin: SKIN[0], hair: 0x111111, style: 'cap', capColor: 0x262a40, top: 0x262a40, bottom: 0x1a1c2a, wear: ['badge'], build: 1.08 },
        lines: ['Closing in ten. Ten minutes, I mean. Take your time.', 'The emerald in the case by the stairs is insured for more than this building.', 'Someone asked me last week what time the alarms reset. I didn’t like his face.'] },
      { name: 'Ms. Okwu', at: [-2, 5.2], yaw: FAR,
        look: { skin: SKIN[3], hair: 0x2a1a10, style: 'long', top: 0x7a2a4a, bottom: 0x2a2633 },
        lines: ['They say the painter went blind finishing it. I don’t believe it, but I like that they say it.'] },
    ],
    things: [
      { kind: 'note', name: 'The first bridge', at: [-6, -.9], lines: ['Plaque: Fourteen years to build. Twenty-seven men lost. Opened to a crowd of a hundred and fifty thousand.'] },
      { kind: 'note', name: 'The Harbour Emerald', at: [0, -.9], lines: ['Plaque: Brought ashore in 1911 and never once sold. On loan from a family who will not give their name.'] },
      { kind: 'note', name: 'Street signs, 1890–1970', at: [6, -.9], lines: ['Plaque: Every name on these signs was somebody’s. The city kept them when it changed them.'] },
      { kind: 'note', name: 'Alarm panel', at: [11.2, 2], lines: ['A grey box of switches and lights. Every light green.'] },
    ],
    build(k, r) {
      k.shell(r, { floor: paint(0, { map: surface('wood', 0x7a5232, 0x3a2414, r.w/2.5), rough: .35 }),
        walls: paint(0, { map: surface('plaster', 0xe8dcc6, 0, 3), rough: .95 }), skirting: paint(0x3a2a1a) })
      // A skylight down the middle.
      k.box(10, .05, 4, new T.MeshStandardMaterial({ color: 0x0a1020, emissive: 0x2a3a6a, emissiveIntensity: 1 }), 0, r.h-.02, 0, { cast: false })
      for (let x = -5; x <= 5; x += 1.25) k.box(.06, .1, 4, black(), x, r.h-.08, 0, { cast: false })
      const stone = paint(0, { map: surface('marble', 0xf2ede4, 0xb0a290, 1), rough: .35 })
      for (const x of [-9, 9]) for (const z of [-5, 0, 5]) if (!(x === 9 && z === 5)) k.column(x, z, r.h, stone, .45)
      // Three cases on plinths: a bridge model, the emerald, street signs.
      const glass = new T.MeshPhysicalMaterial({ color: 0xffffff, transmission: .95, roughness: .02, thickness: .05, transparent: true, opacity: .2 })
      for (const x of [-6, 0, 6]) {
        k.box(1.6, 1, 1.6, stone, x, .5, 0, { solid: true, pad: .2 })
        k.box(1.4, .9, 1.4, glass, x, 1.45, 0, { cast: false })
        k.box(.5, .02, .3, paint(0x2a1a0a), x, .9, -.82, { cast: false }).rotation.x = -.5
        k.lamp(x, 2.6, 0, 0xfff3dc, 4, 3)
      }
      const gem = new T.Mesh(new T.OctahedronGeometry(.18, 0), new T.MeshStandardMaterial({ color: 0x2ad07a, emissive: 0x18a858, emissiveIntensity: 1.6, roughness: .08, metalness: .3, flatShading: true }))
      gem.position.set(0, 1.42, 0); gem.scale.y = 1.3; k.scene.add(gem)
      k.lamp(0, 1.9, 0, 0x3aff8a, 3, 2.5)
      k.cyl(.2, .25, .2, paint(0x1a1a2a, { rough: .4 }), 0, 1.1, 0)
      for (let i = 0; i < 5; i++) k.box(.18, .08+i*.02, .05, steel(), -6.5+i*.25, 1.1+i*.02, 0)
      k.box(1.1, .05, .05, steel(), -6, 1.28, 0)
      for (let i = 0; i < 3; i++) k.box(.5, .12, .02, paint([0x2a6a3a, 0x2a3a8a, 0xd8d8d8][i]), 6, 1.1+i*.2, 0)
      // A grand painting, smaller ones, a bench before it.
      k.picture(0, 4, 7.96, 7, 3.8, 0x5a6a8a, NEAR)
      for (let i = 0; i < 6; i++) k.box(1+i*.2, .3+(i%3)*.4, .02, paint([0xd8a441, 0x2a4a6a, 0xd94b3d, 0x3a6a4a, 0xe8dcc6, 0x1a1a2a][i], { rough: .9 }), -2.5+i, 3.4+(i%2)*.8, 7.9, { cast: false })
      k.box(3, .45, .6, paint(0x3a2414), 0, .23, 3.6, { solid: true, pad: .1 })
      for (const z of [-4, 3]) { k.picture(-11.96, 3, z, 2.2, 1.6, [0x7a5038, 0x3a5a3a][z > 0 ? 1 : 0], RIGHT) }
      // Rope barriers on brass posts in front of the painting.
      for (let x = -3.5; x <= 3.5; x += 1.75) k.cyl(.04, .07, 1, brass(), x, .5, 6.3)
      k.box(7, .05, .05, paint(0x8a1e22), 0, .9, 6.3, { cast: false })
      // The stairs up the right wall to a landing, the alarm panel by them.
      for (let i = 0; i < 10; i++) k.box(2.2, .35*(i+1), .5, stone, 10.8, .175*(i+1), 2.4+i*.5, { solid: true, pad: .05 })
      k.box(2.2, .2, 1.2, stone, 10.8, 3.4, 7.4, { solid: true, pad: .05 })
      k.box(.04, .6, .45, paint(0x8a8a8a, { metal: .5, rough: .4 }), 11.96, 1.5, 2, { cast: false })
      for (let i = 0; i < 4; i++) k.box(.02, .05, .05, paint(0x3aff6a, { glow: 3 }), 11.93, 1.65, 1.85+i*.1, { cast: false })
      k.sign('LUMEN HALL', 0, 6.7, 7.96, 5, .7, NEAR, { fg: 0x8a6b3c, bg: 0xf2ead8, glow: .2, font: '700 72px Barlow,sans-serif' })
      k.rug(0, -4, 4, 6, 0x6a1e22, 0xc8a24a)
      for (const x of [-6, 0, 6]) k.pendant(x, -4, r.h, 0xfff3dc, { drop: 2.5, shade: 0x2a2a2a, power: 18, range: 12 })
    },
  },

  records: {
    people: [
      { name: 'Ines at the till', at: [3.2, -2.9], yaw: LEFT, work: true,
        look: { skin: SKIN[1], hair: 0x1a1a1a, style: 'bun', top: 0xf2a83a, bottom: 0x2a2633, wear: ['glasses'] },
        lines: ['Everything in the back crate is a dollar. Everything in the front crate is a lie.', 'The booth’s free. Put something on.'] },
      { name: 'Mo', at: [-1.2, 1], yaw: LEFT, work: true,
        look: { skin: SKIN[3], hair: 0x111111, style: 'short', top: 0x3a3a3a, bottom: 0x6a5a3a, wear: ['hat'], hatColor: 0x5a3a28 },
        lines: ['If you find a blue-label pressing in there, it’s mine. I saw it first.'] },
    ],
    things: [
      { kind: 'booth', name: 'Listening booth', at: [4.5, 2.6] },
      { kind: 'note', name: 'Back crate', at: [-4.5, 3.6], lines: ['A dollar each. Mostly polka.'] },
    ],
    build(k, r) {
      k.shell(r, { floor: paint(0, { map: surface('wood', 0x6a4430, 0x3a2418, r.w/2.5), rough: .55 }),
        walls: paint(0, { map: surface('brick', 0x8a4a2c, 0x3a2a20, 2), rough: .9 }), ceiling: paint(0x2a1a14) })
      const sleeves = [0xd94b3d, 0x3a6aa8, 0xf2a83a, 0x2a8a6a, 0xe8e2d6, 0x1a1a1a, 0x7a5aa8, 0xff7a3a]
      // Crate tables with records standing in them.
      for (const x of [-4.5, 0]) {
        k.table(x, 0, 1.2, 6, 0x3a2418, .7)
        for (let z = -2.6; z <= 2.6; z += .65) {
          k.box(1, .32, .55, paint(0x8a6a4a, { rough: .8 }), x, .88, z)
          for (let i = 0; i < 8; i++) k.box(.31, .31, .012, paint(sleeves[(i+Math.round(z*3))%8], { rough: .7 }), x-.32+(i%2)*.64-.0, .98, z-.22+i*.055, { cast: false })
        }
      }
      // The back crate on the floor.
      k.box(.8, .4, .6, paint(0x8a6a4a), -4.5, .2, 3.6, { solid: true, pad: .1 })
      for (let i = 0; i < 7; i++) k.box(.31, .31, .012, paint(sleeves[i]), -4.5, .48, 3.4+i*.06, { cast: false })
      // Shelves of records down the walls.
      for (const s of [-1, 1]) for (let z = -3.5; z <= 3.5; z += 1.75) {
        const x = s*5.75
        k.box(.4, 2.2, 1.6, paint(0x3a2418), x, 1.1, z, { solid: true, pad: .05 })
        for (let j = 0; j < 4; j++) for (let i = 0; i < 18; i++)
          if ((i+j)%5) k.box(.3, .32, .02, paint(sleeves[(i*3+j)%8], { rough: .7 }), x-s*.05, .25+j*.55, z-.7+i*.08, { cast: false })
      }
      // The listening booth: glass and wood, one good speaker.
      const glass = new T.MeshPhysicalMaterial({ color: 0xffd49a, transmission: .9, roughness: .1, transparent: true, opacity: .25 })
      k.box(2.2, 2.4, .08, paint(0x3a2418), 4.5, 1.2, 4.6, { solid: true })
      k.box(.08, 2.4, 1.6, glass, 3.4, 1.2, 3.8, { cast: false }); k.block(3.4, 3.8, .1, 1.6, 2.4)
      k.box(.6, .8, .5, paint(0x1a1a1a), 5, .4, 4.2, { solid: true })
      k.cyl(.18, .18, .02, paint(0x3a3a3a), 5, .9, 4.2)
      k.cyl(.16, .16, .01, paint(0x111111), 5, .92, 4.2)
      k.box(.5, .7, .3, paint(0x2a1a10), 5.5, 1.75, 4.45)
      k.cyl(.15, .15, .02, paint(0x111111), 5.5, 1.75, 4.29).rotation.x = Math.PI/2
      // The till.
      k.counter(4.3, -2.9, 1, 2.4, 1.05, paint(0x3a2418), paint(0xf2a83a, { rough: .4 }))
      k.box(.4, .3, .35, paint(0x222222), 4.3, 1.2, -3.3)
      k.sign('KINGFISHER RECORDS', 0, 3, 4.97, 4.5, .7, NEAR, { fg: 0x4fd1ff, bg: 0x101018, glow: 2.2 })
      for (const z of [-4.97, 4.95]) for (const x of [-3, 3]) if (!(z > 0 && x > 0)) k.picture(x, 2.4, z, .7, 1, sleeves[Math.abs(x+z|0)%8], z < 0 ? 0 : NEAR)
      for (const [x, z] of [[-4.5, -1.5], [-4.5, 1.5], [0, -1.5], [0, 1.5], [4.5, 2.6]]) k.pendant(x, z, r.h, 0xffd49a, { drop: .7, shade: 0x2a1a10, power: 7, range: 6 })
      k.lamp(3, 2.6, -3, 0xffd49a, 8, 6)
    },
  },
}
