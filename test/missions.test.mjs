import test from 'node:test'
import assert from 'node:assert/strict'
import { missions } from '../src/game/missions.js'

const swing = {mode:'swing',anchor:{}}
const air = {mode:'air'}
const dive = {...air,dive:true}
const beat = 1/60

test('five seconds of swinging accumulate across releases, excluding ascents',()=>{
  const m = missions()
  m.step({...swing,ascent:true},5)
  m.step({mode:'swing'},5)
  for (let i=0;i<299;i++) {
    if (i===100) m.step(air,beat)
    assert.equal(m.step(swing,beat),false)
  }
  assert.equal(m.step(swing,beat),true)
  assert.equal(m.stage,1)
})

for (const mode of ['land','ground','swim']) {
  test(mode+' interrupts a dive and breaks a chain without losing earlier missions',()=>{
    const m = missions()
    m.step(swing,5)
    m.step(dive,beat)
    m.step({mode},beat)
    assert.equal(m.step(swing,beat),false)
    m.step(dive,beat)
    m.step(air,beat)
    assert.equal(m.step(swing,beat),true)
    const catchLine = ()=>{
      m.step(air,beat)
      return m.step(swing,beat,{x:0,z:0})
    }
    catchLine()
    catchLine()
    m.step({mode},beat)
    assert.equal(catchLine(),false)
    for (let i=0;i<60;i++) m.step(swing,beat)
    assert.equal(m.stage,2)
    assert.equal(catchLine(),false)
    assert.equal(catchLine(),true)
    assert.equal(m.complete,false)
    assert.equal(m.step(air,beat,{x:30,z:40}),true)
    assert.match(m.prompt,/complete/)
    assert.equal(m.done,false)
    assert.equal(m.step(air,4),false)
    assert.equal(m.done,true)
  })
}

test('the final flight measures horizontal displacement from a single release',()=>{
  const m = missions()
  const p = {x:100,y:200,z:50}
  m.step(swing,5,p)
  m.step(dive,beat,p)
  m.step(swing,beat,p)
  for (let i=0;i<3;i++) {
    m.step(air,beat,p)
    m.step(swing,beat,p)
  }
  p.y -= 100
  p.x += 40
  assert.equal(m.step(air,beat,p),false)
  assert.match(m.prompt,/40\/50 m/)
  p.x -= 30
  assert.equal(m.step(air,beat,p),false)
  m.step({mode:'land'},beat,p)
  p.x += 60
  assert.equal(m.step(air,beat,p),false)
  m.step(swing,beat,p)
  p.x += 35
  m.step(air,beat,p)
  m.step(swing,beat,p)
  p.x += 15
  assert.equal(m.step(air,beat,p),false)
  p.x += 35
  assert.equal(m.step(air,beat,p),true)
  assert.equal(m.complete,true)
})
