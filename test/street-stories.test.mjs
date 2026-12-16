import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {STORIES,RELAY,SHARED,CHANCE,chatterOf,storyOf,overheard} from '../src/game/street/scenes.js'
import {KINDS,createStreet,STREET} from '../src/game/street/incidents.js'
import {createStory,createBarks,chooseEnding,stage,voiceOf,fits,pick,STORY,WARN} from '../src/game/street/story.js'
import {createVictim,stepVictim,thank,depart,VICTIM} from '../src/game/street/victim.js'
import {createTableau,posed,crewOf,crewLook} from '../src/game/street/tableau.js'
import {createFight} from '../src/game/combat/fight.js'
import {cast} from '../src/world/sidewalk/wardrobe.js'
import {line} from '../src/game/street/relay.js'

const beat=1/60

// Every string a story can put on screen, with where it came from.
function* lines(){
  for(const [id,s] of Object.entries(STORIES)){
    for(const r of s.relay??[])yield [id+' relay',r]
    for(const set of s.chatter??[])for(const l of set)yield [id+' chatter',voiceOf(s,l).text]
    for(const [slot,list] of Object.entries(s.barks??{}))for(const b of list)yield [id+' '+slot,typeof b==='string'?b:b[1]]
    for(const p of s.pleas??[])yield [id+' plea',voiceOf(s,p).text]
    for(const e of s.after??[]){
      for(const l of e.lines)yield [id+' after',voiceOf(s,l).text]
      if(e.lead){yield [id+' lead',e.lead.relay];yield [id+' close',e.lead.close]}
    }
    if(s.failed?.relay)yield [id+' failed',s.failed.relay]
    if(s.failed?.follow){yield [id+' follow',s.failed.follow.relay];yield [id+' follow',s.failed.follow.close]}
    for(const n of [s.crew?.name,s.crew?.lead,s.crew?.member,s.victim?.name,s.victim?.with?.name,s.place])if(n)yield [id+' name',n]
  }
  for(const [k,v] of Object.entries(RELAY))for(const r of [].concat(v))yield ['relay '+k,r]
  yield ['warn',WARN]
}

// Names that belong to other people's stories, in any case.
const FRANCHISE=/spider|spidey|marvel|batman|arkham|gotham|jarvis|insomniac|rocksteady|peter ?parker|miles ?morales|mary ?jane|aunt ?may|venom|avengers|joker|bruce ?wayne|tony ?stark|oscorp|daily ?bugle|kingpin|wilson ?fisk|octavius|osborn|web-?slinger|webhead|hammerhead|tombstone|shocker|rhino|vulture|mister ?negative|black ?cat|nightwing|robin|alfred|catwoman|harley|riddler|penguin|\bdc\b/i

test('every incident kind has a story, and every story has two endings or more',()=>{
  for(const k of KINDS){
    const s=STORIES[k.id]
    assert.ok(s,'no story for '+k.id)
    assert.ok(s.after.length>=2,k.id+' has '+s.after.length+' endings')
    assert.ok(s.relay.length>=2,k.id+' needs Relay lines that describe it')
    assert.ok(s.victim?.name,k.id+' needs someone to save')
    assert.ok(cast[s.victim.design],k.id+' victim build')
    for(const e of s.after){
      assert.ok(e.lines.length>=2,k.id+' ending too short')
      assert.ok(['walk','sit','phone','stay'].includes(e.leave),k.id+' leaves by '+e.leave)
      if(e.lead)assert.ok(KINDS.some(n=>n.id===e.lead.kind),k.id+' leads to '+e.lead.kind)
    }
    if(s.failed?.follow)assert.ok(KINDS.some(n=>n.id===s.failed.follow.kind))
    // A fight has a crew who notice, fight, lose, fall and run; and a lead
    // who can shout the notice and someone to say each of the others.
    if(k.recipe){
      assert.ok(s.crew?.lead&&s.crew?.member,k.id+' crew names')
      for(const slot of ['notice','fight','losing','down','flee'])assert.ok(s.barks[slot]?.length,k.id+' '+slot)
      assert.ok(s.barks.notice.some(b=>fits(b,true)),k.id+' notice the lead can say')
      for(const slot of ['fight','losing','down'])assert.ok(s.barks[slot].some(b=>fits(b,false)),k.id+' '+slot+' for the crew')
      assert.equal(s.chatter.length,2,k.id+' two overheard conversations')
      for(const set of s.chatter)assert.equal(set.length,3,k.id+' three lines overheard')
    }
  }
  // Three original kinds of trouble beyond the first set.
  for(const id of ['grab','carjack','racket'])assert.ok(KINDS.some(k=>k.id===id),id)
})

test('every line fits a caption and is our own',()=>{
  let n=0
  for(const [where,text] of lines()){
    n++
    assert.equal(typeof text,'string',where)
    assert.ok(text.length>0&&text.length<=90,where+' is '+text.length+' long: '+text)
    assert.ok(!FRANCHISE.test(text),where+' names someone else\'s story: '+text)
  }
  assert.ok(n>400,'a good deal of it: '+n)
  // And none in the code that says it, either.
  for(const f of ['scenes','story','victim','tableau','incidents','index','relay','hud']){
    const src=readFileSync(new URL('../src/game/street/'+f+'.js',import.meta.url),'utf8')
    assert.ok(!FRANCHISE.test(src.replace(/research\/[\w-]+\.md/g,'')),f+'.js names someone else\'s story')
  }
})

test('an ending is the same for the same incident, all of them come up, and none twice running',()=>{
  for(const [id,s] of Object.entries(STORIES)){
    const seen=new Set()
    let last=-1
    for(let n=1;n<60;n++){
      const a=chooseEnding(s,7,n,last),b=chooseEnding(s,7,n,last)
      assert.equal(a.index,b.index)
      assert.ok(a.index>=0&&a.index<s.after.length)
      assert.notEqual(a.index,last,id+' told the same ending twice running')
      seen.add(a.index)
      last=a.index
    }
    assert.equal(seen.size,s.after.length,id+' endings never told')
  }
  // About one ending in four leaves a thread to follow (research R7).
  const all=Object.values(STORIES).flatMap(s=>s.after)
  const leads=all.filter(e=>e.lead).length/all.length
  assert.ok(leads>.15&&leads<.4,'leads '+leads)
  assert.equal(pick(['a','b','c'],3,9),pick(['a','b','c'],3,9))
})

test('barks are rationed: a gap between any two, a longer one for one voice, urgent ones sooner',()=>{
  const s=STORIES.mugging,b=createBarks(4)
  assert.ok(b.say(s,'fight',1,10))
  assert.equal(b.say(s,'fight',2,10+STORY.gap-.1),null,'too soon after the last')
  assert.ok(b.say(s,'fight',2,10+STORY.gap+.1))
  assert.equal(b.say(s,'fight',1,10+STORY.gap*2+.2),null,'the same voice inside its own gap')
  assert.ok(b.say(s,'down',1,10+STORY.gap*2+.2+STORY.urgent,true),'urgent goes over the voice gap')
  // A line marked for the lead is his alone, and one for the crew is never his.
  const c=createBarks(1),said=[],lead=[]
  for(let i=0;i<20;i++){
    said.push(c.say(s,'losing',i,i*10,true,false))
    lead.push(c.say(s,'losing',100+i,i*10+5,true,true))
  }
  assert.ok(said.every(t=>t!=='I said quick. This is not quick.'))
  assert.ok(lead.every(t=>t!=='Slick Vinnie, this is not the plan!'))
  // Each slot goes through its lines before it repeats one.
  const d=createBarks(2),round=[]
  for(let i=0;i<3;i++)round.push(d.say(s,'fight',i,i*20))
  assert.equal(new Set(round).size,3)
})

test('the scene puts the crew where the fight will start them, the hostage in front of the holder',()=>{
  const spot={x:10,y:0,z:-4}
  for(const k of KINDS){
    const s=STORIES[k.id],names=crewOf(k.recipe)
    const st=stage(s,names,spot,.7)
    assert.equal(st.crew.length,names.length,k.id)
    for(const p of [...st.crew,st.victim].filter(Boolean)){
      assert.ok([p.x,p.z,p.yaw].every(Number.isFinite),k.id)
      assert.ok(Math.hypot(p.x-spot.x,p.z-spot.z)<8,k.id+' within the scene')
    }
    if(s.victim.unseen)assert.equal(st.victim,null)
    else assert.ok(st.victim,k.id+' someone to see')
  }
  const held=stage(STORIES.hostage,crewOf(KINDS.find(k=>k.id==='hostage').recipe),spot,0)
  const h=held.crew[0]
  assert.ok(Math.abs(Math.hypot(held.victim.x-h.x,held.victim.z-h.z)-.45)<1e-9)
  // Facing the hero's side (+z for a face of 0), the hostage out in front.
  assert.ok(held.victim.z>h.z)
})

// A fight with a story, fought by a simple hero: walk at the nearest,
// strike every few beats.
function play(kindId,{seed=5,until=()=>false,seconds=40,strike=true,zone:extra={}}={}){
  const kind=KINDS.find(k=>k.id===kindId)
  const story=createStory({seed})
  const zone={id:3,kind,spot:{x:0,y:0,z:0},state:'fighting',...extra}
  const hero={x:0,y:0,z:18}
  const fight=createFight({seed:seed*3})
  fight.start(kind.recipe,zone.spot,{spread:6})
  const news=[...story.arrive(zone,fight,hero,0)]
  let t=0,over=null
  for(let i=0;i<seconds*60&&!over;i++){
    t+=beat
    const out=fight.step(beat,{attack:strike&&i>90&&i%9===0},{position:hero,facing:{x:0,z:-1},airborne:false,speed:0})
    fight.hero.health=100
    const f=fight.foes.filter(f=>f.live).sort((a,b)=>Math.hypot(a.position.x-hero.x,a.position.z-hero.z)-Math.hypot(b.position.x-hero.x,b.position.z-hero.z))[0]
    if(f){const d=Math.hypot(f.position.x-hero.x,f.position.z-hero.z);if(d>2.2){hero.x+=(f.position.x-hero.x)/d*.1;hero.z+=(f.position.z-hero.z)/d*.1}}
    news.push(...story.fight(out.events,fight,t),...story.tick(t,beat,hero,fight))
    over=out.over
    if(until(story,fight,t))break
  }
  return {story,zone,hero,fight,news,t,over}
}
function after(game,seconds,fight=null){
  let t=game.t
  game.states??=new Set()
  game.closest??=Infinity
  for(let i=0;i<seconds*60;i++){
    t+=beat
    game.news.push(...game.story.tick(t,beat,game.hero,fight))
    const v=game.story.victim
    if(v){game.states.add(v.state);game.closest=Math.min(game.closest,Math.hypot(v.x-game.hero.x,v.z-game.hero.z))}
  }
  game.t=t
  return game
}

test('landing on a kidnapping: she is held in front of him, and breaks free when he is hit',()=>{
  const g=play('grab',{until:s=>s.victim.state!=='dragged'})
  const {story,fight}=g
  // The crew begin where the scene showed them, the lead shouting.
  const st=stage(STORIES.grab,fight.foes.map(f=>f.name),g.zone.spot,g.zone.face)
  assert.equal(g.news[0].type,'say')
  assert.equal(g.news[0].name,'Frankie Red')
  assert.equal(g.news[0].voice,'crew')
  const holder=fight.foes[0]
  assert.equal(story.victim.state,'flee','free once he lost his grip: '+holder.state)
  assert.ok(['flinch','stagger','air','webbed','down','out'].includes(holder.state)||!holder.live)
  assert.ok(st.crew.length===fight.foes.length)
  // She runs clear, then watches.
  after(g,6,fight)
  assert.equal(story.victim.state,'watch')
  assert.ok(Math.hypot(story.victim.x-holder.position.x,story.victim.z-holder.position.z)>4)
})

test('held, she stays held while he only winds up; free when struck',()=>{
  const story=STORIES.hostage
  const holder={id:0,live:true,state:'windup',position:{x:0,z:0},facing:0}
  const v=createVictim(story,{x:0,z:.45},'held',{holder:0,crew:5})
  stepVictim(v,beat,{foes:[holder],hero:{x:0,z:10}})
  assert.equal(v.state,'held')
  holder.position.x=2
  stepVictim(v,beat,{foes:[holder],hero:{x:0,z:10}})
  assert.ok(Math.abs(v.x-2)<1e-9&&Math.abs(v.z-VICTIM.hold)<1e-9,'dragged along')
  holder.state='flinch'
  const e=stepVictim(v,beat,{foes:[holder],hero:{x:0,z:10}})
  assert.equal(v.state,'flee')
  assert.ok(e.some(e=>e.type==='free'))
})

test('a cornered victim breaks for it once the crew are busy or half down, and backs off from one who comes close',()=>{
  const s=STORIES.mugging
  const foe=(id,x,z,state='move')=>({id,live:true,state,position:{x,z}})
  const v=createVictim(s,{x:0,z:0},'plead',{crew:3})
  const crew=[foe(0,1,0),foe(1,5,5),foe(2,6,6)]
  stepVictim(v,beat,{foes:crew,hero:{x:0,z:10}})
  assert.equal(v.state,'crawl')
  assert.ok(v.x<0,'away from him')
  crew[0].position.x=8
  for(let i=0;i<VICTIM.alone*60+2;i++)stepVictim(v,beat,{foes:crew,hero:{x:0,z:10}})
  assert.equal(v.state,'flee')
  const w=createVictim(s,{x:0,z:0},'cower',{crew:4})
  const four=[foe(0,1,1),foe(1,1,-1),foe(2,-1,1),foe(3,-1,-1)]
  four[0].live=four[1].live=false
  stepVictim(w,beat,{foes:four,hero:{x:0,z:10}})
  assert.equal(w.state,'flee')
})

test('someone about to be hit from off screen: the victim shouts once a fight',()=>{
  const g=play('mugging',{seconds:.1,strike:false})
  const {story,fight}=g
  story.victim.state='watch'
  fight.foes[1].state='windup'
  fight.foes[1].seen=0
  const said=[]
  for(let i=0;i<120;i++)said.push(...story.tick(3+i*beat,beat,g.hero,fight))
  const warn=said.filter(n=>n.text===WARN)
  assert.equal(warn.length,1)
  assert.equal(warn[0].name,'Mr. Lewis')
  assert.equal(warn[0].voice,'victim')
})

test('won: the one saved comes over, says their piece, and goes; a lead calls in the next',()=>{
  // Pick an incident whose ending leaves a thread, and one that does not.
  const id=[...Array(40).keys()].find(n=>chooseEnding(STORIES.mugging,5,n).ending.lead)
  const plain=[...Array(40).keys()].find(n=>!chooseEnding(STORIES.mugging,5,n).ending.lead)
  for(const [n,lead] of [[id,true],[plain,false]]){
    const g=play('mugging',{seconds:60})
    g.zone.id=n
    assert.equal(g.over,'won','the fight was won')
    g.story.cleared(g.zone,g.hero,g.t)
    const v=g.story.victim
    assert.equal(v.state,'thank')
    const ending=chooseEnding(STORIES.mugging,5,n).ending
    after(g,STORY.most+ending.lines.length*STORY.line+STORY.linger+2)
    const told=g.news.filter(x=>x.type==='say'&&x.voice==='victim').map(x=>x.text)
    for(const l of ending.lines)assert.ok(told.includes(voiceOf(STORIES.mugging,l).text),'said: '+l)
    assert.ok(g.states.has('talk')&&g.closest<=VICTIM.talk+.01,'came over to the hero')
    assert.ok(['leave','sit','phone','stay','gone'].includes(v.state),'and went: '+v.state)
    const follow=g.news.find(x=>x.type==='follow')
    if(lead){assert.ok(follow,'a lead');assert.equal(follow.kind,ending.lead.kind);assert.equal(follow.relay,ending.lead.relay)}
    else{assert.ok(!follow);assert.ok(g.news.some(x=>x.type==='relay'),'Relay signs off')}
  }
})

test('lost a kidnapping while she is still held: Relay tracks the van, and it turns up again',()=>{
  const g=play('grab',{seconds:.5,strike:false})
  assert.ok(['held','dragged'].includes(g.story.victim.state))
  const out=g.story.failed(g.zone,g.t)
  assert.equal(out[0].type,'relay')
  assert.equal(out[0].text,STORIES.grab.failed.relay)
  assert.equal(g.story.victim.state,'gone','taken')
  after(g,STORY.follow+.1)
  assert.equal(g.story.victim,null,'and out of the picture')
  const f=g.news.find(x=>x.type==='follow')
  assert.ok(f)
  assert.equal(f.kind,STORIES.grab.failed.follow.kind)
  // Lost after she got away: no trail, a small mercy.
  const h=play('grab',{until:s=>s.victim.state==='flee'})
  const out2=h.story.failed(h.zone,h.t)
  assert.match(out2[0].text,/Inez Alvarez got clear/)
  after(h,STORY.follow+.1)
  assert.ok(!h.news.some(x=>x.type==='follow'))
})

test('a rescue: the trapped person calls out, and once out says their piece',()=>{
  const story=createStory({seed:2})
  const kind=KINDS.find(k=>k.id==='crash')
  const zone={id:4,kind,spot:{x:0,y:0,z:0},state:'fighting'}
  const hero={x:0,y:0,z:2}
  const said=story.arrive(zone,null,hero,0)
  assert.equal(said[0].name,'Daisy')
  assert.equal(story.victim.state,'trapped')
  story.cleared(zone,hero,1)
  const news=[]
  for(let t=1;t<20;t+=beat)news.push(...story.tick(t,beat,hero,null))
  assert.ok(news.filter(n=>n.type==='say'&&n.name==='Daisy').length>=2)
})

test('on the street: the crew are overheard from close by before they notice, a line at a time',()=>{
  const street=createStreet({seed:4})
  for(let i=0;!street.incident&&i<3600;i++)street.step(beat,{x:0,y:0,z:i*.5,heading:{x:1,z:0},moved:.5})
  const zone=street.incident
  const s=STORIES[zone.kind.id]
  const lines=chatterOf(s,zone.id)
  // Waiting 40 m off, on the street: not yet in reach, close enough to hear.
  const by={x:zone.spot.x+40,y:zone.spot.y,z:zone.spot.z,moved:0}
  const log=[]
  for(let i=0;i<20*60;i++)for(const e of street.step(beat,by))log.push({...e,i})
  const heard=log.filter(e=>e.type==='chatter')
  assert.equal(heard.length,lines.length)
  assert.deepEqual(heard.map(e=>e.line),lines.map((_,i)=>i))
  assert.equal(log.filter(e=>e.type==='close').length,1)
  assert.ok(heard[1].i-heard[0].i>=STREET.chatter*60-1)
  assert.ok(Number.isFinite(zone.face),'the scene faces the hero')
})

test('a lead puts a new incident a little ahead, carrying what Relay says of it',()=>{
  const street=createStreet({seed:6})
  const e=street.follow('menace',{x:0,y:0,z:0,heading:{x:0,z:1}},{thread:{relay:'Over there',close:'Done'}})
  assert.equal(e.type,'scanner')
  assert.equal(e.incident.kind.id,'menace')
  assert.ok(e.incident.spot.z>=STREET.lead[0]&&e.incident.spot.z<=STREET.lead[1])
  assert.equal(e.incident.thread.relay,'Over there')
  assert.ok(street.zones.includes(e.incident))
  assert.equal(street.follow('nothing',{x:0,z:0}),null)
  const story=createStory({seed:6})
  assert.equal(story.scanner(e.incident),'Over there')
})

test('Relay reads its own lines and a story call cleanly',()=>{
  assert.equal(line({type:'relay',text:'Victim safe'},{x:0,z:0}),'Victim safe.')
  assert.equal(line({type:'relay',text:'Done.'},{x:0,z:0}),'Done.')
  assert.equal(line({type:'scanner',text:'Mugging in an alley. One victim, an older man.',spot:{x:0,z:100}},{x:0,z:0}),
    'Mugging in an alley. One victim, an older man. 100 metres, north.')
  assert.equal(line({type:'say',text:'Hold still!'},{x:0,z:0}),null)
})

test('the scene and the saved are drawn, and pose cleanly through the pedestrian renderer',async()=>{
  const {pose}=await import('../src/world/sidewalk/pose.js')
  for(const name of ['loom','watch','hold','drag','brawl','lounge','tug','aim','clock','roof','clipboard','folded','pour','smash','pry','carry','snarl',
    'surrender','reach','defiant','wave','parcel','bound','plead','cower','crawl','held','dragged','trapped','watching','sit','phone','talk','stay']){
    for(const g of [null,'bow','heart','wave','shrug','point','hold']){
      const c=posed(name,1.3,4,g)
      for(const k of ['hips','chest','head','off'])assert.ok(c[k].every(Number.isFinite),name)
      assert.ok(c.arms.at.flat().every(Number.isFinite),name)
    }
  }
  const draw=createTableau({looks:{melee:[11,19,16,25],ranged:[24,22],heavy:[9,23,15]},tip(){}})
  const buffer=new Float32Array(16*12)
  for(const k of KINDS){
    const zone={id:2,kind:k,spot:{x:0,y:0,z:0},state:'waiting',face:0}
    const visible=[]
    draw(1,{zones:[zone],victim:null},{x:0,z:30},visible)
    const flying=crewOf(k.recipe).filter(n=>n==='kite').length
    const people=crewOf(k.recipe).length-flying+(STORIES[k.id].victim.unseen?0:1)+(STORIES[k.id].victim.with?1:0)
    assert.equal(visible.length,people,k.id)
    for(const a of visible){pose(a,1,buffer,0);assert.ok(buffer.every(Number.isFinite),k.id)}
  }
  // The saved person, every way they can be.
  const v=createVictim(STORIES.mugging,{x:0,z:0,id:1},'plead')
  for(const state of ['held','dragged','plead','cower','crawl','flee','watch','trapped','thank','talk','leave','sit','phone','stay']){
    v.state=state;v.moving=state==='thank'?1.4:0;v.gesture='bow'
    const visible=[]
    draw(2,{zones:[],victim:v},{x:0,z:5},visible)
    assert.equal(visible.length,1,state)
    pose(visible[0],2,buffer,0)
    assert.ok(buffer.every(Number.isFinite),state)
  }
  thank(v,{gesture:'wave',leave:'sit'});depart(v)
  assert.equal(v.state,'sit')
})

test('in the game: the call describes it, the crew are overheard, and the one saved has their say',async()=>{
  const {createStreetLife}=await import('../src/game/street/index.js')
  const life=createStreetLife({},{seed:3})
  const m={position:{x:53,y:-19.2,z:-100},velocity:{x:0,y:0,z:0},yaw:0,action:{mode:'ground'}}
  const walk=(to,speed)=>{const dx=to.x-m.position.x,dz=to.z-m.position.z,d=Math.hypot(dx,dz);if(d<.05)return;const s=Math.min(speed*beat,d);m.position.x+=dx/d*s;m.position.z+=dz/d*s;m.velocity.x=dx/d*speed;m.velocity.z=dz/d*speed;m.yaw=Math.atan2(dx,dz)}
  const news=[]
  let t=0
  for(let i=0;i<90/beat;i++){
    t+=beat
    let input={}
    m.velocity.x=m.velocity.z=0
    if(life.fight){
      life.fight.hero.health=100
      const f=life.fight.foes.filter(f=>f.live).sort((a,b)=>Math.hypot(a.position.x-m.position.x,a.position.z-m.position.z)-Math.hypot(b.position.x-m.position.x,b.position.z-m.position.z))[0]
      if(f){m.yaw=Math.atan2(f.position.x-m.position.x,f.position.z-m.position.z);if(Math.hypot(f.position.x-m.position.x,f.position.z-m.position.z)>2.5)walk(f.position,6);input={attack:i%8===0}}
    }else if(life.rescue){walk(life.rescue.incident.spot,6);input={web:true}}
    else if(life.victim&&!['leave','gone','sit','stay','phone'].includes(life.victim.state)){}
    else if(life.incident)walk(life.incident.spot,Math.hypot(life.incident.spot.x-m.position.x,life.incident.spot.z-m.position.z)<70?4:30)
    else walk({x:53,y:0,z:m.position.z+100},30)
    life.step(t,beat,m,input,{view:0})
    for(let n;(n=life.poll());)news.push({...n,t})
  }
  const scanner=news.find(n=>n.type==='scanner')
  const story=Object.values(STORIES).find(s=>s.relay.includes(scanner.text))
  assert.ok(story,'the call is the story\'s own: '+scanner.text)
  const cleared=news.findIndex(n=>n.type==='cleared')
  assert.ok(cleared>0)
  const next=news.findIndex((n,i)=>i>cleared&&(n.type==='scanner'||n.type==='say'&&n.voice==='crew'))
  const before=news.slice(0,cleared),later=news.slice(cleared,next<0?undefined:next)
  assert.ok(before.some(n=>n.type==='say'&&n.voice==='crew'),'the crew spoke')
  assert.ok(before.some(n=>n.type==='relay'),'Relay said they were close')
  const saved=later.filter(n=>n.type==='say'&&n.voice==='victim')
  assert.ok(saved.length>=2,'the one saved said their piece')
  assert.ok(saved.every(n=>n.name===story.victim.name))
})

// The kind of trouble a story is: its own key, or the kind a follow-up names.
const kindOf=id=>KINDS.find(k=>k.id===(STORIES[id].kind??id))
const crewed=Object.keys(STORIES).filter(id=>kindOf(id)?.recipe)

test('every follow-up is a whole story of its own, of a kind that exists',()=>{
  const follow=Object.keys(STORIES).filter(id=>!KINDS.some(k=>k.id===id))
  assert.ok(follow.length>=6,'follow-ups: '+follow)
  for(const id of follow){
    const s=STORIES[id],k=kindOf(id)
    assert.ok(k,id+' is a kind of trouble: '+s.kind)
    assert.ok(s.victim?.name&&cast[s.victim.design],id+' someone to save')
    assert.ok(s.relay.length>=2&&s.after.length>=2&&s.failed?.relay,id)
    assert.ok(s.place,id+' a place')
    for(const e of s.after)assert.ok(e.lines.length>=2&&['walk','sit','phone','stay'].includes(e.leave),id)
    if(k.recipe){
      assert.ok(s.crew?.lead&&s.crew?.member,id+' crew names')
      for(const slot of ['notice','fight','losing','down','flee'])assert.ok(s.barks[slot]?.length,id+' '+slot)
      assert.ok(s.barks.notice.some(b=>fits(b,true)),id)
      for(const slot of ['fight','losing','down'])assert.ok(s.barks[slot].some(b=>fits(b,false)),id+' '+slot)
      assert.equal(s.chatter.length,2,id)
      for(const set of s.chatter)assert.equal(set.length,3,id)
    }
  }
})

test('a lead sends the hero into the story it promised, never back into the one it came from',()=>{
  // Every lead and every lost fight's trail, with the story it lands in.
  const leads=[]
  for(const [id,s] of Object.entries(STORIES)){
    for(const e of s.after)if(e.lead)leads.push([id,e.lead])
    if(s.failed?.follow)leads.push([id,s.failed.follow])
  }
  assert.ok(leads.length>=10)
  const names=t=>[t.victim?.name,...(t.victim?.name??'').split(' ').filter(w=>w.length>3&&!w.endsWith('.')),
    t.crew?.name,t.crew?.name?.replace(/^The /,''),t.crew?.lead,t.place].filter(Boolean)
  for(const [from,lead] of leads){
    const zone={id:1,kind:KINDS.find(k=>k.id===lead.kind),thread:{story:lead.story}}
    const target=storyOf(zone)
    const to=Object.keys(STORIES).find(id=>STORIES[id]===target)
    assert.ok(target,from+' leads nowhere')
    assert.equal(STORIES[to].kind??to,lead.kind,from+' leads to '+to+' of another kind')
    // Not itself, and not back to the kind it was sent from.
    assert.notEqual(to,from,from+' leads back to itself')
    assert.notEqual(to,STORIES[from].kind,from+' leads back to where it came from')
    // What Relay says of it names someone or somewhere in that story.
    const said=lead.relay+' '+lead.close
    assert.ok(names(target).some(n=>said.includes(n)),from+' -> '+to+': "'+said+'" names none of '+names(target))
  }
  // The ones that used to land in the wrong story.
  const land=(from,pick)=>{const l=pick(STORIES[from]);return storyOf({kind:{id:l.kind},thread:{story:l.story}})}
  const thread=s=>s.after.find(e=>e.lead).lead
  assert.equal(land('grab',s=>s.failed.follow).victim.name,'Inez Alvarez')
  assert.equal(land('grab',s=>s.failed.follow).crew,STORIES.grab.crew)
  assert.equal(land('carjack',thread).place,'chop shop')
  assert.equal(land('collapse',thread).place,'site')
  assert.equal(land('robbery',thread).crew,STORIES.robbery.crew)
  assert.equal(land('grab',thread).crew,STORIES.grab.crew)
  assert.notEqual(land('racket',thread),STORIES.racket)
  // Number four on the list leads nowhere: the chain does not loop on Rosa.
  assert.ok(!STORIES.flowerstall.after.some(e=>e.lead?.kind==='racket'))
})

test('a follow-up plays its own story: the call, the talk, the person, the ending',()=>{
  const story=createStory({seed:9})
  const street=createStreet({seed:9})
  const lead=STORIES.grab.failed.follow
  const e=street.follow(lead.kind,{x:0,y:0,z:0,heading:{x:0,z:1}},{thread:{relay:lead.relay,close:lead.close,story:lead.story}})
  const zone=e.incident
  assert.equal(story.scanner(zone),lead.relay)
  // Overheard: the market's own talk, by the couriers.
  const by={x:zone.spot.x+30,y:zone.spot.y,z:zone.spot.z,moved:0}
  const heard=[]
  for(let i=0;i<20*60;i++)for(const x of street.step(beat,by))heard.push(...story.heard(x))
  const said=heard.filter(n=>n.type==='say').map(n=>n.text)
  assert.deepEqual(said,chatterOf(STORIES.market,zone.id).map(l=>voiceOf(STORIES.market,l).text))
  // In the fight: Ines held in front of Frankie Red.
  const fight=createFight({seed:4})
  fight.start(zone.kind.recipe,zone.spot,{spread:6})
  const out=story.arrive(zone,fight,{x:zone.spot.x,y:0,z:zone.spot.z+18},0)
  assert.equal(out[0].name,'Frankie Red')
  assert.equal(story.victim.name,'Inez Alvarez')
  assert.equal(story.victim.state,'held')
  assert.equal(story.scene.story,STORIES.market)
  // Won: her ending, then the thread closes.
  story.cleared(zone,{x:zone.spot.x,z:zone.spot.z+2},1)
  const news=[]
  for(let t=1;t<40;t+=beat)news.push(...story.tick(t,beat,{x:zone.spot.x,z:zone.spot.z+2},null))
  const told=news.filter(n=>n.type==='say'&&!STORIES.market.pleas.includes(n.text)).map(n=>n.text)
  assert.ok(told.length>=2&&told.every(l=>STORIES.market.after.some(e=>e.lines.some(x=>voiceOf(STORIES.market,x).text===l))),told.join(' | '))
  assert.ok(news.some(n=>n.type==='relay'&&n.text===lead.close),'the thread closes')
})

test('the thread that brought the hero closes even when this one leaves a lead of its own',()=>{
  const n=[...Array(60).keys()].find(n=>chooseEnding(STORIES.market,5,n).ending.lead)
  const story=createStory({seed:5})
  const zone={id:n,kind:KINDS.find(k=>k.id==='hostage'),spot:{x:0,y:0,z:0},state:'fighting',
    thread:{story:'market',relay:'r',close:'Ines is out of the van.'}}
  story.arrive(zone,null,{x:0,z:5},0)
  story.cleared(zone,{x:0,z:5},1)
  const news=[]
  for(let t=1;t<40;t+=beat)news.push(...story.tick(t,beat,{x:0,z:5},null))
  const close=news.findIndex(x=>x.type==='relay'&&x.text==='Ines is out of the van.')
  const follow=news.findIndex(x=>x.type==='follow')
  assert.ok(close>=0,'closed')
  assert.ok(follow>close,'and the new lead after it')
  assert.equal(news[follow].story,'lockup')
  assert.ok(!news.some(x=>x.type==='relay'&&RELAY.safe.includes(x.text)),'no sign-off over it')
})

test('every crew has a picture of its own, told apart from a perch',()=>{
  const shared=new Set(SHARED.map(p=>p.slice().sort().join()))
  for(let i=0;i<crewed.length;i++)for(let j=i+1;j<crewed.length;j++){
    const a=crewed[i],b=crewed[j]
    if(STORIES[a].scene!==STORIES[b].scene)continue
    assert.ok(shared.has([a,b].sort().join()),a+' and '+b+' look the same: '+STORIES[a].scene)
  }
  // The six that were one picture are six now.
  const six=['mugging','robbery','carjack','racket','cinders','menace'].map(id=>STORIES[id].scene)
  assert.equal(new Set(six).size,6)
  // And each one lays out cleanly: everyone placed, nobody on top of anybody.
  const spot={x:3,y:0,z:5}
  for(const id of Object.keys(STORIES)){
    const k=kindOf(id),names=crewOf(k.recipe)
    for(const face of [0,1.1,-2.4]){
      const st=stage(STORIES[id],names,spot,face)
      assert.equal(st.crew.length,names.length,id)
      const all=[...st.crew,st.victim,st.companion].filter(Boolean)
      for(const p of all){
        assert.ok([p.x,p.z,p.yaw].every(Number.isFinite),id)
        assert.ok(Math.hypot(p.x-spot.x,p.z-spot.z)<8,id+' within the scene')
        assert.ok(p.pose,id+' a pose')
      }
      for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++)
        assert.ok(Math.hypot(all[i].x-all[j].x,all[i].z-all[j].z)>.4,id+' two people in one place: '+i+','+j)
    }
  }
  // The scenes the research asked for, pose by pose.
  const at=(id,face=0)=>stage(STORIES[id],crewOf(kindOf(id).recipe),spot,face)
  const robbery=at('robbery')
  assert.equal(robbery.victim.pose,'surrender')
  assert.equal(robbery.companion.pose,'cower')
  assert.equal(robbery.crew.at(-1).pose,'watch','a lookout on the street')
  assert.ok(robbery.crew.slice(0,-1).every(p=>p.z>robbery.victim.z),'a line between the hero and the shop')
  const car=at('carjack')
  assert.deepEqual([car.crew[0].pose,car.crew[1].pose,car.victim.pose],['tug','roof','reach'])
  const stall=at('racket')
  assert.deepEqual([stall.crew[0].pose,stall.crew[1].pose,stall.crew[2].pose,stall.victim.pose],['clipboard','folded','folded','defiant'])
  const cans=at('cinders')
  assert.deepEqual([cans.crew[0].pose,cans.crew[1].pose,cans.victim.pose],['pour','pour','wave'])
  assert.ok(Math.hypot(cans.victim.x-cans.crew[0].x,cans.victim.z-cans.crew[0].z)>2.5,'the watchman a few metres off')
  const smash=at('menace')
  assert.equal(smash.crew[0].pose,'smash')
  assert.equal(smash.victim.pose,'cower')
  assert.ok(smash.crew.slice(1).every(p=>p.pose==='folded'||p.pose==='watch'),'his men watching')
})

test('each crew dresses as itself, and the scene dresses fighter k as crewLook says for foe k',()=>{
  const LOOKS={melee:[11,19,16,25],ranged:[24,22],heavy:[9,23,15]}
  // Different crews, different clothes: what they wear most differs.
  const firsts=new Map()
  for(const id of crewed){
    const crew=STORIES[id].crew,look=crew.look
    assert.ok(look?.melee?.length,id+' has a look')
    for(const [d,c] of Object.values(look).flatMap(l=>typeof l[0]==='number'?[l]:l)){
      assert.ok(cast[d]&&cast[d].prop==='none',id+' dressed in a build with empty hands: '+d)
      assert.ok(c>=0&&c<4,id)
    }
    const key=look.melee[0].join()
    if(firsts.has(key))assert.equal(firsts.get(key),crew.name,id+' dresses like '+firsts.get(key))
    firsts.set(key,crew.name)
  }
  assert.ok(new Set([...firsts.values()]).size>=12)
  // A crew in more than one story wears the same in each.
  assert.deepEqual(crewLook(STORIES.grab,'scrapper',0,LOOKS),crewLook(STORIES.market,'scrapper',0,LOOKS))
  assert.equal(crewLook(STORIES.grab,'scrapper',0,LOOKS).design,crewLook(STORIES.lockup,'bulwark',0,LOOKS).design,'the same lead')
  // What the scene draws for fighter k is what crewLook says for foe k, so
  // a figures.js that dresses a foe by crewLook(story, f.name, f.id) shows
  // the crew it showed from the perch.
  const draw=createTableau({looks:LOOKS,tip(){}})
  for(const [n,id] of Object.keys(STORIES).entries()){
    const k=kindOf(id)
    if(!k.recipe)continue
    const zone={id:n,kind:k,spot:{x:0,y:0,z:0},state:'waiting',face:0,thread:{story:id}}
    const visible=[]
    draw(1,{zones:[zone],victim:null},{x:0,z:30},visible)
    const fight=createFight({seed:3})
    fight.start(k.recipe,zone.spot,{spread:6})
    const foes=fight.foes.filter(f=>f.name!=='kite')
    for(let i=0;i<foes.length;i++){
      const f=foes[i],look=crewLook(storyOf(zone),f.name,f.id,LOOKS)
      assert.equal(visible[i].design,look.design,id+' foe '+f.id)
      assert.deepEqual(visible[i].dyes,look.dyes,id+' foe '+f.id)
      assert.equal(visible[i].scale,look.scale,id+' foe '+f.id)
    }
  }
  // No look: the fight's own pools, as before.
  assert.equal(crewLook(null,'scrapper',2,LOOKS).design,LOOKS.melee[2])
})

test('the one with the victim stays in the picture through the fight and walks off with them',()=>{
  const draw=createTableau({looks:{melee:[11,19,16,25],ranged:[24,22],heavy:[9,23,15]},tip(){}})
  const kind=KINDS.find(k=>k.id==='robbery')
  const id=[...Array(60).keys()].find(n=>chooseEnding(STORIES.robbery,1,n).ending.leave==='walk')
  const zone={id,kind,spot:{x:0,y:0,z:0},state:'fighting',face:0}
  const story=createStory({seed:1})
  const fight=createFight({seed:2})
  fight.start(kind.recipe,zone.spot,{spread:6})
  story.arrive(zone,fight,{x:0,z:18},0)
  const life={zones:[],get victim(){return story.victim},get scene(){return story.scene}}
  let t=1
  const during=[];draw(t,life,{x:0,z:18},during)
  assert.equal(during.length,2,'Tony and Gina')
  story.cleared(zone,{x:0,z:3},2)
  let walked=false,seen=0
  for(t=2;t<80;t+=beat){
    story.tick(t,beat,{x:0,z:3},null)
    const v=[];draw(t,life,{x:0,z:3},v)
    if(v.length===2){seen++;if(v[1].role==='walk')walked=true}
  }
  assert.ok(seen>60,'there after')
  assert.ok(walked,'and walked off with him')
  assert.equal(story.victim,null)
  const gone=[];draw(t,life,{x:0,z:3},gone)
  assert.equal(gone.length,0)
})

test('the victim holds the scene\'s pose only until they first move',()=>{
  const v=createVictim(STORIES.carjack,{x:0,z:0,id:1,pose:'reach'},'plead')
  assert.equal(v.look,'reach')
  v.state='crawl'
  stepVictim(v,beat,{hero:{x:0,z:5}})
  assert.equal(v.look,null)
  v.state='cower'
  stepVictim(v,beat,{hero:{x:0,z:5}})
  assert.equal(v.look,null,'cowering again is cowering')
})

// The fight's own figures (figures.js), one frame of them, for a story.
async function fightFigures(id,seed=2){
  const {streetFigures,LOOKS}=await import('../src/game/street/figures.js')
  const k=kindOf(id)
  const zone={id:3,kind:k,spot:{x:0,y:0,z:0},state:'fighting',face:0,thread:id===k.id?undefined:{story:id}}
  const story=createStory({seed:1})
  const fight=createFight({seed})
  fight.start(k.recipe,zone.spot,{spread:6})
  story.arrive(zone,fight,{x:0,z:18},0)
  const ctx={},life={fight,zones:[],get victim(){return story.victim},get scene(){return story.scene}}
  streetFigures(ctx,life)
  const visible=[]
  ctx.sidewalkGuests[0](1,beat,{position:{x:0,y:2,z:30}},{x:0,y:0,z:18},visible)
  return {foes:visible.filter(a=>a.foe),zone,LOOKS}
}
// figures.js is not this file's to change: until its foe figures are dressed
// by crewLook (the four-line patch in this work's notes), this one is a todo
// and says so, and once they are it is an ordinary test.
const dressed=readFileSync(new URL('../src/game/street/figures.js',import.meta.url),'utf8').includes('crewLook(')
test('landing changes nobody\'s coat: the fight dresses each foe as the scene did',
  {todo:dressed?false:'figures.js still dresses foes from its own pools: apply the crewLook patch'},async()=>{
  for(const id of ['robbery','racket','grab','canalyard','busstop','derby']){
    const {foes,zone,LOOKS}=await fightFigures(id)
    assert.ok(foes.length>=3,id)
    for(const a of foes){
      const look=crewLook(storyOf(zone),a.foe.name,a.foe.id,LOOKS)
      assert.equal(a.design,look.design,id+' foe '+a.foe.id)
      assert.deepEqual(a.dyes,look.dyes,id+' foe '+a.foe.id)
      assert.equal(a.scale,look.scale,id+' foe '+a.foe.id)
    }
  }
})

// A run of the street: travel, and every incident reached is won or lost at
// once. Returns the incidents in the order they were called in.
function street(seed,{win=false,count=12}={}){
  const st=createStreet({seed})
  const hero={x:0,y:0,z:0,heading:{x:0,z:1},moved:0}
  const called=[]
  for(let i=0;i<4e5&&called.length<count;i++){
    hero.z+=.5;hero.moved=.5
    for(const e of st.step(.05,hero)){
      if(e.type==='scanner')called.push(e.incident)
      if(e.type==='arrive'){let out;do out=st.settle(win?'won':'failed');while(out[0]?.type==='wave')}
    }
  }
  return called
}

test('the street does not send the same person twice running, nor three times in twelve',()=>{
  for(const win of [false,true])for(let seed=1;seed<=20;seed++){
    const run=street(seed,{win})
    assert.equal(run.length,12)
    const names=run.map(z=>storyOf(z).victim.name)
    for(let i=1;i<names.length;i++)assert.notEqual(names[i],names[i-1],'seed '+seed+(win?' won':' lost')+': '+names.join(', '))
    const counts=new Map()
    for(const n of names)counts.set(n,(counts.get(n)??0)+1)
    for(const [n,c] of counts)assert.ok(c<=2,'seed '+seed+(win?' won':' lost')+': '+n+' '+c+' times in '+names.join(', '))
    // Nor the same kind twice running.
    for(let i=1;i<run.length;i++)assert.notEqual(run[i].kind.id,run[i-1].kind.id,'seed '+seed)
  }
  // Every chance story comes up, and is a whole story of its kind.
  const seen=new Set()
  for(let seed=1;seed<=20;seed++)for(const z of street(seed,{win:true,count:30}))seen.add(Object.keys(STORIES).find(id=>STORIES[id]===storyOf(z)))
  for(const [kind,ids] of Object.entries(CHANCE)){
    assert.equal(ids[0],kind)
    for(const id of ids){
      assert.ok(seen.has(id),id+' never turned up')
      assert.equal(kindOf(id).id,kind,id)
      if(id!==kind)assert.notEqual(STORIES[id].victim.name,STORIES[kind].victim.name,id)
    }
  }
})

test('a story met again has the other conversation going this time',()=>{
  const run=street(3,{win:true,count:40})
  const by=new Map()
  for(const z of run){const s=storyOf(z);if(!by.has(s))by.set(s,[]);by.get(s).push(z)}
  let checked=0
  for(const [s,zones] of by){
    if(!s.chatter||zones.length<2)continue
    for(let i=1;i<zones.length;i++)assert.notDeepEqual(overheard(zones[i]),overheard(zones[i-1]))
    checked++
  }
  assert.ok(checked>=2,'stories met twice: '+checked)
})

test('the one saved says their piece face to face, and a hero long gone hears it from Relay',()=>{
  for(const id of ['robbery','mugging','busstop','derby']){
    const kind=kindOf(id)
    const g=play(kind.id,{seconds:90,zone:id===kind.id?{}:{thread:{story:id}}})
    assert.equal(g.over,'won',id)
    const story=storyOf(g.zone)
    assert.equal(story,STORIES[id])
    g.story.cleared(g.zone,g.hero,g.t)
    const v=g.story.victim
    const start=Math.hypot(v.x-g.hero.x,v.z-g.hero.z)
    const ending=new Set(story.after.flatMap(e=>e.lines).map(l=>voiceOf(story,l).text))
    let said=0,t=g.t
    for(let i=0;i<40*60;i++){
      t+=beat
      for(const n of g.story.tick(t,beat,g.hero,null)){
        if(n.type!=='say'||!ending.has(n.text))continue
        said++
        const w=g.story.victim
        assert.equal(w.state,'talk',id+': "'+n.text+'" said while '+w.state)
        assert.ok(Math.hypot(w.x-g.hero.x,w.z-g.hero.z)<=3,id+' said from '+Math.hypot(w.x-g.hero.x,w.z-g.hero.z).toFixed(1)+' m')
      }
    }
    assert.ok(said>=2,id+' said '+said+' lines, from '+start.toFixed(1)+' m off')
  }
  // Waiting for them is not dead air: from 40 m off, running back to a
  // hero who stands still, the first line comes in about eight seconds.
  for(const id of ['robbery','derby']){
    const kind=kindOf(id)
    const g=play(kind.id,{seconds:90,zone:id===kind.id?{}:{thread:{story:id}}})
    const story=storyOf(g.zone)
    const ending=new Set(story.after.flatMap(e=>e.lines).map(l=>voiceOf(story,l).text))
    const v=g.story.victim
    v.x=g.hero.x+40;v.z=g.hero.z
    g.story.cleared(g.zone,g.hero,g.t)
    let t=g.t,first=null
    for(let i=0;i<20*60&&first===null;i++){
      t+=beat
      for(const n of g.story.tick(t,beat,g.hero,null))if(n.type==='say'&&ending.has(n.text))first=t-g.t
    }
    assert.ok(first!==null&&first<=8.5,id+': first line '+(first?.toFixed(1) ?? 'never')+' s after the clear')
  }
  // Gone at a run before they reach you: no caption from down the road,
  // Relay passes the thanks on, and a lead still comes in.
  const n=[...Array(60).keys()].find(n=>chooseEnding(STORIES.mugging,5,n).ending.lead)
  const g=play('mugging',{seconds:90})
  g.zone.id=n
  g.story.cleared(g.zone,g.hero,g.t)
  const news=[]
  let t=g.t
  for(let i=0;i<40*60;i++){t+=beat;g.hero.z+=15*beat;news.push(...g.story.tick(t,beat,g.hero,null))}
  assert.ok(!news.some(x=>x.type==='say'&&x.voice==='victim'),'no lines from far off')
  const passed=news.find(x=>x.type==='relay'&&x.text.includes('Mr. Lewis'))
  assert.ok(passed,'Relay passes it on: '+news.map(x=>x.text).join(' | '))
  assert.ok(news.some(x=>x.type==='follow'),'and the lead still comes in')
  assert.ok(!news.some(x=>x.type==='relay'&&RELAY.safe.includes(x.text)),'no sign-off over it')
})

test('a long fight goes quieter instead of round its lines again',()=>{
  const story={barks:{fight:['one','two','three']}}
  const b=createBarks(4)
  const times=[]
  for(let t=0;t<180;t+=.05){
    const line=b.say(story,'fight','f'+Math.floor(t*20),t)
    if(line)times.push(t)
  }
  const gaps=times.slice(1).map((t,i)=>t-times[i])
  // The first time round at the usual pace; after that each gap is longer.
  for(let i=story.barks.fight.length;i<gaps.length;i++)assert.ok(gaps[i]>=gaps[i-1]-1e-6,'gaps '+gaps.map(g=>g.toFixed(1)))
  assert.ok(gaps.at(-1)>=STORY.every[0]+STORY.tire*(times.length-story.barks.fight.length-1)-.1)
  assert.ok(times.length<24,'said '+times.length+' in three minutes')
  // Every story with a long fight has lines enough before it repeats.
  for(const id of ['robbery','standoff','pack','cinders','menace','market','lockup','chopshop','site','canalyard','flowerstall'])
    assert.ok(STORIES[id].barks.fight.length>=5,id+' has '+STORIES[id].barks.fight.length+' fight lines')
})
