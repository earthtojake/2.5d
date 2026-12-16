// How this browser's character looks: who they are, the outfit, the rope
// color, and the outfits it has earned on the streets. Kept in one key, read
// before the first frame. None of it leaves the browser: what is earned comes
// from the street incidents cleared here.
import { outfits, outfit, dusk } from '../player/wardrobe.js'
import { webs, web, plain } from './fiber/webs.js'
import { people, person, kai } from '../player/people/index.js'

export const closetKey = 'swing-character'
// Street incidents cleared for the second unlock. The ids stay as they were
// when races earned them, so a record kept before still opens the same sets.
export const goldClears = 10
// What a locked set asks for, in words.
export const asks = {finish:'Clear a street incident', gold:`Clear ${goldClears} street incidents`}

// What a count of cleared incidents earns.
export function earned(cleared) {
  const won = new Set()
  if (Number.isFinite(cleared) && cleared > 0) {
    won.add('finish')
    if (cleared >= goldClears) won.add('gold')
  }
  return won
}
export const open = (set,won) => !set.unlock || won.has(set.unlock)

// The stored record, made safe: known ids or none, and known unlocks.
export function parse(text) {
  let value
  try { value = JSON.parse(text) } catch { value = null }
  if (!value || typeof value !== 'object') value = {}
  const id = typeof value.outfit === 'string' && outfit(value.outfit) ? value.outfit : null
  // The rope color is kept as `rope`, written only once picked. A record from
  // before kept it as `web`, written whether picked or not, as `silver` when
  // the rope was white: any other color there was a pick, and stays.
  const rope = [value.rope, value.web !== 'silver' && value.web].find(id => typeof id === 'string' && web(id))
  const line = rope ?? null
  const won = Array.isArray(value.won) ? value.won.filter(w=>w in asks) : []
  const who = typeof value.person === 'string' && person(value.person) ? value.person : null
  return {outfit:id,rope:line,won:[...new Set(won)],person:who}
}

const browser = {
  get(key) { try { return localStorage.getItem(key) } catch { return null } },
  set(key,value) { try { localStorage.setItem(key,value) } catch { /* This page only. */ } }
}

// `cleared()` gives how many street incidents this browser has cleared. A
// stored outfit that is not, or no longer, open falls back to the person's own.
export function closet({store = browser, cleared = ()=>0} = {}) {
  let text = null
  try { text = store.get(closetKey) } catch { /* Storage blocked: the defaults. */ }
  const saved = parse(text)
  const won = new Set(saved.won)
  let count = 0
  try { count = cleared() } catch { /* No record to read. */ }
  for (const w of earned(count)) won.add(w)
  let line = web(saved.rope) || plain, dyed = !!saved.rope
  // Kai in Dusk is who a new browser plays.
  let who = person(saved.person) || kai
  // Each person has an outfit of their own, worn until the player picks one;
  // a picked outfit then stays on whoever plays.
  const own = p => { const set = outfit(p.outfit); return set && open(set,won) ? set : dusk }
  let worn = outfit(saved.outfit)
  let picked = !!worn && open(worn,won)
  if (!picked) worn = own(who)
  // Kai, the first player, is not written down; nor is an outfit or a rope
  // color nobody picked.
  const keep = () => {
    const record = {won:[...won]}
    if (picked) record.outfit = worn.id
    if (dyed) record.rope = line.id
    if (who !== kai) record.person = who.id
    try { store.set(closetKey,JSON.stringify(record)) } catch { /* This page only. */ }
  }
  // Write back only what this browser has learnt since: no key for a player
  // who never changes or earns anything.
  if (won.size > saved.won.length || (saved.outfit && saved.outfit !== worn.id)) keep()

  return {
    get worn() { return worn },
    people,
    get person() { return who },
    // Choose who plays; every person is open.
    cast(id) {
      const next = person(id)
      if (next && next !== who) {
        who = next
        if (!picked) worn = own(who)
        keep()
      }
      return who
    },
    get web() { return line },
    webs,
    // Choose a rope color; every one is open.
    dye(id) {
      const next = web(id)
      if (next && (next !== line || !dyed)) {
        line = next
        dyed = true
        keep()
      }
      return line
    },
    get won() { return new Set(won) },
    // Every set, in order, with whether it is open and what it asks.
    get list() { return outfits.map(set=>({set,open:open(set,won),ask:set.unlock ? asks[set.unlock] : ''})) },
    // Choose a set. A locked one changes nothing and says what it asks.
    choose(id) {
      const set = outfit(id)
      if (!set) return {set:worn}
      if (!open(set,won)) return {set:worn,locked:asks[set.unlock]}
      if (set !== worn || !picked) {
        worn = set
        picked = true
        keep()
      }
      return {set}
    },
    // Incidents cleared so far. Returns the sets this opened, if any.
    cleared(count) {
      const fresh = []
      for (const w of earned(count)) if (!won.has(w)) {
        won.add(w)
        fresh.push(...outfits.filter(set=>set.unlock === w))
      }
      if (fresh.length) keep()
      return fresh
    }
  }
}
