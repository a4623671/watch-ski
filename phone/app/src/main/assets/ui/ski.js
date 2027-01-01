// The page on the mountain: map on top, one panel below it that always says what to do next.
import { createMapView } from '../ski/mapview.js'
import { map, LEVELS } from './engine.js'
import { chainOf, chainLen } from '../ski/route.js'
import { phone } from './phone.js'
import { far, kmh, mins, LEVEL, badge } from './words.js'

const ICON = {
  me: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6.5"/><path d="M12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22"/></svg>',
  all: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
}

export function mountSki(root, { engine: e, prefs, save, ask, open }) {
  root.className = 'screen ski'
  root.innerHTML = `<div class="map"><canvas aria-label="雪道圖"></canvas><div class="where" role="status"></div><div class="demo" hidden>示範・假位置</div>
    <div class="tools"><button data-do="me" aria-label="回到我的位置">${ICON.me}</button><button data-do="all" aria-label="看全部雪道">${ICON.all}</button></div><p class="osm">© OpenStreetMap contributors</p></div><div class="sheet"></div>`
  const $ = (q) => root.querySelector(q)
  let pane = '' // '', 'pick', 'run'
  let ideas = []
  let idea = 0
  let picked = 0
  let shown = ''
  const ph = phone.state()
  const gpsOff = ph.location && !ph.gps
  const view = createMapView($('canvas'), map, { onRun: (no) => { if (pane === 'pick') return; picked = no; pane = no ? 'run' : ''; paint(true) } })

  function where() {
    const at = e.at
    if (!e.demo && (!at || !at.way) && gpsOff) return '<b class="warn">手機的定位沒開</b><span>按右邊的準心就能打開</span>'
    if (!at || !at.way) return e.demo || e.on ? '<b>找衛星中</b><span>請站在空曠處</span>' : '<b>還沒有定位</b><span>在雪場打開，就會顯示你在哪條雪道</span>'
    if (at.state === 'off') return at.d > 600 ? '<b>你不在 Tomamu</b><span>可以先看地圖，或看一次示範</span>' : `<b class="warn">不在雪道上</b><span>離最近的雪道 ${far(at.d)}，請看現場路標</span>`
    if (at.way.k === 'lift') return `<b>${map.lifts[at.way.no].name}</b><span>搭乘中，剩 ${far(at.way.len - at.s)}</span>`
    if (at.state === 'near' || at.rival) return `<b class="warn">位置不確定</b><span>${at.rival ? `可能是 ${at.way.no} 號或 ${at.rival.no || '旁邊的連絡道'}` : `可能在 ${at.way.no || '連絡道'} 附近`}，請看現場路標</span>`
    const run = map.run(at.way.no)
    return run ? `<div class="on">${badge(run)}<div><b>${run.name}</b><span>${LEVEL[run.d]}，離底部 ${far(at.way.len - at.s)}</span></div></div>` : '<b>連絡道</b><span>往下接到雪道</span>'
  }

  const stat = (label, value, unit = '') => `<div><b>${value}<small>${unit}</small></b><span>${label}</span></div>`
  function sheet() {
    if (pane === 'pick') return pickSheet()
    if (pane === 'run' && picked) {
      const r = map.run(picked)
      const len = chainLen(chainOf(map, picked))
      const over = r.d > e.level()
      return `<div class="card"><div class="on">${badge(r)}<div><b>${r.name}</b><span>${LEVEL[r.d]}，${far(len)}</span></div></div>${over ? `<p class="warn">比你選的${LEVEL[e.level()]}難，不帶路過去。</p>` : ''}</div><div class="row"><button data-do="close" class="plain">關閉</button>${over ? '' : `<button data-run="${picked}" class="main" ${e.at && e.at.way && e.at.state !== 'off' ? '' : 'disabled'}>帶我去</button>`}</div>${over || (e.at && e.at.way && e.at.state !== 'off') ? '' : '<p class="hint">到雪場有定位後，才能帶路。</p>'}`
    }
    const s = e.sum
    const live = e.on || e.demo
    const top = live ? `<div class="stats">${stat('目前', kmh(e.day.speed), 'km/h')}${stat('最快', s ? kmh(s.top) : '–', 'km/h')}${stat('趟數', s ? s.runs : 0)}${stat('落差', s ? Math.round(s.drop) : 0, '公尺')}</div>` : ''
    let mid = ''
    if (e.note) mid = `<p class="note">${e.note}</p>`
    if (e.target) mid = guideCard()
    const ready = e.at && e.at.way && e.at.state !== 'off'
    const acts = e.target ? '<button data-do="drop" class="plain">停止帶路</button><button data-do="pick" class="plain">換一條</button>' : `<button data-do="pick" class="${live ? 'main' : 'plain'}" ${ready ? '' : 'disabled'}>推薦下一條</button><button data-do="home" class="plain" ${ready ? '' : 'disabled'}>回飯店</button>`
    const begin = live ? (e.demo ? '<button data-do="enddemo" class="end">結束示範</button>' : '<button data-do="stop" class="end">結束今天的紀錄</button>') : '<button data-do="start" class="go">開始紀錄</button>'
    return `${top}${mid}<div class="row">${acts}</div><div class="row">${begin}${live ? '' : '<button data-do="demo" class="plain thin">看示範</button>'}</div>${live ? '' : '<p class="hint">開始後可以關掉螢幕，手機放口袋就會記。</p>'}`
  }
  function guideCard() {
    const r = e.guide
    const t = e.target
    const title = t.run ? `${badge(map.run(t.run))}<b>${map.run(t.run).name}</b>` : `<b>${t.nearest ? '最近的纜車' : `回${map.places[t.place].name}`}</b>`
    if (!r || !r.ok) { const why = { closed: '要搭的纜車已經停了，請問雪場怎麼回去', noway: '從這裡過不去，換一條試試', off: '先回到雪道上，再帶你過去' }; return `<div class="card way"><div class="on">${title}</div><p class="warn">${r ? why[r.why] || '找不到路' : '等定位'}</p></div>` }
    const a = r.steps[0]
    const b = r.steps[1]
    const name = (x) => (x.k === 'lift' ? x.name || map.lifts[x.no].name : x.no ? `${x.no} 號 ${map.run(x.no).name}` : '連絡道')
    const next = r.begun ? `照這條滑，還有 ${far(a.len)}` : b ? `${far(a.len)}後${b.k === 'lift' ? '搭' : '轉進'} ${name(b)}` : `再 ${far(a.len)}就到`
    const late = r.left !== null && r.left < 45 ? `<p class="warn">要搭的纜車 ${Math.max(0, Math.floor(r.left))} 分後停</p>` : ''
    const hard = r.hardest > e.level() ? `<p class="warn">沒有別的路，會經過${LEVEL[r.hardest]}雪道</p>` : ''
    return `<div class="card way"><div class="on">${title}<em>${r.begun ? '' : `約 ${mins(r.sec * 1000)}`}</em></div><p class="next">${next}</p>${late}${hard}</div>`
  }
  function pickSheet() {
    const x = ideas[idea]
    const levels = `<div class="levels" role="group" aria-label="推薦到哪個難度">${LEVELS.map((l) => `<button data-level="${l}" aria-pressed="${l === e.level()}">${LEVEL[l]}</button>`).join('')}</div>`
    if (!x) return `${levels}<div class="card"><p>現在沒有適合的雪道。纜車可能停了，或從這裡只能走更難的雪道過去。</p></div><div class="row"><button data-do="close" class="plain">返回</button><button data-do="near" class="main">最近的纜車</button></div>`
    const lift = x.guide.steps.filter((s) => s.k === 'lift')
    const how = lift.length ? `${lift[0].riding ? '坐到上面，' : ''}搭 ${lift.map((l) => l.name).join('，再搭 ')}` : '直接滑過去'
    return `${levels}<div class="card"><div class="on">${badge(x.run)}<div><b>${x.run.name}</b><span>${LEVEL[x.run.d]}，${far(x.len)}${x.done ? '，今天滑過了' : ''}</span></div><em>${idea + 1}/${ideas.length}</em></div><p>${how}，約 ${mins(x.guide.sec * 1000)}到。</p></div>
      <div class="row"><button data-do="next" class="plain">${ideas.length > 1 ? '換一條' : '返回'}</button><button data-do="take" class="main">帶我去</button></div><p class="hint">App 不知道今天哪條沒開，以現場繩索和路標為準。</p>`
  }

  function paint(force) {
    const w = where()
    if ($('.where').innerHTML !== w) $('.where').innerHTML = w
    $('.demo').hidden = !e.demo
    const html = sheet()
    if (force || html !== shown) { shown = html; $('.sheet').innerHTML = html }
    const guide = pane === 'pick' && ideas[idea] ? ideas[idea].guide : e.guide
    const trail = e.day.pts.length > 1 ? e.day.pts : null
    view.set({ here: e.at && e.at.way ? { x: e.day.pts[e.day.pts.length - 1].x, y: e.day.pts[e.day.pts.length - 1].y, heading: e.at.heading, acc: e.at.acc } : null, guide, trail, pick: pane === 'run' ? picked : 0 })
  }
  const showWay = () => { const g = pane === 'pick' && ideas[idea] ? ideas[idea].guide : e.guide; if (g && g.ok) view.fitGuide(g) }
  function refresh() { ideas = e.ideas(); idea = 0 }

  root.addEventListener('click', async (ev) => {
    const b = ev.target.closest('button')
    if (!b) return
    const d = b.dataset
    if (d.do === 'me') { if (!view.follow()) { const s = phone.state(); if (!s.location) phone.askLocation(); else if (!s.gps) phone.openGps() } }
    if (d.do === 'all') view.whole()
    if (d.do === 'pick') { pane = 'pick'; refresh(); paint(true); showWay() }
    if (d.do === 'next') { if (ideas.length > 1) { idea = (idea + 1) % ideas.length; paint(true); showWay() } else { pane = ''; paint(true) } }
    if (d.do === 'take') { const x = ideas[idea]; pane = ''; e.go({ run: x.run.no }); paint(true); view.follow() }
    if (d.do === 'near') { pane = ''; e.go({ nearest: true }); paint(true); showWay() }
    if (d.do === 'home') { pane = ''; e.go({ place: e.place() }); paint(true); showWay() }
    if (d.do === 'drop') { e.go(null); paint(true) }
    if (d.do === 'close') { pane = ''; picked = 0; paint(true) }
    if (d.run) { pane = ''; e.go({ run: Number(d.run) }); paint(true); showWay() }
    if (d.level) { save({ level: Number(d.level) }); refresh(); paint(true); showWay() }
    if (d.do === 'demo') { e.startDemo(); setTimeout(() => view.follow(), 50) }
    if (d.do === 'enddemo') { e.stopDemo(); view.whole() }
    if (d.do === 'start') { e.start(); paint(true) }
    if (d.do === 'stop' && await ask('結束今天的紀錄？', '結束後會停止定位，紀錄會存在手機裡。', '結束')) { const day = e.stop(); open('records', { day }) }
  })
  view.ask()
  paint(true)
  const fitter = new ResizeObserver(() => view.ask())
  fitter.observe($('.map'))
  return { paint, view, close() { fitter.disconnect() }, pane: (p) => { pane = p; refresh(); paint(true); showWay() }, back() { if (pane) { pane = ''; picked = 0; paint(true); return true } return false } }
}
