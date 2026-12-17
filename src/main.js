import {Texture} from 'three'
import {load,person} from './load.js'
import {makeStage} from './render/index.js'
import {release} from './render/release.js'
import {city} from './world.js'
import {play,beat} from './game/play.js'
import {controls} from './game/controls.js'
import {outfitPanel} from './game/input/outfits.js'
import {createSound} from './sound.js'
import {cameraAssist} from './game/input/assist.js'
import {haptics} from './game/input/haptics.js'
import {study} from './study.js'
import {playStats} from './game/stats.js'
import {lookOf} from './game/look.js'
import {perf} from './perf.js'
import {graphics} from './graphics.js'
import {vitals} from './vitals.js'
import {closet} from './game/closet.js'
import {webs,swatch} from './game/fiber/webs.js'
import {island,remember} from './map.js'
import {citySwitch} from './game/live.js'
import {streetHud} from './game/street/hud.js'
import {radioCard} from './sound/radio-card.js'
import {bigMap} from './game/routes/bigmap.js'
import {createRelay,line as relayLine} from './game/street/relay.js'
import {createWalkie} from './sound/walkie.js'
import {createVoices} from './sound/voice.js'
import {cue,thanks} from './sound/cues.js'
import {femme as storyFemme} from './game/street/story.js'
import {settle,doorway} from './game/places.js'
import {placesHud} from './game/places-hud.js'
import {createInterior} from './game/interior.js'

const canvas=document.getElementById('scene')
const screen=document.getElementById('dawn')
const dial=document.getElementById('dawn-progress')
const message=document.getElementById('dawn-message')
const percent=document.getElementById('dawn-percent')
const params=new URLSearchParams(location.search)
const proof=__CAPTURE__&&params.has('proof')
// The capture target can also run the real loop and menus, to test them step by step.
const live=proof&&params.has('live')
let lost=false
const later=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve()))
// In Manhattan a phone's High stays within the light tier's pixels and samples.
const gfx=graphics(params,proof,{capPhoneHigh:island}),{low,quality}=gfx
const report=proof?null:vitals()

function progress(value){
  const v=Math.max(Number(dial.getAttribute('aria-valuenow')),Math.round(value*100))
  dial.setAttribute('aria-valuenow',v)
  dial.style.setProperty('--fraction',v/100)
  percent.textContent=v+'%'
}

function failed(reason,error){
  if(error)report?.error(error)
  report?.stage('failed')
  screen.classList.remove('ready')
  screen.classList.add('error')
  message.textContent=reason
  screen.querySelector('button').hidden=false
}

canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault()
  if(lost)return
  lost=true
  report?.lost()
  // The scene's source data is released after upload, so it cannot be
  // restored in place. Reload, on the lighter tier.
  gfx.lost()
  failed('The graphics connection was lost. Try again with lighter graphics.')
})
// When the browser hands the context back, reload by itself once. A second
// loss in the same tab waits for the button.
canvas.addEventListener('webglcontextrestored',()=>{if(!gfx.recovering)location.reload()})
screen.querySelector('button').onclick=()=>location.reload()

// Someone other than Rook: their model and their module, fetched together,
// once. Without them, for any reason, Rook plays.
const arrivals=new Map()
function join(who){
  if(!who.look)return Promise.resolve(null)
  if(!arrivals.has(who.id))arrivals.set(who.id,Promise.all([person(who.id),who.look()])
    .then(([asset,look])=>({id:who.id,asset,look})).catch(()=>{
      arrivals.delete(who.id)
      return null
    }))
  return arrivals.get(who.id)
}

// Street incidents this browser has cleared, kept across visits: they open outfits.
const clearsKey='swing-clears'
function clears(){
  try{return Math.max(0,parseInt(localStorage.getItem(clearsKey))||0)}catch{return 0}
}
function cleared(){
  const n=clears()+1
  try{localStorage.setItem(clearsKey,String(n))}catch{/* This page only. */}
  return n
}

function realtime(ctx,game,wardrobe){
  const sound=createSound()
  const assist=cameraAssist(),pulse=haptics()
  const dial=radioCard(sound.radio.stations)
  // When a song ends and the next comes on, the card shows it.
  sound.radio.onChange=s=>dial.show(s,sound.on)
  // Sound and music are on by default. Browsers let them start on the first key or tap.
  for(const type of ['keydown','pointerdown','pointerup','touchend'])addEventListener(type,()=>{sound.start()},{capture:true})
  // Both records carry the look played in: three short ids, nothing more.
  const looking=()=>lookOf(wardrobe)
  const stats=playStats(looking)
  const {state}=game
  // The full city map (M, or View on a pad): the game holds still under it.
  let cityMap=null
  // Places to walk into (game/places.js), found on the city's own blocks
  // round where the hero starts, each with a sign over its door. Inside,
  // the city waits and the room has its own loop (game/interior.js).
  const placed=settle(game.roam.blocks,game.motor.position)
  // Enter, or a tap on a place's sign, asks to go in at the nearest door.
  let knock=false
  const signs=placesHud(placed,()=>{knock=true},()=>ui.device)
  const goIn=()=>{if(!state.paused&&!inside.open&&!cityMap?.open)knock=true}
  addEventListener('keydown',e=>{if(e.code==='Enter'||e.code==='NumpadEnter')goIn()})
  let doorHeld=0,doorRest=0,lastInput=null
  const inside=createInterior({renderer:ctx.renderer,read:dt=>({input:ui.read(),look:ui.look(dt)}),
    tune:()=>sound.on?sound.radio.next():null,
    // Kai walks in himself: his body and the light it is drawn with.
    hero:()=>({actor:game.actor,u:ctx.u}),device:()=>ui.device,low:ctx.low,
    onLeave:()=>{sound.mood(null);doorRest=1.5;doorHeld=0;document.body.classList.remove('indoors');prev=performance.now();refresh=true}})
  // A handle for checking places by hand: ?debug in the address.
  if(__CAPTURE__||params.has("debug"))globalThis.places={placed,inside,game,sound,get voices(){return voices}}
  // Relay, the dispatcher's voice (game/street/relay.js), on its own switch.
  const relay=createRelay()
  // Relay's calls come in over a walkie-talkie: squelch, hiss and a roger beep.
  const walkie=createWalkie(()=>sound.voice)
  // The recorded voices (art/voice): Relay over the walkie-talkie, Kai,
  // the crews and the people saved. Only these: a line with no recording
  // is a caption, never the browser's own voice.
  const voices=createVoices({audio:()=>sound.voice,walkie,talking:on=>{sound.talking=on}})
  let swungFrom=null,joyAt=20
  const voiced=()=>relay.on&&sound.on
  voices.warm(['relay/hello','relay/copy','kai/land','kai/onit'])
  const actions={
    toggleRelay(){relay.toggle();sync()},
    sound,
    toggleMap(){
      if(state.paused||inside.open)return
      cityMap??=bigMap({blocks:game.roam.blocks,water:game.roam.water,places:placed,onToggle:()=>sync()})
      cityMap.toggle(undefined,{run:{get zones(){return game.street.zones},motor:game.motor},hero:game.motor.position,routes:game.roam})
    },
    toggleNight(){state.night=!state.night;sync()},
    togglePause(){
      if(inside.open){inside.leave();return}
      state.paused=!state.paused
      if(state.paused)stats?.idle()
      voices.hold(state.paused)
      sync()
    },
    quality(){gfx.cycle();sync()},
    toggleSound(){if(!sound.toggle())voices.hush();sync()},
    assist,
    haptics:pulse,
    toggleAssist(){assist.set(!assist.on);sync()},
    toggleHaptics(){pulse.set(!pulse.on);sync()},
    // T, a tap on the arrow or a click of the right stick turns the view
    // to what the arrow points at.
    face(){if(!state.paused)game.lens.face()},
    // The radio: next and back from the keys or the left stick, and from the
    // D-pad only out of a fight, where it parries and zips instead.
    radioNext(){dial.show(sound.radio.next(),sound.on);if(state.paused)sync()},
    radioBack(){dial.show(sound.radio.back(),sound.on);if(state.paused)sync()},
    // D-pad down, near a door.
    enter:goIn,
    radioPadNext(){if(!game.street.fight&&!state.paused)dial.show(sound.radio.next(),sound.on)},
    radioPadBack(){if(!game.street.fight&&!state.paused)dial.show(sound.radio.back(),sound.on)},
    // R always goes back to the summit.
    reset(){heard();stats?.reset();game.summit();resume()}
  }
  const ui=controls(canvas,actions)
  // The Character panel, offered to the pause menu: a person, an outfit or a
  // rope color applies at once, on the figure behind it.
  const character=outfitPanel({wardrobe:{
    get list(){return wardrobe.list},
    get worn(){return wardrobe.worn},
    choose(id){
      const answer=wardrobe.choose(id)
      game.actor.wear(answer.set)
      refresh=true
      return answer
    },
    // Only the people whose models were packed with this build.
    // Kai is the one hero; the panel changes only what Kai wears.
    people:wardrobe.people.filter(p=>p.id==='kai'),
    get person(){return wardrobe.person},
    // Rook changes at once; anyone else once their model has arrived.
    async cast(id){
      const who=wardrobe.cast(id)
      const joined=who.look?await join(who):null
      if(who.look&&!joined)return wardrobe.cast(game.playing)
      if(wardrobe.person!==who)return wardrobe.person
      const next=game.swap(who.id,joined?.asset,joined?.look)
      // Their own outfit, unless the player has picked one.
      next.wear(wardrobe.worn)
      release(ctx,next.root)
      refresh=true
      return who
    },
    webs:webs.map(r=>({id:r.id,name:r.name,swatch:swatch(r)})),
    get web(){return wardrobe.web},
    dye(id){
      game.web(wardrobe.dye(id))
      refresh=true
    }
  }})
  ui.menu.offer(character)
  // Which city, and the way to the other. This one is the player's last.
  const switcher=citySwitch()
  if(!proof)remember()

  let prev=performance.now(),lastStep=prev,pending=0,refresh=false,resize=false,moved=false
  const pace=gfx.pace(ctx.renderer,()=>{resize=true})

  function fit(){
    const {clientWidth:w,clientHeight:h}=canvas
    ctx.resize(...pace.size(w,h))
    resize=refresh=false
  }

  // The fight's bars, the incident line and a friend's voice in your ear.
  const streetUi=streetHud(game.street)
  // What the streets have said since the last frame. A clear counts
  // toward outfits, and a new one is named on screen.
  function heard(){
    for(let news;(news=game.street.poll());){
      if(news.type==='feel'){ui.rumble?.(...news.feel);continue}
      // A spoken line's caption comes up as it is said, not before; the rest
      // (the call's banner, a clear) at once.
      if(news.type!=='say'&&news.type!=='relay')streetUi.heard(news,game.t)
      const said=relayLine(news,game.motor.position)
      // A recording if there is one: the story's own words, else a stock
      // line of the same kind (then captioned as recorded). Relay's own
      // word on a story never stands in for anything, so it has no stock line.
      const line=sound.on?cue(news):null
      const fromRelay=!!said||!!line?.key.startsWith('relay/')
      const words=news.type==='say'&&line?line.text:news.type==='say'||news.type==='relay'?news.text:said
      const caption=news.type==='say'||news.type==='relay'?{...news,text:words}:said?{type:'line',who:'relay',text:said}:null
      const shown=caption?()=>streetUi.heard(caption,game.t):null
      // A story's lines wait their turn and are never dropped; the
      // crew's shouts in a fight are, if too late to mean anything.
      const keep=news.type==='relay'||news.type==='say'&&!news.slot
      let spoken=false
      if(fromRelay?voiced():sound.on&&(news.type==='say'||line)){
        // Someone in the street is heard from where they stand (voice.js AIR):
        // a shout carries, talk does not, and a line fades as the hero goes.
        const at=news.type==='say'&&news.x!=null?{x:news.x,y:news.y,z:news.z}:null
        const how={...line,keep,shown,radio:fromRelay,urgent:!!line?.urgent||news.type==='scanner',at,loud:news.slot?'shout':'talk'}
        // After a win the story ends on Relay's own word, so the stock praise waits it out.
        if(!(news.type==='cleared'&&game.street.scene?.story))spoken=(line&&voices.play(line.key,how))||voices.say(words,{...how,rank:fromRelay?2:0})
      }
      if(!spoken)shown?.()
      if(news.type==='failed'&&/down/i.test(news.text)&&voiced())setTimeout(()=>voices.play('kai/down'),2600)
      if(news.type!=='cleared')continue
      if(voiced()){
        const story=game.street.scene?.story,who=story?.victim
        setTimeout(()=>voices.play(Math.random()<.5?'kai/saved':'kai/saved2'),2400)
        // Thanked from where they stand: heard only if the hero stayed.
        const near=game.street.victim
        if(who&&!who.unseen)setTimeout(()=>voices.play(thanks(who.name,storyFemme(story,'victim')).key,
          near?{at:()=>({x:near.x,y:near.y,z:near.z}),keep:true}:{}),5200)
      }
      ui.rumble?.(.3,.6,90)
      for(const set of wardrobe.cleared(cleared()))
        streetUi.heard({type:'unlock',text:'New outfit · '+set.name},game.t)
    }
  }

  function resume(){
    ui.reset()
    state.paused=false
    voices.hold(false)
    sync()
  }
  function sync(){
    ui.sync({...state,sound:sound.on,relay:relay.on,station:sound.radio.station.name,assist:assist.on,haptics:pulse.on,
      boundary:game.motor.action.boundary,quality:quality.mode})
    sound.update(game.listen())
    pending=0;lastStep=prev=performance.now()
    refresh=true
  }

  addEventListener('resize',()=>{resize=true})
  document.addEventListener('visibilitychange',()=>{
    lastStep=prev=performance.now()
    pending=0
    pace.reset()
  })
  fit()
  sync()
  function paint(now){
    if(lost)return
    requestAnimationFrame(paint)
    if(document.hidden)return
    // A queued callback may predate a reset or resume.
    now=Math.max(now,prev)
    const elapsed=(now-prev)*.001
    prev=now
    const still=state.paused||!!cityMap?.open||inside.open
    if((still||!elapsed)&&!refresh&&!resize)return
    if(!still)pending+=Math.min(elapsed,12*beat)
    // Rounded timestamps can alternate missed and double ticks at 60 Hz.
    // Within 1 ms of a tick, favour a regular cadence and carry the error.
    const span=(now-lastStep)*.001
    const expected=Math.max(1,Math.round(elapsed/beat))
    const regular=Math.abs(span-beat)<=.001||Math.abs(elapsed-expected*beat)<=.001
    const slack=regular?.001:0
    // Cap physics catch-up to avoid a spiral on slow devices. Apportion
    // the visible wall time across those ticks for actual playtime and FPS.
    const clock=Math.max(beat,Math.min(elapsed,3)/12)
    let n=0
    const began=perf.now()
    while(pending+1e-8+(n<expected?slack:-slack)>=beat&&n<12){
      // The view looks after itself for a thumb, and only for a thumb.
      game.lens.assist=assist.on&&ui.device==='touch'
      const input=ui.read()
      if(!moved&&(input.x||input.y||input.jump||input.grip||input.dive)){
        moved=true
        report?.stage('input')
        if(voiced())setTimeout(()=>voices.play('relay/hello',{radio:true}),2500)
      }
      lastInput=input
      game.step(input,ui.look(beat))
      // Now and then, letting go of a fast swing, Kai whoops.
      const mode=game.motor.action.mode
      if(swungFrom==='swing'&&mode==='air'&&game.t>joyAt&&voiced()){
        const v=game.motor.velocity
        if(Math.hypot(v.x,v.y,v.z)>24&&Math.random()<.35){joyAt=game.t+75;voices.play(Math.random()<.5?'kai/swing':'kai/swing2')}
      }
      swungFrom=mode
      ui.feel?.(game.motor.action)
      stats?.step(input,ui.device,game.motor.action,game.challengeOn,game.finished,beat,clock)
      pending-=beat
      n++
      if(sound.enabled)sound.update(game.listen())
    }
    // The ears go with the hero and face the way the view does.
    if(n){const p=game.motor.position;voices.listen({x:p.x,y:p.y,z:p.z,yaw:game.lens.yaw})}
    const {frame}=perf
    frame.step=perf.now()-began
    // Count new game frames. Fast displays may call paint several times per tick.
    if(n){
      stats?.painted()
      lastStep=now
    }
    heard()
    // Walking into a door takes you inside, unless a fight is on.
    if(n&&lastInput&&!game.street.fight){
      doorRest=Math.max(0,doorRest-n*beat)
      const at=doorway(placed,game.motor.position,game.motor.action,doorRest?{}:lastInput,game.lens.yaw,doorHeld,n*beat,knock&&!doorRest)
      knock=false
      doorHeld=at.held
      if(at.place){
        document.body.classList.add('indoors');inside.enter(at.place)
        sound.mood('calm')
        // Whoever keeps the place says hello.
        const host={bank:'teller',diner:'lady',gym:'coach',arcade:'token',precinct:'sergeant',clinic:'nurse',museum:'guard',records:'ines'}[at.place.id]
        if(host&&sound.on)setTimeout(()=>voices.play(host+'/hello'),700)
        return
      }
    }
    if(!n&&!refresh&&!resize)return
    if(resize)fit()
    refresh=false
    ui.sync({sound:sound.on,boundary:game.motor.action.boundary})
    const drawing=perf.now()
    game.render(n*beat,ui.hide)
    streetUi.update(game.t,game.motor.position,ui.hide||state.paused,ctx.camera)
    signs.update(game.motor.position,ctx.camera,ui.hide||state.paused||!!cityMap?.open)
    switcher.show(!state.paused&&!ui.hide)
    frame.render=perf.now()-drawing
    if(n){
      // The governor sees the wall time between drawn frames and how much
      // of it the main thread used. A new scale applies from the next frame.
      pace.frame(span,frame.step+frame.render,now)
    }
  }
  requestAnimationFrame(paint)
}

async function start(){
  progress(.018)
  // Materials can compile while their paintings and the actor download.
  // Keep the same texture objects when the decoded images arrive.
  const sky=new Texture(),art={east:new Texture(),flight:new Texture()}
  // Who this browser plays, their outfit and rope color, read before loading:
  // anyone but Rook brings a model of their own.
  const wardrobe=closet({cleared:clears})
  // Kai is the hero; a browser that played someone else before comes back as Kai.
  if(wardrobe.person.id!=='kai')wardrobe.cast('kai')
  const joining=join(wardrobe.person)
  let downloaded=0,built=0,loadError
  const loading=load(n=>{
    downloaded=.2*n
    progress(built+downloaded)
  },low,{sundown:sky,...art}).then(scene=>{
    report?.stage('scene')
    return scene
  }).catch(error=>{loadError=error})
  async function checkpoint(){
    await later()
    if(loadError)throw loadError
  }
  await checkpoint()
  let mark=perf.span('boot')
  let ctx
  try{
    ctx=makeStage(canvas,{sky,art,low,quality})
  }finally{
    // Tally the visit with its GPU family, or with none when WebGL 2 is missing.
    report?.gpu(ctx?.renderer.getContext())
    report?.stage('page')
  }
  const w=canvas.clientWidth,h=canvas.clientHeight
  const factor=proof?1:gfx.nominal(w,h)
  ctx.resize(w*factor,h*factor)
  built=.06
  progress(built+downloaded)
  mark=perf.span('stage',mark)
  await checkpoint()
  // The island is its own module, loaded only when chosen.
  const build=island?(await import('./island/index.js')).island:city
  await build(ctx,async n=>{
    built=.06+n*.60
    progress(built+downloaded)
    // The last checkpoint precedes source release and the shadow bake.
    if(n===1)await loading
    await checkpoint()
  })
  mark=perf.span('city',mark)
  report?.stage('world')
  const {asset}=await loading
  progress(.87);await later()
  mark=perf.now()
  const first=await joining
  if(!first&&wardrobe.person.look)wardrobe.cast('rook') // Kai's model failed: Rook, who ships with the scene.
  const game=play(ctx,asset,first)
  // The outfit and rope color this browser chose, on before the first frame.
  game.actor.wear(wardrobe.worn)
  game.web(wardrobe.web)
  ctx.shapes.length=0
  if(!proof)game.summit()
  ctx.prime()
  release(ctx,game.actor.root)
  mark=perf.span('player',mark)
  // A linked shader can still stall the first turn when its geometry and
  // samplers reach the driver for the first time. Exercise the other sides
  // on a small buffer under the loading screen, without advancing the game.
  if(!proof){
    const {camera}=ctx, q=camera.quaternion.clone()
    const spot=camera.position.clone(),pivot=game.motor.position
    const yAxis=pivot.clone().set(0,1,0)
    const scale=Math.min(factor,320/Math.max(1,w,h))
    ctx.resize(w*scale,h*scale)
    for(const turn of [1,2,3]){
      const yaw=turn*Math.PI/2
      camera.position.copy(spot).sub(pivot).applyAxisAngle(yAxis,yaw).add(pivot)
      camera.quaternion.copy(q)
      camera.rotateOnWorldAxis(yAxis,yaw)
      game.render(0,true)
      progress(.93+.017*turn)
      await later()
    }
    camera.position.copy(spot)
    camera.quaternion.copy(q)
    ctx.resize(w*factor,h*factor)
    ctx.cut?.()
  }
  progress(.985);await later()
  game.render(0,proof)
  if(lost)return
  perf.span('first frames',mark)
  perf.span('ready')
  report?.stage('frame')
  progress(1)
  await later()
  if(proof){
    screen.hidden=true
    window.study=study(ctx,game)
    if(live){
      game.summit()
      realtime(ctx,game,wardrobe)
    }
  }else{
    screen.classList.add('ready')
    realtime(ctx,game,wardrobe)
    gfx.ready()
  }
}

start().catch(error=>{
  console.error(error)
  if(lost)return
  failed(String(error).includes('WebGL')?
    'This scene needs a browser with WebGL 2 enabled.':'The scene could not load.',error)
})
