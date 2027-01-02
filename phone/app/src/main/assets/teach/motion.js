// Turns a few key moments into a movement: where the board goes, how fast, and a body that fits every moment.
import { rider, skier, snow, toward, pull, clamp, vec, BOARD, SKI, RAD, G } from './body.js'

const { V, add, sub, unit, mix, sum, dot, cross } = vec
const ZERO = V(0, 0, 0)
export const ease = (t) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u) }
/** keys([[time, value], ...]) gives a smooth line through the values. Values may be objects of numbers. */
export function keys(list) {
  return (t) => {
    if (t <= list[0][0]) return list[0][1]
    for (let i = 1; i < list.length; i++) if (t < list[i][0]) return part(list[i - 1][1], list[i][1], ease((t - list[i - 1][0]) / (list[i][0] - list[i - 1][0])))
    return list[list.length - 1][1]
  }
}
export function part(a, b, t) { // between two worked-out moments
  if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * t
  if (Array.isArray(a) && Array.isArray(b)) return a.map((v, i) => part(v, b[i], t))
  if (a && b && typeof a === 'object' && typeof b === 'object') return Object.fromEntries(Object.keys(a).map((k) => [k, part(a[k], b[k], t)]))
  return t < 0.5 ? a : b
}
export function keeper(make, step = 0.05) { // each moment is worked out once
  const kept = new Map()
  const get = (i) => { if (!kept.has(i)) kept.set(i, make(i * step)); return kept.get(i) }
  return (t) => { const i = Math.floor(t / step + 1e-9); return part(get(i), get(i + 1), t / step - i) }
}
// sinks quickly when the brake comes on, rises slowly afterwards
export const sink = (low, want, dt) => low + (want - low) * (1 - Math.exp(-dt / (want > low ? 0.16 : 0.75)))

/**
 * Where it goes. course: the way the rider moves (radians, 90 degrees = straight down), speed: m/s; both functions of time.
 * slip: instead of a speed, the edge alone decides (side slip). loop: the end runs into the start.
 */
export function travel({ len, theta, course, speed, slip = null, loop = false }) {
  const dt = 1 / 120
  const n = Math.round(len / dt)
  const w = snow(theta)
  const v = []
  let now = 0
  for (let i = 0; i <= n; i++) {
    const t = i * dt
    if (slip) { if (i) now = Math.max(0, now + pull(slip(t), theta) * dt) } else now = speed(t)
    v.push(now)
  }
  const vel = v.map((k, i) => { const c = course(i * dt); return [Math.cos(c) * k, Math.sin(c) * k] })
  const x = [0]
  const s = [0]
  for (let i = 1; i <= n; i++) { x.push(x[i - 1] + ((vel[i][0] + vel[i - 1][0]) / 2) * dt); s.push(s[i - 1] + ((vel[i][1] + vel[i - 1][1]) / 2) * dt) }
  const pick = (list, i) => list[loop ? ((i % n) + n) % n : clamp(i, 0, n)]
  const raw = vel.map((_, i) => { const a = pick(vel, i - 1); const b = pick(vel, i + 1); const edge = !loop && (i === 0 || i === n) ? 1 : 2; return [(b[0] - a[0]) / (edge * dt), (b[1] - a[1]) / (edge * dt)] })
  const acc = raw.map((_, i) => { // muscles do not jerk: the body answers over a few tenths of a second
    let a = 0
    let b = 0
    let m = 0
    for (let k = -42; k <= 42; k += 2) { const g = Math.exp(-((k / 17) ** 2) / 2); const q = pick(raw, i + k); a += q[0] * g; b += q[1] * g; m += g }
    return [a / m, b / m]
  })
  const along = acc.map((a, i) => { const c = course(i * dt); return a[0] * Math.cos(c) + a[1] * Math.sin(c) }) // < 0 slows down
  const low = []
  const run = (from) => { for (let i = 0; i <= n; i++) { low[i] = sink(i ? low[i - 1] : from, clamp(-along[i] / 1.6, 0, 1), dt) } }
  run(0)
  if (loop) run(low[n])
  const at = (list, t) => { const p = clamp(t / dt, 0, n); const i = Math.min(n - 1, Math.floor(p)); return list[i] + (list[i + 1] - list[i]) * (p - i) }
  const at2 = (list, t) => { const p = clamp(t / dt, 0, n); const i = Math.min(n - 1, Math.floor(p)); return [0, 1].map((k) => list[i][k] + (list[i + 1][k] - list[i][k]) * (p - i)) }
  const world = (a) => sum([w.X, a[0]], [w.s, a[1]])
  return { len, theta, loop, v: (t) => at(v, t), x: (t) => at(x, t), s: (t) => at(s, t), acc: (t) => world(at2(acc, t)), vel: (t) => world(at2(vel, t)), along: (t) => at(along, t), low: (t) => at(low, t), end: { x: x[n], s: s[n] }, top: Math.max(...v) }
}

// ---- how a snowboarder stands on each edge; the two blend while the board is flat
export function stance(edgeDeg, low) {
  const h = ease((edgeDeg + 8) / 16) // 1 = heel edge, 0 = toe edge
  const open = clamp((12 - Math.abs(edgeDeg)) / 6, 0, 1)
  return part({ knee: 138 - low * 16, ankle: 22 + low * 6, trunk: 1, lim: [12, 34] }, { knee: 139 - low * 27 + open * 6, ankle: 17 - low * 4, trunk: 12 + low * 4, lim: [7, 27] }, h)
}

// ---- marks: arrows and pressed edges
const arrow = (from, to, ink, foot) => ({ from, to, ink, foot })
const spotOn = (p, i, end) => sum([p.feet[i].p, 1], [p.frame.across, end === 'heel' ? -0.085 : 0.205], [p.frame.up, end === 'heel' ? -0.1 : -0.085], [p.frame.along, (i ? -1 : 1) * (end === 'heel' ? 0.085 : 0.034)])
/** pushes down on the heel or toe end of a foot */
export const press = (p, i, end, k, ink = 'force') => { const q = spotOn(p, i, end); return arrow(add(q, p.frame.up, 0.14 + k * 0.2), q, ink, i) }
/** the foot's end goes up (k > 0) or down (k < 0) */
export const lift = (p, i, end, k, ink = 'toes') => { const q = spotOn(p, i, end); const top = add(q, p.frame.up, 0.1 + Math.abs(k) * 0.18); return k >= 0 ? arrow(q, top, ink, i) : arrow(top, q, ink, i) }
/** the snow pushes against the movement */
export const brake = (p, vel, k) => { const d = unit(vel); const q = add(add(p.spot, p.frame.n, 0.03), d, -0.06); return { ...arrow(q, add(q, d, -(0.16 + k * 0.62)), 'force'), name: 'brake' } }
export const shiftTo = (p, dir, m = 0.32, ink = 'weight') => { const d = unit(dir); return arrow(add(p.com, d, 0.08), add(p.com, d, 0.08 + m), ink) }
export const push = (from, dir, m, ink = 'force', foot) => arrow(from, add(from, unit(dir), m), ink, foot)
export { spotOn }

// ---- the band a board leaves behind, from where it has been
export function swept(line, t, heading, edge, half = 0.58, laps = null) {
  const w = snow(line.theta)
  const out = []
  for (let i = 0; i <= 105; i++) {
    let u = t - i * 0.05
    let dx = 0
    let ds = 0
    if (u < 0) { if (!line.loop || !laps) break; const n = Math.ceil(-u / line.len); if (n > laps) break; u += n * line.len; dx = -n * line.end.x; ds = -n * line.end.s }
    const at = sum([w.X, line.x(u) + dx - line.x(t)], [w.s, line.s(u) + ds - line.s(t)])
    const h = heading(u)
    const a = toward(w, h)
    const side = toward(w, h + Math.PI / 2)
    const e = edge(u)
    const c = add(at, side, clamp(-e / 4, -1, 1) * BOARD.half * 0.85)
    out.push([sum([c, 1], [a, half], [side, 0.018]), sum([c, 1], [a, -half], [side, -0.018])])
  }
  return out
}

/**
 * A ride on the board. heading, edge (degrees), front, course, speed: functions of time.
 * body(t, q): changes to the stance. marks(t, q): { arrows, lines, soles, words }.
 */
export function ride({ theta, len, loop = false, cut = false, heading, edge, course, speed, slip, front = () => 0.5, body = () => ({}), marks, phases, ...rest }) {
  const line = travel({ len, theta, course, speed, slip, loop: loop && !cut })
  const pose = keeper((t0) => {
    const t = loop && !cut ? ((t0 % len) + len) % len : Math.min(t0, len)
    const e = edge(t)
    const low = line.low(t)
    const q = { t, e, low, v: line.v(t), s: line.s(t), acc: line.acc(t) }
    return rider({ theta, heading: heading(t), edge: e * RAD, front: front(t), acc: q.acc, arms: 0.1, ...stance(e, low), ...body(t, q) })
  })
  return {
    ...rest, theta, len, cut, phases, line, heading, edge,
    at(t, laps = 0) {
      const p = pose(t)
      const e = edge(t)
      const q = { t, e, p, v: line.v(t), vel: line.vel(t), along: line.along(t), brake: clamp(-line.along(t) / 2.2, 0, 1), phase: phaseAt(phases, t) }
      const m = marks ? marks(t, q) : {}
      return { p, v: q.v, vel: q.vel, go: { x: line.x(t) + laps * line.end.x, s: line.s(t) + laps * line.end.s }, swept: [swept(line, t, heading, edge, 0.58, cut ? 0 : laps)], spray: { lines: [edgeEnds(p, e)], bite: clamp((Math.abs(e) - 6) / 10, 0.05, 1) }, ...boardDefaults(p, e, front(t)), ...m, near: q }
    },
  }
}
export const phaseAt = (phases, t) => Math.max(0, phases.findIndex((f) => t < f.to) < 0 ? phases.length - 1 : phases.findIndex((f) => t < f.to))
const edgeEnds = (p, e) => { const c = add(p.frame.mid, p.frame.across, e > 0 ? -BOARD.half : BOARD.half); return [add(c, p.frame.along, 0.6), add(c, p.frame.along, -0.6)] }
/** what the soles feel and which edge is lit when the lesson says nothing else */
export function boardDefaults(p, e, front = 0.5) {
  const heel = clamp(0.5 + e * 0.028, 0.04, 1)
  const share = [front * 2, (1 - front) * 2]
  return { soles: share.map((k) => ({ heel: clamp(heel * k, 0, 1), toe: clamp((1 - heel) * k, 0, 1) })), lines: { heel: e > 3 ? heel : 0, toe: e < -3 ? 1 - heel : 0 } }
}

/** A few set positions, for falls and for getting up. Each key: [time, rider options]; balanced ones are worked out first. */
export function tumble({ theta, len, cut = true, moments, heading = () => 0, course = () => Math.PI / 2, speed = () => 0, marks, phases, kind = rider, ...rest }) {
  const line = travel({ len, theta, course, speed })
  const axes = (w, h, turn) => { // the body's own ahead and left in the snow
    const f = kind === rider ? toward(w, h + Math.PI / 2) : toward(w, h)
    const l = kind === rider ? toward(w, h) : toward(w, h - Math.PI / 2)
    return [sum([f, Math.cos(turn)], [l, Math.sin(turn)]), sum([l, Math.cos(turn)], [f, -Math.sin(turn)])]
  }
  const on = (p, v, t, turn = 0) => { const [f, l] = axes(snow(theta), heading(t), turn); return { f: dot(v, f), r: dot(v, p.frame.n), l: dot(v, l) } }
  const solid = moments.map(([t, o]) => { // everything as positions, so that one runs smoothly into the next
    if (o.set && o.hands) return [t, o]
    const p = kind({ theta, heading: heading(t), arms: 0.1, ...o })
    const h = on(p, p.hips, t, o.face)
    const up = on(p, V(0, 1, 0), t, o.face)
    return [t, { ...o, set: o.set || { f: h.f, r: h.r, l: h.l, trunk: p.trunk, side: up.l / up.r }, hands: o.hands || p.hands.map((q) => { const c = on(p, q, t, o.face); return [c.f, c.r, c.l] }) }]
  })
  const names = [...new Set(solid.flatMap(([, o]) => Object.keys(o)))]
  const rest0 = { edge: 0, waist: 0, look: 0, gaze: 0, twist: 0, raise: 0, face: 0, wedge: 0, edges: [0, 0], lead: 0, lift: [0, 0], wing: 0 }
  const full = solid.map(([t, o]) => [t, Object.fromEntries(names.filter((k) => k in rest0 || ['set', 'hands', 'backFoot', 'wing'].includes(k)).map((k) => [k, k in o ? o[k] : rest0[k]]))])
  const now = keys(full.map(([t, o]) => [t, { ...o, set: { side: 0, l: 0, ...o.set } }]))
  const pose = keeper((t0) => {
    const t = Math.min(t0, len)
    const o = now(t)
    const h = heading(t)
    const w = snow(theta)
    const [f, l] = axes(w, h, o.face || 0)
    return kind({ theta, heading: h, ...o, hands: o.hands.map(([a, b, c]) => sum([f, a], [w.n, b], [l, c])) })
  }, 0.04)
  const edge = (t) => (now(t).edge || 0) / RAD
  return {
    ...rest, theta, len, cut, phases, line, heading, edge,
    at(t) {
      const p = pose(t)
      const q = { t, p, e: edge(t), v: line.v(t), vel: line.vel(t), phase: phaseAt(phases, t), o: now(t) }
      const m = marks ? marks(t, q) : {}
      return { p, v: q.v, vel: q.vel, go: { x: line.x(t), s: line.s(t) }, swept: kind === rider ? [swept(line, t, heading, edge)] : [], spray: { lines: [], bite: 0 }, soles: [{ heel: 0, toe: 0 }, { heel: 0, toe: 0 }], lines: {}, ...m, near: q }
    },
  }
}

/** A ride on skis. wedge (degrees, half the opening), edges: [left, right] in degrees (inside edge > 0), out: share of the weight on the left ski. */
export function glide({ theta, len, loop = false, cut = false, heading, course = heading, speed, wedge, edges, out = () => 0.5, lead = () => 0, body = () => ({}), marks, phases, ...rest }) {
  const line = travel({ len, theta, course, speed, loop: loop && !cut })
  const wrapT = (t0) => (loop && !cut ? ((t0 % len) + len) % len : clamp(t0, 0, len))
  const pose = keeper((t0) => {
    const t = wrapT(t0)
    const low = line.low(t)
    return skier({ theta, heading: heading(t), wedge: wedge(t) * RAD, edges: edges(t), out: out(t), lead: lead(t), acc: line.acc(t), knee: 148 - low * 16, ...body(t, { t, low, v: line.v(t) }) })
  })
  const w = snow(theta)
  const trail = (i, t, laps) => {
    const list = []
    for (let k = 0; k <= 105; k++) {
      let u = t - k * 0.05
      let n = 0
      if (u < 0) { if (!loop || cut) break; n = Math.ceil(-u / len); if (n > laps) break; u += n * len }
      const at = sum([w.X, line.x(u) - n * line.end.x - line.x(t)], [w.s, line.s(u) - n * line.end.s - line.s(t)])
      const h = heading(u)
      const a = toward(w, h)
      const l = toward(w, h - Math.PI / 2)
      const g = wedge(u) * RAD
      const c = sum([at, 1], [l, (i ? -1 : 1) * (SKI.gap / 2 + Math.sin(g) * 0.62)], [a, (i ? -1 : 1) * lead(u)])
      const d = toward(w, h + (i ? -g : g))
      const s = toward(w, h + (i ? -g : g) - Math.PI / 2)
      list.push([sum([c, 1], [d, 0.5], [s, 0.03]), sum([c, 1], [d, -0.55], [s, -0.03])])
    }
    return list
  }
  return {
    ...rest, theta, len, cut, phases, line, heading, wedge,
    at(t, laps = 0) {
      const p = pose(t)
      const q = { t, p, v: line.v(t), vel: line.vel(t), along: line.along(t), brake: clamp(-line.along(t) / 1.6, 0, 1), phase: phaseAt(phases, t), out: out(t), edges: edges(t) }
      const m = marks ? marks(t, q) : {}
      return { p, v: q.v, vel: q.vel, go: { x: line.x(t) + laps * line.end.x, s: line.s(t) + laps * line.end.s }, swept: [0, 1].map((i) => trail(i, t, laps)), spray: { lines: p.skis.map((k) => [add(k.mid, k.along, 0.5), add(k.mid, k.along, -0.6)]), bite: clamp((Math.max(...q.edges.map(Math.abs)) - 6) / 14, 0.03, 1) * clamp(wedge(t) / 12 + Math.abs(dot(unit(add(q.vel, V(1e-6, 0, 0))), p.frame.side)) * 2, 0, 1) }, ...skiDefaults(p, q), ...m, near: q }
    },
  }
}
export function skiDefaults(p, q) {
  const share = [q.out, 1 - q.out]
  return { soles: share.map((k) => ({ heel: clamp(k, 0, 1) * 0.8, toe: clamp(k, 0, 1) })), lines: { ski: [0, 1].map((i) => { const e = q.edges[i]; const k = clamp((Math.abs(e) / 14) * share[i] * 1.8, 0, 1); const inside = e > 0; return inside === (i === 1) ? { l: k, r: 0 } : { l: 0, r: k } }) } }
}
/** presses down on one ski */
export const load = (p, i, k, ink = 'force') => { const q = sum([p.skis[i].mid, 1], [p.skis[i].up, 0.16], [p.frame.side, (i ? -1 : 1) * 0.16]); return arrow(add(q, p.frame.n, 0.12 + k * 0.3), q, ink) }
/** the tail of a ski goes outwards */
export const spread = (p, i, k, ink = 'toes') => { const q = sum([p.skis[i].mid, 1], [p.skis[i].along, -0.6], [p.frame.n, 0.06]); return arrow(q, add(q, p.skis[i].side, (i ? -1 : 1) * (0.14 + k * 0.2)), ink) }
export { G }
