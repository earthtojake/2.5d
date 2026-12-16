import test from 'node:test'
import assert from 'node:assert/strict'
import {moodOf,brightness,MOOD} from '../src/sound/moods.js'
import {cue} from '../src/sound/cues.js'

test('the score follows the moment',()=>{
  assert.equal(moodOf({speed:20}),'roam')
  assert.equal(moodOf({fighting:true,speed:0,call:5}),'fight')
  assert.equal(moodOf({speed:20,call:150}),'chase')
  // A call far off, or standing about near one, is not a chase.
  assert.equal(moodOf({speed:20,call:MOOD.near+50}),'roam')
  assert.equal(moodOf({speed:1,call:100}),'roam')
  assert.equal(moodOf({speed:0},MOOD.quiet+1),'calm')
})

test('roam opens up with speed',()=>{
  assert(brightness(0)<brightness(10))
  assert(brightness(10)<brightness(30))
  assert.equal(brightness(30),18000)
})

test('street news finds its recorded line',()=>{
  assert.equal(cue({type:'scanner',kind:'crash'}).key,'relay/crash')
  assert(cue({type:'scanner',kind:'crash'}).radio)
  assert.equal(cue({type:'running'}).key,'relay/running')
  assert.match(cue({type:'say',voice:'crew',slot:'fight',name:'Slick Vinnie',femme:false,lead:true},0).key,/^boss\/fight/)
  assert.match(cue({type:'say',voice:'crew',slot:'down',name:'Crew',femme:false},0).key,/^(thug|brute)\/down$/)
  assert.match(cue({type:'say',voice:'victim',slot:'plea',name:'Grandma Dot',femme:true},0).key,/^lady\/plea/)
  // Written dialogue has no recording; it stays a caption.
  assert.equal(cue({type:'say',voice:'victim',name:'Tony',text:'Thanks.'}),null)
})
