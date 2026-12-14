import test from 'node:test'
import assert from 'node:assert/strict'
import {LOBBY, roomCode, inviteUrl, roomFrom} from '../src/net/room.js'
import {peerColor} from '../src/net/color.js'
import {sanitize, peerState} from '../src/net/state.js'

test('room: the public lobby has one name every client shares',()=>{
  assert.equal(typeof LOBBY,'string')
  assert.ok(LOBBY.length > 0)
})

test('room: a code normalizes to what the invite link carries',()=>{
  assert.equal(roomCode('  ab-cd 12 '),'ABCD12')
  assert.equal(roomCode('party!'),'PARTY')
  assert.equal(roomCode('!!'),'')
  assert.equal(roomCode(''), '')
  assert.equal(roomCode(null),'')
  // Long enough for friends, short enough to read aloud.
  assert.ok(roomCode('abcdefghij').length <= 12)
})

test('room: the invite link carries the code and replaces an old one',()=>{
  assert.match(inviteUrl('AB12','https://example.com/play'),/room=AB12/)
  assert.match(inviteUrl('NEW9','https://example.com/play?room=OLD1'),/room=NEW9/)
  assert.doesNotMatch(inviteUrl('NEW9','https://example.com/play?room=OLD1'),/OLD1/)
  assert.doesNotMatch(inviteUrl('','https://example.com/play?room=OLD1'),/room=/)
  // Reading back what a shared link carries.
  assert.equal(roomFrom('https://example.com/play?room=AB12'),'AB12')
  assert.equal(roomFrom('https://example.com/play'),null)
  assert.equal(roomFrom('https://example.com/play?room='),null)
})

test('color: every player gets one stable colour from their id',()=>{
  const ids=['alice','bob','carol','dave','erin','frank','grace','heidi']
  const colors=ids.map(peerColor)
  for(const c of colors)assert.match(c,/^hsl\(|^#/)
  // The same id always draws the same dot.
  assert.deepEqual(ids.map(peerColor),colors)
  // And a room of people is not all one colour.
  assert.ok(new Set(colors).size > 1)
})

test('state: a message from a peer is validated before it is used',()=>{
  assert.deepEqual(sanitize({p:[1,2,3],yaw:.5,v:[4,0,0],speed:5,mode:'swing'}),
    {x:1,y:2,z:3,yaw:.5,vx:4,vy:0,vz:0,speed:5,mode:'swing'})
  assert.equal(sanitize(null),null)
  assert.equal(sanitize({}),null)
  assert.equal(sanitize({p:[1,'x',3]}),null)
  assert.equal(sanitize({p:[1,2,3],yaw:NaN}),null)
  // An unknown mode falls back to plain air rather than breaking the rig.
  assert.equal(sanitize({p:[1,2,3],yaw:0,v:[0,0,0],speed:0,mode:42}).mode,'air')
  assert.equal(sanitize({p:[1,2,3],yaw:0,v:[0,0,0],speed:0}).mode,'air')
  // Absurd values are clamped, not trusted.
  const wild=sanitize({p:[1e12,2,3],yaw:0,v:[1e6,0,0],speed:1e6,mode:'air'})
  assert.ok(Math.abs(wild.x) <= 1e5)
  assert.ok(Math.abs(wild.vx) <= 100)
  assert.ok(wild.speed <= 100)
})

test('state: a peer samples still, between and past its messages',()=>{
  const s=peerState({delay:0})
  assert.equal(s.sample(0),null)
  s.push({x:0,y:0,z:0,yaw:0,vx:0,vy:0,vz:0,speed:0,mode:'ground'},0)
  s.push({x:10,y:0,z:0,yaw:0,vx:0,vy:0,vz:0,speed:10,mode:'air'},100)
  // Halfway between the two: the middle.
  const mid=s.sample(50)
  assert.equal(mid.x,5)
  assert.equal(mid.mode,'ground')
  assert.equal(mid.speed,5)
  // Past the last message: it stays where the peer was last seen.
  assert.equal(s.sample(500).x,10)
  assert.equal(s.sample(500).mode,'air')
})

test('state: yaw takes the short way round',()=>{
  const s=peerState({delay:0})
  s.push({x:0,y:0,z:0,yaw:350*Math.PI/180,vx:0,vy:0,vz:0,speed:0,mode:'ground'},0)
  s.push({x:0,y:0,z:0,yaw:10*Math.PI/180,vx:0,vy:0,vz:0,speed:0,mode:'ground'},100)
  const mid=s.sample(50)
  // 0 degrees, not the 180 degree way round through 180.
  assert.ok(Math.abs(mid.yaw) < Math.PI/180 || Math.abs(mid.yaw-2*Math.PI) < Math.PI/180)
})

test('state: the delay renders a peer slightly in the past',()=>{
  const s=peerState({delay:120})
  s.push({x:0,y:0,z:0,yaw:0,vx:0,vy:0,vz:0,speed:0,mode:'ground'},0)
  s.push({x:10,y:0,z:0,yaw:0,vx:0,vy:0,vz:0,speed:0,mode:'ground'},100)
  // At t=170 the render clock is at 50: the same middle as an undelayed sample.
  assert.equal(s.sample(170).x,5)
  // Before the first message has had time to arrive, there is nothing.
  assert.equal(s.sample(60),null)
})
