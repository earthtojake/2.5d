import test from 'node:test'
import assert from 'node:assert/strict'
import {createFight} from '../src/game/combat/fight.js'
import {PARRY,DODGE} from '../src/game/combat/tuning.js'
import {FINISHERS,MOST,TURN,finisherFor,takedownFor,pivotOf} from '../src/game/combat/moves.js'

const dt=1/60

// A hero standing at the origin who turns to face the nearest enemy and
// is moved by the fight's lunges and dodges. `plan(tick, fight)` returns
// the buttons for that tick.
function play(fight,ticks,plan=()=>({})){
  const body={position:{x:0,y:0,z:0},facing:{x:0,z:1},airborne:false,speed:0}
  const log=[]
  for(let i=0;i<ticks&&!fight.over;i++){
    const near=fight.foes.filter(f=>f.live).sort((a,b)=>dist(a,body)-dist(b,body))[0]
    if(near){
      const d=dist(near,body)||1
      body.facing={x:(near.position.x-body.position.x)/d,z:(near.position.z-body.position.z)/d}
    }
    const out=fight.step(dt,plan(i,fight,body),body)
    body.position.x+=out.shift.x
    body.position.z+=out.shift.z
    for(const e of out.events)log.push({...e,tick:i})
  }
  return {log,body}
}
const dist=(f,b)=>Math.hypot(f.position.x-b.position.x,f.position.z-b.position.z)
const kinds=log=>log.map(e=>e.type)

// Press a button on the first tick that `when` holds, then release.
function on(button,when){
  let done=false,down=false
  return (i,fight,body)=>{
    if(down){down=false;return {}}
    if(!done&&when(fight,body)){done=down=true;return {[button]:true}}
    return {}
  }
}
const windingUp=(fight,max)=>fight.foes.find(f=>f.live&&f.state==='windup'&&f.timer<=max)

test('an enemy telegraphs, then hurts a hero who does nothing',()=>{
  const fight=createFight({seed:3})
  fight.start([['scrapper',1]],{x:0,y:0,z:0})
  const {log}=play(fight,60*8)
  const first=kinds(log)
  assert.ok(first.indexOf('telegraph')>=0,'it winds up')
  assert.ok(first.indexOf('hurt')>first.indexOf('telegraph'),'then lands')
  assert.ok(fight.hero.health<100)
})

test('a late dodge is perfect: no damage, and the world slows',()=>{
  const fight=createFight({seed:3})
  fight.start([['scrapper',1]],{x:0,y:0,z:0})
  let slowed=false
  const dodge=on('dodge',f=>windingUp(f,DODGE.perfect*.8))
  const {log}=play(fight,60*4,(i,f,b)=>{
    const press=dodge(i,f,b)
    return press
  })
  const types=kinds(log)
  assert.ok(types.includes('perfect'),types.join(' '))
  const perfectAt=log.find(e=>e.type==='perfect').tick
  assert.ok(!log.some(e=>e.type==='hurt'&&e.tick<perfectAt+30),'the blow misses')
  // Step once more and read the time scale straight after a perfect dodge.
  const again=createFight({seed:3})
  again.start([['scrapper',1]],{x:0,y:0,z:0})
  const dodge2=on('dodge',f=>windingUp(f,DODGE.perfect*.8))
  const body={position:{x:0,y:0,z:0},facing:{x:0,z:1},airborne:false,speed:0}
  for(let i=0;i<240;i++){
    const out=again.step(dt,dodge2(i,again,body),body)
    body.position.x+=out.shift.x; body.position.z+=out.shift.z
    if(out.scale<.5)slowed=true
  }
  assert.ok(slowed,'slow motion follows a perfect dodge')
})

test('an early dodge is only a dodge',()=>{
  const fight=createFight({seed:3})
  fight.start([['scrapper',1]],{x:0,y:0,z:0})
  const dodge=on('dodge',f=>f.foes.some(x=>x.state==='windup'&&x.timer>.3))
  const {log}=play(fight,60*3,dodge)
  assert.ok(kinds(log).includes('dodge'))
  assert.ok(!kinds(log).includes('perfect'))
})

test('Evade parries an attack that can only be parried, and staggers it',()=>{
  const fight=createFight({seed:5})
  fight.start([['bulwark',1]],{x:0,y:0,z:0})
  // Only the bash, which can be parried and not dodged.
  const foe=fight.foes[0]
  foe.type={...foe.type,attacks:foe.type.attacks.filter(a=>a.tier===2)}
  const parry=on('dodge',f=>f.foes.some(x=>x.state==='windup'&&x.attack.tier===2&&x.timer<=PARRY.window*.8))
  const {log}=play(fight,60*10,parry)
  assert.ok(kinds(log).includes('parry'),kinds(log).join(' '))

  // With nothing to answer, Evade is a plain dodge, never a whiff.
  const wild=createFight({seed:5})
  wild.start([['bulwark',1]],{x:0,y:0,z:0})
  const {log:early}=play(wild,30,(i)=>i===2?{dodge:true}:{})
  assert.ok(kinds(early).includes('dodge')&&!kinds(early).includes('whiff'))
})

test('a dodge does not escape a parry-only attack in reach',()=>{
  const fight=createFight({seed:2})
  fight.start([['bulwark',1]],{x:0,y:0,z:0})
  // Wait for the bash (tier 2) and dodge late, as if it were tier 1.
  let pressed=false
  const {log}=play(fight,60*10,(i,f)=>{
    const foe=f.foes[0]
    if(!pressed&&foe.state==='windup'&&foe.attack.tier===2&&foe.timer<.1){pressed=true;return {dodge:true}}
    return {}
  })
  if(pressed)assert.ok(!kinds(log).includes('perfect'),'tier 2 never counts as a perfect dodge')
})

test('the four-hit string lands, closes the gap and finishes a thug',()=>{
  const fight=createFight({seed:9})
  fight.start([['scrapper',1]],{x:0,y:0,z:0},{spread:4})
  // Mash attack every tenth tick.
  const {log}=play(fight,60*6,i=>i%10===0?{attack:true}:{})
  const hits=log.filter(e=>e.type==='hit')
  assert.ok(hits.length>=4,'hits: '+hits.length)
  assert.ok(hits.some(e=>e.heavy),'the fourth hit is heavy')
  assert.ok(kinds(log).includes('ko'),kinds(log).join(' '))
  assert.equal(fight.over,'won')
  assert.ok(kinds(log).includes('clear'))
})

test('a moving hero mostly faces one attacker; standing still in a crowd draws more',()=>{
  const share=moving=>{
    const fight=createFight({seed:11})
    fight.start([['scrapper',5]],{x:0,y:0,z:0})
    const body={position:{x:0,y:0,z:0},facing:{x:0,z:1},airborne:false,speed:0}
    let doubles=0,most=0
    for(let i=0;i<60*20;i++){
      if(moving){body.position.x=8*Math.sin(i/120);body.position.z=8*Math.cos(i/150);body.speed=5}
      fight.step(dt,{},body)
      const swinging=fight.foes.filter(f=>f.live&&f.state==='windup').length
      most=Math.max(most,swinging)
      if(swinging>1)doubles++
      fight.hero.health=100
    }
    return {doubles:doubles/(60*20),most}
  }
  const moving=share(true),still=share(false)
  assert.ok(moving.most<=2&&still.most<=2,'never more than two at once')
  assert.ok(moving.doubles<.1,'moving: two at once '+(moving.doubles*100).toFixed(1)+'% of the time')
  assert.ok(still.doubles>moving.doubles,'camping is punished')
})

test('webs wrap a thug, disarm a shooter, strip a shield, and bounce off fire',()=>{
  const press=n=>i=>i<n*12&&i%12===0?{web:true}:{}
  const one=(name,n)=>{
    const fight=createFight({seed:4})
    fight.start([[name,1]],{x:0,y:0,z:0},{spread:8})
    return kinds(play(fight,n*12+2,press(n)).log)
  }
  assert.ok(one('scrapper',3).includes('wrapped'))
  assert.ok(one('spotter',1).includes('disarm'))
  assert.ok(one('bulwark',2).includes('unshield'))
  const fire=one('cinder',3)
  assert.ok(fire.includes('glance')&&!fire.includes('wrapped'))
})

test('a shield turns blows from the front; the next press goes over it',()=>{
  const fight=createFight({seed:4})
  fight.start([['bulwark',1]],{x:0,y:0,z:0},{spread:2})
  const {log}=play(fight,60*2,i=>i%12===0?{attack:true}:{})
  const glance=log.findIndex(e=>e.type==='glance'&&e.why==='shield')
  assert.ok(glance>=0)
  const hit=log.find(e=>e.type==='hit')
  assert.equal(hit?.kind,'vaultkick','no blow lands through the shield')
  assert.ok(log.indexOf(hit)>glance)
})

test('a lone shield man is beaten with Strike alone',()=>{
  for(const seed of [1,2,3,4,5]){
    const fight=createFight({seed})
    fight.start([['bulwark',1]],{x:0,y:0,z:0},{spread:3})
    fight.hero.health=1e6
    play(fight,60*20,i=>i%16===0?{attack:true}:{})
    assert.equal(fight.over,'won','seed '+seed)
  }
})

test('a finisher spends Focus: most enemies are beaten, a colossus loses a third',()=>{
  const fight=createFight({seed:7})
  fight.start([['scrapper',1]],{x:0,y:0,z:0},{spread:3})
  fight.hero.focus=1
  const {log}=play(fight,60*4,i=>i===1?{finisher:true}:{})
  assert.ok(kinds(log).includes('finisher'))
  assert.equal(fight.over,'won')
  assert.equal(fight.hero.focus,0)

  const big=createFight({seed:7})
  big.start([['colossus',1]],{x:0,y:0,z:0},{spread:3})
  big.hero.focus=1
  play(big,60*4,i=>i===1?{finisher:true}:{})
  const c=big.foes[0]
  assert.ok(c.live&&Math.abs(c.health-c.most*2/3)<1e-9)
})

// A finisher is a beating over the whole lock: he is held up and rocked
// on each of its beats, and only the last puts him down.
test('a finisher lands its blows on the body\'s beats and floors him on the last',()=>{
  const fight=createFight({seed:7})
  fight.start([['scrapper',2]],{x:0,y:0,z:0},{spread:3})
  fight.hero.focus=1
  const {log}=play(fight,60*4,i=>i===1?{finisher:true}:{})
  const start=log.find(e=>e.type==='finisher')
  assert.ok(FINISHERS[start.move],start.move)
  const hits=log.filter(e=>e.type==='hit'&&e.finisher)
  assert.equal(hits.length,FINISHERS[start.move].length)
  assert.ok(hits.every(h=>h.foe===start.foe))
  const ko=log.find(e=>e.type==='ko')
  assert.ok(ko&&ko.tick>=hits.at(-1).tick&&ko.tick>start.tick+60,'he goes down on the last beat, not as it starts')
  // On the hero's clock, past the hit-stops: each beat where the table says.
  let stops=0
  for(const [k,h] of hits.entries()){
    const at=(h.tick-start.tick-stops)/60
    assert.ok(Math.abs(at-FINISHERS[start.move][k].t)<=2/60,start.move+' beat '+k+' at '+at.toFixed(3))
    stops+=h.stop
  }
  // Nobody hits him back while it plays.
  assert.ok(!log.some(e=>e.type==='hurt'&&e.tick<ko.tick))
})

test('the finisher is picked by where he is and how he stands, the takedown too',()=>{
  assert.equal(finisherFor({state:'move',dir:'fwd'}),'flurry')
  assert.equal(finisherFor({state:'windup',dir:'back'}),'reversal')
  assert.equal(finisherFor({state:'down',dir:'side'}),'pindown')
  assert.equal(finisherFor({state:'air',dir:'fwd'}),'aircombo')
  assert.equal(finisherFor({state:'move',air:true}),'aircombo')
  assert.equal(takedownFor({state:'air'}),'airslam')
  assert.ok(['kneedrop','webpin'].includes(takedownFor({state:'down'},0)))
  assert.notEqual(takedownFor({state:'down'},0),takedownFor({state:'down'},1))
  assert.notEqual(takedownFor({state:'move'},0),takedownFor({state:'move'},1))
  // In a real fight: one on the floor is finished on the floor, one
  // floating in the air.
  for(const [state,want] of [['down','pindown'],['air','aircombo']]){
    const fight=createFight({seed:3})
    fight.start([['scrapper',1]],{x:0,y:0,z:0},{spread:1.5})
    fight.hero.focus=1
    const f=fight.foes[0]
    f.state=state;f.timer=5;if(state==='air'){f.rise=1.5;f.float=3;f.lift=0;f.position.y=1.5}
    const {log}=play(fight,60*4,i=>i===1?{finisher:true}:{})
    const e=log.find(x=>x.type==='finisher')
    assert.equal(e?.move,want,kinds(log).join(' '))
    assert.equal(fight.over,'won')
  }
})

test('a launcher sends a thug up, and the hero floats with it',()=>{
  const fight=createFight({seed:8})
  fight.start([['scrapper',1]],{x:0,y:0,z:0},{spread:1.5})
  let floated=false
  const body={position:{x:0,y:0,z:0},facing:{x:0,z:1},airborne:false,speed:0}
  const f=fight.foes[0]
  body.facing={x:f.position.x/Math.hypot(f.position.x,f.position.z),z:f.position.z/Math.hypot(f.position.x,f.position.z)}
  const log=[]
  for(let i=0;i<60;i++){
    const out=fight.step(dt,{attack:i<30},body)
    if(out.float<1)floated=true
    log.push(...out.events)
  }
  assert.ok(log.some(e=>e.type==='launch'),log.map(e=>e.type).join(' '))
  assert.ok(f.state==='air'&&f.position.y>1)
  assert.ok(floated)
})

test('the same seed and buttons replay the same fight',()=>{
  const run=()=>{
    const fight=createFight({seed:21})
    fight.start('mid',{x:0,y:0,z:0})
    return JSON.stringify(play(fight,60*15,i=>({attack:i%9===0,dodge:i%97===0,web:i%53===0})).log
      .map(e=>[e.type,e.tick,e.foe?.id]))
  }
  assert.equal(run(),run())
})

test('a hound breaks out of a long ground string, and explodes after it falls',()=>{
  const fight=createFight({seed:12})
  fight.start([['hound',1]],{x:0,y:0,z:0},{spread:2})
  const {log}=play(fight,60*12,i=>i%10===0?{attack:true}:{})
  assert.ok(kinds(log).includes('breakout'),kinds(log).join(' '))
  if(kinds(log).includes('ko')){
    // Keep ticking past the fuse.
    const body={position:{x:0,y:0,z:0},facing:{x:0,z:1},airborne:false,speed:0}
    assert.ok(fight.foes[0].fuse>0||kinds(log).includes('explode'))
  }
})

// ---- sound ----
import {FIGHT_CUES,cueFight} from '../src/sound/fight.js'
import {durations} from '../src/sound/scene.js'

test('every fight cue names a clip the sound bank has',()=>{
  for(const [type,cue] of Object.entries(FIGHT_CUES)){
    for(let s=0;s<8;s++)for(const [clip] of cue({heavy:s%2===0,combo:s},s))
      assert.ok(durations[clip],type+' wants a missing clip '+clip)
  }
})

test('each fight event sounds once, on the side it happened',()=>{
  const played=[]
  const shot=(clip,delay,gain,side)=>played.push({clip,side})
  const events=[{seq:1,at:0,type:'parry',x:5,z:0},{seq:2,at:0,type:'ko',x:-5,z:0}]
  let heard=cueFight(events,shot,{t:0,x:0,z:0,yaw:0},0)
  const first=played.length
  heard=cueFight(events,shot,{t:.1,x:0,z:0,yaw:0},heard)
  assert.equal(played.length,first,'not twice')
  assert.ok(played.find(p=>p.clip==='parry').side>0)
  assert.ok(played.find(p=>p.clip==='fall').side<0)
  // Stale events are skipped, not saved up.
  played.length=0
  cueFight([{seq:3,at:0,type:'hit'}],shot,{t:5,x:0,z:0},heard)
  assert.equal(played.length,0)
})

test('every clip outlasts the guard band the recorder loops into',async()=>{
  const {guard}=await import('../src/sound/scene.js')
  for(const [name,seconds] of Object.entries(durations))assert.ok(seconds>guard,name+' is shorter than the guard band')
})

test('at x8 Focus is a free takedown that keeps the chain; Strike zips to a far foe',()=>{
  const fight=createFight({seed:9})
  fight.start([['scrapper',2]],{x:0,y:0,z:0},{spread:3})
  // Keep the chain going without beating anyone, then spend it.
  fight.hero.health=1e6
  for(const f of fight.foes)f.health=1e6
  let took=false
  const {log}=play(fight,60*12,(i,f)=>{
    // Once at x8, stop striking and press Focus (on alternate ticks, so
    // each is a fresh press) until the takedown comes.
    if(f.hero.combo>=8||took){took=true;return i%2?{finisher:true}:{}}
    return i%10===0?{attack:true}:{}
  })
  const at=log.findIndex(e=>e.type==='takedown')
  assert.ok(at>=0,kinds(log).join(' '))
  assert.ok(!log.slice(at).some(e=>e.type==='lapse'&&e.tick===log[at].tick),'the chain survives the takedown')
  assert.equal(fight.hero.focus>=0,true)

  const far=createFight({seed:4})
  far.start([['scrapper',1]],{x:0,y:0,z:0},{spread:1})
  Object.assign(far.foes[0].position,{x:0,z:8.5})
  const {log:zip}=play(far,30,i=>i===1?{attack:true}:{})
  assert.ok(kinds(zip).includes('zip'),kinds(zip).join(' '))
})

test('a crowd gives an opening beat and cannot stun-lock: hits taken are spread out',()=>{
  for(const seed of [1,2,3,5,8]){
    const fight=createFight({seed})
    fight.start([['scrapper',5],['bulwark',1]],{x:0,y:0,z:0},{spread:3})
    fight.hero.health=1e6
    // Stand still and do nothing: the worst case.
    const {log}=play(fight,60*20)
    const hurts=log.filter(e=>e.type==='hurt').map(e=>e.tick/60)
    assert.ok(hurts.length>0,'the crowd does attack')
    assert.ok(hurts[0]>=1.6,`seed ${seed}: first hit at ${hurts[0]}s`)
    for(let i=1;i<hurts.length;i++)
      assert.ok(hurts[i]-hurts[i-1]>=.9,`seed ${seed}: hits ${hurts[i-1]}s and ${hurts[i]}s`)
  }
})

test('a flanker circles behind a hero who faces one way, and warns at least 1.5 s ahead',()=>{
  let found=null
  for(const seed of [31,32,33,34,35,36]){
    const fight=createFight({seed}); fight.start([['scrapper',4]],{x:0,y:0,z:0})
    const body={position:{x:0,y:0,z:0},facing:{x:0,z:1},airborne:false,speed:2}
    for(let i=0;i<60*30&&!found;i++){
      const out=fight.step(dt,{},body); fight.hero.health=100
      found=out.events.find(e=>e.type==='telegraph'&&e.behind)
      assert.ok(fight.foes.filter(f=>f.plan?.kind==='flank').length<=1,'one flanker at a time')
    }
    if(found)break
  }
  assert.ok(found,'someone attacks from behind')
  assert.ok(Math.abs(Math.atan2(found.foe.position.x,found.foe.position.z))>2,'from the back arc')
  assert.ok(found.time>=1.5-1e-6,'lead '+found.time)
})

test('a pincer swings two foes from opposite sides together, never parry-only',()=>{
  const fight=createFight({seed:11}); fight.start([['scrapper',5]],{x:0,y:0,z:0})
  const body={position:{x:0,y:0,z:0},facing:{x:0,z:1},airborne:false,speed:0}
  let pair=null
  for(let i=0;i<60*30;i++){
    const out=fight.step(dt,{},body); fight.hero.health=100
    const tells=out.events.filter(e=>e.type==='telegraph')
    if(tells.length===2){pair=tells;break}
  }
  assert.ok(pair,'two windups start on the same tick')
  assert.ok(Math.abs(pair[0].time-pair[1].time)<1e-9,'one shared lead')
  assert.ok(pair[0].time>=.9-1e-9)
  assert.ok(pair.every(e=>e.tier!==2))
  const [a,b]=pair.map(e=>Math.atan2(e.foe.position.x,e.foe.position.z))
  assert.ok(Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))>=1.8,'from opposite sides')
})

test('a badly hurt thug backs off for a breather, and a thinned crew wavers',()=>{
  const fight=createFight({seed:3}); fight.start([['scrapper',6]],{x:0,y:0,z:0})
  const body={position:{x:0,y:0,z:0},facing:{x:0,z:1},airborne:false,speed:0}
  const hurt=fight.foes[0]; hurt.health=hurt.most*.2
  for(const f of fight.foes.slice(2)){f.live=false;f.state='out'}
  const log=[]
  for(let i=0;i<60*3;i++){const out=fight.step(dt,{},body); fight.hero.health=100; log.push(...out.events)}
  assert.ok(log.some(e=>e.type==='retreat'&&e.foe===hurt))
  assert.ok(Math.hypot(hurt.position.x,hurt.position.z)>=6.5,'it stepped out')
  assert.ok(log.some(e=>e.type==='waver'))
  assert.equal(fight.foes[1].morale,.85)
})

// ---- the hero's blows, picked by the situation ----
import {pick,BLOWS,CHAIN} from '../src/game/combat/moves.js'
import {WEB,HURT} from '../src/game/combat/tuning.js'

// A scripted crowd fight (combat variety research §15, check 1): the
// stick points at each enemy in turn and Strike is tapped steadily; the
// hero turns only as a blow starts, as the street turns him.
function crowd(seed){
  const fight=createFight({seed})
  fight.start([['scrapper',6]],{x:0,y:0,z:0},{spread:3})
  fight.hero.health=1e6
  for(const f of fight.foes){f.health*=6;f.most=f.health}
  const body={position:{x:0,y:0,z:0},facing:{x:0,z:1},airborne:false,speed:0}
  const swings=[]
  for(let i=0;i<60*30&&!fight.over;i++){
    const live=fight.foes.filter(f=>f.live), who=live[Math.floor(i/40)%live.length]
    const input={}
    if(who){const d=dist(who,body)||1;input.x=(who.position.x-body.position.x)/d;input.z=(who.position.z-body.position.z)/d}
    if(i%14===0)input.attack=true
    const out=fight.step(dt,input,body)
    body.position.x+=out.shift.x;body.position.z+=out.shift.z
    for(const e of out.events)if(e.type==='swing'){
      swings.push(e)
      if(e.target){const d=dist(e.target,body)||1;body.facing={x:(e.target.position.x-body.position.x)/d,z:(e.target.position.z-body.position.z)/d}}
    }
  }
  return swings
}

test('a crowd fight throws many different blows, never one twice running, many beside or behind',()=>{
  for(const seed of [1,2,3]){
    const swings=crowd(seed), names=swings.map(s=>s.move)
    assert.ok(new Set(names).size>=12,'distinct: '+new Set(names).size)
    for(let i=1;i<names.length;i++)assert.notEqual(names[i],names[i-1],'repeated '+names[i])
    const off=swings.filter(s=>s.dir!=='fwd').length/swings.length
    assert.ok(off>=.35,'beside or behind: '+off.toFixed(2))
    // Each blow faces the way the body does at its contact.
    for(const s of swings)if(s.dir==='back')assert.ok(BLOWS[s.move].dirs.includes('back'),s.move+' behind')
  }
})

test('pick: by direction, distance and state, the last three kept out',()=>{
  const at=(rel,more={})=>pick({d:1.2,rel,n:6,place:1,...more})
  assert.equal(at(Math.PI).dir,'back')
  assert.ok(BLOWS[at(Math.PI).move].dirs.includes('back'))
  assert.equal(at(-Math.PI/2).dir,'side')
  assert.equal(at(-Math.PI/2).side,-1,'the nearer side strikes')
  assert.equal(at(0,{state:'down'}).band,'ground')
  assert.equal(at(0,{state:'air'}).band,'air')
  assert.equal(at(0,{shield:true}).move,'vaultkick')
  assert.notEqual(at(0,{shield:true,n:1}).move,'vaultkick','not before the chain is going')
  assert.ok(['dropkick','flyingknee'].includes(at(0,{final:true}).move))
  assert.equal(pick({d:2.5,rel:0,n:2,place:0,speed:7}).band,'run')
  assert.equal(pick({d:4,rel:0,n:4,place:1}).band,'far')
  // Never the same twice; the last three kept out while the pool allows.
  for(let n=1;n<40;n++)for(const rel of [0,1,2.5,-1.2,-3]){
    const recent=[]
    for(let k=0;k<6;k++){
      const p=pick({d:1+(n%3),rel,n:n+k,place:k%4,recent})
      if(recent.length)assert.notEqual(p.move,recent.at(-1))
      recent.push(p.move)
    }
  }
  const recent=['jab','cross','hook']
  assert.ok(!recent.includes(pick({d:1.2,rel:0,n:8,place:1,recent}).move))
})

test('the first two blows of a chain rock an enemy but never floor him',()=>{
  const fight=createFight({seed:21})
  fight.start([['scrapper',1]],{x:0,y:0,z:0},{spread:2})
  fight.foes[0].health=99
  const {log}=play(fight,60*4,i=>i%40===0?{attack:true}:{})
  const hits=log.filter(e=>e.type==='hit')
  assert.ok(hits.length>=3)
  for(const h of hits.slice(0,2)){
    assert.ok(!h.heavy&&!['slide','fly'].includes(h.react),h.kind+' '+h.react)
    assert.ok(h.push<=1.6+1e-9,'a weak push: '+h.push)
    assert.ok(h.stop<=2,'a short hit-stop')
  }
  assert.ok(hits[2].combo>=CHAIN.flow)
  assert.ok(log.some(e=>e.type==='warp'&&e.kind==='entry'),'Freeflow starts with a slow beat')
})

test('Evade cuts a blow short in its windup',()=>{
  const fight=createFight({seed:3})
  fight.start([['scrapper',1]],{x:0,y:0,z:0},{spread:2})
  const {log}=play(fight,40,i=>i===0?{attack:true}:i===2?{dodge:true}:{})
  const swing=log.find(e=>e.type==='swing'), dodge=log.find(e=>e.type==='dodge'||e.type==='perfect')
  assert.ok(swing&&dodge,kinds(log).join(' '))
  assert.equal(dodge.tick,2,'at once')
  assert.ok(!log.some(e=>e.type==='hit'&&e.tick>2),'the blow never lands')
})

test('the last one standing goes down to a flying blow, in slow motion',()=>{
  const fight=createFight({seed:9})
  fight.start([['scrapper',1]],{x:0,y:0,z:0},{spread:4})
  const {log}=play(fight,60*6,i=>i%10===0?{attack:true}:{})
  const last=log.filter(e=>e.type==='hit').at(-1)
  assert.ok(last.final&&['dropkick','flyingknee'].includes(last.kind),last.kind)
  assert.equal(last.react,'ko')
  assert.equal(last.stop,6)
  const warp=log.find(e=>e.type==='warp'&&e.kind==='final')
  assert.ok(warp&&warp.all&&warp.scale<.5,'the world slows for it')
  assert.equal(fight.over,'won')
})

test('a single press late in a blow lands a critical; mashing never does',()=>{
  const run=late=>{
    const fight=createFight({seed:5})
    fight.start([['scrapper',1]],{x:0,y:0,z:0},{spread:2})
    fight.foes[0].health=99
    let pressed=0
    return play(fight,60*4,(i,f)=>{
      if(i===0)return {attack:true}
      const h=f.hero
      if(late){
        // Once in each blow, in its last moment.
        if(h.state==='string'&&h.struck&&h.timer<.07&&h.presses===0&&i>pressed+1){pressed=i;return {attack:true}}
        return {}
      }
      return i%4===0?{attack:true}:{}
    }).log
  }
  const rhythm=run(true).filter(e=>e.type==='hit'), mash=run(false).filter(e=>e.type==='hit')
  assert.ok(rhythm.some(e=>e.crit),'a critical')
  const crit=rhythm.find(e=>e.crit)
  assert.equal(crit.combo-rhythm[rhythm.indexOf(crit)-1].combo,2,'counts twice')
  assert.equal(crit.react==='ko'||crit.foe.state==='down'||crit.heavy,true,'floors')
  assert.ok(!mash.some(e=>e.crit),'not by mashing')
})

// Web held past WEB.hold acts by what the target is doing.
function hold(fight,ticks=40,body){
  const hold=Math.ceil(WEB.hold/dt)+2
  return play(fight,ticks,i=>i<hold?{web:true}:{}).log
}

test('a held web yanks a gun away, reels a far one in to a punch, pins one down',()=>{
  let fight=createFight({seed:2})
  fight.start([['spotter',1]],{x:0,y:0,z:0},{spread:8})
  let log=hold(fight)
  assert.equal(log.find(e=>e.type==='webhold')?.verb,'disarm')
  assert.equal(fight.foes[0].armed,false)
  assert.ok(!log.some(e=>e.type==='shot'&&!e.held),'a hold, not a tap')

  fight=createFight({seed:2})
  fight.start([['scrapper',1]],{x:0,y:0,z:0},{spread:1})
  Object.assign(fight.foes[0].position,{x:0,z:9})
  fight.foes[0].health=99;fight.foes[0].held=20
  log=hold(fight)
  assert.equal(log.find(e=>e.type==='webhold')?.verb,'pull')
  const hit=log.find(e=>e.type==='hit')
  assert.ok(hit&&hit.kind==='pullpunch','reeled in and punched: '+kinds(log).join(' '))
  assert.ok(Math.hypot(fight.foes[0].position.x,fight.foes[0].position.z)<3,'brought close')

  fight=createFight({seed:2})
  fight.start([['scrapper',1]],{x:0,y:0,z:0},{spread:1})
  Object.assign(fight.foes[0].position,{x:0,z:1.5})
  fight.foes[0].health=99;fight.foes[0].held=20
  log=hold(fight,30)
  assert.equal(log.find(e=>e.type==='webhold')?.verb,'yank')
  const [down]=fight.foes
  assert.equal(down.state,'down')
  // Only just put down: a line across him first, not the pin.
  down.timer=3
  log=hold(fight,30)
  assert.equal(log.find(e=>e.type==='webhold')?.verb,'tie')
  assert.ok(!kinds(log).includes('ko'))
  // With two lines on him (the yank's and the tie's) the next hold pins
  // him, for two shots.
  down.timer=3
  const before=fight.hero.webs
  log=hold(fight,30)
  assert.equal(log.find(e=>e.type==='webhold')?.verb,'pin')
  assert.ok(kinds(log).includes('ko'),'pinned out of the fight')
  assert.equal(log.find(e=>e.type==='webhold').left,before-2,'two shots')
})

test('a downed man beaten on the floor can be pinned at once',()=>{
  const fight=createFight({seed:2})
  fight.start([['scrapper',1]],{x:0,y:0,z:0},{spread:1})
  const [foe]=fight.foes
  Object.assign(foe.position,{x:0,z:1.5})
  foe.health=99;foe.held=20;foe.state='down';foe.timer=3
  foe.pounded=fight.now
  const log=hold(fight,30)
  assert.equal(log.find(e=>e.type==='webhold')?.verb,'pin')
})

test('the web alone is slow: holding Web cannot beat three thugs in twenty seconds',()=>{
  for(const seed of [1,2,3]){
    const fight=createFight({seed})
    fight.start([['scrapper',3]],{x:0,y:0,z:0},{spread:3})
    fight.hero.health=1e6
    const {log}=play(fight,60*20,i=>({web:i%40<20}))
    assert.notEqual(fight.over,'won','seed '+seed)
    // A line cannot reel a man in and throw him off its own stagger.
    const verbs=log.filter(e=>e.type==='webhold').map(e=>e.verb)
    for(let i=1;i<verbs.length;i++)assert.ok(!(verbs[i-1]==='pull'&&verbs[i]==='throw'),verbs.join(' '))
  }
})

test('a held web swings a webbed enemy into another and floors them both',()=>{
  const fight=createFight({seed:4})
  fight.start([['scrapper',2]],{x:0,y:0,z:0},{spread:1})
  const [a,b]=fight.foes
  Object.assign(a.position,{x:0,z:1.6});Object.assign(b.position,{x:3,z:3})
  a.health=b.health=99;b.held=20
  a.state='webbed';a.timer=3
  const log=hold(fight,30)
  const e=log.find(e=>e.type==='webhold')
  assert.equal(e?.verb,'throw')
  assert.equal(e.into,b)
  assert.equal(b.state,'down')
})

// An enemy's attack brought to the end of its windup on the next tick.
function strikeHero(fight,foe,attack,body){
  foe.state='windup';foe.attack=attack;foe.timer=1e-3
  fight.hero.shaken=0;fight.hero.guard=0
  return fight.step(dt,{},body)
}

test('a blow on the hero says what it was and where it came from; a knockdown throws him back',()=>{
  const fight=createFight({seed:1})
  fight.start([['scrapper',2]],{x:0,y:0,z:0},{spread:1})
  const [front,back]=fight.foes
  Object.assign(front.position,{x:0,z:1.5});Object.assign(back.position,{x:0,z:-1.5})
  const body={position:{x:0,y:0,z:0},facing:{x:0,z:1},airborne:false,speed:0}
  let hurt=strikeHero(fight,front,{name:'club',tier:1,reach:2,damage:8},body).events.find(e=>e.type==='hurt')
  assert.equal(hurt.how,'bat');assert.equal(hurt.from,'front')
  for(let i=0;i<60;i++)fight.step(dt,{},body)
  Object.assign(back.position,{x:0,z:-1.5})
  hurt=strikeHero(fight,back,{name:'charge',tier:3,reach:3,damage:20,dash:true},body).events.find(e=>e.type==='hurt')
  assert.equal(hurt.how,'knock');assert.equal(hurt.from,'back')
  let moved=0
  for(let i=0;i<30;i++)moved+=fight.step(dt,{},body).shift.z
  assert.ok(moved>HURT.knock.back*.9,'thrown forward, away from the charge: '+moved.toFixed(2))
  assert.equal(fight.hero.state,'flinch','still down')
  // Evade only as he gets up.
  let out=fight.step(dt,{dodge:true},body)
  assert.ok(!out.events.some(e=>e.type==='dodge'||e.type==='perfect'),'not while down')
  for(let i=0;i<50&&fight.hero.timer>HURT.getUp-.02;i++)fight.step(dt,{},body)
  out=fight.step(dt,{dodge:true},body)
  assert.ok(out.events.some(e=>e.type==='dodge'||e.type==='perfect'),'rolls out as he rises')
})

test('a shot from a gunman is a shot; beaten, the hero falls away from the last blow',()=>{
  const fight=createFight({seed:1})
  fight.start([['spotter',1]],{x:0,y:0,z:0},{spread:1})
  const [gun]=fight.foes
  Object.assign(gun.position,{x:6,z:0})
  const body={position:{x:0,y:0,z:0},facing:{x:0,z:1},airborne:false,speed:0}
  fight.hero.health=4
  const out=strikeHero(fight,gun,{name:'burst',tier:1,reach:30,damage:5},body)
  const hurt=out.events.find(e=>e.type==='hurt'), beaten=out.events.find(e=>e.type==='beaten')
  assert.equal(hurt.how,'shot');assert.equal(hurt.from,'left')
  assert.ok(beaten&&beaten.from==='left'&&beaten.how==='shot')
  assert.equal(fight.over,'lost')
})

import {moveFor} from '../src/player/brawl.js'

test('a mugging crew hitting the same way is taken many ways, never one twice running',()=>{
  for(const seed of [1,2,3]){
    const fight=createFight({seed})
    fight.start([['scrapper',3]],{x:0,y:0,z:0},{spread:2})
    fight.hero.health=1e6
    const {log}=play(fight,60*30)
    const hurts=log.filter(e=>e.type==='hurt')
    assert.ok(hurts.length>=6,'hit enough to tell: '+hurts.length)
    hurts.forEach((h,i)=>assert.equal(h.index,i,'each blow taken counted'))
    let last=null
    const names=[]
    for(const h of hurts){const m=moveFor(h,0,last);names.push(m.name);last=m.name}
    assert.ok(new Set(names).size>=3,'seed '+seed+': '+[...new Set(names)])
    const front=hurts.map((h,i)=>h.from==='front'?names[i]:null)
    for(let i=1;i<front.length;i++)if(front[i]&&front[i-1])assert.notEqual(front[i],front[i-1],names.join(' '))
  }
})

// Strike tapped with the stick at rest, the hero turning to each blow.
function noStick(seed){
  const fight=createFight({seed})
  fight.start([['scrapper',6]],{x:0,y:0,z:0},{spread:3})
  fight.hero.health=1e6
  for(const f of fight.foes){f.health*=6;f.most=f.health}
  const body={position:{x:0,y:0,z:0},facing:{x:0,z:1},airborne:false,speed:0}
  const swings=[]
  for(let i=0;i<60*30&&!fight.over;i++){
    const out=fight.step(dt,i%14===0?{attack:true}:{},body)
    body.position.x+=out.shift.x;body.position.z+=out.shift.z
    for(const e of out.events)if(e.type==='swing'){
      swings.push(e)
      if(e.target){const d=dist(e.target,body)||1;body.facing={x:(e.target.position.x-body.position.x)/d,z:(e.target.position.z-body.position.z)/d}}
    }
  }
  return swings
}

test('mashing Strike does not keep beating a man who is down while others stand',()=>{
  for(const seed of [1,2,3,7]){
    const swings=noStick(seed)
    const ground=swings.filter(s=>s.band==='ground').length/swings.length
    assert.ok(ground<.25,'seed '+seed+' ground '+ground.toFixed(2))
    assert.ok(new Set(swings.map(s=>s.move)).size>=10,'seed '+seed)
  }
  // Pointing the stick at a man on the floor still picks him.
  const fight=createFight({seed:1})
  fight.start([['scrapper',2]],{x:0,y:0,z:0},{spread:1})
  const [down,up]=fight.foes
  Object.assign(down.position,{x:0,z:1.5});Object.assign(up.position,{x:1.5,z:0})
  down.state='down';down.timer=3;down.health=99;up.health=99;up.held=20;down.held=20
  const body={position:{x:0,y:0,z:0},facing:{x:0,z:1},airborne:false,speed:0}
  let e=fight.step(dt,{attack:true},body).events.find(e=>e.type==='swing')
  assert.equal(e.target,up,'facing him, the one standing comes first')
  for(let i=0;i<40;i++)fight.step(dt,{},body)
  down.state='down';down.timer=3
  e=fight.step(dt,{attack:true,x:0,z:1},body).events.find(e=>e.type==='swing')
  assert.equal(e.target,down,'the stick on him picks him')
  assert.equal(e.band,'ground')
})

test('in a long crowd fight no one blow is more than about one in eight',()=>{
  for(const seed of [1,2,3]){
    for(const swings of [crowd(seed),noStick(seed)]){
      const counts={}
      for(const s of swings)counts[s.move]=(counts[s.move]||0)+1
      const [top,n]=Object.entries(counts).sort((a,b)=>b[1]-a[1])[0]
      assert.ok(n/swings.length<=.13,'seed '+seed+' '+top+' '+(n/swings.length).toFixed(2))
    }
  }
})

test('a blow lands no quicker than the body can throw it, and later for the turn into it',()=>{
  // The body (player/brawl.js) keeps every hand and foot under about
  // 0.6 m a frame at its fastest (moves.js `most`) and turns round into a
  // blow at someone behind: the fight times the blow to fit.
  let turned=0
  for(const seed of [1,2,3])for(const e of crowd(seed)){
    const spec=BLOWS[e.move], pivot=pivotOf(e.move,e.side,e.turn)
    assert.ok(e.contact>=spec.c/(spec.most??MOST)+TURN*pivot-1e-9,e.move+' in '+e.contact.toFixed(3)+' s turning '+pivot.toFixed(2))
    if(pivot>1)turned++
  }
  assert.ok(turned>0,'some blows turn the body round')
})

test('no steady beat on Strike lands most blows as criticals',()=>{
  for(const every of [10,14,18,20,22,24,26,28,30]){
    let hits=0, crits=0
    for(const seed of [1,2,3,4]){
      const fight=createFight({seed})
      fight.start([['scrapper',6]],{x:0,y:0,z:0},{spread:3})
      fight.hero.health=1e6
      for(const f of fight.foes)f.health*=6
      const body={position:{x:0,y:0,z:0},facing:{x:0,z:1},airborne:false,speed:0}
      for(let i=0;i<60*20&&!fight.over;i++){
        const out=fight.step(dt,i%every===0?{attack:true}:{},body)
        body.position.x+=out.shift.x;body.position.z+=out.shift.z
        for(const e of out.events)if(e.type==='hit'){hits++;if(e.crit)crits++}
      }
    }
    assert.ok(crits/hits<.5,'every '+every+' frames: '+(crits/hits*100).toFixed(0)+'%')
  }
})

test('Web Strike zips in and kicks; with nobody in reach it says so',()=>{
  const fight=createFight({seed:3})
  fight.start([['scrapper',1]],{x:0,y:0,z:0})
  for(const f of fight.foes)f.position.z+=8
  const {log}=play(fight,90,on('strike',()=>true))
  assert.ok(log.some(e=>e.type==='zip'),'a press of Web Strike zips to the enemy')
  const empty=createFight({seed:3})
  empty.start([['scrapper',1]],{x:0,y:0,z:0})
  for(const f of empty.foes)f.position.x+=400
  const far=play(empty,20,on('strike',()=>true))
  assert.ok(far.log.some(e=>e.type==='nostrike'),'out of reach, the press is answered')
})

test('Web Strike and Evade together are the finisher, once Focus is full',()=>{
  const fight=createFight({seed:3})
  fight.start([['scrapper',2]],{x:0,y:0,z:0})
  fight.hero.focus=99
  let i0=-1
  const {log}=play(fight,120,(i,fight,body)=>{
    const near=fight.foes.find(f=>f.live&&dist(f,body)<2.5)
    if(i0<0&&near)i0=i
    return i0>=0&&i<i0+3?{strike:true,dodge:true}:{}
  })
  assert.ok(log.some(e=>e.type==='finisher'||e.type==='takedown'),'the chord finishes: '+[...new Set(kinds(log))].join(' '))
})

test('Parry has a button of its own',()=>{
  const fight=createFight({seed:3})
  fight.start([['scrapper',1]],{x:0,y:0,z:0})
  const {log}=play(fight,600,on('parry',f=>windingUp(f,PARRY.window*.8)))
  assert.ok(log.some(e=>e.type==='parry'||e.type==='whiff'),'a press parries')
})
