// Free roam only. Sample the motor after each physics step so a missed
// cast never counts and holding the same line can't build a chain.
export function missions() {
  let stage = 0, seconds = 0, diving = false, attached = false, chain = 0
  let launch = null, distance = 0
  function step(action,dt,position) {
    const swing = action.mode === 'swing' && !!action.anchor && !action.ascent
    const caught = swing && !attached
    attached = !!action.anchor
    if (['land','ground','swim'].includes(action.mode)) {
      diving = false
      chain = 0
    }
    if (stage === 0) {
      if (swing) seconds += dt
      if (seconds + 1e-9 < 5) return false
    } else if (stage === 1) {
      if (action.dive) diving = true
      if (!diving || !caught) return false
    } else if (stage === 2) {
      if (!caught || ++chain < 3) return false
      launch = {x:position.x,z:position.z}
    } else if (stage === 3) {
      // Measure from the last point on the line. Falling straight down
      // or circling back can't add metres to the gap crossed.
      if (swing) {
        launch ??= {}
        launch.x = position.x
        launch.z = position.z
        distance = 0
      } else if (action.mode !== 'air' || action.anchor) {
        launch = null
        distance = 0
      } else if (launch) {
        distance = Math.hypot(position.x-launch.x,position.z-launch.z)
      }
      if (distance < 50) return false
    } else {
      seconds += dt
      return false
    }
    stage++
    seconds = 0
    return true
  }
  return {step,
    get stage(){return stage},
    get complete(){return stage === 4},
    get done(){return stage === 4 && seconds >= 4},
    get prompt(){
      if (stage === 0) return '1/4 · Swing for 5s · '+Math.floor(seconds)+'s'
      if (stage === 1) return diving ? '2/4 · Catch a line before landing' : '2/4 · Dive, then swing'
      if (stage === 2) return '3/4 · Chain 3 swings · '+chain+'/3'
      if (stage === 3) return launch ? '4/4 · Release & fly · '+Math.floor(distance)+'/50 m' : '4/4 · Swing, then fly 50 m'
      return 'All 4 missions complete!'
    }}
}
