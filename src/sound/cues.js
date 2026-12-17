import { LINES } from './voice-lines.js'
import { castOf, spoken } from './voice.js'

// Which recorded line (voice-lines.js) a piece of street news calls for,
// if any: { key: 'voice/id', radio, urgent, text }. `text` is what the
// line says, for its caption. A story's own line plays its own recording
// when it has one (story-lines.mjs); else a stock line of the same kind. `n` picks between a line's takes.
const words = key => {
  const [v, id] = key.split('/')
  return LINES[v]?.[id]?.replace(/\[[^\]]*\]\s*/g, '').trim()
}
const two = (v, id, n) => n < .5 || !LINES[v]?.[id+'2'] ? `${v}/${id}` : `${v}/${id}2`

// Relay's written word, matched to a recording that says the same.
const plain = t => String(t).replace(/\[[^\]]*\]/g, '').toLowerCase().replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim()
const relaySaid = Object.fromEntries(Object.keys(LINES.relay ?? {}).map(id => [plain(words('relay/'+id)), 'relay/'+id]))

export function cue(news, n = Math.random()) {
  const out = (key, how = {}) => LINES[key.split('/')[0]]?.[key.split('/')[1]] ? { key, text: words(key), ...how } : null
  switch (news.type) {
    // A story's own call, in Relay's own recording of it; else the kind's.
    case 'scanner': {
      const own = news.text && spoken(news.text)
      if (own) return { key: own, text: news.text, radio: true, urgent: true }
      return out('relay/'+news.kind, { radio: true, urgent: true })
    }
    case 'running': return out('relay/running', { radio: true, urgent: true })
    case 'relay': {
      const key = relaySaid[plain(news.text)]
      if (key) return out(key, { radio: true })
      const own = news.text && spoken(news.text)
      return own ? { key: own, text: news.text, radio: true } : null
    }
    case 'escaped': return out('relay/escaped', { radio: true })
    case 'arrived': return out(n < .34 ? 'kai/land' : n < .67 ? 'kai/land2' : 'kai/land3')
    case 'wave': return out(two('kai', 'taunt', n))
    case 'cleared': return out(n < .5 ? 'relay/safe' : 'relay/good', { radio: true })
    case 'failed': return out(/down/i.test(news.text) ? 'relay/beaten' : 'relay/late', { radio: true, urgent: true })
    case 'say': {
      const own = news.text && spoken(news.text)
      if (own) return { key: own, text: news.text, urgent: news.slot === 'notice' }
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
