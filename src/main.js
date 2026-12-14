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
import {raceAttempts} from './game/attempts.js'
import {lookOf} from './game/look.js'
import {version as course,physics} from './game/routes/course.js'
import {perf} from './perf.js'
import {graphics} from './graphics.js'
import {vitals} from './vitals.js'
import {leaderboard,ownBest} from './game/routes/board.js'
import {savedBest} from './game/routes.js'
import {closet} from './game/closet.js'
import {webs,swatch} from './game/fiber/webs.js'
import {racePanel} from './game/routes/panel.js'
import {livePill} from './game/live.js'
import {suggest,check,tidy,reasons} from './game/routes/names.js'
import {icon} from './game/input/ink.js'
import * as trystero from 'trystero'
import {roomCode,inviteUrl,roomFrom} from './net/room.js'
import {createNet} from './net/net.js'
import {createSession} from './net/session.js'
import {keeperOf,rigMaker} from './net/rig.js'
import {createVoice} from './net/voice.js'

const canvas=document.getElementById('scene')
const screen=document.getElementById('dawn')
const dial=document.getElementById('dawn-progress')
const message=document.getElementById('dawn-message')
const params=new URLSearchParams(location.search)
const proof=__CAPTURE__&&params.has('proof')
// The capture target can also run the real loop and menus, to test them step by step.
const live=proof&&params.has('live')
let lost=false
const later=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve()))
const gfx=graphics(params,proof),{low,quality}=gfx
const report=proof?null:vitals()

function progress(value){
  const v=Math.max(Number(dial.getAttribute('aria-valuenow')),Math.round(value*100))
  dial.setAttribute('aria-valuenow',v)
  dial.style.setProperty('--fraction',v/100)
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

// The fastest finish this browser knows of: its own best splits, or its
// best on the boards, in hundredths.
function fastest(){
  const times=[savedBest()?.at(-1),ownBest()].filter(t=>t>0)
  return times.length?Math.min(...times):null
}

function realtime(ctx,game,wardrobe,keeper){
  const sound=createSound()
  const assist=cameraAssist(),pulse=haptics()
  // Sound and music are on by default. Browsers let them start on the first key or tap.
  for(const type of ['keydown','pointerdown','pointerup','touchend'])addEventListener(type,()=>{sound.start()},{capture:true})
  // Both records carry the look played in: three short ids, nothing more.
  const looking=()=>lookOf(wardrobe)
  const stats=playStats(looking)
  const {state,race}=game
  // One record per race attempt, beside the play counts and under their switch.
  const attempts=raceAttempts(stats,race,()=>({course,physics,input:ui.device,
    assist:assist.on&&ui.device==='touch',tier:low?'low':'high',veteran:!!savedBest()}),looking)
  // A finished run goes on the board from its results card.
  const board=leaderboard()
  let card=0,tabbed=false,prize=[]
  const actions={
    sound,
    toggleNight(){state.night=!state.night;sync()},
    togglePause(){
      state.paused=!state.paused
      // Opening the menu is a moment to look for a board that was out of reach.
      if(state.paused){stats?.idle();board.retry()}
      // Closing the results card returns the city to free roam, with no
      // course until a restart.
      else{
        tabbed=false
        if(race.finished)race.roam()
      }
      sync()
    },
    quality(){gfx.cycle();sync()},
    toggleSound(){sound.toggle();sync()},
    assist,
    haptics:pulse,
    toggleAssist(){assist.set(!assist.on);sync()},
    toggleHaptics(){pulse.set(!pulse.on);sync()},
    board(){tabbed=false;panel.board('menu')},
    // Tab, from play or the pause menu: the leaderboard, and Tab again to leave it.
    leaderboard(){
      if(!board.available)return
      if(panel.showing){
        panel.back()
        if(tabbed)this.togglePause()
      }else{
        tabbed=!state.paused
        if(tabbed)this.togglePause()
        panel.board(race.finished?'results':'menu')
      }
    },
    // T, a tap on the race's arrow or a click of the right stick turns the
    // view to the sphere the race leads to.
    face(){if(!state.paused)game.lens.face()},
    // R always goes back to the summit. During a run or on its results
    // card that clears the race too, for a clean retry from the start.
    reset(){heard();attempts?.restart();stats?.reset();game.summit();resume()},
    // Multiplayer: one room per invite, a body for each player in it.
    multiRoom(){enter(mint())},
    multiCode(){enter(field?.value)},
    multiCopy(){copyInvite()},
    multiLeave(){leaveRoom()},
    multiName(){saveName(nameField?.value)},
    multiRand(){randName()},
    mute(){voice.toggle()}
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
    people:wardrobe.people.filter(p=>!p.look||__PEOPLE__[p.id]),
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
  const panel=racePanel({host:ui.menu.raceCard,board,view:ui.menu.view,device:()=>ui.device,
    outfits:()=>ui.menu.openPanel('race')})
  ui.menu.raceKeys=panel.navigate
  board.on(e=>{if(e.type==='status')sync()})
  board.probe()
  // How many are playing now. A click opens the leaderboard, as Tab does.
  const playing=livePill({async open(){
    if(!board.available)await board.retry()
    if(board.available&&!panel.showing)actions.leaderboard()
  }})

  // Multiplayer: pure peer-to-peer. trystero only introduces the room over
  // public relays; after that the players talk straight to each other.
  const net=createNet({
    trystero,
    config:{appId:'earthtojake-swing',identity:()=>trystero.createUserIdentity()},
    onJoin:()=>{refresh=true;drawMulti()},
    onLeave:id=>{voice.detach(id);drawMulti()},
    onStream:(stream,id)=>voice.attach(stream,id),
    onError:e=>{fault=String(e?.message??e).replace(/[<>&]/g,'').slice(0,80);drawMulti()}
  })
  const voice=createVoice({net,onChange:drawMulti})
  let guest=suggest()
  const myName=()=>board.name||guest
  const session=createSession({net,makeRig:rigMaker(ctx,keeper),name:myName})
  // My place goes out on a timer, not on frames: a menu, a slow frame or
  // a backgrounded tab must not mute me to the room. Eight a second, the
  // session's own throttle aside.
  setInterval(()=>session.send(game),80)
  let field=null,invite=null,nameField=null,fault=null,nameMsg=null,nameGood=false,nameBusy=false
  const panelHost=ui.menu.multiCard
  // A shared link lands in its room at once.
  const invited=roomFrom(location.href)
  if(invited)enter(invited)
  drawMulti()
  async function saveName(raw){
    if(nameBusy)return
    const checked=check(raw)
    if(checked.error){
      nameGood=false
      nameMsg=reasons[checked.error]||'Pick another name.'
      drawMulti()
      nameField?.focus()
      return
    }
    if(!board.available){
      guest=checked.name
      nameGood=true
      nameMsg='Saved'
      drawMulti()
      return
    }
    nameBusy=true
    const res=await board.rename(checked.name)
    nameBusy=false
    if(res.name){
      guest=res.name
      nameGood=true
      nameMsg='Saved'
      drawMulti()
      return
    }
    nameGood=false
    nameMsg=res.reason==='taken'?reasons.taken
      :res.error==='busy'?'Wait a moment before changing name.'
      :reasons[res.reason]||'Could not save name.'
    drawMulti()
    nameField?.focus()
  }
  function randName(){
    let next=suggest()
    for(let i=0;i<6&&next===myName();i++)next=suggest()
    saveName(next)
  }
  function enter(typed){
    const code=roomCode(typed)
    if(!code){
      fault='That code needs letters or numbers'
      drawMulti()
      return
    }
    fault=null
    net.join(code)
    drawMulti()
  }
  function leaveRoom(){
    fault=null
    voice.stop()
    net.leave()
    drawMulti()
  }
  // Six characters from the unconfusable part of the alphabet.
  function mint(){
    const letters='ABCDEFGHJKMNPQRSTUVWXYZ23456789'
    const bytes=crypto.getRandomValues(new Uint8Array(6))
    return Array.from(bytes,b=>letters[b%letters.length]).join('')
  }
  function copyInvite(){
    if(!invite)return
    invite.select()
    navigator.clipboard?.writeText(invite.value).catch(()=>{})
  }
  // The multiplayer card's own words: where I am in the room, and what I can do.
  function drawMulti(){
    if(!panelHost)return
    const others=net.count
    const where=net.where===null?'Not in a room':`In room ${net.where}`
    const head=others?`${where} · ${others} other${others>1?'s':''}`:where
    const link=net.where?inviteUrl(net.where,location.href):null
    panelHost.innerHTML=
      '<header><h2>Multiplayer</h2></header>'+
      '<div class="pair">'+
        `<input class="name-input" aria-label="Player name" placeholder="Your name" maxlength="12" autocomplete="off" spellcheck="false" value="${myName().replace(/&/g,'&amp;').replace(/"/g,'&quot;')}">`+
        '<button class="save-btn" data-do="multiName" type="button">Save</button>'+
        `<button class="rand-btn" data-do="multiRand" type="button" aria-label="Random name" title="Random name">${icon('reset')}</button>`+
      '</div>'+
      (nameMsg?`<p class="${nameGood?'name-ok':'fault'}">${nameMsg}</p>`:'')+
      (voice.error?`<p class="fault">${voice.error}</p>`:'')+
      (fault?`<p class="fault">${fault}</p>`:'')+
      `<p class="status">${head}</p>`+
      (net.where===null?
        '<div class="pair">'+
          '<button data-do="multiRoom" type="button">Make a room</button>'+
        '</div>'+
        '<div class="pair">'+
          '<input aria-label="Room code" placeholder="Room code" maxlength="12" autocomplete="off" spellcheck="false">'+
          '<button class="join-btn" data-do="multiCode" type="button">Join</button>'+
        '</div>'
        :
        (link?`<div class="pair"><input readonly aria-label="Invite link" value="${link.replace(/&/g,'&amp;').replace(/"/g,'&quot;')}"><button data-do="multiCopy" type="button">Copy</button></div>`:'')+
        '<div class="pair"><button data-do="multiLeave" type="button">Leave</button></div>')+
      `<div class="settings mic-row" role="group" aria-label="Voice chat">`+
        `<button data-do="mute" type="button" class="switch" aria-pressed="${voice.on}" aria-label="${voice.on?'Mute microphone':'Unmute microphone'}" aria-keyshortcuts="M">`+
          `${icon(voice.on?'mic':'micOff')}<span>Mic</span><b>${voice.on?'On':'Muted'}</b><kbd>M</kbd>`+
        `</button>`+
      `</div>`
    nameField=panelHost.querySelector('.name-input')
    if(nameField){
      nameField.oninput=()=>{nameField.value=tidy(nameField.value)}
      nameField.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();saveName(nameField.value)}}
    }
    field=panelHost.querySelector('input:not([readonly]):not(.name-input)')
    if(field)field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();enter(field.value)}}
    invite=panelHost.querySelector('input[readonly]')
  }

  let prev=performance.now(),lastStep=prev,pending=0,refresh=false,resize=false,moved=false
  const pace=gfx.pace(ctx.renderer,()=>{resize=true})

  function fit(){
    const {clientWidth:w,clientHeight:h}=canvas
    ctx.resize(...pace.size(w,h))
    resize=refresh=false
  }

  // What the race has said since the last frame.
  function heard(){
    for(let news;(news=race.poll());){
      attempts?.heard(news)
      if(news.type==='start'){card=0;prize=[]}
      else if(news.type==='pass'){
        sound.effect((bell,out)=>chime(bell,out,news.index,news.last))
        ui.rumble?.(news.last?.55:.2,news.last?.85:.5,news.last?140:65)
      }
      else if(news.type==='finish'){
        card=game.t+.2
        // Any finish opens what it earns, board or no board.
        prize=wardrobe.finish(race.result.time)
      }
    }
  }

  function resume(){
    tabbed=false
    ui.reset()
    state.paused=false
    sync()
  }
  function sync(){
    ui.sync({...state,sound:sound.on,assist:assist.on,haptics:pulse.on,
      boundary:game.motor.action.boundary,quality:quality.mode,board:board.available})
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
    if((state.paused&&net.where===null||!elapsed)&&!refresh&&!resize)return
    if(!state.paused)pending+=Math.min(elapsed,12*beat)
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
      }
      game.step(input,ui.look(beat))
      ui.feel?.(game.motor.action)
      stats?.step(input,ui.device,game.motor.action,game.challengeOn,game.finished,beat,clock)
      attempts?.step(!!(input.x||input.y||input.jump||input.grip||input.dive),beat)
      pending-=beat
      n++
      if(sound.enabled)sound.update(game.listen())
    }
    const {frame}=perf
    frame.step=perf.now()-began
    // Count new game frames. Fast displays may call paint several times per tick.
    if(n){
      stats?.painted()
      lastStep=now
    }
    heard()
    // The card comes up as the finish is crossed, once its flash has cleared.
    if(card&&!state.paused&&game.t>=card){
      card=0
      if(race.finished){
        state.paused=true
        stats?.idle()
        panel.results(race.result,prize)
        prize=[]
        sync()
      }
    }
    if(!n&&!refresh&&!resize&&!(state.paused&&net.where!==null))return
    if(resize)fit()
    refresh=false
    ui.sync({sound:sound.on,boundary:game.motor.action.boundary})
    // The room's players into the scene, menu or not: someone waiting in
    // the panel still sees the room they just joined.
    ctx.peers=session.paint(game)
    const drawing=perf.now()
    game.render(n*beat,ui.hide)
    playing.show(!state.paused&&!ui.hide)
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
  const wardrobe=closet({best:fastest})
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
  await city(ctx,async n=>{
    built=.06+n*.60
    progress(built+downloaded)
    // The last checkpoint precedes source release and the shadow bake.
    if(n===1)await loading
    await checkpoint()
  })
  mark=perf.span('city',mark)
  report?.stage('world')
  const {asset}=await loading
  // A pristine copy of the player before play() cuts up the original:
  // multiplayer bodies are cut from it, one per player in the room.
  const keeper=keeperOf(asset)
  progress(.87);await later()
  mark=perf.now()
  const first=await joining
  if(!first&&wardrobe.person.look)wardrobe.cast('rook')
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
      realtime(ctx,game,wardrobe,keeper)
    }
  }else{
    screen.classList.add('ready')
    realtime(ctx,game,wardrobe,keeper)
  }
}

start().catch(error=>{
  console.error(error)
  if(lost)return
  failed(String(error).includes('WebGL')?
    'This scene needs a browser with WebGL 2 enabled.':'The scene could not load.',error)
})

// The cue for a checkpoint: a bright bell, a step up a five-note scale each time,
// and a rising chord at the last one. Played with the other sounds, through out.
const step=index=>12*Math.floor(index/5)+[0,2,4,7,9][index%5]
function chime(bell,out,index,last){
  const at=bell.currentTime, root=293.66, loud=last ? .55 : 1
  const notes=last ? [0,4,7,12].map((n,i)=>[root*2**((step(index)+n-12)/12),i*.07,.9]) : [[root*2**(step(index)/12),0,.5]]
  for(const [pitch,delay,length] of notes) for(const [type,ratio,level] of [['triangle',1,.2],['sine',2,.09],['sine',3.01,.04]]){
    const tone=bell.createOscillator(), gain=bell.createGain()
    tone.type=type; tone.frequency.value=pitch*ratio
    gain.gain.setValueAtTime(0,at+delay)
    gain.gain.linearRampToValueAtTime(level*loud,at+delay+.006)
    gain.gain.exponentialRampToValueAtTime(.0001,at+delay+length)
    tone.connect(gain).connect(out)
    tone.start(at+delay); tone.stop(at+delay+length+.05)
  }
}
