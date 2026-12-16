import { cities, mapName, chooseMap } from '../map.js'

// The city switch in the top-right corner: which city this is, and the
// way to the other. (The count of players that once sat beside it is gone,
// with its styles: this game has no online play.)

const style = `
/* The city switcher: one HUD plate (street/hud.js has the tokens) at the top
   of the right-hand column. The column stacks with a 10px gap, each item in
   its own place: on a touch screen the pause button, this chip, then the
   radio card (sound/radio-card.js); on a desktop this chip, the pause button
   that waits unseen for a mouse, then the radio card. It opens to the two
   cities, under it. Not in a frame: the full game has it. */
.ink-city {
  --top:env(safe-area-inset-top,0px);
  --right:env(safe-area-inset-right,0px);
  --in:var(--pop,cubic-bezier(.2,.9,.3,1.15));
  position:fixed;
  z-index:4;
  top:calc(var(--top) + 12px);
  right:calc(var(--right) + 14px);
  display:flex;
  flex-direction:column;
  align-items:flex-end;
  font:italic 800 17px/1 'Barlow Condensed',sans-serif;
  letter-spacing:.02em;
  text-transform:uppercase;
  color:var(--paper,#ffedcf);
  user-select:none;
  -webkit-user-select:none;
  opacity:0;
  visibility:hidden;
  transform:translateY(8px);
  transition:opacity .14s ease-in,transform .14s ease-in,visibility 0s .14s;
}
.ink-city.on {opacity:1;visibility:visible;transform:none;transition:opacity .2s var(--in),transform .2s var(--in)}
.ink-city button {
  display:flex;
  align-items:center;
  min-height:44px;
  margin:0;
  padding:0;
  border:0;
  background:none;
  color:inherit;
  font:inherit;
  letter-spacing:inherit;
  text-transform:inherit;
  cursor:pointer;
  pointer-events:auto;
  touch-action:manipulation;
  -webkit-tap-highlight-color:transparent;
}
.ink-city button:focus {outline:none}
.ink-city .chip {
  display:flex;
  align-items:center;
  gap:7px;
  padding:8px 12px 8px 13px;
  background:var(--plate,#161328e0);
  clip-path:var(--cut,polygon(0 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%));
  white-space:nowrap;
  transition:background .14s;
}
.ink-city .chip svg {width:11px;height:8px;fill:var(--sun,#ffbd75);transition:transform .2s}
.ink-city .open .chip svg {transform:rotate(180deg)}
/* The plate's cut would clip an outline: the ring is drawn inside it. */
.ink-city .toggle:focus-visible .chip,.ink-city .menu button:focus-visible {box-shadow:inset 0 0 0 2px var(--sun,#ffbd75)}
@media (hover:hover) {.ink-city .toggle:hover .chip {background:var(--ink,#201b34)}}
.ink-city .menu {
  display:flex;
  flex-direction:column;
  min-width:100%;
  margin-top:2px;
  padding:5px;
  background:var(--plate,#161328e0);
  clip-path:var(--cut,polygon(0 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%));
}
.ink-city .menu[hidden] {display:none}
.ink-city .menu button {justify-content:space-between;gap:12px;padding:0 10px;white-space:nowrap}
.ink-city .menu button[aria-checked="true"] {color:var(--sun,#ffbd75)}
.ink-city .menu button svg {width:14px;height:14px;fill:currentColor;visibility:hidden}
.ink-city .menu button[aria-checked="true"] svg {visibility:visible}
@media (hover:hover) {.ink-city .menu button:hover {background:#ffedcf1a}}
body:has(.ink-controls.touch) .ink-city {top:calc(var(--top) + 68px);font-size:15px}
body:has(.ink-controls.touch) .ink-city .chip {padding:7px 10px 7px 11px}
/* A phone on its side has the action buttons down the right: the pause
   button goes to the foot of the column, clear of the reach a thumb on them
   is read with (input/cluster.js), and this chip takes the top. Open, the
   two cities lie in a row to the switcher's left, clear of the jump button. */
@media (max-height:575px) and (min-width:420px) {
  body:has(.ink-controls.touch) .ink-controls .play .pause {top:auto;bottom:calc(var(--bottom) + 16px)}
  body:has(.ink-controls.touch) .ink-city {top:calc(var(--top) + 12px)}
  body:has(.ink-controls.touch) .ink-city .menu {position:absolute;top:0;right:calc(100% + 6px);flex-direction:row;margin-top:0;min-width:0}
}
/* Shorter still, the buttons fill the column: the pause button keeps the
   top corner and the switcher sits beside it. */
@media (max-height:350px) and (min-width:420px) {
  body:has(.ink-controls.touch) .ink-controls .play .pause {top:calc(var(--top) + 12px);bottom:auto}
  body:has(.ink-controls.touch) .ink-city {right:calc(var(--right) + 68px)}
}
/* A narrow screen: the race clock reaches it, and it gives way during a run. */
@media (max-width:380px) {
  body:has(.ink-route .watch:not([hidden])) .ink-city {opacity:0;visibility:hidden}
}
body:has(>#open-full) .ink-city {display:none}
@media (prefers-reduced-motion:reduce) {
  .ink-city,.ink-city.on {transform:none}
  .ink-city {transition:opacity .14s,visibility 0s .14s}
  .ink-city.on {transition:opacity .2s}
  .ink-city .chip,.ink-city .chip svg {transition:none}
}
`

const caret = '<svg viewBox="0 0 11 8" aria-hidden="true"><path d="M0 0h11L5.5 8z"/></svg>'
const tick = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m2.6 12.6 2.3-2.2 4.6 4.5L19.4 4l2.2 2.3L9.6 19.8z"/></svg>'

export function citySwitch({current = mapName, choose = chooseMap} = {}) {
  const sheet = document.createElement('style')
  sheet.textContent = style
  document.head.append(sheet)
  const here = cities.find(c=>c.name === current) ?? cities[0]
  const root = document.createElement('nav')
  root.className = 'ink-city'
  root.setAttribute('aria-label','City')
  root.innerHTML = `<button type="button" class="toggle" aria-haspopup="menu" aria-expanded="false">`+
    `<span class="chip"><span class="name"></span>${caret}</span></button>`+
    `<div class="menu" role="menu" hidden>${cities.map(c=>
      `<button type="button" role="menuitemradio" data-city="${c.name}" aria-checked="${c === here}"><span></span>${tick}</button>`).join('')}</div>`
  root.querySelector('.name').textContent = here.label
  for (const c of cities) root.querySelector(`[data-city="${c.name}"] span`).textContent = c.label
  root.querySelector('.toggle').setAttribute('aria-label','City: '+here.label+', change city')
  const toggle = root.querySelector('.toggle'), menu = root.querySelector('.menu')
  let visible = false
  document.body.append(root)

  function open(on, focus) {
    menu.hidden = !on
    root.classList.toggle('open',on)
    toggle.setAttribute('aria-expanded',String(on))
    if (on && focus) menu.querySelector('[aria-checked="true"]').focus()
    // The focus leaves, so Space jumps again.
    if (!on && root.contains(document.activeElement)) document.activeElement.blur()
  }
  toggle.addEventListener('click',e=>{
    e.preventDefault()
    open(menu.hidden,e.detail === 0)
    if (e.detail) toggle.blur()
  })
  menu.addEventListener('click',e=>{
    const pick = e.target.closest('[data-city]')
    if (!pick) return
    e.preventDefault()
    open(false)
    if (pick.dataset.city !== here.name) choose(pick.dataset.city)
  })
  // Escape closes the list and does not pause.
  root.addEventListener('keydown',e=>{
    if (e.key !== 'Escape' || menu.hidden) return
    e.preventDefault()
    open(false)
  })
  // A tap or click anywhere else closes it.
  addEventListener('pointerdown',e=>{ if (!menu.hidden && !root.contains(e.target)) open(false) },{capture:true})

  function show(allowed) {
    const on = !!allowed
    if (on === visible) return
    root.classList.toggle('on',visible = on)
    if (!on) open(false)
  }
  return {show, open, node:root, get city() { return here.name }, end() { root.remove() }}
}
