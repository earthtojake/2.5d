import test from 'node:test'
import assert from 'node:assert/strict'
import {createMotor} from '../src/game/motor.js'

// A narrow top (a railing's cap, a branch, a pipe) is stood on only from
// right over it. Caught by the edge of the body, the hero slips past it to
// the floor below rather than sticking up there at a lean.
const tick=1/60
const STREET=-19.2
// A rail 8 cm wide, a metre tall, running along z.
const rail={tag:'prop',x:0,y:STREET+.5,z:0,w:.08,d:4,h:1}
// A beam made for walking, just as narrow.
const tread={...rail,tag:'tread'}

function drop(shape,x){
  const motor=createMotor({shapes:[shape]})
  motor.reset({x,y:STREET+6,z:0},0)
  for(let i=0;i<120;i++)motor.step(i*tick,tick,{},0,0)
  return motor.position.y
}

test('falling past a rail with the edge of the body lands on the street',()=>{
  assert(drop(rail,.3) < STREET+.1, 'stuck on the rail')
  assert(drop(rail,-.3) < STREET+.1, 'stuck on the rail')
})

test('right over a rail, the hero stands on it',()=>{
  assert(Math.abs(drop(rail,0)-(STREET+1)) < .05)
})

test('a tread made for walking holds the whole width of the body',()=>{
  assert(Math.abs(drop(tread,.3)-(STREET+1)) < .05)
})
