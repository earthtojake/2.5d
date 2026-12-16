import { minimap } from './minimap.js'
import { cityName } from '../../map.js'
import { Vector3 } from 'three'

// The HUD's tokens are on :root (street/hud.js); each use here names its
// value too, for a page that runs without that sheet.
const style = `
.ink-route {
  --left:env(safe-area-inset-left,0px);
  --top:env(safe-area-inset-top,0px);
  --in:var(--pop,cubic-bezier(.2,.9,.3,1.15));
  position:fixed;
  inset:0;
  z-index:1;
  color:var(--paper,#ffedcf);
  font:500 14px/1.25 Barlow,sans-serif;
  pointer-events:none;
  user-select:none;
  -webkit-user-select:none;
}
.ink-route[hidden], .ink-route [hidden] {display:none!important}
.ink-route {--map:clamp(84px,11vw,124px)}
.ink-route .map {
  position:absolute;
  top:calc(var(--top) + clamp(12px, 2.4vh, 28px));
  left:calc(var(--left) + clamp(12px, 2vw, 36px));
  width:var(--map);
  height:var(--map);
  border-radius:50%;
  filter:drop-shadow(0 3px 0 #161328a0);
}
.ink-route .quill {display:block;width:33px;height:22px;margin:auto}
.ink-route .hint {
  position:absolute;
  top:calc(var(--top) + 20vh);
  left:50%;
  display:flex;
  flex-direction:column;
  align-items:center;
  max-width:calc(100% - 24px);
  white-space:nowrap;
  font:italic 800 21px/1 'Barlow Condensed',sans-serif;
  letter-spacing:.02em;
  text-transform:uppercase;
  transform:translateX(-50%) rotate(-1deg);
  animation:ink-hint .2s var(--in) both;
}
/* The title card: the city's name, large, on the torn plate with the
   halftone, and the line under it. */
.ink-route .hint .city {
  padding:10px 28px 12px;
  font-size:clamp(40px,7.5vmin,66px);
  color:var(--paper,#ffedcf);
  text-shadow:-2px 1.5px 0 var(--misprint,#ff5367);
  background:radial-gradient(var(--ink,#201b34) 1px,transparent 1.4px) 0 0/5px 5px,var(--plate,#161328e0);
  clip-path:polygon(2% 3%,91% 0,84% 2%,100% 1%,97% 87%,98% 83%,97% 95%,52% 100%,0 95%,1% 52%,0 60%);
}
.ink-route .hint .line {
  margin-top:-3px;
  padding:7px 18px 9px;
  color:var(--ink,#201b34);
  background:var(--sun,#ffbd75);
  clip-path:polygon(1% 8%,100% 0,99% 57%,100% 45%,99% 93%,12% 100%,15% 97%,0 100%);
}
/* Gone, it fades, faster than it came. */
.ink-route .hint.fading[hidden] {display:flex!important;animation:ink-hint-out .14s ease-in both}
@keyframes ink-hint {from {opacity:0;transform:translateX(-50%) translateY(8px) rotate(-1deg)}}
@keyframes ink-hint-out {to {opacity:0;transform:translateX(-50%) translateY(8px) rotate(-1deg)}}
@keyframes ink-hint-fade {from {opacity:0}}
@keyframes ink-hint-out-fade {to {opacity:0}}
/* The city list open (live.js): the card steps aside until it closes. */
.ink-route .hint > * {transition:opacity .25s}
body:has(.ink-city.open) .ink-route .hint > * {opacity:0}
@media(prefers-reduced-motion:reduce){
  .ink-route .hint {animation:ink-hint-fade .2s both}
  .ink-route .hint.fading[hidden] {animation:ink-hint-out-fade .14s both}
  .ink-route .hint > * {transition:none}
}
/* A large screen: a quarter larger, growing up from its foot. */
@media(min-width:1280px) and (min-height:640px){
  .ink-route .hint {scale:1.25;transform-origin:0 100%}
}
/* The pointer to the goal: alert red to a street incident, guide teal to
   anything else (a goal with kind 'route'). */
.ink-route .tip {
  --l:29px;--r:29px;--b:42px;--t:22px;
  --tip:var(--alert,#ff5b5b);
  position:absolute;
  width:96px;
  margin:-26px 0 0 -48px;
  left:clamp(calc(var(--left) + var(--l)),var(--x),calc(100% - env(safe-area-inset-right,0px) - var(--r)));
  top:calc(clamp(calc(var(--top) + var(--t)),var(--y),calc(100% - env(safe-area-inset-bottom,0px) - var(--b))) + var(--dy,0px));
  text-align:center;
  filter:drop-shadow(0 1px 1px #160e23aa);
}
.ink-route .tip.thumbs {
  --edge:clamp(18px,5vw,60px);
  --base:clamp(20px,6vh,64px);
  --l:calc(var(--edge) + 138px);
  --r:calc(var(--edge) + 122px);
  --b:calc(var(--base) + 172px);
  --t:87px;
}
@media(max-aspect-ratio:1/1),(max-width:500px) {
  .ink-route .tip.thumbs {--l:29px;--r:29px;--b:calc(var(--base) + 276px)}
}
.ink-route .tip.route {--tip:var(--guide,#47d8c7)}
.ink-route .tip svg {display:block;width:62px;height:54px;margin:auto;overflow:visible}
.ink-route .tip .body {fill:var(--tip);stroke:var(--ink,#201b34)}
.ink-route .tip .glint {fill:var(--paper,#ffedcf);fill-opacity:.6}
.ink-route .tip .quill .web {fill:var(--tip)}
.ink-route .tip .quill .gold {fill:var(--sun,#ffbd75)}
.ink-route .tip .quill .glint {fill-opacity:1}
/* It pulses three times when it comes, then holds still. */
.ink-route .tip .pulse {animation:ink-pulse 1.1s ease-in-out 3}
@keyframes ink-pulse {50% {scale:1.12}}
@media(prefers-reduced-motion:reduce){.ink-route .tip .pulse {animation:none}}
.ink-route .tip.past svg {filter:drop-shadow(0 1px 2px #130c24)}
.ink-route .tip .chevron {display:none;width:44px;height:30px;margin:2px auto 0}
.ink-route .tip.mark {translate:0 -100%;margin-top:-6px}
.ink-route .tip.mark .chevron {display:block}
.ink-route .tip.mark .quill {display:none!important}
.ink-route .tip.ready {translate:0 0;margin-top:calc(8vmin - 14px)}
.ink-route .tip.ready svg {display:none!important}
.ink-route .range {
  display:inline-block;
  color:var(--paper);
  font:italic 800 25px/1 'Barlow Condensed',sans-serif;
  padding:4px 10px 5px;
  border:2px solid var(--tip);
  white-space:nowrap;
  background:var(--plate,#161328e0);
  clip-path:var(--cut,polygon(0 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%));
}
@media(max-height:480px),(max-width:450px){
  .ink-route .hint {font-size:18px}
}
/* A phone held upright: the card goes below the top row, the map, the
   pause button and the city chip under it (live.js). */
@media(max-aspect-ratio:3/4){
  .ink-route .hint {top:calc(var(--top) + max(20vh,168px))}
}
/* A short screen (a phone on its side): up in the top row, between the map
   and the corner, to stay above the player's head. */
@media(max-height:480px) and (min-aspect-ratio:3/2){
  .ink-route .hint {top:calc(var(--top) + 14px)}
}
`

const markup = `<style>${style}</style>
  <div class="hint" role="status" hidden><span class="city"></span><span class="line">The streets need you</span></div>
  <div class="tip" aria-hidden="true">
    <svg class="arrow pulse" viewBox="0 0 32 28">
      <path class="body" stroke-width="3" stroke-linejoin="round" d="M2 2L31 14L2 26L9 14Z"/>
      <path class="glint" d="M6 5L26 14L11 13Z"/>
    </svg>
    <svg class="quill" viewBox="0 0 38 24" aria-hidden="true">
      <path class="web" d="M4 9Q13 10 16 17Q9 16 7 13L13 14Q6 12 4 9M22 17Q25 11 34 9L27 14L32 13Q26 17 22 17M12 18L16 19L12 20Z M21 19L27 18L25 20Z"/>
      <path class="gold" d="M1 2C6 6 17 3 17 17Q14 11 10 10L14 10Q6 9 1 2M21 17C20 4 29 9 37 2L31 9L24 12L30 10Z"/>
      <path class="glint" d="M2 3Q16 5 16 12Q13 8 2 3M22 12Q24 7 35 4Z"/>
    </svg>
    <span class="range"></span>
    <svg class="chevron pulse" viewBox="0 0 28 18">
      <path class="body" stroke-width="2.6" stroke-linejoin="round" d="M2 2L14 8L26 2L14 16Z"/>
    </svg>
  </div>`

const text = (node,value)=>{ if (node.textContent!==value) node.textContent=value }

export function hud(blocks,water) {
  const root = document.createElement('aside')
  let controls = null
  root.className='ink-route'
  root.setAttribute('aria-label','Map and pointer')
  root.innerHTML=markup
  const get = s=>root.querySelector(s)
  const hint=get('.hint')
  get('.hint .city').textContent=cityName()
  let fade=0
  const tip=get('.tip'),arrow=get('.tip .arrow'),range=get('.range')
  const ghost=get('.tip .quill')
  const local = new Vector3(), head = new Vector3(), feet = new Vector3()
  const map = minimap(root,blocks,water)
  document.body.append(root)

  // On a touch screen keep the pointer and its distance off the controls
  // and the map: slide it up off the stick and buttons, down off the pause
  // button and the map, still pointing the same way. On any screen, keep
  // it off the strip of controls while that shows, the radio card while it
  // shows (sound/radio-card.js) and the city chip (live.js).
  const zone=Object.assign([],{at:-1e9})
  function clear() {
    const thumbs=tip.classList.contains('thumbs')
    const strip=controls?.querySelector('.play:not([hidden]) .cue:not([hidden])')
    const cue=strip && +getComputedStyle(strip).opacity>.05 ? strip.getBoundingClientRect() : null
    const radio=document.querySelector('.ink-radio.on'),live=radio?radio.getBoundingClientRect():null
    const city=document.querySelector('.ink-city.on .chip'),place=city&&getComputedStyle(city).visibility==='visible'?city.getBoundingClientRect():null
    const near=[cue,live,place].filter(r=>r?.width)
    if (!thumbs && !near.length) { if (shift) tip.style.setProperty('--dy','0px'); shift=0; return }
    // The controls move only on a resize or under a thumb: measure them
    // about once a second, leaving out a stick that follows the thumb.
    const now=performance.now()
    if (!thumbs) zone.length=0, zone.at=-1e9
    else if (zone.width!==innerWidth || zone.height!==innerHeight || now-zone.at>1000) {
      zone.length=0
      zone.width=innerWidth; zone.height=innerHeight; zone.at=now
      for (const node of controls.querySelectorAll(':is(.stick:not(.moving),[data-hold],.pause)'))
        zone.push(node.getBoundingClientRect())
      if (!map.canvas.hidden) zone.push(map.canvas.getBoundingClientRect())
    }
    tip.style.setProperty('--dy','0px')
    const box=tip.getBoundingClientRect()
    let dy=0
    for (let pass=0;pass<2;pass++) for (const r of [...zone,...near]) {
      if (!r.width || r.right<box.left-6 || r.left>box.right+6) continue
      const top=box.top+dy, bottom=box.bottom+dy
      if (bottom<r.top-6 || top>r.bottom+6) continue
      dy=r.top+r.bottom>innerHeight ? r.top-6-box.bottom : r.bottom+6-box.top
    }
    shift=dy
    tip.style.setProperty('--dy',Math.round(dy)+'px')
  }
  let shift=0

  // Keep the direction to the next column on screen, including directly
  // behind the camera. With the light in sight the pointer disappears.
  function guide(camera,target,motor,ready=false) {
    if (!target) { tip.hidden=true; return }
    const {point}=target
    const d=camera.position.distanceTo(point)
    const projection=camera.projectionMatrix.elements
    local.copy(point).applyMatrix4(camera.matrixWorldInverse)
    let x=local.x*projection[0], y=-local.y*projection[5]
    const inView=local.z<0 && Math.abs(x)<-.91*local.z && Math.abs(y)<-.88*local.z
    // How big the checkpoint looks: its radius as a share of half the
    // picture's height. Big and in plain sight, it needs no marker. Small,
    // far, or behind a building, a chevron and the distance sit over it.
    const size=(target.r||0)*projection[5]/Math.max(.001,-local.z)
    const seen=!motor || motor.cast(camera.position,point,.03)>d-.4
    // On the summit the tag stays on the first one and says how far down
    // it is, so it reads as a dive and not as a target up in the sky.
    tip.hidden=!ready && inView && seen && size>.14
    if (tip.hidden) return
    tip.classList.toggle('route',target.kind==='route')
    tip.classList.toggle('mark',inView && !ready)
    if (inView && !ready) y-=Math.min(size,.5)*-local.z
    if (local.z>0) {
      x+=Math.sign(x||1)*local.z
      y*=.23
    }
    const scale=inView ? -local.z : Math.max(.0001,Math.hypot(x/.83,y/.69))
    const px=.5+.5*x/scale
    let py=.5+.5*y/scale
    // The marker over a small sphere never sits on Rook: when the sphere is
    // behind him, it goes above his head.
    if (inView && !ready && motor) {
      head.copy(motor.position).y+=2.6
      feet.copy(motor.position).y-=.3
      head.project(camera); feet.project(camera)
      const hx=.5+.5*head.x, top=.5-.5*head.y, bottom=.5-.5*feet.y
      const wide=70/Math.max(1,innerWidth), tall=80/Math.max(1,innerHeight)
      if (head.z<1 && Math.abs(px-hx)<wide && py>top && py-tall<bottom) py=top-.01
    }
    tip.style.setProperty('--x',px*100+'%')
    tip.style.setProperty('--y',py*100+'%')
    controls ??= document.querySelector('.ink-controls')
    tip.classList.toggle('thumbs',!!controls?.classList.contains('touch'))
    tip.classList.toggle('past',inView)
    tip.classList.toggle('ready',ready && inView)
    arrow.style.display=inView?'none':''
    ghost.style.display=inView?'':'none'
    if (!inView) arrow.style.transform='rotate('+Math.atan2(y,x*camera.aspect)+'rad)'
    clear()
    const meters=motor ? motor.position.distanceTo(point) : d
    const drop=motor ? Math.round(motor.position.y-point.y) : 0
    text(range,ready && drop>20 ? '\u2193 '+drop+' m' : Math.round(meters)+' m')
  }

  function draw(camera,run) {
    root.hidden=false
    // The card goes at once, for whatever reads it, and fades out on screen.
    if (hint.hidden!==!run.hint) {
      hint.hidden=!run.hint
      clearTimeout(fade)
      hint.classList.toggle('fading',!run.hint)
      if (!run.hint) fade=setTimeout(()=>hint.classList.remove('fading'),200)
    }
    map.canvas.hidden=false
    root.classList.add('mapped')
    map.draw(run,camera,run.t,!!run.goal)
    guide(camera,run.goal,run.motor)
  }
  return {draw,hide(){root.hidden=true}}
}
