// The page on the mountain: map on top, one panel below it that always says what to do next.
import { createMapView } from '../ski/mapview.js'
import { map, LEVELS } from './engine.js'
import { chainOf, chainLen } from '../ski/route.js'
import { named } from '../ski/names.js'
import { phone } from './phone.js'
import { strip } from './share.js'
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
  let pane = '' // '', 'list', 'run'
  let ideas = []
  let show = 0 // the list: 0 = every level
  let maybe = [] // the runs under a finger
  let from = '' // where a picked run was picked
  let picked = 0
  let shown = ''
  const ph = phone.state()
  const gpsOff = ph.location && !ph.gps
  const view = createMapView($('canvas'), map, { onRun: (nos) => { from = ''; maybe = nos; picked = nos.length === 1 ? nos[0] : 0; pane = nos.length > 1 ? 'which' : nos.length ? 'run' : ''; paint(true) } })

  function where() {
    const at = e.at
    if (!e.demo && (!at || !at.way) && gpsOff) return '<b class="warn">手機的定位沒開</b><span>按右邊的準心就能打開</span>'
    if (!at || !at.way) return e.demo || e.on ? '<b>找衛星中</b><span>請站在空曠處</span>' : '<b>還沒有定位</b><span>在雪場打開，就會顯示你在哪條雪道</span>'
    if (at.state === 'off') return at.d > 600 ? '<b>你不在 Tomamu</b><span>可以先看地圖，或看一次示範</span>' : `<b class="warn">不在雪道上</b><span>離最近的雪道 ${far(at.d)}，請看現場路標</span>`
    if (at.way.k === 'lift') return `<b>${named(map.lifts[at.way.no])}</b><span>搭乘中，剩 ${far(at.way.len - at.s)}</span>`
    if (at.state === 'near' || at.rival) return `<b class="warn">位置不確定</b><span>${at.rival ? `可能是 ${at.way.no} 號或 ${at.rival.no || '旁邊的連絡道'}` : `可能在 ${at.way.no || '連絡道'} 附近`}，請看現場路標</span>`
    const run = map.run(at.way.no)
    return run ? `<div class="on">${badge(run)}<div><b>${named(run)}</b><span>${LEVEL[run.d]}，離底部 ${far(at.way.len - at.s)}</span></div></div>` : '<b>連絡道</b><span>往下接到雪道</span>'
  }

  const stat = (label, value, unit = '') => `<div><b>${value}<small>${unit}</small></b><span>${label}</span></div>`
  function sheet() {
    if (pane === 'list') return listSheet()
    if (pane === 'which') return `<div class="listhead"><b>哪一條？</b><button data-do="close" class="plain">關閉</button></div><div class="list"><ol>${maybe.map((no) => rowOf(map.run(no), lineOf(map.run(no)))).join('')}</ol></div>`
    if (pane === 'run' && picked) return runSheet()
    const s = e.sum
    const live = e.on || e.demo
    const top = live ? `<div class="stats">${stat('目前', kmh(e.day.speed), 'km/h')}${stat('最快', s ? kmh(s.top) : '–', 'km/h')}${stat('趟數', s ? s.runs : 0)}${stat('落差', s ? Math.round(s.drop) : 0, '公尺')}</div>` : ''
    let mid = ''
    if (e.note) mid = `<p class="note">${e.note}</p>`
    if (e.target) mid = guideCard()
    const ready = e.at && e.at.way && e.at.state !== 'off'
    const acts = e.target ? '<button data-do="drop" class="plain">停止帶路</button><button data-do="pick" class="main">換一條</button>' : `<button data-do="pick" class="main">選雪道</button><button data-do="home" class="plain" ${ready ? '' : 'disabled'}>回飯店</button>`
    const begin = live ? (e.demo ? '<button data-do="enddemo" class="end">結束示範</button>' : '<button data-do="stop" class="end">結束今天的紀錄</button>') : '<button data-do="start" class="go">開始紀錄</button>'
    const group = e.demo ? '' : strip(phone.share(), { live: Boolean(e.on), asked: prefs().asked === e.on })
    return `${top}${mid}${group}<div class="row">${acts}</div><div class="row">${begin}${live ? '' : '<button data-do="demo" class="plain thin">看示範</button>'}</div>${live ? '' : '<p class="hint">開始後可以關掉螢幕，手機放口袋就會記。</p>'}`
  }
  function guideCard() {
    const r = e.guide
    const t = e.target
    const title = t.run ? `${badge(map.run(t.run))}<b>${named(map.run(t.run))}</b>` : `<b>${t.nearest ? '最近的纜車' : `回 ${named(map.places[t.place])}`}</b>`
    if (!r || !r.ok) { const why = { closed: '要搭的纜車已經停了，請問雪場怎麼回去', noway: '從這裡過不去，換一條試試', off: '先回到雪道上，再帶你過去' }
      const wait = e.at && e.at.way && e.at.d > 600 ? '到雪場後就開始帶路' : '有定位後就開始帶路'; return `<div class="card way"><div class="on">${title}</div><p class="${r && !(r.why === 'off' && e.at.d > 600) ? 'warn' : ''}">${r && !(r.why === 'off' && e.at.d > 600) ? why[r.why] || '找不到路' : wait}</p></div>` }
    const a = r.steps[0]
    const b = r.steps[1]
    const name = (x) => (x.k === 'lift' ? named(map.lifts[x.no]) : x.no ? `${x.no} 號 ${named(map.run(x.no))}` : '連絡道')
    const next = r.begun ? `照這條滑，還有 ${far(a.len)}` : b ? `${far(a.len)}後${b.k === 'lift' ? '搭' : '轉進'} ${name(b)}` : `再 ${far(a.len)}就到`
    const late = r.left !== null && r.left < 45 ? `<p class="warn">要搭的纜車 ${Math.max(0, Math.floor(r.left))} 分後停</p>` : ''
    const hard = r.hardest > e.level() ? `<p class="warn">會經過${LEVEL[r.hardest]}雪道，比你選的${LEVEL[e.level()]}難</p>` : ''
    return `<div class="card way"><div class="on">${title}<em>${r.begun ? '' : `約 ${mins(r.sec * 1000)}`}</em></div><p class="next">${next}</p>${late}${hard}</div>`
  }
  const steps = (g) => { // how to get there, in a few words
    const lift = g.steps.filter((x) => x.k === 'lift')
    return lift.length ? `${lift[0].riding ? '坐到上面，' : ''}搭 ${lift.map((l) => named(map.lifts[l.no])).join('，再搭 ')}` : '直接滑過去'
  }
  const here = () => e.at && e.at.way && e.at.state !== 'off'
  function runSheet() { // one run, whether it came from the list or from a tap on the map
    const r = map.run(picked)
    const g = here() ? e.preview(picked) : null
    const over = r.d > e.level()
    const no = { closed: '要搭的纜車已經停了，今天去不了。', noway: '從這裡過不去。', off: '' }
    const how = g && g.ok ? `<p>${steps(g)}，<span class="nb">約 ${mins(g.sec * 1000)}到。</span></p>` : g ? `<p class="warn">${no[g.why] || ''}</p>` : ''
    return `<div class="card"><div class="on">${badge(r)}<div><b>${named(r)}</b><span>${LEVEL[r.d]}，${far(chainLen(chainOf(map, picked)))}${e.sum && e.sum.ran && e.sum.ran[picked] ? '，今天滑過' : ''}</span></div></div>${how}${over ? `<p class="warn">這條比你設定的${LEVEL[e.level()]}難，先確定你能在陡的地方停住。</p>` : ''}</div>
      <div class="row"><button data-do="${from === 'list' ? 'pick' : 'close'}" class="plain">${from === 'list' ? '回清單' : '關閉'}</button><button data-run="${picked}" class="main" ${g && !g.ok ? 'disabled' : ''}>帶我去</button></div><p class="hint">${here() ? 'App 不知道今天哪條沒開，以現場繩索和路標為準。' : '可以先選好，到雪場有定位後就開始帶路。'}</p>`
  }
  const rowOf = (r, text, tag = '') => `<li><button data-pick="${r.no}">${badge(r)}<div><b>${named(r)}</b><span>${text}</span></div>${tag}</button></li>`
  const lineOf = (r) => `${LEVEL[r.d]}，${far(chainLen(chainOf(map, r.no)))}${e.sum && e.sum.ran && e.sum.ran[r.no] ? '，今天滑過' : ''}`
  function listSheet() {
    const best = show && show > e.level() ? [] : ideas.filter((x) => !show || x.run.d === show || (show === 2 && x.run.d === 1))
    const runs = map.runs.filter((r) => !show || r.d === show || (show === 2 && r.d === 1))
    const group = (d) => runs.filter((r) => (d === 2 ? r.d <= 2 : r.d === d))
    return `<div class="listhead"><b>選一條雪道</b><button data-do="close" class="plain">關閉</button></div>
      <div class="levels" role="group" aria-label="顯示哪個難度">${[[0, '全部'], ...LEVELS.map((l) => [l, LEVEL[l]])].map(([l, t]) => `<button data-show="${l}" aria-pressed="${l === show}">${t}</button>`).join('')}</div>
      <div class="list">${best.length ? `<h3>離你近、適合${LEVEL[e.level()]}</h3><ol>${best.map((x) => rowOf(x.run, `${steps(x.guide)}，<i class="nb">約 ${mins(x.guide.sec * 1000)}到</i>`, '<em>推薦</em>')).join('')}</ol>` : ''}
      ${LEVELS.filter((d) => group(d).length).map((d) => `<h3 class="l${d}">${LEVEL[d]}</h3><ol>${group(d).map((r) => rowOf(r, lineOf(r))).join('')}</ol>`).join('')}
      ${here() ? '<button data-do="near" class="plain wide">只要找最近的纜車</button>' : ''}<p class="hint">也可以直接在地圖上點雪道。</p></div>`
  }

  function paint(force) {
    const w = where()
    if ($('.where').innerHTML !== w) $('.where').innerHTML = w
    $('.demo').hidden = !e.demo
    const html = sheet()
    if (force || html !== shown) { shown = html; $('.sheet').innerHTML = html }
    root.classList.toggle('listing', pane === 'list')
    const guide = pane === 'run' && here() ? e.preview(picked) : e.guide
    const trail = e.day.pts.length > 1 ? e.day.pts : null
    view.set({ here: e.at && e.at.way ? { x: e.day.pts[e.day.pts.length - 1].x, y: e.day.pts[e.day.pts.length - 1].y, heading: e.at.heading, acc: e.at.acc } : null, guide, trail, pick: pane === 'run' ? picked : e.target && e.target.run && !(e.guide && e.guide.ok) ? e.target.run : 0 })
  }
  const showWay = () => { if (e.guide && e.guide.ok) view.fitGuide(e.guide) }
  const showRun = (no) => { const p = chainOf(map, no).flatMap((w) => w.pts); setTimeout(() => view.fit([Math.min(...p.map((q) => q.x)), Math.min(...p.map((q) => q.y)), Math.max(...p.map((q) => q.x)), Math.max(...p.map((q) => q.y))], 60), 30) }
  function list() { pane = 'list'; picked = 0; ideas = e.ideas(); paint(true); const l = $('.list'); if (l) l.scrollTop = 0 }

  root.addEventListener('click', async (ev) => {
    const b = ev.target.closest('button')
    if (!b) return
    const d = b.dataset
    if (d.do === 'me') { if (!view.follow()) { const s = phone.state(); if (!s.location) phone.askLocation(); else if (!s.gps) phone.openGps() } }
    if (d.do === 'all') view.whole()
    if (d.do === 'pick') { if (pane !== 'run') show = 0; list() }
    if (d.show) { show = Number(d.show); paint(true); $('.list').scrollTop = 0 }
    if (d.pick) { picked = Number(d.pick); from = pane === 'list' ? 'list' : ''; pane = 'run'; paint(true); if (from) showRun(picked) }
    if (d.do === 'near') { pane = ''; e.go({ nearest: true }); paint(true); showWay() }
    if (d.do === 'home') { pane = ''; e.go({ place: e.place() }); paint(true); showWay() }
    if (d.do === 'drop') { e.go(null); paint(true) }
    if (d.do === 'close') { pane = ''; picked = 0; paint(true) }
    if (d.run) { pane = ''; picked = 0; e.go({ run: Number(d.run) }); paint(true); if (e.guide && e.guide.ok) showWay(); else showRun(Number(d.run)) }
    if (d.do === 'demo') { e.startDemo(); setTimeout(() => view.follow(), 50) }
    if (d.do === 'enddemo') { e.stopDemo(); view.whole() }
    if (d.do === 'start') { save({ asked: '' }); e.start(); paint(true) }
    if (d.do === 'shareon') { save({ asked: e.on }); phone.shareOn(); paint(true) }
    if (d.do === 'sharenot') { save({ asked: e.on }); paint(true) }
    if (d.do === 'shareoff') { phone.shareOff(); paint(true) }
    if (d.do === 'look') phone.openSite()
    if (d.do === 'noted') { phone.unlink(); setTimeout(() => paint(true), 200) }
    if (d.do === 'stop' && await ask('結束今天的紀錄？', `結束後會停止定位${phone.share().on ? '和分享' : ''}，紀錄會存在手機裡。`, '結束')) { const day = e.stop(); open('records', { day }) }
  })
  view.ask()
  paint(true)
  const fitter = new ResizeObserver(() => view.ask())
  fitter.observe($('.map'))
  return { paint, view, close() { fitter.disconnect() }, list, back() { if (pane === 'run' && from === 'list') { list(); return true } if (pane) { pane = ''; picked = 0; paint(true); return true } return false } }
}
