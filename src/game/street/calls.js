// Phone calls that are rare and have a reason. A friend calls about
// something that just happened, never in the middle of a fight, a race or
// a dive, and never soon after the last call. If a call is cut off by a
// fight it rings back afterwards, as in the 2018 game. Anything that cannot
// be delivered in time is dropped rather than saved up.

export const CALLS = {
  settle: 180,      // no calls in the first three minutes of play
  gap: 360,         // at least six minutes between calls
  urgentGap: 120,   // a warning may come sooner
  afterFight: 8,    // let a fight breathe before ringing
  keep: 180,        // a reason older than this is dropped
  line: 3.2,        // seconds a line stays up
}

// Why someone might call. Each reason says who can call (anyone but the
// hero being played), how important it is, how often it may come up, and
// what is said. Lines are short: this is a voice in your ear while
// swinging, not a cutscene.
export const REASONS = {
  firstClear: {
    once: true, priority: 2,
    lines: [
      ['caller', 'Heard the scanner go quiet over there. That was you?'],
      ['hero', 'Somebody had to.'],
      ['caller', 'Look after yourself out there.'],
    ],
  },
  milestone: {
    priority: 1, every: 900,
    lines: [
      ['caller', 'People are talking about you. The good kind of talking.'],
      ['hero', 'Tell them to keep it down, I\'m working.'],
    ],
  },
  menaceNear: {
    priority: 3, urgent: true, every: 600,
    lines: [
      ['caller', 'Big one on the scanner, near you. Don\'t go in swinging wild.'],
      ['hero', 'Wait for the swing, answer it. Got it.'],
    ],
  },
  beaten: {
    priority: 2, every: 900,
    lines: [
      ['caller', 'You went quiet for a second there. You good?'],
      ['hero', 'Just catching my breath.'],
    ],
  },
  longQuiet: {
    priority: 0, every: 1800,
    lines: [
      ['caller', 'Nice night for it. Don\'t stay up there forever.'],
    ],
  },
}

export function createCalls({ cast = ['rook', 'tam', 'nia', 'kai'] } = {}) {
  let time = 0, sinceCall = Infinity, sinceFight = Infinity, played = 0
  const used = new Map()   // reason id → time last used
  const queue = []         // pending reasons
  let call = null, held = null
  const events = []

  // Ask for a call. It may never happen.
  function want(reason, detail = {}) {
    const r = REASONS[reason]
    if (!r) return false
    if (r.once && used.has(reason)) return false
    if (r.every && used.has(reason) && time-used.get(reason) < r.every) return false
    if (queue.some(q => q.reason === reason)) return false
    queue.push({ reason, at: time, detail })
    queue.sort((a, b) => REASONS[b.reason].priority-REASONS[a.reason].priority || a.at-b.at)
    return true
  }

  // `state.busy` is true while fighting or racing; `state.diving` while
  // falling fast; `state.hero` is the id of who is being played.
  function step(dt, state = {}) {
    events.length = 0
    time += dt
    played += dt
    sinceCall += dt
    sinceFight = state.busy ? 0 : sinceFight+dt
    while (queue.length && time-queue[0].at > CALLS.keep) queue.shift()
    for (let i = queue.length-1; i >= 0; i--) if (time-queue[i].at > CALLS.keep) queue.splice(i, 1)

    if (call) {
      if (state.busy) {
        // Cut off: remember where it was and ring back later.
        held = call
        call = null
        events.push({ type: 'hangup', held: true })
        return events
      }
      call.timer -= dt
      if (call.timer <= 0) {
        call.index++
        if (call.index >= call.lines.length) {
          events.push({ type: 'end', call })
          call = null
        } else say()
      }
      return events
    }

    const calm = !state.busy && !state.diving && sinceFight >= CALLS.afterFight && played >= CALLS.settle
    if (!calm) return events
    if (held && sinceCall >= CALLS.afterFight) {
      call = held
      held = null
      events.push({ type: 'ringback', call })
      say()
      return events
    }
    const next = queue[0]
    if (!next) return events
    const gap = REASONS[next.reason].urgent ? CALLS.urgentGap : CALLS.gap
    if (sinceCall < gap) return events
    queue.shift()
    used.set(next.reason, time)
    sinceCall = 0
    const callers = cast.filter(id => id !== state.hero)
    const caller = callers[Math.floor(time*7) % callers.length]
    call = { reason: next.reason, caller, hero: state.hero, lines: REASONS[next.reason].lines, index: 0, timer: 0, detail: next.detail }
    events.push({ type: 'ring', call })
    say()
    return events
  }

  function say() {
    const [who, text] = call.lines[call.index]
    call.timer = CALLS.line
    events.push({ type: 'line', who: who === 'caller' ? call.caller : call.hero, text, call })
  }

  return {
    want, step,
    get call() { return call },
    get pending() { return queue.length },
  }
}
