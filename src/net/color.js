// One colour per player, picked from their id, so every browser draws the
// same dot for the same person with nothing exchanged but the id itself.
// Bright on the map's dark ground, each with an ink outline of its own.
const palette = ['#ff7a4a','#47d8c7','#ffd166','#ef6f9b','#8ecae6','#b388ff','#95d5b2','#f4978e']

export function peerColor(id) {
  let hash = 0
  const text = String(id ?? '')
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) >>> 0
  return palette[hash % palette.length]
}
