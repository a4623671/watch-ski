// Round Active 2, real pixels. Gloves: every touch zone is at least a quarter of the screen.
export const W = 466
export const H = 466
export const MAP_TOP = 128
export const MAP_BOTTOM = 344
export const CX = 233
// usable width of the round face at height y, with a margin
export const widthAt = (y, m = 14) => Math.round(2 * Math.sqrt(Math.max(0, 233 * 233 - (y - 233) * (y - 233)))) - m * 2
// A tap on the map screen. Buttons do the same, so gloves never have to touch the glass.
export function hit(x, y) {
  if (y < MAP_TOP) return 'page'
  if (y > MAP_BOTTOM) return 'guide'
  return x < CX ? 'out' : 'in'
}
