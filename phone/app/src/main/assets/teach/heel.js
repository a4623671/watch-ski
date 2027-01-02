// The side slip on either edge: what the edge does, what the speed does, and the trial where the reader moves the edge.
import { rider, pull, snow, SLOPE, RAD, clamp, vec } from './body.js'
import { ride, tumble, stance, ease, keys, press, lift, brake, boardDefaults, sink, swept } from './motion.js'

const { add, V, sum } = vec
export const STAND = 18 // degrees of edge that hold the rider still
export const FLAT = 3 // below this the lower edge touches the snow
const KEYS = [[0, STAND], [2.1, STAND], [3.2, 7], [3.9, 7], [4.5, 10], [7, 10], [7.9, 17], [8.5, 21], [9.1, 21], [9.9, STAND]]
const DOWN = Math.PI / 2

/** side: 1 = heel edge, facing down the hill; -1 = toe edge, facing up */
export function slip(side, { phases, words, ...more }) {
  const k = keys(KEYS)
  const end = side > 0 ? ['heel', 'toe'] : ['toe', 'heel'] // the pressed end and the free end of the foot
  return ride({
    theta: SLOPE, len: 10, loop: true, heading: () => (side > 0 ? 0 : Math.PI), course: () => DOWN, slip: k, edge: (t) => side * k(t), phases, view: 'side', ...more,
    body: () => (side > 0 ? {} : { look: -0.1 }),
    marks: (t, q) => {
      const e = k(t)
      const up = e >= 14 ? clamp((e - 10) / 10, 0, 1) : e < 9 ? -clamp((12 - e) / 7, 0, 1) : 0
      const hold = boardDefaults(q.p, q.e).soles[0][end[0]]
      const arrows = [0, 1].flatMap((i) => [press(q.p, i, end[0], hold), ...(Math.abs(up) > 0.06 ? [lift(q.p, i, end[1], up)] : [])])
      if (q.brake > 0.08) arrows.push(brake(q.p, q.vel, q.brake))
      return { arrows, words: words(q.phase, q) }
    },
  })
}

/** The reader holds the free end of the foot up or down; the rest follows. */
export function slipTrial(side, text) {
  const s = {}
  const end = side > 0 ? 'toe' : 'heel'
  const reset = () => Object.assign(s, { edge: STAND, v: 0, x: 0, acc: 0, low: 0, caught: 0, done: false, past: [] })
  reset()
  const w = snow(SLOPE)
  return {
    text, start: STAND, max: 26, zones: [[3, text.zones[0]], [8, text.zones[1]], [15, text.zones[2]]], ends: text.ends, view: 'side', state: s, reset,
    step(dt, want) {
      const d = Math.min(dt, 0.05)
      let alert = null
      let read = null
      if (!s.caught) {
        s.edge += clamp(want - s.edge, -42 * d, 42 * d)
        const a = pull(Math.max(s.edge, 0.5)) - s.v * 0.35
        const next = clamp(s.v + a * d, 0, 3.4)
        if (d) s.acc += ((next - s.v) / d - s.acc) * (1 - Math.exp(-d / 0.16))
        s.v = next
        s.x += next * d
        s.low = sink(s.low, clamp(-s.acc / 1.6, 0, 1), d)
        if (s.edge < FLAT && s.v > 0.25) { s.caught = 0.001; alert = text.alert } else if (s.x >= 3 && s.v === 0 && !s.done) { s.done = true; read = `停住了！滑了 ${s.x.toFixed(1)} 公尺，再試試看滑得更慢。` } else if (!s.done) read = s.v > 1.9 ? text.fast : `時速 ${(s.v * 3.6).toFixed(1)} 公里，滑了 ${s.x.toFixed(1)} 公尺`
      } else s.caught = Math.min(1, s.caught + d / 0.75)
      const k = ease(s.caught)
      const p = s.caught ? fallen(side, s.edge, k) : rider({ theta: SLOPE, heading: side > 0 ? 0 : Math.PI, edge: side * s.edge * RAD, acc: sum([w.s, s.acc]), arms: 0.1, ...stance(side * s.edge, s.low) })
      const e = s.edge
      const f = boardDefaults(p, side * (s.caught ? -6 : e))
      const line = { theta: SLOPE, loop: false, x: () => 0, s: (u) => u, len: 1 }
      const words = s.caught ? [[side > 0 ? 'toeEdge' : 'heelEdge', text.stuck, 'x'], ['weight', text.over, 'x']] : [['weight', '重心', 'w'], [end, e > 14 ? text.high : e < 9 ? text.low : text.middle, 't']]
      const up = e >= 14 ? clamp((e - 10) / 10, 0, 1) : e < 9 ? -clamp((12 - e) / 7, 0, 1) : 0
      const arrows = s.caught ? [] : [0, 1].flatMap((i) => [press(p, i, side > 0 ? 'heel' : 'toe', f.soles[0][side > 0 ? 'heel' : 'toe']), ...(Math.abs(up) > 0.06 ? [lift(p, i, end, up)] : [])])
      if (!s.caught && s.acc < -0.3) arrows.push(brake(p, w.s, clamp(-s.acc / 2.2, 0, 1)))
      const long = Math.min(s.x, 5) // the band of a straight slide is simple enough to draw directly
      const trail = Array.from({ length: 20 }, (_, i) => swept({ ...line, s: () => 0 }, 0, () => (side > 0 ? 0 : Math.PI), () => side * 10)[0].map((q) => add(q, w.s, (-long * i) / 19)))
      return { alert, read, frame: { p, v: s.caught ? 0 : s.v, vel: sum([w.s, s.caught ? 0 : s.v]), go: { x: 0, s: s.x }, swept: [long > 0.05 ? trail : []], spray: { lines: [[add(p.spot, w.X, 0.6), add(p.spot, w.X, -0.6)]], bite: clamp((e - 8) / 10, 0.05, 1) }, soles: f.soles.map((q) => (s.caught ? { ...q, bad: true } : q)), lines: s.caught ? { [side > 0 ? 'toe' : 'heel']: 1, bad: side > 0 ? 'toe' : 'heel' } : f.lines, arrows, words } }
    },
  }
}
// the lower edge digs in and the body goes on without the board
export function fallen(side, edge, k, { theta = SLOPE, heading = side > 0 ? 0 : Math.PI } = {}) {
  const e = edge - k * 5
  return side > 0 ? rider({ theta, heading, edge: e * RAD, knee: 138 - k * 26, ankle: 16 + k * 30, arms: 0.1 + k * 0.8, free: { trunk: 10 + k * 48 } })
    : rider({ theta, heading, edge: -e * RAD, knee: 150 - k * 30, ankle: 20 - k * 22, arms: 0.1 + k * 0.8, free: { trunk: 2 - k * 42 } })
}

/** A mistake: the board gets flat and the lower edge catches. */
export function caught(side, words, more = {}) {
  const end = side > 0 ? 'toe' : 'heel'
  const len = 3.3
  const edge = (t) => (t < 0.6 ? STAND : STAND + (1 - STAND) * ease((t - 0.6) / 1.7))
  return {
    len, view: 'side', theta: SLOPE, phases: [{ to: len }], ...more,
    at(t) {
      const c = clamp((t - 2.25) / 0.75, 0, 1)
      const e = edge(t)
      const v = c ? 0 : 1.1 * ease((t - 1.3) / 1)
      const u = clamp(t - 1.3, 0, 0.95)
      const x = 1.1 * (u ** 3 - u ** 4 / 2) // as far as that speed brings it
      const w = snow(SLOPE)
      const p = c ? fallen(side, e, ease(c)) : rider({ theta: SLOPE, heading: side > 0 ? 0 : Math.PI, edge: side * e * RAD, acc: sum([w.s, 0.8 * ease((t - 1.2) / 0.8)]), arms: 0.1, ...stance(side * e, 0) })
      const f = boardDefaults(p, side * (c ? -6 : e))
      return { p, v, vel: sum([w.s, v]), go: { x: 0, s: x }, swept: [], spray: { lines: [], bite: 0 }, soles: f.soles.map((q) => (c ? { ...q, bad: true } : q)), lines: c ? { [end]: 1, bad: end } : f.lines, arrows: c ? [] : [0, 1].map((i) => lift(p, i, end, -0.7, 'bad')), words: c ? words.slice(1) : [words[0]], near: { phase: 0 } }
    },
  }
}
