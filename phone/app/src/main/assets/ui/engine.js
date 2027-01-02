// The running day: takes positions from the phone, the log or the demo, and keeps the guide up to date.
import { MAP } from '../ski/tomamu.js'
import { prepareMap } from '../ski/track.js'
import { buildGraph, findWay, suggest, clock, hoursOf } from '../ski/route.js'
import { createDay, parse } from '../ski/record.js'
import { createSkier, sampleDay } from '../ski/sample.js'
import { phone } from './phone.js'

export const map = prepareMap(MAP)
export const graph = buildGraph(map)
export const LEVELS = [2, 3, 4]

export function createEngine(prefs, changed) {
  const e = { day: createDay(map), at: null, sum: null, target: null, guide: null, demo: null, now: 0, on: '', note: '' }
  let from = 0
  let rest = ''
  let sumAt = 0
  let timer = 0
  const level = () => prefs().level || 2
  const place = () => prefs().place || 0
  e.time = () => e.demo ? e.now : Date.now()
  const fresh = () => { e.day = createDay(map); e.at = null; e.sum = null; from = 0; rest = ''; sumAt = 0 }

  function aim() {
    if (!e.target || !e.at || !e.at.way) { e.guide = null; return }
    const now = e.time()
    if (e.target.run && !e.target.begun && e.at.way.no === e.target.run && e.at.way.k === 'run') e.target.begun = true
    // a run the person picked may be harder than their level: then the way may be as hard as that run, and the page says so
    const r = findWay(graph, e.at, e.target, now, e.target.run ? Math.max(level(), map.run(e.target.run).d) : level())
    if (e.target.begun && ((!r.ok && r.why === 'left') || (r.ok && r.sec * 5 < 45))) { e.note = `滑完 ${e.target.run} 號了，再選下一條`; e.target = null; e.guide = null; return }
    if (e.target.place !== undefined && r.ok && r.ski < 40 && r.steps.length < 2) { e.note = '快到飯店了'; e.target = null; e.guide = null; return }
    e.guide = r
  }
  function took(rows) {
    for (const r of rows) { e.at = e.day.add(r) || e.at; e.now = r[0] }
    if (!rows.length) return
    if (Math.abs(e.now - sumAt) > 4000 || !e.sum) { e.sum = e.day.summary(); sumAt = e.now }
    aim()
    changed()
  }
  function pull() { // what the phone wrote since last time, also while this page was asleep
    const day = e.on
    if (!day) return
    const text = phone.read(day, from)
    if (!text) return
    from += text.length
    const lines = (rest + text).split('\n')
    rest = lines.pop()
    took(lines.map(parse).filter(Boolean))
  }
  Object.assign(e, {
    go(target) { e.target = target; e.note = ''; aim(); if (e.demo && e.guide && e.guide.ok) e.demo.follow(e.guide.legs); changed() },
    ideas: () => (e.at && e.at.way ? suggest(graph, e.at, e.time(), { level: level(), place: place(), ran: e.sum ? e.sum.ran : {}, count: 3 }) : []),
    preview: (no) => (e.at && e.at.way ? findWay(graph, e.at, { run: no }, e.time(), Math.max(level(), map.run(no).d)) : null),
    home: () => findWay(graph, e.at || {}, { place: place() }, e.time(), level()),
    nearest: () => findWay(graph, e.at || {}, { nearest: true }, e.time(), level()),
    closing(l) { const t = clock(map, e.time()); const h = hoursOf(l, t.md); return h ? { open: h.open, close: h.close, now: t.min } : null },
    fix(row) { if (!e.on && !e.demo) took([row]) }, // positions while nothing is being recorded
    wake() { if (e.demo) return; const day = phone.recording(); if (day !== e.on) { fresh(); e.on = day } pull(); clearInterval(timer); timer = setInterval(() => { if (!document.hidden && !e.demo) pull() }, 1000); changed() },
    start() { phone.start(); fresh(); setTimeout(e.wake, 250) },
    stop() { phone.stop(); pull(); e.sum = e.day.summary(); const was = e.on; e.on = ''; fresh(); changed(); return was },
    startDemo(speed = 14) {
      fresh(); e.on = ''; e.target = null
      const skier = createSkier(graph, { t0: Date.UTC(2027, 0, 20, 0, 30), seed: 5 }) // a made-up morning
      let waiting = 0
      e.demo = {
        step() {
          if (!skier.left) { // waits a moment for the person to choose, then goes on by itself
            if (waiting++ < (e.sum && e.sum.runs ? 24 : 0)) return
            waiting = 0
            if (!skier.auto(level(), place())) skier.home(level(), place())
          }
          took(skier.take(Math.max(1, Math.round(speed / 4))))
        },
        follow(legs) { waiting = 0; skier.from(e.at, e.now); skier.follow(legs) },
      }
      clearInterval(timer)
      timer = setInterval(() => e.demo && e.demo.step(), 250)
      e.demo.step()
      changed()
    },
    stopDemo() { clearInterval(timer); e.demo = null; e.target = null; e.guide = null; fresh(); e.wake() },
    level, place,
  })
  return e
}

export function readDay(text) { const d = createDay(map); for (const l of text.split('\n')) { const r = parse(l); if (r) d.add(r) } return d }
export const demoDay = () => { const d = createDay(map); for (const r of sampleDay(graph, { t0: Date.UTC(2027, 0, 20, 0, 30), rides: 9, level: 3, seed: 9 })) d.add(r); return d }
