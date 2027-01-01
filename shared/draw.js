// The map. Straight lines, circles and filled polygons only: each costs the watch about a millisecond.
import { pointAt } from './track.js'
import { W, H, CX, MAP_TOP, MAP_BOTTOM } from './layout.js'

export const C = {
  bg: 0x000000, map: 0x0d141d, text: 0xffffff, dim: 0xb4bfcc, lift: 0xffa53a, liftShut: 0x6b5a45, link: 0x566273,
  guide: 0xfff04a, me: 0xff3b30, warn: 0xffb020, bad: 0xff5a4f, good: 0x35d07f, panel: 0x000000, line: 0x2a3542,
}
// as on the resort's own map: pink, green, blue, black (black gets a white edge here, the map is dark)
export const LEVEL = { 1: { c: 0xff79b0, t: '初心者' }, 2: { c: 0x2fc25b, t: '初級' }, 3: { c: 0x3c9dff, t: '中級' }, 4: { c: 0x000000, t: '上級' }, 0: { c: 0x566273, t: '' } }

export function makeView({ x, y, up = 0, scale, top = MAP_TOP, bottom = MAP_BOTTOM, cy }) {
  const a = (up * Math.PI) / 180
  const cos = Math.cos(a)
  const sin = Math.sin(a)
  const my = cy === undefined ? Math.round(top + (bottom - top) * 0.66) : cy
  const reach = Math.hypot(CX, Math.max(my - top, bottom - my)) / scale
  return {
    x, y, up, scale, top, bottom, cx: CX, cy: my, reach,
    to: (px, py) => ({ x: Math.round(CX + ((px - x) * cos - (py - y) * sin) * scale), y: Math.round(my - ((px - x) * sin + (py - y) * cos) * scale) }),
  }
}
const out = (v, a, b, m) => (a.x < -m && b.x < -m) || (a.x > W + m && b.x > W + m) || (a.y < v.top - m && b.y < v.top - m) || (a.y > v.bottom + m && b.y > v.bottom + m)

function screen(v, pts, minPx = 7) {
  const r = []
  pts.forEach((p, i) => {
    const q = v.to(p.x, p.y)
    const l = r[r.length - 1]
    if (l && i < pts.length - 1 && Math.abs(q.x - l.x) + Math.abs(q.y - l.y) < minPx) return
    r.push(q)
  })
  return r
}
function stroke(c, v, pts, color, width, joints) {
  c.setPaint({ color, line_width: width })
  for (let i = 1; i < pts.length; i++) {
    if (out(v, pts[i - 1], pts[i], width)) continue
    c.drawLine({ x1: pts[i - 1].x, y1: pts[i - 1].y, x2: pts[i].x, y2: pts[i].y, color, line_width: width })
    if (joints && i < pts.length - 1) c.drawCircle({ center_x: pts[i].x, center_y: pts[i].y, radius: Math.floor(width / 2), color })
  }
}
export const fill = (c, x, y, w, h, color) => c.drawPoly({ data_array: [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }], color })

const near = (w, v) => !(w.box[0] > v.x + v.reach || w.box[2] < v.x - v.reach || w.box[1] > v.y + v.reach || w.box[3] < v.y - v.reach)

export function badge(c, x, y, r, no, d) {
  c.drawCircle({ center_x: x, center_y: y, radius: r, color: d === 4 || !no ? 0xffffff : LEVEL[d].c })
  if (d === 4) c.drawCircle({ center_x: x, center_y: y, radius: r - 3, color: 0x000000 })
  const size = Math.round(r * 1.25)
  const t = String(no)
  c.drawText({ x: Math.round(x - (t.length * size * 0.56) / 2), y: Math.round(y - size * 0.62), text: t, text_size: size, color: d === 1 || d === 2 ? 0x06140b : 0xffffff })
}

// here: { x, y, state }; guide: result of findWay or null; openLift(no) -> boolean
export function drawMap(c, v, { map, here, guide, openLift, labels = 4, arrow = 0 }) {
  fill(c, 0, v.top, W, v.bottom - v.top, C.map)
  const big = v.scale >= 0.2
  const runW = Math.max(big ? 9 : 5, Math.round(26 * v.scale))
  const seen = map.ways.filter((w) => near(w, v))
  for (const w of seen) if (w.k === 'link') stroke(c, v, screen(v, w.pts), C.link, big ? 6 : 3)
  if (guide && guide.ok) {
    for (const l of guide.legs) {
      const a = Math.min(l.s0, l.s1)
      const b = Math.max(l.s0, l.s1)
      const pts = [pointAt(l.way, a), ...l.way.pts.filter((p) => p.s > a && p.s < b), pointAt(l.way, b)]
      stroke(c, v, screen(v, pts), C.guide, runW + (big ? 12 : 8), true)
    }
  }
  for (const w of seen) {
    if (w.k !== 'run') continue
    const pts = screen(v, w.pts)
    if (w.d === 4) stroke(c, v, pts, 0xffffff, runW + 2, big)
    stroke(c, v, pts, w.no ? LEVEL[w.d].c : C.link, w.d === 4 ? runW - 3 : w.no ? runW : runW - 3, big)
  }
  for (const w of seen) {
    if (w.k !== 'lift') continue
    const a = v.to(w.pts[0].x, w.pts[0].y)
    const z = w.pts[w.pts.length - 1]
    const b = v.to(z.x, z.y)
    const color = openLift(w.no) ? C.lift : C.liftShut
    stroke(c, v, [a, b], color, big ? 5 : 3)
    for (const q of [a, b]) if (q.y > v.top + 8 && q.y < v.bottom - 8) fill(c, q.x - (big ? 9 : 6), q.y - (big ? 9 : 6), big ? 18 : 12, big ? 18 : 12, color)
  }
  // numbers, where they cover neither you nor each other
  const put = []
  const r = big ? 17 : 14
  const order = seen.filter((w) => w.k === 'run' && w.no).sort((a, b) => b.len - a.len)
  for (const w of order) {
    if (put.length >= labels) break
    for (const f of big ? [0.5, 0.3, 0.7, 0.15, 0.85] : [0.5, 0.35, 0.65]) {
      const p = pointAt(w, w.len * f)
      const q = v.to(p.x, p.y)
      const dx = q.x - 233
      const dy = q.y - 233
      if (q.y < v.top + r || q.y > v.bottom - r || dx * dx + dy * dy > (225 - r) ** 2) continue
      if (here && Math.hypot(q.x - v.to(here.x, here.y).x, q.y - v.to(here.x, here.y).y) < r + 34) continue
      if (put.some((o) => o.no === w.no || Math.hypot(o.x - q.x, o.y - q.y) < r * 2 + 6)) continue
      put.push({ ...q, no: w.no })
      badge(c, q.x, q.y, r, w.no, w.d)
      break
    }
  }
  if (!here) return
  const q = v.to(here.x, here.y)
  const s = big ? 1 : 0.72
  const sure = here.state === 'on'
  if (!sure) { c.setPaint({ color: C.warn, line_width: 4 }); c.strokeCircle({ center_x: q.x, center_y: q.y, radius: Math.round(40 * s), color: C.warn }) }
  c.drawCircle({ center_x: q.x, center_y: q.y, radius: Math.round(25 * s), color: 0x000000 })
  c.drawCircle({ center_x: q.x, center_y: q.y, radius: Math.round(22 * s), color: 0xffffff })
  const a = (arrow * Math.PI) / 180
  const P = (x, y) => ({ x: Math.round(q.x + (x * Math.cos(a) - y * Math.sin(a)) * s), y: Math.round(q.y + (x * Math.sin(a) + y * Math.cos(a)) * s) })
  if (sure) c.drawPoly({ data_array: [P(0, -15), P(12, 11), P(0, 4), P(-12, 11)], color: C.me })
  else c.drawCircle({ center_x: q.x, center_y: q.y, radius: Math.round(9 * s), color: C.warn })
}
