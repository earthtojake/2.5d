// A steady number from a name, so a person keeps the same recorded voice
// and the same lines all game (sound/voice.js).
export function seed(name) {
  let h = 2166136261
  for (const c of String(name)) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return (h >>> 0) / 4294967296
}
