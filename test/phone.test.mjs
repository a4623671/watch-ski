// The phone app: the day worked out from the raw log, and the body in the lessons.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { MAP } from '../phone/app/src/main/assets/ski/tomamu.js'
import { prepareMap } from '../phone/app/src/main/assets/ski/track.js'
import { buildGraph } from '../phone/app/src/main/assets/ski/route.js'
import { createDay, parse } from '../phone/app/src/main/assets/ski/record.js'
import { sampleDay } from '../phone/app/src/main/assets/ski/sample.js'
import { pose, RAD, SLOPE, BODY, BOARD, angleAt, pull } from '../phone/app/src/main/assets/teach/body.js'
import { timeline, bodyFor, LENGTH } from '../phone/app/src/main/assets/teach/heel.js'
import { HEEL } from '../phone/app/src/main/assets/teach/lessons.js'

const map = prepareMap(MAP)
const g = buildGraph(map)
const t0 = Date.UTC(2027, 0, 20, 0, 30)
const work = (rows) => { const d = createDay(map); for (const r of rows) d.add(r); return d.summary() }
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)

test('the map code is the same as on the watch', () => {
  for (const f of ['tomamu.js', 'track.js', 'route.js']) assert.equal(fs.readFileSync(new URL(`../phone/app/src/main/assets/ski/${f}`, import.meta.url), 'utf8'), fs.readFileSync(new URL(`../shared/${f}`, import.meta.url), 'utf8'), f)
})
test('a day is split into the right runs and lifts, with and without a barometer', () => {
  for (const pressure of [true, false]) for (const seed of [1, 2, 3, 4, 5, 6]) {
    const s = work(sampleDay(g, { t0, seed, rides: 7, pressure }))
    const ups = s.events.filter((e) => e.kind === 'lift')
    assert.ok(ups.every((e) => e.lift !== null), `lift without a name, seed ${seed}`)
    assert.ok(s.lifts >= 7 && s.lifts <= 9, `${s.lifts} lifts`)
    assert.ok(s.runs >= 7 && s.runs <= 11, `${s.runs} runs`)
    assert.ok(s.top > 6 && s.top < 13, `top ${s.top}`) // the pretend skier never goes faster than about 12 m/s
    assert.ok(s.ski + s.ride <= s.end - s.start)
    for (let i = 1; i < s.events.length; i++) assert.ok(s.events[i].start >= s.events[i - 1].end - 1, 'events overlap')
    for (const e of s.events.filter((x) => x.kind === 'run' && x.dist > 300)) assert.ok(e.nos.length > 0, 'run without a number')
  }
})
test('jumps of the position do not become a record speed', () => {
  const rows = sampleDay(g, { t0, seed: 3, rides: 4 })
  const clean = work(rows)
  const bad = rows.map((r, i) => (i % 97 === 50 ? [r[0], r[1] + 0.004, r[2] - 0.003, 12, r[4], 31, r[6]] : i % 211 < 4 ? [r[0], r[1] + 0.0016, r[2], 60, r[4], 44, r[6]] : r))
  const s = work(bad)
  assert.ok(s.top <= clean.top * 1.1, `${s.top} against ${clean.top}`)
  assert.equal(s.lifts, clean.lifts)
  assert.ok(Math.abs(s.dist - clean.dist) < clean.dist * 0.08)
})
test('a phone that only stands about has no runs, and a broken file does no harm', () => {
  const still = Array.from({ length: 1800 }, (_, i) => [t0 + i * 1000, 43.0601 + Math.sin(i) * 1e-5, 142.632, 6, 560 + Math.sin(i / 200) * 5, 0.1, 947 + Math.sin(i / 300) * 0.4])
  const s = work(still)
  assert.deepEqual([s.runs, s.lifts, s.drop, s.top], [0, 0, 0, 0])
  assert.equal(parse('garbage'), null)
  assert.equal(parse('1800405001000,43.0,142'), null)
  assert.deepEqual(parse('1800405001000,,,,,,940.10'), [1800405001000, null, null, null, null, null, 940.1])
  assert.equal(work([]).runs, 0)
})
test('a gap in the log (the phone was off) does not join two runs or invent speed', () => {
  const rows = sampleDay(g, { t0, seed: 2, rides: 5 })
  const cut = rows.filter((_, i) => i < 1500 || i > 1900)
  const s = work(cut)
  assert.ok(s.top < 13)
  assert.ok(s.lifts >= 4)
})

// ---- the lesson
const bodies = () => { const l = timeline(); const out = []; for (let t = 0; t < LENGTH; t += 0.1) out.push([t, bodyFor(l.edge(t), l.acc(t), l.low(t)), l]); return out }
test('in every moment of the slide the feet stay in the bindings and no part changes its length', () => {
  for (const [t, p] of bodies()) {
    for (const i of [0, 1]) {
      const c = p.frame
      const d = { x: p.feet[i].x, y: p.feet[i].y, z: p.feet[i].z }
      assert.ok(Math.abs(d.x - (i ? -1 : 1) * BOARD.stance) < 1e-9)
      assert.ok(Math.abs(d.y * c.up.y + d.z * c.up.z - BOARD.ankleUp) < 1e-9, 'ankle lifts off at ' + t)
      assert.ok(Math.abs(gap(p.feet[i], p.knees[i]) - BODY.shank) < 1e-3, 'shank at ' + t)
      assert.ok(Math.abs(gap(p.knees[i], p.hipsP[i]) - BODY.thigh) < 0.004, 'thigh at ' + t)
      const knee = angleAt(p.hipsP[i], p.knees[i], p.feet[i])
      assert.ok(knee > 88 && knee < 168, `knee ${knee.toFixed(0)} at ${t}`)
    }
  }
})
test('the body is in balance over the heel edge, the back stays up, the shin stays near the highback', () => {
  for (const [t, p] of bodies()) {
    assert.ok(Math.abs(p.off) < 0.002, `off balance by ${p.off} at ${t}`)
    assert.ok(p.trunk > 3 && p.trunk < 26, `back leans ${p.trunk.toFixed(0)} at ${t}`)
    assert.ok(p.ankle > 7 && p.ankle < 24, `shin ${p.ankle.toFixed(0)} at ${t}`)
  }
})
test('the movement is the one the manuals describe', () => {
  const l = timeline()
  const at = (t) => bodyFor(l.edge(t), l.acc(t), l.low(t))
  assert.equal(l.v(1), 0) // stands still on the edge
  assert.ok(at(3.3).hips.z > at(1).hips.z + 0.08) // to slide, the hips come over the board
  assert.ok(Math.abs(l.v(5) - l.v(6.5)) < 0.02 && l.v(5) > 0.5) // an even speed
  assert.ok(at(7.6).hips.z < at(5.5).hips.z - 0.1) // to brake, the hips go back ...
  assert.ok(at(7.8).hips.y < at(5.5).hips.y - 0.08) // ... and down
  assert.ok(l.edge(8.4) > l.edge(5.5) + 8) // toes up
  assert.equal(l.v(9), 0)
  for (let t = 0; t < LENGTH; t += 0.05) assert.ok(l.edge(t) > 5, 'the board never goes flat')
  assert.ok(pull(7) > 0 && Math.abs(pull(10)) < 1e-9 && pull(18) < 0)
  let prev = at(0)
  for (let t = 1 / 60; t < LENGTH; t += 1 / 60) { const p = at(t); assert.ok(gap(p.head, prev.head) < 0.03, `the head jumps at ${t.toFixed(2)}`); prev = p }
  assert.ok(gap(at(0).head, at(LENGTH - 0.01).head) < 0.04, 'the loop does not close')
})
test('the lesson has every part', () => {
  assert.equal(HEEL.moments.length, 4)
  assert.equal(HEEL.wrongs.length, 3)
  assert.equal(MAP.runs.find((r) => r.no === HEEL.place.no).name, HEEL.place.name)
  assert.equal(MAP.runs.find((r) => r.no === HEEL.place.no).d, 1)
})
