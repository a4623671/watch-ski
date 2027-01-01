import test from 'node:test'
import assert from 'node:assert/strict'
import { MAP } from '../shared/tomamu.js'
import { prepareMap, createTracker, pointAt, toXY } from '../shared/track.js'
import { buildGraph, findWay, suggest, chainOf, chainLen, clock, hoursOf } from '../shared/route.js'
import { createRecorder, newDay } from '../shared/recorder.js'
import { ski } from './sim.mjs'

const map = prepareMap(MAP)
const g = buildGraph(map)
const at = (h, m = 0) => Date.UTC(2027, 1, 20, h - 9, m)
const run = (no, i = 0) => map.ways.filter((w) => w.k === 'run' && w.no === no)[i]
const lift = (no) => map.ways.find((w) => w.k === 'lift' && w.no === no)
const on = (way, f) => ({ way, s: way.len * f, state: 'on' })

test('the map has the 29 official runs and 6 lifts', () => {
  assert.equal(MAP.runs.length, 29)
  assert.equal(MAP.lifts.length, 6)
  for (const r of MAP.runs) assert.ok(run(r.no), 'line for ' + r.no)
  assert.deepEqual([1, 2, 3, 4].map((d) => MAP.runs.filter((r) => r.d === d).length), [1, 10, 14, 4])
})
test('metres on the map are right', () => {
  const a = toXY(map, 43.0650021, 142.6232633)
  const b = toXY(map, 43.0769125, 142.5985569)
  assert.ok(Math.abs(Math.hypot(a.x - b.x, a.y - b.y) - 2404) < 5) // the gondola is a straight line of 2,404 m
})
test('from every run a lift can be reached at noon, and every lodging', () => {
  for (const w of map.ways.filter((x) => x.k === 'run' && x.no)) {
    for (const f of [0.02, 0.5, 0.98]) {
      const n = findWay(g, on(w, f), { nearest: true }, at(12))
      assert.ok(n.ok, `lift from ${w.no}`)
      for (let p = 0; p < g.places.length; p++) assert.ok(findWay(g, on(w, f), { place: p }, at(12)).ok, `${g.places[p].name} from ${w.no}`)
    }
  }
})
test('the way uses marked runs only, downhill, and joins up', () => {
  for (const w of map.ways.filter((x) => x.k === 'run' && x.no)) {
    for (let p = 0; p < g.places.length; p++) {
      const r = findWay(g, on(w, 0.3), { place: p }, at(11))
      r.legs.forEach((l, i) => {
        if (l.way.k === 'run') { assert.ok(l.way.no, 'named run'); assert.ok(l.s1 >= l.s0, 'downhill') }
        if (!i) return
        const a = pointAt(r.legs[i - 1].way, r.legs[i - 1].s1)
        const b = pointAt(l.way, l.s0)
        assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 1, 'joins')
      })
    }
  }
})
test('an easy run does not lead onto an advanced one', () => {
  for (const w of map.ways.filter((x) => x.k === 'run' && x.no && x.d <= 3)) {
    for (const t of [{ nearest: true }, { place: 0 }]) {
      const r = findWay(g, on(w, 0.01), t, at(11))
      assert.ok(r.steps.every((s) => s.k !== 'run' || s.d < 4), `from ${w.no}`)
    }
  }
})
test('suggestions: never above the level, run or way, and always with a way home after', () => {
  let n = 0
  const offered = { 2: new Set(), 3: new Set(), 4: new Set() }
  for (const level of [2, 3, 4]) for (const h of [9, 12, 14, 15, 16, 17]) for (const w of map.ways.filter((x) => x.k !== 'link')) for (const f of [0, 0.5, 1]) {
    for (const c of suggest(g, on(w, f), at(h, 15), { level, place: 0 })) {
      n++
      offered[level].add(c.run.no)
      assert.ok(c.run.d <= level)
      c.guide.legs.forEach((l, i) => { if (l.way.k === 'run' && !c.guide.legs.slice(0, i + 1).every((q) => q.way === w)) { assert.ok(l.way.no && l.way.d <= level, `${level}: ${w.no} ${f} -> ${c.run.no} over ${l.way.no}`); assert.ok(l.s1 >= l.s0) } })
      for (const s of c.guide.steps) if (s.k === 'lift' && !s.riding) assert.ok(s.close - (h * 60 + 15) >= 10)
      const last = c.guide.legs[c.guide.legs.length - 1]
      assert.ok(findWay(g, { way: last.way, s: last.way.len, state: 'on' }, { place: 0 }, at(h, 15) + c.guide.sec * 1000 + (c.len / 5) * 1000, level).ok, 'home after ' + c.run.no)
    }
  }
  console.log(n, 'suggestions;', Object.entries(offered).map(([l, s]) => `${l}: ${[...s].sort((a, b) => a - b).join(' ')}`).join(' | '))
  assert.ok(n > 300)
})
test('suggestions: not skied yet comes first, and nothing when the lifts have stopped', () => {
  const top = on(lift(0), 0.5)
  const a = suggest(g, top, at(11), { level: 2, place: 0 })
  assert.equal(a[0].run.no, 10)
  const b = suggest(g, top, at(11), { level: 2, place: 0, ran: { 10: 2900 } })
  assert.notEqual(b[0].run.no, 10)
  assert.deepEqual(suggest(g, on(run(15), 0.95), at(16, 40), { level: 3, place: 0 }), [])
})
test('run stretches join up', () => {
  for (const r of MAP.runs) assert.ok(chainLen(chainOf(map, r.no)) > 150, String(r.no))
})
test('a lift that stops before you get there is not used', () => {
  const ok = findWay(g, on(run(16), 0.3), { place: 1 }, at(16, 0))
  assert.ok(ok.steps.some((s) => s.name === 'ロマンスチェア'))
  const late = findWay(g, on(run(16), 0.3), { place: 1 }, at(16, 27))
  assert.equal(late.ok, false)
  assert.equal(late.why, 'closed')
  assert.equal(findWay(g, on(run(16), 0.3), { nearest: true }, at(20)).ok, false)
})
test('lift hours follow the season and Japan time', () => {
  assert.deepEqual(hoursOf(MAP.lifts[4], 215), { open: 525, close: 1080 })
  assert.deepEqual(hoursOf(MAP.lifts[4], 1210), { open: 525, close: 930 })
  assert.deepEqual(hoursOf(MAP.lifts[0], 105), { open: 540, close: 930 })
  assert.equal(hoursOf(MAP.lifts[2], 402), null)
  assert.deepEqual(clock(map, Date.UTC(2027, 1, 20, 15, 30)), { md: 221, min: 30 })
})
test('far from the runs it says so and gives no way', () => {
  const tr = createTracker(map)
  const p = pointAt(run(18), 200)
  const a = tr.update(p.x + 160, p.y)
  assert.equal(a.state, 'off')
  assert.equal(findWay(g, a, { nearest: true }, at(12)).why, 'off')
  assert.equal(tr.update(90000, 90000).state, 'off')
})

// one day: gondola, silver bell, powder lift, ... ending at the tower
const dayLegs = () => {
  const L = (no, h0, h1, v) => ({ way: lift(no), from: 0, to: lift(no).len, v, h0, h1 })
  const R = (way, h0, h1, v, from = 0, to = way.len) => ({ way, from, to, v, h0, h1, turn: 12 })
  const wait = (way, s, h, n) => ({ wait: n, at: pointAt(way, s), h })
  return [
    wait(lift(0), 0, 540, 60), L(0, 540, 1171, 4.5), R(run(10), 1171, 720, 9), R(run(16), 720, 540, 7),
    wait(lift(1), 0, 540, 90), L(1, 540, 860, 4), R(run(15), 860, 540, 12),
    wait(lift(3), 0, 540, 120), L(3, 540, 700, 2), R(run(23), 700, 560, 8, 760),
    wait(lift(4), 0, 550, 60), L(4, 550, 900, 4), R(run(22), 900, 840, 7), R(run(20), 840, 560, 10),
  ]
}
for (const noise of [4, 8]) {
  test(`a simulated day, GPS error about ${noise} m`, () => {
    const tr = createTracker(map)
    const day = newDay(at(9))
    let r = createRecorder(day)
    let good = 0
    let wrong = 0
    let all = 0
    let n = 0
    for (const f of ski(dayLegs(), { t0: at(9), noise, seed: noise })) {
      r.altitude(f.h, f.t, 0)
      r.position(f.x, f.y, f.t)
      const m = tr.update(f.x, f.y, r.climb)
      if (f.leg) {
        all++
        const same = m.way && m.way.k === f.leg.way.k && m.way.no === f.leg.way.no
        if (same) good++
        else if (m.state === 'on' && !m.rival && Math.hypot(pointAt(f.leg.way, f.leg.way.len).x - f.x, pointAt(f.leg.way, f.leg.way.len).y - f.y) > 120 && Math.hypot(f.leg.way.pts[0].x - f.x, f.leg.way.pts[0].y - f.y) > 120) wrong++
      }
      if (++n === 900) r = createRecorder(JSON.parse(JSON.stringify(day))) && createRecorder(day) // saved and read back
    }
    r.finish(at(12))
    console.log(`noise ${noise}: right run or lift ${((good / all) * 100).toFixed(1)}% of ${all} s, wrong away from junctions ${((wrong / all) * 100).toFixed(1)}%, runs ${day.runs.length}, drop ${Math.round(day.drop)}, top ${(day.top * 3.6).toFixed(0)} km/h, dist ${(day.dist / 1000).toFixed(1)}`)
    assert.equal(day.runs.length, 4)
    const real = 631 + 320 + 140 + 340
    assert.ok(Math.abs(day.drop - real) < real * 0.03, `drop ${day.drop} of ${real}`)
    assert.ok(good / all > 0.9)
  })
}
test('bad fixes do not set a top speed', () => {
  const day = newDay(0)
  const r = createRecorder(day)
  for (let i = 0; i < 60; i++) { r.altitude(1000 - i * 2, i * 1000); r.position(i * 8 + (i === 30 ? 400 : 0), 0, i * 1000) }
  assert.ok(day.top > 7.5 && day.top < 8.5, String(day.top))
})
test('a minute-by-minute barometer still counts runs while the app is closed', () => {
  const day = newDay(0)
  const r = createRecorder(day)
  let t = 0
  for (let k = 0; k < 3; k++) {
    for (let h = 540; h <= 900; h += 60) r.altitude(h, (t += 60000))
    for (let h = 900; h >= 540; h -= 120) r.altitude(h, (t += 60000))
  }
  r.finish(t)
  assert.equal(day.runs.length, 3)
  assert.ok(Math.abs(day.drop - 1080) < 30, String(day.drop))
})
test('every card can be drawn from everywhere, with no broken words and nothing too wide', async () => {
  const hud = await import('../shared/hud.js')
  const c = new Proxy({}, { get: () => () => {} })
  const wide = new Set()
  for (const w of map.ways) for (const level of [2, 3, 4]) for (const h of [8, 11, 15, 16, 19]) {
    const a = on(w, 0.4)
    const list = [...suggest(g, a, at(h), { level, place: 0 }).map((x) => ({ kind: 'run', ...x })), { kind: 'lift', guide: findWay(g, a, { nearest: true }, at(h), level) }, { kind: 'home', place: MAP.places[h % 4].name, guide: findWay(g, a, { place: h % 4 }, at(h), level) }, { kind: 'stop' }, { kind: 'level', level }]
    const look = (T) => Object.values(T).forEach((t) => { assert.doesNotMatch(t.text, /NaN|undefined|null|Infinity/, t.text); if (hud.wide(t.text) * t.size > t.w + 4) wide.add(t.text) })
    for (const card of list) {
      look(hud.drawCard(c, { map, card, i: 0, n: list.length, t: clock(map, at(h)), none: false }))
      if (card.run) look(hud.drawMapHud(c, { map, at: a, rec: { speed: 5, count: 1 }, guide: card.guide, target: { run: card.run.no }, t: clock(map, at(h)), battery: 50, toast: '', level }))
      else if (card.guide) look(hud.drawMapHud(c, { map, at: a, rec: { speed: 5, count: 1 }, guide: card.guide, target: card.kind === 'lift' ? { nearest: true } : { place: 0 }, t: clock(map, at(h)), battery: 50, toast: '', level }))
    }
  }
  console.log('too wide:', [...wide].join(' | '))
  assert.equal(wide.size, 0)
})
