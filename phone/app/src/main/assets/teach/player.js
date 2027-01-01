// The lesson page: the rider in 3D on top, the explanation below it.
import { createStage } from './stage.js'
import { PHASES, LENGTH, STAND, FLAT, timeline, bodyFor, keeper, feel, sink } from './heel.js'
import { pose, pull, SLOPE, RAD } from './body.js'
import { HEEL, SOURCES } from './lessons.js'

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const ease = (t) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u) }
const VIEWS = [['side', '側面'], ['back', '背後'], ['front', '正面'], ['top', '上面']]
const SPEEDS = [[1, '正常'], [0.5, '慢'], [0.25, '很慢']]
const icon = { play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z"/></svg>', pause: '<svg viewBox="0 0 24 24"><path d="M6 4.5h4.5v15H6zM13.5 4.5H18v15h-4.5z"/></svg>' }

const page = (l) => `
<header class="bar"><button class="back" data-do="back" aria-label="返回"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
  <div><h1>${l.name}</h1><p>單板第 3 課・${l.alias}</p></div></header>
<div class="stage">
  <canvas aria-label="可以用手指轉動的 3D 示範"></canvas>
  <svg class="leads" aria-hidden="true"></svg>
  <div class="tags" aria-hidden="true"></div>
  <div class="views" role="group" aria-label="角度">${VIEWS.map(([k, n]) => `<button data-view="${k}">${n}</button>`).join('')}</div>
  <figure class="soles" aria-hidden="true"><svg viewBox="0 0 92 96"><defs>${[0, 1].map((i) => `<linearGradient id="sole${i}" x1="0" y1="1" x2="0" y2="0"><stop offset=".08" data-heel stop-color="#ff5a1f"/><stop offset=".92" data-toe stop-color="#ff5a1f"/></linearGradient>`).join('')}</defs>
    ${[0, 1].map((i) => `<g transform="translate(${i ? 68 : 24} 50) rotate(${i ? 9 : -7})"><path d="M-13 -24C-13 -37 -6 -41 1 -41C9 -41 14 -34 13 -22C12 -11 9 -6 9 2C9 10 12 16 11 25C10 34 5 38 -1 38C-8 38 -12 33 -12 25C-12 14 -13 -12 -13 -24Z" fill="#fff"/><path d="M-13 -24C-13 -37 -6 -41 1 -41C9 -41 14 -34 13 -22C12 -11 9 -6 9 2C9 10 12 16 11 25C10 34 5 38 -1 38C-8 38 -12 33 -12 25C-12 14 -13 -12 -13 -24Z" fill="url(#sole${i})" stroke="#16233f" stroke-width="1.6"/></g>`).join('')}</svg><figcaption>腳底出力</figcaption></figure>
  <div class="alert" hidden><strong></strong><span></span><button data-do="again">再試一次</button></div>
</div>
<div class="modes" role="tablist"><button data-mode="show" role="tab">看動作</button><button data-mode="try" role="tab">自己試</button><button data-mode="wrong" role="tab">常見錯誤</button></div>
<section class="panel" data-for="show">
  <div class="say"><strong></strong><span></span></div>
  <div class="track">${PHASES.map((p, i) => `<button data-phase="${i}" style="flex:${(p.to - p.from).toFixed(2)}"><i></i><b>${i + 1} ${p.name}</b></button>`).join('')}</div>
  <div class="keys"><button class="play" data-do="play" aria-label="播放或暫停">${icon.pause}</button><div class="speeds" role="group" aria-label="速度">${SPEEDS.map(([k, n]) => `<button data-speed="${k}">${n}</button>`).join('')}</div></div>
</section>
<section class="panel" data-for="try" hidden>
  <div class="say"><strong>拖動腳尖，讓板子滑 3 公尺再停住</strong><span class="read"></span></div>
  <label class="pedal"><input type="range" min="0" max="26" step="0.2" value="${STAND}" aria-label="腳尖高度"><div class="zones"><span style="flex:3">太平</span><span style="flex:8">滑</span><span style="flex:15">慢、停</span></div><div class="ends"><span>腳尖放低</span><span>腳尖抬高</span></div></label>
</section>
<section class="panel" data-for="wrong" hidden>
  <div class="picks">${l.wrongs.map((w, i) => `<button data-wrong="${i}">${w.name}</button>`).join('')}</div>
  <div class="say bad"><strong></strong><span></span></div>
</section>
<div class="feet" role="group" aria-label="哪隻腳在前"><span>站法</span><button data-front="left">左腳在前</button><button data-front="right">右腳在前</button><button data-do="marks" class="marks">發力標示</button></div>
<article class="text">
  <p class="aim">${l.aim}</p>
  <div class="rule">${l.key.map((k) => `<b>${k}</b>`).join('')}</div>
  <h2>每一刻怎麼發力</h2>
  <ol class="moments">${l.moments.map((m) => `<li><button data-jump="${m.phase}"><b>${m.phase + 1}</b><span>${PHASES[m.phase].name}</span></button><p><em class="f">發力</em>${m.force}</p><p><em class="w">重心</em>${m.weight}</p></li>`).join('')}</ol>
  <h2>練習</h2>
  <ol class="drills">${l.drills.map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join('')}</ol>
  <h2>做到這些，就可以學前刃</h2>
  <ul class="ready">${l.ready.map((r) => `<li>${r}</li>`).join('')}</ul>
  <h2>在 Tomamu 去哪裡練</h2>
  <div class="place"><i class="run d2">${l.place.no}</i><div><b>${l.place.name}</b><p>${l.place.why}</p><p>${l.place.but}</p></div></div>
  <h2>先學會這些再滑</h2>
  <dl class="safe">${l.safe.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>
  <p class="small">這裡只幫你先看懂動作，不能代替現場的教練。第一次滑，建議先上一堂課。動畫的坡是 14 度，比初學雪道陡，動作才看得清楚。</p>
  <details class="small"><summary>參考資料</summary><ul>${SOURCES.map(([a, b]) => `<li>${a}（${b}）</li>`).join('')}</ul><p>文字、圖和動畫都是為這個 App 重新做的。</p></details>
</article>`

export function mountLesson(root, { prefs, save, leave, still = false }) {
  const l = HEEL
  root.innerHTML = page(l)
  root.className = 'screen lesson'
  const $ = (q) => root.querySelector(q)
  const all = (q) => [...root.querySelectorAll(q)]
  const canvas = $('canvas')
  const stage = createStage(canvas)
  const line = timeline()
  const body = keeper((t) => { const u = t % LENGTH; return bodyFor(line.edge(u), line.acc(u), line.low(u)) })
  const s = { mode: 'show', t: 0, laps: 0, on: true, speed: 1, view: 'side', marks: true, wrong: 0, front: prefs.front || 'left', phase: -1 }
  const live = {}
  const wake = () => Object.assign(live, { edge: STAND, want: STAND, v: 0, x: 0, acc: 0, low: 0, caught: 0, done: false, t: 0 })
  wake()

  // ---- the three ways to move the rider
  function show(dt) {
    if (s.on) { s.t += dt * s.speed; if (s.t >= LENGTH) { s.t -= LENGTH; s.laps++ } }
    const t = s.t
    const edge = line.edge(t)
    const v = line.v(t)
    const f = feel(edge, line.acc(t))
    const i = Math.max(0, PHASES.findIndex((p) => t < p.to))
    if (i !== s.phase) { s.phase = i; $('[data-for=show] .say strong').textContent = PHASES[i].say; $('[data-for=show] .say span').textContent = PHASES[i].more; all('[data-phase]').forEach((b, k) => b.classList.toggle('now', k === i)) }
    all('[data-phase] i').forEach((b, k) => { b.style.transform = `scaleX(${clamp((t - PHASES[k].from) / (PHASES[k].to - PHASES[k].from), 0, 1).toFixed(3)})` })
    const words = [[['weight', '重心在後刃上方', 'w'], ['heel', '腳跟踩住', 'f'], ['toes', '腳尖抬起', 't']], [['weight', '重心跟著往前移一點', 'w'], ['toes', '腳尖慢慢放低', 't']], [['weight', '重心回到後刃上方', 'w'], ['heel', '兩腳一樣重', 'f']], [['weight', '往後、往下坐', 'w'], ['brake', '雪把你往上坡推', 'f'], ['toes', '腳尖抬起', 't']]][i]
    if (i === 3 && v === 0) words.splice(0, 3, ['weight', '停住了，慢慢站回來', 'w'], ['heel', '腳跟踩住', 'f'], ['toes', '腳尖抬起', 't'])
    return { p: body(t), v, dist: s.laps * line.total + line.x(t), drift: 0, edge, f, words, trail: 1.2 + line.x(t), sides: [0.5, 0.5] }
  }

  function attempt(dt) {
    const d = Math.min(dt, 0.05)
    if (!live.caught) {
      live.want = Number($('.pedal input').value)
      live.edge += clamp(live.want - live.edge, -42 * d, 42 * d)
      const a = pull(Math.max(live.edge, 0.5)) - live.v * 0.35
      const next = clamp(live.v + a * d, 0, 3.4)
      live.acc += ((next - live.v) / (d || 1) - live.acc) * (1 - Math.exp(-d / 0.16))
      live.v = next
      live.x += next * d
      live.low = sink(live.low, live.acc, d)
      if (live.edge < FLAT && live.v > 0.25) { live.caught = 0.001; alertUp('前刃卡到雪了', '腳尖放得太低。下次只放低一點點，快了就抬起來。'); if (navigator.vibrate) navigator.vibrate(60) }
      if (live.x >= 3 && live.v === 0 && !live.done) { live.done = true; say(`停住了！滑了 ${live.x.toFixed(1)} 公尺，再試試看滑得更慢。`) } else if (!live.done) say(live.v > 1.9 ? '有點快了，腳尖抬高一點' : `時速 ${(live.v * 3.6).toFixed(1)} 公里，滑了 ${live.x.toFixed(1)} 公尺`)
    } else live.caught = Math.min(1, live.caught + d / 0.75)
    return caughtOr(live)
  }
  function caughtOr(q) {
    const k = ease(q.caught)
    const edge = q.edge - k * 5
    const p = q.caught ? pose({ theta: SLOPE, edge: edge * RAD, acc: 0, knee: 138 - k * 26, ankle: 16 + k * 30, arms: k * 0.9, free: { trunk: 10 + k * 48 } }) : bodyFor(edge, q.acc, q.low)
    return { p, v: q.caught ? 0 : q.v, dist: q.x, drift: 0, edge, f: feel(edge, q.acc), caught: q.caught > 0, trail: 1.2 + q.x, sides: [0.5, 0.5], words: q.caught ? [['toeEdge', '前刃卡住', 'x'], ['weight', '重心衝到板子前面', 'x']] : [['weight', '重心', 'w'], ['toes', q.edge > 14 ? '腳尖抬起：煞車' : q.edge < 9 ? '腳尖放低：加速' : '腳尖在中間：等速', 't']] }
  }

  const bad = { t: 0, x: 0, v: 0, drift: 0, edge: STAND, caught: 0, acc: 0, low: 0 }
  function wrong(dt) { // each mistake plays, waits at the worst moment, starts again
    bad.t += Math.min(dt, 0.05) * (s.on ? 0.8 : 0)
    const key = l.wrongs[s.wrong].key
    const T = 5.2
    if (bad.t > T) bad.t = 0
    const t = bad.t
    if (key === 'flat') {
      const edge = t < 0.6 ? STAND : STAND + (1 - STAND) * ease((t - 0.6) / 1.7)
      const caught = clamp((t - 2.25) / 0.75, 0, 1)
      const v = caught ? 0 : 1.1 * ease((t - 1.3) / 1)
      return { ...caughtOr({ edge, caught, x: 0.55 * ease((t - 1.3) / 1) ** 1.5, v, acc: caught ? 0 : 0.8 * ease((t - 1.2) / 0.8), low: 0 }), words: caught ? [['toeEdge', '前刃卡住', 'x'], ['weight', '重心衝到板子前面', 'x']] : [['toes', '腳尖一直往下放', 'x']] }
    }
    if (key === 'waist') {
      const k = ease((t - 0.3) / 1.1)
      const x = 0.75 * Math.max(0, t - 0.6)
      const p = pose({ theta: SLOPE, edge: 11 * RAD, acc: 0, knee: 125 + k * 33, ankle: 13 - k * 7, free: { trunk: 9 + k * 11 }, waist: k * 42, arms: 0.1 - k * 0.3, look: k * 0.5 })
      return { p, v: 0.75, dist: x, drift: 0, edge: 11, f: { ...feel(11, 0), heel: 0.6 }, trail: 1.5 + x, sides: [0.5, 0.5], words: [['eyes', '低頭看腳', 'x'], ['weight', '重心跑到腳尖那側', 'x'], ['knee', '膝蓋打直', 'x']] }
    }
    const k = ease((t - 0.5) / 2.2)
    const turn = k * 30 * RAD
    const v = 0.5 + k * 1.1
    const go = Math.max(0, t - 0.3) * 0.55 + k * k * 1.6
    const p = pose({ theta: SLOPE, edge: (10 - k * 3) * RAD, acc: 0, knee: 139, ankle: 15, trunk: 12, shift: k * 0.17, turn, arms: 0.1 })
    return { p, v, dist: go, drift: k * k * 1.1, edge: 8, f: { ...feel(8, 0), toes: 0 }, trail: 0.02, sides: [0.5 + k * 0.34, 0.5 - k * 0.34], words: [['weight', '重量跑到前腳', 'x'], ['nose', '這一頭往下掉', 'x']] }
  }

  const say = (text) => { const e = $('.read'); if (e.textContent !== text) e.textContent = text }
  function alertUp(a, b) { const e = $('.alert'); e.hidden = false; e.querySelector('strong').textContent = a; e.querySelector('span').textContent = b }

  // ---- words beside the rider, with a line to the spot they speak of
  const pool = new Map()
  function label(words) {
    const spots = stage.spots()
    const w = canvas.clientWidth
    const keep = new Set()
    const put = []
    if (s.marks) for (const [at, text, kind] of words) {
      const q = stage.onPage(spots[at])
      if (!q || q.y < -40 || q.y > canvas.clientHeight + 40) continue
      const key = `${at}|${text}|${kind}`
      keep.add(key)
      if (!pool.has(key)) { const e = document.createElement('span'); e.textContent = text; e.className = kind; $('.tags').append(e); pool.set(key, e) }
      put.push({ e: pool.get(key), q, kind, at })
    }
    for (const [k, e] of pool) if (!keep.has(k)) { e.remove(); pool.delete(k) }
    const mid = w / 2
    for (const side of [-1, 1]) { // the two edges of the picture each take their own words
      const mine = put.filter((o) => (o.side = o.side || sideOf(o, mid)) === side).sort((a, b) => a.q.y - b.q.y)
      let y = side < 0 ? 14 : 14
      const floor = side < 0 ? canvas.clientHeight - 150 : canvas.clientHeight - 44
      mine.forEach((o, i) => { o.y = clamp(Math.max(o.q.y - 16, y), 10, floor - (mine.length - 1 - i) * 40); y = o.y + 40 })
    }
    let svg = ''
    for (const o of put) {
      const wide = o.e.offsetWidth
      const x = o.side < 0 ? 12 : w - 12 - wide
      o.e.style.transform = `translate(${x}px,${o.y.toFixed(1)}px)`
      const from = o.side < 0 ? x + wide : x
      svg += `<path class="${o.kind}" d="M${from} ${(o.y + 15).toFixed(1)}L${o.q.x.toFixed(1)} ${o.q.y.toFixed(1)}"/><circle class="${o.kind}" cx="${o.q.x.toFixed(1)}" cy="${o.q.y.toFixed(1)}" r="3.4"/>`
    }
    $('.leads').innerHTML = svg
  }
  // the view buttons sit top right, the soles bottom left
  const sideOf = (o, mid) => (o.at === 'toes' || o.at === 'toeEdge' || o.at === 'nose' ? 1 : o.at === 'weight' || o.at === 'eyes' || o.at === 'hips' ? -1 : o.at === 'brake' ? -1 : o.at === 'knee' ? 1 : o.q.x < mid ? -1 : 1)

  const stops = { heel: all('[data-heel]'), toe: all('[data-toe]') }
  function soles(r) {
    const flip = s.front === 'right'
    for (const i of [0, 1]) { // seen from above, toes up the page: the left foot is on the left
      const k = r.sides[flip ? i : i] * 2
      const mirror = i // 0 = left foot
      const share = r.sides[(mirror === 0) === !flip ? 0 : 1] * 2
      const heel = clamp(r.caught ? 0.05 : r.f.heel * share, 0, 1)
      const toe = clamp(r.caught ? 1 : (1 - r.f.heel) * share * (k ? 1 : 1), 0, 1)
      stops.heel[i].setAttribute('stop-opacity', (0.06 + heel * 0.94).toFixed(2))
      stops.toe[i].setAttribute('stop-opacity', (0.06 + toe * 0.9).toFixed(2))
      stops.toe[i].setAttribute('stop-color', r.caught ? '#e01b3c' : '#ff5a1f')
    }
  }

  let last = 0
  let handle = 0
  let soft = 0
  function frame(now, forced) {
    handle = still ? 0 : requestAnimationFrame(frame)
    const dt = forced !== undefined ? forced : Math.min(0.1, (now - last) / 1000 || 0)
    last = now
    if (!forced && document.hidden) return
    const r = s.mode === 'show' ? show(dt) : s.mode === 'try' ? attempt(dt) : wrong(dt)
    stage.marks(s.marks)
    stage.setPose(r.p, { v: r.v, dist: r.dist, drift: r.drift, trail: r.trail, edgeDeg: r.edge, toeDir: r.f.toes, heelPush: r.f.heel, caught: r.caught, sides: r.sides })
    const go = s.mode === 'show' ? (s.on ? dt * s.speed : 0) : dt
    stage.spray(go, r.p.frame, r.v, clamp((r.edge - 8) / 10, 0.05, 1))
    stage.draw(dt)
    soles(r)
    label(r.words)
    soft = now
  }

  function paint() {
    all('[data-view]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === s.view))
    all('[data-speed]').forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.speed) === s.speed))
    all('[data-mode]').forEach((b) => b.setAttribute('aria-selected', b.dataset.mode === s.mode))
    all('[data-front]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.front === s.front))
    all('[data-wrong]').forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.wrong) === s.wrong))
    $('[data-do=marks]').setAttribute('aria-pressed', s.marks)
    all('.panel').forEach((p) => { p.hidden = p.dataset.for !== s.mode })
    $('.play').innerHTML = s.on ? icon.pause : icon.play
    $('.say.bad strong').textContent = l.wrongs[s.wrong].see
    $('.say.bad span').textContent = `改法：${l.wrongs[s.wrong].fix}`
  }
  function mode(m) { s.mode = m; s.on = true; $('.alert').hidden = true; if (m === 'try') { wake(); $('.pedal input').value = STAND } if (m === 'wrong') bad.t = 0; paint() }
  function jump(i) { s.t = PHASES[i].from + 0.01; s.on = true; if (s.mode !== 'show') mode('show'); paint() }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button')
    if (!b) return
    const d = b.dataset
    if (d.do === 'back') leave()
    if (d.do === 'play') { s.on = !s.on; paint() }
    if (d.do === 'marks') { s.marks = !s.marks; paint() }
    if (d.do === 'again') mode('try')
    if (d.view) { s.view = d.view; stage.view(d.view); paint() }
    if (d.speed) { s.speed = Number(d.speed); s.on = true; paint() }
    if (d.mode) mode(d.mode)
    if (d.phase) jump(Number(d.phase))
    if (d.jump) { jump(Number(d.jump)); root.scrollTo({ top: 0, behavior: 'smooth' }) }
    if (d.wrong) { s.wrong = Number(d.wrong); bad.t = 0; paint(); if (s.wrong === 2 && s.view === 'side') { s.view = 'front'; stage.view('front'); paint() } }
    if (d.front) { s.front = d.front; stage.mirror(d.front === 'right'); stage.view(s.view); save({ front: d.front }); paint() }
  })
  stage.onTurn(() => { s.view = ''; paint() })
  stage.mirror(s.front === 'right')
  stage.view('side', true)
  paint()
  if (!still) handle = requestAnimationFrame(frame)
  return {
    close() { cancelAnimationFrame(handle); stage.close(); root.innerHTML = '' },
    at(opts, dt = 0) { Object.assign(s, opts); if (opts.view) stage.view(opts.view, true); if (opts.front) stage.mirror(opts.front === 'right'); if (opts.bad !== undefined) bad.t = opts.bad; paint(); frame(performance.now(), dt) }, // for pictures and tests
    live, stage,
  }
}
