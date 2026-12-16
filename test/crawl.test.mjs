import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {crawlGait,GAIT} from '../src/player/climb.js'

// The wall crawl's gait planner, run on its own against a flat face, on the
// fixed clock. The face is the plane x = 0 facing +x; the body's root rides
// 0.33 m off it. `across` on this face is +z (the crawler's left), so a pad's
// place over the brick is (z, y) from the root.
const tick=1/60
const face={normal:new T.Vector3(1,0,0),offset:0}
const wall=new T.Vector3(1,0,0)

// Drive the root through `legs` of [seconds, across m/s, up m/s], easing the
// velocity at the motor's crawl push, and record every pad each tick.
function crawl(legs,{push=8}={}){
  const gait=crawlGait(), root=new T.Vector3(.33,0,0), v=new T.Vector3()
  gait.reset(face,root,wall)
  const frames=[]
  for(const [seconds,across,up] of legs) {
    const want=new T.Vector3(0,up,across)
    for(let i=0;i<Math.round(seconds/tick);i++) {
      const d=want.clone().sub(v)
      if(d.length()>push*tick) d.setLength(push*tick)
      v.add(d)
      root.addScaledVector(v,tick)
      const s=gait.step(tick,face,root,v,wall)
      frames.push({root:root.clone(),speed:v.length(),want:want.length(),sway:s.sway,off:s.off,roll:s.roll,
        pads:s.pads.map(p=>({p:p.p.clone(),on:p.planted,load:p.load}))})
    }
  }
  return frames
}
// The frames at a steady crawl: at full asked speed, from the second
// half on, so the start has passed.
const steady=frames=>frames.filter((f,i)=>i>=90 && f.want>0 && f.speed>.98*f.want)
const local=(f,k)=>{ const r=f.pads[k].p.clone().sub(f.root); return {u:r.z,w:r.y,h:r.x} }
// Touchdowns of pad k among the steady frames, as frame indices.
function touchdowns(frames,k){
  const at=[]
  for(let i=1;i<frames.length;i++) if(frames[i].pads[k].on && !frames[i-1].pads[k].on && frames[i].want>0 && i>=60) at.push(i)
  return at
}
const ways={up:[0,1.5],down:[0,-1.2],side:[1.5,0],diagonal:[1.06,1.06]}
const runs=Object.fromEntries(Object.entries(ways).map(([name,[a,u]])=>[name,crawl([[.5,0,0],[4,a,u],[1.5,0,0]])]))

test('a held pad does not move on the brick',()=>{
  for(const [name,frames] of Object.entries(runs)) {
    let slip=0
    for(let i=1;i<frames.length;i++) for(let k=0;k<4;k++)
      if(frames[i].pads[k].on && frames[i-1].pads[k].on) slip=Math.max(slip,frames[i].pads[k].p.distanceTo(frames[i-1].pads[k].p))
    assert.equal(slip,0,`${name}: a planted pad slid ${(slip*1000).toFixed(2)} mm in a tick`)
  }
})

test('each limb holds the wall for most of the stride, three at once about half the time or more',()=>{
  for(const [name,frames] of Object.entries(runs)) {
    const even=steady(frames), held=[0,0,0,0]
    let three=0, two=0
    for(const f of even) {
      const on=f.pads.filter(p=>p.on).length
      if(on>=3) three++
      if(on<2) two++
      f.pads.forEach((p,k)=>{ if(p.on) held[k]++ })
    }
    // A foot climbing steps off sooner than its share when its leg runs
    // out of reach below the hip, rather than holding on stretched straight.
    for(const [k,n] of held.entries()) {
      const duty=n/even.length, [lo,hi]=k<2 ? [.55,.78] : [.62,.8]
      assert.ok(duty>=lo && duty<=hi,`${name}: limb ${k} holds ${duty.toFixed(2)} of the stride`)
    }
    // Climbing at full speed the feet's early steps leave two pads down
    // for nearly half the stride.
    assert.ok(three/even.length>=.48,`${name}: three or more pads down only ${(three/even.length).toFixed(2)} of the time`)
    assert.equal(two,0,`${name}: fewer than two pads on the wall`)
  }
})

test('the limbs move in a lateral sequence, each hand a third of a stride behind its foot',()=>{
  for(const [name,frames] of Object.entries(runs)) {
    const foot=touchdowns(frames,0), hand=touchdowns(frames,2), right=touchdowns(frames,1)
    const phases=[], opposite=[]
    for(let j=1;j<foot.length;j++) {
      const a=foot[j-1], b=foot[j]
      for(const t of hand) if(t>=a && t<b) phases.push((t-a)/(b-a))
      for(const t of right) if(t>=a && t<b) opposite.push((t-a)/(b-a))
    }
    assert.ok(phases.length>=2,`${name}: too few strides`)
    const mean=xs=>xs.reduce((s,x)=>s+x,0)/xs.length
    assert.ok(mean(phases)>=.25 && mean(phases)<=.36,`${name}: left hand lands ${mean(phases).toFixed(2)} of a stride after the left foot`)
    assert.ok(Math.abs(mean(opposite)-.5)<.04,`${name}: the feet are not half a stride apart (${mean(opposite).toFixed(2)})`)
  }
})

test('a full crawl takes long strides at a strong, unhurried cadence',()=>{
  for(const [name,frames] of Object.entries(runs)) {
    const at=touchdowns(frames,0)
    const period=(at.at(-1)-at[0])/(at.length-1)*tick
    const hz=1/period, speed=steady(frames)[0].want
    assert.ok(hz<=1.6,`${name}: ${hz.toFixed(2)} Hz`)
    assert.ok(speed*period>=.95 && speed*period<=1.4,`${name}: a ${(speed*period).toFixed(2)} m stride`)
  }
  // Pushed hard the crawl gives up some of its hold: the swings snap
  // through quicker than at a slow crawl.
  const slow=crawl([[.5,0,0],[5,0,.75]]), fast=runs.up
  const held=frames=>{ const even=steady(frames); return even.filter(f=>f.pads[2].on).length/even.length }
  assert.ok(held(slow)>held(fast),`slow ${held(slow).toFixed(3)} against full ${held(fast).toFixed(3)}`)
})

test('a swinging pad peels off the brick and arcs, a hand or foot height clear',()=>{
  for(const [name,frames] of Object.entries(runs)) for(let k=0;k<4;k++) {
    let high=0
    for(const f of steady(frames)) if(!f.pads[k].on) high=Math.max(high,local(f,k).h+.33)
    // A hand going across skims lower, arcing up over its shoulder instead.
    const low=(name==='side' || name==='diagonal') && k>=2 ? .05 : .08
    assert.ok(high>=low && high<=.15,`${name}: limb ${k} lifts ${(high*100).toFixed(1)} cm`)
  }
})

test('pad paths are smooth: no pad jerks harder than a few centimetres a tick squared',()=>{
  for(const [name,frames] of Object.entries(runs)) {
    let worst=0
    for(let i=62;i<frames.length;i++) for(let k=0;k<4;k++) {
      const a=frames[i].pads[k].p, b=frames[i-1].pads[k].p, c=frames[i-2].pads[k].p
      worst=Math.max(worst,a.clone().sub(b).sub(b.clone().sub(c)).length())
    }
    // Going across, the hand's arc up over the shoulder adds to its swing.
    assert.ok(worst<=(name==='side' || name==='diagonal' ? .05 : .035),`${name}: a pad accelerates ${(worst*100).toFixed(2)} cm per tick squared`)
  }
})

test('every swing at a steady crawl takes a fifth of a second or more, longer when slow',()=>{
  const swings=frames=>{
    const out=[]
    for(let k=0;k<4;k++) {
      let from=-1
      for(let i=1;i<frames.length;i++) {
        if(frames[i-1].pads[k].on && !frames[i].pads[k].on) from=i
        if(!frames[i-1].pads[k].on && frames[i].pads[k].on && from>=90 && frames[from].want>0) out.push((i-from)*tick)
      }
    }
    return out
  }
  for(const [name,frames] of Object.entries(runs)) {
    const all=swings(frames)
    assert.ok(all.length>4 && Math.min(...all)>=.195,`${name}: a swing of ${Math.min(...all).toFixed(3)} s`)
  }
  const slow=swings(crawl([[.5,0,0],[5,0,.75]]))
  assert.ok(Math.min(...slow)>=.22,`slow: a swing of ${Math.min(...slow).toFixed(3)} s`)
})

test('the body rocks with how hard and which way it crawls, and the hips breathe off the brick',()=>{
  const range=(frames,key)=>{ const xs=steady(frames).map(f=>f[key]); return Math.max(...xs)-Math.min(...xs) }
  const slow=crawl([[.5,0,0],[5,0,.75]])
  assert.ok(range(slow,'sway')<.8*range(runs.up,'sway'),'a slow crawl sways as much as a full one')
  assert.ok(range(slow,'roll')<.8*range(runs.up,'roll'),'a slow crawl rolls as much as a full one')
  assert.ok(range(runs.side,'sway')<.8*range(runs.up,'sway'),'going across sways as much as going up')
  for(const [name,frames] of Object.entries(runs)) for(const f of frames)
    assert.ok(f.off>=-.002 && f.off<=.05,`${name}: the hips stand ${(f.off*100).toFixed(1)} cm off`)
  assert.ok(range(runs.up,'off')>=.004,`up: the hips breathe ${(range(runs.up,'off')*100).toFixed(1)} cm`)
})

test('let go of the stick, no limb sets off on a new step; a short tap ends on four pads',()=>{
  for(const frames of [runs.up,runs.side,crawl([[.5,0,0],[.35,0,1.5],[1.5,0,0]])]) {
    let release=frames.findIndex((f,i)=>i>0 && frames[i-1].want>0 && f.want===0)
    for(let i=release+3;i<frames.length;i++) for(let k=0;k<4;k++)
      assert.ok(!(frames[i-1].pads[k].on && !frames[i].pads[k].on && frames[i].speed>.05),`pad ${k} lifted ${i-release} ticks after the stick let go`)
    assert.ok(frames.at(-1).pads.every(p=>p.on),'not every pad is down after the stop')
  }
})

test('the hips shift their weight toward the pads that hold it',()=>{
  for(const [name,frames] of Object.entries(runs)) {
    const xs=[], ys=[]
    for(const f of steady(frames)) {
      let w=0, x=0
      f.pads.forEach((p,k)=>{ w+=p.load; x+=p.load*local(f,k).u })
      if(w>0) { xs.push(f.sway); ys.push(x/w) }
    }
    const mean=a=>a.reduce((s,v)=>s+v,0)/a.length, mx=mean(xs), my=mean(ys)
    let sxy=0, sxx=0, syy=0
    xs.forEach((x,i)=>{ sxy+=(x-mx)*(ys[i]-my); sxx+=(x-mx)**2; syy+=(ys[i]-my)**2 })
    const r=sxy/Math.sqrt(sxx*syy)
    assert.ok(r>.3,`${name}: sway follows the held pads with r ${r.toFixed(2)}`)
    const sway=Math.max(...xs)-Math.min(...xs)
    assert.ok(sway>=.025 && sway<=.08,`${name}: the hips sway ${(sway*100).toFixed(1)} cm`)
  }
})

test('a held hand stays in its arm\'s reach and a held foot never folds above its hip',()=>{
  for(const [name,frames] of Object.entries(runs)) for(const f of steady(frames)) for(let k=0;k<4;k++) {
    if(!f.pads[k].on) continue
    const {u,w}=local(f,k), [x,y]=GAIT.anchor[k]
    if(k>=2) assert.ok(Math.hypot(u-x,w-y)<=GAIT.reach[k]+.04,`${name}: hand ${k} ${Math.hypot(u-x,w-y).toFixed(2)} m from its shoulder`)
    else assert.ok(w<=y-GAIT.tuck+.03,`${name}: foot ${k} at ${w.toFixed(2)} m, its hip at ${y}`)
  }
})

test('brought to a stop the crawler settles on all four pads, each on the brick',()=>{
  for(const [name,frames] of Object.entries(runs)) {
    const last=frames.at(-1)
    assert.ok(last.pads.every(p=>p.on),`${name}: not every pad is down at rest`)
    for(let k=0;k<4;k++) assert.ok(Math.abs(local(last,k).h+.33)<.005,`${name}: pad ${k} is off the brick`)
    // And stays put: nothing steps once it has settled.
    const rest=frames.slice(-30)
    for(let k=0;k<4;k++) assert.ok(rest[0].pads[k].p.distanceTo(rest.at(-1).pads[k].p)<1e-9,`${name}: pad ${k} moved at rest`)
  }
})
