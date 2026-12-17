import {Vector3} from 'three'
import {makePlayer} from '../player/index.js'
import {onSigns} from '../player/signs.js'
import {createMotor} from './motor.js'
import {createLens} from './camera.js'
import {createFiber} from './fiber.js'
import {createRoutes} from './routes.js'
import {canyon} from '../render/canyon.js'
import {createStreetLife} from './street/index.js'
import {streetFigures} from './street/figures.js'
import {streetBeacon} from './street/beacon.js'

export const beat=1/60
// Within this of a waypoint (ground distance) it counts as reached.
export const WAYPOINT={reach:25}
// On the floor (knocked down, or beaten) he lies there until the body is
// getting up: no stick, no jump, no web, whatever is pressed. The street
// may have let the fight go already (lost), so the body says, not it.
// When the hero dives without being asked: in the air, not on a line or a
// wall, already falling, well above the ground, and the player looking down
// (camera pitch over ~25 degrees) while not jumping or swinging. Once in a
// dive it holds until the view lifts or the ground comes close.
export function dives(a,v,input,pitch,was=false){
  if(a.mode!=='air'||a.anchor||a.wall||input.grip||input.jump||input.walk)return false
  if(a.clearance<(was?14:30))return false
  if((v?.y??0)>(was?2:-4))return false
  return pitch>(was?.3:.45)
}
export const still=input=>({...input,x:0,y:0,jump:false,jumpDown:false,dive:false,
  grip:false,gripDown:false,gripUp:false,run:false,walk:false,whip:false,web:false})

// `first` is who plays from the start, {id,asset,look}, when it is not Rook.
export function play(ctx,asset,first){
  const {scene,u,camera}=ctx
  // Each person is built once, when first chosen, and kept for a change back.
  const cast=new Map()
  const build=(id,model,look)=>{
    if(!cast.has(id))cast.set(id,makePlayer(model,u,look))
    return cast.get(id)
  }
  let playing=first?.id||'rook'
  let actor=build(playing,first?.asset||asset,first?.look)
  scene.add(actor.root)
  // The red column over a street incident until you get there.
  const beacon=typeof document!=='undefined'?streetBeacon(scene):null
  const motor=createMotor(ctx)
  ctx.actor=actor
  ctx.action=motor.action
  const lens=createLens(camera,motor,ctx)
  const fiber=createFiber(ctx)
  const routes=createRoutes(ctx)
  // Trouble on the street, fights and the odd call from a friend.
  const life=createStreetLife(ctx)
  streetFigures(ctx,life)
  let steered=false,pushUntil=-Infinity,jolt=null,diving=false
  const contact=new Vector3()
  const shade=canyon(ctx.towers??ctx.shapes,ctx.canyon)
  const standoff=onSigns(ctx)
  const state={paused:false,paint:true,night:false,summit:false}
  let frame=0,t=0,twilight=0,origin=0,pulling=null,webShot=null,shot=null

  function animate(first=false){
    const p=motor.position
    const wind=.50+Math.sin(t*.97+.052*p.x)*.13+Math.cos(t*1.59+.037*p.z)*.09
    u.time.value=t
    u.wind.value=Math.min(1,wind+.28*lens.flight+.118*Math.sin(2.19*t))
    u.focus.value=lens.focus
    u.vision.value=lens.flight
    const key=shade(p,motor.velocity,first?0:beat)
    const phase=twilight*twilight*(3-2*twilight)
    u.dusk.value=phase
    u.night.value=phase+(1-phase)*key
    actor.root.rotation.y=motor.yaw
    actor.update(t,first?0:beat,motor.runSpeed,first,motor.action)
    if(!first&&Math.abs(p.y)<3.1&&actor.feet.contact)
      ctx.footfall?.(actor.feet,Math.min(1.,.3+motor.runSpeed*.113),t)
    fiber.step(t,first?0:beat,motor,actor,camera,pulling)
  }

  function reset({position,heading,view,start=0,scoreTime=start}={}){
    state.summit=false
    t=origin=start
    ctx.scoreOffset=scoreTime-start
    ctx.cut?.()
    frame=0
    twilight=+state.night
    routes.reset()
    life.reset()
    motor.reset(position,heading,start)
    actor.root.position.copy(motor.position).add(standoff(motor.position,motor.action,0))
    lens.reset(view)
    fiber.reset()
    animate(true)
  }

  function step(input,look){
    if(state.paused)return
    t=origin+(++frame)*beat
    lens.look(look)
    if(look?.locked)input.locked=true
    // In a fight on foot, the dodge button is not also a dive, and while a
    // strike or dodge carries the hero the stick waits.
    const fighting=life.fight&&(motor.action.mode==='ground'||motor.action.mode==='land')
    if(fighting&&input.dodge)input={...input,dive:false}
    // Dive has no button: falling free from height, off the line, with the
    // view turned down at the street, the hero tucks into a dive on their own.
    else if(!fighting)input={...input,dive:dives(motor.action,motor.velocity,input,lens.pitch,diving)}
    diving=input.dive
    if(fighting&&steered)input={...input,x:0,y:0}
    if(actor.fight?.downed)input=still(input)
    motor.step(t,beat,input,lens.yaw,lens.pitch)
    const fought=life.step(t,beat,motor,input,{busy:false,playing,view:lens.yaw,camera:ctx.camera})
    // Freeing someone: the hero faces them and webs the wreck, so the pull
    // is seen, not only counted.
    const r=life.rescue
    const at=life.victim??r?.incident.spot
    pulling=r?.near&&input.web&&at?{x:at.x,y:(at.y??motor.position.y)+.9,z:at.z}:null
    if(pulling)motor.yaw=Math.atan2(pulling.x-motor.position.x,pulling.z-motor.position.z)
    // A web shot in a fight is seen: the line snaps from the wrist to the
    // one it hit and is gone a moment later; a held shot (a yank, a pull)
    // stays on them a little longer.
    for(const e of fought?.events??[])if((e.type==='shot'||e.type==='webhold')&&e.foe)
      webShot={foe:e.foe,until:t+(e.type==='webhold'||e.held?.32:.16)}
    if(!pulling&&webShot&&t<webShot.until){
      const f=webShot.foe.position
      pulling={x:f.x,y:f.y+1.15,z:f.z}
    }else if(webShot&&t>=webShot.until)webShot=null
    // The arrow and the map lead to the player's waypoint while one is set,
    // else to the nearest street incident until you get there. A waypoint
    // reached is done with: it goes, and says so once.
    const call=life.incident
    routes.zones(life.zones)
    const mark=routes.waypoint
    if(mark&&Math.hypot(mark.x-motor.position.x,mark.z-motor.position.z)<WAYPOINT.reach){
      routes.waypoint=null
      life.notify('Waypoint reached')
    }
    if(routes.waypoint)routes.aim(routes.waypoint,WAYPOINT.reach,'route')
    else routes.aim(call&&call.state==='waiting'?call.spot:null,12)
    beacon?.update(t,call,motor.position)
    steered=!!fought?.lock
    // The body plays each strike, block and dodge the fight starts.
    if(fought)actor.fight?.heard(fought.events)
    // In a fight on his feet, the hero holds his fighting stance between
    // blows (player/brawl.js stance); walking, only the guard up top.
    const onFoot=motor.action.mode==='ground'||motor.action.mode==='land'
    actor.fight?.stance?.(!!life.fight&&onFoot&&!actor.fight?.downed,Math.min(1,motor.runSpeed/2.5))
    // On the frame a blow lands: a burst where it lands, the view jolted
    // along it, and a heavy one also strikes the ground and holds the
    // picture a moment (research/combat-animation.md §4.8).
    for(const e of fought?.events??[]){
      // A blow taken jolts the view the way it threw the hero: a shot
      // barely, a knockdown hard.
      if(e.type==='hurt'&&e.dir){
        const size=e.how==='knock'?.1:e.how==='shot'?.025:e.how==='heavy'||e.how==='bat'?.07:.045
        jolt={x:e.dir.x*size,y:-size*.5,z:e.dir.z*size}
        continue
      }
      if(e.type!=='hit'||!e.foe||!e.dir)continue
      const f=e.foe.position, high=e.part==='head'?1.62:1.18
      contact.set(f.x-e.dir.x*.22,f.y+high,f.z-e.dir.z*.22)
      ctx.flourish?.('burst',contact,e.heavy||e.crit?1.15:.6)
      if(e.heavy||e.react==='ko')ctx.flourish?.('impact',contact.set(f.x,f.y+.9,f.z),e.heavy?.8:.5)
      // The jolt grows with how much the blow matters (its hit-stop).
      const size=e.final?.12:e.heavy?.08:e.crit?.06:(e.stop??3)<3?.03:.04
      jolt={x:e.dir.x*size,y:-size*.4,z:e.dir.z*size}
    }
    if(fought?.events.some(e=>e.type==='perfect'))pushUntil=Math.max(pushUntil,t+.4)
    // A thrown corner swing asks the view to come round with it.
    if(motor.action.swivel)lens.look({dx:motor.action.swivel,locked:look?.locked})
    // Climbing the face of an awning can carry the body well away
    // from the wall. The view and the rig must share that displacement.
    actor.root.position.copy(motor.position).add(standoff(motor.position,motor.action,beat))
    // The view frames a street fight: how far its enemies spread, and a
    // half-second push in when a finisher or the last blow lands, held
    // for as long as a finisher's beating goes on.
    const brawl=life.fight
    if(brawl){
      let spread=0
      for(const f of brawl.foes)if(f.live)spread=Math.max(spread,Math.hypot(f.position.x-motor.position.x,f.position.z-motor.position.z))
      if(fought?.events.some(e=>e.type==='finisher'||e.type==='takedown'||e.type==='clear'||e.final||
        e.type==='webhold'&&e.verb==='throw'))pushUntil=t+.5
      if(brawl.hero?.state==='finisher')pushUntil=Math.max(pushUntil,t+.2)
      lens.brawl={spread:Math.min(spread,14),push:t<pushUntil?1:0,jolt}
    }else lens.brawl=null
    lens.update(beat,input,actor.root.position,routes.target,routes.onward)
    routes.step(t,beat,motor,input)
    twilight+=Math.min(beat,Math.max(-beat,+state.night-twilight))
    animate()
  }

  function listen(){
    const {x,y,z}=motor.position
    const {mode,age,hand,tension,impact}=motor.action
    return {t,scoreTime:t+ctx.scoreOffset,x,y,z,yaw:lens.yaw,wind:u.wind.value,foot:actor.feet.contact,
      paused:state.paused,speed:mode==='ground'||mode==='land'||mode==='swim'?motor.runSpeed:motor.velocity.length(),
      mode,age,hand,tension,impact,vy:motor.velocity.y,act:actor.feet.act,peak:actor.pace.peak,
      corners:(motor.action.cornerLeft?1:0)|(motor.action.cornerRight?2:0),
      water:motor.action.water,splash:motor.action.splash,
      immersion:motor.action.immersion,splashAge:motor.action.splashAge,stroke:actor.feet.stroke??0,
      crossing:ctx.crossing===true,borough:ctx.borough===true,placed:ctx.placedSounds!==false,
      mark:routes.mark,fight:life.said,fighting:!!life.fight,
      // How far the call on the way is, for the score's Chase.
      call:life.incident?.state==='waiting'?Math.hypot(life.incident.spot.x-x,life.incident.spot.z-z):null}
  }

  function render(dt,hide=false){
    u.paint.value=+state.paint
    routes.draw(camera,{paused:state.paused,hide})
    // A director may place the camera for this frame (the ?debug handle:
    // recording a trailer), after the lens and before the picture.
    shot?.(camera,motor,actor,t,dt)
    ctx.render(t,dt,motor.position,actor)
    routes.painted(dt,ctx.canvas)
  }

  // Play starts on the summit.
  function summit(){
    // Look out over the city. Keep Rook aligned with forward input.
    const yaw=ctx.summit?.yaw??0
    reset({position:ctx.summit?.position??[94,460,294],heading:Math.PI+yaw,start:t,
      view:{yaw,pitch:.85,zoom:6.10}})
    state.summit=true
  }

  // Someone else takes the same place, pose and outfit. Without a model,
  // Rook from the scene pack.
  function swap(id,model,look){
    const next=build(id,model||asset,look)
    if(next===actor)return next
    next.root.position.copy(actor.root.position)
    next.root.rotation.copy(actor.root.rotation)
    next.wear(actor.outfit)
    scene.remove(actor.root)
    scene.add(next.root)
    actor=ctx.actor=next
    playing=id
    // The offline capture build measures whoever plays.
    if(typeof __CAPTURE__!=='undefined'&&__CAPTURE__)globalThis.rook=next
    animate(true)
    return next
  }

  reset()
  return {lens,street:life,set shot(f){shot=f},get actor(){return actor},get playing(){return playing},swap,motor,step,render,reset,summit,state,listen,roam:routes,web:fiber.dye,
    get t(){return t},get challengeOn(){return false},get finished(){return false}}
}
