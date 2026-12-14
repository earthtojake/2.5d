// Rooms: one public lobby every client shares, or a short code carried in
// an invite link. What a room actually is, is trystero's business.
export const LOBBY = 'lobby'

// A code as it arrives: typed aloud, pasted, or read from a link.
export function roomCode(value) {
  return String(value ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12)
}

// The link a player shares: it carries the room, replacing any old one.
export function inviteUrl(code, href) {
  const url = new URL(href)
  if (code) url.searchParams.set('room', roomCode(code))
  else url.searchParams.delete('room')
  return url.toString()
}

// The room a shared link points at, or null for the plain address.
export function roomFrom(href) {
  try {
    return roomCode(new URL(href).searchParams.get('room')) || null
  } catch { return null }
}
