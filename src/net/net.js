// The multiplayer room: one trystero room per join, a validated, sampled
// state history per other player, and nothing else. The transport and the
// clock are injected so the wiring can be tested without a network.
import {LOBBY} from './room.js'
import {peerColor} from './color.js'
import {sanitize, peerState} from './state.js'

export function createNet({
  trystero, config, delay,
  now = () => performance.now(),
  onJoin, onLeave, onError, onStream
} = {}) {
  let room = null, action = null, selfId = null, joined = null, localStream = null
  const roster = new Set()          // the other players, by user id
  const states = new Map()          // user id -> peerState history

  // Forget everything about the current room. Handlers from a room that is
  // no longer current are ignored, so a late message cannot resurrect it.
  const drop = () => {
    room = action = null
    selfId = null
    joined = null
    roster.clear()
    states.clear()
  }

  return {
    join(name = LOBBY) {
      const previous = room
      drop()
      if (previous) Promise.resolve(previous.leave()).catch(() => {})
      const here = trystero.joinRoom(config, name)
      room = here
      joined = name
      action = here.makeAction('state')

      action.onMessage((msg, ctx) => {
        if (here !== room || ctx.userId === selfId) return
        const state = sanitize(msg)
        if (!state) return
        let held = states.get(ctx.userId)
        if (!held) {
          held = peerState({delay})
          states.set(ctx.userId, held)
        }
        // Receive time, on this machine's clock: a peer's clock is not ours.
        held.push(state, now())
      })

      here.onUserJoin(({userId}) => {
        if (here !== room || userId === selfId || roster.has(userId)) return
        roster.add(userId)
        onJoin?.(userId)
      }, {replay: true})

      here.onUserLeave(({userId}) => {
        if (here !== room || !roster.delete(userId)) return
        states.delete(userId)
        onLeave?.(userId)
      })

      here.onPeerStream?.((stream, info) => {
        if (here !== room || info?.userId === selfId) return
        onStream?.(stream, info?.userId)
      })
      if (localStream) Promise.resolve(here.addStream?.(localStream)).catch(() => {})

      here.onError?.(err => { if (here === room) onError?.(err) })
      here.getSelf?.()
        .then(info => { if (here === room) selfId = info.userId })
        .catch(() => {})
    },

    // One state message, in the compact shape the validator expects.
    send(state) {
      if (!room || !action) return
      const wire = {
        p: [state.x, state.y, state.z],
        yaw: state.yaw,
        v: [state.vx, state.vy, state.vz],
        speed: state.speed,
        mode: state.mode,
        ...(state.name ? {name: state.name} : {})
      }
      try { Promise.resolve(action.send(wire)).catch(() => {}) } catch {}
    },

    // Every other player as it should be drawn at this moment on the local
    // clock: interpolated, validated, with the colour its id stands for.
    peers(at) {
      const out = []
      for (const [id, held] of states) {
        if (id === selfId) continue
        const sample = held.sample(at)
        if (sample) out.push({id, color: peerColor(id), ...sample})
      }
      return out
    },

    // The other players in the room; the game counts itself as one more.
    get count() {
      return roster.size
    },

    // The room this net is in, or null when it is out of one.
    get where() {
      return joined
    },

    setStream(stream) {
      const prev = localStream
      localStream = stream || null
      if (!room) return
      if (prev && prev !== localStream) Promise.resolve(room.removeStream?.(prev)).catch(() => {})
      if (localStream && prev !== localStream) Promise.resolve(room.addStream?.(localStream)).catch(() => {})
    },

    async leave() {
      const previous = room
      drop()
      if (previous) await Promise.resolve(previous.leave()).catch(() => {})
    }
  }
}
