// The dance wheel. G opens it in the middle of the screen with the dances
// round a ring; moving toward one picks it, closes the wheel and starts it.
//
// With the mouse captured for the view there is no cursor, so the wheel
// keeps its own: the movement is summed into a dot from the centre, and the
// dance it points at is picked once the dot reaches the ring. With a free
// cursor, moving onto a dance (or clicking it) picks it. The number keys
// pick too, the centre stops the dance, and G or Escape closes the wheel.
// On a touch screen the Dance button opens it: a tap on a dance picks it, a
// tap on the centre stops the dance or, with none playing, closes the wheel.

const RING = 150, PICK = 118, AIM = 34, GRACE = 160

// Each dance's mark, drawn in strokes of the text colour so it follows the
// highlight. A dance without one shows its number key.
const svg = body => `<svg viewBox="0 0 32 32" aria-hidden="true">${body}</svg>`
const ICONS = {
  // A shoe up on its toe, sliding back past speed lines.
  moonwalk: svg(`<g transform="rotate(-22 17 22)"><path d="M7 23V15.5Q7 13.5 9 13.5H12L15 16.5Q21 18 26 19.2Q28.6 19.9 28.2 23Z"/><path d="M7 23H28.2" class="sole"/></g><path d="M2 11H6M1 15.5H4.5M2.5 20H5"/>`),
  // Hands behind the head, elbows wide, hips thrown to one side.
  sway: svg(`<circle cx="16" cy="8" r="3.2"/><path d="M11.5 14.5L7 9.5L13.5 6.5M20.5 14.5L25 9.5L18.5 6.5"/><path d="M11.5 14.5H20.5M16 14.5Q14.5 18.5 17.5 21.5M17.5 21.5L13.5 24.5L15 29M17.5 21.5L20.5 29"/><path d="M8 20Q6 22.5 8 25M26 18.5Q28 21 26 23.5"/>`),
  // A hand made into a gun, thumb up and index out, a burst at the tip.
  gun: svg(`<path d="M13 12.5H26Q27.6 12.5 27.6 14T26 15.5H16.5"/><path d="M13 12.5L12.2 7Q12 5.2 10.6 5.6Q9.6 6 9.7 7.6L10 12.5"/><path d="M10 12.5Q6 12.5 6 16.5V18.5Q6 22 9.5 22H15Q16.8 22 16.8 20.3Q16.8 18.7 15.3 18.7Q16.8 18.7 16.8 17.1Q16.8 15.5 15 15.5"/><path d="M3 15V23"/><path d="M29.5 9.5L31 8M30 14H31.5M29.5 18.5L31 20"/>`),
  // An open hand raised, with the arcs of its wave.
  wave: svg(`<path d="M11 27Q7 23 7.5 17.5V13Q7.5 11.5 9 11.5T10.5 13V17M10.5 16V8.5Q10.5 7 12 7T13.5 8.5V15.5M13.5 15.5V6.5Q13.5 5 15 5T16.5 6.5V15.5M16.5 15.5V8Q16.5 6.5 18 6.5T19.5 8V19Q19.5 25 15 27.5"/><path d="M23 6Q26 8.5 26 12.5M25.5 3Q29.5 7 29.5 12.5"/>`),
  // A heart, drawn the way the arms make it.
  heart: svg(`<path d="M16 27.5Q4 19.5 4 11.5Q4 6 9.5 6Q13.5 6 16 10Q18.5 6 22.5 6Q28 6 28 11.5Q28 19.5 16 27.5Z"/>`),
  // A boxing glove, cuff below, thumb along the side.
  box: svg(`<path d="M9 21V12Q9 5 16.5 5Q24 5 24 12V17Q24 21 20 21Z"/><path d="M9 15.5Q6 15.5 6 18.5T9 21"/><path d="M10 21V27.5H22V21M10 24.5H22"/>`),
  stop: svg(`<rect x="9" y="9" width="14" height="14" rx="2.5" class="fill"/>`)
}

const style = `
.dance-wheel {
  --ink:#201b34; --sheet:#ffedcf; --sun:#ffbd75; --pop:#ef6161;
  position:fixed; inset:0; z-index:4; display:grid; place-items:center;
  pointer-events:none; user-select:none; -webkit-user-select:none;
  font:italic 800 15px/1 'Barlow Condensed',sans-serif; color:var(--sheet);
}
.dance-wheel[hidden] {display:none}
.dance-wheel .disc {
  position:absolute; left:50%; top:50%; margin:-${RING+60}px;
  width:${2*RING+120}px; height:${2*RING+120}px; border-radius:50%;
  background:radial-gradient(circle,#161328d9 0 46%,#16132899 47% 70%,transparent 71%);
  transform:scale(var(--wheel-scale,1));
  animation:dance-wheel-in .14s ease-out both;
}
@keyframes dance-wheel-in {
  from {transform:scale(var(--wheel-enter-scale,.86)); opacity:0}
  to {transform:scale(var(--wheel-scale,1)); opacity:1}
}
@media (prefers-reduced-motion:reduce) {.dance-wheel .disc {animation:none}}
.dance-wheel button {
  position:absolute; left:50%; top:50%; width:92px; height:92px; margin:-46px;
  display:grid; place-content:center; gap:3px; text-align:center;
  border:2px solid #ffedcf55; border-radius:50%; background:#201b34e6; color:inherit;
  font:inherit; text-transform:uppercase; letter-spacing:.02em; cursor:pointer;
  pointer-events:auto; transition:transform .08s, background .08s, color .08s;
}
.dance-wheel button kbd {
  font:600 11px/1 Barlow,sans-serif; font-style:normal; opacity:.6;
}
.dance-wheel svg {
  width:42px; height:42px; justify-self:center; fill:none; stroke:currentColor;
  stroke-width:2; stroke-linecap:round; stroke-linejoin:round;
}
.dance-wheel svg .fill {fill:currentColor; stroke:none}
.dance-wheel svg .sole {stroke-width:3.2}
.dance-wheel .centre svg {width:30px; height:30px}
.dance-wheel button.on {border-color:var(--sun)}
.dance-wheel button.aim {background:var(--sun); color:var(--ink)}
.dance-wheel .centre {width:112px; height:112px; margin:-56px; background:var(--ink)}
.dance-wheel .centre small {font:500 11px/1.2 Barlow,sans-serif; text-transform:none; opacity:.7}
.dance-wheel .dot {
  position:absolute; left:50%; top:50%; width:12px; height:12px; margin:-6px;
  border-radius:50%; background:var(--sun); box-shadow:0 0 0 3px #201b34aa;
}
`

export function danceWheel({dances, pick}) {
  const sheet = document.createElement('style')
  sheet.textContent = style
  document.head.append(sheet)
  const root = document.createElement('div')
  root.className = 'dance-wheel'
  root.hidden = true
  root.innerHTML = `<div class="disc"><span class="dot"></span></div>`
  const disc = root.firstChild, dot = disc.firstChild
  const centre = document.createElement('button')
  centre.className = 'centre'
  disc.append(centre)
  const items = dances.map((dance, i) => {
    const button = document.createElement('button')
    const angle = i/dances.length*2*Math.PI - Math.PI/2
    button.style.transform = `translate(${RING*Math.cos(angle)}px,${RING*Math.sin(angle)}px)`
    button.innerHTML = `${ICONS[dance.id] ?? `<kbd>${i+1}</kbd>`}<span>${dance.label}</span>`
    button.title = `${dance.label} (${i+1})`
    button.addEventListener('pointerenter', () => hover(i))
    button.addEventListener('click', () => choose(dance.id))
    disc.append(button)
    return {dance, button, angle}
  })
  centre.addEventListener('click', () => playing ? choose(null) : show(false))
  document.body.append(root)

  let open = false, opened = 0, moved = false, vx = 0, vy = 0, aimed = -1, playing = null, scale = 1

  function resize() {
    scale=Math.max(0,Math.min(1,(window.innerWidth-24)/(2*RING+120),(window.innerHeight-24)/(2*RING+120)))
    disc.style.setProperty('--wheel-scale',scale)
    disc.style.setProperty('--wheel-enter-scale',scale*.86)
  }
  resize()

  function place(button, i) {
    const {angle} = items[i]
    const scale = i === aimed ? ' scale(1.12)' : ''
    button.style.transform = `translate(${RING*Math.cos(angle)}px,${RING*Math.sin(angle)}px)${scale}`
  }
  function aim(i) {
    aimed = i
    items.forEach(({button}, k) => {
      button.classList.toggle('aim', k === i)
      place(button, k)
    })
  }
  function show(now) {
    open = now
    root.hidden = !now
  }
  function choose(id) {
    if (!open) return
    show(false)
    playing = id
    pick(id)
  }
  // Only a real move picks: a wheel that opens under a resting cursor waits.
  function hover(i) {
    if (open && moved && !document.pointerLockElement && performance.now()-opened > GRACE) choose(items[i].dance.id)
  }

  // Captured mouse: steer the wheel's own dot with the movement.
  function move(e) {
    if (!open) return
    if (e.movementX || e.movementY) moved = true
    if (!document.pointerLockElement) return
    vx += e.movementX
    vy += e.movementY
    const length = Math.hypot(vx, vy)
    const ring=RING*scale
    if (length > ring) {
      vx *= ring/length
      vy *= ring/length
    }
    dot.style.transform = `translate(${vx}px,${vy}px)`
    if (length < AIM*scale) return aim(-1)
    const angle = Math.atan2(vy, vx) + Math.PI/2
    const i = (Math.round(angle/(2*Math.PI)*items.length) % items.length + items.length) % items.length
    aim(i)
    if (length >= PICK*scale) choose(items[i].dance.id)
  }
  function key(e) {
    if (!open) return
    const n = /^Digit([1-9])$/.exec(e.code)?.[1]
    if (n && items[n-1]) {
      e.preventDefault()
      e.stopImmediatePropagation()
      choose(items[n-1].dance.id)
    } else if (e.code === 'Digit0') {
      e.preventDefault()
      e.stopImmediatePropagation()
      choose(null)
    }
  }
  window.addEventListener('mousemove', move)
  window.addEventListener('resize', resize)
  window.addEventListener('keydown', key, {capture:true})

  return {
    get open() { return open },
    // G: open the wheel, or close it again.
    toggle(current) {
      if (open) return show(false)
      playing = current ?? null
      opened = performance.now()
      moved = false
      vx = vy = 0
      dot.style.transform = ''
      dot.hidden = !document.pointerLockElement
      items.forEach(({dance, button}) => button.classList.toggle('on', dance.id === playing))
      const touch = matchMedia('(pointer: coarse)').matches
      const hint = document.pointerLockElement ? 'move to pick' : touch ? 'tap to pick' : 'point to pick'
      centre.innerHTML = playing ? `${ICONS.stop}<span>Stop</span>` : `<span>Dance</span><small>${hint}</small>`
      // A touch screen has no G or Escape: the centre closes the wheel.
      centre.disabled = !playing && !touch
      aim(-1)
      show(true)
    },
    close() { show(false) },
    dispose() {
      window.removeEventListener('mousemove', move)
      window.removeEventListener('resize', resize)
      window.removeEventListener('keydown', key, {capture:true})
      root.remove()
      sheet.remove()
    }
  }
}
