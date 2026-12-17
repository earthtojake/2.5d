import test from 'node:test'
import assert from 'node:assert/strict'
import {PLACES,settle,doorway,signShows,SIGN} from '../src/game/places.js'
import {INSIDE} from '../src/game/interior.js'

test('five to ten places, each with a proper name, a room and people inside',()=>{
  assert.ok(PLACES.length>=5&&PLACES.length<=10)
  assert.equal(new Set(PLACES.map(p=>p.name)).size,PLACES.length)
  for(const p of PLACES){
    assert.ok(!/^(school|shop|store|building|bank|office)$/i.test(p.name),p.name+' is a generic name')
    const inside=INSIDE[p.id]
    assert.ok(inside,p.id+' has an inside')
    assert.ok(inside.people.length>=1&&inside.things.length>=1,p.id+' has someone to talk to and something to do')
    for(const q of [...inside.people,...inside.things])
      assert.ok(Math.abs(q.at[0])<p.room.w/2&&Math.abs(q.at[1])<p.room.d/2,q.name+' stands inside '+p.id)
  }
  assert.ok(PLACES.find(p=>p.id==='bank').missions.includes('heist'),'the bank is ready for a heist')
})

test('each place takes its own building, the door out on the face toward home',()=>{
  // A grid of 20 m blocks, unrotated, every 40 m.
  const b=[]
  for(let x=-600;x<=600;x+=40)for(let z=-600;z<=600;z+=40)b.push(x,z,10,10,0,30)
  const blocks=new Float32Array(b), home={x:0,z:0}
  const placed=settle(blocks,home)
  assert.equal(new Set(placed.map(p=>p.x+','+p.z)).size,placed.length,'one building each')
  for(const p of placed){
    const d=Math.hypot(p.door.x-p.x,p.door.z-p.z)
    assert.ok(Math.abs(d-11.2)<.01,'door just outside the wall')
    assert.ok(Math.hypot(p.door.x,p.door.z)<Math.hypot(p.x,p.z),'door faces home')
  }
})

test('walking into a door goes in; walking past it or standing still does not',()=>{
  const p={door:{x:0,z:0}}, ground={mode:'ground'}
  // Facing north (+z) means view yaw pi: forward is (0, 1).
  const hero={x:0,z:-2}
  let r=doorway([p],hero,ground,{y:1},Math.PI,0,.2)
  assert.equal(r.place,null); assert.ok(r.held>0)
  r=doorway([p],hero,ground,{y:1},Math.PI,r.held,.2)
  assert.equal(r.place,p)
  assert.equal(doorway([p],hero,ground,{},Math.PI,.3,.2).place,null,'standing still')
  assert.equal(doorway([p],hero,ground,{y:1},0,.3,.2).place,null,'walking away')
  assert.equal(doorway([p],hero,{mode:'air'},{y:1},Math.PI,.3,.2).place,null,'in the air')
})

test('close to a door, Enter goes in from any side, standing still',()=>{
  const place={id:'diner',door:{x:0,z:0}}
  const ground={mode:'ground'}
  assert.equal(doorway([place],{x:5,z:3},ground,{x:0,y:0},0,0,1/60,true).place,place)
  // Too far, or in the air, it does not.
  assert.equal(doorway([place],{x:9,z:0},ground,{x:0,y:0},0,0,1/60,true).place,null)
  assert.equal(doorway([place],{x:1,z:0},{mode:'air'},{x:0,y:0},0,0,1/60,true).place,null)
})

test('a place sign shows close by or when looked at, never from across the city',()=>{
  const mid={x:0,y:0,z:.9}, side={x:.7,y:0,z:.9}, behind={x:0,y:0,z:1.2}
  assert.ok(signShows(10,side),'close by, anywhere in view')
  assert.ok(signShows(SIGN.near-1,side))
  assert.ok(!signShows(SIGN.near+5,side),'off to the side, past the near ring: map only')
  assert.ok(signShows(60,mid),'looked at from down the block')
  assert.ok(!signShows(SIGN.facing+10,mid),'looked at from too far')
  assert.ok(!signShows(200,mid)&&!signShows(300,side),'swinging past from a block away shows nothing')
  assert.ok(!signShows(5,behind),'behind the camera')
})
