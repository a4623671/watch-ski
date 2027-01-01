// Where am I on the mountain: nearest marked run or lift, in metres (y = north).
export function prepareMap(raw) {
  const ways = raw.ways.map((w, i) => {
    const pts = []
    let len = 0
    const box = [Infinity, Infinity, -Infinity, -Infinity]
    for (let j = 0; j < w.p.length; j += 2) {
      const x = w.p[j]
      const y = w.p[j + 1]
      if (j) len += Math.hypot(x - w.p[j - 2], y - w.p[j - 1])
      pts.push({ x, y, s: len })
      box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y)
      box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y)
    }
    return { i, k: w.k, no: w.no, d: w.d, pts, len, box }
  })
  return { ...raw, ways, run: (no) => raw.runs[no - 1] || null }
}
export const toXY = (m, lat, lon) => ({ x: (lon - m.origin.lon) * m.kx, y: (lat - m.origin.lat) * m.ky })

export function project(way, x, y) {
  let best = null
  for (let j = 1; j < way.pts.length; j++) {
    const a = way.pts[j - 1]
    const b = way.pts[j]
    const dx = b.x - a.x
    const dy = b.y - a.y
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)))
    const px = a.x + dx * t
    const py = a.y + dy * t
    const d = Math.hypot(x - px, y - py)
    if (!best || d < best.d) best = { d, s: a.s + (b.s - a.s) * t, x: px, y: py }
  }
  return best
}
export function pointAt(way, s) {
  const p = way.pts
  let j = 1
  while (j < p.length - 1 && p[j].s < s) j++
  const a = p[j - 1]
  const b = p[j]
  const t = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1)))
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
}
export const bearing = (a, b) => ((Math.atan2(b.x - a.x, b.y - a.y) * 180) / Math.PI + 360) % 360
// down the run (or up the lift), averaged so that the map does not swing in every turn
export function tangent(way, s, span = 120) {
  return bearing(pointAt(way, Math.max(0, s - span / 3)), pointAt(way, Math.min(way.len, s + (span * 2) / 3)))
}

export const ON_M = 45 // a groomed run here is up to about 90 m wide
export const NEAR_M = 90

// climb: metres per second from the barometer, positive = up; null when unknown
export function createTracker(map) {
  let last = null
  let lastXY = null
  return {
    update(x, y, climb = null) {
      const moved = lastXY ? Math.hypot(x - lastXY.x, y - lastXY.y) : 0
      const heading = lastXY && moved > 4 ? bearing(lastXY, { x, y }) : null
      if (!lastXY || moved > 4) lastXY = { x, y }
      const found = []
      for (const w of map.ways) {
        const r = NEAR_M * 2
        if (x < w.box[0] - r || x > w.box[2] + r || y < w.box[1] - r || y > w.box[3] + r) continue
        const p = project(w, x, y)
        if (p.d > r) continue
        let score = p.d
        if (last && last.way === w) score -= 15
        if (w.k === 'lift') {
          const was = last && last.way === w
          if (climb !== null ? climb < 0.25 : !was) score += climb !== null && climb < -0.25 ? 500 : was ? 10 : 120
          else if (climb !== null) score -= 30
          if (p.d > 40) score += 200
        } else {
          if (climb !== null && climb > 0.6) score += 30
          if (w.k === 'link') score += 12
          if (!w.no && w.k === 'run') score += 8
          if (heading !== null && w.k === 'run') {
            const diff = Math.abs(((heading - tangent(w, p.s, 60) + 540) % 360) - 180)
            if (diff > 110) score += 20
          }
        }
        found.push({ way: w, s: p.s, d: p.d, x: p.x, y: p.y, score })
      }
      found.sort((a, b) => a.score - b.score)
      const best = found[0] || null
      const rival = best && found.find((f) => f !== best && f.way.k === 'run' && f.way.no !== best.way.no && f.score - best.score < 12)
      last = best
      const state = !best || best.d > NEAR_M ? 'off' : best.d > ON_M ? 'near' : 'on'
      return { ...(best || {}), state, heading, rival: rival && best.way.k === 'run' ? rival.way : null }
    },
  }
}
