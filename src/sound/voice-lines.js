// Every line the game speaks in a recorded voice, made once with
// ElevenLabs (scripts/sound/voices.mjs) and kept in art/voice/ as
// <voice>/<id>.mp3. Text in [brackets] directs the performance and is not
// shown. Story dialogue stays a caption, played with a short reaction in
// the speaker's own voice (a plea, a taunt, a laugh, thanks); Relay's
// calls and Kai's lines are voiced in full.

export const CAST = {
  relay: { voice: 'EXAVITQu4vr4xnSDxMaL', who: 'Relay, the dispatcher on the walkie-talkie' },
  kai: { voice: 'TX3LPaxmHKxFdv7VOQHJ', who: 'Kai, the hero' },
  boss: { voice: 'HL5gV63zyFQqj0CXhajI', who: 'a crew boss, a man' },
  queen: { voice: 'FGY2WhTYpPnrIDTdsKH5', who: 'a crew boss, a woman' },
  thug: { voice: 'N2lVS1w4EtoT3dr4eOWO', who: 'a crew member' },
  brute: { voice: 'SOYHLrjzK2X1ezoPC6cr', who: 'another crew member' },
  girl: { voice: 'cgSgspJ2msm6clMCkdW9', who: 'a young woman in trouble' },
  lady: { voice: 'hpp4J3VqNfWAUOO0d1Us', who: 'an older woman in trouble' },
  guy: { voice: 'iP95p4xoKVk53GoZ742B', who: 'a man in trouble' },
  elder: { voice: 'JBFqnCBsd6RMkjVDRZzb', who: 'an old man in trouble' },
  teller: { voice: 'XrExE9yKIg1WjnnlVkGX', who: 'Teller Abiola' },
  coach: { voice: 'nPczCjzI2devNBz1zQrb', who: 'Coach Mabry' },
  token: { voice: 'bIHbv24MWmeRgasZH58o', who: 'Token, at the arcade' },
  sergeant: { voice: 'cjVigY5qzO86Huf0OWal', who: 'Sergeant Okafor' },
  nurse: { voice: 'Xb7hH8MSUJpSbSDYk0k2', who: 'Nurse Achterberg' },
  guard: { voice: 'J9gbaR3XWZq9razzBxca', who: 'Night guard Emeka' },
  ines: { voice: 'r73qu5TeD43RhYKlLNaV', who: 'Ines at Kingfisher Records' },
}

export const LINES = {
  relay: {
    mugging: '[urgent] Kai, mugging in progress. Somebody is getting hurt. Move.',
    brawl: '[exasperated] Big fight breaking out. Half the block has joined in.',
    robbery: '[tense] Store robbery. They are armed, Kai. Be careful.',
    standoff: '[serious] Armed crew holding a corner. Nobody gets past them.',
    pack: '[nervous] Dogs and a crew. Even the cops are hanging back.',
    cinders: '[alarmed] Fire! Somebody is torching the place. Hurry!',
    menace: '[worried] Big guy. Really big. Do NOT go in swinging.',
    crash: '[urgent] Car crash. The driver is trapped. Get them out, fast.',
    collapse: '[urgent] A scaffold came down. There is a worker pinned under it.',
    stuck: '[alarmed] Van on fire, and the driver cannot get out!',
    hostage: '[tense] Hostage outside a corner store. Go easy. Go quiet.',
    snatch: '[quickly] Bag snatcher on foot. He is fast. You are faster.',
    carjack: '[alarmed] Carjacking! There is a kid in the back seat, Kai!',
    grab: '[urgent] They are dragging a woman toward a van. Now, Kai!',
    racket: '[annoyed] Thugs shaking down a food stall. Again.',
    running: '[urgent] He is running! Stay on him!',
    escaped: '[sighs] We lost that one.',
    safe: '[relieved] Victim is safe. Nice work, Kai.',
    good: '[warmly] That is one good night for someone.',
    close: '[whispers] You are close. They have not seen you yet.',
    beaten: '[worried] Kai? Kai! Get up. Take a breath. They will not go far.',
    late: '[sad] Too late. They needed you sooner.',
    copy: '[calm] Copy that. I put it on your map.',
    hello: '[warmly] Evening, Kai. The city is restless tonight. I will call when it needs you.',
  },
  kai: {
    land: '[confident] Evening, fellas. Bad night to pick.',
    land2: '[playful] Hey! Put it down. Slowly.',
    land3: '[determined] Not on my street.',
    taunt: '[laughs] Too slow!',
    taunt2: '[cocky] Is that all you got?',
    ko: '[cheeky] Nap time.',
    ko2: '[breathless] One down.',
    saved: '[gently] Hey. You are okay. I got you.',
    saved2: '[warmly] Go home, get some sleep. I will take it from here.',
    hurt: '[pained] Ow. Okay. That one hurt.',
    down: '[groans] Get up, Kai. Get up.',
    swing: '[excited] Woo! I will never get tired of this!',
    swing2: '[laughs] Yeah!',
    inside: '[curious] Huh. Let us take a look inside.',
    onit: '[confident] On my way.',
  },
  boss: {
    notice: '[menacing] Well, well. Look who dropped in.',
    notice2: '[shouting] Get him! Get him!',
    fight: '[laughs] You are in the wrong neighborhood, kid.',
    fight2: '[shouting] Do not just stand there! Hit him!',
    losing: '[nervous] This ain’t worth it.',
    flee: '[panicked] I am out! I am out!',
    down: '[groans] Oh. My head.',
  },
  queen: {
    notice: '[mischievously] Ooh, a hero. How cute.',
    notice2: '[shouting] Boys! Company!',
    fight: '[laughs] Is that a costume or a cry for help?',
    fight2: '[angry] Stop dancing and HIT him!',
    losing: '[nervous] Okay. Okay, this went south.',
    flee: '[panicked] Every girl for herself!',
    down: '[groans] Ugh. Not the face.',
  },
  thug: {
    notice: '[surprised] Whoa, it’s him!',
    fight: '[angry] Come on then!',
    fight2: '[shouting] Grab him!',
    losing: '[scared] Nobody said nothing about HIM!',
    flee: '[panicked] Run!',
    down: '[grunts] Ugh.',
  },
  brute: {
    notice: '[shouting] Hey! Over here!',
    fight: '[angry] You’re dead!',
    fight2: '[shouting] Surround him!',
    losing: '[scared] He’s too fast!',
    flee: '[panicked] Forget this!',
    down: '[grunts] Oof.',
  },
  girl: {
    plea: '[crying] Help! Somebody, please!',
    plea2: '[scared] Please, just leave me alone!',
    thanks: '[breathless] Thank you. Thank you so much.',
    thanks2: '[laughs] You came out of NOWHERE. Thank you!',
  },
  lady: {
    plea: '[trembling voice] Somebody help me!',
    plea2: '[scared] Take it, just take it!',
    thanks: '[relieved] Bless you, sweetheart. Bless you.',
    thanks2: '[sighs] I thought that was it. Thank you.',
  },
  guy: {
    plea: '[shouting] Help! Over here!',
    plea2: '[scared] Okay, okay, don’t hurt me!',
    thanks: '[breathless] Man. Thank you. Seriously.',
    thanks2: '[laughs] I owe you one. Big time.',
  },
  elder: {
    plea: '[trembling voice] Please, I’m an old man!',
    plea2: '[scared] Somebody, anybody!',
    thanks: '[warmly] Thank you, young man. You’re a good one.',
    thanks2: '[sighs] My heart is still racing. Thank you.',
  },
  teller: { hello: '[politely] Next, please. Oh. You’re not here to open an account, are you.' },
  coach: { hello: '[gruff] Hands up. Chin down. Let’s see what you’ve got.' },
  token: { hello: '[chill] Tokens are a dollar. The claw machine is rigged. You didn’t hear it from me.' },
  sergeant: { hello: '[dryly] You again. The scanner lights up, and twenty minutes later, there you are.' },
  nurse: { hello: '[warmly] You brought half my patients in this month. Sit. Let me look at you.' },
  guard: { hello: '[softly] Closing in ten. Ten minutes, I mean. Take your time.' },
  ines: { hello: '[warmly] The booth is free. Put something on.' },
}

// The diner's Dolores shares the older woman's voice.
LINES.lady.hello = '[warmly] Sit anywhere, hon. Coffee’s fresh, as of Tuesday.'

// What one voice says in one take: its lines in order, a long pause
// between, so the take can be cut at the silences.
export const take = voice => Object.values(LINES[voice]).join(' [long pause] ')
export const ids = voice => Object.keys(LINES[voice])
