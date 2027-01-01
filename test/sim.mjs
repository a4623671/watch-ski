// A pretend skier: rides lifts, skis runs with turns, one fix a second, GPS noise and a barometer.
import { pointAt } from '../shared/track.js'
export function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 } }
// legs: [{ way, from, to, v, h0, h1, turn }] ; yields { x, y, h, t }
export function* ski(legs, { t0, seed = 1, noise = 4 }) {
  const r = rng(seed)
  const g = () => (r() + r() + r() - 1.5) * 1.15
  let t = t0
  let ex = 0
  let ey = 0
  for (const l of legs) {
    if (l.wait) { for (let i = 0; i < l.wait; i++) { t += 1000; ex = ex * 0.95 + g() * noise * 0.31; ey = ey * 0.95 + g() * noise * 0.31; yield { x: l.at.x + ex, y: l.at.y + ey, h: l.h + g() * 0.6, t, true: l.at } } continue }
    const len = Math.abs(l.to - l.from)
    for (let d = 0; d <= len; d += l.v) {
      const s = l.from + (l.to > l.from ? d : -d)
      const p = pointAt(l.way, s)
      const q = pointAt(l.way, Math.min(l.way.len, s + 5))
      const a = Math.atan2(q.x - p.x, q.y - p.y) + Math.PI / 2
      const side = (l.turn || 0) * Math.sin(d / 18)
      t += 1000
      ex = ex * 0.95 + g() * noise * 0.31 // errors drift, they do not jump about
      ey = ey * 0.95 + g() * noise * 0.31
      const at = { x: p.x + Math.sin(a) * side, y: p.y + Math.cos(a) * side }
      yield { x: at.x + ex, y: at.y + ey, h: l.h0 + ((l.h1 - l.h0) * d) / len + g() * 0.6, t, true: at, leg: l }
    }
  }
}
