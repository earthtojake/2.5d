import test from 'node:test'
import assert from 'node:assert/strict'
import {LOBBY, roomCode, inviteUrl, roomFrom} from '../src/net/room.js'
import {peerColor} from '../src/net/color.js'
import {sanitize, peerState} from '../src/net/state.js'
import {createNet} from '../src/net/net.js'

// A trystero room with no network behind it: the wiring is what is tested.
// The test drives it from the outside with arrive/depart/receive/fail.
function fakeTrystero(existing = []) {
  const joins = []
  return {
    joins,
    joinRoom(config, name) {
      const room = {
        config, name, left: false, handlers:{message:[], join:[], leave:[], error:[]}, sent:[],
        makeAction(namespace) {
          return {
            send: data => { room.sent.push([namespace, data]) },
            onMessage: fn => { room.handlers.message.push(fn); return () => {} }
          }
        },
        onUserJoin(fn, opts) { room.handlers.join.push([fn, opts]); return () => {} },
        onUserLeave(fn) { room.handlers.leave.push(fn); return () => {} },
        onError(fn) { room.handlers.error.push(fn); return () => {} },
        getSelf: async () => ({userId:'self', roomId:name}),
        getUsers: () => Object.fromEntries(existing.map(id => [id, {peerIds:[], roles:[]}])),
        leave: async () => { room.left = true },
        // What the room looks like from the outside, driven by the test.
        arrive: id => room.handlers.join.forEach(([fn]) => fn({userId:id, peerId:'peer-'+id, roles:[]})),
        depart: id => room.handlers.leave.forEach(fn => fn({userId:id, peerId:'peer-'+id})),
        receive: (id, msg) => room.handlers.message.forEach(fn => fn(msg, {userId:id, peerId:'peer-'+id, roles:[]})),
        fail: err => room.handlers.error.forEach(fn => fn(err))
      }
      // A user already in the room when we join arrives by replay.
      if (existing.length) queueMicrotask(() => existing.forEach(id => room.arrive(id)))
      joins.push(room)
      return room
    }
  }
}

// One full state, as a peer's own game builds it for sending.
const at = (x, extra = {}) => ({x, y:2, z:0, yaw:0, vx:x, vy:0, vz:0, speed:x, mode:'air', ...extra})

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

// A net over the fake room, with a clock the test winds by hand.
function wired({existing} = {}) {
  const trystero = fakeTrystero(existing)
  let t = 0
  const seen = {join:[], leave:[], error:[]}
  const net = createNet({
    trystero, config:{appId:'swing-test'}, delay:0,
    now: () => t,
    onJoin: id => seen.join.push(id),
    onLeave: id => seen.leave.push(id),
    onError: e => seen.error.push(e)
  })
  return {net, trystero, seen, clock: ms => { t = ms }}
}

test('net: joining names the room and passes the config through',async()=>{
  const {net, trystero} = wired()
  net.join()
  net.join('ABCD12')
  assert.equal(trystero.joins[0].name, LOBBY)
  assert.equal(trystero.joins[1].name, 'ABCD12')
  assert.deepEqual(trystero.joins[1].config, {appId:'swing-test'})
})

test('net: what one peer sends is what another validates',async()=>{
  const {net, trystero} = wired()
  net.join('R')
  const room = trystero.joins[0]
  const mine = at(7, {yaw:1.5, mode:'swing'})
  net.send(mine)
  assert.deepEqual(room.sent, [['state', {p:[7,2,0], yaw:1.5, v:[7,0,0], speed:7, mode:'swing'}]])
  // The other end runs it through the same validator: nothing is lost.
  assert.deepEqual(sanitize(room.sent[0][1]), mine)
})

test('net: players already in the room arrive when we join',async()=>{
  const {net, seen} = wired({existing:['carol']})
  net.join('R')
  // The room replays who is already there as soon as we listen.
  await new Promise(r => queueMicrotask(r))
  assert.deepEqual(seen.join, ['carol'])
  assert.equal(net.count, 1)
})

test('net: sending before a room exists changes nothing',()=>{
  const {net, trystero} = wired()
  net.send(at(1))
  assert.equal(trystero.joins.length, 0)
})

test('net: a peer’s message becomes a player at a place with a colour',()=>{
  const {net, trystero, clock} = wired()
  net.join('R')
  const room = trystero.joins[0]
  clock(1000)
  room.receive('bob', {p:[5,3,-2], yaw:1, v:[0,0,4], speed:4, mode:'swing'})
  const peers = net.peers(1000)
  assert.equal(peers.length, 1)
  assert.equal(peers[0].id, 'bob')
  assert.equal(peers[0].color, peerColor('bob'))
  assert.deepEqual([peers[0].x, peers[0].y, peers[0].z], [5,3,-2])
  assert.equal(peers[0].mode, 'swing')
})

test('net: a message that is not a state is dropped',()=>{
  const {net, trystero, clock} = wired()
  net.join('R')
  const room = trystero.joins[0]
  clock(1000)
  room.receive('bob', null)
  room.receive('bob', {p:[1,'nope',3], yaw:0})
  room.receive('bob', 'hello')
  assert.equal(net.peers(1000).length, 0)
  assert.equal(net.count, 0)
})

test('net: players come and go with their user events',()=>{
  const {net, trystero, seen} = wired()
  net.join('R')
  const room = trystero.joins[0]
  // A user already in the room arrives by replay when we register.
  assert.deepEqual(seen.join, [])
  room.arrive('alice')
  room.arrive('bob')
  assert.deepEqual(seen.join, ['alice','bob'])
  assert.equal(net.count, 2) // the others; the game counts itself as one more
  room.depart('alice')
  assert.deepEqual(seen.leave, ['alice'])
  assert.equal(net.count, 1)
})

test('net: peers glide between messages instead of stepping',()=>{
  const {net, trystero, clock} = wired()
  net.join('R')
  const room = trystero.joins[0]
  clock(0)
  room.receive('bob', {p:[0,0,0], yaw:0, v:[0,0,0], speed:0, mode:'ground'})
  clock(100)
  room.receive('bob', {p:[10,0,0], yaw:0, v:[0,0,0], speed:0, mode:'ground'})
  clock(50)
  assert.equal(net.peers(50)[0].x, 5)
  // And once the clock is past the last message, it holds the last place.
  clock(400)
  assert.equal(net.peers(400)[0].x, 10)
})

test('net: leaving the room stops the sending',async()=>{
  const {net, trystero} = wired()
  net.join('R')
  const room = trystero.joins[0]
  net.send(at(1))
  assert.equal(room.sent.length, 1)
  await net.leave()
  net.send(at(2))
  assert.equal(room.left, true)
  assert.equal(room.sent.length, 1)
  assert.equal(net.count, 0)
})

test('net: it remembers which room it is in',async()=>{
  const {net} = wired()
  assert.equal(net.where, null)
  net.join('AB12')
  assert.equal(net.where, 'AB12')
  await net.leave()
  assert.equal(net.where, null)
  net.join()                      // the public lobby
  assert.equal(net.where, LOBBY)
})

test('net: a room error reaches the game',()=>{
  const {net, trystero, seen} = wired()
  net.join('R')
  trystero.joins[0].fail({code:'relay-failed', message:'no relay'})
  assert.equal(seen.error.length, 1)
  assert.equal(seen.error[0].code, 'relay-failed')
})
