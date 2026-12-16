// The station's name, for a moment, at the top right when the dial turns:
// the song and who made it, and a dot for each station along the dial.
// One plate of the HUD (street/hud.js has the tokens), stacked in the
// top-right column under the city chip and the pause button:
//   pause or city 12px, 44-46px tall, + 10px gap; the other, + 10px gap;
//   this card at 12 + 46 + 10 + 44 + 10 = 122px, whichever order they take.
const style = `
.ink-radio{--top:env(safe-area-inset-top,0px);--right:env(safe-area-inset-right,0px);
  position:fixed;top:calc(var(--top) + 122px);right:calc(var(--right) + 14px);z-index:1;
  max-width:min(280px,calc(100vw - 28px));padding:8px 12px 10px;
  pointer-events:none;user-select:none;text-align:right;color:var(--paper,#ffedcf);
  background:var(--plate,#161328e0);
  clip-path:var(--cut,polygon(0 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%));
  font:500 14px/1.25 Barlow,sans-serif;
  opacity:0;transform:translateY(8px);transition:opacity .14s ease-in,transform .14s ease-in}
.ink-radio.on{opacity:1;transform:none;
  transition:opacity .2s var(--pop,cubic-bezier(.2,.9,.3,1.15)),transform .2s var(--pop,cubic-bezier(.2,.9,.3,1.15))}
.ink-radio b{display:block;font:italic 800 21px/1 'Barlow Condensed',sans-serif;text-transform:uppercase;
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ink-radio span{display:block;margin-top:2px;opacity:.85;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ink-radio i{display:inline-block;width:7px;height:7px;margin:7px 0 0 5px;border-radius:50%;
  background:var(--paper,#ffedcf);opacity:.33}
.ink-radio i.on{background:var(--sun,#ffbd75);opacity:1;box-shadow:0 0 6px var(--sun,#ffbd75)}
/* In a frame the city chip is gone: under the pause button (controls.css). */
body:has(>#open-full) .ink-radio{top:calc(var(--top) + 106px)}
/* A phone on its side has the pause button at the foot of the column, or
   beside the city chip: the card goes straight under the chip. */
@media (max-height:575px) and (min-width:420px){
  body:has(.ink-controls.touch) .ink-radio{top:calc(var(--top) + 66px)}
}
@media (prefers-reduced-motion:reduce){
  .ink-radio,.ink-radio.on{transform:none;transition:opacity .2s}
}
`

export function radioCard(stations) {
  if (typeof document === 'undefined') return { show() {} }
  const css = document.createElement('style')
  css.textContent = style
  document.head.append(css)
  const card = document.createElement('div')
  card.className = 'ink-radio'
  card.setAttribute('aria-hidden', 'true')
  document.body.append(card)
  let timer
  function show(s, sound = true) {
    const name = document.createElement('b')
    name.textContent = s.name
    const by = document.createElement('span')
    by.textContent = sound ? s.by : 'Sound is off'
    const dots = stations.map(x => {
      const dot = document.createElement('i')
      if (x === s) dot.className = 'on'
      return dot
    })
    card.replaceChildren(name, by, ...dots)
    card.classList.add('on')
    card.removeAttribute('aria-hidden')
    clearTimeout(timer)
    timer = setTimeout(() => {
      card.classList.remove('on')
      card.setAttribute('aria-hidden', 'true')
    }, 2600)
  }
  return { show }
}
