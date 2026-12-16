import test from 'node:test'
import assert from 'node:assert/strict'
import {lineup,tune,onAir,duck,DUCK,station,SCORE,OFF} from '../src/sound/radio.js'

const files={
  '../../out/radio/Rooftop Club - Golden Ledge.mp3':'/a.mp3',
  '../../out/radio/Night Shift - Trouble on the Wire.mp3':'/b.mp3',
}

test('the dial runs score, your songs in order, then off',()=>{
  const list=lineup(files)
  assert.equal(list[0],SCORE)
  assert.equal(list.at(-1),OFF)
  assert.deepEqual(list.slice(1,-1).map(s=>s.name),['Trouble on the Wire','Golden Ledge'])
  assert.equal(list[2].by,'Rooftop Club')
  assert.equal(station('x/No Artist.mp3','/u').name,'No Artist')
  assert.deepEqual(lineup().map(s=>s.id),['score','off'],'without songs: the score and off')
})

test('turning the dial wraps both ways',()=>{
  const list=lineup(files)
  assert.equal(tune(list,'score',1),list[1])
  assert.equal(tune(list,'score',-1),OFF)
  assert.equal(tune(list,'off',1),SCORE)
  assert.equal(tune(list,'gone',1),list[1],'an unknown station counts as the first')
})

test('each station is somewhere of its own in its song, and keeps playing',()=>{
  const a=onAir('A',100,180),b=onAir('B',100,180)
  assert.notEqual(Math.round(a),Math.round(b))
  assert.ok(Math.abs(onAir('A',110,180)-a-10)<1e-9||onAir('A',110,180)<a,'ten seconds later, ten seconds on')
  assert.ok(a>=0&&a<180)
})

test('the music gives way to loud effects, and a little more in a fight',()=>{
  assert.equal(duck(-60),0,'quiet city: no duck')
  assert.equal(duck(DUCK.threshold),0)
  assert.equal(duck(-32),0,'swinging: the song stays up')
  assert.ok(duck(-15)>5,'a punch: well down')
  assert.equal(duck(0),DUCK.most,'never more than the limit')
  assert.equal(duck(-60,true),DUCK.fight)
})

test('a song listed in stations.json takes its name from there',()=>{
  const list=lineup({'../../out/radio/golden-ledge.mp3':'/s.mp3'},
    {'golden-ledge.mp3':{name:'Golden Ledge',by:'Rooftop Club'}})
  assert.equal(list[1].name,'Golden Ledge')
  assert.equal(list[1].by,'Rooftop Club')
})

test('when a song ends the radio goes on to the next song, not the same one', async () => {
  const {following} = await import('../src/sound/radio.js')
  const list = lineup({'../../out/radio/A - One.mp3':'/1.mp3','../../out/radio/B - Two.mp3':'/2.mp3'})
  const [score, one, two, off] = list
  assert.equal(following(list, one.id).id, two.id)
  // Past off and the score, round to the first song.
  assert.equal(following(list, two.id).id, one.id)
  const alone = lineup({'../../out/radio/A - One.mp3':'/1.mp3'})
  assert.equal(following(alone, alone[1].id).id, alone[1].id)
  assert.ok(score && off)
})
