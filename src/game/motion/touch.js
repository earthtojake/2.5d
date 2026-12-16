// Touching a wall in flight is not holding on to it. A body that brushes or
// glances a face keeps its speed along it, and the wall run, the slide or the
// open air take it from there. The hands take the face only when the player
// plainly means them to: flying into it square, or with the stick held into
// it. See research/wall-crawl.md: in the games a touch while swinging is a
// run, and the crawl comes from a slow, deliberate approach.
//
// A glance can come two ways. Along the face, when the flight runs down the
// avenue and only edges into it. Or down it, when the body falls past a
// facade, off a roof or out of a swing, and drifts in a little. Either way
// it is a touch, not a catch.
//
// glance   a contact closing at less than this share of the speed over the
//          ground is a glance along the face, about 45 degrees off square.
//          The wall run reads a glance the same way.
// slip     a contact closing at less than this share of the speed down is a
//          glance down the face, about 63 degrees off square. A jump at a wall
//          from the street meets it on the way down at near its own speed in,
//          so that is still square; a drop with a drift is not.
// square   the stick this far into the face asks for the hold even at a
//          glance. Less than that, the run along the wall or the slide answers.
// meant    with the stick short of `press`, a contact must close at least this
//          share of the speed over the ground, about 25 degrees off square, to
//          hold. Between this and a glance the hands stay off and the body
//          slides on along the face.
// press    the stick this far into the face makes a near-square touch a hold
//          even when soft or slanting
// away     the stick this far off the face never holds
// brush    m/s of closing speed under which a touch with the stick short of
//          `press` is only a brush, as when dropping past a wall
// plunge   m/s down past which only the stick held square into the face holds,
//          as the catch on a ledge refuses a fall that fast
export const TOUCH = {glance:.7, slip:.5, square:.77, meant:.9, press:.35, away:-.2, brush:1.5, plunge:25}

// Whether a touch is a hold. `closing` is the speed into the face the contact
// took away, `speed` the speed over the ground brought to it, `fall` the speed
// down (0 when rising), and `press` the stick's part into the face, from -1
// (straight off it) to 1 (straight in).
export function holds(closing,speed,press,fall=0) {
  if (press < TOUCH.away) return false
  if (closing < TOUCH.glance*speed || closing < TOUCH.slip*fall || fall > TOUCH.plunge)
    return press > TOUCH.square
  if (press >= TOUCH.press) return true
  return closing >= TOUCH.brush && closing >= TOUCH.meant*speed
}
