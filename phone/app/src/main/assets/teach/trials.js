// The parts where the reader moves one thing and the rider answers.
import { rider, skier, pull, snow, toward, RAD, clamp, vec } from './body.js'
import { stance, boardDefaults, skiDefaults, press, brake, load, spread, shiftTo, sink } from './motion.js'

const { V, sum } = vec
const soft = (now, want, dt, k) => now + (want - now) * (1 - Math.exp(-dt / k))

/** Falling leaf: the weight goes to the front or the back foot. */
export function leafTrial() {
  const theta = 12 * RAD
  const s = {}
  const reset = () => Object.assign(s, { lean: 0, v: 0, x: 0, s: 0, acc: [0, 0], low: 0, h: 0, e: 18, c: 90, far: [0, 0], past: [], t: 0, done: false })
  reset()
  const w = snow(theta)
  return {
    text: { title: '把重量移到前腳或後腳，來回各飄 2 公尺' }, start: 10, max: 20, zones: [[7, '後腳', '#bfe6cd'], [6, '中間：停', '#c8dbff'], [7, '前腳', '#bfe6cd']], ends: ['重量在後腳', '重量在前腳'], view: 'front', look: { zoom: 1.08 }, sideways: true, state: s, reset,
    step(dt, want) {
      const d = Math.min(dt, 0.05)
      const go = clamp((want - 10) / 10, -1, 1)
      s.lean += clamp(go - s.lean, -1.6 * d, 1.6 * d)
      const k = clamp((Math.abs(s.lean) - 0.22) / 0.45, 0, 1)
      s.h = soft(s.h, s.lean * k * 20, d, 0.3)
      s.e = 18 - 10 * k
      s.c = soft(s.c, 90 - Math.sign(s.lean) * k * 48, d, 0.22)
      const was = [Math.cos(s.c * RAD) * s.v, Math.sin(s.c * RAD) * s.v]
      s.v = clamp(s.v + (pull(s.e, theta) * (k > 0.2 ? 0.8 : 1) - s.v * 0.5) * d, 0, 1.9)
      if (s.dir && Math.sign(s.lean) !== s.dir && k > 0.05 && s.v > 0.15) { s.v = Math.max(0.1, s.v - 2.4 * d) } else if (k > 0.05) s.dir = Math.sign(s.lean)
      const now = [Math.cos(s.c * RAD) * s.v, Math.sin(s.c * RAD) * s.v]
      if (d) s.acc = [0, 1].map((i) => soft(s.acc[i], clamp((now[i] - was[i]) / d, -2.5, 2.5), d, 0.2))
      const slow = -(s.acc[0] * now[0] + s.acc[1] * now[1]) / (s.v || 1)
      s.low = sink(s.low, clamp(slow / 1.6, 0, 1), d)
      s.x += now[0] * d
      s.s += now[1] * d
      s.far = [Math.min(s.far[0], s.x), Math.max(s.far[1], s.x)]
      s.t += d
      if (d) s.past.unshift({ x: s.x, s: s.s, h: s.h, e: s.e })
      if (s.past.length > 420) s.past.length = 420
      const wide = s.far[1] - s.far[0]
      let read = s.v < 0.05 ? (Math.abs(s.lean) < 0.25 ? '重量在中間，停著不動' : '開始滑了') : `往${s.lean > 0 ? '前腳' : '後腳'}那邊滑，時速 ${(s.v * 3.6).toFixed(1)} 公里`
      if (s.far[1] > 2 && wide > 4) { s.done = true }
      if (s.done) read = `做到了！左右飄了 ${wide.toFixed(1)} 公尺寬。回到中間停住。`
      const acc = sum([w.X, s.acc[0]], [w.s, s.acc[1]])
      const p = rider({ theta, heading: s.h * RAD, edge: s.e * RAD, front: 0.5 + s.lean * 0.17, acc, arms: 0.1, ...stance(s.e, s.low), gaze: s.lean * 0.95, twist: s.lean * 0.2 })
      const vel = sum([w.X, now[0]], [w.s, now[1]])
      const f = boardDefaults(p, s.e, 0.5 + s.lean * 0.2)
      const arrows = Math.abs(s.lean) > 0.25 ? [press(p, s.lean > 0 ? 0 : 1, 'heel', 0.8)] : [0, 1].map((i) => press(p, i, 'heel', 0.5))
      if (slow > 0.35 && s.v > 0.05) arrows.push(brake(p, vel, clamp(slow / 2.2, 0, 1)))
      const list = s.past.filter((_, i) => i % 4 === 0)
      const trail = list.length > 1 ? list.map((q) => { const a = toward(w, q.h * RAD); const n = toward(w, q.h * RAD + Math.PI / 2); const c = sum([w.X, q.x - s.x], [w.s, q.s - s.s], [n, -0.1]); return [sum([c, 1], [a, 0.58]), sum([c, 1], [a, -0.58])] }) : []
      return { read, frame: { p, v: s.v, vel, go: { x: s.x, s: s.s }, swept: [trail], spray: { lines: [[sum([p.spot, 1], [p.frame.along, 0.6]), sum([p.spot, 1], [p.frame.along, -0.6])]], bite: clamp((s.e - 8) / 10, 0.05, 1) }, ...f, arrows, words: [['weight', s.lean > 0.25 ? '重心在前腳' : s.lean < -0.25 ? '重心在後腳' : '重心在中間', 'w'], ...(k > 0.3 ? [[s.lean > 0 ? 'nose' : 'tail', '往這邊走', 't']] : [['heel', '兩腳一樣重', 'f']])] } }
    },
  }
}

/** The wedge: how wide the tails are. */
export function wedgeTrial() {
  const theta = 8 * RAD
  const s = {}
  const reset = () => Object.assign(s, { w: 26, v: 0, s: 0, acc: 0, done: false, past: [] })
  reset()
  const w = snow(theta)
  return {
    text: { title: '拖動內八的大小，滑 5 公尺再停住' }, start: 26, min: 6, max: 28, zones: [[6, '小：加速', '#ffe3a3'], [7, '中：等速'], [9, '大：煞車']], ends: ['板尾收小', '板尾推大'], view: 'back', state: s, reset,
    step(dt, want) {
      const d = Math.min(dt, 0.05)
      s.w += clamp(want - s.w, -26 * d, 26 * d)
      const a = 9.81 * Math.sin(theta) * (1 - Math.pow(s.w / 15.5, 1.7)) - s.v * 0.2
      const next = clamp(s.v + a * d, 0, 4.2)
      if (d) s.acc = soft(s.acc, (next - s.v) / d, d, 0.2)
      s.v = next
      s.s += next * d
      if (d) s.past.unshift(s.s)
      if (s.past.length > 320) s.past.length = 320
      if (s.s > 5 && s.v === 0) s.done = true
      const read = s.done && s.v === 0 ? `停住了！滑了 ${s.s.toFixed(1)} 公尺。` : s.v > 3 ? '有點快了，把板尾推大' : `時速 ${(s.v * 3.6).toFixed(1)} 公里，滑了 ${s.s.toFixed(1)} 公尺`
      const e = 2 + (s.w - 6) * 0.62
      const slow = clamp(-s.acc / 1.6, 0, 1)
      const p = skier({ theta, heading: Math.PI / 2, wedge: s.w * RAD, edges: [e, e], acc: sum([w.s, s.acc]), knee: 148 - slow * 14 })
      const vel = sum([w.s, s.v])
      const f = skiDefaults(p, { out: 0.5, edges: [e, e] })
      const big = s.w > 17
      const arrows = big ? [spread(p, 0, 0.8), spread(p, 1, 0.8)] : [load(p, 0, 0.4), load(p, 1, 0.4)]
      if (s.acc < -0.3 && s.v > 0.05) arrows.push(brake(p, vel, slow))
      const trail = [0, 1].map((i) => s.past.filter((_, k) => k % 4 === 0).map((q) => { const c = sum([w.X, (i ? -1 : 1) * (0.07 + Math.sin(s.w * RAD) * 0.62)], [w.s, q - s.s]); const r = (i ? -1 : 1) * Math.sin(s.w * RAD) * 0.55; return [sum([c, 1], [w.X, r + 0.03]), sum([c, 1], [w.X, -r - 0.03])] }))
      return { read, frame: { p, v: s.v, vel, go: { x: 0, s: s.s }, swept: trail, spray: { lines: p.skis.map((k) => [sum([k.mid, 1], [k.along, 0.4]), sum([k.mid, 1], [k.along, -0.6])]), bite: clamp((s.w - 12) / 14, 0.03, 1) }, ...f, arrows, words: [['weight', '重心在兩腳中間', 'w'], big ? ['tailL', '板尾往外推', 't'] : ['edgeR', '內側板刃輕輕壓', 'f'], ...(s.acc < -0.3 && s.v > 0.05 ? [['brake', '雪把你推住', 'f']] : [])] } }
    },
  }
}
