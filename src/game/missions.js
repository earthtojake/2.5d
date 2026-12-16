// Free roam only. Sample the motor after each physics step so a missed
// cast never counts and holding the same line can't build a chain.
export function missions() {
  let stage = 0, seconds = 0, diving = false, attached = false, chain = 0
  function step(action,dt) {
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
    get done(){return stage === 3 && seconds >= 4},
    get prompt(){
      if (stage === 0) return '1/3 · Swing for 5s · '+Math.floor(seconds)+'s'
      if (stage === 1) return diving ? '2/3 · Catch a line before landing' : '2/3 · Dive, then swing'
      if (stage === 2) return '3/3 · Chain 3 swings · '+chain+'/3'
      return 'All 3 missions complete!'
    }}
}
