import test from 'node:test'
import assert from 'node:assert/strict'
import {dives} from '../src/game/play.js'

const air={mode:'air',anchor:null,wall:null,clearance:60}
const falling={y:-12}

test('the hero dives on their own: falling free from height with the view turned down',()=>{
  assert.equal(dives(air,falling,{},.6),true)
  assert.equal(dives(air,falling,{},.2),false,'looking ahead: no dive')
  assert.equal(dives(air,{y:3},{},.6),false,'still rising')
  assert.equal(dives({...air,clearance:12},falling,{},.6),false,'too close to the ground')
  assert.equal(dives({...air,mode:'ground'},falling,{},.6),false)
  assert.equal(dives({...air,anchor:{}},falling,{},.6),false,'on a line')
  assert.equal(dives(air,falling,{grip:true},.6),false,'reaching for a swing')
  assert.equal(dives(air,falling,{jump:true},.6),false)
})

test('a dive holds a little past where it starts, so it does not flicker',()=>{
  assert.equal(dives(air,falling,{},.38),false)
  assert.equal(dives(air,falling,{},.38,true),true)
  assert.equal(dives({...air,clearance:20},falling,{},.6,true),true)
  assert.equal(dives({...air,clearance:10},falling,{},.6,true),false)
})
