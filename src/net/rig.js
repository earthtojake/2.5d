import {Vector3, CanvasTexture, SpriteMaterial, Sprite, SRGBColorSpace} from 'three'
import {clone as skeletonClone} from 'three/addons/utils/SkeletonUtils.js'
import {makePlayer} from '../player/index.js'

// A Minecraft-style faded plate above a peer's head, redrawn only when
// the name changes so steady frames allocate nothing.
function nameTag() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 64
  const c = canvas.getContext('2d')
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  const material = new SpriteMaterial({map: texture, transparent: true, depthWrite: false})
  const sprite = new Sprite(material)
  sprite.position.set(0, 2.15, 0)
  sprite.visible = false
  let shown = ''
  return {
    sprite,
    set(text) {
      const label = text ? String(text).slice(0, 12) : ''
      if (label === shown) return
      shown = label
      if (!label) { sprite.visible = false; return }
      c.clearRect(0, 0, canvas.width, canvas.height)
      c.font = '700 30px Barlow, system-ui, sans-serif'
      const pad = 18
      const w = Math.min(canvas.width - 8, Math.ceil(c.measureText(label).width) + pad * 2)
      const h = 44
      const x = (canvas.width - w) / 2
      const y = (canvas.height - h) / 2
      c.fillStyle = 'rgba(16, 12, 36, 0.52)'
      c.fillRect(x, y, w, h)
      c.fillStyle = '#fff8e6'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(label, canvas.width / 2, canvas.height / 2 + 1)
      texture.needsUpdate = true
      sprite.scale.set(1.44, 0.36, 1)
      sprite.visible = true
    },
    dispose() {
      texture.dispose()
      material.dispose()
    }
  }
}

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
    const tag = nameTag()
    actor.root.add(tag.sprite)
    ctx.scene.add(actor.root)
    const action = pose()
    let was = null, first = true
    return {
      step(peer, game) {
        actor.root.position.set(peer.x, peer.y, peer.z)
        actor.root.rotation.y = peer.yaw
        tag.set(peer.name)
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
        tag.dispose()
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
