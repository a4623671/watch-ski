// Runs the watch's own drawing code on a pretend canvas; design/render.py turns the result into pictures.
import { writeFileSync } from 'node:fs'
import { MAP } from '../shared/tomamu.js'
import { prepareMap, createTracker, pointAt, tangent } from '../shared/track.js'
import { buildGraph, findWay, clock, hoursOf } from '../shared/route.js'
import { createRecorder, newDay } from '../shared/recorder.js'
import { makeView, drawMap } from '../shared/draw.js'
import * as hud from '../shared/hud.js'

export function fakeCanvas() {
  const ops = []
  const c = { ops, pen: {} }
  for (const n of ['drawLine', 'drawPoly', 'drawCircle', 'strokeCircle', 'drawText']) c[n] = (p) => ops.push([n, { ...c.pen, ...p }])
  c.setPaint = (p) => { c.pen = p }
  return c
}
const map = prepareMap(MAP)
const g = buildGraph(map)
const day = (h, m) => Date.UTC(2027, 1, 20, h - 9, m)
const run = (no, i = 0) => map.ways.filter((w) => w.k === 'run' && w.no === no)[i]
const lift = (no) => map.ways.find((w) => w.k === 'lift' && w.no === no)
const rec = (n, o = {}) => {
  const d = newDay(0)
  Object.assign(d, { drop: 2380, top: 14.7, dist: 11800, mode: 'down' }, o)
  d.runs = Array.from({ length: n - 1 }, (_, i) => ({ nos: [[13, 16], [12, 16], [10], [23, 24], [28], [15], [6, 10]][i % 7], drop: 300 }))
  d.cur = { nos: [], drop: 50 }
  const r = createRecorder(d)
  return { day: d, get count() { return r.count }, speed: o.speed === undefined ? 8.9 : o.speed }
}
function scene({ way, f, side = 0, climb = null, ms, target, scale = 0.42, speed, lost, n = 6, toast, battery = 71 }) {
  const c = fakeCanvas()
  const s = way.len * f
  const p = pointAt(way, s)
  const up = tangent(way, s)
  const a = ((up + 90) * Math.PI) / 180
  const tr = createTracker(map)
  const b = pointAt(way, Math.max(0, s - 20))
  tr.update(b.x, b.y, climb)
  const here = { x: p.x + Math.sin(a) * side, y: p.y + Math.cos(a) * side }
  const at = tr.update(here.x, here.y, climb)
  if (lost) at.state = 'lost'
  const t = clock(map, ms)
  const guide = target ? findWay(g, at, target, ms) : null
  const open = (no) => { const h = hoursOf(g.lifts[no], t.md); return !!h && t.min >= h.open && t.min < h.close }
  const v = makeView({ ...here, up, scale })
  drawMap(c, v, { map, here: { ...here, state: at.state }, guide, openLift: open })
  const texts = hud.drawMapHud(c, { map, at, rec: rec(n, { speed }), guide, target, t, battery, toast })
  return { ops: c.ops, texts }
}
function overview(ms) {
  const c = fakeCanvas()
  const t = clock(map, ms)
  const p = pointAt(run(13), 700)
  const v = makeView({ x: 180, y: 130, up: 0, scale: 0.128, top: 0, bottom: 466, cy: 222 })
  drawMap(c, v, { map, here: { ...p, state: 'on' }, guide: null, openLift: (no) => t.min < hoursOf(g.lifts[no], t.md).close, labels: 14, arrow: 140 })
  return { ops: c.ops, texts: hud.drawOverview(c, { map }) }
}
const simple = (f) => { const c = fakeCanvas(); const texts = f(c); return { ops: c.ops, texts } }
const S = [
  ['1 開始', simple((c) => hud.drawStart(c, { gps: 'ok', place: MAP.places[0].name }))],
  ['2 滑行中', scene({ way: run(13), f: 0.5, side: 10, ms: day(11, 12) })],
  ['3 找最近的纜車', scene({ way: run(13), f: 0.62, side: -6, ms: day(11, 14), target: { nearest: true } })],
  ['4 搭纜車', scene({ way: lift(3), f: 0.45, climb: 0.9, ms: day(14, 31), target: { place: 0 }, speed: 2 })],
  ['5 回飯店，纜車快停了', scene({ way: run(16), f: 0.35, side: 8, ms: day(16, 8), target: { place: 0 } })],
  ['6 紀錄', simple((c) => hud.drawStats(c, { rec: rec(6), t: clock(map, day(11, 14)), battery: 71 }))],
  ['7 全山圖', overview(day(11, 14))],
  ['8 位置不確定', scene({ way: run(18), f: 0.5, side: 62, ms: day(13, 20), target: { nearest: true } })],
  ['9 離開雪道', scene({ way: run(18), f: 0.5, side: -150, ms: day(13, 20), target: { nearest: true } })],
  ['10 省電畫面', simple((c) => hud.drawSaver(c, { map, at: { way: run(23), state: 'on' }, rec: rec(6), t: clock(map, day(11, 14)) }))],
  ['11 暫停', simple((c) => hud.drawChoice(c, { title: '暫停中', top: '上鍵：繼續', bottom: '下鍵：結束', note: '紀錄已經存好' }))],
  ['12 今天的成績', simple((c) => { const r = rec(9); r.day.runs.push({ nos: [18, 28] }); return hud.drawDone(c, { rec: r, t: clock(map, day(16, 10)) }) })],
]
if (process.argv[2]) {
  writeFileSync(process.argv[2], JSON.stringify(S.map(([name, s]) => ({ name, ...s }))))
  console.log(S.map(([n, s]) => `${n}: ${s.ops.length}`).join(' | '))
}
