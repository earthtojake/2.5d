// Break cumulative checkpoint splits (hundredths of a second) into per-leg
// durations, cumulative checkpoint times, and optional deltas against a
// previous personal best.
export function legSplits(splits, previous, courseLegs) {
  if (!Array.isArray(splits) || !Array.isArray(courseLegs) || !courseLegs.length) return []
  const needed = courseLegs.at(-1).end + 1
  if (splits.length < needed) return []
  const hasPrev = Array.isArray(previous) && previous.length >= needed
  return courseLegs.map(({ name, end }, i) => {
    const start = i ? splits[courseLegs[i - 1].end] : 0
    const at = splits[end]
    const time = at - start
    const prev = hasPrev ? previous[end] - (i ? previous[courseLegs[i - 1].end] : 0) : null
    return { name, time, at, delta: prev === null ? null : time - prev }
  })
}
