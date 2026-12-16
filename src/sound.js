import { createScene, durations, lengths, starts, song } from './sound/scene.js'
import { SCORE, OFF, tune, following, onAir, duck, DUCK, crackle, remembered, remember } from './sound/radio.js'
import { stations } from './sound/stations.js'
import { createMoods, MOODS } from './sound/moods.js'

async function decode(ctx,url,seconds) {
  const response = await fetch(url)
  if (!response.ok) throw new Error('Audio unavailable ('+response.status+')')
  const buffer = await ctx.decodeAudioData(await response.arrayBuffer())
  // Decoders without gapless MP3 support leave the encoder/decoder delay.
  const delay = buffer.duration-seconds>.022 ? 1105/48000 : 0
  return {buffer,delay}
}

async function load(ctx) {
  const [music,city] = await Promise.all([
    decode(ctx,new URL('../out/sound/rooftops.mp3',import.meta.url),lengths.music),
    decode(ctx,new URL('../out/sound/crossings.mp3',import.meta.url),lengths.city),
  ])
  return {music,city}
}

// One Sound switch for the score and everything else, on unless turned off
// in this browser. A browser that turned either off when they were two
// switches ('swing-music') starts with it off.
const key = 'swing-sound', older = 'swing-music'
const score = new Set(['music','lift','drive'])
function stored(on) {
  try {
    if (on === undefined) return localStorage.getItem(key) !== 'off' && localStorage.getItem(older) !== 'off'
    localStorage.removeItem(older)
    if (on) localStorage.removeItem(key)
    else localStorage.setItem(key,'off')
  } catch { /* Storage unavailable. This page only. */ }
  return true
}

// Call start, toggle or set synchronously inside a user gesture. Before then
// there is no AudioContext, sound download or per-frame audio work.
export function createSound() {
  const cue = createScene()
  const playing = new Map()
  const heard = stored()
  // Two levels, the score and the rest, always switched together.
  const on = { music:heard, effects:heard }
  let ctx, master, mix, bank, loading, last, generation=0
  let enabled = false, audible = false
  // The radio: the station on the dial, the song playing, the songs loaded,
  // and the bed both the score and the songs pass through, under the effects.
  let dial = remembered(stations, typeof __RADIO_OFF__ !== 'undefined' && __RADIO_OFF__ ? OFF : stations[0]), song_ = null, bed, listen, ducked = 0
  // A song that came on because the last one ended starts from its top;
  // whoever wants to know (the radio card) hears about the change.
  let fromTop = null, changed = null
  const songs = new Map(), meter = new Float32Array(1024)
  // With the recorded moods (moods.js) the score is theirs; the old
  // generated score stays silent under them.
  let moods = null
  // Someone speaking: the music steps back so every word is heard.
  let talk = false
  const TALK = 9
  // The voices have a line of their own to the speakers, made once and kept:
  // the mix is torn down and built again on a pause or a hitch, and a line
  // half said must not go with it.
  let voices = null
  function voiceOut() {
    if (!voices) { voices = ctx.createGain(); voices.connect(ctx.destination) }
    return voices
  }
  const scoreLevel = () => +(on.music && dial === SCORE && !MOODS.roam)
  function stop() {
    if (!audible) return
    audible = false
    const end = ctx.currentTime+.075
    master.gain.setTargetAtTime(0,ctx.currentTime,.011)
    for (const {source} of playing.values()) source.stop(end)
    playing.clear()
    song_?.source.stop(end)
    song_ = null
    moods?.stop()
    const fading = master
    setTimeout(()=>fading.disconnect(),130)
  }
  function start() {
    if (!on.music && !on.effects) {
      if (enabled) {
        enabled = false
        stop()
        setTimeout(()=>{ if (!enabled) ctx.suspend() },160)
      }
      return enabled
    }
    if (!globalThis.AudioContext || enabled && ctx.state === 'running') return enabled
    ctx ??= new AudioContext({latencyHint:'interactive'})
    enabled = true
    // Without a user gesture the context stays suspended until the next one.
    ctx.resume().catch(() => {})
    loading ??= load(ctx).then(data=>{
      bank = data
    }).catch(error=>{
      loading = null
      enabled = false
      ctx.suspend()
      console.warn('Could not load sound',error)
    })
    return enabled
  }
  // The Sound switch: everything on or off.
  function set(value) {
    on.music = on.effects = value
    stored(value)
    if (voices) voices.gain.setTargetAtTime(+value,ctx.currentTime,.011)
    if (audible) {
      mix.effects.level.gain.setTargetAtTime(+value,ctx.currentTime,.011)
      mix.music.level.gain.setTargetAtTime(scoreLevel(),ctx.currentTime,.011)
    }
    return start()
  }
  function toggle() {
    return set(!on.effects)
  }
  // A sound made on the spot, such as the radio's static: play(context, output).
  function effect(play) {
    if (audible && on.effects && ctx.state === 'running') play(ctx,mix.effects.level)
  }

  function submit(id,name,at,rate,loop,left,right) {
    const now = ctx.currentTime
    let voice = playing.get(id)
    if (!voice) {
      const music = name==='music', {level,pair} = mix[score.has(name)?'music':'effects']
      const {buffer,delay} = music?bank.music:bank.city
      const start = starts[name]+delay
      const duration = music?song:durations[name]
      // An overdub joins the score where the audio clock has it: the game's
      // clock falls behind whenever frames are dropped. Eight bars divide the song.
      const lead = playing.get('music')
      if (lead && (name==='lift' || name==='drive')) at = (lead.at+now-lead.began)%duration
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.playbackRate.value = rate
      const gain = ctx.createGain()
      gain.gain.value = left
      source.connect(gain)
      let other
      if (music) gain.connect(level)
      else {
        other = ctx.createGain()
        other.gain.value = right
        gain.connect(pair,0,0)
        source.connect(other).connect(pair,0,1)
      }
      if (loop) {
        source.loopStart = start
        source.loopEnd = start+duration
        source.loop = true
        source.start(now,start+at)
      } else {
        if (at<.05) at=0
        source.start(now,start+at)
        source.stop(now+(duration-at)/rate)
      }
      voice = {source,gain,other,left,right,rate,at,began:now}
      playing.set(id,voice)
    } else {
      if (Math.abs(voice.left-left)>.0004) {
        voice.gain.gain.setTargetAtTime(left,now,.016)
        voice.left = left
      }
      if (voice.other && Math.abs(voice.right-right)>.0004) {
        voice.other.gain.setTargetAtTime(right,now,.016)
        voice.right = right
      }
      if (Math.abs(voice.rate-rate)>.0002) {
        voice.source.playbackRate.setTargetAtTime(rate,now,.026)
        voice.rate = rate
      }
    }
    voice.tick = generation
  }

  function update(state) {
    if (!enabled || !bank) return
    if (state.paused || document.hidden) { stop(); return }
    const now = ctx.currentTime
    if (audible && (state.t<last || state.t-last>.55)) stop()
    if (!audible) {
      master = ctx.createGain()
      master.gain.value = 0
      master.gain.setTargetAtTime(1,now,.068)
      master.connect(ctx.destination)
      bed = ctx.createGain()
      bed.connect(master)
      ducked = 0
      mix = {}
      for (const part in on) {
        const level = ctx.createGain(), pair = ctx.createChannelMerger(2)
        level.gain.value = part === 'music' ? scoreLevel() : +on[part]
        level.connect(part === 'music' ? bed : master)
        pair.connect(level)
        mix[part] = {level,pair}
      }
      // The duck listens to the effects bus.
      listen = ctx.createAnalyser()
      listen.fftSize = meter.length
      mix.effects.level.connect(listen)
      audible = true
      if (MOODS.roam) { moods ??= createMoods(ctx); moods.connect(bed) }
    }
    last = state.t
    generation++
    cue(state,submit)
    radio(state,now)
    moods?.update(state, on.music && dial === SCORE)
    for (const [id,voice] of playing) {
      if (voice.tick!==generation) {
        if (voice.source.loop) voice.source.stop()
        playing.delete(id)
      }
    }
  }
  // Fetch and decode a song once, the first time its station is chosen.
  function tuneIn(s) {
    if (!songs.has(s.id)) songs.set(s.id, fetch(s.url).then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b))
      .catch(error=>{ console.warn('Could not load station',s.name,error); songs.delete(s.id) }))
    return songs.get(s.id)
  }
  function radio(state,now) {
    // Bring the music down under the effects, and a little more in a fight.
    listen.getFloatTimeDomainData(meter)
    let sum = 0
    for (const x of meter) sum += x*x
    const level = 10*Math.log10(sum/meter.length+1e-12)
    const want = duck(level,!!state.fighting)+(talk ? TALK : 0)
    bed.gain.setTargetAtTime(10**(-want/20),now,want>ducked ? DUCK.attack : DUCK.release)
    ducked = want
    // Play the station on the dial, if it is a song.
    const wanted = on.music && dial.url ? dial : null
    if (song_ && song_.id !== wanted?.id) {
      song_.gain.gain.setTargetAtTime(0,now,.08)
      song_.source.stop(now+.4)
      song_ = null
    }
    if (!wanted || song_) return
    const loaded = tuneIn(wanted)
    loaded.then(buffer=>{
      if (!buffer || !audible || song_ || dial !== wanted || !on.music) return
      const t = ctx.currentTime
      const source = ctx.createBufferSource()
      source.buffer = buffer
      // Each song plays through once; at its end the radio goes on to the
      // next song rather than starting this one again.
      source.onended = () => {
        if (song_?.source !== source) return
        song_ = null
        dial = following(stations,dial.id)
        remember(dial)
        fromTop = dial.id
        changed?.(dial)
      }
      const gain = ctx.createGain()
      gain.gain.value = 0
      gain.gain.setTargetAtTime(1,t,.12)
      source.connect(gain).connect(bed)
      source.start(t,fromTop === wanted.id ? 0 : onAir(wanted.id,t,buffer.duration))
      fromTop = null
      song_ = {id:wanted.id,source,gain}
    })
  }
  // Turn the dial: next (1) or back (-1). A burst of static between.
  function turn(step) {
    dial = tune(stations,dial.id,step)
    remember(dial)
    if (audible) {
      mix.music.level.gain.setTargetAtTime(scoreLevel(),ctx.currentTime,.05)
      if (on.music) crackle(ctx,master)
    }
    return dial
  }
  document.addEventListener('visibilitychange',()=>{ if (document.hidden) stop() })
  return { start, toggle, set, effect, update, get enabled(){return enabled},
    // The live context and the master, for sounds made in the moment.
    get audio(){ return enabled && ctx && master && on.effects ? {ctx, out: master} : null },
    get on(){return on.effects},
    // The voices' own line out (voice.js), which outlives the mix.
    get voice(){ return enabled && ctx && on.effects ? {ctx, out: voiceOut()} : null },
    // Applied with the duck on the next frame.
    set talking(on) { talk = on },
    // Hold the score on a mood (an interior's Calm), or null to let it follow play.
    mood(name){ moods?.hold(name) },
    radio: { stations, get station(){return dial}, next:()=>turn(1), back:()=>turn(-1),
      set onChange(f){changed=f} } }
}
