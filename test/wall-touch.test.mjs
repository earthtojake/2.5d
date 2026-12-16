import test from 'node:test'
import assert from 'node:assert/strict'
import {createMotor,CRAWL} from '../src/game/motor.js'
import {holds,TOUCH} from '../src/game/motion/touch.js'

// Touching a wall in flight is not holding on to it. Each case flies the
// real motor at one tall building on the fixed clock: a face at x = 10, a
// long way each side along z, from the street up to 60.8 m.
const tick=1/60
const tower={tag:'building',grip:true,x:0,y:20.8,z:0,w:20,d:200,h:80}
// The view looks down -z along the face at yaw 0, and straight at it at a
// quarter turn. The stick is read against the view.
const along=0, at=Math.PI/2
function fly({from,velocity,yaw,input={},seconds=1}){
  const motor=createMotor({shapes:[tower]})
  motor.reset(from,yaw)
  motor.velocity.set(...velocity)
  const path=[]
  for(let i=0;i<Math.round(seconds/tick);i++){
    const held=typeof input==='function'?input(i*tick):input
    motor.step(i*tick,tick,held,yaw,0)
    const {x,y,z}=motor.position, v=motor.velocity
    path.push({x,y,z,mode:motor.action.mode,move:motor.action.move,ascent:!!motor.action.ascent,
      speed:Math.hypot(v.x,v.z)})
  }
  return path
}
const crawled=path=>path.some(p=>p.mode==='crawl')
const modes=path=>[...new Set(path.map(p=>p.mode+(p.move?'/'+p.move:'')))].join(' > ')

test('the rule: a glance or a brush is not a hold, a meant approach is',()=>{
  // Square on, any real speed into the face holds; a crawl's worth of
  // drift does not, unless the stick says so.
  assert(holds(6,6,0))
  assert(holds(2,2.2,0))
  assert(!holds(.8,.8,0))
  assert(holds(.8,.8,TOUCH.press))
  // At a glance only the stick held square into the face holds.
  assert(!holds(2,20,0))
  assert(!holds(2,20,.6))
  assert(holds(2,20,.9))
  // Pulled off the face nothing holds, however square.
  assert(!holds(8,8,-.5))
  // Slanting in, the stick at rest holds only near square; between that and
  // a glance the body slides on, unless the stick presses into the face.
  assert(!holds(7.07,10,0))
  assert(holds(7.07,10,TOUCH.press))
  assert(holds(6,6.5,0))
  // Falling past a face with a drift into it is a glance down it. A jump
  // from the street meets the wall on the way down at about its own speed
  // in, and that is still square.
  assert(!holds(2,2,0,10))
  assert(!holds(3,3,.6,25))
  assert(holds(3,3,.9,25))
  assert(holds(6,6,0,8.4))
  // Faster than a ledge would catch, only the stick held square holds.
  assert(!holds(20,20,.6,30))
  assert(holds(20,20,.9,30))
})

test('a glancing touch in a jump runs on along the wall and keeps its speed',()=>{
  // 20 m/s down the avenue, drifting 2 m/s into the face.
  const path=fly({from:[10.6,20,40],velocity:[-2,3,-20],yaw:along})
  assert(!crawled(path),'A glance stuck to the wall: '+modes(path))
  const end=path.at(-1)
  assert(40-end.z>15,`A glance carried only ${(40-end.z).toFixed(1)} m along the face`)
  assert(end.speed>.8*20,`A glance kept only ${end.speed.toFixed(1)} of 20 m/s`)
  // A slower glance is the same: a touch, then on along the wall.
  const slow=fly({from:[10.6,20,40],velocity:[-1.5,3,-8],yaw:along})
  assert(!crawled(slow),'A slow glance stuck to the wall: '+modes(slow))
  assert(40-slow.at(-1).z>6)
})

test('a glance faster than a wall run is only brushed and flies on',()=>{
  const path=fly({from:[10.6,25,60],velocity:[-3,2,-40],yaw:along,seconds:.6})
  assert(!crawled(path),'A fast glance stuck to the wall: '+modes(path))
  assert(path.every(p=>p.mode==='air'),modes(path))
  // The touch takes the 3 m/s into the face and nothing along it: the pace
  // matches the same flight down the open avenue.
  const open=fly({from:[60,25,60],velocity:[0,2,-40],yaw:along,seconds:.6})
  assert(Math.abs(path.at(-1).speed-open.at(-1).speed)<.5,
    `A fast glance kept ${path.at(-1).speed.toFixed(1)} m/s against ${open.at(-1).speed.toFixed(1)} in the open`)
  assert(Math.abs(path.at(-1).z-open.at(-1).z)<.5,'A fast glance fell behind the same flight in the open')
})

test('a glancing touch on a swing keeps swinging past the wall',()=>{
  // The line held, swinging down the face and grazing it.
  const path=fly({from:[10.6,20,40],velocity:[-2,3,-20],yaw:along,input:{grip:true}})
  assert(!crawled(path),'A swing stuck to the wall: '+modes(path))
  assert(path.at(-1).mode==='swing',modes(path))
  assert(40-path.at(-1).z>15,`The swing carried only ${(40-path.at(-1).z).toFixed(1)} m past the wall`)
})

test('dropping past a wall slides down it rather than catching',()=>{
  // Straight down beside the face with a hand's drift into it.
  const path=fly({from:[10.5,20,0],velocity:[-.6,0,0],yaw:at,seconds:2})
  assert(!crawled(path),'A drop past the wall stuck to it: '+modes(path))
  assert(path.at(-1).y<-18,'The drop never reached the street')
})

test('falling past a face with a drift into it slides down, not sticks',()=>{
  // Off a roof or out of a swing, falling fast beside a facade and edging
  // in, the stick at rest. The body meets the wall far off square and goes
  // on down it to the street.
  for(const drift of [2,3,5]){
    const path=fly({from:[10.8,40,0],velocity:[-drift,-25,0],yaw:at,seconds:1.5})
    assert(Math.min(...path.map(p=>p.x))<10.4,'The fall never met the wall')
    assert(!crawled(path),`A fall at 25 m/s drifting ${drift} m/s in stuck to the wall: `+modes(path))
    assert(path.at(-1).y<-18,`The fall drifting ${drift} m/s in never reached the street`)
  }
  // Slower, the same: a drop past the face, not a catch.
  const slow=fly({from:[10.8,40,0],velocity:[-2,-10,0],yaw:at,seconds:1.5})
  assert(Math.min(...slow.map(p=>p.x))<10.4,'The slower fall never met the wall')
  assert(!crawled(slow),'A fall at 10 m/s stuck to the wall: '+modes(slow))
  assert(slow.at(-1).y<10,`The slower fall stopped at ${slow.at(-1).y.toFixed(1)} m`)
  // The stick held square into the face still takes it, fall or no fall.
  const grab=fly({from:[10.8,40,0],velocity:[-3,-25,0],yaw:at,input:{y:1},seconds:1.5})
  assert(crawled(grab),'A fall with the stick held into the wall did not take it: '+modes(grab))
})

test('the drop after a released swing meets the face and goes on',()=>{
  // Let go of the line on a downward arc that carries into the face, the
  // stick at rest: a shallow one with pace along the wall, a steep one with
  // little. Each runs on along the face or keeps falling; neither stops dead.
  for(const velocity of [[-4,-18,-6],[-4,-18,-3]]){
    const path=fly({from:[10.8,40,20],velocity,yaw:along,seconds:1.5})
    assert(Math.min(...path.map(p=>p.x))<10.4,'The drop never met the wall')
    assert(!crawled(path),`The drop after a release at ${velocity} stuck to the wall: `+modes(path))
    const end=path.at(-1)
    assert(20-end.z>5||end.y<20,`The drop at ${velocity} stopped at z ${end.z.toFixed(1)}, y ${end.y.toFixed(1)}: `+modes(path))
  }
})

test('a slanting jump with the stick at rest slides on along the face',()=>{
  // 10 m/s at 45 degrees to the face: no glance, but not meant either.
  const path=fly({from:[13,20,3],velocity:[-7.07,2,-7.07],yaw:at})
  assert(Math.min(...path.map(p=>p.x))<10.4,'The jump never met the wall')
  assert(!crawled(path),'A 45 degree jump stuck to the wall: '+modes(path))
  assert(3-path.at(-1).z>4,`The slanting jump carried only ${(3-path.at(-1).z).toFixed(1)} m along the face`)
  // The stick pushed toward the wall asks for it, and the hands take it.
  const pressed=fly({from:[13,20,3],velocity:[-7.07,2,-7.07],yaw:at,input:{y:1}})
  assert(crawled(pressed),'A 45 degree jump with the stick in did not take the wall: '+modes(pressed))
})

test('a head-on approach still takes the wall and climbs',()=>{
  // A jump straight at the face, the stick at rest: the hands take it.
  const slow=fly({from:[13,20,0],velocity:[-6,2,0],yaw:at})
  assert(crawled(slow),'A head-on jump did not take the wall: '+modes(slow))
  // Held into it from the start, it climbs on up the face.
  const up=fly({from:[13,20,0],velocity:[-6,2,0],yaw:at,input:{y:1},seconds:1.5})
  const caught=up.findIndex(p=>p.mode==='crawl')
  assert(caught>=0,'A head-on jump with the stick in did not take the wall: '+modes(up))
  // At most the crawl's full speed, less the shove off the planted limbs.
  const held=(up.length-1-caught)*tick, ramp=CRAWL.speed/CRAWL.push
  const most=CRAWL.speed*(held-ramp/2)
  assert(up.at(-1).y>up[caught].y+.9*most,`The crawl climbed only ${(up.at(-1).y-up[caught].y).toFixed(2)} m of ${most.toFixed(2)}`)
  // A slanting approach well short of a glance is still meant.
  const slant=fly({from:[13,20,3],velocity:[-6,2,-2.5],yaw:at})
  assert(crawled(slant),'A slanting jump did not take the wall: '+modes(slant))
  // At a glance the stick held square into the face asks for the hold.
  const pressed=fly({from:[10.6,20,40],velocity:[-2,3,-12],yaw:along,input:{x:-1,y:.2}})
  assert(crawled(pressed),'A glance with the stick held into the wall did not take it: '+modes(pressed))
  // Pulled off the face as it meets it, the same jump does not stick.
  const away=fly({from:[10.6,20,0],velocity:[-6,2,0],yaw:at,input:{y:-1}})
  assert(Math.min(...away.map(p=>p.x))<10.36,'The jump pulling away never met the wall')
  assert(!crawled(away),'A jump pulling away stuck to the wall: '+modes(away))
})

test('a fast square approach runs up the face on its speed before it holds',()=>{
  const path=fly({from:[16,20,0],velocity:[-20,2,0],yaw:at})
  const hit=path.findIndex(p=>p.x<10.4)
  assert(hit>=0,'Never reached the wall')
  const caught=path.findIndex(p=>p.mode==='crawl')
  assert(caught<0||caught>hit+20,'A fast square approach stuck at once: '+modes(path))
  assert(Math.max(...path.map(p=>p.y))>path[hit].y+3,'A fast square approach did not run up the face')
})

test('holding the line into a wall still grabs it and runs up',()=>{
  const path=fly({from:[16,20,0],velocity:[-20,2,0],yaw:at,input:{grip:true,y:1}})
  assert(!crawled(path),'The held line stuck and bounced off the wall: '+modes(path))
  assert(path.some(p=>p.ascent),'The held line did not take the wall: '+modes(path))
  assert(path.at(-1).y>path[0].y+10,`The held line rose only ${(path.at(-1).y-path[0].y).toFixed(1)} m up the face`)
  assert(path.at(-1).x<10.6,'The held line came away from the face')
})
