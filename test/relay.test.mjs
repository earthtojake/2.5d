import test from 'node:test'
import assert from 'node:assert/strict'
import {heading,distance,line} from '../src/game/street/relay.js'

test('Relay names the way as the maps show it: +z north, -x east',()=>{
  const o={x:0,z:0}
  assert.equal(heading(o,{x:0,z:100}),'north')
  assert.equal(heading(o,{x:-100,z:0}),'east')
  assert.equal(heading(o,{x:100,z:0}),'west')
  assert.equal(heading(o,{x:0,z:-100}),'south')
  assert.equal(heading(o,{x:-70,z:70}),'north-east')
})

test('Relay rounds distances the way a dispatcher would',()=>{
  assert.equal(distance(12),'50 metres')
  assert.equal(distance(338),'350 metres')
  assert.equal(distance(1460),'1.5 kilometres')
})

test('Relay reads a new call with how far and which way, and keeps quiet otherwise',()=>{
  assert.equal(line({type:'scanner',text:'Car crash, driver trapped',spot:{x:-300,z:300}},{x:0,z:0}),
    'Car crash, driver trapped. 400 metres, north-east.')
  assert.equal(line({type:'running'},{x:0,z:0}),'Suspect is on the move. Stay on them.')
  assert.equal(line({type:'hit'},{x:0,z:0}),null)
})
