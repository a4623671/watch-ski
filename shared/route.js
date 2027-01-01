// The way to a lift or to the lodging: marked runs downhill, lifts uphill while they run.
import { project } from './track.js'

// Easier runs first, and never harder than the run you chose unless there is hardly another way.
const factor = (d, mine) => (d > Math.max(2, mine) ? 5 : d === 4 ? 2 : d === 3 ? 1.2 : 1)
const SKI = 5 // m/s, an unhurried pace
const LIFT_SPEED = { gondola: 4.5, tomamu: 4, powder: 4, romance: 2, tower: 4, nipo: 2 }
const WAIT = 180 // s, queue and getting on
const CHANGE = 25 // s, so that it does not send you onto another run to save a few metres
const key = (p) => p.x + ',' + p.y

export function buildGraph(map) {
  const uses = {}
  for (const w of map.ways) w.pts.forEach((p, j) => { uses[key(p)] = (uses[key(p)] || 0) + (j === 0 || j === w.pts.length - 1 ? 2 : 1) })
  const places = map.places.map((pl) => {
    let best = null
    for (const w of map.ways) {
      if (w.k !== 'run' || !w.no || w.d > 2) continue // named, easy runs only
      for (const p of w.pts) {
        const d = Math.hypot(p.x - pl.stop[0], p.y - pl.stop[1])
        if (!best || d < best.d) best = { d, p }
      }
    }
    uses[key(best.p)] = 2 // make it a stop on the map
    return { name: pl.name, x: pl.p[0], y: pl.p[1], node: key(best.p), walk: Math.round(Math.hypot(best.p.x - pl.p[0], best.p.y - pl.p[1])) }
  })
  const out = {}
  const edges = []
  const add = (way, a, b, from, to, back) => {
    const e = { way, from, to, s0: a.s, s1: b.s, len: Math.abs(b.s - a.s), back }
    edges.push(e)
    ;(out[from] = out[from] || []).push(e)
    out[to] = out[to] || []
  }
  for (const w of map.ways) {
    let a = w.pts[0]
    if (w.k === 'lift') { add(w, a, w.pts[w.pts.length - 1], key(a), key(w.pts[w.pts.length - 1])); continue }
    for (let j = 1; j < w.pts.length; j++) {
      const b = w.pts[j]
      if (uses[key(b)] < 2) continue
      add(w, a, b, key(a), key(b))
      if (w.k === 'link') add(w, b, a, key(b), key(a), true)
      a = b
    }
  }
  const lifts = map.ways.filter((w) => w.k === 'lift').map((w) => ({ ...map.lifts[w.no], no: w.no, way: w, base: key(w.pts[0]), top: key(w.pts[w.pts.length - 1]) }))
  return { out, edges, places, lifts, map }
}

// Local time at the resort, whatever zone the watch is in: { md: 215, min: 885 }
export function clock(map, ms) {
  const d = new Date(ms + map.utcOffsetH * 3600000)
  return { md: (d.getUTCMonth() + 1) * 100 + d.getUTCDate(), min: d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60 }
}
const hm = (n) => Math.floor(n / 100) * 60 + (n % 100)
export function hoursOf(lift, md) {
  const h = lift.hours.find(([a, b]) => (a <= b ? md >= a && md <= b : md >= a || md <= b))
  return h ? { open: hm(h[2]), close: hm(h[3]) } : null
}

function cost(e, mine) {
  if (e.way.k === 'link') return e.len / 1 + 15
  return (e.len / SKI) * (e.way.no ? factor(e.way.d, mine) : 1)
}
// at: { way, s, d } from the tracker. target: { lift: no } | { nearest: true } | { place: i }
export function findWay(g, at, target, now) {
  const easy = search(g, at, target, now, false)
  if (easy.ok || easy.why === 'off') return easy
  const any = search(g, at, target, now, true)
  return any.ok ? any : easy
}
// black: may it lead onto an advanced run although you are not on one
function search(g, at, target, now, black) {
  if (!at || !at.way || at.state === 'off') return { ok: false, why: 'off' }
  const t = clock(g.map, now)
  const mine = at.way.k === 'run' ? at.way.d : 2
  const start = []
  if (at.way.k === 'lift') {
    const l = g.lifts.find((x) => x.way === at.way)
    start.push({ node: l.top, sec: (at.way.len - at.s) / LIFT_SPEED[l.id], len: 0, first: { way: at.way, s0: at.s, s1: at.way.len, len: at.way.len - at.s, riding: true } })
  } else {
    for (const e of g.edges) {
      if (e.way !== at.way || at.s < Math.min(e.s0, e.s1) - 0.5 || at.s > Math.max(e.s0, e.s1) + 0.5) continue
      const len = Math.abs(e.s1 - at.s)
      start.push({ node: e.to, sec: cost({ ...e, len }, mine), len, first: { way: e.way, s0: at.s, s1: e.s1, len } })
    }
  }
  const best = {}
  const open = []
  for (const s of start) if (!best[s.node] || s.sec < best[s.node].sec) { best[s.node] = { sec: s.sec, first: s.first }; open.push(s.node) }
  const closed = []
  while (open.length) {
    let i = 0
    for (let j = 1; j < open.length; j++) if (best[open[j]].sec < best[open[i]].sec) i = j
    const n = open.splice(i, 1)[0]
    const b = best[n]
    if (b.done) continue
    b.done = true
    const on = (b.edge || b.first).way
    for (const e of g.out[n] || []) {
      if (e.way.k === 'run' && !e.way.no && e.way !== at.way) continue // not on the resort's own list
      if (!black && e.way.d === 4 && mine < 4) continue
      let sec
      if (e.way.k === 'lift') {
        if (target.nearest || target.lift !== undefined) continue
        const l = g.lifts[e.way.no]
        const h = hoursOf(l, t.md)
        const arrive = t.min + b.sec / 60
        if (!h || arrive > h.close - 2 || arrive < h.open - 20) { closed.push(l); continue }
        sec = WAIT + e.len / LIFT_SPEED[l.id]
      } else sec = cost(e, mine) + (e.way.k === 'run' && on.k === 'run' && e.way.no !== on.no ? CHANGE : 0)
      if (!best[e.to] || b.sec + sec < best[e.to].sec) { best[e.to] = { sec: b.sec + sec, from: n, edge: e }; open.push(e.to) }
    }
  }
  let end
  let lift = null
  if (target.place !== undefined) end = g.places[target.place].node
  else {
    const list = g.lifts.filter((l) => (target.nearest ? true : l.no === target.lift) && best[l.base] && !(at.way === l.way))
      .filter((l) => { const h = hoursOf(l, t.md); const a = t.min + best[l.base].sec / 60; return h && a <= h.close - 2 && a >= h.open - 20 })
      .sort((a, b) => best[a.base].sec - best[b.base].sec)
    lift = list[0] || null
    if (!lift) return { ok: false, why: 'closed', t }
    end = lift.base
  }
  if (!best[end]) return { ok: false, why: closed.length ? 'closed' : 'noway', closed, t }
  const legs = []
  for (let n = end; n; n = best[n].from) legs.unshift(best[n].edge ? { way: best[n].edge.way, s0: best[n].edge.s0, s1: best[n].edge.s1, len: best[n].edge.len } : best[n].first)
  const steps = []
  for (const l of legs) {
    const k = steps[steps.length - 1]
    const same = k && ((k.k === l.way.k && k.no === l.way.no) || (l.way.k === 'link' && k.k !== 'lift') || (k.k === 'link' && l.way.k === 'run'))
    if (same) { k.len += l.len; if (k.k === 'link') { k.k = l.way.k; k.no = l.way.no; k.d = l.way.d } } else steps.push({ k: l.way.k, no: l.way.no, d: l.way.d, len: l.len, riding: !!l.riding })
  }
  for (const s of steps) if (s.k === 'lift') { const h = hoursOf(g.lifts[s.no], t.md); s.name = g.lifts[s.no].name; s.close = h && h.close }
  const rides = steps.filter((s) => s.k === 'lift' && !s.riding)
  return {
    ok: true, legs, steps, lift, sec: best[end].sec, t,
    ski: legs.filter((l) => l.way.k !== 'lift').reduce((a, l) => a + l.len, 0),
    left: lift ? hoursOf(lift, t.md).close - t.min : rides.length ? Math.min(...rides.map((r) => r.close)) - t.min : null,
    place: target.place !== undefined ? g.places[target.place] : null,
  }
}
export { project }
