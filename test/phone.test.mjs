// The phone app: the day worked out from the raw log, and the body in the lessons.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { MAP } from '../phone/app/src/main/assets/ski/tomamu.js'
import { prepareMap } from '../phone/app/src/main/assets/ski/track.js'
import { buildGraph } from '../phone/app/src/main/assets/ski/route.js'
import { createDay, parse } from '../phone/app/src/main/assets/ski/record.js'
import { sampleDay } from '../phone/app/src/main/assets/ski/sample.js'
import { BODY, BOARD, SKI, angleAt, pull, vec } from '../phone/app/src/main/assets/teach/body.js'
import { LESSONS, COURSES } from '../phone/app/src/main/assets/teach/lessons.js'
import { short, full } from '../phone/app/src/main/assets/ski/names.js'
import { findWay, chainOf } from '../phone/app/src/main/assets/ski/route.js'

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

// ---- names
test('every run, lift and lodging has an English or Chinese name, with the Japanese in brackets', () => {
  const kana = /[\u3040-\u30ff]/
  for (const o of [...MAP.runs, ...MAP.lifts, ...MAP.places]) {
    assert.ok(!kana.test(short(o)), `${o.name} has no readable name`)
    assert.equal(full(o), `${short(o)}（${o.name}）`)
  }
  assert.equal(new Set(MAP.runs.map(short)).size, MAP.runs.length)
  assert.match(MAP.places[0].name, /リゾナーレ/) // the first in the list is where the way back leads until another is picked
})
test('a picked run is reached by nothing harder than that run', () => {
  const lift = map.ways.find((w) => w.k === 'lift' && MAP.lifts[w.no].id === 'gondola')
  const noon = Date.UTC(2027, 0, 20, 3, 0)
  for (const r of map.runs) {
    const cap = Math.max(2, r.d)
    const w = findWay(g, { way: lift, s: 20, d: 0, state: 'on' }, { run: r.no }, noon, cap)
    if (w.ok) assert.ok(w.hardest <= cap, `run ${r.no}`)
    assert.ok(chainOf(map, r.no).length)
  }
})

// ---- the lessons
const { sub, dot, size } = vec
const acts = Object.values(LESSONS).flatMap((l) => l.acts.map((a) => [l, a]))
const every = (a, step = 0.1) => { const out = []; for (let t = 0; t < a.len - 1e-6; t += step) out.push([t, a.at(t, 0)]); return out }
const falls = (p) => p.frame && p.hipsP && dot(p.hips, p.frame.n) < 0.62 // on the snow or nearly so
test('in every lesson the feet stay fixed and no part of the body changes its length', () => {
  for (const [l, a] of acts) for (const [t, f] of every(a)) {
    const p = f.p
    const at = `${l.id} ${a.name} ${t.toFixed(1)}`
    for (const i of [0, 1]) {
      if (p.kind === 'board' && p.feet[i].strapped) {
        const d = sub(p.feet[i].p, p.frame.mid)
        assert.ok(Math.abs(dot(d, p.frame.along) - (i ? -1 : 1) * BOARD.stance) < 0.003 && Math.abs(dot(d, p.frame.up) - BOARD.ankleUp) < 0.003, `foot leaves the binding: ${at}`)
      }
      if (p.kind === 'ski') assert.ok(Math.abs(dot(sub(p.feet[i].p, p.skis[i].mid), p.skis[i].up) - SKI.ankleUp) < 0.003, `foot leaves the ski: ${at}`)
      assert.ok(Math.abs(gap(p.feet[i].p, p.knees[i]) - BODY.shank) < 0.006, `shank ${gap(p.feet[i].p, p.knees[i])} ${at}`)
      assert.ok(Math.abs(gap(p.knees[i], p.hipsP[i]) - BODY.thigh) < 0.012, `thigh ${gap(p.knees[i], p.hipsP[i])} ${at}`)
      assert.ok(Math.abs(gap(p.shoulders[i], p.elbows[i]) - BODY.upper) < 0.02 && Math.abs(gap(p.elbows[i], p.hands[i]) - BODY.fore) < 0.02, `arm ${at}`)
    }
  }
})
test('standing and riding, the body is in balance and its joints stay within what they can do', () => {
  for (const [l, a] of acts) for (const [t, f] of every(a)) {
    const p = f.p
    const at = `${l.id} ${a.name} ${t.toFixed(1)}`
    for (const [k, q] of Object.entries({ head: p.head, hips: p.hips, k0: p.knees[0], k1: p.knees[1], h0: p.hands[0], h1: p.hands[1], e0: p.elbows[0], e1: p.elbows[1] })) assert.ok(dot(q, p.frame.n) > -0.02, `${k} is in the snow: ${at}`)
    for (const i of [0, 1]) { const k = angleAt(p.hipsP[i], p.knees[i], p.feet[i].p); assert.ok(k > 40 && k < 177.5, `knee ${k.toFixed(0)} ${at}`) }
    if (a.noSoles || a.name === '下纜車' || falls(p)) continue // falls, getting up and the chair are off balance on purpose
    assert.ok(Math.hypot(p.off.f, p.off.l) < 0.03, `off balance by ${Math.hypot(p.off.f, p.off.l).toFixed(3)} ${at}`)
    assert.ok(p.trunk > -6 && p.trunk < 36, `back leans ${p.trunk.toFixed(0)} ${at}`)
    assert.ok(p.ankle > 3 && p.ankle < 42, `shin ${p.ankle.toFixed(0)} ${at}`)
  }
})
test('the movement is smooth, and the loops close', () => {
  for (const [l, a] of acts) {
    let was = null
    for (const [t, f] of every(a, 1 / 30)) {
      const q = [f.p.head, f.p.hips, ...f.p.knees, ...f.p.hands]
      if (was) q.forEach((v, i) => assert.ok(gap(v, was[i]) < 0.13, `part ${i} jumps ${gap(v, was[i]).toFixed(2)} at ${l.id} ${a.name} ${t.toFixed(2)}`))
      was = q
    }
    if (!a.cut) for (const k of ['head', 'hips']) assert.ok(gap(a.at(0).p[k], a.at(a.len - 0.001).p[k]) < 0.05, `loop of ${l.id} ${a.name}`)
  }
})
test('nobody gets faster than the slope allows', () => {
  for (const [l, a] of acts) for (let t = 0.1; t < a.len - 0.1; t += 0.05) {
    const v = a.line.vel(t)
    const sp = size(v)
    if (sp < 0.3 || l.id === 'b2') continue // pushing with the foot and the chair add speed of their own
    const gain = dot(a.line.acc(t), v) / sp
    const fall = (-9.81 * v.y) / sp
    assert.ok(gain < fall + 0.25, `${l.id} ${a.name} ${t.toFixed(2)}: gains ${gain.toFixed(2)}, the slope gives ${fall.toFixed(2)}`)
  }
})
test('the side slips do what the manuals describe', () => {
  for (const [id, side] of [['heel', 1], ['b4', -1]]) {
    const a = LESSONS[id].acts[0]
    const ahead = (t) => a.at(t).p.hips.z // towards the lower edge
    assert.equal(a.at(1).v, 0)
    assert.ok(ahead(3.5) > ahead(1) + 0.06) // to slide, the hips come over the board
    assert.ok(Math.abs(a.at(5).v - a.at(6.5).v) < 0.02 && a.at(5).v > 0.5) // an even speed
    assert.ok(Math.abs(a.edge(8.4)) > Math.abs(a.edge(5.5)) + 8) // the free end up to brake
    assert.equal(a.at(9).v, 0)
    for (let t = 0; t < a.len; t += 0.05) assert.ok(a.edge(t) * side > 5, 'the board never goes flat')
  }
  assert.ok(pull(7) > 0 && Math.abs(pull(10)) < 1e-9 && pull(18) < 0)
})
test('in the turns the lower edge never catches, and the weight is on the foot that is named', () => {
  for (const [id, a] of ['b5', 'b6', 'b7', 'b8'].flatMap((k) => LESSONS[k].acts.map((x) => [k, x]))) for (let t = 0; t < a.len; t += 0.05) {
    const h = a.heading(t) // the heel edge is the upper one while the toes point down the hill
    const toes = Math.sin(h + Math.PI / 2)
    const e = a.edge(t)
    if (Math.abs(toes) > 0.72 && Math.abs(e) > 1) assert.ok(toes * e > 0, `${id} ${a.name} ${t.toFixed(2)}: lower edge down, board ${(h * 57.3).toFixed(0)}, edge ${e.toFixed(1)}`)
  }
  const turn = LESSONS.s3.acts[0]
  for (let t = 1.6; t < 3.6; t += 0.2) { const f = turn.at(t); assert.ok(f.near.out > 0.6, 'left foot carries the turn to the right'); assert.ok(turn.heading(t + 0.1) > turn.heading(t)) }
})
test('every lesson has every part, and names real runs', () => {
  assert.equal(COURSES.board.length, 8)
  assert.equal(COURSES.ski.length, 4)
  for (const c of [...COURSES.board, ...COURSES.ski]) {
    const l = LESSONS[c.id]
    assert.ok(c.aim && l.aim && l.key.length === 2, c.id)
    assert.ok(l.wrongs.length >= 2 && l.wrongs.every((w) => w.see && w.fix && w.act.at(w.act.len - 0.01).p), c.id)
    assert.ok(l.drills.length >= 3 && l.ready.length >= 3 && l.safe.length >= 3 && l.next, c.id)
    const r = MAP.runs.find((x) => x.no === l.place.no)
    assert.equal(l.place.name, full(r), c.id)
    assert.equal(l.place.level === 2 ? r.d <= 2 : r.d === l.place.level, true, c.id)
    for (const a of l.acts) {
      assert.ok(Math.abs(a.phases[a.phases.length - 1].to - a.len) < 1e-6, `${c.id} ${a.name} ends at ${a.phases[a.phases.length - 1].to}`)
      a.phases.forEach((p, i) => { assert.ok(p.say && p.more && p.force && p.weight && p.name, `${c.id} ${a.name} ${i}`); assert.ok(!i || p.to > a.phases[i - 1].to) })
      for (const [t, f] of every(a, 0.25)) assert.ok(f.words.length && f.words.every((w) => w[1] && 'wftx'.includes(w[2])), `${c.id} ${a.name} ${t}`)
    }
  }
})
test('the parts to try by hand can be done, and go wrong when they should', () => {
  const run = (id, plan) => { const q = LESSONS[id].trial; q.reset(); let alert = null; for (const [want, sec] of plan) for (let i = 0; i < sec * 30; i++) { const r = q.step(1 / 30, want); alert = alert || r.alert; assert.ok(r.frame.p.hips.y > 0.1) } return [q.state, alert] }
  for (const id of ['heel', 'b4']) { const [s, a] = run(id, [[7, 4], [20, 3]]); assert.ok(s.done && !a, id); assert.ok(run(id, [[7, 1.5], [0, 2]])[1], `${id} catches`) }
  assert.ok(run('b5', [[18, 6], [10, 2], [2, 12], [10, 2]])[0].done)
  assert.ok(run('s2', [[10, 5.5], [27, 4]])[0].done)
})

test('sharing: nothing to see without a linked page, a question with every recording, always a way to stop', async () => {
  globalThis.window = globalThis.window || {}
  const { strip, promise } = await import('../phone/app/src/main/assets/ui/share.js')
  const s = { linked: '', on: false, until: 0, last: 0, note: '' }
  assert.equal(strip(s, { live: true, asked: false }), '')
  assert.match(promise(s), /不會上傳/)
  const l = { ...s, linked: 'ski.example.com' }
  assert.doesNotMatch(promise(l), /不會上傳/)
  assert.match(strip(l, { live: true, asked: false }), /data-do="sharenot".*data-do="shareon"/s)
  assert.doesNotMatch(strip(l, { live: false, asked: false }), /shareon/)
  for (const v of [{ until: 0 }, { until: Date.now() + 1e6, last: Date.now() }, { until: Date.now() + 1e6, last: Date.now() - 1e6 }]) assert.match(strip({ ...l, on: true, ...v }, { live: true, asked: true }), /data-do="shareoff"/)
})

test('lessons: the snow and the trees go the other way than the rider, and as far; what lies behind stays behind', async () => {
  const T = await import('../phone/app/src/main/assets/lib/three.js')
  const { TILE, snowAt, treeAt } = await import('../phone/app/src/main/assets/teach/past.js')
  // where a mark of the snow picture lies on the ground, as the 3D program itself works it out
  const ground = new T.Mesh(new T.PlaneGeometry(70, 90)); ground.rotation.x = -Math.PI / 2; ground.updateMatrixWorld()
  const tex = new T.CanvasTexture({}); tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(70 / TILE, 90 / TILE)
  const mark = (x, z, go) => { // the picture's own coordinates under the ground point x, z
    const o = snowAt(go); tex.offset.set(o.u, o.v); tex.updateMatrix()
    const q = ground.worldToLocal(new T.Vector3(x, 0, z))
    const [u, v] = [q.x / 70 + 0.5, q.y / 90 + 0.5]; const e = tex.matrix.elements
    return { x: e[0] * u + e[3] * v + e[6], y: e[1] * u + e[4] * v + e[7] }
  }
  const same = (a, b) => Math.abs(a - b - Math.round(a - b)) < 1e-6
  const moves = (a, b, what) => { // the mark that lay under the rider now lies where the rider came from
    const was = mark(0, 0, a); const now = mark(a.x - b.x, a.s - b.s, b)
    assert.ok(same(was.x, now.x) && same(was.y, now.y), what)
    const t = treeAt({ x: 12, z: 3 }, a); const u = treeAt({ x: 12, z: 3 }, b)
    assert.ok(Math.abs(u.x - t.x - (a.x - b.x)) < 1e-6 && Math.abs(Math.abs(u.z - t.z - (a.s - b.s)) % 60) < 1e-6, what)
  }
  moves({ x: 0, s: 0 }, { x: 0, s: 0.3 }, 'straight down')
  moves({ x: 1, s: 5 }, { x: 0.6, s: 5.2 }, 'sideways')
  let moving = 0
  const size = (v) => Math.hypot(v.x, v.y, v.z)
  for (const l of Object.values(LESSONS)) for (const [kind, acts] of [['act', l.acts], ['wrong', l.wrongs.map((w) => w.act)]]) acts.forEach((act, i) => {
    for (let t = 0.05; t < act.len - 0.1; t += act.len / 23) {
      const a = act.at(t, 0); const b = act.at(t + 0.04, 0); const what = `${l.id} ${kind} ${i} at ${t.toFixed(2)}`
      moves(a.go, b.go, what)
      const went = Math.hypot(b.go.x - a.go.x, b.go.s - a.go.s)
      assert.ok(Math.abs(went / 0.04 - (size(a.vel) + size(b.vel)) / 2) < 0.12, `${what}: speed`)
      if (went < 0.01) continue
      moving++
      for (const list of b.swept) if (list.length > 14) { const q = vec.mix(list[12][0], list[12][1], 0.5); assert.ok(vec.dot(q, b.vel) < 0, `${what}: the track is ahead`) }
    }
  })
  assert.ok(moving > 150, String(moving))
})

test('the J turn: one thing at a time, both feet as the words say, down the hill and then across to a stop', async () => {
  const { JTURN: l } = await import('../phone/app/src/main/assets/teach/jturn.js')
  const { hookView, pressView, level } = await import('../phone/app/src/main/assets/teach/feet.js')
  const a = l.act
  assert.equal(l.more.length, a.phases.length)
  const end = (i) => a.phases[i].to - 0.01
  const hooked = (i) => l.feetAt(end(i)).map((f) => f.tilt > 0.9)
  assert.deepEqual([0, 1, 2, 3].map(hooked), [[false, false], [true, false], [true, true], [true, true]]) // front foot, back foot
  for (let t = 0; t < a.len; t += 0.05) {
    const r = a.at(t, 0)
    const f = l.feetAt(t)
    assert.ok((r.arrows || []).length <= 1, `one arrow at ${t}`)
    assert.ok((r.words || []).length <= 1, `one word at ${t}`)
    assert.equal(f[0].share + f[1].share, 100)
    for (const k of f) { assert.ok(k.tilt >= 0, 'the toes never go down'); if (k.tilt > 0.9) assert.equal(level(k.toe), 0); assert.ok(!/NaN|undefined/.test(hookView(k) + pressView(k))) }
    for (const v of [r.p.com, r.p.hips, r.p.head]) assert.ok([v.x, v.y, v.z].every(Number.isFinite))
  }
  const { line } = a
  assert.ok(Math.abs(line.x(2.6)) < 0.1 && line.s(2.6) > 2, 'straight down first')
  assert.ok(line.x(a.len) > 1.5 && line.x(a.len) < line.s(a.len), 'then across')
  assert.equal(Math.round(line.v(a.len) * 100), 0, 'and it stops')
  assert.match(l.wrong.feet(l.wrong.feetAt(3)[0]), /踩下去/)
})

test('the board gives way between the feet only as far as the feet say, and its back half never digs in', async () => {
  const { JTURN: l } = await import('../phone/app/src/main/assets/teach/jturn.js')
  for (let t = 0; t <= l.act.len; t += 0.05) {
    const [a, b] = l.bendAt(t)
    const f = l.feetAt(t)
    assert.equal(a > 0.01, f[0].tilt - f[1].tilt > 0.001)
    assert.ok(l.act.edge(t) + b >= -1e-9, `the toe side of the back foot goes into the snow at ${t}`)
  }
  assert.deepEqual(l.bendAt(8.5).map((v) => Math.abs(Math.round(v))), [0, 0])
})
