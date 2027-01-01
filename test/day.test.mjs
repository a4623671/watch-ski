import test from 'node:test'
import assert from 'node:assert/strict'
import { watch, open, texts, press, second } from './fake-watch.mjs'
import { MAP } from '../shared/tomamu.js'
import { prepareMap, pointAt } from '../shared/track.js'
import { ski } from './sim.mjs'

const map = prepareMap(MAP)
const geo = (f) => ({ lat: map.origin.lat + f.y / map.ky, lon: map.origin.lon + f.x / map.kx, h: f.h })
const run = (no, i = 0) => map.ways.filter((w) => w.k === 'run' && w.no === no)[i]
const lift = (no) => map.ways.find((w) => w.k === 'lift' && w.no === no)
const jst = (h, m = 0) => Date.UTC(2027, 1, 20, h - 9, m)
const L = (no, h0, h1, v) => ({ way: lift(no), from: 0, to: lift(no).len, v, h0, h1 })
const R = (way, h0, h1, v, from = 0, to = way.len) => ({ way, from, to, v, h0, h1, turn: 12 })
const go = (legs, each, o = {}) => { for (const f of ski(legs, { t0: watch.now, ...o })) { second(geo(f)); if (each) each(f) } }
const shows = (t) => texts().some((x) => x.includes(t))

test('a day on the pretend watch, with two buttons only', () => {
  watch.now = jst(9)
  let p = open()
  assert.ok(shows('找衛星中'), texts().join('|'))
  assert.ok(shows('リゾナーレトマム'))
  press('bottom'); assert.ok(shows('看示範'))
  press('bottom'); press('top'); assert.ok(shows('程度：中級'))
  press('bottom'); press('top'); assert.ok(shows('住：ザ・タワー'))
  for (let i = 0; i < 3; i++) press('top')
  press('bottom'); press('top'); assert.ok(shows('リゾナーレトマム') && shows('上鍵：開始'))
  press('top')
  assert.equal(watch.service, 'app-service/altitude')
  assert.ok(watch.bright)

  go([{ wait: 20, at: pointAt(lift(1), 0), h: 540 }, L(1, 540, 860, 4)])
  press('top') // lights the screen
  assert.ok(shows('トマムエキスプレス') || shows('ハイウェイ') || shows('エキシビ') || shows('ドラゴン'), texts().join('|'))
  press('top'); assert.ok(shows('總落差'))
  press('top'); assert.ok(shows('全山圖'))
  press('top'); press('bottom'); assert.ok(shows('推薦下一條'), texts().join('|'))
  const first = p.state.core.s.cards[0]
  assert.equal(first.run.no, 15)
  press('bottom'); press('top'); assert.equal(p.state.core.s.target.run, p.state.core.s.cards[1].run.no)
  press('bottom'); press('top'); assert.equal(p.state.core.s.target.run, 15)
  let dark = 0
  go([R(run(15), 860, 540, 12)], () => { if (shows('km/h') && texts().length <= 4) dark++ })
  assert.ok(dark > 20, 'goes nearly black while skiing: ' + dark)
  assert.ok(watch.buzz > 0, 'buzzes before the turn')

  // the watch closes the app on the lift; the service keeps the altitude; the app comes back
  watch.svc.onInit()
  go([{ wait: 100, at: pointAt(lift(3), 0), h: 540 }])
  const before = JSON.parse(JSON.stringify(p.state.core.rec.day))
  p.onDestroy(); watch.onFix = null; watch.timers = []
  for (const h of [560, 600, 640, 680, 700, 700, 660, 600, 560, 555]) { watch.now += 60000; watch.baro = h; watch.svcMinute() }
  p = open()
  assert.ok(p.state.core.recording, 'the day goes on')
  assert.equal(p.state.core.rec.day.runs.length + (p.state.core.rec.day.cur ? 1 : 0), before.runs.length + 2, 'the run skied while it was closed counts')

  go([{ wait: 30, at: pointAt(run(24), run(24).len - 40), h: 552 }])
  // no fix for a while
  for (let i = 0; i < 10; i++) second({ h: 552 })
  press('top'); press('top'); press('top'); press('top')
  const day = p.state.core.rec.day
  p.state.core.s.screen = 'map'; p.draw(true)
  assert.ok(shows('定位中斷'), texts().join('|'))

  p.state.core.s.screen = 'stats'; press('bottom'); assert.ok(shows('下鍵：結束'))
  press('top'); assert.ok(p.state.core.recording, 'goes on')
  p.state.core.s.screen = 'stats'; press('bottom'); press('bottom')
  assert.ok(shows('今天滑了'), texts().join('|'))
  assert.equal(watch.service, null)
  assert.equal(day.runs.length, 2)
  press('top'); assert.ok(watch.exited)
  p.onDestroy()
  assert.equal(watch.bright, false)
  console.log('most shapes in one second:', watch.max)
  assert.ok(watch.max < 420)
  p = open(); assert.ok(shows('上鍵：開始'), 'a new day starts clean'); p.onDestroy()
})

test('the way home in the afternoon, step by step', () => {
  watch.now = jst(15, 40)
  watch.files = {}
  const p = open()
  press('top')
  go([{ wait: 15, at: pointAt(run(16), 60), h: 700 }])
  press('bottom'); if (p.state.core.s.screen !== 'pick') press('bottom')
  for (let i = 0; i < 9 && !shows('回飯店'); i++) press('bottom')
  press('top')
  assert.equal(p.state.core.s.target.place, 0)
  const said = []
  const note = () => { const g = p.state.core.s.guide; if (g && g.ok) { const t = g.steps.map((s) => s.k + s.no).join('>'); if (said[said.length - 1] !== t) said.push(t) } }
  go([R(run(16), 700, 540, 8, 60), { wait: 60, at: pointAt(lift(3), 0), h: 540 }, L(3, 540, 700, 2), R(run(23), 700, 560, 8, 770), { wait: 40, at: pointAt(lift(5), 0), h: 552 }, L(5, 552, 640, 2), R(run(28), 640, 600, 6, 0, 290)], note)
  console.log(said.join('\n'))
  assert.ok(said[0].startsWith('run16>lift3'))
  assert.ok(said.some((x) => x.startsWith('lift3>run23')))
  const g = p.state.core.s.guide
  assert.ok(g.ok && g.steps.length === 1 && g.steps[0].len < 60, JSON.stringify(g.steps))
  p.onDestroy()
})

test('no permission, no sensors, broken save file: it still opens and says what is missing', () => {
  watch.perms = 0
  watch.files = { 'day0.json': '{"n":3,"v":{"day"', 'day1.json': '{"n":2,"v":{"place":1}}' }
  watch.gps = null
  const p = open()
  assert.ok(shows('ザ・タワー'))
  assert.ok(shows('找衛星中'))
  p.onDestroy()
  watch.perms = 2
})

const MAPPED = (p) => p.state.core
test('follows a suggestion to its top, down it, and then says it is done', () => {
  watch.now = jst(10); watch.files = {}
  const p = open()
  press('top')
  go([{ wait: 10, at: pointAt(lift(1), 0), h: 590 }, { ...L(1, 590, 760, 4), to: 800 }])
  press('bottom'); if (MAPPED(p).s.screen !== 'pick') press('bottom')
  assert.ok(shows('クネクネフォレスト'), texts().join('|')) // beginner level: 13 from the top of this lift
  press('top')
  const s = MAPPED(p).s
  assert.equal(s.target.run, 13)
  const names = []
  go([{ ...L(1, 760, 856, 4), from: 800 }, { wait: 25, at: map.ways.find((w) => w.k === 'run' && w.no === 13).pts[0], h: 855 }, R(run(13), 855, 700, 9), R(run(16), 700, 590, 9, 0, 500)], () => { const n = s.target ? (s.target.begun ? 'on it' : 'to it') : 'done'; if (names[names.length - 1] !== n) names.push(n) })
  assert.deepEqual(names, ['to it', 'on it', 'done'])
  assert.ok(MAPPED(p).rec.day.ran[13] > 900)
  press('bottom'); if (s.screen !== 'pick') press('bottom')
  assert.ok(s.cards.filter((c) => c.kind === 'run').every((c) => c.run.no !== 13 || c.done))
  p.onDestroy()
})

test('the demo runs anywhere, teaches both keys, is marked, and leaves no record', () => {
  watch.now = jst(20); watch.files = {}; watch.service = null
  const p = open()
  const here = { lat: 25.03, lon: 121.56, h: 20 } // Taipei
  second(here)
  press('bottom'); press('top')
  const s = MAPPED(p).s
  assert.equal(s.screen, 'demo')
  const seen = []
  const want = { intro: 'top', press: 'bottom', choose: 'top', stats: 'top', all: 'top', map: 'top' }
  const before = JSON.stringify(watch.files)
  for (let i = 0; i < 150 && s.demo && s.demo.stage !== 'end'; i++) {
    second(here)
    assert.ok(shows('示範・假位置'), s.demo.stage + ' ' + texts().join('|'))
    if (seen[seen.length - 1] !== s.demo.stage) seen.push(s.demo.stage)
    const stage = s.demo.stage
    if (i % 3 === 2 && stage === 'intro') press('top')
    else if (i % 3 === 2 && want[stage]) { press(want[stage] === 'top' ? 'bottom' : 'top'); if (!s.demo) break; if (stage !== 'intro' && stage !== 'choose') assert.equal(s.demo.stage, stage, 'the wrong key does nothing'); press(want[stage]) }
  }
  console.log(seen.join(' '), watch.max)
  if (!s.demo) return assert.fail('left early')
  assert.deepEqual(seen, ['intro', 'press', 'choose', 'follow', 'ride', 'stats', 'all', 'map', 'dark', 'finish', 'end'])
  assert.equal(JSON.stringify(watch.files), before)
  assert.equal(watch.service, null)
  second(here); press('bottom')
  assert.ok(shows('上鍵：開始'), texts().join('|'))
  p.onDestroy()
})
