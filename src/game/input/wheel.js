// The dance wheel. G opens it in the middle of the screen with the dances
// round a ring; moving toward one picks it, closes the wheel and starts it.
//
// With the mouse captured for the view there is no cursor, so the wheel
// keeps its own: the movement is summed into a dot from the centre, and the
// dance it points at is picked once the dot reaches the ring. With a free
// cursor, moving onto a dance (or clicking it) picks it. The number keys
// pick too, the centre stops the dance, and G or Escape closes the wheel.

const RING = 150, PICK = 118, AIM = 34, GRACE = 160

const style = `
.dance-wheel {
  --ink:#201b34; --sheet:#ffedcf; --sun:#ffbd75; --pop:#ef6161;
  position:fixed; inset:0; z-index:4; display:grid; place-items:center;
  pointer-events:none; user-select:none; -webkit-user-select:none;
  font:italic 800 15px/1 'Barlow Condensed',sans-serif; color:var(--sheet);
}
.dance-wheel[hidden] {display:none}
.dance-wheel .disc {
  position:relative; width:${2*RING+120}px; height:${2*RING+120}px; border-radius:50%;
  background:radial-gradient(circle,#161328d9 0 46%,#16132899 47% 70%,transparent 71%);
  animation:dance-wheel-in .14s ease-out both;
}
@keyframes dance-wheel-in {from {transform:scale(.86); opacity:0}}
@media (prefers-reduced-motion:reduce) {.dance-wheel .disc {animation:none}}
.dance-wheel button {
  position:absolute; left:50%; top:50%; width:92px; height:92px; margin:-46px;
  display:grid; place-content:center; gap:5px; text-align:center;
  border:2px solid #ffedcf55; border-radius:50%; background:#201b34e6; color:inherit;
  font:inherit; text-transform:uppercase; letter-spacing:.02em; cursor:pointer;
  pointer-events:auto; transition:transform .08s, background .08s, color .08s;
}
.dance-wheel button kbd {
  font:600 11px/1 Barlow,sans-serif; font-style:normal; opacity:.6;
}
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
    button.innerHTML = `<span>${dance.label}</span><kbd>${i+1}</kbd>`
    button.addEventListener('pointerenter', () => hover(i))
    button.addEventListener('click', () => choose(dance.id))
    disc.append(button)
    return {dance, button, angle}
  })
  centre.addEventListener('click', () => choose(null))
  document.body.append(root)

  let open = false, opened = 0, moved = false, vx = 0, vy = 0, aimed = -1, playing = null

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
    if (length > RING) {
      vx *= RING/length
      vy *= RING/length
    }
    dot.style.transform = `translate(${vx}px,${vy}px)`
    if (length < AIM) return aim(-1)
    const angle = Math.atan2(vy, vx) + Math.PI/2
    const i = (Math.round(angle/(2*Math.PI)*items.length) % items.length + items.length) % items.length
    aim(i)
    if (length >= PICK) choose(items[i].dance.id)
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
      centre.innerHTML = playing ? `<span>Stop</span><small>0</small>` : `<span>Dance</span><small>${document.pointerLockElement ? 'move to pick' : 'point to pick'}</small>`
      centre.disabled = !playing
      aim(-1)
      show(true)
    },
    close() { show(false) },
    dispose() {
      window.removeEventListener('mousemove', move)
      window.removeEventListener('keydown', key, {capture:true})
      root.remove()
      sheet.remove()
    }
  }
}
