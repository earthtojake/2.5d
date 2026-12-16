import { cityPlan, palette, metresPerPixel } from './minimap.js'

// The full map, as in an open-world game: the whole city north-up, every
// conflict zone on it with how far it is, the nearest ringed, and the
// player's own waypoint. Open it with M (or View on a pad); the game holds
// still while it is up.
//   click / tap / A       set the waypoint there (on the old one: clear it)
//   a zone in the list    set the waypoint on that zone
//   drag / stick          move the map; wheel / triggers to zoom
//   M, Esc, B             close
// The waypoint leads the arrow and the corner map until it is reached,
// then it goes (play.js).

const {paper, ink, alert, guide, ground, arrow} = palette
const ZOOM = { least: .08, most: 1.6, start: .35 }   // screen pixels per metre

const css = `
.ink-bigmap{position:fixed;inset:0;z-index:40;background:#161328f2;display:grid;
  grid-template-columns:1fr minmax(220px,300px);font:500 14px/1.3 'Barlow',sans-serif;color:var(--paper,${paper});
  opacity:0;pointer-events:none;transition:opacity .14s}
.ink-bigmap[hidden]{display:none}
.ink-bigmap.on{opacity:1;pointer-events:auto;transition-duration:.2s}
.ink-bigmap canvas{width:100%;height:100%;display:block;cursor:crosshair;touch-action:none}
.ink-bigmap aside{padding:clamp(16px,3vh,32px) clamp(14px,2vw,28px);background:var(--plate,#161328e0);
  border-left:2px solid var(--ink,${ink});display:flex;flex-direction:column;gap:10px;overflow:auto}
.ink-bigmap h2{margin:0;font:italic 800 clamp(26px,3vw,38px)/.9 'Barlow Condensed',sans-serif;text-transform:uppercase;
  letter-spacing:-.02em;text-shadow:-2px 1.5px var(--misprint,#ff5367)}
.ink-bigmap h3{margin:8px 0 0;font:italic 800 15px 'Barlow Condensed',sans-serif;text-transform:uppercase;color:var(--sun,#ffbd75)}
.ink-bigmap ul{list-style:none;margin:0;padding:0;display:grid;gap:6px}
.ink-bigmap li button{all:unset;box-sizing:border-box;width:100%;cursor:pointer;display:grid;grid-template-columns:auto 1fr auto;
  gap:8px;align-items:center;padding:7px 9px;background:#ffffff0d;clip-path:var(--cut,none)}
.ink-bigmap li button:hover,.ink-bigmap li button:focus-visible{background:#ff5b5b33}
.ink-bigmap li .tri{color:var(--alert,${alert});font-weight:800}
.ink-bigmap li .far{font:italic 800 15px 'Barlow Condensed',sans-serif;color:var(--sun,#ffbd75)}
.ink-bigmap li.near button{outline:2px solid var(--alert,${alert});outline-offset:-2px}
.ink-bigmap .none{opacity:.7}
.ink-bigmap .mark{display:flex;justify-content:space-between;gap:8px;align-items:center}
.ink-bigmap .mark button{all:unset;cursor:pointer;font:italic 800 14px 'Barlow Condensed',sans-serif;text-transform:uppercase;
  padding:4px 10px;background:var(--guide,${guide});color:var(--ink,${ink})}
.ink-bigmap .mark button[hidden]{display:none}
.ink-bigmap .keys{margin-top:auto;font-size:12.5px;opacity:.75;line-height:1.5}
@media (max-width:720px){.ink-bigmap{grid-template-columns:1fr;grid-template-rows:1fr auto}
  .ink-bigmap aside{border-left:0;border-top:2px solid var(--ink,${ink});max-height:40vh}}
@media (prefers-reduced-motion:reduce){.ink-bigmap,.ink-bigmap.on{transition:none}}
`

const far = m => m >= 1000 ? (m/1000).toFixed(1)+' km' : Math.round(m)+' m'

export function bigMap({ blocks, water, onToggle }) {
  const style = document.createElement('style')
  style.textContent = css
  document.head.append(style)
  const root = document.createElement('section')
  root.className = 'ink-bigmap'
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-label', 'City map')
  root.hidden = true
  root.innerHTML = `<canvas></canvas><aside>
    <h2>City map</h2>
    <h3>Trouble</h3><ul class="zones"></ul>
    <h3>Waypoint</h3><div class="mark"><span class="where">None set</span><button type="button" hidden>Clear</button></div>
    <p class="keys">Click the map to set a waypoint · click it again to clear<br>Drag to move · wheel to zoom<br>M or Esc to close<br>Pad: stick moves · A sets · triggers zoom · B closes</p>
  </aside>`
  document.body.append(root)
  const canvas = root.querySelector('canvas'), c = canvas.getContext('2d')
  const list = root.querySelector('.zones'), where = root.querySelector('.where'), clear = root.querySelector('.mark button')

  let open = false, run = null, hero = null, routes = null
  let cx = 0, cz = 0, zoom = ZOOM.start, ratio = 1, w = 0, h = 0
  let drag = null, frame = 0, padWas = 0

  // World (x, z) to the canvas and back. North (+z) is up; facing north,
  // +x is to the left, as on the corner map.
  const toX = x => w/2-(x-cx)*zoom*ratio
  const toY = z => h/2-(z-cz)*zoom*ratio
  const fromScreen = (px, py) => ({ x: cx-(px*ratio-w/2)/(zoom*ratio), z: cz-(py*ratio-h/2)/(zoom*ratio) })

  function fit() {
    ratio = Math.min(2, devicePixelRatio || 1)
    const box = canvas.getBoundingClientRect()
    w = Math.round(box.width*ratio); h = Math.round(box.height*ratio)
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
  }

  function triangle(x, y, s, fill, label) {
    c.beginPath()
    c.moveTo(x, y-s*1.1); c.lineTo(x+s, y+s*.65); c.lineTo(x-s, y+s*.65); c.closePath()
    c.fillStyle = fill; c.fill()
    c.lineWidth = 2*ratio; c.strokeStyle = ink; c.lineJoin = 'round'; c.stroke()
    if (label) {
      c.font = `italic 800 ${Math.round(s*1.3)}px 'Barlow Condensed',sans-serif`
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = ink
      c.fillText(label, x, y+s*.15)
    }
  }
  function tag(text, x, y, color) {
    c.font = `italic 800 ${13*ratio}px 'Barlow Condensed',sans-serif`
    c.textAlign = 'center'; c.textBaseline = 'top'
    c.lineWidth = 4*ratio; c.strokeStyle = ink; c.strokeText(text, x, y)
    c.fillStyle = color; c.fillText(text, x, y)
  }

  const zones = () => (run?.zones ?? []).map(z => ({ z, d: Math.hypot(z.spot.x-hero.x, z.spot.z-hero.z) })).sort((a, b) => a.d-b.d)

  function draw() {
    if (!open) return
    frame = requestAnimationFrame(draw)
    pad()
    fit()
    if (!w || !h) return
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.fillStyle = ground
    c.fillRect(0, 0, w, h)
    const city = cityPlan(blocks, water)
    if (city) {
      const k = zoom*ratio, m = metresPerPixel*k
      c.setTransform(-m, 0, 0, -m, w/2-(city.x0-cx)*k, h/2-(city.z0-cz)*k)
      c.imageSmoothingEnabled = zoom < .5
      c.drawImage(city.canvas, 0, 0)
      c.setTransform(1, 0, 0, 1, 0, 0)
    }
    // Trouble, nearest ringed.
    const sorted = zones()
    sorted.forEach(({ z, d }, i) => {
      const x = toX(z.spot.x), y = toY(z.spot.z)
      if (i === 0) {
        c.beginPath(); c.arc(x, y, 18*ratio, 0, 2*Math.PI)
        c.lineWidth = 3*ratio; c.strokeStyle = alert; c.stroke()
      }
      triangle(x, y, (i === 0 ? 11 : 9)*ratio, alert, '!')
      // The nearest one's label goes above it, clear of the player's arrow.
      tag((i === 0 ? 'Nearest · ' : '')+far(d), x, i === 0 ? y-36*ratio : y+14*ratio, i === 0 ? '#ffbd75' : paper)
    })
    // The waypoint: a pin.
    const mark = routes?.waypoint
    if (mark) {
      const x = toX(mark.x), y = toY(mark.z), s = 9*ratio
      c.beginPath()
      c.moveTo(x, y); c.lineTo(x-s*.7, y-s*1.4); c.arc(x, y-s*1.8, s*.8, Math.PI*.8, Math.PI*.2, false); c.closePath()
      c.fillStyle = guide; c.fill()
      c.lineWidth = 2*ratio; c.strokeStyle = ink; c.stroke()
      tag(far(Math.hypot(mark.x-hero.x, mark.z-hero.z)), x, y+6*ratio, guide)
    }
    // You: the arrow along the way the body faces.
    // The body faces (sin yaw, cos yaw); on this map that is (-sin, -cos).
    const x = toX(hero.x), y = toY(hero.z), s = 9*ratio
    c.save(); c.translate(x, y); c.rotate(-(run?.motor?.yaw ?? 0))
    c.beginPath(); c.moveTo(0, -s*1.3); c.lineTo(s*.85, s); c.lineTo(0, s*.45); c.lineTo(-s*.85, s); c.closePath()
    c.fillStyle = arrow; c.fill(); c.lineWidth = 2*ratio; c.strokeStyle = ink; c.stroke()
    c.restore()
    // The pad's cursor, in the middle.
    if (padWas) {
      c.strokeStyle = paper; c.lineWidth = 2*ratio
      c.beginPath(); c.moveTo(w/2-10*ratio, h/2); c.lineTo(w/2+10*ratio, h/2); c.moveTo(w/2, h/2-10*ratio); c.lineTo(w/2, h/2+10*ratio); c.stroke()
    }
    // North.
    tag('N ↑', 28*ratio, 14*ratio, paper)
  }

  function side() {
    const sorted = zones()
    list.replaceChildren(...sorted.map(({ z, d }, i) => {
      const li = document.createElement('li')
      if (!i) li.className = 'near'
      const b = document.createElement('button')
      b.type = 'button'
      b.innerHTML = '<span class="tri">▲!</span><span class="what"></span><span class="far"></span>'
      b.querySelector('.what').textContent = z.kind.scanner
      b.querySelector('.far').textContent = far(d)
      b.addEventListener('click', () => { set(z.spot); cx = z.spot.x; cz = z.spot.z })
      li.append(b)
      return li
    }))
    if (!sorted.length) list.innerHTML = '<li class="none">The streets are quiet. Swing around and trouble turns up.</li>'
    const mark = routes?.waypoint
    where.textContent = mark ? far(Math.hypot(mark.x-hero.x, mark.z-hero.z))+' away' : 'None set'
    clear.hidden = !mark
  }

  function set(point) {
    const mark = routes.waypoint
    // A tap on the old one clears it.
    if (mark && point && Math.hypot(mark.x-point.x, mark.z-point.z)*zoom < 16) routes.waypoint = null
    else routes.waypoint = point && { x: point.x, y: point.y ?? hero.y, z: point.z }
    side()
  }
  clear.addEventListener('click', () => { routes.waypoint = null; side() })

  canvas.addEventListener('pointerdown', e => {
    drag = { x: e.clientX, y: e.clientY, cx, cz, moved: 0 }
    canvas.setPointerCapture(e.pointerId)
  })
  canvas.addEventListener('pointermove', e => {
    if (!drag) return
    const dx = e.clientX-drag.x, dy = e.clientY-drag.y
    drag.moved = Math.max(drag.moved, Math.hypot(dx, dy))
    cx = drag.cx+dx/zoom; cz = drag.cz+dy/zoom
  })
  canvas.addEventListener('pointerup', e => {
    if (drag && drag.moved < 6) {
      const box = canvas.getBoundingClientRect()
      set(fromScreen(e.clientX-box.left, e.clientY-box.top))
    }
    drag = null
  })
  canvas.addEventListener('wheel', e => {
    e.preventDefault()
    const box = canvas.getBoundingClientRect()
    const before = fromScreen(e.clientX-box.left, e.clientY-box.top)
    zoom = Math.min(ZOOM.most, Math.max(ZOOM.least, zoom*Math.exp(-e.deltaY*.0015)))
    const after = fromScreen(e.clientX-box.left, e.clientY-box.top)
    // Zoom about the point under the cursor.
    cx += before.x-after.x; cz += before.z-after.z
  }, { passive: false })

  // A pad, read here while the map is up (the game's own reading is paused).
  function pad() {
    const g = [...(navigator.getGamepads?.() ?? [])].find(Boolean)
    if (!g) return
    const dead = v => Math.abs(v) < .18 ? 0 : v
    const sx = dead(g.axes[0] ?? 0), sy = dead(g.axes[1] ?? 0)
    if (sx || sy) padWas = 1
    cx -= sx*12/zoom; cz -= sy*12/zoom
    const zin = g.buttons[7]?.value ?? 0, zout = g.buttons[6]?.value ?? 0
    if (zin || zout) zoom = Math.min(ZOOM.most, Math.max(ZOOM.least, zoom*Math.exp((zin-zout)*.04)))
    const pressed = i => g.buttons[i]?.pressed
    // A sets, B closes; View is the game's own (controls), which toggles.
    const now = (pressed(0) ? 1 : 0) | (pressed(1) ? 2 : 0)
    const down = now & ~held
    held = now
    if (down & 1) { padWas = 1; set({ x: cx, z: cz }) }
    if (down & 2) toggle(false)
  }
  let held = 3

  function keys(e) {
    if (!open) return
    if (e.code === 'KeyM' || e.code === 'Escape') {
      e.preventDefault(); e.stopImmediatePropagation()
      if (!e.repeat) toggle(false)
    }
  }
  addEventListener('keydown', keys, { capture: true })

  // `state`: {run, hero, routes}, read when it opens and each frame.
  function toggle(want, from) {
    const next = want ?? !open
    if (next === open) return
    open = next
    if (open) {
      ({ run, hero, routes } = from)
      cx = hero.x; cz = hero.z
      held = 3
      root.hidden = false
      requestAnimationFrame(() => root.classList.add('on'))
      side()
      draw()
    } else {
      cancelAnimationFrame(frame)
      root.classList.remove('on')
      setTimeout(() => { if (!open) root.hidden = true }, 140)
    }
    onToggle?.(open)
  }

  return { toggle, get open() { return open }, dispose() { root.remove(); style.remove(); removeEventListener('keydown', keys, { capture: true }) } }
}
