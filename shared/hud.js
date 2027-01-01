// Words around the map. Returns { id: { x, y, w, h, text, size, color, align } } for the page's text widgets.
import { C, LEVEL, badge, fill } from './draw.js'
import { W, H, MAP_TOP, MAP_BOTTOM, CX, widthAt } from './layout.js'

const line = (y, h, size, text, color = C.text, m = 14) => { const w = Math.min(widthAt(y, m), widthAt(y + h, m)); return { x: Math.round(CX - w / 2), y, w, h, size, text, color, align: 'center' } }
export const dist = (m) => (m >= 995 ? `${(m / 1000).toFixed(1)} 公里` : `${Math.max(10, Math.round(m / 10) * 10)} 公尺`)
export const hhmm = (min) => `${Math.floor(min / 60)}:${String(Math.floor(min % 60)).padStart(2, '0')}`
export const kmh = (v) => (v === null || v === undefined ? '–' : String(Math.round(v * 3.6)))
export const wide = (t) => [...t].reduce((a, ch) => a + (ch.charCodeAt(0) > 0x2e00 ? 1 : 0.56), 0)

const fit = (w, text, size) => Math.min(size, Math.floor(w / wide(text)))
const fitted = (y, h, size, text, color, m) => { const l = line(y, h, size, text, color, m); l.size = fit(l.w - 4, text, size); return l }
export const mins = (sec) => `${Math.max(1, Math.round(sec / 60))} 分`

function stepText(map, s) {
  if (s.k === 'lift') return s.name || map.lifts[s.no].name
  return s.no ? `${s.no} ${map.run(s.no).name}` : '連絡道'
}

export function drawMapHud(c, { map, at, rec, guide, target, t, battery, toast, level = 4 }) {
  fill(c, 0, 0, W, MAP_TOP, C.bg)
  fill(c, 0, MAP_BOTTOM, W, H - MAP_BOTTOM, C.bg)
  fill(c, 0, MAP_TOP - 2, W, 2, C.line)
  fill(c, 0, MAP_BOTTOM, W, 2, C.line)
  const T = {}
  T.clock = line(14, 28, 23, `${hhmm(t.min)}　${battery}%`, battery <= 20 ? C.bad : C.dim)
  const run = at.way && at.way.k === 'run' ? map.run(at.way.no) : null
  const unsure = '位置不確定，看路標'
  // the widest row of the round face is the one next to the map, so names go there
  const sub = (text, color = C.dim) => { T.sub = fitted(46, 32, 23, text, color) }
  const name = (text, color) => { T.name = line(82, 42, 32, text, color) }
  if (at.state === 'wait') {
    name('找衛星中', C.warn)
    sub('請站在空曠處')
  } else if (at.state === 'lost') {
    name('定位中斷', C.warn)
    sub('停在最後的位置')
  } else if (at.state === 'off') {
    name('不在雪道上', C.warn)
    sub(at.way ? `離雪道 ${dist(at.d)}` : '離雪場太遠')
  } else if (at.way.k === 'lift') {
    name(map.lifts[at.way.no].name, C.lift)
    sub(`搭乘中，剩 ${dist(at.way.len - at.s)}`)
  } else if (at.rival && at.state !== 'on') {
    name(`可能是 ${at.way.no || '連絡道'} 或 ${at.rival.no || '連絡道'}`)
    sub(unsure, C.warn)
  } else if (run) {
    const room = widthAt(84, 9) - 46
    const size = fit(room - 6, run.name, 30)
    const w = Math.min(room, Math.ceil(wide(run.name) * size) + 10)
    const x = Math.round(CX - (w + 48) / 2)
    badge(c, x + 20, 103, 20, run.no, run.d)
    T.name = { x: x + 48, y: 82, w, h: 42, size, text: run.name, color: C.text, align: 'left' }
    if (at.state === 'near') sub(unsure, C.warn)
    else if (guide && guide.ok) sub(guide.begun ? `照這條滑・剩 ${dist(guide.steps[0].len)}` : `往 ${guide.run ? `${guide.run.no} ${guide.run.name}` : guide.lift ? guide.lift.name : guide.place.name}`, C.guide)
    else sub(`${LEVEL[run.d].t}・剩 ${dist(at.way.len - at.s)}`)
  } else {
    name('連絡道')
    sub(at.state === 'near' ? unsure : '', C.warn)
  }

  const y = MAP_BOTTOM + 6
  const end3 = (text, color) => line(y + 74, 26, 20, text, color, 8)
  if (toast) { T.a = fitted(y + 8, 44, 30, toast, C.guide); return T }
  if (!target) {
    T.a = { x: 96, y: y - 2, w: 274, h: 64, size: 56, text: kmh(rec.speed), color: C.text, align: 'center' }
    T.b = line(y + 60, 30, 23, `km/h　第 ${Math.max(1, rec.count)} 趟`, C.dim)
    return T
  }
  const what = target.run ? `去 ${target.run} 號` : target.place !== undefined ? '回飯店' : '最近纜車'
  if (!guide || !guide.ok) {
    const shut = guide && guide.why === 'closed'
    const waiting = at.state === 'lost' || at.state === 'wait'
    const far = target.run && guide && guide.why === 'noway'
    T.a = line(y, 38, 28, shut ? '纜車已停，滑不到' : far ? '這裡過不去' : waiting ? `${what}：等定位` : '先回到雪道上', C.warn)
    T.b = line(y + 38, 32, 23, shut && target.run ? '下鍵：換一條' : shut ? '請問雪場怎麼接駁' : far ? '下鍵：換一條' : waiting ? '' : '看路標，別穿樹林', C.dim)
    return T
  }
  const now = guide.steps[0]
  const next = guide.steps[1]
  const end = guide.run ? '這條雪道' : guide.lift ? guide.lift.name : guide.place.name
  T.a = fitted(y, 38, 28, next ? stepText(map, next) : end)
  T.b = line(y + 37, 36, 27, guide.begun ? `${dist(now.len)}到底` : next ? `${dist(now.len)}後${next.k === 'lift' ? '搭' : '轉入'}` : `${dist(now.len)}就到`, C.guide)
  const left = guide.left
  if (left !== null && left < 45) T.c = end3(`${Math.floor(left)} 分後停駛`, C.bad)
  else if (guide.hardest > level) T.c = end3(`會經過${LEVEL[guide.hardest].t}雪道`, C.warn)
  else if (guide.run) T.c = end3(guide.begun ? '' : `去 ${guide.run.no} 號 ${mins(guide.sec)}`, C.dim)
  else T.c = end3(guide.place ? `回飯店 ${Math.round(guide.sec / 60)} 分` : `末班 ${hhmm(guide.t.min + left)}`, C.dim)
  return T
}

export function drawOverview(c, { map }) {
  const T = {}
  T.title = line(30, 32, 24, '全山圖・上為北')
  T.key = line(350, 28, 21, '初級綠　中級藍　上級黑')
  T.key2 = line(376, 26, 20, '橘線：纜車', C.lift)
  T.osm = line(402, 24, 16, '© OpenStreetMap contributors', C.dim, 6)
  return T
}

export function drawStats(c, { rec, t, battery }) {
  const d = rec.day
  fill(c, 0, 0, W, H, C.bg)
  const T = {}
  T.clock = line(22, 28, 23, `${hhmm(t.min)}　${battery}%`, C.dim)
  T.runs = line(54, 84, 76, `${rec.count} 趟`)
  const cell = (id, x, y, label, val, unit) => {
    T[id] = { x, y, w: 180, h: 54, size: 44, text: val, color: C.text, align: 'center' }
    T[id + 'L'] = { x, y: y + 50, w: 180, h: 28, size: 22, text: `${label} ${unit}`, color: C.dim, align: 'center' }
  }
  fill(c, 60, 146, 346, 2, C.line)
  cell('drop', 48, 158, '總落差', String(Math.round(d.drop)), 'm')
  cell('dist', 238, 158, '滑行', (d.dist / 1000).toFixed(1), 'km')
  cell('now', 48, 246, '目前', kmh(rec.speed), 'km/h')
  cell('top', 238, 246, '最快', kmh(d.top), 'km/h')
  fill(c, 60, 334, 346, 2, C.line)
  T.hint = line(346, 36, 26, '下鍵：暫停或結束', C.guide)
  T.hint2 = line(384, 30, 22, '上鍵：看地圖', C.dim)
  return T
}

// Two halves, one per button: top half = top button, bottom half = bottom button.
export function drawChoice(c, { title, top, bottom, note }) {
  fill(c, 0, 0, W, H, C.bg)
  fill(c, 0, 92, W, 134, 0x145c33)
  fill(c, 0, 240, W, 134, 0x7a1d18)
  return {
    title: line(40, 40, 30, title),
    top: line(126, 62, 46, top), bottom: line(274, 62, 46, bottom),
    note: line(388, 32, 22, note || '', C.dim),
  }
}

export function drawStart(c, { gps, place, level }) {
  fill(c, 0, 0, W, H, C.bg)
  fill(c, 0, 168, W, 118, 0x145c33)
  return {
    name: line(36, 46, 38, 'トマム 滑雪'),
    gps: line(88, 32, 25, gps === 'ok' ? '定位好了' : '找衛星中，請站在室外', gps === 'ok' ? C.good : C.warn),
    osm: line(122, 30, 20, '地圖 © OpenStreetMap', C.dim),
    go: line(198, 58, 46, '上鍵：開始'),
    place: line(298, 36, 26, '下鍵：看示範、改設定', C.guide),
    hint: fitted(338, 32, 23, `程度 ${LEVEL[level].t}・住 ${place}`, C.dim),
    safe: line(382, 28, 20, '只畫正式雪道，不是救援工具', C.dim),
  }
}

export function drawSaver(c, { map, at, rec, t, guide }) {
  fill(c, 0, 0, W, H, C.bg)
  const run = at.way && at.way.k === 'run' ? map.run(at.way.no) : null
  const grey = 0x8b95a1
  return {
    clock: line(70, 34, 28, hhmm(t.min), grey),
    speed: line(150, 120, 104, kmh(rec.speed), 0xc6ced8),
    unit: line(272, 32, 24, 'km/h', grey),
    name: line(318, 38, 28, at.state === 'on' && run ? `${run.no} ${run.name}` : at.state === 'on' && at.way.k === 'lift' ? map.lifts[at.way.no].name : '位置不確定', grey),
  }
}

export function drawDone(c, { rec, t }) {
  const d = rec.day
  fill(c, 0, 0, W, H, C.bg)
  const nos = [...new Set(d.runs.flatMap((r) => r.nos))].sort((a, b) => a - b)
  const T = {
    title: line(40, 40, 30, '今天滑了', C.dim), runs: line(82, 84, 76, `${d.runs.length} 趟`),
    a: line(176, 40, 30, `總落差 ${Math.round(d.drop)} m`), b: line(218, 40, 30, `最快 ${kmh(d.top)} km/h`),
    c: line(260, 40, 30, `滑行 ${(d.dist / 1000).toFixed(1)} km`),
    nosL: line(310, 30, 22, `滑過 ${nos.length} 條雪道`, C.dim),
    nos: line(340, 34, 24, nos.slice(0, 8).join(' ') + (nos.length > 8 ? ' …' : '')),
    hint: line(384, 30, 22, '上鍵：關閉', C.guide),
  }
  return T
}

// "Where next?" One card at a time: top key takes it, bottom key shows the next one.
// card: { kind: 'run' | 'lift' | 'home' | 'stop' | 'level', run, len, done, guide, place, level }
export function drawCard(c, { map, card, i, n, t, battery, none }) {
  fill(c, 0, 0, W, H, C.bg)
  fill(c, 0, 176, W, 84, 0x145c33)
  fill(c, 0, 268, W, 84, 0x23415f)
  const T = { clock: line(14, 28, 21, `${hhmm(t.min)}　${i + 1}/${n}`, C.dim) }
  const name = (text, color) => { T.name = fitted(74, 42, 34, text, color) }
  const top = (text) => { T.top = line(192, 52, 38, text) }
  const g = card.guide
  const how = (x) => {
    const rides = x.steps.filter((s) => s.k === 'lift')
    if (!rides.length) return `直接滑過去，${mins(x.sec)}`
    if (rides[0].riding) return rides.length > 1 ? `下車後再搭 ${rides.length - 1} 座，${mins(x.sec)}` : `${x.steps.length === 2 ? '下車就滑這條' : '下車後滑過去'}，${mins(x.sec)}`
    return `搭 ${rides[0].name}${rides.length > 1 ? ` 等 ${rides.length} 座` : ''}，${mins(x.sec)}`
  }
  top('上鍵：帶我去')
  if (card.kind === 'run') {
    T.sub = line(44, 28, 22, card.done ? '今天滑過了' : '推薦下一條', C.guide)
    const r = card.run
    const room = widthAt(74) - 60
    const size = fit(room, r.name, 32)
    const w = Math.ceil(wide(r.name) * size) + 10
    const x = Math.round(CX - (w + 48) / 2)
    badge(c, x + 20, 95, 20, r.no, r.d)
    T.name = { x: x + 48, y: 74, w, h: 42, size, text: r.name, color: C.text, align: 'left' }
    T.a = line(114, 30, 24, `${LEVEL[r.d].t}・約 ${dist(card.len)}`)
    T.b = fitted(143, 30, 23, how(g), C.dim)
  } else if (card.kind === 'lift') {
    T.sub = line(44, 28, 22, none ? '沒有適合的雪道' : '找纜車', none ? C.warn : C.dim)
    name('最近的纜車', C.lift)
    T.a = fitted(114, 30, 24, g && g.ok ? g.lift.name : g && g.why === 'closed' ? '纜車都停了' : '等定位')
    T.b = line(143, 30, 23, g && g.ok ? `${dist(g.ski)}・末班 ${hhmm(t.min + g.left)}` : '', C.dim)
  } else if (card.kind === 'home') {
    T.sub = line(44, 28, 22, '收工', C.dim)
    name('回飯店')
    T.a = fitted(114, 30, 24, card.place)
    T.b = g && g.ok ? fitted(143, 30, 23, g.left !== null && g.left < 60 ? `要搭的纜車 ${Math.max(0, Math.floor(g.left))} 分後停` : how(g), g.left !== null && g.left < 60 ? C.bad : C.dim)
      : line(143, 30, 23, g && g.why === 'closed' ? '纜車停了，問雪場接駁' : '等定位', C.warn)
  } else if (card.kind === 'level') {
    T.sub = line(44, 28, 22, '推薦到哪個難度', C.dim)
    name(`程度：${LEVEL[card.level].t}`)
    T.a = line(114, 30, 23, '不會推薦更難的')
    top('上鍵：換程度')
  } else {
    T.sub = line(44, 28, 22, '現在帶路中', C.dim)
    name('不用帶路了')
    top('上鍵：關掉')
  }
  T.bottom = line(284, 52, 38, '下鍵：下一個')
  T.note = fitted(360, 32, 24, '以現場繩索和路標為準', C.warn)
  T.note2 = fitted(394, 28, 20, '錶不知道今天哪條沒開', C.dim, 6)
  return T
}

export function drawMenu(c, { items, i }) {
  fill(c, 0, 0, W, H, C.bg)
  const T = { title: line(36, 34, 25, '示範和設定', C.dim) }
  items.forEach((text, k) => {
    const y = 84 + k * 72
    fill(c, 0, y, W, 66, k === i ? 0x145c33 : 0x161c24)
    T['r' + k] = fitted(y + 10, 46, 30, text, k === i ? C.text : C.dim, 20)
  })
  T.note = line(378, 30, 22, '上鍵：選這個', C.guide)
  T.note2 = line(408, 26, 20, '下鍵：往下', C.guide, 8)
  return T
}

export const DEMO_MARK = '示範・假位置'
export function drawDemoCard(c, { title, lines, top, bottom }) {
  fill(c, 0, 0, W, H, C.bg)
  fill(c, 0, 234, W, 76, 0x145c33)
  fill(c, 0, 318, W, 76, 0x23415f)
  const T = { clock: line(20, 30, 22, DEMO_MARK, 0xff79b0), title: fitted(56, 48, 36, title), top: line(248, 48, 34, top), bottom: line(332, 48, 32, bottom) }
  lines.forEach((text, k) => { T['l' + k] = fitted(112 + k * 38, 36, 26, text, C.text, 10) })
  return T
}
// A strip over the lower part of a real screen, telling which key to press now.
export function demoHint(c, T, [a, b]) {
  for (const k of Object.keys(T)) if (T[k].y > 326) delete T[k]
  fill(c, 0, 342, W, H - 342, C.guide)
  T.hintA = fitted(350, 44, 34, a, 0x000000, 10)
  T.hintB = fitted(396, 34, 24, b, 0x000000, 8)
  return T
}
