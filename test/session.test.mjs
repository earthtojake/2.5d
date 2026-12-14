import test from 'node:test'
import assert from 'node:assert/strict'
import {createSession} from '../src/net/session.js'

// The parts of the game a session reads: the motor's place, heading,
// motion and mode, exactly as play.js exposes them.
function fakeGame({mode = 'ground', x = 0, runSpeed = 4, v = 3} = {}) {
  return {
    motor: {
      position: {x, y: 10, z: -x},
      yaw: 1.25,
      velocity: {x: v, y: 0, z: 0, length: () => v},
      runSpeed,
      action: {mode}
    }
  }
}

// A net that records sends and hands back whatever the test wants to see.
function fakeNet(people = []) {
  return {
    sent: [],
    send(state) { this.sent.push(state) },
    peers() { return people }
  }
}

// A rig as the game builds one per remote player.
function fakeRig() {
  return {
    stepped: [], disposed: false,
    step(peer) { this.stepped.push(peer) },
    dispose() { this.disposed = true }
  }
}

function wired({people = [], interval = 80} = {}) {
  const net = fakeNet(people)
  const made = []
  let t = 0
  const session = createSession({
    net, interval,
    now: () => t,
    makeRig: id => { const rig = fakeRig(); rig.id = id; made.push(rig); return rig }
  })
  return {session, net, made, clock: ms => { t = ms }}
}

test('session: my place goes out a dozen times a second',()=>{
  const {session, net, clock} = wired()
  clock(0)
  assert.equal(session.send(fakeGame({x:5})), true)
  assert.equal(session.send(fakeGame({x:6})), false, 'sent twice in 80ms')
  clock(80)
  assert.equal(session.send(fakeGame({x:7})), true)
  assert.equal(net.sent.length, 2)
  assert.deepEqual(net.sent[0],
    {x:5, y:10, z:-5, yaw:1.25, vx:3, vy:0, vz:0, speed:4, mode:'ground'})
})

test('session: a swinging peer sends its swing speed, not its run speed',()=>{
  const {session, net, clock} = wired()
  clock(0)
  session.send(fakeGame({mode:'swing'}))
  assert.equal(net.sent[0].speed, 3, 'velocity length in the air')
  assert.equal(net.sent[0].mode, 'swing')
})

test('session: a new peer gets one rig, placed where it says',()=>{
  const peer = {id:'bob', color:'#fff', x:1, y:2, z:3, yaw:0, mode:'air', speed:5, vx:0, vy:0, vz:0}
  const {session, made} = wired({people:[peer]})
  const dots = session.paint(fakeGame())
  assert.equal(made.length, 1)
  assert.equal(made[0].id, 'bob')
  assert.equal(made[0].stepped.length, 1)
  assert.equal(made[0].stepped[0], peer)
  // Painting again reuses the rig: one body per player, not one per frame.
  session.paint(fakeGame())
  assert.equal(made.length, 1)
  assert.equal(made[0].stepped.length, 2)
  // And the dots for the map carry the place and the colour.
  assert.deepEqual(dots, [{x:1, y:2, z:3, color:'#fff'}])
})

test('session: a peer that leaves gives up its rig',()=>{
  const people = [{id:'bob', color:'#fff', x:1, y:2, z:3, yaw:0, mode:'air', speed:5, vx:0, vy:0, vz:0}]
  const {session, made} = wired({people})
  session.paint(fakeGame())
  assert.equal(session.size, 1)
  people.length = 0          // bob left the room
  session.paint(fakeGame())
  assert.equal(session.size, 0)
  assert.ok(made[0].disposed)
})

test('session: nothing painted, nothing kept',()=>{
  const {session, made} = wired()
  assert.deepEqual(session.paint(fakeGame()), [])
  assert.equal(made.length, 0)
  assert.equal(session.size, 0)
})
