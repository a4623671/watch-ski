// A made-up day on the real map, for looking at the app at home. It is always marked as a demo.
import { pointAt } from './track.js'
import { suggest, findWay } from './route.js'

const rng = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
const key = (p) => p.x + ',' + p.y
// rough heights of the lift ends; the points between follow from them
const KNOWN = [[673, -555, 540], [-1339, 768, 1088], [573, -539, 541], [-714, -67, 856], [82, 138, 650], [-1439, 913, 1130], [689, -520, 540], [1050, -17, 700], [1291, -659, 575], [1246, 360, 880], [1362, -673, 575], [1447, -140, 690]]

export function heights(map) {
  const at = {}
  const near = {}
  const link = (a, b, d) => { (near[a] = near[a] || []).push([b, d]); (near[b] = near[b] || []).push([a, d]) }
  for (const w of map.ways) { if (w.k === 'lift') continue; for (let i = 1; i < w.pts.length; i++) link(key(w.pts[i - 1]), key(w.pts[i]), w.pts[i].s - w.pts[i - 1].s || 1) }
  const fixed = {}
  for (const [x, y, h] of KNOWN) fixed[x + ',' + y] = h
  for (const k of Object.keys(near)) at[k] = fixed[k] || 720
  for (let n = 0; n < 4000; n++) for (const k of Object.keys(near)) { if (fixed[k]) continue; let s = 0; let w = 0; for (const [o, d] of near[k]) { s += at[o] / d; w += 1 / d } at[k] = s / w }
  Object.assign(at, fixed)
  return (way, s) => { // between the points of a line
    if (way.k === 'lift') { const a = at[key(way.pts[0])]; const b = at[key(way.pts[way.pts.length - 1])]; return a + ((b - a) * s) / way.len }
    const p = way.pts
    let j = 1
    while (j < p.length - 1 && p[j].s < s) j++
    const a = at[key(p[j - 1])]
    const b = at[key(p[j])]
    return a + (b - a) * Math.max(0, Math.min(1, (s - p[j - 1].s) / (p[j].s - p[j - 1].s || 1)))
  }
}

/** A pretend skier who writes rows as the phone would. t0: start, pressure: with a barometer */
export function createSkier(g, { t0, seed = 5, pressure = true, noise = 3 }) {
  const map = g.map
  const r = rng(seed)
  const n = () => (r() + r() + r() - 1.5) * 1.15
  const high = heights(map)
  let rows = []
  let t = t0
  let ex = 0
  let ey = 0
  const put = (way, s, v, side = 0) => {
    const p = pointAt(way, s)
    const q = pointAt(way, Math.min(way.len, s + 6))
    const a = Math.atan2(q.x - p.x, q.y - p.y) + Math.PI / 2
    ex = ex * 0.95 + n() * noise * 0.31
    ey = ey * 0.95 + n() * noise * 0.31
    const x = p.x + Math.sin(a) * side + ex
    const y = p.y + Math.cos(a) * side + ey
    const h = high(way, s)
    const hp = h + n() * 0.35
    t += 1000
    rows.push([t, +(map.origin.lat + y / map.ky).toFixed(6), +(map.origin.lon + x / map.kx).toFixed(6), +(5 + r() * 4).toFixed(1), +(h + 31 + n() * 4).toFixed(1), +Math.max(0, v + n() * 0.3).toFixed(2), pressure ? +(1013.25 * Math.pow(1 - hp / 44330.8, 5.25588)).toFixed(2) : null])
  }
  const SPEED = { gondola: 4.5, tomamu: 4, powder: 4, romance: 2, tower: 4, nipo: 2 }
  let at = { way: map.ways.find((w) => w.k === 'run' && w.no === 24), s: 560, state: 'on' }
  const ran = {}
  let ups = 0
  const follow = (legs) => {
    for (const l of legs) {
      const dir = l.s1 >= l.s0 ? 1 : -1
      if (l.way.k === 'lift') {
        for (let i = 0; i < 70 + r() * 90; i++) put(l.way, 0, 0)
        const v = SPEED[map.lifts[l.way.no].id]
        for (let s = l.s0; s <= l.s1; s += v) put(l.way, s, v)
        ups++
        for (let i = 0; i < 20 + r() * 40; i++) put(l.way, l.way.len, 0)
      } else {
        const cruise = l.way.k === 'link' ? 2.5 : 5.5 + r() * 4.5
        let s = l.s0
        let stop = r() > 0.55 ? l.s0 + (l.s1 - l.s0) * (0.3 + r() * 0.4) : null
        while (dir > 0 ? s < l.s1 : s > l.s1) {
          if (stop !== null && (s - stop) * dir > 0) { for (let i = 0; i < 15 + r() * 40; i++) put(l.way, s, 0); stop = null }
          const v = Math.max(1.5, cruise * (0.8 + 0.3 * Math.sin(s / 70)))
          put(l.way, Math.max(0, Math.min(l.way.len, s)), v, l.way.k === 'run' ? Math.sin(s / 16) * 9 : 0)
          s += v * dir
        }
      }
      at = { way: l.way, s: l.s1, state: 'on' }
      if (l.way.no && l.way.k === 'run') ran[l.way.no] = (ran[l.way.no] || 0) + l.len
    }
  }
  return {
    follow,
    from(p, time) { at = { way: p.way, s: p.s, state: 'on' }; t = time; rows = [] },
    auto(level, place) { const c = suggest(g, at, t, { level, place, ran }); if (!c.length) return false; follow(c[Math.min(c.length - 1, r() > 0.6 ? 1 : 0)].guide.legs); return true },
    home(level, place) { const h = findWay(g, at, { place }, t, level); if (h.ok) follow(h.legs); for (let i = 0; i < 40; i++) put(at.way, at.s, 0) },
    take(n = Infinity) { return rows.splice(0, n) },
    get left() { return rows.length },
    get ups() { return ups },
  }
}

export function sampleDay(g, { rides = 6, level = 3, place = 0, ...o }) {
  const k = createSkier(g, o)
  while (k.ups < rides && k.auto(level, place)) { /* one more */ }
  k.home(level, place)
  return k.take()
}
