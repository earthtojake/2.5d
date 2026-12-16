import { Vector3 } from 'three'
import { course as chosen } from './routes/chosen.js'
import { hud } from './routes/hud.js'
import { footprints } from './routes/minimap.js'

// The city in free roam: its name on a title card for the first seconds,
// the map in the corner, and a pointer to whatever needs you (a street
// incident, later a mission), set with aim(). There are no races.

// Seconds of play the title card stays, unless the player moves first.
export const titleTime = 4.5

// A city too big to keep whole (the island) holds only its towers for the
// map: those within a few kilometres of the summit.
function around(towers=[],start) {
  const room = 2400
  return towers.filter(s=>Math.abs(s.x-start.x) < room && Math.abs(s.z-start.z) < room)
}

export function createRoutes(ctx) {
  const { start } = chosen
  const blocks = footprints(ctx.towers ? around(ctx.towers,start) : ctx.shapes), water = ctx.waterAt
  // `hint`: the title card is up, from the page's load.
  const run = {hint:true,roaming:true,t:0,motor:null,goal:null,zones:[],waypoint:null}
  const goal = {point:new Vector3(),r:0}
  let panel, shown = 0

  function reset() { run.goal = null; run.waypoint = null }

  function step(t,dt,motor,input) {
    run.t = t
    run.motor = motor
    // The first move of the page's play takes the title card away.
    if (run.hint && input && (input.x || input.y || input.jump || input.grip || input.dive)) run.hint = false
  }

  function draw(camera,{paused,hide:hidden}={}) {
    if (hidden || paused) return panel?.hide()
    panel ??= hud(blocks,water)
    panel.draw(camera,run)
  }

  // After each painted frame: time the title card while it is up.
  function painted(dt) {
    if (run.hint && (shown += dt) >= titleTime) run.hint = false
  }

  // Point the way to a place, within r metres of which it counts as reached,
  // or with no point, to nothing.
  // `kind` 'route' for a place the player chose (a waypoint), else trouble.
  function aim(point,r = 0,kind) {
    if (!point) return void (run.goal = null)
    goal.point.set(point.x,point.y,point.z)
    goal.r = r
    goal.kind = kind
    run.goal = goal
  }

  return {reset,step,draw,painted,aim,poll(){},
    // The conflict zones waiting around the city, for both maps.
    zones(list) { run.zones = list },
    // The player's own mark, set on the full map; null clears it.
    set waypoint(point) { run.waypoint = point ? {x:point.x,y:point.y??0,z:point.z} : null },
    get waypoint() { return run.waypoint },
    get blocks() { return blocks },
    get water() { return water },
    get titled(){return run.hint},
    // The point the pointer and the camera's lead look at, or null.
    get target(){return run.goal?.point ?? null},
    get onward(){return null},
    get active(){return false},
    get finished(){return false},
    get mark(){return 0}}
}
