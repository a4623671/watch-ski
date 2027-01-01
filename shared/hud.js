// Words around the map. Returns { id: { x, y, w, h, text, size, color, align } } for the page's text widgets.
import { C, LEVEL, badge, fill } from './draw.js'
import { W, H, MAP_TOP, MAP_BOTTOM, CX, widthAt } from './layout.js'

const line = (y, h, size, text, color = C.text, m = 14) => { const w = Math.min(widthAt(y, m), widthAt(y + h, m)); return { x: Math.round(CX - w / 2), y, w, h, size, text, color, align: 'center' } }
export const dist = (m) => (m >= 995 ? `${(m / 1000).toFixed(1)} 公里` : `${Math.max(10, Math.round(m / 10) * 10)} 公尺`)
export const hhmm = (min) => `${Math.floor(min / 60)}:${String(Math.floor(min % 60)).padStart(2, '0')}`
export const kmh = (v) => (v === null || v === undefined ? '–' : String(Math.round(v * 3.6)))
export const wide = (t) => [...t].reduce((a, ch) => a + (ch.charCodeAt(0) > 0x2e00 ? 1 : 0.56), 0)

function stepText(map, s) {
  if (s.k === 'lift') return s.name || map.lifts[s.no].name
  return s.no ? `${s.no} ${map.run(s.no).name}` : '連絡道'
}

export function drawMapHud(c, { map, at, rec, guide, target, t, battery, toast }) {
  fill(c, 0, 0, W, MAP_TOP, C.bg)
  fill(c, 0, MAP_BOTTOM, W, H - MAP_BOTTOM, C.bg)
  fill(c, 0, MAP_TOP - 2, W, 2, C.line)
  fill(c, 0, MAP_BOTTOM, W, 2, C.line)
  const T = {}
  T.clock = line(14, 28, 23, `${hhmm(t.min)}　${battery}%`, battery <= 20 ? C.bad : C.dim)
  const run = at.way && at.way.k === 'run' ? map.run(at.way.no) : null
  const unsure = '位置不確定，看路標'
  // the widest row of the round face is the one next to the map, so names go there
  const sub = (text, color = C.dim) => { T.sub = line(46, 32, wide(text) * 23 > 244 ? 21 : 23, text, color) }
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
    const w = Math.min(widthAt(84, 12) - 46, Math.ceil(wide(run.name) * 30) + 6)
    const x = Math.round(CX - (w + 48) / 2)
    badge(c, x + 20, 103, 20, run.no, run.d)
    T.name = { x: x + 48, y: 82, w, h: 42, size: 30, text: run.name, color: C.text, align: 'left' }
    if (at.state === 'near') sub(unsure, C.warn)
    else if (guide && guide.ok) sub(`往 ${guide.lift ? guide.lift.name : guide.place.name}`, C.guide)
    else sub(`${LEVEL[run.d].t}・剩 ${dist(at.way.len - at.s)}`)
  } else {
    name('連絡道')
    sub(at.state === 'near' ? unsure : '', C.warn)
  }

  const y = MAP_BOTTOM + 6
  const end3 = (text, color) => line(y + 74, 26, 20, text, color, 8)
  if (toast) { T.a = line(y + 8, 44, 30, toast, C.guide); return T }
  if (!target) {
    T.a = { x: 96, y: y - 2, w: 274, h: 64, size: 56, text: kmh(rec.speed), color: C.text, align: 'center' }
    T.b = line(y + 60, 30, 23, `km/h　第 ${Math.max(1, rec.count)} 趟`, C.dim)
    return T
  }
  const what = target.place !== undefined ? '回飯店' : '最近纜車'
  if (!guide || !guide.ok) {
    const shut = guide && guide.why === 'closed'
    const waiting = at.state === 'lost' || at.state === 'wait'
    T.a = line(y, 38, 28, shut ? '纜車已停，滑不到' : waiting ? `${what}：等定位` : '先回到雪道上', C.warn)
    T.b = line(y + 38, 32, 23, shut ? '請問雪場怎麼接駁' : waiting ? '' : '看路標，別穿樹林', C.dim)
    return T
  }
  const now = guide.steps[0]
  const next = guide.steps[1]
  const end = guide.lift ? guide.lift.name : guide.place.name
  T.a = line(y, 38, 28, next ? stepText(map, next) : end)
  T.b = line(y + 37, 36, 27, next ? `${dist(now.len)}後${next.k === 'lift' ? '搭' : '轉入'}` : `${dist(now.len)}就到`, C.guide)
  const left = guide.left
  if (left !== null && left < 45) T.c = end3(`${Math.floor(left)} 分後停駛`, C.bad)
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

export function drawStart(c, { gps, place, free }) {
  fill(c, 0, 0, W, H, C.bg)
  fill(c, 0, 168, W, 118, 0x145c33)
  return {
    name: line(36, 46, 38, 'トマム 滑雪'),
    gps: line(88, 32, 25, gps === 'ok' ? '定位好了' : '找衛星中，請站在室外', gps === 'ok' ? C.good : C.warn),
    osm: line(122, 30, 20, '地圖 © OpenStreetMap', C.dim),
    go: line(198, 58, 46, '上鍵：開始'),
    place: line(300, 38, 27, `住：${place || '還沒選'}`),
    hint: line(340, 32, 24, '下鍵：換住的地方', C.dim),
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
