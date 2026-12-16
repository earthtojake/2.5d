import test from 'node:test'
import assert from 'node:assert/strict'
import {createStreet,STREET,KINDS} from '../src/game/street/incidents.js'
import {createCalls,CALLS} from '../src/game/street/calls.js'

const dt=1/60

// Swing along at 30 m/s for `seconds`, reporting what the street did.
function travel(street,seconds,{busy=()=>false,at={x:0,z:0}}={}){
  const log=[]
  for(let i=0;i<seconds/dt;i++){
    const hero={x:at.x,y:0,z:at.z+i*dt*30,heading:{x:0,z:1},moved:30*dt}
    for(const e of street.step(dt,hero,{busy:busy(i)}))log.push({...e,time:i*dt})
  }
  return log
}

test('trouble turns up every few hundred metres of travel',()=>{
  const street=createStreet({seed:2})
  const log=travel(street,30)
  const first=log.find(e=>e.type==='scanner')
  assert.ok(first,'an incident comes up')
  assert.ok(first.time*30>=STREET.first-1,'after '+Math.round(first.time*30)+' m')
  assert.ok(KINDS.some(k=>k===first.incident.kind))
  assert.ok(first.incident.spot.z>first.time*30,'ahead of the hero')
})

test('nothing turns up during a fight or a race',()=>{
  const street=createStreet({seed:2})
  assert.equal(travel(street,60,{busy:()=>true}).filter(e=>e.type==='scanner').length,0)
})

test('ignored, a zone ends on its own',()=>{
  const street=createStreet({seed:3})
  // Swing far away from it for eight minutes.
  const log=[]
  for(let i=0;i<480/dt;i++){
    const hero={x:-5000-i,y:0,z:0,heading:{x:-1,z:0},moved:30*dt}
    for(const e of street.step(dt,hero,{place:()=>({x:1000,y:0,z:0})}))log.push(e.type)
  }
  assert.ok(log.filter(t=>t==='scanner').length>=1)
  assert.ok(log.includes('escaped'))
})

test('reaching it starts the fight; winning clears it and counts',()=>{
  const street=createStreet({seed:4})
  // Swing until the scanner calls, then go there.
  for(let i=0;!street.incident&&i<3600;i++)street.step(dt,{x:0,y:0,z:i*.5,heading:{x:1,z:0},moved:.5})
  const {incident}=street
  assert.ok(incident)
  const arrive=street.step(dt,{...incident.spot,moved:0})
  assert.equal(arrive[0].type,'arrive')
  street.heard({type:'hit',combo:16})
  let done=street.settle('won')
  if(done[0].type==='wave')done=street.settle('won')
  assert.equal(done[0].type,'cleared')
  assert.equal(street.cleared,1)
  assert.equal(street.incident,null)
})

test('harder kinds only turn up later, and a menace comes now and then',()=>{
  const street=createStreet({seed:5})
  street.cleared=0
  const seen=new Set()
  for(let n=0;n<40;n++){
    travel(street,40)
    if(street.incident){seen.add(street.incident.kind.id);street.step(dt,{...street.incident.spot,moved:0});street.settle('failed');street.step(30,{x:0,z:0,moved:0})}
  }
  for(const id of seen)assert.ok(KINDS.find(k=>k.id===id).level===0,'only early kinds before anything is cleared: '+id)
  street.cleared=10
  const later=new Set()
  for(let n=0;n<40;n++){
    travel(street,40)
    if(street.incident){later.add(street.incident.kind.id);street.step(dt,{...street.incident.spot,moved:0});street.settle('failed');street.step(30,{x:0,z:0,moved:0})}
  }
  assert.ok(later.has('menace'),[...later].join(' '))
  assert.ok(later.size>seen.size)
})

// ---- calls ----

function run(calls,seconds,state=()=>({}),from=0){
  const log=[]
  for(let i=0;i<seconds/dt;i++){
    for(const e of calls.step(dt,{hero:'rook',...state(i*dt+from)}))log.push({...e,time:i*dt+from})
  }
  return log
}

test('no call in the first minutes of play, then one with a reason',()=>{
  const calls=createCalls()
  run(calls,CALLS.settle-60)
  calls.want('firstClear')
  const early=run(calls,59,()=>({}),CALLS.settle-60)
  assert.ok(!early.some(e=>e.type==='ring'),'not too early')
  const later=run(calls,10,()=>({}),CALLS.settle)
  const ring=later.find(e=>e.type==='ring')
  assert.ok(ring,'rings once settled')
  assert.notEqual(ring.call.caller,'rook','never the hero calling themself')
  assert.ok(later.some(e=>e.type==='line'))
})

test('calls never come during a fight or a dive',()=>{
  const calls=createCalls()
  calls.want('milestone')
  const log=run(calls,CALLS.settle+60,t=>({busy:t>CALLS.settle-5,diving:false}))
  assert.ok(!log.some(e=>e.type==='ring'))
  const dive=createCalls()
  dive.want('milestone')
  assert.ok(!run(dive,CALLS.settle+60,()=>({diving:true})).some(e=>e.type==='ring'))
})

test('calls are spaced out, and a stale reason is dropped',()=>{
  const calls=createCalls()
  run(calls,CALLS.settle)
  calls.want('firstClear')
  const one=run(calls,30,()=>({}),CALLS.settle)
  assert.equal(one.filter(e=>e.type==='ring').length,1)
  calls.want('milestone')
  const soon=run(calls,CALLS.gap-60,()=>({}),CALLS.settle+30)
  assert.equal(soon.filter(e=>e.type==='ring').length,0,'not before the gap')
  // By the time the gap is over the reason is too old to bother with.
  const after=run(calls,120,()=>({}),CALLS.settle+CALLS.gap)
  assert.equal(after.filter(e=>e.type==='ring').length,0,'dropped, not saved up')
})

test('a warning can come sooner than a chat',()=>{
  const calls=createCalls()
  run(calls,CALLS.settle)
  calls.want('firstClear')
  run(calls,20,()=>({}),CALLS.settle)
  calls.want('menaceNear')
  const log=run(calls,CALLS.urgentGap+10,()=>({}),CALLS.settle+20)
  assert.equal(log.filter(e=>e.type==='ring').length,1)
})

test('a call cut off by a fight rings back after it',()=>{
  const calls=createCalls()
  run(calls,CALLS.settle)
  calls.want('firstClear')
  const log=run(calls,40,t=>({busy:t>CALLS.settle+1&&t<CALLS.settle+10}),CALLS.settle)
  assert.ok(log.some(e=>e.type==='hangup'))
  assert.ok(log.some(e=>e.type==='ringback'))
  assert.ok(log.some(e=>e.type==='end'))
})

test('a one-time reason is only ever used once',()=>{
  const calls=createCalls()
  run(calls,CALLS.settle)
  assert.ok(calls.want('firstClear'))
  run(calls,30,()=>({}),CALLS.settle)
  assert.equal(calls.want('firstClear'),false)
})

test('several conflict zones wait at once, apart; the nearest is the one pointed to',()=>{
  const street=createStreet({seed:6})
  let i=0
  for(;street.zones.length<STREET.zones&&i<60*600;i++)
    street.step(dt,{x:0,y:0,z:i*.5,heading:{x:1,z:0},moved:.5})
  assert.equal(street.zones.length,STREET.zones,'it fills up')
  for(const a of street.zones)for(const b of street.zones)
    if(a!==b)assert.ok(Math.hypot(a.spot.x-b.spot.x,a.spot.z-b.spot.z)>=STREET.apart)
  // No more than the cap, however far one travels.
  for(let j=0;j<60*30;j++)street.step(dt,{x:0,y:0,z:(i+j)*.5,heading:{x:1,z:0},moved:.5})
  assert.ok(street.zones.length<=STREET.zones)
  // Standing at one picks that one out.
  const far=street.zones.at(-1)
  street.step(dt,{x:far.spot.x+30,y:0,z:far.spot.z,moved:0})
  assert.equal(street.incident,far)
  // Reaching it engages it alone; the others keep waiting.
  const arrive=street.step(dt,{...far.spot,moved:0})
  assert.equal(arrive[0].type,'arrive')
  assert.equal(street.engaged,far)
  assert.equal(street.zones.length,STREET.zones-1)
})
