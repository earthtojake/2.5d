import * as T from 'three'

// The parts rooms are built from (rooms.js): lit materials with painted
// surfaces (wood, marble, tile, carpet, brick, wallpaper), furniture, lamps
// and signs. Everything is made here from boxes, cylinders and canvases,
// so a room costs nothing to download. Sizes are metres; a builder puts
// its piece with its feet on the floor at (x, z), turned by `yaw`.

const cache = new Map()
const css = c => '#'+new T.Color(c).getHexString()
function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h
  draw(c.getContext('2d'), w, h)
  return c
}
// A seeded wobble, so a surface looks the same every visit.
function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s*1664525+1013904223) >>> 0)/4294967296 }

// A painted surface, made once per kind and colours.
export function surface(kind, a, b = a, repeat = 1) {
  const key = kind+a+'/'+b
  let t = cache.get(key)
  if (!t) {
    const r = rng(a ^ (b*7) ^ kind.length*991)
    const A = css(a), B = css(b)
    const art = {
      wood: (g, w, h) => {
        g.fillStyle = A; g.fillRect(0, 0, w, h)
        const planks = 6
        for (let i = 0; i < planks; i++) {
          const y = i*h/planks, shade = .85+r()*.3
          g.fillStyle = `rgba(0,0,0,${(1-shade)*.6})`; g.fillRect(0, y, w, h/planks)
          g.strokeStyle = B; g.globalAlpha = .35
          for (let k = 0; k < 14; k++) {
            g.beginPath(); const yy = y+r()*h/planks
            g.moveTo(0, yy); g.bezierCurveTo(w*.3, yy+r()*6-3, w*.6, yy+r()*6-3, w, yy+r()*4-2); g.stroke()
          }
          g.globalAlpha = .8; g.fillStyle = '#0006'; g.fillRect(0, y, w, 2)
          const cut = r()*w; g.fillRect(cut, y, 2, h/planks)
          g.globalAlpha = 1
        }
      },
      marble: (g, w, h) => {
        g.fillStyle = A; g.fillRect(0, 0, w, h)
        g.strokeStyle = B
        for (let k = 0; k < 18; k++) {
          g.globalAlpha = .12+r()*.3; g.lineWidth = .5+r()*2.2
          g.beginPath(); let x = r()*w, y = 0; g.moveTo(x, y)
          while (y < h) { x += (r()-.5)*40; y += 10+r()*30; g.lineTo(x, y) }
          g.stroke()
        }
        g.globalAlpha = 1; g.fillStyle = '#0002'
        g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h)
      },
      tile: (g, w, h) => {
        const n = 4
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
          g.fillStyle = (i+j)%2 ? A : B; g.fillRect(i*w/n, j*h/n, w/n, h/n)
          g.fillStyle = `rgba(255,255,255,${r()*.06})`; g.fillRect(i*w/n, j*h/n, w/n, h/n)
        }
        g.strokeStyle = '#0003'; g.lineWidth = 2
        for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i*w/n, 0); g.lineTo(i*w/n, h); g.moveTo(0, i*h/n); g.lineTo(w, i*h/n); g.stroke() }
      },
      carpet: (g, w, h) => {
        g.fillStyle = A; g.fillRect(0, 0, w, h)
        for (let k = 0; k < 2600; k++) { g.fillStyle = r() < .5 ? '#ffffff0c' : '#0000000f'; g.fillRect(r()*w, r()*h, 2, 2) }
        g.strokeStyle = B; g.lineWidth = 6; g.strokeRect(14, 14, w-28, h-28)
        g.lineWidth = 2; g.strokeRect(28, 28, w-56, h-56)
      },
      brick: (g, w, h) => {
        g.fillStyle = B; g.fillRect(0, 0, w, h)
        const rows = 8, cols = 4
        for (let j = 0; j < rows; j++) for (let i = -1; i < cols; i++) {
          const x = (i+(j%2)*.5)*w/cols, y = j*h/rows
          g.fillStyle = A; g.globalAlpha = .75+r()*.25
          g.fillRect(x+2, y+2, w/cols-4, h/rows-4)
        }
        g.globalAlpha = 1
      },
      paper: (g, w, h) => {
        g.fillStyle = A; g.fillRect(0, 0, w, h)
        g.fillStyle = B; g.globalAlpha = .35
        for (let i = 0; i < 8; i++) g.fillRect(i*w/8, 0, w/24, h)
        g.globalAlpha = .18
        for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
          g.beginPath(); g.arc((i+.5)*w/8, (j+.5)*h/8, 4, 0, 7); g.fill()
        }
        g.globalAlpha = 1
      },
      plaster: (g, w, h) => {
        g.fillStyle = A; g.fillRect(0, 0, w, h)
        for (let k = 0; k < 1800; k++) { g.fillStyle = r() < .5 ? '#ffffff08' : '#00000008'; g.fillRect(r()*w, r()*h, 3, 3) }
      },
      rubber: (g, w, h) => {
        g.fillStyle = A; g.fillRect(0, 0, w, h)
        for (let k = 0; k < 900; k++) { g.fillStyle = css(b)+'40'; g.fillRect(r()*w, r()*h, 2, 2) }
      },
    }[kind]
    const c = canvas(256, 256, art)
    t = new T.CanvasTexture(c)
    t.wrapS = t.wrapT = T.RepeatWrapping
    t.colorSpace = T.SRGBColorSpace
    t.anisotropy = 8
    cache.set(key, t)
  }
  const out = t.clone(); out.needsUpdate = true
  out.repeat.set(repeat, repeat)
  return out
}

export function paint(color, { rough = .7, metal = 0, glow = 0, map = null, opacity = 1, side = T.FrontSide } = {}) {
  return new T.MeshStandardMaterial({ color: map ? 0xffffff : color, roughness: rough, metalness: metal, map,
    emissive: glow ? color : 0x000000, emissiveIntensity: glow, transparent: opacity < 1, opacity, side })
}

// A sign's face: words on a plate, lit from inside.
export function lettering(text, { fg = 0xfff3d6, bg = 0x1a1622, font = 'italic 800 64px "Barlow Condensed",sans-serif', w = 512, h = 128 } = {}) {
  const c = canvas(w, h, g => {
    g.fillStyle = css(bg); g.fillRect(0, 0, w, h)
    g.fillStyle = css(fg); g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'
    g.shadowColor = css(fg); g.shadowBlur = 18
    g.fillText(text, w/2, h/2+4)
  })
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace
  return t
}

// A kit bound to one scene. Solid things are kept as boxes with a top, so
// Kai can bump into them and stand on them.
export function kit(scene, quality = 1) {
  const solids = [], lights = []
  const geo = new Map()
  const boxGeo = () => geo.get('box') ?? geo.set('box', new T.BoxGeometry(1, 1, 1)).get('box')
  function place(m, x, y, z, yaw = 0, cast = true) {
    m.position.set(x, y, z); m.rotation.y = yaw
    m.castShadow = cast; m.receiveShadow = true
    scene.add(m); return m
  }
  const k = {
    scene, solids, lights,
    box(w, h, d, mat, x, y, z, { yaw = 0, cast = true, solid = false, pad = .25 } = {}) {
      const m = new T.Mesh(boxGeo(), mat); m.scale.set(w, h, d)
      place(m, x, y, z, yaw, cast)
      if (solid) k.block(x, z, w, d, y+h/2, yaw, pad)
      return m
    },
    cyl(r1, r2, h, mat, x, y, z, { seg = 20, cast = true, solid = false } = {}) {
      const m = new T.Mesh(new T.CylinderGeometry(r1, r2, h, seg), mat)
      place(m, x, y, z, 0, cast)
      if (solid) k.block(x, z, r1*2, r1*2, y+h/2)
      return m
    },
    ball(r, mat, x, y, z) {
      const m = new T.Mesh(new T.SphereGeometry(r, 20, 14), mat)
      return place(m, x, y, z)
    },
    // A footprint Kai stops at, `top` metres high (he can land on it).
    block(x, z, w, d, top, yaw = 0, pad = .25) {
      const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw))
      solids.push({ x, z, w: (w*c+d*s)/2+pad, d: (w*s+d*c)/2+pad, top })
    },
    lamp(x, y, z, color, power = 18, range = 12, shadow = false) {
      const l = new T.PointLight(color, power, range, 1.6)
      l.position.set(x, y, z)
      if (shadow && quality > 0) {
        l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -.004; l.shadow.radius = 3
        l.shadow.camera.near = .2; l.shadow.camera.far = range
      }
      scene.add(l); lights.push(l); return l
    },
    // A hanging shade over a bulb.
    pendant(x, z, ceiling, color, { drop = 1.1, shade = 0x2a2a2a, power = 14, range = 10, shadow = false } = {}) {
      const y = ceiling-drop
      k.cyl(.01, .01, drop, paint(0x111111), x, ceiling-drop/2, z, { cast: false })
      const s = k.cyl(.12, .34, .28, paint(shade, { rough: .45, metal: .4, side: T.DoubleSide }), x, y, z, { cast: false })
      s.material.side = T.DoubleSide
      k.ball(.09, paint(color, { glow: 3 }), x, y-.1, z).castShadow = false
      return k.lamp(x, y-.25, z, color, power, range, shadow)
    },
    chair(x, z, yaw = 0, color = 0x6a4a2e, seat = .46) {
      const wood = paint(color, { rough: .6 })
      const g = new T.Group()
      const leg = boxGeo()
      for (const [a, b] of [[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]]) {
        const m = new T.Mesh(leg, wood); m.scale.set(.05, seat, .05); m.position.set(a, seat/2, b); m.castShadow = true; g.add(m)
      }
      const s = new T.Mesh(leg, wood); s.scale.set(.5, .05, .5); s.position.y = seat; s.castShadow = s.receiveShadow = true; g.add(s)
      const back = new T.Mesh(leg, wood); back.scale.set(.5, .5, .05); back.position.set(0, seat+.27, -.22); back.castShadow = true; g.add(back)
      g.position.set(x, 0, z); g.rotation.y = yaw; scene.add(g)
      return g
    },
    stool(x, z, top = 0x9a1e1e, h = .78) {
      k.cyl(.04, .05, h, paint(0xb8bcc2, { metal: .9, rough: .25 }), x, h/2, z)
      k.cyl(.2, .2, .1, paint(top, { rough: .35 }), x, h+.04, z)
      k.cyl(.2, .22, .03, paint(0xb8bcc2, { metal: .9, rough: .25 }), x, .015, z, { cast: false })
    },
    table(x, z, w, d, color = 0x7a5232, h = .76, { yaw = 0, top = null, solid = true } = {}) {
      const mat = top ?? paint(color, { rough: .5 })
      k.box(w, .05, d, mat, x, h, z, { yaw })
      const legs = paint(0x2a2520, { rough: .5, metal: .4 })
      const c = Math.cos(yaw), s = Math.sin(yaw)
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const lx = a*(w/2-.08), lz = b*(d/2-.08)
        k.box(.05, h, .05, legs, x+lx*c+lz*s, h/2, z-lx*s+lz*c)
      }
      if (solid) k.block(x, z, w, d, h+.03, yaw, .2)
    },
    // A counter: a body with a kick plate, a top with a lip.
    counter(x, z, w, d, h, body, top, yaw = 0) {
      k.box(w, h-.06, d, body, x, (h-.06)/2, z, { yaw, solid: true })
      k.box(w+.08, .06, d+.1, top, x, h-.03, z, { yaw })
      k.box(w-.1, .12, d+.02, paint(0x141414), x, .06, z, { yaw, cast: false })
    },
    shelf(x, z, w, h, d, color, yaw = 0, fill = null) {
      const mat = paint(color, { rough: .7 })
      const c = Math.cos(yaw), s = Math.sin(yaw)
      const at = (a, b) => [x+a*c+b*s, z-a*s+b*c]
      k.box(w, h, .04, mat, ...xz(at(0, -d/2+.02)), { yaw, y: 0 })
      const shelves = Math.max(2, Math.round(h/.45))
      for (let i = 0; i <= shelves; i++) {
        const y = .05+i*(h-.1)/shelves
        const [sx, sz] = at(0, 0)
        k.box(w, .03, d, mat, sx, y, sz, { yaw })
        if (fill && i < shelves) fill(i, y+.015, at, yaw)
      }
      for (const a of [-w/2, w/2]) { const [sx, sz] = at(a, 0); k.box(.04, h, d, mat, sx, h/2, sz, { yaw }) }
      k.block(x, z, w, d, h, yaw, .2)
      function xz([px, pz]) { return [px, h/2, pz] }
    },
    plant(x, z, s = 1) {
      k.cyl(.18*s, .14*s, .38*s, paint(0x8a4a2a, { rough: .8 }), x, .19*s, z)
      const leaf = paint(0x2f6b3a, { rough: .6 })
      const r = rng(Math.round(x*97+z*31))
      for (let i = 0; i < 9; i++) {
        const m = new T.Mesh(new T.SphereGeometry(.16*s, 10, 8), leaf)
        m.scale.set(1, .55, 1)
        const a = i*2.4, rad = .05+r()*.16*s
        m.position.set(x+Math.cos(a)*rad, (.45+r()*.55)*s, z+Math.sin(a)*rad)
        m.rotation.set(r(), r()*6, r())
        m.castShadow = true; scene.add(m)
      }
      k.block(x, z, .4*s, .4*s, .4*s, 0, .15)
    },
    // A framed picture flat on a wall: `face` is the way it looks out.
    picture(x, y, z, w, h, color, yaw = 0, art = null) {
      k.box(w+.1, h+.1, .04, paint(0x2a1d12, { rough: .4, metal: .2 }), x, y, z, { yaw, cast: false })
      const m = k.box(w, h, .05, art ? new T.MeshStandardMaterial({ map: art, roughness: .6 }) : paint(color, { rough: .9 }), x, y, z, { yaw, cast: false })
      m.position.x += Math.sin(yaw)*.005; m.position.z += Math.cos(yaw)*.005
      return m
    },
    // A sign of lit letters on a wall.
    sign(text, x, y, z, w, h, yaw = 0, opts = {}) {
      const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: lettering(text, opts), emissive: 0xffffff,
        emissiveMap: lettering(text, opts), emissiveIntensity: opts.glow ?? 1.4, roughness: .5 }))
      m.position.set(x, y, z); m.rotation.y = yaw; scene.add(m)
      return m
    },
    // A window onto the night street: lit glass with mullions.
    window(x, y, z, w, h, yaw = 0, glow = 0x2a3a66) {
      const glass = new T.MeshStandardMaterial({ color: 0x0a1020, emissive: glow, emissiveIntensity: .9, roughness: .1, metalness: .3 })
      k.box(w, h, .04, glass, x, y, z, { yaw, cast: false })
      const frame = paint(0x1c1c1c, { metal: .6, rough: .4 })
      const c = Math.cos(yaw), s = Math.sin(yaw)
      for (const a of [-w/2, 0, w/2]) k.box(.06, h+.06, .08, frame, x+a*c, y, z-a*s, { yaw, cast: false })
      for (const b of [-h/2, h/2]) k.box(w+.06, .06, .08, frame, x, y+b, z, { yaw, cast: false })
    },
    rug(x, z, w, d, a, b) {
      const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshStandardMaterial({ map: surface('carpet', a, b), roughness: 1 }))
      m.rotation.x = -Math.PI/2; m.position.set(x, .012, z); m.receiveShadow = true; scene.add(m)
      return m
    },
    // A column with a base and a capital.
    column(x, z, h, mat, r = .32) {
      k.cyl(r, r*1.08, h-.5, mat, x, h/2, z, { seg: 24 })
      k.box(r*2.6, .25, r*2.6, mat, x, .125, z)
      k.box(r*2.8, .25, r*2.8, mat, x, h-.125, z)
      k.block(x, z, r*2.6, r*2.6, h)
    },
    // Floor, walls, skirting, cornice and ceiling of a room `w` x `d` x `h`.
    shell(r, { floor, walls, ceiling = paint(0xf0ebe0, { rough: .95 }), skirting = paint(0x2a2018, { rough: .5 }), wainscot = null } = {}) {
      const f = new T.Mesh(new T.PlaneGeometry(r.w, r.d), floor)
      f.rotation.x = -Math.PI/2; f.receiveShadow = true; scene.add(f)
      const c = new T.Mesh(new T.PlaneGeometry(r.w, r.d), ceiling)
      c.rotation.x = Math.PI/2; c.position.y = r.h; scene.add(c)
      const sides = [[r.w, 0, r.d/2, Math.PI], [r.w, 0, -r.d/2, 0], [r.d, r.w/2, 0, -Math.PI/2], [r.d, -r.w/2, 0, Math.PI/2]]
      for (const [len, x, z, yaw] of sides) {
        const m = new T.Mesh(new T.PlaneGeometry(len, r.h), walls)
        m.position.set(x, r.h/2, z); m.rotation.y = yaw; m.receiveShadow = true; scene.add(m)
        const nx = Math.sin(yaw), nz = Math.cos(yaw)
        k.box(len, .14, .03, skirting, x+nx*.015, .07, z+nz*.015, { yaw, cast: false })
        k.box(len, .12, .08, skirting, x+nx*.04, r.h-.06, z+nz*.04, { yaw, cast: false })
        if (wainscot) {
          k.box(len, 1.05, .03, wainscot, x+nx*.016, .52, z+nz*.016, { yaw, cast: false })
          k.box(len, .05, .06, skirting, x+nx*.03, 1.06, z+nz*.03, { yaw, cast: false })
        }
      }
    },
  }
  return k
}
