import { LINES } from './voice-lines.js'
import { castOf } from './voice.js'

// Which recorded line (voice-lines.js) a piece of street news calls for,
// if any: { key: 'voice/id', radio, urgent, text }. `text` is what the
// line says, for its caption. Story dialogue written for one scene has no
// recording; it stays a caption. `n` picks between a line's takes.
const words = key => {
  const [v, id] = key.split('/')
  return LINES[v]?.[id]?.replace(/\[[^\]]*\]\s*/g, '').trim()
}
const two = (v, id, n) => n < .5 || !LINES[v]?.[id+'2'] ? `${v}/${id}` : `${v}/${id}2`

export function cue(news, n = Math.random()) {
  const out = (key, how = {}) => LINES[key.split('/')[0]]?.[key.split('/')[1]] ? { key, text: words(key), ...how } : null
  switch (news.type) {
    case 'scanner': return out('relay/'+news.kind, { radio: true, urgent: true })
    case 'running': return out('relay/running', { radio: true, urgent: true })
    case 'escaped': return out('relay/escaped', { radio: true })
    case 'arrived': return out(n < .34 ? 'kai/land' : n < .67 ? 'kai/land2' : 'kai/land3')
    case 'wave': return out(two('kai', 'taunt', n))
    case 'cleared': return out(n < .5 ? 'relay/safe' : 'relay/good', { radio: true })
    case 'failed': return out(/down/i.test(news.text) ? 'relay/beaten' : 'relay/late', { radio: true, urgent: true })
    case 'say': {
      if (news.voice === 'crew' && news.slot) {
        const v = castOf('crew', news.name, news.femme, news.lead)
        const slot = news.slot === 'notice' && v !== 'boss' && v !== 'queen' ? 'notice' : news.slot
        return out(two(v, slot, n))
      }
      if (news.voice === 'victim' && news.slot === 'plea') return out(two(castOf('victim', news.name, news.femme), 'plea', n))
      return null
    }
  }
  return null
}

// After a win, the person saved thanks the hero in their own voice.
export function thanks(name, femme, n = Math.random()) {
  const v = castOf('victim', name, femme)
  const key = two(v, 'thanks', n)
  return { key, text: words(key) }
}
