// What a peer sends about itself — where it is, how it faces, how it moves —
// and a short history of it, sampled a little in the past so the rig glides
// between the messages instead of stepping with each one.
const room = 1e5, speed = 100

// A message is used only if every number in it is real. Absurd values are
// clamped: a peer is trusted for its position, not for its judgement.
export function sanitize(msg) {
  if (!msg || typeof msg !== 'object') return null
  const {p, yaw, v, mode} = msg
  if (!Array.isArray(p) || p.length < 3 || !p.every(Number.isFinite)) return null
  if (!Number.isFinite(yaw)) return null
  const move = Array.isArray(v) && v.length >= 3 && v.every(Number.isFinite) ? v : [0, 0, 0]
  const rate = Number.isFinite(msg.speed) ? msg.speed : 0
  const clamp = n => Math.max(-room, Math.min(room, n))
  const label = typeof msg.name === 'string' ? msg.name.replace(/[^\x20-\x7E]/g, '').trim().slice(0, 12) : ''
  return {
    x:clamp(p[0]), y:clamp(p[1]), z:clamp(p[2]), yaw,
    vx:Math.max(-speed, Math.min(speed, move[0])),
    vy:Math.max(-speed, Math.min(speed, move[1])),
    vz:Math.max(-speed, Math.min(speed, move[2])),
    speed:Math.max(0, Math.min(speed, rate)),
    mode:typeof mode === 'string' && mode.length <= 16 ? mode : 'air',
    ...(label ? {name: label} : {})
  }
}

// The short way round, so a turn through north does not spin the long way.
function shortWay(from, to) {
  const turn = ((to - from) % (2*Math.PI) + 2*Math.PI) % (2*Math.PI)
  return from + (turn > Math.PI ? turn - 2*Math.PI : turn)
}

export function peerState({delay = 120} = {}) {
  const held = []
  return {
    // Receive time decides the order: a message older than the last is stale.
    push(state, at) {
      if (held.length && at <= held[held.length-1].at) return
      held.push({state, at})
      if (held.length > 8) held.shift()
    },
    // Nothing to show until a message arrives. With one message in hand, show
    // it at once so a newly joined peer appears immediately; once a second
    // arrives, interpolate behind the render delay.
    sample(now) {
      if (!held.length) return null
      if (held.length === 1) return {...held[0].state}
      const at = now - delay
      if (at < held[0].at) return null
      let i = held.length - 1
      while (i > 0 && held[i].at > at) i--
      const a = held[i].state, next = held[i+1]
      if (!next) return {...a}
      const b = next.state
      const span = next.at - held[i].at
      const f = span > 0 ? (at - held[i].at) / span : 0
      const mix = (x, y) => x + (y - x) * f
      const turn = shortWay(a.yaw, b.yaw)
      return {
        x:mix(a.x, b.x), y:mix(a.y, b.y), z:mix(a.z, b.z),
        yaw:((a.yaw + (turn - a.yaw) * f) % (2*Math.PI) + 2*Math.PI) % (2*Math.PI),
        vx:mix(a.vx, b.vx), vy:mix(a.vy, b.vy), vz:mix(a.vz, b.vz),
        speed:mix(a.speed, b.speed), mode:a.mode,
        ...(a.name ? {name: a.name} : {})
      }
    }
  }
}
