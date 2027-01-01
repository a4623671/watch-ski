// From the raw log to the day: runs, lifts, speed, drop. The phone only writes down what it measured;
// everything else is worked out here, so a better rule also improves the days already skied.
// A row: [t ms, lat, lon, accuracy m, altitude m, speed m/s, pressure hPa], empty where the phone had nothing.
import { createTracker, toXY } from './track.js'

const UP = 22 // metres up in a row before it is a ride
const DOWN = 14 // metres down in a row before it is a run
const MAX = 35 // m/s, above this it is a bad fix
const ACC = 35 // m, a worse position is not used
export const parse = (line) => { const c = line.split(','); if (c.length < 7) return null; const r = c.map((v) => (v === '' ? null : Number(v))); return Number.isFinite(r[0]) && r[0] > 0 ? r : null }
const heightOf = (p) => 44330.8 * (1 - Math.pow(p / 1013.25, 0.190263))

export function createDay(map) {
  const track = createTracker(map)
  const pts = [] // { t, x, y, v, h, way }
  let last = null
  let smooth = null
  let baro = false
  let shift = null // what the air pressure makes of the height against the satellites
  let misses = 0
  let at = null
  const recent = []
  const climb = () => { const b = pts[pts.length - 1]; for (let i = pts.length - 2; i >= 0; i--) { const d = b.t - pts[i].t; if (d > 30000) return null; if (d >= 12000) return (b.h - pts[i].h) / (d / 1000) } return null }

  function add(row) {
    const [t, lat, lon, acc, alt, speed, press] = row
    if (last && t <= last.t) return at
    const gap = last ? (t - last.t) / 1000 : 0
    // height: the barometer moves smoothly, the satellites jump about
    let h = null
    if (press) {
      const p = heightOf(press)
      if (!baro) { baro = true; shift = alt !== null ? alt - p : smooth !== null ? smooth - p : 0 } else if (alt !== null) shift += (alt - p - shift) * 0.002
      h = p + shift
    } else if (alt !== null && !baro) h = alt
    if (h !== null) smooth = smooth === null || gap > 120 ? h : smooth + (h - smooth) * Math.min(1, gap / (press ? 4 : 9))
    if (lat === null || lon === null || acc > ACC) return at
    const { x, y } = toXY(map, lat, lon)
    let v = null
    if (last && gap > 0) {
      const d = Math.hypot(x - last.x, y - last.y)
      if (d / gap > MAX) { if (++misses < 4) return at } // a jump; believe it only when the next ones agree
      else if (gap <= 6) {
        const step = d / gap
        // the speed the receiver measures directly is the better one, but not when the positions contradict it
        v = speed === null ? step : Math.min(speed, step * 1.5 + 1.5)
      }
    }
    misses = 0
    last = { t, x, y }
    recent.push(v)
    if (recent.length > 3) recent.shift()
    const p = { t, x, y, v, h: smooth, way: null, acc }
    pts.push(p)
    at = track.update(x, y, climb())
    if (at.way && at.state === 'on') p.way = at.way
    at.t = t
    at.acc = acc
    return at
  }

  function summary() {
    const day = { start: pts.length ? pts[0].t : 0, end: pts.length ? pts[pts.length - 1].t : 0, events: [], runs: 0, lifts: 0, drop: 0, dist: 0, top: 0, ski: 0, ride: 0, ran: {} }
    for (const l of zigzag(pts)) {
      let { a, b } = l
      // leave out the waiting before and after
      while (a < b && (pts[a + 1].v === null || pts[a + 1].v < 0.8) && Math.abs(pts[a + 1].h - pts[l.a].h) < 3) a++
      while (b > a && !l.open && (pts[b].v === null || pts[b].v < 0.8) && Math.abs(pts[b - 1].h - pts[l.b].h) < 3) b--
      const e = { kind: l.up ? 'lift' : 'run', start: pts[a].t, end: pts[b].t, h: Math.abs(pts[l.b].h - pts[l.a].h), open: !!l.open }
      if (l.up) {
        const votes = {}
        let n = 0
        for (let i = a; i <= b; i++) { n++; const w = pts[i].way; if (w && w.k === 'lift') votes[w.no] = (votes[w.no] || 0) + 1 }
        const best = Object.entries(votes).sort((p, q) => q[1] - p[1])[0]
        e.lift = best && best[1] > n * 0.35 ? Number(best[0]) : null
        e.name = e.lift === null ? '往上移動' : map.lifts[e.lift].name
        if (e.lift !== null) { day.lifts++; day.ride += e.end - e.start }
      } else {
        let dist = 0
        let top3 = 0
        let move = 0
        const nos = []
        for (let i = a + 1; i <= b; i++) {
          const p = pts[i]
          const dt = (p.t - pts[i - 1].t) / 1000
          if (p.v !== null && p.v > 0.8 && dt <= 6) {
            dist += p.v * dt
            move += dt
            if (p.way && p.way.k === 'run' && p.way.no) {
              day.ran[p.way.no] = (day.ran[p.way.no] || 0) + p.v * dt
              const k = nos.find((q) => q.no === p.way.no)
              if (k) k.m += p.v * dt; else nos.push({ no: p.way.no, m: p.v * dt })
            }
          }
          if (i >= a + 3) { // fast only counts when it lasts three seconds in a row
            const q = [pts[i].v, pts[i - 1].v, pts[i - 2].v]
            if (q.every((s) => s !== null) && pts[i].t - pts[i - 2].t <= 4000 && pts[i].acc <= 20) top3 = Math.max(top3, Math.min(...q))
          }
        }
        if (dist < 60) continue // standing about while the air pressure changes
        Object.assign(e, { dist, top: top3, move: move * 1000, nos: nos.filter((q) => q.m > 60).map((q) => q.no) })
        day.runs++
        day.drop += e.h
        day.dist += dist
        day.top = Math.max(day.top, top3)
        day.ski += e.end - e.start
      }
      day.events.push(e)
    }
    return day
  }
  return {
    add, summary, pts,
    get at() { return at },
    get climb() { return pts.length > 2 ? climb() : null },
    get speed() { const r = recent.filter((v) => v !== null).sort((a, b) => a - b); return r.length ? r[r.length >> 1] : null },
  }
}

// Splits a height line into ups and downs. a and b are the turning points themselves.
export function zigzag(pts) {
  const out = []
  let dir = 0
  let hi = -1
  let lo = -1
  for (let i = 0; i < pts.length; i++) {
    const h = pts[i].h
    if (h === null) continue
    if (hi < 0) { hi = lo = i; continue }
    if (dir === 0) {
      if (h > pts[hi].h) hi = i
      if (h < pts[lo].h) lo = i
      if (pts[hi].h - h >= DOWN && hi < i) { dir = -1; out.push({ up: false, a: hi, b: i }); lo = i } else if (h - pts[lo].h >= UP && lo < i) { dir = 1; out.push({ up: true, a: lo, b: i }); hi = i }
    } else if (dir > 0) {
      if (h >= pts[hi].h) { hi = i; out[out.length - 1].b = i } else if (pts[hi].h - h >= DOWN) { dir = -1; out.push({ up: false, a: hi, b: i }); lo = i }
    } else if (h <= pts[lo].h) { lo = i; out[out.length - 1].b = i } else if (h - pts[lo].h >= UP) { dir = 1; out.push({ up: true, a: lo, b: i }); hi = i }
  }
  if (out.length) out[out.length - 1].open = true
  return out
}
