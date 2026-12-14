import {Vector3} from 'three'
import {clone as skeletonClone} from 'three/addons/utils/SkeletonUtils.js'
import {makePlayer} from '../player/index.js'

// A pristine copy of the player's scene, taken before the game consumes
// the original. Bones and nodes are copied; geometry and materials are
// shared with it, so keeping one costs almost nothing.
export function keeperOf(asset) {
  return skeletonClone(asset.scene)
}

// The shape of a motor's action at rest, with vectors of its own, so
// nothing in a body's pose is ever shared with the local player.
function pose() {
  return {
    mode:'ground', age:0, velocity:new Vector3(), hand:0, anchor:null,
    wall:null, support:null, grade:null, sample:null, impact:0, tension:0,
    dive:false, touchdown:Infinity, rise:0, crest:0,
    boundary:false, ascent:null, hoist:null, holdDist:0, releaseRise:0,
    move:null, moveAge:0, flow:0, releaseQuality:0, releaseAge:Infinity,
    hang:0, speed:0, swivel:0,
    cornerLeft:null, cornerRight:null, runWall:null
  }
}

// One body per player in the room: cut from the keeper, posed only by
// what that player sends, and taken back out of the scene on leave.
export function rigMaker(ctx, keeper) {
  // What the keeper already owns must survive every body's disposal.
  const held = new Set()
  keeper.traverse(o => {
    if (o.geometry) held.add(o.geometry)
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m) held.add(m)
  })
  return () => {
    const actor = makePlayer({scene: skeletonClone(keeper)}, ctx.u)
    ctx.scene.add(actor.root)
    const action = pose()
    let was = null, first = true
    return {
      step(peer, game) {
        actor.root.position.set(peer.x, peer.y, peer.z)
        actor.root.rotation.y = peer.yaw
        action.mode = peer.mode
        action.speed = peer.speed
        action.velocity.set(peer.vx, peer.vy, peer.vz)
        const t = game.t
        const dt = was === null ? 0 : Math.max(0, t - was)
        was = t
        action.age += dt
        actor.update(t, dt, peer.speed, first, action)
        first = false
      },
      dispose() {
        ctx.scene.remove(actor.root)
        actor.root.traverse(o => {
          if (o.geometry && !held.has(o.geometry)) o.geometry.dispose()
          for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
            if (!m || held.has(m)) continue
            m.dispose()
            // The print and the twill are cut fresh for each body; the
            // scan it wears belongs to the keeper.
            for (const key of ['art','twill']) {
              const map = m.uniforms?.[key]?.value
              if (map?.isTexture && !held.has(map)) map.dispose()
            }
          }
          if (o.customDepthMaterial && !held.has(o.customDepthMaterial))
            o.customDepthMaterial.dispose()
        })
      }
    }
  }
}
