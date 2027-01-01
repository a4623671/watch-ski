// Runs, drop and speed for the day. Plain data in `day`, so it can be saved as JSON and read back.
export const newDay = (t) => ({ v: 1, start: t, runs: [], drop: 0, top: 0, dist: 0, cur: null, mode: 'rest', alt: null, hi: null, lo: null, gap: 0 })
const START_DROP = 15 // metres down before it counts as a run
const LIFT_UP = 25 // metres up before it counts as a lift
const MAX_MS = 35 // 126 km/h: anything above is a bad fix

export function createRecorder(day) {
  let fix = null
  const speeds = []
  let speed = null
  const alts = []
  let smooth = day.alt
  const done = (t) => {
    const c = day.cur
    if (c && c.drop >= START_DROP) { c.end = t; day.runs.push(c) }
    day.cur = null
  }
  return {
    day,
    get speed() { return speed },
    get climb() { // m/s over the last 15 to 30 s, null when unknown
      if (alts.length < 2) return null
      const b = alts[alts.length - 1]
      const a = alts.find((q) => b.t - q.t <= 30000)
      return b.t - a.t >= 12000 ? (b.h - a.h) / ((b.t - a.t) / 1000) : null
    },
    // h: metres from the barometer
    altitude(h, t, runNo = 0) {
      if (!Number.isFinite(h)) return
      const prev = alts[alts.length - 1]
      if (prev && t - prev.t > 120000) { alts.length = 0; smooth = h } // after a gap start fresh, the drop below still counts
      smooth = smooth === null ? h : prev ? smooth + (h - smooth) * Math.min(1, (t - prev.t) / 4000) : h
      alts.push({ h: smooth, t })
      while (alts.length > 2 && t - alts[0].t > 40000) alts.shift()
      day.alt = smooth
      if (day.hi === null) { day.hi = day.lo = smooth; return }
      if (day.mode === 'down') {
        if (smooth < day.lo) { day.drop += day.lo - smooth; if (day.cur) day.cur.drop += day.lo - smooth; day.lo = smooth }
        else if (smooth > day.lo + LIFT_UP) { done(t); day.mode = 'up'; day.hi = smooth }
      } else {
        if (smooth > day.hi) day.hi = smooth
        else if (smooth < day.hi - START_DROP) {
          const d = day.hi - smooth
          day.mode = 'down'; day.lo = smooth; day.drop += d
          day.cur = { start: t, drop: d, top: 0, dist: 0, nos: [] }
        }
      }
      if (day.cur && runNo && day.cur.nos[day.cur.nos.length - 1] !== runNo) day.cur.nos.push(runNo)
    },
    position(x, y, t) {
      if (fix && t > fix.t) {
        const dt = (t - fix.t) / 1000
        const d = Math.hypot(x - fix.x, y - fix.y)
        const v = d / dt
        if (v > MAX_MS) { fix.bad = (fix.bad || 0) + 1; if (fix.bad > 3) fix = { x, y, t }; return false }
        if (dt <= 5) {
          speeds.push(v)
          if (speeds.length > 5) speeds.shift()
          speed = [...speeds].sort((a, b) => a - b)[speeds.length >> 1]
          if (day.mode === 'down' && speeds.length === 5 && speed > day.top) day.top = speed
          if (day.cur && speeds.length === 5 && speed > day.cur.top) day.cur.top = speed
          if (day.mode === 'down' && speed > 0.8) { day.dist += d; if (day.cur) day.cur.dist += d }
        } else { speeds.length = 0; speed = null }
      }
      fix = { x, y, t }
      return true
    },
    lost() { speeds.length = 0; speed = null },
    // the run you are on counts as soon as it has begun
    get count() { return day.runs.length + (day.cur ? 1 : 0) },
    finish(t) { done(t); return day },
  }
}
