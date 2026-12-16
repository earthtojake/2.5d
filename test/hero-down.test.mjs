import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createMotor} from '../src/game/motor.js'
import {brawl} from '../src/player/brawl.js'
import {still} from '../src/game/play.js'

// Beaten, the hero lies on the street until he gets up, whatever the
// player does: the body says he is down (player/brawl.js) and the game
// stills the input before the motor reads it (game/play.js), as it does
// after a lost fight, when the street has already let the fight go.
const tick=1/60
function body(){
  const root=new T.Group(), bones=[]
  const add=(name,parent,x,y,z)=>{const b=new T.Bone();b.name=name;b.position.set(x,y,z);(parent??root).add(b);bones.push(b);return b}
  const hip=add('hip',null,0,1,0)
  for(const [k,x] of [['_l',.09],['_r',-.09]]){
    const th=add('upperleg'+k,hip,x,0,0),sn=add('lowerleg'+k,th,0,-.45,0);add('foot'+k,sn,0,-.43,0)
  }
  const rest=bones.map(b=>b.quaternion.clone())
  return {root,bones,repose:()=>bones.forEach((b,i)=>b.quaternion.copy(rest[i]))}
}
// Running, jumping, swinging and webbing, all at once, every frame.
const mash=i=>({x:1,y:1,run:true,jump:i%20<10,jumpDown:i%20===0,dive:i%30===0,grip:true,web:true,whip:true})

function lie(seconds,{lock=true}={}){
  const motor=createMotor({shapes:[]})
  motor.reset({x:0,y:0,z:0},0)
  const f=body(), b=brawl(f.root,f.bones)
  for(let i=0;i<60;i++)motor.step(i*tick,tick,{},0,0)
  const from=motor.position.clone()
  b.heard([{type:'beaten',from:'front'}])
  let i=0, high=0
  for(;i<Math.round(seconds/tick);i++){
    f.repose();b.apply(tick)
    const input=lock&&b.downed?still(mash(i)):mash(i)
    motor.step((60+i)*tick,tick,input,0,0)
    high=Math.max(high,motor.position.y-from.y)
  }
  return {moved:Math.hypot(motor.position.x-from.x,motor.position.z-from.z),high,downed:b.downed}
}

test('beaten, the hero lies still for the length of the fall, whatever is pressed',()=>{
  const down=lie(3.25)
  assert.ok(down.downed,'still down')
  assert.ok(down.moved<.05,'moved '+down.moved.toFixed(2)+' m')
  assert.ok(down.high<.05,'rose '+down.high.toFixed(2)+' m')
  // Without the lock the same buttons would have carried him off.
  const loose=lie(3.25,{lock:false})
  assert.ok(loose.moved>1,'unlocked he runs: '+loose.moved.toFixed(2))
})

test('stilling the input keeps the view and the fight buttons',()=>{
  const s=still({x:1,y:-1,jump:true,run:true,grip:true,dx:.3,dy:-.2,locked:true,attack:true,dodge:true})
  for(const k of ['jump','run','grip'])assert.equal(s[k],false,k)
  assert.equal(s.x,0);assert.equal(s.y,0)
  assert.equal(s.dx,.3);assert.equal(s.dy,-.2);assert.equal(s.locked,true)
  assert.equal(s.attack,true);assert.equal(s.dodge,true)
})
