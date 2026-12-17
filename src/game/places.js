// Places you can walk into. Each is a real building on the map, found when
// the city loads: the block nearest the place's spot, with its door on the
// face toward the street. Walk into the door on foot and the city waits
// while you are inside (interior.js). No swinging indoors.
//
// `missions` names the jobs a place is ready to host later: a bank heist,
// a hostage call. Nothing uses them yet.

export const PLACES = [
  { id: 'bank', name: 'Halloran & Vey Savings', kind: 'Bank', icon: '$', at: [260, 40], missions: ['heist', 'hostage'],
    blurb: 'Marble, brass and a vault with a time lock nobody trusts.',
    room: { w: 22, d: 16, h: 7, wall: 0x6d5a4a, floor: 0xd8cbb4, trim: 0xc8a24a, light: 0xffe2b0 } },
  { id: 'diner', name: 'The Night Owl Diner', kind: 'Diner', icon: '☕', at: [-180, 120], missions: ['robbery'],
    blurb: 'Open all night. The pie is better than it has any right to be.',
    room: { w: 16, d: 10, h: 4, wall: 0x3a7a78, floor: 0xe9e0cf, trim: 0xe0423c, light: 0xfff0d0 } },
  { id: 'gym', name: 'Brass Knuckle Boxing Club', kind: 'Boxing gym', icon: '✊', at: [120, -260], missions: ['fight-night'],
    blurb: 'Third floor, no lift, a ring that has seen better decades.',
    room: { w: 18, d: 14, h: 5, wall: 0x5b4040, floor: 0x8a6a4c, trim: 0xd94b3d, light: 0xffd9a8 } },
  { id: 'arcade', name: 'Neon Comet Arcade', kind: 'Arcade', icon: '★', at: [-320, -140], missions: [],
    blurb: 'Every cabinet takes tokens. Half of them still work.',
    room: { w: 16, d: 12, h: 4, wall: 0x241a3e, floor: 0x2e2450, trim: 0xff4fd8, light: 0xb08cff } },
  { id: 'precinct', name: '9th Precinct House', kind: 'Police', icon: '★', at: [420, -180], missions: ['tip-off'],
    blurb: 'Where Relay’s scanner calls start. The sergeant knows every crew.',
    room: { w: 18, d: 12, h: 4.5, wall: 0x3d4a5c, floor: 0xb7b2a6, trim: 0x2d5fa8, light: 0xe8f0ff } },
  { id: 'clinic', name: 'Saint Agnes Free Clinic', kind: 'Clinic', icon: '+', at: [-60, 380], missions: ['escort'],
    blurb: 'The people you pull out of trouble end up here. Some of them remember you.',
    room: { w: 16, d: 12, h: 4, wall: 0xcfe3e0, floor: 0xe6ece8, trim: 0x3aa58e, light: 0xf4fffb } },
  { id: 'museum', name: 'Lumen Hall, Museum of the City', kind: 'Museum', icon: '⌂', at: [460, 300], missions: ['heist'],
    blurb: 'Three floors of the city’s history. The night guard has stories of his own.',
    room: { w: 24, d: 16, h: 8, wall: 0xe8dcc6, floor: 0x9b7a58, trim: 0x8a6b3c, light: 0xfff3dc } },
  { id: 'records', name: 'Kingfisher Records', kind: 'Record shop', icon: '♪', at: [-420, 260], missions: [],
    blurb: 'Crates to the ceiling and a listening booth with one good speaker.',
    room: { w: 12, d: 10, h: 3.8, wall: 0x7a4a2c, floor: 0x5a3a28, trim: 0xf2a83a, light: 0xffd49a } },
]

// Place each one on the block nearest its spot from `home` (where the hero
// starts), with the door a step out from the face toward `home`. Blocks are
// [x, z, half width, half depth, yaw, height] in a flat array.
export function settle(blocks, home, places = PLACES) {
  const used = new Set()
  return places.map(p => {
    const tx = home.x+p.at[0], tz = home.z+p.at[1]
    let best = -1, bestD = Infinity
    for (let i = 0; blocks && i < blocks.length; i += 6) {
      const w = blocks[i+2], d = blocks[i+3], h = blocks[i+5]
      if (used.has(i) || w < 6 || d < 6 || w > 60 || d > 60 || h < 8) continue
      const dd = Math.hypot(blocks[i]-tx, blocks[i+1]-tz)
      if (dd < bestD) { bestD = dd; best = i }
    }
    if (best < 0) return { ...p, x: tx, z: tz, yaw: 0, door: { x: tx, z: tz } }
    used.add(best)
    const [x, z, w, d, yaw] = blocks.subarray ? blocks.subarray(best, best+6) : blocks.slice(best, best+6)
    // The four faces' outward normals in the world; the door goes on the
    // one facing back toward where the hero starts.
    const c = Math.cos(yaw), s = Math.sin(yaw)
    const faces = [[s, c, d], [-s, -c, d], [c, -s, w], [-c, s, w]]
    const to = [home.x-x, home.z-z]
    let face = faces[0], dot = -Infinity
    for (const f of faces) { const k = f[0]*to[0]+f[1]*to[1]; if (k > dot) { dot = k; face = f } }
    const out = face[2]+1.2
    return { ...p, x, z, yaw: Math.atan2(face[0], face[1]), door: { x: x+face[0]*out, z: z+face[1]*out } }
  })
}

// Walking into a door: on foot, within reach, pushing toward it for a beat.
// `knock`: within this many metres, Enter (or a tap on the sign) goes in.
export const DOOR = { reach: 3.5, hold: .25, see: 320, knock: 7 }

// When a place's sign shows over its door in the street. Everywhere else
// the places are on the map (M) only: a sign shows within `near` metres of
// the door, or, out to `facing` metres, when the door is near the middle
// of the view (the hero is looking at the building). `v` is the door's
// point projected to the screen, x and y in -1..1, z under 1 in front.
export const SIGN = { near: 25, facing: 90, aim: [.25, .55], fade: 6 }
export function signShows(d, v) {
  if (!(v.z < 1) || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) return false
  if (d < SIGN.near) return true
  return d < SIGN.facing && Math.abs(v.x) < SIGN.aim[0] && Math.abs(v.y) < SIGN.aim[1]
}

export function doorway(places, hero, action, input, viewYaw, held, dt, knock = false) {
  if (!(action.mode === 'ground' || action.mode === 'land')) return { place: null, held: 0 }
  let near = null, nd = Infinity
  for (const p of places) {
    const d = Math.hypot(p.door.x-hero.x, p.door.z-hero.z)
    if (d < nd) { nd = d; near = p }
  }
  if (near && knock && nd <= DOOR.knock) return { place: near, held: 0, near }
  if (!near || nd > DOOR.reach) return { place: null, held: 0, near: nd < 12 ? near : null }
  // The stick's push in the world, as the motor reads it; it must lead
  // toward the door, so walking past one does not go in.
  const x = input.x || 0, y = input.y || 0
  const fx = -Math.sin(viewYaw), fz = -Math.cos(viewYaw)
  const ix = -fz*x+fx*y, iz = fx*x+fz*y, il = Math.hypot(ix, iz)
  const tx = near.door.x-hero.x, tz = near.door.z-hero.z, tl = Math.hypot(tx, tz) || 1
  const pushing = il > .3 && (nd < 1.2 || (ix*tx+iz*tz)/(il*tl) > .5)
  const t = pushing ? held+dt : 0
  return { place: t >= DOOR.hold ? near : null, held: t, near }
}
