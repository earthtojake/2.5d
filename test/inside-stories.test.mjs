import test from 'node:test'
import assert from 'node:assert/strict'
import {STORIES,advance,objective} from '../src/game/inside/stories.js'
import {INSIDE} from '../src/game/interior.js'
import {PLACES} from '../src/game/places.js'

test('every place has a three-step story whose people and things are in the room',()=>{
  for(const p of PLACES){
    const s=STORIES[p.id],inside=INSIDE[p.id]
    assert.ok(s&&s.steps.length===3,p.id+' has a story')
    const names=new Set([...inside.people,...inside.things].map(q=>q.name))
    for(const step of s.steps){
      assert.ok(names.has(step.who??step.thing),(step.who??step.thing)+' is in '+p.id)
      assert.ok(step.goal&&step.lines.length>=1)
    }
  }
})

test('steps go in order, wait on their game, and close the case',()=>{
  let saved={}
  assert.equal(advance(saved,'gym','Danny Ruiz').lines,null,'out of order does nothing')
  let r=advance(saved,'gym','Coach Mabry');saved=r.saved
  assert.ok(r.lines&&!r.closed)
  assert.equal(objective(saved,'gym'),STORIES.gym.steps[1].goal)
  r=advance(saved,'gym','Heavy bag',{bag:5})
  assert.ok(r.waiting&&!r.lines,'too few hits')
  r=advance(saved,'gym','Heavy bag',{bag:14});saved=r.saved
  r=advance(saved,'gym','Danny Ruiz');saved=r.saved
  assert.ok(r.closed)
  assert.match(objective(saved,'gym'),/^Case closed/)
  assert.equal(advance(saved,'gym','Coach Mabry').lines,null,'a closed case stays closed')
  assert.ok(!saved.bank,'other places untouched')
})
