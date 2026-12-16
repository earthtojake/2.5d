import * as T from 'three'
import {V} from './atelier.js'

// Where each pad sits on its bone: the rubber lip of each shoe, then the
// middle finger pad of each hand. In each pair the left side comes first.
export function padSockets({bones,bind}) {
  const sockets=[]
  const id=name=>bones.findIndex(b=>b.name===name)
  for(const side of [1,-1]) {
    const key=side>0 ? '_l' : '_r'
    const toe=id('ball'+key)
    const point=V().setFromMatrixPosition(bind[id('foot'+key)])
      .add(V(-side*.007,-.078,.218)).applyMatrix4(bind[toe].clone().invert())
    sockets.push({point,bone:bones[toe]})
  }
  for(const side of [1,-1]) {
    const bone=bones[id(side>0 ? 'middle_02_l' : 'middle_02_r')]
    sockets.push({bone,point:V(.025,.009,0).multiplyScalar(side)})
  }
  return sockets
}

// Read the posed rubber lip and finger pads, including any remaining arc from
// the incoming motion. In each pair the left side comes first.
export function wallContacts(table) {
  const sockets=padSockets(table)
  const points=sockets.map(()=>V())
  return ()=>{
    for(let i=0;i<4;i++)points[i].copy(sockets[i].point).applyMatrix4(sockets[i].bone.matrixWorld)
    return points
  }
}

// The wall crawl, as a gait on the brick (research/crawl-motion.md).
//
// A planted pad is pinned in the world from touchdown to lift-off, so it
// cannot slide however the body moves. The clock only says when each limb
// lifts; where it lands is chosen from the body's speed, so that it passes
// under its shoulder or hip half way through the stance.
//
// Limbs, in the order of wallContacts: left foot, right foot, left hand,
// right hand. Side +1 is the left, which is the face's `across`.
export const GAIT = {
  // Metres from touchdown to touchdown: at a slow crawl, and at `full`
  // speed (m/s), where the reach opens out. A long stride at a slow
  // cadence reads as heavy and strong; a short quick one as a lizard. The
  // longest is what a leg can sweep: a held foot goes from tucked under
  // the hip to stretched out on its toes below it, and no further.
  // Sideways it is `sideways` of that: the hands and the feet each sweep
  // past the other, and a full stride would cross them over.
  stride:[1.05,1.15], full:1.5, sideways:.9,
  // The share of the stride a hand holds the wall: over two thirds keeps
  // three limbs on for most of it, more again coming down; less sideways,
  // where the shorter stride comes round quicker and the swings need the
  // time. Pushed hard the crawl gives up `scramble` of it. The feet hold
  // `feet` less, so each swing is a quarter second or more: a hand that
  // covers its step quicker than that whips rather than crawls.
  duty:{up:.72, side:.7, down:.74}, scramble:.02, feet:.04,
  // When each limb touches down in the stride. The hand follows its own
  // foot by under half a stride: a lateral sequence in diagonal couplets,
  // as people crawl and apes climb down, never the trot of a pair.
  offset:[0,.5,.3,.8],
  // Pad lift off the brick at mid swing (m).
  lift:[.1,.1,.095,.095],
  // Each pad's home under the body, from the root: across (left +), up.
  // The hands sit wide and above the shoulders, so a hand never passes
  // close in front of its shoulder, where the arm would fold shut. The
  // feet sit low, so a foot coming up under the hip stops short of
  // folding the leg shut against the brick.
  home:[[.15,.27],[-.15,.27],[.3,1.38],[-.3,1.38]],
  // How far a swinging hand bows out from its straight path (m), on the
  // side away from its shoulder, so the arm never folds shut as the hand
  // passes it: out to the side going up or down, by the first; up over
  // the shoulder going sideways, by the second, where the hand passes
  // right in front of it. The bow and the lift rise and fall together, so
  // the hand makes one smooth arc. Sideways the hand lifts `skim` less, so
  // it stays clear of the shoulder it passes.
  bow:[[0,0],[0,0],[.09,.22],[.09,.22]], skim:.4,
  // The hip and shoulder joints each limb hangs from, as `home`, and how
  // far over the brick (m) a held pad may get from its joint before it
  // has to step: a hand trailing a sideways crawl, or a foot trailing a
  // climb, lifts while the limb can still hold it, not after it has run
  // out and locked straight.
  anchor:[[.11,.9],[-.11,.9],[.15,1.3],[-.15,1.3]],
  reach:[.96,.96,.5,.5],
  // A foot that climbs within `tuck` (m) of its hip steps too, so a foot
  // trailing a crawl down never ends up folded up against the hip.
  tuck:.22,
  // Shortest and longest swing (s).
  swing:[.22,.42]
}

const frac=x=>x-Math.floor(x)
const clamp=T.MathUtils.clamp
// Velocity rises evenly to the middle of the swing and falls evenly to
// touchdown: the least peak acceleration that starts and ends at rest.
const ease=s=>s<.5 ? 2*s*s : 1-2*(1-s)*(1-s)
const smooth01=t=>{ t=Math.min(1,Math.max(0,t)); return t*t*(3-2*t) }
// The travel takes the whole swing, so a pad's peak acceleration is the
// least it can be. The lift peels it off the brick faster than the travel
// starts (over a centimetre clear in the first frame), so nothing drags
// along the face at either end.
export const travel=s=>ease(Math.min(1,Math.max(0,s)))
export const rise=s=>Math.sin(Math.PI*Math.min(1,Math.max(0,s)))**1.3

// Where a ray along `dir` (horizontal) from `from` meets the face. A box
// shape (geometry.js) is used whole, so a pad can land round an outside
// corner; otherwise the wall is the plane given by its normal and offset.
// Sets `point` and `normal` and returns the distance, or -1.
export function strike(face,from,dir,point,normal) {
  if(face?.cos!=null) {
    const c=face.cos, q=face.sin, w=face.w*.5, d=face.d*.5
    const x=from.x-face.x, z=from.z-face.z
    const u=x*c-z*q, v=x*q+z*c
    const du=dir.x*c-dir.z*q, dv=dir.x*q+dir.z*c
    let t0=-Infinity, t1=Infinity, axis=0, sign=1
    for(const [p,dp,h,k] of [[u,du,w,1],[v,dv,d,2]]) {
      if(Math.abs(dp)<1e-9) {
        if(Math.abs(p)>h) return -1
        continue
      }
      const a=(-h-p)/dp, b=(h-p)/dp
      const near=Math.min(a,b), far=Math.max(a,b)
      if(near>t0) { t0=near; axis=k; sign=dp>0 ? -1 : 1 }
      t1=Math.min(t1,far)
    }
    if(t0>t1 || t1<0 || !axis) return -1
    const t=Math.max(0,t0)
    point.copy(from).addScaledVector(dir,t)
    if(axis===1) normal.set(c*sign,0,-q*sign)
    else normal.set(q*sign,0,c*sign)
    return t
  }
  const n=face.normal, k=face.offset
  const into=-(dir.x*n.x+dir.z*n.z)
  if(into<1e-6) return -1
  const t=(from.x*n.x+from.z*n.z-k)/into
  point.copy(from).addScaledVector(dir,t)
  normal.copy(n)
  return t
}

export function crawlGait(gait=GAIT) {
  const pads=gait.home.map((home,i)=>({
    i, home, foot:i<2, side:i%2 ? -1 : 1,
    p:V(), n:V(), from:V(), to:V(), goal:V(), drift:V(),
    planted:false, s:0, span:.25, since:0, lift:gait.lift[i], load:0
  }))
  const out=V(), across=V(), fwd=V(), point=V(), hit=V(), aim=V(), rel=V(), later=V(), path=V(), away=V()
  const state={
    pads, phase:0, active:0, speed:0, duty:gait.duty.up, rate:0, stride:gait.stride[0],
    // Body offsets in the face's frame (m and degrees). See `body`.
    sway:0, bob:0, chest:0, roll:0, yaw:0,
    // How far the hips stand back off the brick past their usual place (m).
    off:0,
    // The resting settle's spring states (see `body`).
    swayS:0, swaySV:0, bobS:0, bobSV:0, chestS:0, chestSV:0, offS:0, offSV:0,
    swaySGoal:0, swaySGoalV:0, bobSGoal:0, bobSGoalV:0, chestSGoal:0, chestSGoalV:0, offSGoal:0, offSGoalV:0,
    vertical:1, braking:false, resting:0, fresh:true
  }

  // The frame of the face and the body's travel along it.
  function frame(wall) {
    out.set(wall.x,0,wall.z).normalize()
    across.set(-out.z,0,out.x)
    fwd.copy(out).negate()
  }
  function dutyOf(va,vu,speed) {
    if(speed<1e-6) return gait.duty.up
    const up=Math.max(0,vu/speed)**2, down=Math.max(0,-vu/speed)**2, side=(va/speed)**2
    const duty=(gait.duty.up*up+gait.duty.down*down+gait.duty.side*side)/(up+down+side)
    return duty-gait.scramble*clamp(speed/gait.full,0,1)
  }
  // A foot gives up `feet` of the hands' share of the wall, ending its
  // stance sooner while starting it on the same beat.
  const dutyFor=(pad,duty)=>pad.foot ? duty-gait.feet : duty
  const strideOf=(speed,va)=>(gait.stride[0]+(gait.stride[1]-gait.stride[0])*clamp((speed-gait.full/2)/(gait.full/2),0,1))*
    (1-(1-gait.sideways)*(speed>1e-6 ? (va/speed)**2 : 0))
  // The pad's place on the face for a body at `root`, moving at `velocity`.
  function foothold(pad,face,root,velocity,ahead) {
    const [x,y]=pad.home
    aim.copy(root).addScaledVector(across,x)
    aim.y+=y
    aim.addScaledVector(velocity,ahead)
    aim.addScaledVector(out,.4)
    if(strike(face,aim,fwd,pad.goal,hit)<0) {
      pad.goal.copy(aim).addScaledVector(fwd,.4)
      hit.copy(out)
    }
    return hit
  }
  // How far a pad is from its limb's joint over the brick, round a corner
  // as well as across the face.
  function stray(pad,root,tucked=true) {
    local(pad.p,root,point)
    const [x,y]=gait.anchor[pad.i]
    if(tucked && pad.foot && point.y>y-gait.tuck) return Infinity
    return Math.hypot(point.x-x,point.y-y,Math.max(0,.36-point.z))
  }
  // How much of a swinging pad's path over the face runs across it.
  function sideways(pad) {
    path.copy(pad.to).sub(pad.from)
    path.addScaledVector(out,-path.dot(out))
    const run=path.lengthSq()
    return run>1e-6 ? 1-path.y*path.y/run : 0
  }
  // The way a swinging pad bows: square to its path over the face, on the
  // side away from its limb's joint, by as much as `bow` gives for how
  // much the path runs across.
  function bowOf(pad) {
    const [x,y]=gait.anchor[pad.i]
    const [along,over]=gait.bow[pad.i], lateral=sideways(pad)
    away.copy(across).multiplyScalar(pad.home[0]-x)
    away.y+=pad.home[1]-y
    const run=path.lengthSq()
    if(run<1e-6) return away.set(0,0,0)
    away.addScaledVector(path,-away.dot(path)/run)
    return away.lengthSq()>1e-8 ? away.normalize().multiplyScalar(along+(over-along)*lateral) : away
  }
  // A pad's place relative to the root in the body frame.
  function local(p,root,target) {
    rel.copy(p).sub(root)
    return target.set(rel.dot(across),rel.y,-rel.dot(out))
  }

  // Put every pad on the face near where it is now (or home), as on
  // catching the wall. `now` gives each pad's present world place, if any.
  function reset(face,root,wall,now=null) {
    frame(wall)
    state.phase=0
    state.active=0
    state.sway=state.swayV=state.bob=state.bobV=state.chest=state.chestV=0
    state.resting=1
    state.fresh=true
    for(const pad of pads) {
      foothold(pad,face,root,V(),0)
      pad.to.copy(pad.goal)
      pad.drift.set(0,0,0)
      const at=now?.[pad.i]
      if(at) {
        // A pad already on the brick holds there; one in the air reaches.
        aim.copy(at).addScaledVector(out,.3)
        const t=strike(face,aim,fwd,point,hit)
        const gap=t-.3
        if(t>=0 && Math.abs(gap)<.06) {
          pad.p.copy(point)
          pad.n.copy(hit)
          pad.planted=true
          pad.since=1
          pad.load=1
          continue
        }
        pad.from.copy(at)
        pad.planted=false
        pad.s=0
        pad.span=.22
        pad.p.copy(at)
        pad.n.copy(out)
        pad.load=0
        continue
      }
      pad.p.copy(pad.to)
      pad.n.copy(hit)
      pad.planted=true
      pad.since=1
      pad.load=1
    }
  }

  // The stride clock picked to match where the pads already are, when
  // setting off from a hold: each held pad's place along the new course
  // says how far through its stance it is.
  function resume(root,va,vu,speed,duty) {
    let sx=0, sy=0
    for(const pad of pads) {
      if(!pad.planted) continue
      local(pad.p,root,point)
      const along=((point.x-pad.home[0])*va+(point.y-pad.home[1])*vu)/speed
      const own=dutyFor(pad,duty)
      const through=own*clamp(.5-along/(own*state.stride),0,1)
      const phase=through+gait.offset[pad.i]
      sx+=Math.cos(2*Math.PI*phase)
      sy+=Math.sin(2*Math.PI*phase)
    }
    state.phase=frac(Math.atan2(sy,sx)/(2*Math.PI))
  }

  // One tick. `root` is the body's place in the world, `velocity` its
  // speed over the face, `wall` the face's outward normal at the body.
  function step(dt,face,root,velocity,wall) {
    frame(wall)
    const va=velocity.dot(across), vu=velocity.y
    const speed=Math.hypot(va,vu)
    const moving=speed>.02
    const duty=state.duty=dutyOf(va,vu,speed)
    // Slowing hard, the stick let go: no limb sets off on a new step, so
    // the body comes to rest on the holds it has.
    state.braking=dt>0 && speed<state.speed-2*dt && speed<.9*gait.full
    state.speed=speed
    state.vertical=speed>1e-6 ? (vu/speed)**2 : 1
    state.stride=strideOf(speed,va)
    if(moving && state.resting>.04) resume(root,va,vu,speed,duty)
    state.resting=moving ? 0 : state.resting+dt
    state.active+=((moving ? 1 : 0)-state.active)*(1-Math.exp(-dt/.08))
    const rate=state.rate=speed/state.stride
    state.phase=frac(state.phase+rate*dt)
    for(const pad of pads) {
      // A held pad is placed this far along the course from its home, so
      // it passes home half way through its own stance. It closes to
      // nothing as the body stops.
      const ahead=dutyFor(pad,duty)*state.stride*.5/Math.max(speed,.3)
      if(pad.planted) {
        pad.since+=dt
        const now=frac(state.phase-gait.offset[pad.i])
        const own=dutyFor(pad,duty)
        // Due in the first half of its swing; or any time in it once it has
        // held for half a stance, as a pad does on setting off that the new
        // stride clock finds already late.
        let lift=moving && !state.braking && pad.since>.1 && now>=own && (now<own+.5*(1-own) || pad.since>.5*own/Math.max(rate,1e-3))
        // A pad left too far behind steps early, if two others still hold:
        // behind on the face, or round a corner the body has turned.
        if(!lift && moving && !state.braking && pads.filter(p=>p.planted).length>2 && pad.since>.1)
          lift=stray(pad,root)>gait.reach[pad.i]
        // At rest a pad holds where it is unless the body has been carried
        // out of its reach (round a corner, say): then it steps in, alone.
        if(!lift && !moving && state.resting>.3 && pads.every(p=>p.planted) && pad.since>.2)
          lift=stray(pad,root,false)>gait.reach[pad.i]*1.2
        if(lift) {
          pad.planted=false
          pad.from.copy(pad.p)
          pad.s=0
          // Land on the beat: a late lift swings faster, an early one slower.
          const due=frac(state.phase-gait.offset[pad.i])
          pad.span=clamp(rate>0 ? (1-due)/rate : gait.swing[1],gait.swing[0],gait.swing[1])
          pad.start=true
        }
      }
      if(!pad.planted) {
        // Brought to a stop, a limb in the air hurries down to its hold, so
        // the body comes to rest on four pads at once rather than waiting.
        pad.s=Math.min(1,pad.s+dt/pad.span*(1+1.5*(1-state.active)))
        const left=(1-pad.s)*pad.span
        later.copy(root).addScaledVector(velocity,left)
        const n=foothold(pad,face,later,velocity,moving ? ahead : 0)
        // Aim the swing through a soft spring, so a change of course or a
        // stop bends the reach rather than jerking the hand to a new hold.
        if(pad.start) {
          pad.to.copy(pad.goal)
          pad.drift.set(0,0,0)
          pad.start=false
        } else {
          const k=12
          pad.drift.addScaledVector(point.copy(pad.goal).sub(pad.to),k*k*dt).multiplyScalar(Math.max(0,1-2*k*dt))
          pad.to.addScaledVector(pad.drift,dt)
          aim.copy(pad.to).addScaledVector(out,.4)
          if(strike(face,aim,fwd,point,hit)>=0) pad.to.copy(point)
        }
        const e=travel(pad.s)
        pad.p.copy(pad.from).lerp(pad.to,e)
        pad.n.copy(n)
        if(pad.s>=1) {
          pad.p.copy(pad.to)
          pad.planted=true
          pad.since=0
        } else {
          const r=rise(pad.s)
          if(pad.foot) pad.p.addScaledVector(out,pad.lift*r)
          else {
            pad.p.addScaledVector(bowOf(pad),r)
            pad.p.addScaledVector(out,pad.lift*r*(1-gait.skim*sideways(pad)))
          }
        }
      }
      // A held pad takes the weight over a moment after it lands and gives
      // it up over a moment before it lifts, so the body's lean never jumps
      // when a limb lets go.
      if(pad.planted) {
        const due=frac(dutyFor(pad,duty)-frac(state.phase-gait.offset[pad.i]))
        const free=1+(smooth01(due/Math.max(rate,1e-3)/.15)-1)*state.active
        pad.load=smooth01(pad.since/.15)*free
      } else pad.load=0
    }
    body(dt,root)
    state.fresh=false
    return state
  }

  // Weight goes over the pads that hold: the hips toward all of them, the
  // chest toward the hands. On the move this is the stride's own beat, one
  // smooth wave a stride in phase with where the held pads are, so the
  // trunk never twitches when a limb lets go. At rest, and while the beat
  // fades in or out, the trunk settles over the pads it has through two
  // soft springs.
  function beat(duty,hands) {
    let re=0, im=0
    for(const pad of pads) if(!hands || !pad.foot) {
      // Each pad holds for the first `duty` of its cycle from touchdown:
      // the middle of that hold is where it pulls the weight its way.
      const a=2*Math.PI*(gait.offset[pad.i]+dutyFor(pad,duty)/2)
      re+=pad.home[0]*Math.cos(a)
      im+=pad.home[0]*Math.sin(a)
    }
    return Math.atan2(im,re)
  }
  function body(dt,root) {
    let w=0, x=0, y=0, hw=0, hx=0, fold=0, stretch=0
    for(const pad of pads) {
      local(pad.p,root,point)
      w+=pad.load
      x+=pad.load*point.x
      y+=pad.load*(point.y-pad.home[1])
      if(!pad.foot) {
        hw+=pad.load
        hx+=pad.load*point.x
      } else {
        fold=Math.max(fold,smooth01((point.y-gait.anchor[pad.i][1]+.75)/.45))
        if(pad.planted) stretch=Math.max(stretch,smooth01((gait.anchor[pad.i][1]-.65-point.y)/.2))
      }
    }
    const spring=(key,goal,k)=>{
      if(state.fresh) { state[key]=goal; state[key+'V']=0; return goal }
      const a=k*k*(goal-state[key])-2*k*state[key+'V']
      state[key+'V']+=a*dt
      state[key]+=state[key+'V']*dt
      return state[key]
    }
    const settle=(key,goal)=>spring(key,spring(key+'Goal',goal,32),32)
    const sway=settle('swayS',w>0 ? clamp(.3*x/w,-.04,.04) : 0)
    const bob=settle('bobS',w>0 ? clamp(.05*y/w,-.016,.016) : 0)
    const chest=settle('chestS',hw>0 ? clamp(.32*hx/hw,-.05,.05) : 0)
    // A foot drawn up close under the hip would fold its knee against the
    // brick; the hips stand back off the wall to give it room, and settle
    // in again as the foot is left behind. It breathes with the stride, but
    // never while the other foot holds at full stretch, which it would pull
    // off its hold.
    state.off=spring('offS',spring('offSGoal',.05*fold*(1-stretch),6),6)
    const turn=2*Math.PI*state.phase, go=state.active
    // How hard the crawl is driven, and how much of it runs up or down the
    // face rather than across: a slow crawl hardly rocks; going across, the
    // hips swing less from side to side (the body is already going that
    // way) and bob more as each hand pulls.
    const hard=clamp(state.speed/gait.full,.35,1.1), lateral=state.speed>1e-6 ? 1-state.vertical : 0
    // The hips dip a little as each hand lands and rise as it pulls.
    const pull=2*Math.PI*2*(state.phase-gait.offset[2])
    state.sway=go*hard*(.03-.014*lateral)*Math.cos(turn-beat(state.duty,false))+(1-go)*sway
    state.chest=go*hard*(.034-.012*lateral)*Math.cos(turn-beat(state.duty,true))+(1-go)*chest
    state.bob=-go*hard*(.005+.006*lateral)*Math.cos(pull)+(1-go)*bob
    // The girdles turn with the stride: the hip of the foot reaching up
    // rises and swings in toward the wall, the shoulders answer.
    state.roll=go*hard*(4.5-2*lateral)*Math.cos(turn)
    state.yaw=go*hard*(8-3*lateral)*Math.sin(turn)
  }

  return {state,pads,step,reset}
}
