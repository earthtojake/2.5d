import { Vector3 } from 'three'
import { DODGE, PARRY, STRING, FOCUS, TIER, WEB, COMBO } from '../combat/tuning.js'

// What a fight and the street need on screen, in one design language
// (research/climb-missions-hud.md §C, research/visual-reference.md):
//
//   top-left     health, Focus and web charges on one plate
//   top-centre   the incident: what it is, how far, and its bonus goal
//   mid-right    the combo count, with the last move's name over it
//   upper-centre one message at a time, and the end card of a street clear
//   bottom       the caption of a call
//   in the world a warning over each enemy about to strike, a mark over the
//                one a Strike or Focus would go to, a comic word on big hits
//
// Two faces only (Barlow 500 and Barlow Condensed 800 italic, both loaded
// by the controls), one plate with one cut corner, one set of colours.
// Plain DOM over the canvas; it reads the street each frame and writes
// only what changed.

const style = `
:root{--ink:#201b34;--plate:#161328e0;--paper:#ffedcf;--sun:#ffbd75;--alert:#ff5b5b;
  --guide:#47d8c7;--misprint:#ff5367;--gap:10px;
  --inset:max(env(safe-area-inset-left,0px),clamp(12px,2vw,32px));
  --cut:polygon(0 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%);
  --display:italic 800 1em/1 'Barlow Condensed',Barlow,sans-serif;
  --pop:cubic-bezier(.2,.9,.3,1.15)}
.ink-street{position:fixed;inset:0;z-index:1;pointer-events:none;user-select:none;
  color:var(--paper);font:500 14px/1.25 Barlow,sans-serif}
.ink-street .plate{background:var(--plate);clip-path:var(--cut)}
.ink-street .show{opacity:0;transform:translateY(8px);transition:opacity .14s ease-in,transform .14s ease-in}
.ink-street .show.on{opacity:1;transform:none;transition:opacity .2s var(--pop),transform .2s var(--pop)}
.ink-street .caps{font-size:12px;letter-spacing:.06em;text-transform:uppercase}
.ink-street .display{font:var(--display);text-transform:uppercase}

/* Under the minimap, which owns the corner (routes/hud.js .map). */
.ink-street .vitals{position:absolute;left:clamp(12px,2vw,36px);
  top:calc(clamp(12px,2.4vh,28px) + clamp(84px,11vw,124px) + var(--gap));width:228px;padding:9px 12px 10px}
.ink-street .row{display:flex;align-items:center;gap:8px;margin:2px 0}
.ink-street .row .caps{width:46px;opacity:.8}
.ink-street .bar{flex:1;height:8px;background:#ffffff1f;position:relative}
.ink-street .bar i{position:absolute;inset:0 auto 0 0;background:var(--paper);transition:width .12s}
.ink-street .bar.hurt i{background:var(--alert)}
.ink-street .focus i{background:var(--sun)}
.ink-street .focus.full i{box-shadow:0 0 8px var(--sun)}
.ink-street .webs{display:flex;gap:4px;flex:1}
.ink-street .webs b{flex:1;height:6px;background:#ffffff1f;clip-path:var(--cut)}
.ink-street .webs b.on{background:var(--guide)}

.ink-street .objective{position:absolute;top:clamp(12px,2.4vh,28px);left:50%;transform:translateX(-50%);
  padding:7px 16px 8px;text-align:center;white-space:nowrap}
.ink-street .objective.show{transform:translate(-50%,8px)}
.ink-street .objective.show.on{transform:translateX(-50%)}
.ink-street .objective .title{font:var(--display);font-size:17px;text-transform:uppercase}
.ink-street .objective .title b{color:var(--alert);margin-right:8px}
.ink-street .objective .goal{margin-top:3px;opacity:.85}
.ink-street .objective .goal:not(.bonus)::before{display:none}
.ink-street .objective .goal::before{content:'';display:inline-block;width:9px;height:9px;margin-right:7px;
  border:1.5px solid var(--sun);vertical-align:-1px}

.ink-street .combo{position:absolute;right:var(--inset);top:32%;text-align:right;transform:rotate(-3deg)}
.ink-street .combo .move{color:var(--sun);text-shadow:2px 2px 0 var(--ink)}
.ink-street .combo .count{font:var(--display);font-size:46px;font-variant-numeric:tabular-nums;
  text-shadow:3px 3px 0 var(--ink),-2px 1.5px 0 var(--misprint)}
.ink-street .combo .count small{font:500 12px Barlow,sans-serif;letter-spacing:.06em;margin-left:4px}
.ink-street .combo.hot .count{color:var(--sun)}
.ink-street .combo .decay{height:3px;margin:4px 0 0 auto;width:88px;background:#ffffff1f}
.ink-street .combo .decay i{display:block;height:100%;background:var(--paper);margin-left:auto}

.ink-street .toast{position:absolute;left:50%;top:21%;transform:translate(-50%,8px) rotate(-3deg);
  font:var(--display);font-size:30px;text-transform:uppercase;white-space:nowrap;
  text-shadow:3px 3px 0 var(--ink),-2px 1.5px 0 var(--misprint)}
.ink-street .toast.on{transform:translate(-50%,0) rotate(-3deg)}
.ink-street .end{position:absolute;left:50%;top:19%;transform:translate(-50%,8px) rotate(-2deg);
  min-width:280px;padding:14px 22px 16px;text-align:center;
  background:radial-gradient(var(--ink) 1px,transparent 1.4px) 0 0/5px 5px,var(--plate)}
.ink-street .end.on{transform:translate(-50%,0) rotate(-2deg)}
.ink-street .end .head{font:var(--display);font-size:30px;text-transform:uppercase;
  text-shadow:3px 3px 0 var(--ink),-2px 1.5px 0 var(--misprint)}
.ink-street .end .line{margin-top:6px}
.ink-street .end .line.bonus{color:var(--sun)}

.ink-street .caption{position:absolute;left:50%;bottom:clamp(70px,14vh,140px);transform:translate(-50%,8px);
  max-width:70vw;padding:7px 14px;text-align:center}
.ink-street .caption.on{transform:translateX(-50%)}
.ink-street .caption b{display:block;color:var(--sun);font-size:12px;letter-spacing:.06em;text-transform:uppercase}
/* Who is talking in a story: the crew in the alert red, the people saved
   in the guide teal, anyone else in paper; Relay and friends keep the sun. */
.ink-street .caption.crew b{color:var(--alert)}
.ink-street .caption.victim b{color:var(--guide)}
.ink-street .caption.other b{color:var(--paper)}

.ink-street .walkie{position:absolute;left:clamp(12px,2.4vw,28px);bottom:clamp(96px,20vh,190px);display:flex;gap:10px;
  align-items:stretch;max-width:min(380px,74vw);padding:9px 13px 10px 10px;transform:translateX(-14px);opacity:0;
  transition:transform .18s ease-out,opacity .18s}
.ink-street .walkie.on{transform:none;opacity:1}
.ink-street .walkie .set{position:relative;flex:none;width:26px;border-radius:5px 5px 7px 7px;margin-top:12px;
  background:linear-gradient(#2a2440,#16131f);border:2px solid var(--paper)}
.ink-street .walkie .set::before{content:'';position:absolute;left:4px;top:-14px;width:4px;height:13px;border-radius:2px;background:var(--paper)}
.ink-street .walkie .set i{position:absolute;right:4px;top:5px;width:6px;height:6px;border-radius:50%;background:#5a2230}
.ink-street .walkie.talk .set i{background:var(--alert);box-shadow:0 0 8px var(--alert)}
.ink-street .walkie .set b{position:absolute;left:4px;right:4px;bottom:5px;height:14px;
  background:repeating-linear-gradient(#ffedcf66 0 2px,transparent 2px 4px)}
.ink-street .walkie .head{display:flex;align-items:center;gap:8px;font-size:11px;letter-spacing:.08em;text-transform:uppercase}
.ink-street .walkie .head b{color:var(--sun)}
.ink-street .walkie .head .ch{color:var(--paper);opacity:.6}
.ink-street .walkie .bars{display:flex;align-items:flex-end;gap:2px;height:11px;margin-left:auto}
.ink-street .walkie .bars i{width:3px;background:var(--paper);opacity:.85}
.ink-street .walkie .bars i:nth-child(1){height:4px}.ink-street .walkie .bars i:nth-child(2){height:6px}
.ink-street .walkie .bars i:nth-child(3){height:8px}.ink-street .walkie .bars i:nth-child(4){height:11px;opacity:.3}
.ink-street .walkie .wave{display:flex;align-items:center;gap:2px;height:12px;margin:5px 0 4px}
.ink-street .walkie .wave i{width:3px;height:3px;border-radius:2px;background:var(--sun);opacity:.7}
.ink-street .walkie.talk .wave i{animation:walkie-wave .42s ease-in-out infinite alternate}
.ink-street .walkie .text{font-size:15px;line-height:19px;text-align:left}
.ink-street .walkie .text::after{content:'▍';opacity:.5}
.ink-street .walkie.done .text::after{content:''}
@keyframes walkie-wave{from{height:3px}to{height:12px}}
@media (prefers-reduced-motion:reduce){.ink-street .walkie.talk .wave i{animation:none;height:7px}}
.ink-street .marks{position:absolute;inset:0}
.ink-street .mark{position:absolute;left:0;top:0;width:0;height:0;will-change:transform}
.ink-street .mark i{position:absolute;left:-13px;top:-13px;width:26px;height:26px}
.ink-street .warn i{border:2.5px solid var(--paper);transform:rotate(45deg);box-shadow:0 0 10px var(--paper)}
.ink-street .warn.parry i{border-color:var(--sun);box-shadow:0 0 12px var(--sun)}
.ink-street .warn.dodge i{border-color:var(--guide);box-shadow:0 0 12px var(--guide)}
.ink-street .warn.now i{transform:rotate(45deg) scale(1.3);background:#ffffff38}
.ink-street .warn i::after{content:'!';position:absolute;inset:0;transform:rotate(-45deg);
  font:var(--display);font-size:17px;line-height:21px;text-align:center;color:inherit}
.ink-street .warn.edge i{border-radius:50%}
.ink-street .target i{left:-7px;top:-12px;width:14px;height:10px;background:var(--paper);
  clip-path:polygon(0 0,100% 0,50% 100%)}
.ink-street .ready i{left:-15px;top:-30px;width:30px;height:20px;border:2px solid var(--sun);
  clip-path:var(--cut);font:var(--display);font-size:13px;line-height:17px;text-align:center;color:var(--sun)}
.ink-street .word{position:absolute;left:0;top:0;font:var(--display);font-size:30px;color:var(--sun);
  text-shadow:3px 3px 0 var(--ink),-2px 1.5px 0 var(--misprint);white-space:nowrap;
  animation:ink-word .62s var(--pop) forwards}
@keyframes ink-word{0%{opacity:0;scale:1.3}18%{opacity:1;scale:1}70%{opacity:1}100%{opacity:0;scale:1}}
@media (prefers-reduced-motion:reduce){
  .ink-street .show,.ink-street .show.on,.ink-street .toast,.ink-street .end,.ink-street .caption{transform:translateX(-50%);transition:opacity .2s}
  .ink-street .vitals.show,.ink-street .combo.show{transform:none}
  .ink-street .word{animation:none;opacity:0}
}
`

const names = { rook: 'Rook', tam: 'Tam', nia: 'Nia', kai: 'Kai', trapped: 'Trapped', relay: 'Relay' }

// The name over the combo count, by the hero's last move.
const moves = {
  takedown: 'Takedown', zip: 'Web zip', launch: 'Launcher', parry: 'Parry', perfect: 'Perfect dodge', finisher: 'Finisher',
  wrapped: 'Webbed up', interrupt: 'Interrupt', unshield: 'Shield off', disarm: 'Disarmed',
  grounded: 'Grounded', deflect: 'Deflect',
}
// A comic word for the blows worth one, never on every light hit.
const words = {
  takedown: ['KA-BLAM', 'WHAM'], parry: ['KRAK', 'CLANG'], perfect: ['WHOOSH'], finisher: ['KA-POW', 'WHAM'], launch: ['FWOOMP'],
  wrapped: ['THWIP'], heavy: ['WHAM', 'POW', 'THUD'],
}

export function streetHud(life) {
  if (typeof document === 'undefined') return { update() {}, heard() {}, dispose() {} }
  const css = document.createElement('style')
  css.textContent = style
  document.head.append(css)
  const root = document.createElement('div')
  root.className = 'ink-street'
  root.innerHTML = `
    <div class="marks"></div>
    <div class="vitals plate show">
      <div class="row"><span class="caps">Health</span><div class="bar health"><i></i></div></div>
      <div class="row"><span class="caps">Focus</span><div class="bar focus"><i></i></div></div>
      <div class="row"><span class="caps">Webs</span><div class="webs"></div></div>
    </div>
    <div class="objective plate show"><div class="title"></div><div class="goal"></div></div>
    <div class="combo show"><div class="move display"></div><div class="count"></div><div class="decay"><i></i></div></div>
    <div class="toast show"></div>
    <div class="end plate show"><div class="head">Street clear</div><div class="line count"></div><div class="line bonus"></div></div>
    <div class="caption plate show"></div>
    <div class="walkie plate"><div class="set"><i></i><b></b></div><div class="body">
      <div class="head"><span class="ch">Ch 07</span><b>Relay</b><span class="bars"><i></i><i></i><i></i><i></i></span></div>
      <div class="wave">${'<i></i>'.repeat(14)}</div><div class="text"></div></div></div>`
  document.body.append(root)
  const get = s => root.querySelector(s)
  const vitals = get('.vitals'), health = get('.health i'), healthBar = get('.health')
  const focusBar = get('.focus'), focus = get('.focus i'), webs = get('.webs')
  const objective = get('.objective'), title = get('.objective .title'), goal = get('.objective .goal')
  const combo = get('.combo'), move = get('.combo .move'), count = get('.combo .count'), decay = get('.combo .decay i')
  const toast = get('.toast'), end = get('.end'), caption = get('.caption'), marks = get('.marks')
  const walkie = get('.walkie'), walkieText = get('.walkie .text'), waves = [...root.querySelectorAll('.walkie .wave i')]
  // Relay's calls, typed out as they come over the radio.
  let radio = null
  webs.innerHTML = '<b></b>'.repeat(WEB.shots)
  const chips = [...webs.children]

  const queue = []
  // Captions wait their turn: a line stays up long enough to read, and the
  // next follows sooner when several are waiting. Crew shouting is the
  // first to go when too much is said at once.
  const captions = []
  let captionNext = 0
  let captionUntil = 0, messageUntil = 0, vitalsUntil = 0, moveUntil = 0, lastHealth = 100, last = {}
  const set = (key, value, write) => { if (last[key] !== value) { last[key] = value; write(value) } }
  const shown = (el, on) => el.classList.toggle('on', on)

  // One marker element per enemy and kind, kept and moved, never rebuilt.
  const pool = new Map()
  const at = new Vector3()
  function mark(key, kind) {
    let el = pool.get(key)
    if (!el) {
      el = document.createElement('div')
      el.append(document.createElement('i'))
      marks.append(el)
      pool.set(key, el)
    }
    el.className = 'mark '+kind
    el.dataset.used = '1'
    return el
  }
  // Screen position of a world point, or null when it is behind the view.
  function project(camera, p, up) {
    at.set(p.x, p.y+up, p.z).project(camera)
    if (at.z > 1) return null
    return { x: (at.x*.5+.5)*innerWidth, y: (.5-at.y*.5)*innerHeight, inside: Math.abs(at.x) < .95 && Math.abs(at.y) < .95 }
  }
  function place(el, s, clampEdge) {
    let { x, y } = s
    if (clampEdge) {
      const m = 34
      x = Math.min(innerWidth-m, Math.max(m, x))
      y = Math.min(innerHeight-m, Math.max(m, y))
    }
    el.style.transform = `translate(${x}px,${y}px)`
  }
  function word(camera, foe, kind) {
    const list = words[kind]
    if (!list || !camera || !foe) return
    const s = project(camera, foe.position, 1.4)
    if (!s?.inside) return
    marks.querySelectorAll('.word').forEach(w => w.remove())
    const w = document.createElement('div')
    w.className = 'word'
    w.textContent = list[(foe.id+Math.round(s.x)) % list.length]
    w.style.transform = `translate(${s.x-40}px,${s.y-30}px) rotate(${(foe.id % 2 ? 8 : -8)}deg)`
    marks.append(w)
    setTimeout(() => w.remove(), 700)
  }

  function enemies(fight, camera, hero) {
    for (const el of pool.values()) el.dataset.used = ''
    if (fight && camera) {
      const h = fight.hero
      // Who a press would go to: the hero's current target, or the nearest in reach.
      let near = null, nearest = Infinity
      for (const f of fight.foes) {
        if (!f.live) continue
        const d = Math.hypot(f.position.x-hero.x, f.position.z-hero.z)
        if (d < nearest && d <= STRING.reach+STRING.lunge) { nearest = d; near = f }
      }
      const target = h.target?.live ? h.target : near
      for (const f of fight.foes) {
        if (!f.live) continue
        const top = 2.25*(f.name === 'colossus' ? 1.3 : 1)
        if (f.state === 'windup' && f.attack) {
          const tier = f.attack.tier === TIER.parry ? 'parry' : f.attack.tier === TIER.dodge ? 'dodge' : ''
          const window = (tier === 'parry' ? PARRY.window : DODGE.perfect)*(fight.scale?.window ?? 1)
          const s = project(camera, f.position, top+.25) ?? { x: innerWidth/2, y: innerHeight-40, inside: false }
          const el = mark('w'+f.id, `warn ${tier} ${f.timer <= window ? 'now' : ''} ${s.inside ? '' : 'edge'}`)
          place(el, s, !s.inside)
          continue
        }
        if (f === target) {
          const special = h.combo >= (h.spent ?? 0)+COMBO.special
          const ready = special || h.focus >= FOCUS.finisher
          const s = project(camera, f.position, top+(ready ? .45 : .2))
          if (s?.inside) {
            const el = mark('t'+f.id, ready ? 'ready' : 'target')
            el.firstChild.textContent = ready ? 'I / ↑' : ''
            place(el, s)
          }
        }
      }
    }
    for (const [key, el] of pool) if (!el.dataset.used) { el.remove(); pool.delete(key) }
  }

  function update(t, hero, hidden = false, camera) {
    root.hidden = hidden
    const fight = life.fight
    for (const e of life.drain?.() ?? []) {
      const name = e.type === 'dodge' && fight?.hero.perfect ? 'perfect' : e.type
      if (moves[name]) { move.textContent = moves[name]; moveUntil = t+1.2 }
      if (e.type === 'hit' && e.heavy) word(camera, e.foe, 'heavy')
      else if (words[name] && name !== 'heavy') word(camera, e.foe ?? fight?.hero.target, name)
    }
    if (fight) vitalsUntil = t+4
    shown(vitals, t < vitalsUntil)
    if (fight) {
      const h = fight.hero
      set('h', Math.round(h.health), v => {
        health.style.width = v+'%'
        healthBar.classList.toggle('hurt', v < lastHealth || v < 30)
        lastHealth = v
      })
      set('f', Math.round(h.focus*100), v => { focus.style.width = v+'%' })
      set('ff', h.focus >= 1, v => focusBar.classList.toggle('full', v))
      set('w', h.webs, v => chips.forEach((c, i) => c.classList.toggle('on', i < v)))
      set('c', h.combo, v => {
        count.replaceChildren(String(v), Object.assign(document.createElement('small'), { textContent: 'HITS' }))
        combo.classList.toggle('hot', v >= (h.spent ?? 0)+COMBO.special)
      })
      decay.style.width = Math.max(0, 1-h.idle/COMBO.idle)*100+'%'
      shown(combo, h.combo >= 2)
    } else shown(combo, false)
    move.style.visibility = t < moveUntil ? 'visible' : 'hidden'

    const i = life.incident
    if (i && i.state === 'waiting') {
      const d = Math.hypot(i.spot.x-hero.x, i.spot.z-hero.z)
      set('i', i.kind.scanner+'|'+Math.round(d/10)+'|'+!!i.overhead+'|'+(life.zones?.length ?? 1), () => {
        title.replaceChildren(Object.assign(document.createElement('b'), { textContent: '!' }), i.kind.scanner)
        const others = (life.zones?.length ?? 1)-1
        goal.classList.remove('bonus')
        goal.textContent = i.overhead ? 'Drop down to the street' : `${Math.round(d)} m`+(others > 0 ? ` · ${others} more on the map (M)` : '')
      })
      shown(objective, true)
    } else if (i && i.state === 'fighting' && life.rescue) {
      // A rescue: get to them, then hold Grip until they are out.
      const r = life.rescue, need = i.kind.rescue.hold
      const left = Math.max(0, Math.ceil(r.left))
      const what = r.near ? (r.held > 0 ? `Pulling them free · ${Math.round(100*Math.min(1, r.held/need))}%` : 'Hold L (pad Y) to web them free') : 'Get to them'
      set('i', 'rescue|'+what+'|'+left, () => {
        title.replaceChildren(Object.assign(document.createElement('b'), { textContent: '!' }), i.kind.scanner)
        goal.classList.remove('bonus')
        goal.textContent = `${what} · ${left} s`
      })
      shown(objective, true)
    } else if (i && i.state === 'fighting') {
      set('i', 'bonus'+i.bonus?.id, () => {
        title.replaceChildren(Object.assign(document.createElement('b'), { textContent: '!' }), i.kind.scanner)
        goal.classList.add('bonus')
        goal.textContent = i.bonus ? 'Bonus · '+i.bonus.text : ''
      })
      shown(objective, true)
    } else shown(objective, false)

    enemies(fight, camera, hero)

    // Messages, one at a time.
    if (t > messageUntil && queue.length) {
      const next = queue.shift()
      if (next.type === 'cleared') {
        end.querySelector('.head').textContent = next.head ?? 'Street clear'
        end.querySelector('.count').textContent = next.count ? `Streets cleared · ${next.count}` : ''
        end.querySelector('.bonus').textContent = next.bonus ? 'Bonus · '+next.bonus : ''
        messageUntil = t+3
        last.end = true
      } else {
        toast.textContent = next.text
        messageUntil = t+2.4
        last.end = false
      }
    }
    const live = t < messageUntil
    shown(end, live && last.end)
    shown(toast, live && !last.end)
    if (radio) {
      const k = Math.min(radio.text.length, Math.floor((t-radio.t0)*34))
      if (k !== radio.shown) { radio.shown = k; walkieText.textContent = radio.text.slice(0, k) }
      const talking = t < radio.t0+radio.text.length/14
      walkie.className = 'walkie plate'+(t < radio.until ? ' on' : '')+(talking ? ' talk' : '')+(k >= radio.text.length ? ' done' : '')
      waves.forEach((w, i) => { w.style.animationDelay = ((i*37)%11)*-.04+'s' })
      if (t >= radio.until) radio = null
    }
    if (captions.length && t >= captionNext && captions[0].voice === 'radio') {
      const c = captions.shift()
      const hold = Math.min(7, Math.max(3, 1.8+c.text.length*.06))
      radio = { text: c.text, t0: t, until: t+hold, shown: -1 }
      captionNext = t+.6
    } else if (captions.length && t >= captionNext) {
      const c = captions.shift()
      caption.className = 'caption plate show on '+(c.voice ?? '')
      caption.replaceChildren(Object.assign(document.createElement('b'), { textContent: c.name }), c.text)
      const hold = Math.min(5, Math.max(2.4, 1.6+c.text.length*.045))
      captionUntil = t+hold
      captionNext = t+hold*(captions.length ? .6 : .85)
    }
    shown(caption, t < captionUntil)
  }

  function line(name, text, voice) {
    captions.push({ name, text, voice })
    while (captions.length > 4) {
      const i = captions.findIndex(c => c.voice === 'crew')
      captions.splice(i < 0 ? 0 : i, 1)
    }
  }

  function heard(news, t) {
    if (news.type === 'line') {
      line(names[news.who] ?? news.who, news.text, news.who === 'relay' ? 'radio' : '')
    } else if (news.type === 'say') {
      line(news.name, news.text, news.voice)
    } else if (news.type === 'relay') {
      line(names.relay, news.text, 'radio')
    } else if (news.type === 'cleared') {
      queue.push({ type: 'cleared', head: news.head, bonus: news.bonus ? news.bonusText : '', count: life.cleared })
    } else if (news.text && news.type !== 'scanner') {
      if (queue.length < 3) queue.push({ text: news.text })
    }
  }

  return { update, heard, dispose() { root.remove(); css.remove() } }
}
