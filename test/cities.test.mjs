// Two cities: which one a page builds, and the title card that names it,
// which the first move or a few seconds of play takes away.
import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'

const stored=new Map()
globalThis.localStorage={getItem:k=>stored.get(k)??null,setItem:(k,v)=>stored.set(k,String(v))}
globalThis.__SITE__={origin:'https://example.com',title:'swing city'}
const map=await import('../src/map.js')
const {createRoutes,titleTime}=await import('../src/game/routes.js')
const loop=await import('../src/game/routes/course.js')

test('cities: Manhattan for a new player, the last city after, and never the address',()=>{
  stored.clear()
  assert.equal(map.chosenMap(''),'manhattan')
  assert.equal(map.chosenMap('?map=sunset'),'manhattan')
  map.remember('sunset')
  assert.equal(stored.get('swing-map'),'sunset')
  assert.equal(map.chosenMap(''),'sunset')
  assert.equal(map.chosenMap('?map=manhattan'),'sunset')
  assert.equal(map.chosenMap('?proof&map=manhattan'),'sunset')
  // An unknown stored value is not a city.
  stored.set('swing-map','brooklyn')
  assert.equal(map.chosenMap(''),'manhattan')
})

test('cities: a browser that keeps nothing gets Manhattan',()=>{
  const kept=globalThis.localStorage
  try{
    globalThis.localStorage={getItem(){throw new Error('blocked')},setItem(){throw new Error('blocked')}}
    assert.equal(map.chosenMap(''),'manhattan')
    assert.doesNotThrow(()=>map.remember('sunset'))
    delete globalThis.localStorage
    assert.equal(map.chosenMap(''),'manhattan')
  }finally{globalThis.localStorage=kept}
})

test('cities: only a capture build picks a city from the address',()=>{
  stored.clear()
  globalThis.__CAPTURE__=true
  try{
    assert.equal(map.chosenMap('?map=sunset'),'sunset')
    assert.equal(map.chosenMap('?map=nowhere'),'manhattan')
    // A capture page keeps the city its tools were made for.
    assert.equal(map.chosenMap('?proof'),'sunset')
    assert.equal(map.chosenMap('?proof&map=manhattan'),'manhattan')
    map.remember('manhattan')
    assert.equal(map.chosenMap('?proof'),'manhattan')
    assert.equal(map.chosenMap('?proof&map=sunset'),'sunset')
    // Its switcher keeps the address naming the city it chose.
    assert.equal(map.cityAddress('sunset','https://example.com/?proof&map=manhattan#x'),'https://example.com/?proof=&map=sunset#x')
    assert.equal(map.cityAddress('sunset','https://example.com/?proof'),'https://example.com/?proof=')
  }finally{delete globalThis.__CAPTURE__;stored.clear()}
})

test('cities: names, in sentence case, and a reload with no city in the address',()=>{
  assert.deepEqual(map.cities.map(c=>c.label),['Manhattan','Sunset City'])
  assert.equal(map.cityName('sunset'),'Sunset City')
  assert.equal(map.cityName('manhattan'),'Manhattan')
  assert.equal(map.cityAddress('sunset','https://example.com/?ref=1&map=manhattan#x'),'https://example.com/?ref=1#x')
  assert.equal(map.cityAddress('manhattan','https://example.com/'),'https://example.com/')
})

const move=(routes,input={})=>{
  const position=new Vector3(loop.start.x,loop.start.y,loop.start.z),motor={position,velocity:new Vector3(),action:{mode:'ground'}}
  routes.step(1,1/60,motor,input)
}

test('title card: up on every load, gone after a few seconds of play',()=>{
  const routes=createRoutes({shapes:[],waterAt:()=>false})
  assert.equal(routes.titled,true)
  for(let t=0;t<titleTime-.1;t+=.1){move(routes);routes.painted(.1)}
  assert.equal(routes.titled,true)
  // A paused game paints nothing new: the card keeps its time.
  routes.painted(0)
  assert.equal(routes.titled,true)
  routes.painted(.2)
  assert.equal(routes.titled,false)
  // Back on the summit, it stays gone until the next load.
  routes.reset()
  move(routes)
  assert.equal(routes.titled,false)
  // A new page: up again, with no flag kept anywhere.
  assert.equal(createRoutes({shapes:[],waterAt:()=>false}).titled,true)
  assert.ok(![...stored.keys()].some(k=>/hint/.test(k)))
})

test('title card: the first move takes it away',()=>{
  for(const input of [{x:1},{y:-1},{jump:true},{grip:true},{dive:true}]){
    const routes=createRoutes({shapes:[],waterAt:()=>false})
    move(routes,{})
    assert.equal(routes.titled,true)
    move(routes,input)
    assert.equal(routes.titled,false,JSON.stringify(input))
  }
})
