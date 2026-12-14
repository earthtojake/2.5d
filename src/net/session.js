// The per-frame half of multiplayer: my place goes out to the room a
// dozen times a second, and everyone else's place comes back as a body
// in the city and a dot on the map. The net and the rig factory are
// injected so the loop can be tested without a network or the renderer.
export function createSession({net, makeRig, name, now = () => performance.now(), interval = 80}) {
  const rigs = new Map()            // peer id -> its body in the scene
  let lastSend = -Infinity

  return {
    // One state message, at most one per interval. The same speed the
    // local game reports: a run speed on the ground, a swing speed in
    // the air, so a watching peer paces the rig the way it should move.
    send(game) {
      const at = now()
      if (at - lastSend < interval) return false
      lastSend = at
      const {motor} = game
      const {mode} = motor.action
      const label = typeof name === 'function' ? name() : name
      net.send({
        x: motor.position.x, y: motor.position.y, z: motor.position.z,
        yaw: motor.yaw,
        vx: motor.velocity.x, vy: motor.velocity.y, vz: motor.velocity.z,
        speed: mode === 'ground' || mode === 'land' || mode === 'swim'
          ? motor.runSpeed : motor.velocity.length(),
        mode,
        ...(label ? {name: label} : {})
      })
      return true
    },

    // Every other player, where it is now: one body per peer, placed
    // and posed, and one dot per peer for the map. A body whose player
    // has left the room is taken back out of the scene.
    paint(game) {
      const live = net.peers(now())
      const seen = new Set()
      const dots = []
      for (const peer of live) {
        seen.add(peer.id)
        let rig = rigs.get(peer.id)
        if (!rig) rigs.set(peer.id, rig = makeRig(peer.id))
        rig.step(peer, game)
        dots.push({
          x: peer.x, y: peer.y, z: peer.z, color: peer.color,
          ...(peer.name ? {name: peer.name} : {})
        })
      }
      for (const [id, rig] of rigs) {
        if (seen.has(id)) continue
        rigs.delete(id)
        rig.dispose()
      }
      return dots
    },

    get size() {
      return rigs.size
    }
  }
}
