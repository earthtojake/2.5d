import test from 'node:test'
import assert from 'node:assert/strict'
import {createStreetLife} from '../src/game/street/index.js'
import {streetFigures} from '../src/game/street/figures.js'
import {CALLS} from '../src/game/street/calls.js'
import {cordon,cordoned} from '../src/world/street/cordon.js'

const beat=1/60

// A stand-in for the motor: a body on the street that walks where it is
// told. The street only reads position, velocity, yaw and mode.
function body(){
  return {position:{x:53,y:-19.2,z:-100},velocity:{x:0,y:0,z:0},yaw:0,action:{mode:'ground'}}
}
function walk(m,to,speed,dt=beat){
  const dx=to.x-m.position.x,dz=to.z-m.position.z,d=Math.hypot(dx,dz)
  if(d<.05){m.velocity.x=m.velocity.z=0;return}
  const s=Math.min(speed*dt,d)
  m.position.x+=dx/d*s;m.position.z+=dz/d*s
  m.velocity.x=dx/d*speed;m.velocity.z=dz/d*speed
  m.yaw=Math.atan2(dx,dz)
}

function run(seconds,life,m,plan){
  const news=[]
  let t=0
  for(let i=0;i<seconds/beat;i++){
    t+=beat
    const input=plan(i,life,m)
    life.step(t,beat,m,input,{view:0})
    for(let n;(n=life.poll());)news.push({...n,t})
  }
  return news
}

test('swinging along an avenue, trouble comes up, gets fought and cleared',()=>{
  const ctx={}
  const life=createStreetLife(ctx,{seed:3})
  const m=body()
  const news=run(300,life,m,(i,life,m)=>{
    const inc=life.incident
    if(life.fight){
      // Stand and fight: face the nearest, strike every eighth tick.
      const f=life.fight.foes.filter(f=>f.live).sort((a,b)=>
        Math.hypot(a.position.x-m.position.x,a.position.z-m.position.z)-Math.hypot(b.position.x-m.position.x,b.position.z-m.position.z))[0]
      life.fight.hero.health=100
      if(!f)return {}
      m.yaw=Math.atan2(f.position.x-m.position.x,f.position.z-m.position.z)
      const far=Math.hypot(f.position.x-m.position.x,f.position.z-m.position.z)
      // Close in on foot, zip to anyone far off, and keep striking.
      if(far>2.5)walk(m,f.position,6)
      else m.velocity.x=m.velocity.z=0
      return far>8?{strike:i%30===0}:{attack:i%8===0}
    }
    // A rescue: get to them and hold Web.
    if(life.rescue){walk(m,life.rescue.incident.spot,6);return {web:true}}
    if(inc)walk(m,inc.spot,30)
    else walk(m,{x:53,y:0,z:m.position.z+100},30)
    return {}
  })
  const types=news.map(n=>n.type)
  assert.ok(types.includes('scanner'),types.join(' '))
  assert.ok(types.includes('cleared'),types.join(' '))
  assert.ok(life.cleared>=1)
  // The spot was a real crossing of the grid.
  const said=life.said
  assert.ok(said.length>0)
  assert.ok(said.every((e,i)=>i===0||e.seq>said[i-1].seq),'sound cues only ever count up')
  // And a friend rang about it, once settled in.
  const line=news.find(n=>n.type==='line'&&n.who!=='trapped')
  assert.ok(line,'a call about the first clear')
  assert.ok(line.t>=CALLS.settle)
  assert.notEqual(line.who,'rook')
})

test('traffic keeps off a scene from before it is reached until the one saved has gone',()=>{
  const life=createStreetLife({},{seed:3})
  const m=body()
  let zone=null,closed=0,open=0,won=null,during=0,after=0,gone=null
  let t=0
  for(let i=0;i<400/beat&&gone===null;i++){
    t+=beat
    let input={}
    if(life.fight){
      const f=life.fight.foes.filter(f=>f.live).sort((a,b)=>
        Math.hypot(a.position.x-m.position.x,a.position.z-m.position.z)-Math.hypot(b.position.x-m.position.x,b.position.z-m.position.z))[0]
      life.fight.hero.health=100
      if(f){
        m.yaw=Math.atan2(f.position.x-m.position.x,f.position.z-m.position.z)
        const far=Math.hypot(f.position.x-m.position.x,f.position.z-m.position.z)
        if(far>2.5)walk(m,f.position,6)
        else m.velocity.x=m.velocity.z=0
        input=far>8?{strike:i%30===0}:{attack:i%8===0}
      }
    }else if(life.rescue){walk(m,life.rescue.incident.spot,6);input={web:true}}
    else if(won)m.velocity.x=m.velocity.z=0
    else if(life.incident)walk(m,life.incident.spot,12)
    else walk(m,{x:53,y:0,z:m.position.z+100},30)
    life.step(t,beat,m,input,{view:0})
    for(let n;(n=life.poll());){
      if(n.type==='cleared'&&!won)won=life.scene.zone
    }
    const inc=life.incident
    // Waiting and in sight: once its crew can be heard, the road is shut.
    if(!won&&!life.fight&&!life.rescue&&inc?.close){
      zone??=inc
      if(inc===zone){closed++;if(!cordoned(zone.spot.x,zone.spot.z))open++}
    }
    if(won){
      if(life.scene?.zone===won){during++;assert.ok(cordoned(won.spot.x,won.spot.z),'held while '+(life.victim?.state ?? 'no one')+' is still there')}
      else{gone=t;after=cordon.r>0&&cordoned(won.spot.x,won.spot.z)}
    }
  }
  assert.ok(closed>0,'a scene was heard before it was reached')
  assert.equal(open,0,'and the traffic was off it all that time')
  assert.ok(won,'and it was won')
  assert.ok(during>60,'the thanks played out ('+during+' beats)')
  assert.ok(gone!==null,'the saved person left the picture')
  assert.equal(after,false,'and the junction opened again')
})

test('the same seed and the same play give the same street',()=>{
  const once=()=>{
    const life=createStreetLife({},{seed:9})
    const m=body()
    return JSON.stringify(run(120,life,m,(i,life,m)=>{
      if(life.fight)return {attack:i%7===0,dodge:i%61===0}
      if(life.incident)walk(m,life.incident.spot,30)
      else walk(m,{x:53,y:0,z:m.position.z+100},30)
      return {}
    }).map(n=>[n.type,Math.round(n.t*60)]))
  }
  assert.equal(once(),once())
})

test('on the island trouble starts at its street junctions, and none without any near',()=>{
  // A line of junctions every 80 m up the way the hero goes.
  const junctions=Array.from({length:40},(_,i)=>({x:60,z:i*80}))
  const life=createStreetLife({island:true,junctions},{seed:3})
  const m=body()
  const news=run(60,life,m,(i,life,m)=>{walk(m,{x:53,y:0,z:m.position.z+100},30);return {}})
  const calls=news.filter(n=>n.type==='scanner')
  assert.ok(calls.length>=1,'no incident on the island')
  for(const n of calls)assert.ok(junctions.some(j=>Math.abs(j.x-n.x)<1e-9&&Math.abs(j.z-n.z)<1e-9)||n.x===undefined)
  const empty=createStreetLife({island:true,junctions:[{x:9000,z:9000}]},{seed:3})
  const quiet=run(60,empty,body(),(i,life,m)=>{walk(m,{x:53,y:0,z:m.position.z+100},30);return {}})
  assert.equal(quiet.filter(n=>n.type==='scanner').length,0)
})

test('enemies are drawn as street figures, facing the hero, flat when beaten',()=>{
  const ctx={}
  const life=createStreetLife(ctx,{seed:3})
  streetFigures(ctx,life)
  const m=body()
  run(60,life,m,(i,life,m)=>{
    if(life.fight){life.fight.hero.health=100;return {}}
    if(life.incident)m.position={...life.incident.spot}
    else walk(m,{x:53,y:0,z:m.position.z+100},30)
    return {}
  })
  assert.ok(life.fight,'a fight started')
  const visible=[]
  const camera={position:{x:m.position.x,y:m.position.y+3,z:m.position.z-6}}
  for(const visit of ctx.sidewalkGuests)visit(1,beat,camera,m.position,visible)
  // Every fighter, and the person they were hurting when there is one.
  assert.equal(visible.filter(a=>a.foe).length,life.fight.foes.length)
  assert.equal(visible.length,life.fight.foes.length+(life.victim?1:0))
  for(const a of visible){
    assert.ok(Number.isFinite(a.yaw)&&a.scale>0&&a.dyes.length>0)
    assert.equal(typeof a.afterPose,'function')
  }
})

test('each fight state poses cleanly through the pedestrian renderer',async()=>{
  const {pose}=await import('../src/world/sidewalk/pose.js')
  const ctx={}
  const life=createStreetLife(ctx,{seed:3})
  streetFigures(ctx,life)
  const m=body()
  run(60,life,m,(i,life,m)=>{
    if(life.fight){life.fight.hero.health=100;return {}}
    if(life.incident)m.position={...life.incident.spot}
    else walk(m,{x:53,y:0,z:m.position.z+100},30)
    return {}
  })
  const camera={position:{x:m.position.x,y:m.position.y+3,z:m.position.z-6}}
  for(const state of ['move','windup','recover','flinch','stagger','air','webbed','down']){
    for(const f of life.fight.foes){f.state=state;f.timer=.2;f.struck=1;f.attack??={windup:.5}}
    const visible=[]
    for(const visit of ctx.sidewalkGuests)visit(1,beat,camera,m.position,visible)
    for(const a of visible){
      const buffer=new Float32Array(16*12)
      pose(a,1,buffer,0)
      assert.ok(buffer.every(Number.isFinite),state+' gives a finite pose')
    }
  }
})
