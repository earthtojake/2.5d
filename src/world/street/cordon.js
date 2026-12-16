// A street fight closes the junction it happens in: moving traffic within
// `r` metres of (x, z) is held off the road (not drawn, not solid) until
// the fight ends. Set by game/street/index.js; r = 0 when there is none.
export const cordon = { x: 0, z: 0, r: 0 }
export const cordoned = (x, z) => cordon.r > 0 && (x-cordon.x)**2+(z-cordon.z)**2 < cordon.r**2
