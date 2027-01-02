// Past days: a list, and one day with its map, its times and every run and lift.
import { promise } from './share.js'
import { createMapView } from '../ski/mapview.js'
import { map, readDay, demoDay } from './engine.js'
import { named } from '../ski/names.js'
import { phone } from './phone.js'
import { km, kmh, mins, hm, badge, dayName, far } from './words.js'

const num = (v, unit, label) => `<div><b>${v}<small>${unit}</small></b><span>${label}</span></div>`
export function mountRecords(root, { prefs, save, ask, day: first }) {
  let demo = null
  let view = null
  let open = ''
  const sums = () => prefs().sums || {}
  const sumOf = ({ day, size }) => { // worked out once, then kept
    const k = sums()[day]
    if (k && k.size === size) return k
    const s = readDay(phone.read(day)).summary()
    const keep = { size, top: s.top, drop: s.drop, dist: s.dist, runs: s.runs, lifts: s.lifts }
    save({ sums: { ...sums(), [day]: keep } })
    return keep
  }
  const row = (day, s, label, tag = '') => `<button class="dayrow" data-day="${day}"><span class="name">${label}${tag}</span><span class="nums"><b>${s.runs}</b> 趟<b>${kmh(s.top)}</b> km/h 最快<b>${Math.round(s.drop).toLocaleString('en')}</b> 公尺落差</span></button>`
  function list() {
    open = ''
    view = null
    root.className = 'screen records'
    demo = demo || demoDay()
    const days = phone.days().filter((d) => d.size > 200).sort((a, b) => (a.day < b.day ? 1 : -1))
    root.innerHTML = `<header class="big"><h1>紀錄</h1></header>${days.length ? days.map((d) => row(d.day, sumOf(d), dayName(d.day))).join('') : '<p class="empty">還沒有滑雪紀錄。到雪場後，在「滑雪」按開始紀錄，每一趟都會存在這裡。</p>'}<h2 class="sec">先看看會長什麼樣子</h2>${row('demo', demo.summary(), '示範的一天', '<em class="tag">假資料</em>')}<p class="foot">${promise(phone.share())}</p>`
    root.scrollTop = 0
  }
  function detail(id) {
    open = id
    const d = id === 'demo' ? (demo = demo || demoDay()) : readDay(phone.read(id))
    const s = d.summary()
    const total = Math.max(1, s.end - s.start)
    const rest = Math.max(0, total - s.ski - s.ride)
    const zone = id === 'demo' ? 9 : undefined
    const pct = (v) => `${((v / total) * 100).toFixed(1)}%`
    root.className = 'screen records day'
    root.innerHTML = `<header class="bar"><button class="back" data-do="list" aria-label="返回"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button><div><h1>${id === 'demo' ? '示範的一天' : dayName(id)}</h1><p>${s.start ? `${hm(s.start, zone)} 到 ${hm(s.end, zone)}` : '沒有資料'}${id === 'demo' ? '・假資料' : ''}</p></div></header>
      <div class="daymap"><canvas aria-label="這一天滑過的路線"></canvas><p class="osm">© OpenStreetMap contributors</p></div>
      <div class="hero">${num(kmh(s.top), ' km/h', '最快')}${num(Math.round(s.drop).toLocaleString('en'), ' 公尺', '總落差')}</div>
      <div class="stats three">${num(s.runs, '', '趟數')}${num(km(s.dist), ' 公里', '滑行距離')}${num(s.lifts, ' 次', '搭纜車')}</div>
      <h2 class="sec">時間花在哪裡</h2>
      <div class="split" aria-hidden="true"><i class="a" style="width:${pct(s.ski)}"></i><i class="b" style="width:${pct(s.ride)}"></i><i class="c" style="width:${pct(rest)}"></i></div>
      <ul class="legend"><li><i class="a"></i>滑行 <b>${mins(s.ski)}</b></li><li><i class="b"></i>搭纜車 <b>${mins(s.ride)}</b></li><li><i class="c"></i>排隊和休息 <b>${mins(rest)}</b></li></ul>
      <h2 class="sec">每一趟</h2><ol class="events">${events(s, zone)}</ol>${id === 'demo' ? '' : '<button class="delete" data-do="remove">刪除這一天</button>'}`
    root.scrollTop = 0
    view = createMapView(root.querySelector('canvas'), map, {})
    const p = d.pts
    view.draw()
    view.set({ trail: p })
    if (p.length) { const xs = p.map((q) => q.x); const ys = p.map((q) => q.y); const lim = (l, f) => l.reduce((a, b) => f(a, b)); view.fit([lim(xs, Math.min), lim(ys, Math.min), lim(xs, Math.max), lim(ys, Math.max)], 22, 34) }
  }
  function events(s, zone) {
    let n = 0
    return s.events.map((e) => {
      if (e.kind === 'lift') return `<li class="lift${e.lift === null ? ' other' : ''}"><time>${hm(e.start, zone)}</time><div><b>${e.lift === null ? e.name : named(map.lifts[e.lift])}</b><span>${mins(e.end - e.start)}，上升 ${Math.round(e.h)} 公尺</span></div></li>`
      n++
      return `<li class="ride"><time>${hm(e.start, zone)}</time><div><b>第 ${n} 趟</b><p class="nos">${e.nos.map((no) => badge(map.run(no))).join('')}${e.nos.length === 1 ? `<span class="nm">${named(map.run(e.nos[0]))}</span>` : ''}</p><span>${far(e.dist)}，落差 ${Math.round(e.h)} 公尺，最快 ${kmh(e.top)} km/h</span></div></li>`
    }).join('')
  }
  root.onclick = async (ev) => {
    const b = ev.target.closest('button')
    if (!b) return
    if (b.dataset.day) detail(b.dataset.day)
    if (b.dataset.do === 'list') list()
    if (b.dataset.do === 'remove' && await ask('刪除這一天？', '刪除後就找不回來。', '刪除')) { phone.remove(open); list() }
  }
  if (first) detail(first); else list()
  return { back() { if (open) { list(); return true } return false }, close() { root.onclick = null }, detail }
}
