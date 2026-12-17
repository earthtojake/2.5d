// A short story in every place (interior.js): three steps, each one a
// person to talk to or a thing to look at or use, in order. The step in
// play is the objective under the room's name. Doing it says its lines;
// the last step closes the case. Progress is kept between visits.
//
// A step is { who } (a person's name) or { thing } (a thing's name), with
// `goal` (the objective shown) and `lines`: [[speaker, text], ...] said
// when it is done. `need` (optional) is a test the step waits on, such as
// a mini-game score: { kind: 'bag', at: 12 } or { kind: 'react', under: 300 }.

export const STORIES = {
  bank: {
    title: 'Somebody measured the vault',
    steps: [
      { who: 'Teller Abiola', goal: 'Ask Teller Abiola about the vault',
        lines: [['Teller Abiola', 'A man in a grey suit asked me what time the lock opens. Twice. Then he asked where the roof hatch was.'],
          ['Teller Abiola', 'Nobody asks where the roof hatch is.']] },
      { thing: 'Vault door', goal: 'Look at the vault door',
        lines: [['Vault door', 'Chalk marks by the hinge: 61 cm, 61 cm, 140. Someone measured the door for a cutting rig.']] },
      { who: 'Guard Pruitt', goal: 'Tell Guard Pruitt what you found',
        lines: [['Guard Pruitt', 'Sixty-one centimetres. That’s a torch rig, a big one. I’m calling the 9th and doubling the night watch.'],
          ['Guard Pruitt', 'Thirty-one years and nobody ever found that before me. Thank you, son.']] },
    ],
    done: 'The bank doubles its night watch. If the grey suit comes back, they’ll be waiting.',
  },
  diner: {
    title: 'The van on the avenue',
    steps: [
      { who: 'Cabbie Lou', goal: 'Hear Cabbie Lou out about the van',
        lines: [['Cabbie Lou', 'White van, no windows, parks across from the savings bank every night at two. Plate starts KX-4.'],
          ['Cabbie Lou', 'The driver comes in here for coffee. Left something in the corner booth last night.']] },
      { thing: 'Corner booth', goal: 'Check the corner booth',
        lines: [['Corner booth', 'A napkin, folded small. On it in pen: the bank’s roof, a hatch, an arrow, and “TUES 2:10”.']] },
      { who: 'Dolores', goal: 'Show Dolores the napkin',
        lines: [['Dolores', 'That’s the fella who pays in quarters. Tips like a saint, though.'],
          ['Dolores', 'Tuesday’s tomorrow, hon. You’d better tell somebody. And take some pie.']] },
    ],
    done: 'Tuesday, ten past two. The van has a date with you now.',
  },
  gym: {
    title: 'Fight night is fixed',
    steps: [
      { who: 'Coach Mabry', goal: 'Talk to Coach Mabry',
        lines: [['Coach Mabry', 'Somebody’s paying my kids to lose. Danny’s been going down in the second round three fights running.'],
          ['Coach Mabry', 'He won’t talk to me. Maybe he’ll talk to somebody who can hit.']] },
      { thing: 'Heavy bag', goal: 'Hit the heavy bag: 12 clean hits in ten seconds', need: { kind: 'bag', at: 12 },
        lines: [['Danny Ruiz', 'Okay. Okay, you can hit. Come here a second.']] },
      { who: 'Danny Ruiz', goal: 'Talk to Danny Ruiz by the ring',
        lines: [['Danny Ruiz', 'A guy in a camel coat. Two hundred a fight to drop in the second. Says he works for the Tollmen.'],
          ['Danny Ruiz', 'I’m done taking it. Tell Coach I’m fighting for real Saturday.']] },
    ],
    done: 'Danny fights for real on Saturday, and the camel coat has a name now.',
  },
  arcade: {
    title: 'The high score that never moves',
    steps: [
      { who: 'Token', goal: 'Ask Token about the high score',
        lines: [['Token', 'Same initials on Comet Run since 1994: V.E.X. Nobody’s even close.'],
          ['Token', 'Wren reckons whoever set it still comes in. Beat her on the reflex cabinet and she’ll tell you.']] },
      { thing: 'Reflex cabinet', goal: 'Beat 350 ms on the reflex cabinet', need: { kind: 'react', under: 350 },
        lines: [['Wren', 'No way. Fine. A deal’s a deal.']] },
      { who: 'Wren', goal: 'Collect from Wren',
        lines: [['Wren', 'V.E.X. is the old night guard from the museum. Plays at six every morning before his shift ends.'],
          ['Wren', 'He never talks. But he asked me last week if I knew how alarms reset. Weird, right?']] },
    ],
    done: 'The high score belongs to a museum night guard who asks about alarms.',
  },
  precinct: {
    title: 'Who runs what',
    steps: [
      { who: 'Sergeant Okafor', goal: 'Talk to Sergeant Okafor',
        lines: [['Sergeant Okafor', 'Eight crews working this side of the river. Most of them we know. One we don’t.'],
          ['Sergeant Okafor', 'Take a look at the board. Tell me what’s missing.']] },
      { thing: 'Most wanted board', goal: 'Study the most wanted board',
        lines: [['Most wanted board', 'Eight crews, eight photos. Under “The Collector’s men” there’s no face at all, just a coat button in an evidence bag.']] },
      { who: 'Detective Reyes', goal: 'Ask Detective Reyes about the button',
        lines: [['Detective Reyes', 'Brass, anchor stamp. Off a harbour pilot’s coat. Only one tailor in the city still makes those.'],
          ['Detective Reyes', 'You didn’t hear this from me. But Lumen Hall has the same buttons in a case on the ground floor.']] },
    ],
    done: 'The Collector’s men lead back to the harbour, and to Lumen Hall.',
  },
  clinic: {
    title: 'Visiting hours',
    steps: [
      { who: 'Nurse Achterberg', goal: 'Talk to Nurse Achterberg',
        lines: [['Nurse Achterberg', 'Mrs. Nguyen won’t take her medicine till she’s seen you. Bed by the window. Go on.']] },
      { who: 'Mrs. Nguyen', goal: 'Visit Mrs. Nguyen',
        lines: [['Mrs. Nguyen', 'You pulled me off that bus stop when the car came through. I never said thank you properly.'],
          ['Mrs. Nguyen', 'Here. My late husband’s watch. It still runs. Don’t argue with an old woman.']] },
      { thing: 'Treatment chair', goal: 'Let the nurse patch you up',
        lines: [['Nurse Achterberg', 'Ribs, knuckles, and a cut you didn’t notice. Hold still.'],
          ['Nurse Achterberg', 'There. Come back in one piece next time, please.']] },
    ],
    done: 'Patched up, and wearing a watch that still runs.',
  },
  museum: {
    title: 'The alarm that resets itself',
    steps: [
      { who: 'Night guard Emeka', goal: 'Talk to Night guard Emeka',
        lines: [['Night guard Emeka', 'The alarm on the emerald case reset itself at three this morning. Nobody was here but me.'],
          ['Night guard Emeka', 'I’m not a suspicious man. But I’ve been a guard long enough to get suspicious.']] },
      { thing: 'The Harbour Emerald', goal: 'Look closely at the emerald case',
        lines: [['The Harbour Emerald', 'A hole the width of a pin drilled through the base of the glass. A wire could go through that.']] },
      { thing: 'Alarm panel', goal: 'Check the alarm panel by the stairs',
        lines: [['Alarm panel', 'A second board wired in behind the first, with its own timer set to reset at 3:00.'],
          ['Night guard Emeka', 'Lord. I’ll pull it out myself and call it in. You just saved this building an emerald.']] },
    ],
    done: 'The timer is out of the wall and the emerald is still in its case.',
  },
  records: {
    title: 'One good speaker',
    steps: [
      { who: 'Ines at the till', goal: 'Talk to Ines at the till',
        lines: [['Ines at the till', 'Somebody sold me a crate of records last week and one of them isn’t a record. Go and look in the back crate.']] },
      { thing: 'Back crate', goal: 'Dig through the back crate',
        lines: [['Back crate', 'Between two jazz sleeves: a test pressing with no label, hand-written: “Halloran & Vey, roof, Tues”.']] },
      { thing: 'Listening booth', goal: 'Play the test pressing in the booth',
        lines: [['Listening booth', 'Two men talking over a radio hiss. “Tuesday. Ten past two. The van waits on the avenue.”'],
          ['Ines at the till', 'I didn’t hear that. But you did. Keep it. It’s yours.']] },
    ],
    done: 'The tape and the napkin say the same thing: Tuesday, ten past two.',
  },
}

const fresh = () => ({ step: 0, done: false })

// Where a place's story stands.
export function storyAt(saved, id) { return saved?.[id] ?? fresh() }

// The objective line for a place: the step in play, or the case closed.
export function objective(saved, id) {
  const s = STORIES[id], at = storyAt(saved, id)
  if (!s) return ''
  return at.done ? 'Case closed: '+s.done : s.steps[at.step].goal
}

// Someone was talked to or something used (`key` is its name), with the
// best mini-game results so far in `scores`. Returns the new state (a copy),
// the lines to say, and whether the case just closed; `lines` is null when
// this was not the step in play.
export function advance(saved, id, key, scores = {}) {
  const s = STORIES[id], at = storyAt(saved, id)
  if (!s || at.done) return { saved, lines: null, closed: false }
  const step = s.steps[at.step]
  if ((step.who ?? step.thing) !== key) return { saved, lines: null, closed: false }
  if (step.need && !met(step.need, scores)) return { saved, lines: null, closed: false, waiting: true }
  const next = at.step+1, closed = next >= s.steps.length
  return { saved: { ...saved, [id]: { step: closed ? at.step : next, done: closed } }, lines: step.lines, closed }
}

export function met(need, scores) {
  if (need.kind === 'bag') return (scores.bag ?? 0) >= need.at
  if (need.kind === 'react') return scores.react != null && scores.react < need.under
  return true
}
