import { Vector3 } from 'three'
import { DOOR } from './places.js'

// Each place's sign over its door in the street, from a block away; close
// to, how to go in.
const css = `
.ink-places{position:fixed;inset:0;pointer-events:none;z-index:6}
.ink-places .sign{position:absolute;left:0;top:0;display:flex;align-items:center;gap:6px;padding:3px 9px 3px 4px;white-space:nowrap;
  background:#161328d8;color:var(--paper,#ffedcf);font:italic 800 14px 'Barlow Condensed',sans-serif;text-transform:uppercase;
  letter-spacing:.03em;border-left:3px solid var(--sun,#ffbd75);will-change:transform}
.ink-places .sign i{display:grid;place-items:center;width:20px;height:20px;border-radius:50%;background:var(--sun,#ffbd75);
  color:var(--ink,#221c2d);font-style:normal;font-size:12px}
.ink-places .sign small{font:600 11px 'Barlow',sans-serif;text-transform:none;opacity:.75;margin-left:4px}
.ink-places .sign.close{background:var(--paper,#ffedcf);color:var(--ink,#221c2d)}
`
export function placesHud(places) {
  const style = document.createElement('style'); style.textContent = css; document.head.append(style)
  const root = document.createElement('div'); root.className = 'ink-places'
  document.body.append(root)
  const signs = places.map(p => {
    const e = document.createElement('div'); e.className = 'sign'
    e.innerHTML = '<i></i><span></span><small></small>'
    e.querySelector('i').textContent = p.icon
    e.querySelector('span').textContent = p.name
    root.append(e)
    return e
  })
  const v = new Vector3()
  return {
    update(hero, camera, hide) {
      root.style.display = hide ? 'none' : ''
      if (hide) return
      places.forEach((p, i) => {
        const e = signs[i], d = Math.hypot(p.door.x-hero.x, p.door.z-hero.z)
        v.set(p.door.x, hero.y+3.2+Math.min(30, d*.04), p.door.z).project(camera)
        const show = d < DOOR.see && v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1
        e.style.display = show ? '' : 'none'
        if (!show) return
        e.classList.toggle('close', d < 12)
        e.querySelector('small').textContent = d < 12 ? 'walk in' : Math.round(d)+' m'
        e.style.transform = `translate(${(v.x*.5+.5)*innerWidth}px,${(-v.y*.5+.5)*innerHeight}px) translate(-50%,-100%)`
      })
    },
  }
}
