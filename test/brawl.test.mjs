import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {brawl,moveFor,envelope,MOVES} from '../src/player/brawl.js'

// A stick figure with the rig's bone names, arms and legs hanging, facing +Z.
function figure(){
  const root=new T.Group(), bones=[]
  const add=(name,parent,x,y,z)=>{const b=new T.Bone();b.name=name;b.position.set(x,y,z);(parent??root).add(b);bones.push(b);return b}
  const hip=add('hip',null,0,1,0)
  const s1=add('spine_01',hip,0,.1,0),s2=add('spine_02',s1,0,.15,0),s3=add('spine_03',s2,0,.15,0)
  for(const [k,x] of [['_l',.18],['_r',-.18]]){
    const sh=add('shoulder'+k,s3,x*.5,.05,0),up=add('upperarm'+k,sh,x*.5,0,0)
    const lo=add('lowerarm'+k,up,0,-.3,0);add('hand'+k,lo,0,-.27,0)
    const th=add('upperleg'+k,hip,x*.5,0,0),sn=add('lowerleg'+k,th,0,-.45,0);add('foot'+k,sn,0,-.43,0)
  }
  const rest=bones.map(b=>b.quaternion.clone())
  // What the solvers do each frame: pose the body afresh.
  const repose=()=>bones.forEach((b,i)=>b.quaternion.copy(rest[i]))
  return {root,bones,repose,get:n=>bones.find(b=>b.name===n)}
}
const dir=(f,a,b)=>{
  f.root.updateMatrixWorld(true)
  return f.get(b).getWorldPosition(new T.Vector3()).sub(f.get(a).getWorldPosition(new T.Vector3())).normalize()
}
// Play a move up to time t, posing afresh each frame like the game.
function at(f,b,t){
  for(let age=0;age<t;age+=1/60){f.repose();b.apply(1/60)}
  f.root.updateMatrixWorld(true)
}

test('the string alternates hands and ends on a heavy kick',()=>{
  const names=[1,2,3,4].map(n=>moveFor({type:'swing',n}))
  assert.deepEqual(names.map(m=>m.name),['jab','cross','hook','spinheel'])
  // The fight names the blow and the hand itself when it can.
  assert.deepEqual(moveFor({type:'swing',n:0,move:'knee',side:1}),{name:'knee',side:1,contact:undefined})
  // Each evade has its own move.
  assert.equal(moveFor({type:'dodge',style:'back'}).name,'backflip')
  assert.equal(moveFor({type:'perfect',style:'vault'}).name,'vault')
  assert.equal(moveFor({type:'dodge',style:'side'}).name,'sidestep')
  assert.notEqual(names[0].side,names[1].side)
  assert.equal(moveFor({type:'launch'}).name,'uppercut')
  assert.equal(moveFor({type:'telegraph'}),null)
})

test('a move rises, holds and comes home',()=>{
  for(const m of Object.values(MOVES)){
    assert.equal(envelope(m,0),0)
    assert.equal(envelope(m,(m.rise+m.hold)/2),1)
    assert.equal(envelope(m,m.length),0)
  }
})

test('a jab throws the right fist forward, wherever the body faces',()=>{
  for(const yaw of [0,1.1,-2.4]){
    const f=figure(); f.root.rotation.y=yaw
    const b=brawl(f.root,f.bones)
    b.heard([{type:'swing',n:1}])
    at(f,b,.1)
    const fore=dir(f,'lowerarm_r','hand_r')
    const forward=new T.Vector3(0,0,1).applyAxisAngle(new T.Vector3(0,1,0),yaw)
    assert.ok(fore.dot(forward)>.9,'forearm along the body forward at yaw '+yaw+': '+fore.dot(forward).toFixed(2))
    // The other hand comes up to guard the chin.
    assert.ok(dir(f,'lowerarm_l','hand_l').y>.3,'off hand up: '+dir(f,'lowerarm_l','hand_l').y.toFixed(2))
  }
})

test('a kick lifts the right foot in front, a block raises both forearms',()=>{
  let f=figure(), b=brawl(f.root,f.bones)
  b.heard([{type:'swing',n:4,move:'roundhouse',side:-1}])
  at(f,b,.22)
  const foot=f.get('foot_r').getWorldPosition(new T.Vector3())
  assert.ok(foot.z>.5&&foot.y>.6,'foot out in front and up: '+foot.toArray().map(v=>v.toFixed(2)))
  f=figure(); b=brawl(f.root,f.bones)
  b.heard([{type:'parry'}])
  at(f,b,.15)
  for(const k of ['_l','_r'])assert.ok(dir(f,'lowerarm'+k,'hand'+k).y>.8,'forearm'+k+' up')
})

test('the standing finisher works the body, then the head, then spins the heel through',()=>{
  const f=figure(), b=brawl(f.root,f.bones)
  b.heard([{type:'finisher',move:'flurry',turn:0}])
  assert.equal(b.playing.name,'flurry')
  // The first hook digs in low, under the guard.
  at(f,b,FINISHERS.flurry[0].t)
  const fist=f.get('hand_r').getWorldPosition(new T.Vector3()), hip=f.get('hip').getWorldPosition(new T.Vector3())
  assert.ok(fist.y<hip.y+.45,'to the body: '+(fist.y-hip.y).toFixed(2))
  // The uppercut comes up under the chin.
  at(f,b,FINISHERS.flurry[2].t-FINISHERS.flurry[0].t)
  assert.ok(dir(f,'lowerarm_r','hand_r').y>.6,'uppercut')
})

test('once a move ends the body is left as the solvers posed it',()=>{
  const f=figure(), b=brawl(f.root,f.bones)
  b.heard([{type:'swing',n:1}])
  at(f,b,1)
  f.repose();assert.equal(b.apply(1/60),false)
  assert.ok(dir(f,'lowerarm_r','hand_r').y<-.99)
})

test('a blow steps in and turns the hips, then the body comes home',()=>{
  const f=figure(), b=brawl(f.root,f.bones)
  b.heard([{type:'swing',n:1,move:'cross',side:-1}])
  at(f,b,.14)
  assert.ok(f.get('hip').position.z>.3,'stepped in: '+f.get('hip').position.z.toFixed(2))
  at(f,b,1)
  f.repose();b.apply(1/60)
  assert.ok(Math.abs(f.get('hip').position.z)<1e-9,'home again')
})

test('the move reaches its contact when the fight lands the blow',()=>{
  const f=figure(), b=brawl(f.root,f.bones)
  // A cross played to land in 0.08 s: its contact key is 0.14.
  b.heard([{type:'swing',n:1,move:'cross',side:-1,contact:.08}])
  at(f,b,.03)
  b.heard([{type:'hit',kind:'cross'}])
  assert.ok(b.playing.age>=MOVES.cross.c-1e-9,'at contact on the hit')
})

test('a back flip turns the whole body over',()=>{
  const f=figure(), b=brawl(f.root,f.bones)
  b.heard([{type:'dodge',style:'back',time:.55}])
  at(f,b,.27)
  // Upside down: the head below the hips.
  const head=f.get('spine_03').getWorldPosition(new T.Vector3()), hip=f.get('hip').getWorldPosition(new T.Vector3())
  assert.ok(head.y<hip.y,'inverted: '+head.y.toFixed(2)+' vs '+hip.y.toFixed(2))
})

// ---- the full library ----
import {BLOWS,FINISHERS,TAKEDOWNS,finisherFor,takedownFor,windupOf,windupFor,pivotOf} from '../src/game/combat/moves.js'
import {FOCUS,HOLD,DODGE,STRING} from '../src/game/combat/tuning.js'
import {createFight} from '../src/game/combat/fight.js'

// The way the shoulders face, as a yaw (0 along +Z, + toward +X).
function facing(f){
  f.root.updateMatrixWorld(true)
  const l=f.get('shoulder_l').getWorldPosition(new T.Vector3()), r=f.get('shoulder_r').getWorldPosition(new T.Vector3())
  return Math.atan2(-(l.z-r.z),l.x-r.x)
}
const near=(a,b,tol)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))<tol

test('more than twenty-five blows, each with its own body move that stays sound',()=>{
  const blows=Object.keys(BLOWS)
  assert.ok(blows.length>=25,'blows: '+blows.length)
  for(const name of blows)assert.ok(MOVES[name],'no body move for '+name)
  // The body's contact is the fight's: the blow lands as the limb arrives.
  for(const name of blows)assert.equal(MOVES[name].c,BLOWS[name].c,name+' contact')
  // Every move, either hand, any turn: every bone stays a real rotation.
  for(const name of Object.keys(MOVES))for(const side of [1,-1])for(const turn of [0,2.8,-1.4]){
    const f=figure(), b=brawl(f.root,f.bones)
    b.perform({name,side,turn})
    for(let age=0;age<MOVES[name].length;age+=1/30){f.repose();b.apply(1/30)
      for(const bone of f.bones)assert.ok(Number.isFinite(bone.quaternion.w)&&Number.isFinite(bone.position.z),name+' broke')}
  }
})

test('a blow at someone behind is thrown backward, the body turning from where it faced',()=>{
  for(const [move,rel,side,limb] of [['backelbow',2.9,1,'lowerarm_l'],['backkick',-2.8,-1,'foot_r'],['sidekick',1.4,1,'foot_l']]){
    const f=figure(), b=brawl(f.root,f.bones)
    // The street turns the root to the target as the blow starts.
    f.root.rotation.y=rel
    b.heard([{type:'swing',move,side,turn:rel,contact:MOVES[move].c/1.5}])
    f.repose();b.apply(1/240)
    assert.ok(near(facing(f),0,.05),move+' starts facing the old way: '+facing(f).toFixed(2))
    while(b.playing.age<MOVES[move].c){f.repose();b.apply(1/240)}
    f.root.updateMatrixWorld(true)
    const to=new T.Vector3(Math.sin(rel),0,Math.cos(rel))
    const reach=f.get(limb).getWorldPosition(new T.Vector3()).sub(f.get('hip').getWorldPosition(new T.Vector3()))
    reach.y=0
    assert.ok(reach.normalize().dot(to)>.85,move+' lands on the target: '+reach.dot(to).toFixed(2))
    // The body never turned to face him.
    if(move!=='sidekick')assert.ok(Math.cos(facing(f)-rel)<0,move+' still faces away')
  }
})

test('a hit that turns the root (a vault past a shield) leaves the body where it faced',()=>{
  const f=figure(), b=brawl(f.root,f.bones)
  b.heard([{type:'swing',move:'vaultkick',side:-1,turn:0,contact:.2}])
  while(b.playing.age<MOVES.vaultkick.c-.02){f.repose();b.apply(1/120)}
  f.repose();b.apply(1/120)
  const before=facing(f)
  // The street turns the root round to the man he has just passed.
  f.root.rotation.y=Math.PI
  b.heard([{type:'hit',kind:'vaultkick',turn:Math.PI,stop:3}])
  f.repose();b.apply(1/120)
  assert.ok(near(facing(f),before,.25),'no snap: '+before.toFixed(2)+' to '+facing(f).toFixed(2))
})

test('a blow taken is played by what it was and where it came from',()=>{
  const name=e=>moveFor({type:'hurt',...e}).name
  assert.equal(name({how:'face',from:'front'}),'hurtface')
  assert.equal(name({how:'gut',from:'front'}),'hurtgut')
  assert.equal(name({how:'face',from:'left'}),'hurtside')
  assert.equal(moveFor({type:'hurt',how:'face',from:'right'}).side,-1)
  assert.equal(name({how:'bat',from:'front'}),'hurtbat')
  assert.equal(name({how:'face',from:'back'}),'hurtback')
  assert.equal(name({how:'shot',from:'front'}),'shotfront')
  assert.equal(name({how:'shot',from:'left'}),'shotspin')
  assert.equal(name({how:'shock'}),'shock')
  assert.equal(name({how:'heavy',from:'front'}),'stagger')
  assert.equal(name({how:'knock',from:'front'}),'knockdown')
  assert.equal(name({how:'knock',from:'back'}),'knockfwd')
  assert.equal(moveFor({type:'beaten',from:'front'}).name,'deathfront')
  assert.equal(moveFor({type:'beaten',from:'back'}).name,'deathback')
  // The web held: each verb its own move.
  const held=verb=>moveFor({type:'webhold',verb}).name
  assert.deepEqual(['disarm','pull','yank','throw','pin'].map(held),['disarm','pullpunch','yank','spinthrow','webpin'])
})

test('a fist in the face throws the head back; a blow to the gut doubles him over',()=>{
  let f=figure(), b=brawl(f.root,f.bones)
  b.heard([{type:'hurt',how:'face',from:'front'}])
  at(f,b,MOVES.hurtface.c)
  const top=f.get('spine_03').getWorldPosition(new T.Vector3()), hip=f.get('hip').getWorldPosition(new T.Vector3())
  assert.ok(top.z<hip.z-.05,'rocked back: '+(top.z-hip.z).toFixed(2))
  f=figure(); b=brawl(f.root,f.bones)
  b.heard([{type:'hurt',how:'gut',from:'front'}])
  at(f,b,.2)
  const chest=dir(f,'spine_02','spine_03')
  assert.ok(chest.z>.4,'folded forward: '+chest.z.toFixed(2))
})

test('beaten, he falls away from the blow and lies still, then gets up',()=>{
  for(const [from,way] of [['front',-1],['back',1]]){
    const f=figure(), b=brawl(f.root,f.bones)
    b.heard([{type:'beaten',from}])
    at(f,b,1.5)
    const spine=dir(f,'hip','spine_03'), hip=f.get('hip').getWorldPosition(new T.Vector3())
    assert.ok(Math.abs(spine.y)<.3,'lying flat ('+from+'): '+spine.y.toFixed(2))
    assert.ok(Math.sign(spine.z)===way,'away from the blow ('+from+')')
    assert.ok(hip.y<.4,'on the floor: '+hip.y.toFixed(2))
    at(f,b,2.3)
    assert.ok(dir(f,'hip','spine_03').y>.8,'back on his feet')
  }
  // From the side too: knocked down or beaten by a man on his left or
  // right, he is spun as he goes and lies with his head away from the man,
  // one time over backward facing him, another on his face.
  const names=new Set()
  for(const [type,how] of [['hurt','knock'],['beaten',undefined]])for(const rel of [1.4,-1.7])for(const n of [0,1]){
    const f=figure(), b=brawl(f.root,f.bones)
    const e={type,how,from:rel>0?'left':'right',rel,index:n}
    if(type==='beaten')for(let i=0;i<n;i++){b.heard([{type:'swing',n:1}]);at(f,b,1)}
    b.heard([e])
    const m=MOVES[b.playing.name]
    names.add(b.playing.name)
    at(f,b,m.lies[0]+.05)
    const lie=f.get('spine_03').getWorldPosition(new T.Vector3()).sub(f.get('hip').getWorldPosition(new T.Vector3()))
    const away=new T.Vector3(-Math.sin(rel),0,-Math.cos(rel))
    assert.ok(Math.abs(lie.y)<.2,type+' '+rel+': lying, chest at '+lie.y.toFixed(2))
    assert.ok(lie.setY(0).normalize().dot(away)>.8,type+' '+rel+' '+b.playing.name+': head away from the blow '+lie.dot(away).toFixed(2))
    // Back on his feet facing the way he faced.
    at(f,b,m.length-m.lies[0]-.1)
    if(b.playing)assert.ok(Math.abs(b.offset)<.4,'turned back round as he rose: '+b.offset.toFixed(2))
  }
  assert.deepEqual([...names].sort(),['deathback','deathfront','knockdown','knockfwd'])
})

test('the hit-stop holds as long as the fight says, and the last blow slows the body',()=>{
  const f=figure(), b=brawl(f.root,f.bones)
  b.heard([{type:'swing',move:'dropkick',side:-1,contact:.2}])
  at(f,b,.1)
  b.heard([{type:'hit',kind:'dropkick',stop:6},{type:'warp',all:true,scale:.35,time:.33}])
  const age=b.playing.age
  at(f,b,6/60-.001)
  assert.equal(b.playing.age,age,'held at the contact')
  // The hold is the fight's frames, not stretched by the slow beat; after
  // it the body goes at about a third of the pace it would (past its
  // contact a quick blow plays up to 1.5 times its keys' speed).
  at(f,b,.1)
  assert.ok(b.playing.age-age<.1*1.5*.5,'then slowed: '+(b.playing.age-age).toFixed(3))
})

// The rig as the game builds it: the root on the floor, the model that
// carries the body inside it (player/index.js), the hips in that.
function carried(){
  const f=figure(), carrier=new T.Group()
  const hip=f.get('hip')
  f.root.remove(hip);carrier.add(hip);f.root.add(carrier)
  return f
}

test('no move pushes a foot through the floor: the knee bends instead',()=>{
  // Lying and sliding moves are on the floor on purpose; every move still
  // keeps both ankles at their standing height or above.
  const rest=.12
  for(const name of Object.keys(MOVES)){
    for(const make of [figure,carried]){
      const f=make(), b=brawl(f.root,f.bones)
      b.perform({name,side:-1})
      let low=Infinity, when=0
      for(let age=0;age<MOVES[name].length;age+=1/60){
        f.repose()
        if(!b.apply(1/60))break
        f.root.updateMatrixWorld(true)
        for(const k of ['_l','_r']){
          const y=f.get('foot'+k).getWorldPosition(new T.Vector3()).y
          if(y<low){low=y;when=b.playing.age}
        }
      }
      assert.ok(low>=rest-.03,name+': ankle at '+low.toFixed(2)+' (t '+when.toFixed(2)+')')
    }
  }
  // A blow that sinks the hips keeps the leg's length by bending it.
  const f=carried(), b=brawl(f.root,f.bones)
  b.perform({name:'bodyhook',side:-1})
  at(f,b,MOVES.bodyhook.c)
  for(const k of ['_l','_r']){
    const thigh=dir(f,'upperleg'+k,'lowerleg'+k), shin=dir(f,'lowerleg'+k,'foot'+k)
    assert.ok(thigh.dot(shin)<.995,'knee'+k+' bent')
  }
})

test('knocked down or beaten, he is down until he gets up',()=>{
  for(const [e,up] of [[{type:'hurt',how:'knock',from:'front'},MOVES.knockdown.up],[{type:'beaten',from:'front'},MOVES.deathfront.up],[{type:'beaten',from:'back'},MOVES.deathback.up]]){
    const f=figure(), b=brawl(f.root,f.bones)
    assert.equal(b.downed,false)
    b.heard([e])
    at(f,b,.05)
    assert.ok(b.downed,e.type+' down')
    at(f,b,up-.15)
    assert.ok(b.downed,e.type+' still down at '+(up-.1).toFixed(2))
    at(f,b,.2)
    assert.ok(!b.downed,e.type+' getting up')
  }
  // A blow that only rocks him does not put him down.
  const f=figure(), b=brawl(f.root,f.bones)
  b.heard([{type:'hurt',how:'bat',from:'front'}])
  at(f,b,.05)
  assert.ok(!b.downed)
  assert.ok(MOVES.deathfront.up>=3.2&&MOVES.deathback.up>=3.2,'beaten, he lies there a good while')
})

test('the same blow taken again is played another way, never twice running',()=>{
  for(const [how,from] of [['bat','front'],['bat','left'],['face','front'],['gut','front'],['face','back'],['shot','front']]){
    let last=null
    const seen=new Set()
    for(let index=0;index<6;index++){
      const m=moveFor({type:'hurt',how,from,index},index,last)
      assert.notEqual(m.name,last,how+' '+from+' twice')
      seen.add(m.name);last=m.name
    }
    assert.ok(seen.size>=2,how+' '+from+': '+[...seen])
  }
  // A brawl body keeps the last one it played.
  const f=figure(), b=brawl(f.root,f.bones), names=[]
  for(let i=0;i<4;i++){b.heard([{type:'hurt',how:'bat',from:'front',index:0}]);names.push(b.playing.name);at(f,b,.8)}
  for(let i=1;i<names.length;i++)assert.notEqual(names[i],names[i-1],names.join(' '))
})

// Where each hand and foot is in the world, for watching how far one
// travels between frames.
const ENDS=['hand_l','hand_r','foot_l','foot_r']
const ends=f=>{f.root.updateMatrixWorld(true);return ENDS.map(n=>f.get(n).getWorldPosition(new T.Vector3()))}
const travel=(a,b)=>Math.max(...a.map((v,i)=>v.distanceTo(b[i])))

test('a move cut into by another starts from where the body was, not from nowhere',()=>{
  // A kick caught by a blow at its contact, a punch broken off for a back
  // flip, a dodge out of lying on the floor: no hand or foot jumps as the
  // new move takes over (its first few frames; how fast the move itself
  // goes after that is the next test's).
  const cases=[
    [{name:'roundhouse',side:-1,contact:windupOf('roundhouse',6)},MOVES.roundhouse.c,{type:'hurt',how:'ribs',from:'front'}],
    [{name:'spinheel',side:-1,contact:windupOf('spinheel',6)},MOVES.spinheel.c,{type:'hurt',how:'face',from:'left'}],
    [{name:'cross',side:-1,contact:windupOf('cross',6)},MOVES.cross.c,{type:'dodge',style:'back',time:DODGE.back.time}],
    [{name:'knockdown',side:-1},.75,{type:'dodge',style:'side',time:DODGE.time}],
  ]
  const bad=[]
  for(const [first,when,then] of cases){
    for(const make of [figure,carried]){
      const f=make(), b=brawl(f.root,f.bones)
      b.perform(first)
      let last=null, worst=0
      while(b.playing&&b.playing.age<when){f.repose();b.apply(1/60);last=ends(f)}
      b.heard([then])
      assert.notEqual(b.playing.name,first.name)
      for(let i=0;i<4;i++){
        f.repose();b.apply(1/60)
        const now=ends(f);worst=Math.max(worst,travel(last,now));last=now
      }
      if(worst>.35)bad.push(first.name+' cut by '+then.type+' ('+make.name+'): '+worst.toFixed(2)+' m in a frame')
    }
  }
  assert.deepEqual(bad,[])
})

test('no hand or foot whips more than about 0.6 m in a frame, however fast the chain',()=>{
  // Every move from standing, either side; the blows at the time the
  // fight gives them (moves.js windupFor) at the first, sixth and twelfth
  // hit, with the target ahead, beside and behind (the street turns the
  // root to him, the body comes round). Hit-stop only holds the body still.
  const worstOf=(name,side,contact,turn)=>{
    const f=carried(), b=brawl(f.root,f.bones)
    f.root.rotation.y=turn
    b.perform({name,side,contact,turn,snap:true})
    let last=null, worst=0, when=0
    for(let i=0;i<60*6&&(i===0||b.playing);i++){
      f.repose();if(!b.apply(1/60))break
      const now=ends(f)
      if(last){const d=travel(last,now);if(d>worst){worst=d;when=b.playing?.age??0}}
      last=now
    }
    return [worst,when]
  }
  const bad=[]
  for(const name of Object.keys(MOVES))for(const side of [-1,1]){
    const swung=BLOWS[name]&&BLOWS[name].band!=='line'
    for(const n of swung?[1,6,12]:[0])for(const turn of swung?[0,Math.PI/2,-Math.PI/2,2.9,-2.9]:[0]){
      const [worst,when]=worstOf(name,side,swung?windupFor(name,n,STRING.hits[0].windup,turn,side):undefined,turn)
      if(worst>.6)bad.push(name+' side '+side+' hit '+n+' turn '+turn.toFixed(2)+': '+worst.toFixed(2)+' m at '+when.toFixed(2))
    }
  }
  assert.deepEqual(bad,[])
  // A blow thrown at a man behind costs the turn; one he faces does not.
  assert.ok(windupFor('jab',12,.08,2.9)>windupFor('jab',12,.08,0)+.08)
  assert.ok(pivotOf('backelbow',-1,Math.PI)<1e-9&&pivotOf('sidekick',1,Math.PI/2)<1e-9,'a back or side blow faces him already')
  assert.ok(pivotOf('jab',-1,Math.PI)>3)
})

test('Focus finishers are beatings that last the lock, picked by how he stands',()=>{
  const states=[['move','fwd',false],['move','back',false],['down','fwd',false],['air','fwd',false]]
  const picked=new Set(states.map(([state,dir,air])=>finisherFor({state,dir,air})))
  assert.ok(picked.size>=3,[...picked].join(' '))
  for(const name of Object.keys(FINISHERS)){
    const m=MOVES[name]
    assert.ok(m,'no body move for '+name)
    assert.ok(m.length>=FOCUS.finisherTime-.2,name+' lasts '+m.length)
    // Its blows land on the fight's beats, each a contact of the body.
    const hits=m.keys(-1).filter(k=>k.c).map(k=>k.t)
    assert.deepEqual(hits,FINISHERS[name].map(b=>b.t),name+' beats')
  }
  for(const [name,c] of Object.entries(TAKEDOWNS))assert.equal(MOVES[name].c,c,name+' takedown contact')
  assert.equal(moveFor({type:'finisher',state:'down',turn:0}).name,'pindown')
  assert.equal(moveFor({type:'finisher',state:'air',turn:0}).name,'aircombo')
  assert.equal(moveFor({type:'finisher',state:'move',turn:Math.PI}).name,'reversal')
  assert.equal(moveFor({type:'takedown',state:'air'}).name,'airslam')
  assert.equal(moveFor({type:'takedown',move:takedownFor({state:'down'},1)}).name,takedownFor({state:'down'},1))
})

test('in a real fight the finisher plays as long as the fight holds the hero',()=>{
  const fight=createFight({seed:7})
  fight.start([['scrapper',2]],{x:0,y:0,z:0},{spread:3})
  fight.hero.focus=1
  const f=carried(), b=brawl(f.root,f.bones)
  const body={position:{x:0,y:0,z:0},facing:{x:0,z:1},airborne:false,speed:0}
  let locked=0, shown=0, began=false
  for(let i=0;i<60*5;i++){
    const out=fight.step(1/60,i===1?{finisher:true}:{},body)
    if(out.events.some(e=>e.type==='finisher'))began=true
    b.heard(out.events)
    f.repose()
    const on=b.apply(1/60)
    if(fight.hero.state==='finisher')locked++
    if(began&&on&&Object.keys(FINISHERS).includes(b.playing?.name))shown++
  }
  assert.ok(began)
  assert.ok(shown/60>=locked/60-.2,'body '+(shown/60).toFixed(2)+' s, lock '+(locked/60).toFixed(2)+' s')
})

test('in a real fight each finisher blow lands with the body on its beat',()=>{
  // Driven by the fight itself: one standing ahead (the flurry), one
  // behind (turned into), one on the floor, one floating. The body's own
  // clock, as each blow is heard and after, is on that blow's beat to a
  // frame: its hit-stops hold exactly as many frames as the fight's.
  const seen=new Set()
  for(const how of ['ahead','behind','down','air']){
    const fight=createFight({seed:3})
    fight.start([['scrapper',1]],{x:0,y:0,z:0},{spread:1.5})
    fight.hero.focus=1
    const foe=fight.foes[0]
    if(how==='down'){foe.state='down';foe.timer=5}
    if(how==='air'){foe.state='air';foe.timer=5;foe.rise=1.5;foe.float=3;foe.lift=0;foe.position.y=1.5}
    const f=carried(), b=brawl(f.root,f.bones)
    const body={position:{x:0,y:0,z:0},facing:{x:0,z:1},airborne:false,speed:0}
    let move=null, k=0, yaw=0
    for(let i=0;i<60*4;i++){
      const d=Math.hypot(foe.position.x,foe.position.z)||1
      // Behind: the hero looks away from him as he presses.
      const away=how==='behind'&&!move?-1:1
      body.facing={x:away*foe.position.x/d,z:away*foe.position.z/d}
      const out=fight.step(1/60,i===1?{finisher:true}:{},body)
      for(const e of out.events)if(e.type==='finisher'){move=e.move;yaw=Math.atan2(foe.position.x,foe.position.z)}
      f.root.rotation.y=yaw
      const before=b.playing?.age
      b.heard(out.events)
      for(const e of out.events)if(e.type==='hit'&&e.finisher){
        assert.equal(b.playing?.name,move,how+': body playing '+b.playing?.name)
        const t=FINISHERS[move][k++].t
        assert.ok(Math.abs(before-t)<=1/60+1e-9,how+' '+move+' beat '+(k-1)+': body at '+before.toFixed(3)+' when it landed, beat '+t)
        assert.ok(Math.abs(b.playing.age-t)<=1/60+1e-9,how+' '+move+' beat '+(k-1)+' held at '+b.playing.age.toFixed(3))
      }
      f.repose();b.apply(1/60)
    }
    assert.ok(move,how+': no finisher')
    assert.equal(k,FINISHERS[move].length,how+' '+move+': '+k+' blows')
    seen.add(move)
  }
  assert.deepEqual([...seen].sort(),['aircombo','flurry','pindown','reversal'])
})

test('in a fight the hero holds a fighting stance between blows, and lets it go after',()=>{
  const f=carried(), b=brawl(f.root,f.bones)
  const hand=()=>{f.root.updateMatrixWorld(true);return f.get('hand_l').getWorldPosition(new T.Vector3()).y}
  const hips=()=>{f.root.updateMatrixWorld(true);return f.get('hip').getWorldPosition(new T.Vector3()).y}
  f.repose();b.apply(1/60);const standHand=hand(),standHips=hips()
  b.stance(true)
  let shown=false
  for(let i=0;i<40;i++){f.repose();shown=b.apply(1/60)}
  assert.ok(shown,'the stance is posed with no move playing')
  assert.ok(hips()<standHips-.06,'weight down, knees bent: hips '+hips().toFixed(2)+' from '+standHips.toFixed(2))
  assert.ok(hand()>standHand+.3,'hands up: '+hand().toFixed(2)+' from '+standHand.toFixed(2))
  // A blow comes out of it and goes back into it, no hand whipping across
  // the frame on the way.
  b.perform({name:'jab',side:1,contact:.12})
  let last=ends(f),worst=0
  for(let i=0;i<60;i++){f.repose();b.apply(1/60);const now=ends(f);worst=Math.max(worst,travel(last,now));last=now}
  assert.ok(worst<.6,'smooth out of the stance and back: '+worst.toFixed(2)+' m in a frame')
  assert.ok(hand()>standHand+.3,'back in the stance after the blow')
  b.stance(false)
  for(let i=0;i<40;i++){f.repose();shown=b.apply(1/60)}
  assert.ok(!shown,'out of the fight, the body is the walk\'s again')
})
