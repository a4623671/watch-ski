// Runs the watch's own drawing code on a pretend canvas; design/render.py turns the result into pictures.
import { writeFileSync } from 'node:fs'
import { MAP } from '../shared/tomamu.js'
import { prepareMap, createTracker, pointAt, tangent } from '../shared/track.js'
import { createCore } from '../shared/core.js'
import { createDemo } from '../shared/demo.js'
import { buildGraph, findWay, suggest, clock, hoursOf } from '../shared/route.js'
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
function scene({ way, f, side = 0, climb = null, ms, target, scale = 0.42, speed, lost, n = 6, toast, battery = 71, level }) {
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
  const guide = target ? findWay(g, at, target, ms, level) : null
  const open = (no) => { const h = hoursOf(g.lifts[no], t.md); return !!h && t.min >= h.open && t.min < h.close }
  const v = makeView({ ...here, up, scale })
  drawMap(c, v, { map, here: { ...here, state: at.state }, guide, openLift: open })
  const texts = hud.drawMapHud(c, { map, at, rec: rec(n, { speed }), guide, target, t, battery, toast, level })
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
  ['1 開始', simple((c) => hud.drawStart(c, { gps: 'ok', place: MAP.places[0].name, level: 2 }))],
  ['2 示範和設定', simple((c) => hud.drawMenu(c, { items: ['看示範（1 分鐘）', '程度：初級', `住：${MAP.places[0].name}`, '回上一頁'], i: 0 }))],
  ['3 滑行中', scene({ way: run(13), f: 0.5, side: 10, ms: day(11, 12) })],
  ['4 找最近的纜車', scene({ way: run(13), f: 0.62, side: -6, ms: day(11, 14), target: { nearest: true } })],
  ['5 搭纜車', scene({ way: lift(3), f: 0.45, climb: 0.9, ms: day(14, 31), target: { place: 0 }, speed: 2 })],
  ['6 回飯店，纜車快停了', scene({ way: run(16), f: 0.35, side: 8, ms: day(16, 8), target: { place: 0 } })],
  ['7 紀錄', simple((c) => hud.drawStats(c, { rec: rec(6), t: clock(map, day(11, 14)), battery: 71 }))],
  ['8 全山圖', overview(day(11, 14))],
  ['9 位置不確定', scene({ way: run(18), f: 0.5, side: 62, ms: day(13, 20), target: { nearest: true } })],
  ['10 離開雪道', scene({ way: run(18), f: 0.5, side: -150, ms: day(13, 20), target: { nearest: true } })],
  ['11 省電畫面', simple((c) => hud.drawSaver(c, { map, at: { way: run(23), state: 'on' }, rec: rec(6), t: clock(map, day(11, 14)) }))],
  ['12 暫停', simple((c) => hud.drawChoice(c, { title: '暫停中', top: '上鍵：繼續', bottom: '下鍵：結束', note: '紀錄已經存好' }))],
  ['13 今天的成績', simple((c) => { const r = rec(9); r.day.runs.push({ nos: [18, 28] }); return hud.drawDone(c, { rec: r, t: clock(map, day(16, 10)) }) })],
]
const cards = (at, ms, level, pick) => {
  const list = suggest(g, at, ms, { level, place: 0 }).map((x) => ({ kind: 'run', ...x }))
  const all = [...list, { kind: 'lift', guide: findWay(g, at, { nearest: true }, ms, level) }, { kind: 'home', place: MAP.places[0].name, guide: findWay(g, at, { place: 0 }, ms, level) }, { kind: 'level', level }]
  const i = all.findIndex(pick)
  return simple((c) => hud.drawCard(c, { map, card: all[i], i, n: all.length, t: clock(map, ms), none: !list.length }))
}
const demo = (stages) => {
  const d = createDemo(createCore, MAP, { place: 0, level: 2, battery: () => 71, buzz() {} })
  const want = { intro: 'top', press: 'bottom', choose: 'top', stats: 'top', all: 'top', map: 'top' }
  for (let i = 0; i < 200 && d.stage !== stages; i++) { if (want[d.stage]) d.key(want[d.stage]); else d.tick() }
  return simple((c) => d.draw(c))
}
const base = { way: run(24), s: run(24).len - 20, state: 'on' }
const gondola = { way: lift(0), s: lift(0).len * 0.6, state: 'on' }
const N = [
  ['1 開始', S[0][1]], ['2 下鍵：示範和設定', S[1][1]], ['3 推薦下一條', cards(base, day(10, 20), 2, (c) => c.kind === 'run')],
  ['4 搭纜車時選', cards(gondola, day(11, 5), 3, (c) => c.kind === 'run')], ['5 最近的纜車', cards({ way: run(13), s: 500, state: 'on' }, day(11, 5), 2, (c) => c.kind === 'lift')], ['6 回飯店', cards({ way: run(16), s: 300, state: 'on' }, day(15, 50), 2, (c) => c.kind === 'home')],
  ['7 換程度', cards(base, day(10, 20), 2, (c) => c.kind === 'level')], ['8 帶你去那條雪道', scene({ way: lift(4), f: 0.8, climb: 0.9, ms: day(10, 31), target: { run: 23 }, level: 2, speed: 4 })], ['9 照這條滑', scene({ way: run(23), f: 0.35, side: 8, ms: day(10, 36), target: { run: 23, begun: true }, level: 2 })],
  ['10 示範：教按鍵', demo('press')], ['11 示範：帶路', demo('ride')], ['12 示範結束', demo('end')],
]
if (process.argv[2]) {
  writeFileSync(process.argv[2], JSON.stringify((process.argv[3] === 'new' ? N : S).map(([name, s]) => ({ name, ...s }))))
  console.log((process.argv[3] === 'new' ? N : S).map(([n, s]) => `${n}: ${s.ops.length}`).join(' | '))
}
