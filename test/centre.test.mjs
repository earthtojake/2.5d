import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {createLens} from '../src/game/camera.js'

const tick=1/60
// A lens over a body running level on the ground, across the view.
function stage({assist=true,mode='ground',speed=7.6}={}){
  const camera=new PerspectiveCamera(50,16/9,.1,4000)
  const position=new Vector3(0,10,0),velocity=new Vector3(speed,0,0)
  const action={mode,age:0,velocity,hand:0,anchor:null,wall:null,support:null,grade:null,
    sample:null,impact:0,tension:0,dive:false,touchdown:Infinity,clearance:10,drop:0,releaseRise:0,
    catchAge:Infinity,catchSpeed:0,ascent:null,hoist:null}
  const motor={position,velocity,action,yaw:0,cast:(a,b)=>a.distanceTo(b)}
  const lens=createLens(camera,motor)
  lens.assist=assist
  lens.reset({yaw:0,pitch:.1,zoom:6.1})
  return {lens,velocity,
    step(look={}){
      position.addScaledVector(velocity,tick)
      lens.look({locked:false,...look})
      lens.update(tick,{x:1,y:0},position)
    }}
}
const run=(s,ticks,look)=>{for(let i=0;i<ticks;i++)s.step(look)}

test('with the assist the view centres behind her on foot',()=>{
  const s=stage()
  // Running across the view, it comes round behind the run: the yaw for a
  // run in +x is -90 degrees, and it gets most of the way there in seconds.
  run(s,60)
  assert(s.lens.yaw<-.3,`after a second the view is at ${s.lens.yaw}`)
  run(s,240)
  assert(Math.abs(s.lens.yaw+Math.PI/2)<.05,`the view settled at ${s.lens.yaw}`)
})

test('without the assist the view stays where it was put on foot',()=>{
  const s=stage({assist:false})
  run(s,300)
  assert.equal(s.lens.yaw,0)
})

test('a drag takes the view back, and keeps it for a moment',()=>{
  const s=stage()
  run(s,120)
  const centred=s.lens.yaw
  assert(centred<-1)
  // Drag it away: the view goes where the hand puts it and stays there
  // while the hand's moment lasts, then centres again once left alone.
  s.step({dx:1})
  const dragged=s.lens.yaw
  run(s,18)
  assert(Math.abs(s.lens.yaw-dragged)<.01,`the view drifted to ${s.lens.yaw}`)
  run(s,300)
  assert(Math.abs(s.lens.yaw+Math.PI/2)<.05,`the view settled at ${s.lens.yaw}`)
})

test('standing still, the view is left alone',()=>{
  const s=stage({speed:0})
  run(s,300)
  assert.equal(s.lens.yaw,0)
})
