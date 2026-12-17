// Who is on the street when trouble starts, and what they say
// (research/street-stories.md, sections B to H). Every incident has
// someone in it worth saving and a crew with a character of its own: what
// they say to each other before they notice the hero, what they shout
// through the fight, and what the person saved says once it is over.
//
// The shape of one story:
//   kind      for a follow-up, the kind of trouble it is (incidents.js
//             KINDS); a story keyed by a kind's own id is that kind's
//   crew      the crew's name, its lead (foe 0, or the first one on two
//             legs), what the rest are called on a caption, any of them
//             with a name of their own (`names`, by fighter number), and
//             how they dress (`look`, tableau.js crewLook)
//   victim    who is being hurt, their build from the pedestrian cast,
//             whether they are on the street at all (`unseen`), and anyone
//             with them (`with`, drawn but not moved)
//   place     the word a call uses for where it is, so a lead can be
//             checked against the story it sends the hero to
//   scene     how the picture is laid out before the fight (story.js stage)
//   relay     what the dispatcher says of the call, a few ways
//   chatter   overheard from a perch before the crew notice anyone: two
//             conversations, one picked per incident (chatterOf)
//   barks     shouted in the fight, by slot: notice when the hero lands,
//             fight while it goes, losing at half strength, down as one
//             falls, flee for the last one standing
//   pleas     the victim during the fight, before they get away
//   after     the endings, one picked per incident: the lines said, a
//             gesture, how they leave, and sometimes a lead to more. A
//             lead names its kind and, when it is not that kind's own
//             story, the story it is (`story`), so the hero lands in the
//             trouble Relay promised and not some other
//   failed    what Relay says when the hero is beaten, and whether the
//             trouble carries on somewhere else (nobody dies: it moves)
//
// A line is a string (said by the victim) or [who, text], who being
// 'lead', 'crew', 'victim' or a name of its own. A bark is a string
// anyone in the crew may shout, or ['lead', text] for the lead alone and
// ['crew', text] for anyone but him (a man does not call himself boss).
// Every line fits a caption: 90 characters at most.

// Crews who turn up in more than one story keep their names and clothes.
// A look is [design, colour] pairs from the pedestrian cast, by the kind
// of fighter wearing it, so one crew reads as one crew from a perch: the
// couriers in slate, the Tollmen in ochre vests, the Overtime Crew in navy
// and orange work clothes. `lead` dresses the crew's lead the same in every
// story he is in. Builds with nothing in their hands only (figures.js LOOKS).
const OVERTIME = { name: 'The Night Shift', lead: 'Big Maggie', member: 'Overtime',
  look: { lead: [11, 0], melee: [[11, 0], [9, 1]], ranged: [[15, 0]], heavy: [[9, 1]] } }
const COURIERS = { name: 'Frankie Red\'s couriers', lead: 'Frankie Red', member: 'Courier',
  look: { lead: [11, 1], melee: [[11, 1], [24, 1]], ranged: [[24, 1]], heavy: [[15, 1]] } }
const TOLLMEN = { name: 'The Tollmen', lead: 'Mr. Penny', member: 'Tollman',
  look: { lead: [25, 0], melee: [[23, 1]], ranged: [[23, 1]], heavy: [[25, 0]] } }

export const STORIES = {
  mugging: {
    crew: { name: 'The Smooth Talkers', lead: 'Slick Vinnie', member: 'Talker',
      look: { melee: [[16, 0], [19, 1]] } },
    victim: { name: 'Mr. Lewis', design: 14 },
    place: 'alley',
    scene: 'cornered',
    relay: [
      'Mugging in an alley. One victim, an older man',
      'Three on one by the bins. An older man, sounds like a mugging',
    ],
    chatter: [[
      ['lead', 'Take your time, uncle. We are not in a hurry.'],
      ['crew', 'What is in the bag? Is that rice? He has got rice.'],
      ['victim', 'It is for my daughter. Please, it is only shopping.'],
    ], [
      ['crew', 'Slick Vinnie, he has a bus pass. Do we take bus passes?'],
      ['lead', 'We take everything. That is the job. Wallet, uncle.'],
      ['victim', 'I have worked all night. Let an old man go home.'],
    ]],
    barks: {
      notice: ['Oh, come on. Tonight?', 'Nobody move. Especially you, bird.'],
      fight: ['Hold still, hold still!', 'Get round him, get round!', 'Somebody hit him!', 'Watch his hands!',
        ['crew', 'Slick Vinnie, he is not even out of breath!']],
      losing: [['crew', 'Slick Vinnie, this is not the plan!'], ['lead', 'I said quick. This is not quick.']],
      down: ['I was going to give the rice back.', 'Ow. Fine. Fine.', ['crew', 'Tell Slick Vinnie I tried.']],
      flee: ['Keep the rice! Keep it!', 'I am going home to my mum.'],
    },
    pleas: ['Please, I have nothing worth this.', 'Leave me be, I beg you.'],
    after: [
      { tone: 'warm', gesture: 'bow', leave: 'walk', lines: [
        'You came down out of the sky for a bag of rice.',
        'My daughter makes jollof on Sundays. Come by. I mean it.',
        'Bring an appetite. She does not do small portions.',
      ] },
      { tone: 'wry', gesture: 'shrug', leave: 'sit', lines: [
        'Thirty years cleaning offices. First time anyone held a door for me.',
        'I will sit a minute. My knees are older than the rest of me.',
      ] },
      { tone: 'thread', gesture: 'point', leave: 'walk', lines: [
        'The tall one. I know his mother. Laundrette on the corner.',
        'They talk about a man who pays them in vouchers. A collector.',
      ], lead: { kind: 'menace', relay: 'His tip was good. Brick Brannock is wrecking a laundrette',
        close: 'The laundrette is open again. Mr. Lewis sends rice.' } },
    ],
    failed: { relay: 'They took the bag and ran. He is shaken but walking home.' },
  },

  snatch: {
    crew: { name: 'Quick Eddie’s crew', lead: 'Quick Eddie', member: 'Quick',
      look: { melee: [[19, 2], [25, 2]] } },
    victim: { name: 'Hannah', design: 2 },
    place: 'camera bag',
    scene: 'tug',
    relay: [
      'Bag snatch. A photographer, her camera bag taken',
      'Thief on foot with a camera bag. The owner is giving chase',
    ],
    chatter: [[
      ['lead', 'Let go of the strap, lady. It is not worth the arm.'],
      ['victim', 'Those cards are a wedding! Two hundred people!'],
      ['crew', 'Quick Eddie, she is not letting go. Quick Eddie, she bit me.'],
    ], [
      ['victim', 'Give it back! There is a whole marriage in there!'],
      ['lead', 'Then they should have hired a better photographer.'],
      ['crew', 'Quick Eddie, people are looking. Quick Eddie, people are filming.'],
    ]],
    barks: {
      notice: ['Leg it!', 'Bird! Go, go, go!'],
      fight: ['You cannot catch all of us!', 'Split up! Split up!', 'He is on the wall! Why is he on the wall?',
        ['crew', 'Quick Eddie, who has the bag? Who has it?']],
      losing: ['Why is he so fast?', 'This bag is not worth this!'],
      down: ['Take it, take the bag!', 'My trainers are new...', 'I am having a lie down.'],
      flee: ['I never saw a bag in my life!', 'I am retiring! Today!'],
    },
    pleas: ['My cards! He has my cards!'],
    after: [
      { tone: 'relief', gesture: 'heart', leave: 'walk', lines: [
        'Every card is still in its slot. You have no idea.',
        'A bride was going to cry today either way. Now it is the right way.',
      ] },
      { tone: 'warm', gesture: 'wave', leave: 'phone', lines: [
        'Stand there. No, there. The light on you is ridiculous.',
        'Fine, no photo. But I am telling the bride a bird saved her day.',
      ] },
      { tone: 'comic', gesture: 'shrug', leave: 'walk', lines: [
        'This is not even my bag. Mine is the other one. He took both.',
        'Keep an eye out for a grey bag with a duck on it. Please.',
      ] },
    ],
    failed: { relay: 'The thief got clear with the bag. Hannah is filing a report.' },
  },

  robbery: {
    crew: OVERTIME,
    victim: { name: 'Tony', design: 12, with: { name: 'Gina', design: 6 } },
    place: 'corner shop',
    scene: 'doorway',
    relay: [
      'Shop robbery. The owner is still inside with them',
      'Armed crew in a corner shop. The owner and his daughter are there',
    ],
    chatter: [[
      ['crew', 'Is this our third tonight or our fourth?'],
      ['lead', 'Ninety seconds, people. Till, cigarettes, out.'],
      ['Gina', 'Dad, I am filming. Dad, they are on camera.'],
    ], [
      ['lead', 'Who brought the bags? I said bring the big bags.'],
      ['crew', 'These are the big bags, Big Maggie. The shop is just small.'],
      ['victim', 'Take it and go. Just go, before my daughter sees you.'],
    ]],
    barks: {
      notice: [['lead', 'Time is up, time is up!'], ['lead', 'Clock is running, deal with him!']],
      fight: ['Somebody watch the door!', ['crew', 'Big Maggie, he has got friends upstairs?'],
        'Ninety seconds! We had ninety seconds!', ['crew', 'Is this in the job description, Big Maggie?'],
        ['lead', 'Keep the bags off the floor!'], 'Who is on the clock? Somebody watch the clock!'],
      losing: ['I am not paid enough for this.', ['crew', 'Big Maggie, I want a raise. Or out.']],
      down: ['Tell my union.', 'I am on my break. I am on my break.', 'Put me down as off sick.'],
      flee: ['Clocking off! Clocking off!', 'Overtime is cancelled!'],
    },
    pleas: ['Take the till, leave my daughter alone!', 'Gina, stay down!'],
    after: [
      { tone: 'proud', gesture: 'heart', leave: 'walk', lines: [
        'Twenty-two years and nobody has ever taken this shop from me.',
        ['Gina', 'Dad. Dad, I got all of it. You were brave. Sort of.'],
        'Sort of. She gets that from her mother.',
      ] },
      { tone: 'warm', gesture: 'bow', leave: 'walk', lines: [
        'Anything on the shelf, it is yours. On the house. Forever.',
        'Not the good coffee. Anything else.',
      ] },
      { tone: 'thread', gesture: 'point', leave: 'phone', lines: [
        ['Gina', 'I got the van plate. They keep saying "the yard by the canal".'],
        'Go. Go, before they move it. I will call the police.',
      ], lead: { kind: 'standoff', story: 'canalyard',
        relay: 'The van from the shop job. The Night Shift are loading it by the canal',
        close: 'That was the Overtime Crew\'s yard. Gina\'s video did the rest.' } },
    ],
    failed: { relay: 'They cleared the till and left. Nobody hurt. The daughter filmed it.' },
  },

  grab: {
    crew: COURIERS,
    victim: { name: 'Inez Alvarez', design: 8 },
    place: 'van',
    scene: 'dragged',
    relay: [
      'Possible abduction. A woman being forced into a van',
      'Men in courier vests dragging a woman toward a van. Hurry',
    ],
    chatter: [[
      ['lead', 'Nobody is hurting anybody. We are just driving.'],
      ['victim', 'I have not told anyone! I have not told anyone anything!'],
      ['lead', 'Then you have nothing to worry about. Inside. Now.'],
    ], [
      ['crew', 'Frankie Red, she keeps grabbing the door.'],
      ['lead', 'Then take her hands off the door. Politely.'],
      ['victim', 'Help! Somebody! They are not couriers!'],
    ]],
    barks: {
      notice: ['Get her in the van!', ['lead', 'Quietly. Deal with it quietly.']],
      fight: ['Keep him off the van!', 'Doors, someone get the doors!', ['crew', 'Frankie Red, he is under the van!'],
        ['lead', 'Quietly, I said. Quietly!']],
      losing: ['This was supposed to be quiet.', ['crew', 'Frankie Red, we have to go!']],
      down: ['You have no idea who you have annoyed.', 'Not my van. Not my van.', 'Mr. Pell will hear of this.'],
      flee: ['Drive! Leave it, drive!', ['crew', 'Somebody tell Pell it was not me!']],
    },
    pleas: ['Let go of me!', 'Somebody help, please!'],
    after: [
      { tone: 'tense', gesture: 'hold', leave: 'walk', lines: [
        'I keep the books for a man who pays in cash and never signs anything.',
        'I found a second ledger. They know I found it.',
        'There is a lock-up on the river road. That is where the crates go.',
      ], lead: { kind: 'standoff', story: 'lockup',
        relay: 'Inez Alvarez\'s lock-up. Frankie Red\'s couriers are guarding crates there',
        close: 'The crates are evidence now. Ines can sleep tonight.' } },
      { tone: 'shaken', gesture: 'hold', leave: 'sit', lines: [
        'I am fine. I am fine. My hands will not stop.',
        'I will wait for a taxi. Under a streetlight. A bright one.',
      ] },
      { tone: 'name', gesture: 'point', leave: 'phone', lines: [
        'They work for a Mr. Pell. He has never once raised his voice.',
        'That is what frightens me. Thank you. I am calling my sister.',
      ] },
    ],
    failed: { relay: 'They got her in the van. I am tracking it. This is not over.',
      follow: { kind: 'hostage', story: 'market',
        relay: 'The van stopped by the old market. They are holding Ines there',
        close: 'Second time lucky. Ines is out of the van.' } },
  },

  carjack: {
    crew: { name: 'Benny and Sol', lead: 'Benny', member: 'Lookout', names: ['Benny', 'Sol'],
      look: { melee: [[25, 1], [25, 0], [8, 0]] } },
    victim: { name: 'Rae', design: 7 },
    place: 'car',
    scene: 'cardoor',
    relay: [
      'Carjacking at a light. There is a child in the back seat',
      'Two brothers pulling a mother from her car. Kid still inside',
    ],
    chatter: [[
      ['lead', 'Out, out. Keys on the seat. Nice and slow.'],
      ['victim', 'My son is in the back! Let me get my son!'],
      ['Sol', 'Benny. Benny, there is a kid. You said no kids.'],
    ], [
      ['Sol', 'Benny, it is an estate car. You said a fast one.'],
      ['lead', 'It is fast enough. Get the keys off her.'],
      ['victim', 'Take the car, take it! Just let me get him out first!'],
    ]],
    barks: {
      notice: [['lead', 'Sol, the bird. The bird!'], 'Get in the car! Get in!'],
      fight: ['Do not touch the car!', 'Mind the paint, mind the paint!', 'Not the windscreen!',
        ['crew', 'Benny, the alarm is going off!']],
      losing: ['Mum is going to kill us.', ['crew', 'Benny, I told you. I told you!']],
      down: ['This is the worst Tuesday.', 'I did not even want a car.', 'Can someone call Mum?'],
      flee: ['I am walking! I am just walking!', ['crew', 'Benny, wait for me!']],
    },
    pleas: ['Not with my boy in there!', 'Please, my son!'],
    after: [
      { tone: 'warm', gesture: 'heart', leave: 'walk', lines: [
        'He slept through it. The whole thing. He is still asleep.',
        'He is going to be so cross he missed you.',
      ] },
      { tone: 'wry', gesture: 'wave', leave: 'walk', lines: [
        'Thank you, bird. That is what he calls you. Bird.',
        'He has a drawing of you on the fridge. The arms are very long.',
      ] },
      { tone: 'thread', gesture: 'point', leave: 'phone', lines: [
        'They said any car on this street. Like someone had a list.',
        'A shop takes them apart near the junction. Benny said it out loud.',
      ], lead: { kind: 'robbery', story: 'chopshop',
        relay: 'Rae\'s tip. A chop shop near the junction, and a mechanic kept there',
        close: 'That chop shop is finished. Winnie is going home. Rae\'s boy is still asleep.' } },
    ],
    failed: { relay: 'They took the car. Rae got her boy out first. Both safe.' },
  },

  hostage: {
    crew: { name: 'Wild Wendell\'s lot', lead: 'Wild Wendell', member: 'Lookout',
      look: { lead: [23, 0], melee: [[16, 3], [11, 3]], ranged: [[22, 1]] } },
    victim: { name: 'Gus', design: 15 },
    place: 'deli',
    scene: 'held',
    relay: [
      'Hostage outside a deli. One man holding the owner',
      'A nervous man holding the deli owner on the pavement',
    ],
    chatter: [[
      ['lead', 'Nobody come closer! I mean it. I think I mean it.'],
      ['victim', 'Son, your suit is three sizes too big. Who dressed you?'],
      ['lead', 'It was my dad\'s! Stop talking about the suit!'],
    ], [
      ['crew', 'Wild Wendell, we said in and out. This is not in and out.'],
      ['lead', 'He would not open the till! What was I meant to do?'],
      ['victim', 'Ask nicely, maybe. Have you tried asking nicely?'],
    ]],
    barks: {
      notice: [['lead', 'Stay back! I have got him!'], ['lead', 'Nobody move or the deli man gets it!']],
      fight: ['Do something, do something!', 'Is he allowed to do that?', ['crew', 'Wild Wendell, mind the deli window!'],
        'I did not sign up for a bird!'],
      losing: ['This is going really badly.', ['crew', 'Wild Wendell, let him go, man!']],
      down: ['I just wanted the takings.', ['lead', 'Tell my dad sorry about the suit.'], 'The pavement is very cold.'],
      flee: ['I quit! I quit crime!', 'I am going to get a proper job!'],
    },
    pleas: ['Easy, son. Easy. Nobody needs to get hurt.'],
    after: [
      { tone: 'comic', gesture: 'shrug', leave: 'walk', lines: [
        'Thirty years. Raccoons, a flood, my brother-in-law. Now this.',
        'Come in any time. The pastrami is on me. Not the bread. The pastrami.',
      ] },
      { tone: 'merciful', gesture: 'hold', leave: 'walk', lines: [
        'Go easy on the kid. He was shaking worse than me.',
        'Someone should find him a suit that fits. And a job.',
      ] },
      { tone: 'thread', gesture: 'point', leave: 'walk', lines: [
        'He kept saying the Ledger man would be angry. A ledger man.',
        'Some fellow collects from every shop on this row. Nobody says no.',
      ], lead: { kind: 'racket', relay: 'Gus was right. The Tollmen are shaking down a food stall nearby',
        close: 'No more collections on Gus\'s row. The deli is giving out pastrami.' } },
    ],
    failed: { relay: 'They took the takings and let Gus go. He is shaken, but unhurt.' },
  },

  racket: {
    crew: TOLLMEN,
    victim: { name: 'Rosa', design: 22 },
    place: 'food stall',
    scene: 'stall',
    relay: [
      'Extortion. Men in vests shaking down a food stall',
      'A crew with clipboards leaning on a street vendor. It is a racket',
    ],
    chatter: [[
      ['lead', 'It is a fee, madam, not a threat. The threat is separate.'],
      ['victim', 'I paid last week! And the week before!'],
      ['crew', 'Prices went up. Inflation. It is on the form.'],
    ], [
      ['lead', 'Sign here, here, and here. Initial the threat.'],
      ['victim', 'I am not signing your nonsense. Get off my pitch.'],
      ['crew', 'She said nonsense, Mr. Penny. Is that a fine?'],
    ]],
    barks: {
      notice: [['lead', 'Unlicensed interference! Write him up!'], 'That is a fine. That is a big fine.'],
      fight: ['Clipboards up!', 'Section four, sub-clause: get him!', ['lead', 'This is an official inspection!'],
        'Fine him! Fine him double!', ['crew', 'Mr. Penny, which form is this?']],
      losing: ['This is not in the regulations.', ['crew', 'I want to speak to a supervisor!']],
      down: ['I am filing a complaint.', 'My vest... my lovely vest...', 'This will go on your record.'],
      flee: ['The office is closed! Closed!', 'Appeal rejected! Running!'],
    },
    pleas: ['That is my whole week, please!', 'My cart, not my cart!'],
    after: [
      { tone: 'defiant', gesture: 'wave', leave: 'stay', lines: [
        'A fee! Fee THAT! Come back and I have a ladle for you too!',
        'You. Free tamales. Every day. Do not argue with me.',
      ] },
      { tone: 'warm', gesture: 'bow', leave: 'stay', lines: [
        'Everyone on this street was too scared to look. Now they are clapping.',
        'Twelve years I sell here. Tonight is the first night it feels mine.',
      ] },
      { tone: 'thread', gesture: 'point', leave: 'stay', lines: [
        'He dropped his list. Six stalls. Mine was only number three.',
        'Number four is the flower stall two streets over. Tonight.',
      ], lead: { kind: 'racket', story: 'flowerstall',
        relay: 'Rosa\'s list was right. The Tollmen are at the flower stall',
        close: 'Two off the list. Mia kept her stall. They are calling it the Rosa rule.' } },
    ],
    failed: { relay: 'The Tollmen took their fee and moved on. Rosa is packing up.' },
  },

  brawl: {
    crew: { name: 'The wedding party', lead: 'Cousin Dex', member: 'Guest',
      look: { melee: [[13, 0], [13, 2], [8, 1], [11, 3]], ranged: [[8, 3]] } },
    victim: { name: 'Grace', design: 13 },
    place: 'wedding',
    scene: 'surrounded',
    relay: [
      'Large fight outside a function hall. Wedding guests',
      'Mass brawl at a wedding. Mostly enthusiasm. The bride is in it',
    ],
    chatter: [[
      ['lead', 'He said my speech was too long! In front of Nan!'],
      ['crew', 'It was forty minutes, Dex! Nan fell asleep!'],
      ['victim', 'Can everyone please stop hitting each other at my wedding!'],
    ], [
      ['crew', 'Who moved the seating plan? Who put us by the toilets?'],
      ['lead', 'That table was for family! Real family!'],
      ['victim', 'Everyone is family! That is what a wedding is! Stop it!'],
    ]],
    barks: {
      notice: ['Who invited him?', 'Is he with the bride or the groom?'],
      fight: ['For the groom!', 'That is my good jacket!', 'Somebody grab his arms!', 'Not the cake table!',
        ['crew', 'Dex, he is on the bride\'s side!']],
      losing: ['This is worse than the speech.', 'Can we go back to the dancing?'],
      down: ['I love you all. I love everyone.', 'I am fine. I am resting.', 'Save me some cake.'],
      flee: ['I was never here! Tell Nan I left early!', 'I am going back to the bar!'],
    },
    pleas: ['Marcus, do something!', 'My dress! Not the dress!'],
    after: [
      { tone: 'comic', gesture: 'shrug', leave: 'walk', lines: [
        'You webbed my uncle to a lamppost. Honestly the best part of the day.',
        'Can you leave him there until the cake? Just until the cake.',
      ] },
      { tone: 'warm', gesture: 'heart', leave: 'walk', lines: [
        'Marcus said this would be a quiet wedding. Marcus lied.',
        'Come in, there is cake. There is so much cake.',
      ] },
      { tone: 'wry', gesture: 'wave', leave: 'walk', lines: [
        'His side and my side finally agree on something. You.',
        'You are invited to the christening. That is a threat and a promise.',
      ] },
    ],
    failed: { relay: 'The brawl burned itself out. Somebody started a conga line.' },
  },

  standoff: {
    crew: { name: 'The Rooftop Kings', lead: 'Jojo', member: 'Kestrel',
      look: { melee: [[16, 1], [22, 2]], ranged: [[16, 1]], heavy: [[15, 3]] } },
    victim: { name: 'Mrs. Vale', design: 1, unseen: true },
    place: 'corner',
    scene: 'corner',
    relay: [
      'Armed group holding a corner. A resident is calling from her window',
      'The Rooftop Kings are holding the corner. Shots fired at a window',
    ],
    chatter: [[
      ['lead', 'This corner is ours now. Tell the street.'],
      ['crew', 'Old lady in the window is calling the police again.'],
      ['Mrs. Vale', 'I can hear you, Joseph! I taught you to read!'],
    ], [
      ['crew', 'Jojo, how long do we stand here? My feet are cold.'],
      ['lead', 'Until they know whose corner it is.'],
      ['Mrs. Vale', 'It is the council\'s corner, Joseph. I have checked.'],
    ]],
    barks: {
      notice: [['lead', 'It is him. Positions!'], 'Light him up!'],
      fight: ['Hold the corner!', 'Do not let him near the steps!', ['lead', 'The Rooftop Kings does not move!'],
        'Get him off the steps!', ['crew', 'Jojo, the old lady is cheering for him!'], 'Keep the corner! Keep it!'],
      losing: [['crew', 'Jojo, we cannot hold it!'], 'The corner is not worth it, man!'],
      down: ['Tell my mum I was at work.', 'This corner hates me.', 'I want a different corner.'],
      flee: ['It is yours! Have the corner!', 'The Rooftop Kings, fall back!'],
    },
    pleas: [['Mrs. Vale', 'Mind yourself down there!']],
    after: [
      { tone: 'warm', gesture: 'wave', leave: 'stay', lines: [
        ['Mrs. Vale', 'Wait there. I am lowering biscuits on a string.'],
        ['Mrs. Vale', 'Ginger nuts. I am not made of money.'],
      ] },
      { tone: 'thread', gesture: 'point', leave: 'stay', lines: [
        ['Mrs. Vale', 'Their crates had a stamp on them. The old dock on the east side.'],
        ['Mrs. Vale', 'I wrote the number down. I write everything down, dear.'],
      ], lead: { kind: 'cinders', relay: 'Mrs. Vale\'s dock stamp. The Matchmen are at a warehouse by it',
        close: 'The dock is quiet. Mrs. Vale has started a second notebook.' } },
      { tone: 'wry', gesture: 'shrug', leave: 'stay', lines: [
        ['Mrs. Vale', 'Joseph was in my class. He was a lovely reader.'],
        ['Mrs. Vale', 'Tell him I still have his book report. It was very good.'],
      ] },
    ],
    failed: { relay: 'The Rooftop Kings still hold the corner. Mrs. Vale has closed her curtains.' },
  },

  pack: {
    crew: { name: 'Dogface Fenn\'s dogs', lead: 'Dogface Fenn', member: 'Handler',
      look: { melee: [[24, 0], [9, 3]], ranged: [[8, 2]] } },
    victim: { name: 'Marcus', design: 3 },
    place: 'courier',
    scene: 'circled',
    relay: [
      'Dogs and a crew have a courier cornered. Units hanging back',
      'A courier up on a car roof, dogs circling. The handlers are laughing',
    ],
    chatter: [[
      ['lead', 'Come down, courier. The dogs only want to say hello.'],
      ['victim', 'I have a signature required! I need a signature!'],
      ['crew', 'Dogface Fenn, the big one is eating his parcel.'],
    ], [
      ['victim', 'I am on a schedule! I have eleven more drops!'],
      ['lead', 'Make it ten. The dogs like that one.'],
      ['crew', 'Dogface Fenn, she has got the parcel open. It is socks.'],
    ]],
    barks: {
      notice: [['lead', 'Let them off the lead!'], ['lead', 'Get him, girls!']],
      fight: ['Go round him, go round!', 'Heel! No, not heel, bite!', ['crew', 'Dogface Fenn, the small one is licking him!'],
        ['lead', 'Get in there, girls!'], 'Mind the dogs! Mind my feet!', 'Fetch! Fetch him!'],
      losing: ['The dogs are not listening!', ['crew', 'Dogface Fenn, they like him!']],
      down: ['Who is a good boy... not me...', 'My dogs...', 'Sit. Stay. That means me.'],
      flee: [['lead', 'Come on, girls! Home!'], ['crew', 'Dogface Fenn is leaving! Dogs, follow Dogface Fenn!']],
    },
    pleas: ['Good dog. Nice dog. Please be a nice dog.'],
    after: [
      { tone: 'comic', gesture: 'shrug', leave: 'walk', lines: [
        'I need a signature for this parcel. Would you? No? Worth a try.',
        'Wait, can you sign as "neighbour"? You are sort of everyone\'s neighbour.',
      ] },
      { tone: 'warm', gesture: 'heart', leave: 'walk', lines: [
        'They were not bad dogs. Somebody taught them to be like that.',
        'I am going to tell the shelter on Fifth. They will want those dogs.',
      ] },
      { tone: 'thread', gesture: 'point', leave: 'walk', lines: [
        'The address on this parcel does not exist. I checked three times.',
        'It was a trap. Someone wanted a courier out here. Why?',
      ], lead: { kind: 'grab', relay: 'Marcus\'s fake address. Frankie Red\'s couriers have a woman by a van',
        close: 'Marcus was right about the address. The van crew are done.' } },
    ],
    failed: { relay: 'Marcus climbed out on his own. The parcel did not make it.' },
  },

  cinders: {
    crew: { name: 'The Matchmen', lead: 'Lucy Sparks', member: 'Matchman',
      look: { melee: [[19, 0], [9, 0]] } },
    victim: { name: 'Tommy', design: 23 },
    place: 'warehouse',
    scene: 'cans',
    relay: [
      'Arson. A building marked empty. It may not be',
      'Men with fuel cans at a warehouse. The night watchman is still inside',
    ],
    chatter: [[
      ['lead', 'Building is empty. Paperwork says so.'],
      ['victim', 'I am not paperwork! I am the watchman! And there is a cat!'],
      ['crew', 'Lucy Sparks, nobody said anything about a cat.'],
    ], [
      ['crew', 'Which door do we start at? Front or back?'],
      ['lead', 'All of them. Then we were never here.'],
      ['victim', 'People sleep in there! Do you hear me? People!'],
    ]],
    barks: {
      notice: [['lead', 'Light it! Light it now!'], 'Burn the lot!'],
      fight: ['Keep him back from the cans!', 'Somebody find a match!', ['lead', 'Keep him away from the doors!'],
        'Who has the lighter? Who had it last?', ['crew', 'Lucy Sparks, the cans are leaking on my shoes!'],
        'Hold him! I will get the matches!'],
      losing: ['We are going to burn ourselves at this rate!', ['crew', 'Lucy Sparks, call it!']],
      down: ['I smell like petrol. I smell like petrol.', 'Not the eyebrows again.', 'Put me out. Am I on fire?'],
      flee: ['Smoke! Run!', 'I am not burning for this!'],
    },
    pleas: ['Dumpling is still inside!', 'Help, the doors are chained!'],
    after: [
      { tone: 'warm', gesture: 'hold', leave: 'walk', lines: [
        'Dumpling! You found Dumpling! She is fat and furious and alive!',
        'She does not like anybody. Look. She likes you.',
      ] },
      { tone: 'twist', gesture: 'point', leave: 'stay', lines: [
        'Empty, they said. Eleven families sleep in the back of this building.',
        'The owner wanted them out. He paid for the fire. I know he did.',
      ] },
      { tone: 'grim', gesture: 'shrug', leave: 'walk', lines: [
        'Tonight it was this building. Tomorrow they find another empty one.',
        'I am going to go and wake everyone up. Tell them what nearly happened.',
      ] },
    ],
    failed: { relay: 'The fire crew got Tommy out. The building is gone.' },
  },

  menace: {
    crew: { name: 'The Collector\'s men', lead: 'Brick Brannock', member: 'Debt man',
      look: { melee: [[24, 3], [11, 2]], heavy: [[23, 2]] } },
    victim: { name: 'Mrs. Nguyen', design: 1 },
    place: 'laundrette',
    scene: 'smash',
    relay: [
      'Heavy suspect wrecking a laundrette. Family inside',
      'Big man, very angry, taking a laundrette apart. Do not engage alone',
    ],
    chatter: [[
      ['lead', 'You owe, Mrs. Nguyen. Everybody on this street owes.'],
      ['victim', 'We paid you! We paid you twice!'],
      ['lead', 'That was the interest. Now comes the loan.'],
    ], [
      ['lead', 'Nice machines. Shame if they stopped spinning.'],
      ['victim', 'Please. My husband is sick. We will pay on Friday.'],
      ['lead', 'Friday was last week. Today is collection day.'],
    ]],
    barks: {
      notice: [['lead', 'Little bird. I collect those too.'], ['lead', 'You owe me a fight now.']],
      fight: [['lead', 'Hold him for me!'], ['crew', 'Brick Brannock is coming through!'], ['lead', 'Pin his arms! I will do the rest!'],
        ['crew', 'Make room for Brick Brannock!'], 'Get his arms! Get his legs! Get something!',
        ['lead', 'Bring him here. I want a word.']],
      losing: [['lead', 'He is still standing? Hit him harder!'], ['crew', 'Boss, he is not going down!']],
      down: [['lead', 'I will... collect... later.'], 'Somebody write this down.', ['crew', 'Brick Brannock, I quit.']],
      flee: [['lead', 'This is not over, bird. Everybody owes.'], ['crew', 'Run! He is not human!']],
    },
    pleas: ['My children are in the back!', 'Please, the machines are all we have!'],
    after: [
      { tone: 'fierce', gesture: 'point', leave: 'stay', lines: [
        'He lent my husband money. Then more money for the money.',
        'Tell the street the leash is off. Nobody pays Brick Brannock now.',
      ] },
      { tone: 'warm', gesture: 'bow', leave: 'stay', lines: [
        'Free laundry. For life. Bring the suit, I can get anything out.',
        'Anything. Do not tell me what it is. I can get it out.',
      ] },
      { tone: 'quiet', gesture: 'hold', leave: 'stay', lines: [
        'Half the machines are broken. The other half are mine.',
        'I will open tomorrow. On time. That is the answer to him.',
      ] },
    ],
    failed: { relay: 'Brick Brannock left with the takings. The Nguyens are all safe.' },
  },

  crash: {
    victim: { name: 'Daisy', design: 17 },
    place: 'crash',
    scene: 'trapped',
    relay: [
      'Car crash, driver trapped',
      'Crash at a junction. The driver is pinned behind the wheel',
    ],
    pleas: ['Get me out of here!', 'The door will not open!'],
    after: [
      { tone: 'wry', gesture: 'shrug', leave: 'sit', lines: [
        'I teach people to drive. I am a driving instructor.',
        'I said "brake". She heard "break". She broke it. She broke everything.',
      ] },
      { tone: 'warm', gesture: 'heart', leave: 'sit', lines: [
        'My student ran. She is fine. She is behind that bin, crying.',
        'Tell her she passed the emergency stop. Eventually.',
      ] },
    ],
    failed: { relay: 'The fire crew cut her out. She will be all right, no thanks to us.' },
  },

  collapse: {
    victim: { name: 'Mo', design: 11 },
    place: 'scaffold',
    scene: 'trapped',
    relay: [
      'Scaffold collapse, worker pinned',
      'Scaffolding down on a building site. One worker under it',
    ],
    pleas: ['My leg, I cannot move it!', 'Lift it, just lift it a bit!'],
    after: [
      { tone: 'warm', gesture: 'bow', leave: 'sit', lines: [
        'Fifteen years on scaffolds. Never once fell off one. It fell on me.',
        'I owe you a pint. Two pints. However many a bird drinks.',
      ] },
      { tone: 'thread', gesture: 'point', leave: 'sit', lines: [
        'These bolts were sawn. Look. Halfway through, clean.',
        'Somebody wanted this down. The site boss has been paying a man to scare us.',
      ], lead: { kind: 'menace', story: 'site',
        relay: 'Mo\'s sawn bolts. Hask, the man paid to scare the site, is there now',
        close: 'The site is safe. Mo is back up the scaffold, checking every bolt.' } },
    ],
    failed: { relay: 'The site crew got Mo free. His leg is broken, but he is all right.' },
  },

  stuck: {
    victim: { name: 'Yusuf', design: 18 },
    place: 'van fire',
    scene: 'trapped',
    relay: [
      'Delivery van fire, driver stuck inside',
      'A van on fire and the driver cannot get out. Pizza van, I think',
    ],
    pleas: ['Please, it is jammed!', 'The door! The door is stuck!'],
    after: [
      { tone: 'comic', gesture: 'shrug', leave: 'walk', lines: [
        'Twenty pizzas. Twenty. Still hot, actually. Very hot.',
        'Take one. Take two. Nobody is getting these in thirty minutes now.',
      ] },
      { tone: 'warm', gesture: 'heart', leave: 'phone', lines: [
        'I told my boss this van was a death trap. Now I can prove it.',
        'Thank you. I am calling my wife. Then my lawyer. Then my wife again.',
      ] },
    ],
    failed: { relay: 'The fire crew reached Yusuf in time. The van is a total loss.' },
  },
  // Chance stories: the same kind of trouble with other people in it.
  // A kind with more than one turns up as each in turn (incidents.js
  // CHANCE), so an evening's muggings are three different evenings, not
  // the same old man three times over.

  // A nurse at the night bus stop, boxed in on the bench.
  busstop: {
    kind: 'mugging',
    crew: { name: 'Loudmouth Lou’s lot', lead: 'Loudmouth Lou', member: 'Hendry',
      look: { melee: [[22, 1], [8, 0]] } },
    victim: { name: 'Bea', design: 5 },
    place: 'bus stop',
    scene: 'shelter',
    relay: [
      'A nurse being robbed at a bus stop. Three of them on her',
      'Night bus stop. A woman in scrubs, boxed in on the bench',
    ],
    chatter: [[
      ['lead', 'Night bus is twenty minutes, love. We have got time.'],
      ['victim', 'I have done a fourteen-hour shift. Please let me sit here.'],
      ['crew', 'Lou, she is a nurse. My mum is a nurse. This feels wrong.'],
    ], [
      ['crew', 'Lou, she has only got a lanyard and a banana.'],
      ['lead', 'Then we take the banana. Phone first, though.'],
      ['victim', 'I stitched up a boy like you tonight. Same trainers.'],
    ]],
    barks: {
      notice: [['lead', 'Oh, brilliant. Him.'], 'Off the bench! Off it!'],
      fight: ['Get him off me!', 'Round the back of the shelter!', ['crew', 'Lou, the bus is coming!'],
        'Somebody grab the phone!', ['crew', 'Lou, which one do I hit?']],
      losing: [['crew', 'Lou, I want to get the bus home.'], 'This is the worst stop on the route.'],
      down: ['I will wait for the next one.', 'Can somebody call me a nurse?', ['crew', 'Tell my mum I was nice.']],
      flee: ['Bus! Hold the bus!', ['crew', 'I am walking home!']],
    },
    pleas: ['Please, it is the only phone I have.', 'I have to be back on at six!'],
    after: [
      { tone: 'tired', gesture: 'shrug', leave: 'sit', lines: [
        'Fourteen hours on my feet, and now this. I am going to sit down.',
        'If my bus comes, wave it down for me. I might be asleep.',
      ] },
      { tone: 'warm', gesture: 'heart', leave: 'walk', lines: [
        'I patch people up all night. Nobody ever patches the night up for me.',
        'If you ever need stitches, ask for Bea. Front of the queue.',
      ] },
      { tone: 'thread', gesture: 'point', leave: 'walk', lines: [
        'The tall one. I put a cast on that arm last month. He said a dog did it.',
        'Dogs, he said. A man with dogs, paid to scare couriers off a street.',
      ], lead: { kind: 'pack', relay: 'Bea\'s tip. Dogface Fenn\'s dogs have a courier cornered',
        close: 'Dogface Fenn\'s dogs are off the street. Bea says the cast comes off Thursday.' } },
    ],
    failed: { relay: 'They took Bea\'s phone and ran. She caught her bus home, shaking.' },
  },

  // An old chess teacher at a cash machine, made to empty his pension.
  cashpoint: {
    kind: 'mugging',
    crew: { name: 'The Receipts', lead: 'Tibbs the Ticket', member: 'Receipt',
      look: { melee: [[9, 2], [25, 3]] } },
    victim: { name: 'Mr. Petrov', design: 28 },
    place: 'cash machine',
    scene: 'cashpoint',
    relay: [
      'Robbery at a cash machine. An old man made to take his money out',
      'Three men at a cashpoint, one with a hand on an old man\'s shoulder',
    ],
    chatter: [[
      ['lead', 'Max it out, grandad. And print the receipt. I keep the receipts.'],
      ['victim', 'This is my pension. I teach chess in the park. That is all I do.'],
      ['crew', 'Tibbs the Ticket, why do we keep the receipts? Honestly, why?'],
    ], [
      ['crew', 'It says insufficient funds, Tibbs the Ticket. What does that mean?'],
      ['lead', 'It means try the other card. Everybody has another card.'],
      ['victim', 'I have one card. I have had it since nineteen eighty-two.'],
    ]],
    barks: {
      notice: [['lead', 'Cancel the transaction! Cancel it!'], 'Machine is closed, bird!'],
      fight: ['Keep him off the machine!', ['crew', 'Tibbs the Ticket, the receipts are blowing away!'],
        'Get round him!', 'Hit him! Hit him and keep the receipt!'],
      losing: [['crew', 'Tibbs the Ticket, I am filing this one under losses.'], 'Out of service! We are out of service!'],
      down: ['Please take your card.', 'Transaction declined.', ['crew', 'Tibbs the Ticket, keep my receipt.']],
      flee: ['Cash only! I am leaving!', ['crew', 'Somebody else can do the paperwork!']],
    },
    pleas: ['That is my pension, please!', 'I cannot remember the number! I am trying!'],
    after: [
      { tone: 'warm', gesture: 'bow', leave: 'walk', lines: [
        'Forty-one years I taught chess. The best move is the one nobody sees coming.',
        'Like a man dropping out of the sky. I will teach that one to the children.',
      ] },
      { tone: 'wry', gesture: 'shrug', leave: 'walk', lines: [
        'The machine still has my card. It has kept it. Machines have no manners.',
        'I will come back in the morning and argue with it.',
      ] },
      { tone: 'thread', gesture: 'point', leave: 'phone', lines: [
        'The small one had a corner shop\'s receipt. Three streets down. Tonight\'s date.',
        'He said Big Maggie was doing that one tonight. Who names a child Big Maggie?',
      ], lead: { kind: 'robbery', relay: 'Mr. Petrov\'s receipt. The Night Shift are robbing a corner shop',
        close: 'The corner shop is safe. Mr. Petrov has the receipt framed.' } },
    ],
    failed: { relay: 'They emptied Mr. Petrov\'s account and ran. The bank says it can stop it.' },
  },

  // Two pub darts teams after a disputed final, the landlady between them.
  derby: {
    kind: 'brawl',
    crew: { name: 'The darts teams', lead: 'Big Col', member: 'Darts player',
      look: { melee: [[23, 0], [16, 2]], ranged: [[16, 2]] } },
    victim: { name: 'Maureen', design: 29 },
    place: 'pub',
    scene: 'pub',
    relay: [
      'Fight outside a pub. Two darts teams, the landlady in the middle',
      'Pub brawl. A darts final went wrong. The landlady is between them',
    ],
    chatter: [[
      ['lead', 'That dart was over the line, Feathers! Over it!'],
      ['crew', 'It was a bounce-out, Col! Everybody saw it!'],
      ['victim', 'Gentlemen! It is a pub league! The prize is a ham!'],
    ], [
      ['crew', 'Who moved the oche? Somebody moved the oche!'],
      ['lead', 'Nobody goes home till we replay the last leg.'],
      ['victim', 'Nobody plays any leg. I am calling time on the lot of you.'],
    ]],
    barks: {
      notice: [['lead', 'Who let him in? This is a private match!'], 'Is he a sub? Whose sub is he?'],
      fight: ['Treble twenty, right on the chin!', 'For the Feathers!', 'Red Lion! Red Lion!',
        ['crew', 'Col, which team is he on?'], 'Mind the pints! Mind the pints!', 'Somebody hold his arms!'],
      losing: ['This is worse than losing the ham.', ['crew', 'Col, I think we both lost.']],
      down: ['Bust.', 'I am out. I am checking out.', ['crew', 'Tell the Red Lion they can have the ham.']],
      flee: ['Last orders! Run!', ['crew', 'Back to the Feathers! No, wait, not there!']],
    },
    pleas: ['Not the windows! I have just had them done!', 'Col, put that stool down!'],
    after: [
      { tone: 'comic', gesture: 'shrug', leave: 'walk', lines: [
        'Twenty years I have run this pub. First time the darts got exciting.',
        'Come in and have a throw. You clearly have the aim for it.',
      ] },
      { tone: 'warm', gesture: 'heart', leave: 'stay', lines: [
        'The ham goes to you. I am not asking anybody. It is decided.',
        'Big Col will cry. Let him cry. It is a very good ham.',
      ] },
      { tone: 'wry', gesture: 'point', leave: 'stay', lines: [
        'Both teams are barred. For a week. Then they will be back. They always are.',
        'Where else would they go? Nobody else will have them.',
      ] },
    ],
    failed: { relay: 'The darts teams wore themselves out. Maureen has barred everyone. Again.' },
  },

  // A busker on his knees over his guitar, a stag do round him.
  busker: {
    kind: 'brawl',
    crew: { name: 'The stag do', lead: 'Tolly', member: 'Stag',
      look: { melee: [[13, 3]], ranged: [[13, 3]] } },
    victim: { name: 'Remy', design: 27 },
    place: 'busker',
    scene: 'horseshoe',
    relay: [
      'A stag do is kicking a busker\'s pitch in. Six of them, one of him',
      'Group attacking a street musician. He is down, protecting his guitar',
    ],
    chatter: [[
      ['lead', 'Play something we know! Something with a chorus!'],
      ['victim', 'I am playing something you know. You are too drunk to know it.'],
      ['crew', 'Tolly, he has got forty quid in the case. Forty!'],
    ], [
      ['crew', 'Tolly, it is Dean\'s stag do. Can we just go to the next pub?'],
      ['lead', 'Not till he plays the song. The song, mate. You know the one.'],
      ['victim', 'I do not know the one. Nobody ever knows the one.'],
    ]],
    barks: {
      notice: [['lead', 'Oi! An encore! Get him!'], 'Is he part of the act?'],
      fight: ['For Dean!', 'Somebody film this!', ['crew', 'Tolly, I have lost a shoe!'],
        'Hold him still for a photo!', ['crew', 'Tolly, Dean is asleep in a bin!']],
      losing: [['crew', 'Tolly, Dean is crying.'], 'Best stag do ever. Worst stag do ever.'],
      down: ['Tell Dean I love him.', 'I am having a little sit.', ['crew', 'Is this the next pub?']],
      flee: [['lead', 'Next pub! Everybody, next pub!'], 'Dean, run! Not you, Dean, the other Dean!'],
    },
    pleas: ['Not the guitar! It was my dad\'s!', 'Take the money, leave the guitar!'],
    after: [
      { tone: 'warm', gesture: 'heart', leave: 'stay', lines: [
        'This guitar was my dad\'s. He played this same corner for thirty years.',
        'Stay for one song. It is the one he wrote. Nobody ever stays for it.',
      ] },
      { tone: 'comic', gesture: 'shrug', leave: 'stay', lines: [
        'Forty quid and one shoe. Not a bad night, for a Tuesday.',
        'If a man called Dean comes back for this shoe, it is a fiver.',
      ] },
      { tone: 'wry', gesture: 'point', leave: 'walk', lines: [
        'They all wanted the song. Everybody wants the song. Nobody knows which.',
        'I am going to write one and call it that. "The Song". I will be rich.',
      ] },
    ],
    failed: { relay: 'The stag do kicked the case over and moved on. Remy kept the guitar. Just.' },
  },

  // A pensioner knocked down for her handbag, and the letters in it.
  handbag: {
    kind: 'snatch',
    crew: { name: 'The Lightfoots', lead: 'Skip Lightfoot', member: 'Lightfoot',
      look: { melee: [[24, 2], [19, 1]] } },
    victim: { name: 'Grandma Dot', design: 20 },
    place: 'handbag',
    scene: 'handbag',
    relay: [
      'Handbag snatch. A pensioner knocked down, the thieves on foot',
      'Three lads took an old woman\'s bag. She is on the pavement',
    ],
    chatter: [[
      ['lead', 'Lovely bag, nan. Very vintage. Very sellable.'],
      ['victim', 'There are letters in there! Fifty years of letters!'],
      ['crew', 'Skip Lightfoot, it is just letters. And a lot of mints.'],
    ], [
      ['crew', 'Skip Lightfoot, she is still holding the strap. She is strong, Skip Lightfoot.'],
      ['lead', 'She is about ninety. Pull harder.'],
      ['victim', 'I am eighty-four, you cheeky little toad!'],
    ]],
    barks: {
      notice: [['lead', 'Split! Split! Go!'], 'Bird! Leg it!'],
      fight: ['Throw me the bag! Throw it!', 'Over the bins!', ['crew', 'Skip Lightfoot, she is chasing us too!'],
        'He is on the wall again!'],
      losing: ['These mints are not worth it!', ['crew', 'Skip Lightfoot, drop the bag!']],
      down: ['Have the mints. Have all the mints.', 'Beaten by a nan and a bird.', ['crew', 'Tell Skip Lightfoot I dropped it.']],
      flee: ['Keep the letters! Keep them!', ['crew', 'I am going straight! I swear!']],
    },
    pleas: ['Those letters are from my Arthur!'],
    after: [
      { tone: 'warm', gesture: 'hold', leave: 'walk', lines: [
        'Every letter Arthur ever wrote me. Fifty-one years of them.',
        'He wrote one every Friday. Even when he was only in the next room.',
      ] },
      { tone: 'comic', gesture: 'shrug', leave: 'walk', lines: [
        'Have a mint. Have two. You look like you need feeding.',
        'And tell that boy his mother would be ashamed. I know his mother.',
      ] },
      { tone: 'thread', gesture: 'point', leave: 'walk', lines: [
        'The little one kept boasting. His cousins take cars. With children in them.',
        'Benny and Sol, he said. As if those were names to be proud of.',
      ], lead: { kind: 'carjack', relay: 'Grandma Dot\'s tip. Benny and Sol are taking a car, a child in the back',
        close: 'Benny and Sol are done. Grandma Dot has written to their mother.' } },
    ],
    failed: { relay: 'The Lightfoots got away with Grandma Dot\'s bag. She is offering a reward in mints.' },
  },

  // A taxi on its side, its fare long gone.
  cabcrash: {
    kind: 'crash',
    victim: { name: 'Sunny', design: 31 },
    place: 'taxi',
    scene: 'trapped',
    relay: [
      'Taxi on its side at a junction. The driver is trapped',
      'A cab hit a bollard. The driver is pinned, the passenger ran off',
    ],
    pleas: ['My leg is stuck under the wheel!', 'Get this door off me, please!'],
    after: [
      { tone: 'comic', gesture: 'shrug', leave: 'sit', lines: [
        'He jumped out without paying. Forty-three pounds on the meter!',
        'He left his umbrella. I am keeping the umbrella.',
      ] },
      { tone: 'warm', gesture: 'heart', leave: 'phone', lines: [
        'Twenty-six years driving this city. First time I ever needed a lift.',
        'I am calling my daughter. She said this cab was too old. She was right.',
      ] },
    ],
    failed: { relay: 'The fire crew cut Sunny out of the cab. He is asking about his fare.' },
  },

  // A baker's van over, a christening cake in pieces.
  cakevan: {
    kind: 'crash',
    victim: { name: 'Greta', design: 30 },
    place: 'cake van',
    scene: 'trapped',
    relay: [
      'Bakery van overturned. The driver cannot get out',
      'Van on its side, cake everywhere. The driver is still in her seat',
    ],
    pleas: ['The seat belt is stuck! I cannot reach it!', 'Mind the cake! No, mind me! Me first!'],
    after: [
      { tone: 'comic', gesture: 'shrug', leave: 'sit', lines: [
        'Three tiers. A christening cake. It is now one tier and a puddle.',
        'The baby will not know. Babies do not know about tiers.',
      ] },
      { tone: 'warm', gesture: 'heart', leave: 'walk', lines: [
        'Twenty years baking and I have never once dropped a cake. Never.',
        'Come by the bakery. You get the first slice of everything. For ever.',
      ] },
    ],
    failed: { relay: 'The fire crew got Greta out. The cake did not survive.' },
  },

  // Follow-ups: the trouble a lead or a lost fight promised, told as its
  // own story. They never turn up by chance, only at the end of a thread,
  // and none of them leads back to the one that sent the hero there.

  // Lost the kidnapping with Ines still held: the van turns up again.
  market: {
    kind: 'hostage',
    crew: COURIERS,
    victim: { name: 'Inez Alvarez', design: 8 },
    place: 'old market',
    scene: 'held',
    relay: [
      'Frankie Red\'s couriers are holding Inez Alvarez at the old market',
      'The van is parked in the old market. Ines is still with them',
    ],
    chatter: [[
      ['lead', 'Nobody is coming, Miss Albu. Mr. Pell made sure of that.'],
      ['victim', 'Somebody already came once. He will come again.'],
      ['crew', 'Frankie Red, she has a point. He did come once.'],
    ], [
      ['crew', 'Why the market? It smells of fish, Frankie Red.'],
      ['lead', 'Because nobody looks twice at a van in a market.'],
      ['victim', 'They will look twice at you. I made sure of that.'],
    ]],
    barks: {
      notice: [['lead', 'Him again. Keep her in front of you.'], 'It is the same one! From the street!'],
      fight: ['Keep her between you and him!', 'Watch the stalls, he comes off the roofs!',
        ['crew', 'Frankie Red, get her to the van!'], 'Hold the van door!', ['crew', 'Frankie Red, the fishmonger is throwing things!']],
      losing: [['crew', 'Frankie Red, twice is a pattern!'], 'Mr. Pell did not pay for this.'],
      down: ['Not again. Not again.', 'I should have stayed a real courier.', ['crew', 'Tell Pell I was off sick.']],
      flee: ['Leave the van! Leave all of it!', ['crew', 'Frankie Red, I resign!']],
    },
    pleas: ['Let go! You are hurting my arm!', 'I am not getting back in that van!'],
    after: [
      { tone: 'relief', gesture: 'hold', leave: 'sit', lines: [
        'Twice. You came twice. Nobody has ever come for me twice.',
        'I am going to sit on this crate and shake for a while.',
      ] },
      { tone: 'thread', gesture: 'point', leave: 'phone', lines: [
        'In the van they talked about the lock-up. The crates go out tomorrow.',
        'If the crates go, my ledger is just numbers. Go tonight.',
      ], lead: { kind: 'standoff', story: 'lockup',
        relay: 'Inez Alvarez\'s tip. Frankie Red\'s couriers are moving crates from a lock-up',
        close: 'The crates stayed in the lock-up. Ines has her evidence.' } },
      { tone: 'fierce', gesture: 'shrug', leave: 'walk', lines: [
        'They kept saying Mr. Pell would be disappointed in me. In me!',
        'Let him be disappointed. I am going to the police with all of it.',
      ] },
    ],
    failed: { relay: 'They ran when the sirens came. Ines walked out on her own. Shaken, not hurt.' },
  },

  // The end of the couriers' thread: what Ines found, under guard.
  lockup: {
    kind: 'standoff',
    crew: COURIERS,
    victim: { name: 'Danny', design: 4, unseen: true },
    place: 'lock-up',
    scene: 'guard',
    relay: [
      'Crew guarding a lock-up on the river road. Someone is shut inside',
      'Frankie Red\'s couriers at a lock-up. The night porter is locked in with the crates',
    ],
    chatter: [[
      ['lead', 'Trucks at six. Nobody opens this door before six.'],
      ['Danny', 'I can hear you! I am the porter! I have a key to my own door!'],
      ['crew', 'He keeps banging, Frankie Red. It is getting on my nerves.'],
    ], [
      ['crew', 'What is in the crates, Frankie Red? Honestly.'],
      ['lead', 'Paper. The kind that puts people away. So we guard it.'],
      ['Danny', 'Paper does not need six men! Let me out!'],
    ]],
    barks: {
      notice: [['lead', 'Him. Again. Nobody touch the door.'], 'Hold the door! Hold it!'],
      fight: ['Keep him off the crates!', 'Somebody shut that porter up!', ['crew', 'Frankie Red, where are the trucks?'],
        'Back to the door! Back!', ['lead', 'Nobody opens it! Not even for him!']],
      losing: [['crew', 'Frankie Red, that is three times now!'], 'Pell is not paying enough for this.'],
      down: ['I am lying down near the crates.', 'Tell the trucks to go home.', ['crew', 'I knew this job was cursed.']],
      flee: [['lead', 'Leave the paper! Run!'], ['crew', 'Frankie Red has gone! Everybody go!']],
    },
    pleas: [['Danny', 'Is someone out there? Open the door!'], ['Danny', 'I can hear fighting! Is it the good kind?']],
    after: [
      { tone: 'comic', gesture: 'wave', leave: 'stay', lines: [
        'Thank you. I have been in there since lunch. With paper.',
        'I read some. Mr. Pell is very bad at hiding money.',
      ] },
      { tone: 'warm', gesture: 'heart', leave: 'stay', lines: [
        'Nineteen years a night porter. First time anyone has portered me.',
        'I will mind the crates till the police come. I have a chair.',
      ] },
      { tone: 'grim', gesture: 'point', leave: 'stay', lines: [
        'There are names in these crates. Big names. Pell is only the middle.',
        'Somebody above him will want these back. Be careful, friend.',
      ] },
    ],
    failed: { relay: 'The trucks took the crates. Danny let himself out with his own key. He is fine.' },
  },

  // Rae's tip: where the stolen cars go, and the man made to strip them.
  chopshop: {
    kind: 'robbery',
    crew: { name: 'Fitch\'s spanners', lead: 'Fitch', member: 'Spanner',
      look: { melee: [[15, 2], [22, 3]], ranged: [[22, 0]] } },
    victim: { name: 'Winnie', design: 9 },
    place: 'chop shop',
    scene: 'workshop',
    relay: [
      'A chop shop near the junction. They have a mechanic doing the work',
      'Stolen cars being stripped in a yard. One of the men is not there by choice',
    ],
    chatter: [[
      ['lead', 'Wheels, seats, radio. Winnie, you are slowing down.'],
      ['victim', 'I fix cars. I do not do this. Let me go home.'],
      ['crew', 'Fitch, this one has a car seat in the back. A little one.'],
    ], [
      ['crew', 'How many tonight, Fitch? I lost count at nine.'],
      ['lead', 'Eleven. Benny was supposed to bring twelve.'],
      ['victim', 'Benny is in a cell. You should be next to him.'],
    ]],
    barks: {
      notice: [['lead', 'Down tools! Deal with him!'], 'Spanners up, lads!'],
      fight: ['Not near the cars!', 'Hit him with the jack!', ['crew', 'Fitch, he is on the car!'], 'Jack him up!',
        ['crew', 'Fitch, the spare tyres are rolling!']],
      losing: [['crew', 'Fitch, this yard is done!'], 'I am not losing a tooth for a hubcap.'],
      down: ['My back. My actual back.', 'Put me with the spare tyres.', ['crew', 'Fitch, I am clocking off.']],
      flee: ['Leave the cars! Leave everything!', ['lead', 'Over the fence! Go!']],
    },
    pleas: ['Help! They will not let me leave!', 'I only fix cars! I only fix them!'],
    after: [
      { tone: 'warm', gesture: 'heart', leave: 'walk', lines: [
        'Three weeks they kept me at it. Three weeks of other people\'s cars.',
        'There is an estate car out back with a car seat. Get it home to its family.',
      ] },
      { tone: 'wry', gesture: 'shrug', leave: 'walk', lines: [
        'I have a garage of my own, you know. A proper one. Honest prices.',
        'Bring me anything with wheels. Free service. Bring the estate car first.',
      ] },
      { tone: 'grim', gesture: 'hold', leave: 'phone', lines: [
        'Fitch sold the parts to a man who never comes himself. He sends paper.',
        'I am calling my wife. She thinks I left her. I need to tell her I did not.',
      ] },
    ],
    failed: { relay: 'Fitch\'s lot cleared out with the parts. Winnie slipped away in the dark.' },
  },

  // Mo's sawn bolts: the man paid to make a building site unlucky.
  site: {
    kind: 'menace',
    crew: { name: 'Hask\'s wreckers', lead: 'Hask', member: 'Wrecker',
      look: { melee: [[19, 3], [16, 2]], heavy: [[23, 3]] } },
    victim: { name: 'Andre', design: 0 },
    place: 'site',
    scene: 'site',
    relay: [
      'A hired heavy at a building site. The foreman is standing up to him',
      'Men sawing at a scaffold. The site foreman is in their way',
    ],
    chatter: [[
      ['lead', 'Nothing personal, foreman. A man pays me to make this site unlucky.'],
      ['victim', 'Mo nearly died on that scaffold! That was you?'],
      ['crew', 'Hask, he is taking our picture. With a flash.'],
    ], [
      ['crew', 'Hask, how much of the bolt do we saw? All of it?'],
      ['lead', 'Halfway. So it looks like rust. Halfway, I said.'],
      ['victim', 'I have checked every bolt since Mo. I will check yours too.'],
    ]],
    barks: {
      notice: [['lead', 'Oh good. Something that hits back.'], ['lead', 'You. I have been paid for you too.']],
      fight: [['lead', 'Hold him still!'], ['crew', 'Hask is coming through!'], 'Mind the scaffold!', ['crew', 'Watch the planks!'],
        ['lead', 'Bring him to me. I will make him unlucky.']],
      losing: [['lead', 'Get up! I am not paying you to lie down!'], ['crew', 'Hask, the job is off!']],
      down: [['lead', 'Should have... charged... more.'], 'Should have worn a hard hat.', ['crew', 'Tell Hask I want my saw back.']],
      flee: [['lead', 'This site is cursed anyway!'], ['crew', 'Run! Hask is down!']],
    },
    pleas: ['You will not touch my scaffold!', 'There are men asleep in the cabin!'],
    after: [
      { tone: 'proud', gesture: 'point', leave: 'stay', lines: [
        'The site boss paid them. I have his name on a receipt. A receipt!',
        'Mo is back on Monday. I will tell him we got the man who sawed his bolts.',
      ] },
      { tone: 'warm', gesture: 'bow', leave: 'stay', lines: [
        'Twelve of us on this job. Twelve families. Thank you for all of them.',
        'Come back when it is built. You can have the roof. Everyone wants the roof.',
      ] },
    ],
    failed: { relay: 'Hask\'s wreckers left the scaffold half down. Andre got his men out first.' },
  },

  // Gina's van plate: the Overtime Crew's yard by the canal.
  canalyard: {
    kind: 'standoff',
    crew: OVERTIME,
    victim: { name: 'Holly', design: 7 },
    place: 'canal',
    scene: 'loading',
    relay: [
      'The Night Shift are loading a van at a yard by the canal',
      'Crew loading crates by the canal. The lock-keeper is tied up there',
    ],
    chatter: [[
      ['lead', 'Ninety crates, ninety minutes. Who is on the clock?'],
      ['crew', 'Big Maggie, is this overtime? Tell me this is overtime.'],
      ['victim', 'You have tied a lock-keeper to a bollard. Boats will crash.'],
    ], [
      ['crew', 'Why do we always get the heavy jobs, Big Maggie?'],
      ['lead', 'Because we are on time. Being on time is a curse.'],
      ['victim', 'You are not on time. The tide is. And it does not wait for vans.'],
    ]],
    barks: {
      notice: [['lead', 'Clock is stopped! Deal with him!'], ['lead', 'Him from the shop! Positions!']],
      fight: ['Keep him off the van!', 'Protect the crates!', ['crew', 'Big Maggie, we are behind schedule!'], 'Not near the water!',
        ['crew', 'Big Maggie, the lock gates are opening!']],
      losing: [['crew', 'Big Maggie, I want to renegotiate!'], 'This is double time at least.'],
      down: ['Put me down as injured at work.', 'I am taking my statutory break.', ['crew', 'Tell Big Maggie I tried.']],
      flee: ['Clocking off! For good this time!', ['crew', 'Leave the crates! Leave the van!']],
    },
    pleas: ['Untie me! Somebody untie me!', 'Mind the lock gates!'],
    after: [
      { tone: 'wry', gesture: 'shrug', leave: 'walk', lines: [
        'They tied me up with my own rope. Good knots, too. I taught one of them.',
        'Tea in the lock house, if you want it. The kettle is older than me.',
      ] },
      { tone: 'grim', gesture: 'point', leave: 'walk', lines: [
        'Those crates came off a boat with no name. I log every boat. Not that one.',
        'Gina\'s video and my log go to the police together. Between us we have them.',
      ] },
      { tone: 'warm', gesture: 'heart', leave: 'walk', lines: [
        'Tony from the corner shop is my cousin. Small canal, small world.',
        'He will want to give you coffee. Not the good coffee. Anything else.',
      ] },
    ],
    failed: { relay: 'The Night Shift got the van away. Holly is untied and very cross about it.' },
  },

  // Number four on Rosa's list: a different stall, a different seller.
  flowerstall: {
    kind: 'racket',
    crew: TOLLMEN,
    victim: { name: 'Mia', design: 21 },
    place: 'flower stall',
    scene: 'stall',
    relay: [
      'The Tollmen are shaking down a flower stall two streets over',
      'Number four on Rosa\'s list. A flower seller and men with clipboards',
    ],
    chatter: [[
      ['lead', 'Madam, your roses are in breach. Section nine. Petals.'],
      ['victim', 'Rosa warned me you would come. She said to say no.'],
      ['crew', 'Mr. Penny, she said no. Is no on the form?'],
    ], [
      ['crew', 'Can we take a bunch for my mum? As a fee?'],
      ['lead', 'Not now, Gareth. We are being professional.'],
      ['victim', 'Take your clipboards and your Gareth and go away.'],
    ]],
    barks: {
      notice: [['lead', 'You again! You are not licensed!'], 'Stamp him! Somebody stamp him!'],
      fight: ['Clipboards up!', 'Mind the tulips!', ['crew', 'Mr. Penny, he is in the lilies!'],
        ['lead', 'You are in breach! Of everything!'], 'Not in the roses! Get him out of the roses!'],
      losing: ['This is a breach of procedure.', ['crew', 'Mr. Penny, I want a transfer!']],
      down: ['I am lying in the daffodils.', 'Put it in writing. Later.', ['crew', 'Tell my mum the flowers were for her.']],
      flee: ['The list is cancelled! Cancelled!', ['crew', 'Office closed! Running!']],
    },
    pleas: ['Not the buckets, please, not the buckets!', 'Rosa! Somebody call Rosa!'],
    after: [
      { tone: 'warm', gesture: 'heart', leave: 'stay', lines: [
        'Rosa said a bird would come. I thought she meant a pigeon.',
        'Take some flowers. For anyone. Everybody deserves flowers sometimes.',
      ] },
      { tone: 'defiant', gesture: 'wave', leave: 'stay', lines: [
        'Six stalls on that list. Now we are making a list of our own.',
        'Every seller on it, phone numbers, in a chain. Next time we all come.',
      ] },
      { tone: 'wry', gesture: 'shrug', leave: 'stay', lines: [
        'He fined my roses. My roses. I am going to grow him a cactus.',
        'And when it flowers I will send it to him. With a form to sign.',
      ] },
    ],
    failed: { relay: 'The Tollmen took their fee from Mia. Rosa is already on her way over.' },
  },
}

// Stories that may share a picture: the same crew at the same kind of
// trouble somewhere else. Every other crew has a scene of its own, so the
// call can be told from a perch before a word of it is heard.
export const SHARED = [['hostage', 'market'], ['racket', 'flowerstall']]

// The stories a kind can turn up as by chance, its own first; incidents.js
// takes them in turn. The follow-ups are not here: they only ever come at
// the end of a thread, since they remember how it started.
export const CHANCE = {
  mugging: ['mugging', 'busstop', 'cashpoint'],
  brawl: ['brawl', 'derby', 'busker'],
  snatch: ['snatch', 'handbag'],
  crash: ['crash', 'cabcrash', 'cakevan'],
}
export const takes = id => CHANCE[id] ?? [id]

// The story an incident tells: a lead's own if it carries one, else its
// kind's. Takes an incident, a kind, or a story's id.
export function storyOf(of) {
  if (!of) return null
  if (typeof of === 'string') return STORIES[of] ?? null
  if (of.kind) return STORIES[of.thread?.story] ?? STORIES[of.kind.id] ?? null
  return STORIES[of.id] ?? null
}

// What Relay says around a call, the same for every kind (research §H2,
// H3): once near one waiting, once a fight is won, and when the hero is
// beaten with no lead to follow.
export const RELAY = {
  close: [
    'You are close. They have not seen you yet',
    'Perch and listen, if you like. They are talking',
  ],
  safe: [
    'Victim is safe. Nice work, Kai',
    'That is one good night for someone',
    'Logging that name. Street is clear',
  ],
  beaten: [
    'You are down. Get up when you can. They will not go far',
    'Shake it off. We will catch them next time',
  ],
  // Beaten, but the one they were taking got away while they were busy.
  // No names here: every line Relay says is recorded once, in her voice.
  free: 'They got clear while that crew was busy with you. Small mercies',
  // Won, and gone before the one saved could catch up to say so.
  missed: [
    'The one you saved wanted to thank you in person. I said I would pass it on',
    'They say thank you. You were gone before they got the words out',
  ],
}

// The conversation overheard at one incident: one of the crew's two,
// by the incident's own number, so the same call is the same scene.
export function chatterOf(story, id = 0) {
  const sets = story?.chatter
  if (!sets?.length) return []
  return sets[Math.abs(id) % sets.length]
}

// What can be heard at an incident: its story's conversation, the other
// one from last time when the story has turned up before (`talk`, set by
// incidents.js), so a crew met twice is not overheard saying it twice.
export const overheard = zone => chatterOf(storyOf(zone), zone.talk ?? zone.id)
