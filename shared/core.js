// The app without the watch: what each key, fix and second does, and what to draw.
// page/index.js connects it to Zepp OS; test/day.test.mjs connects it to a pretend one.
import { prepareMap, createTracker, toXY, tangent } from './track.js'
import { buildGraph, findWay, suggest, chainOf, clock, hoursOf } from './route.js'
import { createDemo } from './demo.js'
import { createRecorder, newDay } from './recorder.js'
import { makeView, drawMap } from './draw.js'
import * as hud from './hud.js'
import { LEVEL } from './draw.js'
import { hit, H } from './layout.js'

const SCALES = [0.16, 0.26, 0.42, 0.7]
const LOST_MS = 6000
const AWAKE_MS = 20000
const SAVE_MS = 15000
const WARN_M = 120 // buzz this far before the next turn or lift

// io: { now(), battery(), save(data), clear(data), buzz(strong), service(on), awake(on), exit() }
export function createCore(raw, io, saved = {}) {
  const map = prepareMap(raw)
  const graph = buildGraph(map)
  const tracker = createTracker(map)
  const s = {
    screen: 'start', place: saved.place || 0, level: saved.level || 2, target: null, item: 0, cards: [], card: 0, demo: null, leftAt: 0, zoom: 2, saver: false,
    touched: io.now(), fixAt: 0, here: null, at: null, sats: null, up: 0, moved: false, stoppedAt: 0, savedAt: 0,
    guide: null, guideAt: 0, warned: '', toast: '', toastTill: 0,
  }
  let rec = null
  const resume = saved.day && !saved.day.end && io.now() - (saved.day.seen || saved.day.start) < 3 * 3600000
  if (resume) { rec = createRecorder(saved.day); s.screen = saved.day.paused ? 'pause' : 'map'; if (saved.day.target) s.target = saved.day.target }

  const recording = () => !!rec && s.screen !== 'pause' && s.screen !== 'done'
  const save = () => { if (rec) { rec.day.seen = io.now(); rec.day.paused = s.screen === 'pause'; rec.day.target = s.target; io.save({ day: rec.day, place: s.place, level: s.level }); s.savedAt = io.now() } }
  const wake = (ms = AWAKE_MS) => { s.touched = Math.max(s.touched, io.now() - AWAKE_MS + ms); if (s.saver) { s.saver = false; io.awake(true) } }
  const toast = (t, ms = 1800) => { s.toast = t; s.toastTill = io.now() + ms }
  const state = () => {
    if (!s.here || !s.at) return { state: 'wait' }
    if (io.now() - s.fixAt > LOST_MS) return { ...s.at, state: 'lost' }
    if (s.at.state === 'on' && s.sats !== null && s.sats < 5) return { ...s.at, state: 'near' }
    return s.at
  }
  const guideNow = (force) => {
    if (!s.target) { s.guide = null; return }
    const a = state()
    if (a.state === 'lost' && s.guide) return
    if (!force && io.now() - s.guideAt < 3000) return
    s.guideAt = io.now()
    if (s.target.run && a.way && a.way.k === 'run') {
      const chain = chainOf(map, s.target.run)
      if (!s.target.begun && a.state === 'on' && chain.includes(a.way) && a.s < a.way.len * 0.6) s.target.begun = true
    }
    const g = a.state === 'wait' ? { ok: false, why: 'wait' } : findWay(graph, a, s.target, io.now(), s.level)
    if (s.target.begun) {
      // off the chosen run for a while (another run, or a lift): that is the end of it
      if (g.why === 'left') {
        if (!s.leftAt) s.leftAt = io.now()
        if (io.now() - s.leftAt > 12000) finished()
        return // keep showing the last good guide meanwhile
      }
      s.leftAt = 0
      if (g.ok && g.steps[0].len < 50) { finished(); return }
    }
    s.guide = g
  }
  const finished = () => {
    const no = s.target.run
    s.target = null
    s.guide = null
    s.leftAt = 0
    toast(`滑完 ${no} 號，下鍵選下一條`, 9000)
    io.buzz(true)
    wake()
    save()
  }
  const warn = () => {
    const g = s.guide
    if (!g || !g.ok || g.steps[0].len > WARN_M) return
    const n = g.steps[1]
    const id = `${g.steps[0].k}${g.steps[0].no}>${n ? n.k + n.no : 'end'}`
    if (s.warned === id) return
    s.warned = id
    io.buzz(true)
    wake()
  }
  // the cards behind the bottom key: runs worth skiing, the nearest lift, home, the level
  const pick = () => {
    const a = state()
    const now = io.now()
    const known = a.way && a.state !== 'lost' && a.state !== 'off'
    const way = (target) => (known ? findWay(graph, a, target, now, s.level) : null)
    const runs = known ? suggest(graph, a, now, { level: s.level, place: s.place, ran: rec.day.ran }).map((x) => ({ kind: 'run', ...x })) : []
    const home = { kind: 'home', place: map.places[s.place].name, guide: way({ place: s.place }) }
    const late = home.guide && home.guide.ok && home.guide.left !== null && home.guide.left < 45
    s.cards = [...(late ? [home] : []), ...runs, { kind: 'lift', guide: way({ nearest: true }) }, ...(late ? [] : [home]), ...(s.target ? [{ kind: 'stop' }] : []), { kind: 'level', level: s.level }]
    s.none = known && !runs.length
    s.card = 0
    s.screen = 'pick'
  }
  const take = () => {
    const k = s.cards[s.card]
    if (k.kind === 'level') { s.level = s.level === 4 ? 2 : s.level + 1; save(); pick(); s.card = s.cards.length - 1; return }
    s.target = k.kind === 'run' ? { run: k.run.no } : k.kind === 'lift' ? { nearest: true } : k.kind === 'home' ? { place: s.place } : null
    s.warned = ''
    s.leftAt = 0
    s.guide = null
    s.screen = 'map'
    guideNow(true)
    save()
  }
  const settings = () => ({ place: s.place, level: s.level })
  const menu = () => ['看示範（1 分鐘）', `程度：${LEVEL[s.level].t}`, `住：${map.places[s.place].name}`, '回上一頁']
  const begin = () => { rec = createRecorder(newDay(io.now())); s.screen = 'map'; io.service(true); save() }
  const finish = () => { rec.finish(io.now()); rec.day.end = io.now(); s.screen = 'done'; io.service(false); save() }

  const core = {
    map, graph, s,
    get rec() { return rec },
    get recording() { return recording() },
    at: state,
    // 'top' or 'bottom'; true when the key was used
    key(k) {
      if (s.saver) { wake(); return true } // the first press only lights the screen
      wake()
      const top = k === 'top'
      if (s.screen === 'demo') { if (s.demo.key(k)) { s.demo = null; s.screen = 'start' } }
      else if (s.screen === 'start') top ? begin() : (s.screen = 'menu', s.item = 0)
      else if (s.screen === 'menu') {
        if (!top) s.item = (s.item + 1) % 4
        else if (s.item === 0) { s.demo = createDemo(createCore, raw, { ...settings(), battery: io.battery, buzz: io.buzz }); s.screen = 'demo' }
        else if (s.item === 1) { s.level = s.level === 4 ? 2 : s.level + 1; io.save(settings()) }
        else if (s.item === 2) { s.place = (s.place + 1) % map.places.length; io.save(settings()) }
        else s.screen = 'start'
      } else if (s.screen === 'pick') top ? take() : (s.card = (s.card + 1) % s.cards.length)
      else if (s.screen === 'pause') top ? (s.screen = 'map', io.service(true), save()) : finish()
      else if (s.screen === 'done') { io.clear(settings()); io.exit() }
      else if (top) s.screen = { map: 'stats', stats: 'all', all: 'map' }[s.screen]
      else if (s.screen === 'stats') { s.screen = 'pause'; rec.lost(); save() } else pick()
      return true
    },
    tap(x, y) {
      if (s.saver) { wake(); return }
      if (s.screen === 'map') {
        const h = hit(x, y)
        if (h === 'in' || h === 'out') { s.zoom = Math.max(0, Math.min(SCALES.length - 1, s.zoom + (h === 'in' ? 1 : -1))); wake(); return }
        core.key(h === 'page' ? 'top' : 'bottom')
      } else if (s.screen === 'start') { if (y > 168) core.key(y < 290 ? 'top' : 'bottom') }
      else if (s.screen === 'pause') { if (y > 92 && y < 374) core.key(y < 233 ? 'top' : 'bottom') }
      else if (s.screen === 'stats') core.key(y < 334 ? 'top' : 'bottom')
      else if (s.screen === 'pick') core.key(y < 264 ? 'top' : 'bottom')
      else if (s.screen === 'menu') { const i = Math.floor((y - 84) / 72); if (i >= 0 && i < 4) { s.item = i; core.key('top') } }
      else if (s.screen === 'demo') core.key(y < (s.demo.card ? 314 : 233) ? 'top' : 'bottom')
      else core.key('top')
    },
    fix(lat, lon) {
      const p = toXY(map, lat, lon)
      const t = io.now()
      const from = s.here
      const since = t - s.fixAt
      if (recording() && !rec.position(p.x, p.y, t)) return // impossible jump: keep the last place
      s.fixAt = t
      s.here = p
      s.at = tracker.update(p.x, p.y, rec ? rec.climb : null)
      if (s.at.way && s.at.state !== 'off') {
        const want = tangent(s.at.way, s.at.s)
        const turn = ((want - s.up + 540) % 360) - 180
        s.up = Math.abs(turn) > 100 ? want : (s.up + turn * 0.4 + 360) % 360 // glide, do not jump
      }
      if (!recording()) return
      const v = rec.speed
      if (v !== null && v > 2.5) { s.moved = true; s.stoppedAt = 0 }
      else if (v !== null && v < 1 && s.moved) { // just stopped: that is when you look
        if (!s.stoppedAt) s.stoppedAt = t
        else if (t - s.stoppedAt > 3000) { s.moved = false; wake() }
      }
      // metres skied on each run, for "not skied yet today"
      if (from && since < 5000 && rec.day.mode === 'down' && s.at.state === 'on' && s.at.way.k === 'run' && s.at.way.no) {
        const ran = (rec.day.ran = rec.day.ran || {})
        ran[s.at.way.no] = Math.round((ran[s.at.way.no] || 0) + Math.hypot(p.x - from.x, p.y - from.y))
      }
      guideNow()
      warn()
    },
    satellites(n) { s.sats = Number.isFinite(n) ? n : null },
    altitude(h, t = io.now()) {
      if (!recording()) return
      const a = state()
      rec.altitude(h, t, a.state === 'on' && a.way.k === 'run' ? a.way.no : 0)
    },
    // rows [[time, metres], ...] the background service kept while the app was closed
    catchUp(rows) {
      if (!rec || rec.day.end) return 0
      const after = rec.day.seen || rec.day.start
      const now = rows.filter((r) => r[0] > after && r[0] <= io.now())
      for (const r of now) rec.altitude(r[1], r[0], 0)
      return now.length
    },
    tick() {
      const t = io.now()
      if (s.screen === 'demo' && s.demo.tick()) { s.demo = null; s.screen = 'start' }
      if (rec && state().state === 'lost') rec.lost()
      if (recording()) {
        if (!s.saver && t - s.touched > AWAKE_MS) { s.saver = true; if (s.screen !== 'map') s.screen = 'map'; io.awake(false) }
        if (t - s.savedAt > SAVE_MS) save()
      }
      if (s.toast && t > s.toastTill) s.toast = ''
    },
    save,
    draw(c) {
      const t = clock(map, io.now())
      const battery = io.battery()
      const a = state()
      if (s.screen === 'start') return hud.drawStart(c, { gps: a.state === 'wait' || a.state === 'lost' ? 'wait' : 'ok', place: map.places[s.place].name, level: s.level })
      if (s.screen === 'menu') return hud.drawMenu(c, { items: menu(), i: s.item })
      if (s.screen === 'demo') return s.demo.draw(c)
      if (s.screen === 'pause') return hud.drawChoice(c, { title: '暫停中', top: '上鍵：繼續', bottom: '下鍵：結束', note: '紀錄已經存好' })
      if (s.screen === 'done') return hud.drawDone(c, { rec, t })
      if (s.saver) return hud.drawSaver(c, { map, at: a, rec, t })
      if (s.screen === 'pick') return hud.drawCard(c, { map, card: s.cards[s.card], i: s.card, n: s.cards.length, t, battery, none: s.none })
      if (s.screen === 'stats') return hud.drawStats(c, { rec, t, battery })
      const open = (no) => { const h = hoursOf(graph.lifts[no], t.md); return !!h && t.min >= h.open && t.min < h.close }
      const here = s.here && a.way ? { ...s.here, state: a.state } : null
      if (s.screen === 'all') {
        const v = makeView({ x: 180, y: 130, up: 0, scale: 0.128, top: 0, bottom: H, cy: 222 })
        drawMap(c, v, { map, here, guide: s.guide, openLift: open, labels: 14, arrow: s.up })
        return hud.drawOverview(c, { map })
      }
      const v = here ? makeView({ ...s.here, up: s.up, scale: SCALES[s.zoom] }) : makeView({ x: 180, y: 130, scale: 0.12, cy: 236 })
      drawMap(c, v, { map, here, guide: s.guide, openLift: open })
      return hud.drawMapHud(c, { map, at: a, rec, guide: s.guide, target: s.target, t, battery, toast: s.toast, level: s.level })
    },
  }
  return core
}
