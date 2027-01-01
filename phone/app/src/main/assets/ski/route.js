// The way to a lift or to the lodging: marked runs downhill, lifts uphill while they run.
import { project } from './track.js'

// Easier runs first; runs above the chosen level only when there is hardly another way.
const factor = (d, mine) => (d > mine ? 5 : d === 4 ? 2 : d === 3 ? 1.2 : 1)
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
// at: { way, s, d } from the tracker. target: { lift: no } | { nearest: true } | { place: i } | { run: no, begun }
// level: the hardest run the skier wants. To a lift or home a harder run is a last resort; to a run it is never used.
export function findWay(g, at, target, now, level = 2) {
  if (target.run) return toRun(g, at, target, now, level)
  let first = null
  for (const cap of [level, 3, 4]) {
    if (cap < level) continue
    const r = search(g, at, target, now, { cap, level })
    if (r.ok || r.why === 'off') return r
    first = first || r
  }
  return first
}

// Shortest times from here to every junction. cap: nothing harder is entered. spare: minutes a lift must still run.
function explore(g, at, now, { cap, level, lifts = true, spare = 0 }) {
  const t = clock(g.map, now)
  const start = []
  if (at.way.k === 'lift') {
    const l = g.lifts.find((x) => x.way === at.way)
    start.push({ node: l.top, sec: (at.way.len - at.s) / LIFT_SPEED[l.id], first: { way: at.way, s0: at.s, s1: at.way.len, len: at.way.len - at.s, riding: true } })
  } else {
    for (const e of g.edges) {
      if (e.way !== at.way || at.s < Math.min(e.s0, e.s1) - 0.5 || at.s > Math.max(e.s0, e.s1) + 0.5) continue
      const len = Math.abs(e.s1 - at.s)
      start.push({ node: e.to, sec: cost({ ...e, len }, level), first: { way: e.way, s0: at.s, s1: e.s1, len } })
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
      // unnamed runs are not on the resort's own list; the rest of the run you are on is always allowed
      if (e.way.k === 'run' && (!e.way.no || e.way.d > cap) && !(e.way === at.way && e.s0 >= at.s - 0.5)) continue
      let sec
      if (e.way.k === 'lift') {
        if (!lifts) continue
        const l = g.lifts[e.way.no]
        const h = hoursOf(l, t.md)
        const arrive = t.min + b.sec / 60
        if (!h || arrive > h.close - 2 - spare || arrive < h.open - 20) { closed.push(l); continue }
        sec = WAIT + e.len / LIFT_SPEED[l.id]
      } else sec = cost(e, level) + (e.way.k === 'run' && on.k === 'run' && e.way.no !== on.no ? CHANGE : 0)
      if (!best[e.to] || b.sec + sec < best[e.to].sec) { best[e.to] = { sec: b.sec + sec, from: n, edge: e }; open.push(e.to) }
    }
  }
  return { best, closed, t }
}

// Turns the junctions back into stretches (legs, for the map) and instructions (steps, for the words).
function trace(g, { best, t }, end, more = [], extra = {}) {
  const legs = []
  for (let n = end; n; n = best[n].from) legs.unshift(best[n].edge ? { way: best[n].edge.way, s0: best[n].edge.s0, s1: best[n].edge.s1, len: best[n].edge.len } : best[n].first)
  legs.push(...more)
  const steps = []
  for (const l of legs) {
    const k = steps[steps.length - 1]
    const same = k && ((k.k === l.way.k && k.no === l.way.no) || (l.way.k === 'link' && k.k !== 'lift') || (k.k === 'link' && l.way.k === 'run'))
    if (same) { k.len += l.len; if (k.k === 'link') { k.k = l.way.k; k.no = l.way.no; k.d = l.way.d } } else steps.push({ k: l.way.k, no: l.way.no, d: l.way.d, len: l.len, riding: !!l.riding })
  }
  for (const s of steps) if (s.k === 'lift') { const h = hoursOf(g.lifts[s.no], t.md); s.name = g.lifts[s.no].name; s.close = h && h.close }
  const rides = steps.filter((s) => s.k === 'lift' && !s.riding)
  return {
    ok: true, legs, steps, lift: null, place: null, run: null, t,
    ski: legs.reduce((a, l) => a + (l.way.k === 'lift' ? 0 : l.len), 0),
    sec: best[end].sec, hardest: Math.max(0, ...steps.slice(1).map((s) => (s.k === 'run' ? s.d : 0))),
    left: rides.length ? Math.min(...rides.map((r) => r.close)) - t.min : null,
    ...extra,
  }
}

function search(g, at, target, now, o) {
  if (!at || !at.way || at.state === 'off') return { ok: false, why: 'off' }
  const ex = explore(g, at, now, { ...o, lifts: target.place !== undefined })
  const { best, closed, t } = ex
  if (target.place !== undefined) {
    const pl = g.places[target.place]
    return best[pl.node] ? trace(g, ex, pl.node, [], { place: pl }) : { ok: false, why: closed.length ? 'closed' : 'noway', t }
  }
  const lift = g.lifts.filter((l) => (target.nearest ? true : l.no === target.lift) && best[l.base] && at.way !== l.way)
    .filter((l) => { const h = hoursOf(l, t.md); const a = t.min + best[l.base].sec / 60; return h && a <= h.close - 2 && a >= h.open - 20 })
    .sort((a, b) => best[a.base].sec - best[b.base].sec)[0]
  return lift ? trace(g, ex, lift.base, [], { lift, left: hoursOf(lift, t.md).close - t.min }) : { ok: false, why: 'closed', t }
}

// The stretches of a run from its top: the first one, and those that carry on where it ends.
export function chainOf(map, no) {
  const chain = []
  for (const w of map.ways) {
    if (w.k !== 'run' || w.no !== no) continue
    const end = chain.length ? chain[chain.length - 1].pts[chain[chain.length - 1].pts.length - 1] : null
    if (!end || key(end) === key(w.pts[0])) chain.push(w)
  }
  return chain
}
export const chainLen = (chain) => chain.reduce((a, w) => a + w.len, 0)
const whole = (chain) => chain.map((w) => ({ way: w, s0: 0, s1: w.len, len: w.len }))

function toRun(g, at, target, now, level) {
  if (!at || !at.way || at.state === 'off') return { ok: false, why: 'off' }
  const chain = chainOf(g.map, target.run)
  const run = g.map.run(target.run)
  if (target.begun) {
    const i = chain.indexOf(at.way)
    if (i < 0) return { ok: false, why: 'left' }
    const legs = whole(chain.slice(i))
    legs[0] = { way: at.way, s0: at.s, s1: at.way.len, len: at.way.len - at.s }
    const len = legs.reduce((a, l) => a + l.len, 0)
    return { ok: true, legs, steps: [{ k: 'run', no: target.run, d: run.d, len }], lift: null, place: null, run, begun: true, t: clock(g.map, now), sec: len / SKI, hardest: 0, left: null }
  }
  const ex = explore(g, at, now, { cap: level, level })
  const top = key(chain[0].pts[0])
  return ex.best[top] ? trace(g, ex, top, whole(chain), { run }) : { ok: false, why: ex.closed.length ? 'closed' : 'noway', t: ex.t }
}

const SPARE = 10 // minutes every lift on the way must still run after you get there
// Up to `count` runs worth skiing next. ran: { runNo: metres skied today }
// Each one: not harder than the level, reached by nothing harder, and with a way back to the lodging afterwards.
export function suggest(g, at, now, { level, place, ran = {}, count = 3 }) {
  if (!at || !at.way || at.state === 'off') return []
  const ex = explore(g, at, now, { cap: level, level, spare: SPARE })
  const list = []
  for (const run of g.map.runs) {
    if (run.d > level) continue
    const chain = chainOf(g.map, run.no)
    const b = ex.best[key(chain[0].pts[0])]
    if (!b) continue
    if (chain.includes(at.way) && at.s > at.way.len * 0.2 && at.s < at.way.len * 0.8) continue // on it already
    const len = chainLen(chain)
    const done = (ran[run.no] || 0) > len * 0.4
    const easy = Math.max(0, level - Math.max(2, run.d)) * 8
    list.push({ run, chain, len, done, sec: b.sec, score: b.sec / 60 + (done ? 15 : 0) + easy - Math.min(len, 2500) / 250 })
  }
  list.sort((a, b) => a.score - b.score)
  const out = []
  for (const c of list) {
    const last = c.chain[c.chain.length - 1]
    const then = now + (c.sec + c.len / SKI) * 1000
    if (!search(g, { way: last, s: last.len, state: 'on' }, { place }, then, { cap: level, level, spare: SPARE }).ok) continue
    out.push({ run: c.run, len: c.len, done: c.done, guide: trace(g, ex, key(c.chain[0].pts[0]), whole(c.chain), { run: c.run }) })
    if (out.length === count) break
  }
  return out
}
export { project }
