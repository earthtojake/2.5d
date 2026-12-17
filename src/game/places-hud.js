import { Vector3 } from 'three'
import { DOOR, SIGN, signShows } from './places.js'

// Each place's sign over its door in the street, close by or when looked
// at (places.js signShows), fading in and out; close to, how to go in.
const css = `
.ink-places{position:fixed;inset:0;pointer-events:none;z-index:6}
.ink-places .sign{position:absolute;left:0;top:0;display:flex;align-items:center;gap:6px;padding:3px 9px 3px 4px;white-space:nowrap;
  background:#161328d8;color:var(--paper,#ffedcf);font:italic 800 14px 'Barlow Condensed',sans-serif;text-transform:uppercase;
  letter-spacing:.03em;border-left:3px solid var(--sun,#ffbd75);will-change:transform,opacity}
.ink-places .sign i{display:grid;place-items:center;width:20px;height:20px;border-radius:50%;background:var(--sun,#ffbd75);
  color:var(--ink,#221c2d);font-style:normal;font-size:12px}
.ink-places .sign small{font:600 11px 'Barlow',sans-serif;text-transform:none;opacity:.75;margin-left:4px}
.ink-places .sign.close{background:var(--paper,#ffedcf);color:var(--ink,#221c2d)}
.ink-places .sign.knock{pointer-events:auto;cursor:pointer;box-shadow:0 0 0 2px var(--sun,#ffbd75),0 6px 18px #0008}
.ink-places .sign.knock small{opacity:1;font-weight:800}
`
export function placesHud(places, knock = () => {}, device = () => '') {
  const style = document.createElement('style'); style.textContent = css; document.head.append(style)
  const root = document.createElement('div'); root.className = 'ink-places'
  document.body.append(root)
  const signs = places.map(p => {
    const e = document.createElement('div'); e.className = 'sign'
    e.innerHTML = '<i></i><span></span><small></small>'
    e.querySelector('i').textContent = p.icon
    e.querySelector('span').textContent = p.name
    // A tap or click on a sign close by goes in, as Enter does.
    e.addEventListener('pointerdown', ev => { if (e.classList.contains('knock')) { ev.stopPropagation(); knock(p) } })
    root.append(e)
    return e
  })
  const v = new Vector3()
  const seen = places.map(() => 0)
  let then = 0
  const touch = matchMedia?.('(pointer: coarse)').matches
  return {
    update(hero, camera, hide) {
      root.style.display = hide ? 'none' : ''
      const now = performance.now()/1000, dt = Math.min(.1, then ? now-then : 0); then = now
      if (hide) return
      places.forEach((p, i) => {
        const e = signs[i], d = Math.hypot(p.door.x-hero.x, p.door.z-hero.z)
        v.set(p.door.x, hero.y+3.2+Math.min(30, d*.04), p.door.z).project(camera)
        const want = signShows(d, v) ? 1 : 0
        seen[i] += Math.sign(want-seen[i])*Math.min(Math.abs(want-seen[i]), dt*SIGN.fade)
        const on = seen[i] > .01 && v.z < 1
        e.style.display = on ? '' : 'none'
        if (!on) return
        e.style.opacity = seen[i].toFixed(2)
        const can = d <= DOOR.knock
        e.classList.toggle('close', d < 12)
        e.classList.toggle('knock', can)
        e.querySelector('small').textContent = can ? (device() === 'gamepad' ? 'D-pad ↓ to go in' : touch ? 'Tap to go in' : 'Enter ⏎ to go in') : d < 12 ? 'walk up to the door' : Math.round(d)+' m'
        e.style.transform = `translate(${(v.x*.5+.5)*innerWidth}px,${(-v.y*.5+.5)*innerHeight}px) translate(-50%,-100%)`
      })
    },
  }
}
