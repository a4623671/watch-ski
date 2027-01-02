// The lesson page: the rider in 3D on top, the explanation below it. Every lesson uses it.
import { createStage } from './stage.js'
import { LESSONS, SOURCES, COURSES } from './lessons.js'
import { spotOn } from './motion.js'
import { BOARD, SKI, vec } from './body.js'

const { add, sum, mix } = vec
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const VIEWS = [['side', '側面'], ['back', '山上'], ['front', '山下'], ['top', '上面']]
const SPEEDS = [[1, '正常'], [0.5, '慢'], [0.25, '很慢']]
const icon = { play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z"/></svg>', pause: '<svg viewBox="0 0 24 24"><path d="M6 4.5h4.5v15H6zM13.5 4.5H18v15h-4.5z"/></svg>' }
const SOLE = 'M-13 -24C-13 -37 -6 -41 1 -41C9 -41 14 -34 13 -22C12 -11 9 -6 9 2C9 10 12 16 11 25C10 34 5 38 -1 38C-8 38 -12 33 -12 25C-12 14 -13 -12 -13 -24Z'
const TINT = ['#f6c6cf', '#bfe6cd', '#c8dbff']
const bands = (z) => { const all = z.reduce((a, [w]) => a + w, 0); let at = 0; return `linear-gradient(90deg,${z.map(([w, , c], i) => { const a = at; at += w; return `${c || TINT[i]} ${((a / all) * 100).toFixed(1)}% ${((at / all) * 100).toFixed(1)}%` }).join(',')})` }
const from = (ph, i) => (i ? ph[i - 1].to : 0)

const page = (l, kind, no) => `
<header class="bar"><button class="back" data-do="back" aria-label="返回"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
  <div><h1>${l.name}</h1><p>${kind === 'board' ? '單板' : '雙板'}第 ${no} 課${l.alias ? `・${l.alias}` : ''}</p></div></header>
<div class="stage">
  <canvas aria-label="可以用手指轉動的 3D 示範"></canvas>
  <svg class="leads" aria-hidden="true"></svg>
  <div class="tags" aria-hidden="true"></div>
  <div class="views" role="group" aria-label="從哪裡看">${VIEWS.map(([k, n]) => `<button data-view="${k}">${n}</button>`).join('')}</div>
  <figure class="soles" aria-hidden="true"><svg viewBox="0 0 92 96"><defs>${[0, 1].map((i) => `<linearGradient id="sole${i}" x1="0" y1="1" x2="0" y2="0"><stop offset=".08" data-heel stop-color="#ff5a1f"/><stop offset=".92" data-toe stop-color="#ff5a1f"/></linearGradient>`).join('')}</defs>
    ${[0, 1].map((i) => `<g transform="translate(${i ? 68 : 24} 50) rotate(${kind === 'ski' ? 0 : i ? 9 : -7})"><path d="${SOLE}" fill="#fff"/><path d="${SOLE}" fill="url(#sole${i})" stroke="#16233f" stroke-width="1.6"/></g>`).join('')}</svg><figcaption>腳底出力</figcaption></figure>
  <div class="alert" hidden><strong></strong><span></span><button data-do="again">再試一次</button></div>
</div>
<div class="modes" role="tablist"><button data-mode="show" role="tab">看動作</button>${l.trial ? '<button data-mode="try" role="tab">自己試</button>' : ''}<button data-mode="wrong" role="tab">常見錯誤</button></div>
<section class="panel" data-for="show">
  ${l.acts.length > 1 ? `<div class="picks acts">${l.acts.map((a, i) => `<button data-act="${i}">${a.name}</button>`).join('')}</div>` : ''}
  <div class="say"><strong></strong><span></span></div>
  <div class="track"></div>
  <div class="keys"><button class="play" data-do="play" aria-label="播放或暫停">${icon.pause}</button><div class="speeds" role="group" aria-label="速度">${SPEEDS.map(([k, n]) => `<button data-speed="${k}">${n}</button>`).join('')}</div></div>
</section>
${l.trial ? `<section class="panel" data-for="try" hidden>
  <div class="say"><strong>${l.trial.text.title}</strong><span class="read"></span></div>
  <label class="pedal" style="--zones:${bands(l.trial.zones)}"><input type="range" min="${l.trial.min || 0}" max="${l.trial.max}" step="0.2" value="${l.trial.start}" aria-label="${l.trial.text.title}"><div class="zones">${l.trial.zones.map(([w, n]) => `<span style="flex:${w}">${n}</span>`).join('')}</div><div class="ends"><span>${l.trial.ends[0]}</span><span>${l.trial.ends[1]}</span></div></label>
</section>` : ''}
<section class="panel" data-for="wrong" hidden>
  <div class="picks">${l.wrongs.map((w, i) => `<button data-wrong="${i}">${w.name}</button>`).join('')}</div>
  <div class="say bad"><strong></strong><span></span></div>
</section>
<div class="feet" role="group" aria-label="哪隻腳在前">${kind === 'board' ? '<span>站法</span><button data-front="left">左腳在前</button><button data-front="right">右腳在前</button>' : ''}<button data-do="marks" class="marks">發力標示</button></div>
<article class="text">
  <p class="aim">${l.aim}</p>
  <div class="rule">${l.key.map((k) => `<b>${k}</b>`).join('')}</div>
  <h2>每一刻怎麼發力</h2>
  ${l.acts.map((a, k) => `${l.acts.length > 1 ? `<h3>${a.name}</h3>` : ''}<ol class="moments">${a.phases.map((m, i) => `<li><button data-jump="${i}" data-in="${k}"><b>${i + 1}</b><span>${m.name}</span></button><p><em class="f">發力</em>${m.force}</p><p><em class="w">重心</em>${m.weight}</p></li>`).join('')}</ol>`).join('')}
  ${(l.more || []).map(([h, list]) => `<h2>${h}</h2><dl class="safe">${list.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>`).join('')}
  <h2>練習</h2>
  <ol class="drills">${l.drills.map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join('')}</ol>
  <h2>${l.next}</h2>
  <ul class="ready">${l.ready.map((r) => `<li>${r}</li>`).join('')}</ul>
  <h2>在 Tomamu 去哪裡練</h2>
  <div class="place"><i class="run d${l.place.level || 2}">${l.place.no}</i><div><b>${l.place.name}</b><p>${l.place.why}</p><p>${l.place.but}</p></div></div>
  <h2>${l.safeTitle || '滑之前先記得'}</h2>
  <dl class="safe">${l.safe.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>
  <p class="small">這裡只幫你先看懂動作，不能代替現場的教練。第一次滑，建議先上一堂課。${l.note || ''}</p>
  <details class="small"><summary>參考資料</summary><ul>${SOURCES.map(([a, b]) => `<li>${a}（${b}）</li>`).join('')}</ul><p>文字、圖和動畫都是為這個 App 重新做的。</p></details>
</article>`

export function mountLesson(root, { id = 'heel', prefs, save, leave, still = false }) {
  const l = LESSONS[id] || LESSONS.heel
  const kind = COURSES.ski.some((c) => c.id === l.id) ? 'ski' : 'board'
  root.innerHTML = page(l, kind, COURSES[kind].findIndex((c) => c.id === l.id) + 1)
  root.className = 'screen lesson'
  root.scrollTop = 0
  const $ = (q) => root.querySelector(q)
  const all = (q) => [...root.querySelectorAll(q)]
  const canvas = $('canvas')
  const stage = createStage(canvas)
  const s = { mode: 'show', act: 0, t: 0, laps: 0, rest: 0, on: true, speed: 1, view: l.acts[0].view || 'side', marks: true, wrong: 0, front: kind === 'ski' ? 'left' : prefs.front || 'left', phase: -1 }
  const act = () => l.acts[s.act]
  const trial = l.trial
  if (trial) trial.reset()

  // ---- the three ways to move the rider
  function show(dt) {
    const a = act()
    if (s.on) {
      if (s.rest > 0) { s.rest -= dt; if (s.rest <= 0) { s.t = 0; s.laps = 0 } } else {
        s.t += dt * s.speed
        if (s.t >= a.len) { if (a.cut) { s.t = a.len; s.rest = 1.4 } else { s.t -= a.len; s.laps++ } }
      }
    }
    const r = a.at(s.t, s.laps)
    const i = r.near.phase
    const ph = a.phases
    if (i !== s.phase) { s.phase = i; $('[data-for=show] .say strong').textContent = ph[i].say; $('[data-for=show] .say span').textContent = ph[i].more; all('[data-phase]').forEach((b, k) => b.classList.toggle('now', k === i)) }
    all('[data-phase] i').forEach((b, k) => { b.style.transform = `scaleX(${clamp((s.t - from(ph, k)) / (ph[k].to - from(ph, k)), 0, 1).toFixed(3)})` })
    return r
  }
  function attempt(dt) {
    const r = trial.step(dt, Number($('.pedal input').value))
    if (r.alert) { alertUp(...r.alert); if (navigator.vibrate) navigator.vibrate(60) }
    if (r.read) say(r.read)
    return r.frame
  }
  const bad = { t: 0, rest: 0 }
  function wrong(dt) { // each mistake plays, waits at the worst moment, starts again
    const a = l.wrongs[s.wrong].act
    bad.t += Math.min(dt, 0.05) * 0.8
    if (bad.t > a.len + 1.6) bad.t = 0
    return a.at(Math.min(bad.t, a.len - 1e-6), 0)
  }

  const say = (text) => { const e = $('.read'); if (e.textContent !== text) e.textContent = text }
  function alertUp(a, b) { const e = $('.alert'); e.hidden = false; e.querySelector('strong').textContent = a; e.querySelector('span').textContent = b }

  // ---- words beside the rider, with a line to the spot they speak of
  const near = () => (stage.near > 0 ? 1 : 0)
  function point(p, at, r) {
    if (typeof at !== 'string') return at
    const f = p.frame
    const i = near()
    if (at === 'weight') return p.com
    if (at === 'eyes') return sum([p.head, 1], [p.face.f, 0.14])
    if (at === 'hips') return sum([p.hips, 1], [p.pelvis.f, -0.1])
    if (at === 'knee') return p.knees[i]
    if (at === 'hand') return p.hands[i]
    if (at === 'handBack') return p.hands[1]
    if (at === 'handFront') return p.hands[0]
    if (at === 'chest') return sum([p.neck, 1], [p.upT, -0.12], [p.fwd, 0.1])
    if (at === 'front') return p.feet[0].p
    if (at === 'back') return p.feet[1].p
    if (at === 'kneeFront') return p.knees[0]
    if (at === 'kneeBack') return p.knees[1]
    if (at === 'shin') return mix(p.feet[i].p, p.knees[i], 0.45)
    if (at === 'brake') { const a = (r.arrows || []).find((q) => q.name === 'brake'); return a ? mix(a.from, a.to, 0.35) : p.spot }
    if (p.kind === 'board') {
      if (at === 'heel' || at === 'toe') return sum([spotOn(p, i, at), 1], [f.up, 0.06])
      if (at === 'heelEdge' || at === 'toeEdge') return sum([f.mid, 1], [f.along, i ? -0.5 : 0.5], [f.across, (at === 'heelEdge' ? -1 : 1) * BOARD.half])
      if (at === 'nose' || at === 'tail') return sum([f.mid, 1], [f.along, (at === 'nose' ? 1 : -1) * BOARD.len * 0.46], [f.up, 0.05])
    } else {
      const k = { skiL: 0, skiR: 1, tailL: 0, tailR: 1, tipL: 0, tipR: 1, edgeL: 0, edgeR: 1 }[at]
      if (k !== undefined) return sum([p.skis[k].mid, 1], [p.skis[k].along, /^tail/.test(at) ? -SKI.len * 0.42 : /^tip/.test(at) ? SKI.len * 0.48 : 0.34], [p.skis[k].side, /^edge/.test(at) ? (k ? 1 : -1) * SKI.half : 0])
    }
    return p.spot
  }
  const pool = new Map()
  const inside = (b, c, m) => c.x > b.x - m && c.x < b.x + b.w + m && c.y > b.y - m && c.y < b.y + b.h + m
  const over = (a, b, m) => a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m
  function label(r, dt) {
    const words = r.words || []
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    const keep = new Set()
    const put = []
    if (s.marks) for (const [at, text, tone] of words) {
      const q = stage.onPage(point(r.p, at, r))
      if (q.y < -30 || q.y > h + 30 || q.x < -30 || q.x > w + 30) continue
      const key = `${typeof at === 'string' ? at : 'p'}|${text}|${tone}`
      if (keep.has(key)) continue
      keep.add(key)
      if (!pool.has(key)) { const e = document.createElement('span'); e.textContent = text; e.className = tone; $('.tags').append(e); pool.set(key, { e, w: e.offsetWidth, h: e.offsetHeight }) }
      put.push({ o: pool.get(key), q, tone })
    }
    for (const [k, o] of pool) if (!keep.has(k)) { o.e.remove(); pool.delete(k) }
    const busy = stage.busy()
    const rects = [boxOf('.views'), boxOf('.soles')]
    for (const { o, q } of put) { // the best free place at the left or right side, as near as it can be
      let best = null
      for (const side of [0, 1]) for (let y = 10; y < h - o.h - 8; y += 9) {
        const b = { x: side ? w - 12 - o.w : 12, y, w: o.w, h: o.h }
        if (rects.some((k) => over(b, k, 6))) continue
        let c = Math.abs(y + o.h / 2 - q.y) + Math.abs((side ? b.x : b.x + b.w) - q.x) * 0.55
        for (const k of busy) { const t = k.hard ? k.r : 12; if (inside(b, k, t)) c += k.hard ? 900 : 130 }
        for (const p2 of put) if (p2.q !== q && inside(b, p2.q, 8)) c += 120
        if (o.b && (o.b.x !== b.x || Math.abs(o.b.y - y) > 1)) c += 34 + (o.b.x !== b.x ? 60 : 0) // stay where it is unless that is clearly worse
        if (!best || c < best.c) best = { c, b }
      }
      if (!best) { o.e.style.visibility = 'hidden'; o.off = true; continue }
      o.off = false
      o.e.style.visibility = ''
      o.b = best.b
      o.cost = best.c
      rects.push(best.b)
      if (!o.now || still || o.now.x !== o.b.x) o.now = { x: o.b.x, y: o.b.y }
      else o.now.y += (o.b.y - o.now.y) * (1 - Math.exp(-dt / 0.07))
    }
    let svg = ''
    for (const { o, q, tone } of put) {
      if (o.off) continue
      o.e.style.transform = `translate(${o.now.x}px,${o.now.y.toFixed(1)}px)`
      const x0 = q.x > o.now.x + o.w / 2 ? o.now.x + o.w : o.now.x
      svg += `<path class="${tone}" d="M${x0} ${(o.now.y + o.h / 2).toFixed(1)}L${q.x.toFixed(1)} ${q.y.toFixed(1)}"/><circle class="${tone}" cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="3.4"/>`
    }
    $('.leads').innerHTML = svg
  }
  function boxOf(q) { const e = $(q); return e.hidden ? { x: -9, y: -9, w: 0, h: 0 } : { x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight } }

  const stops = { heel: all('[data-heel]'), toe: all('[data-toe]') }
  function soles(r) { // seen from above: the left foot is on the left
    const flip = s.front === 'right'
    for (const i of [0, 1]) {
      const q = (r.soles || [])[flip ? 1 - i : i] || { heel: 0, toe: 0 }
      stops.heel[i].setAttribute('stop-opacity', (0.05 + q.heel * 0.95).toFixed(2))
      stops.toe[i].setAttribute('stop-opacity', (0.05 + q.toe * 0.95).toFixed(2))
      for (const k of ['heel', 'toe']) stops[k][i].setAttribute('stop-color', q.bad ? '#e01b3c' : '#ff5a1f')
    }
  }

  let last = 0
  let handle = 0
  let r = null
  function frame(now, forced) {
    handle = still ? 0 : requestAnimationFrame(frame)
    const dt = forced !== undefined ? forced : Math.min(0.1, (now - last) / 1000 || 0)
    last = now
    if (!forced && document.hidden) return
    r = s.mode === 'show' ? show(dt) : s.mode === 'try' ? attempt(dt) : wrong(dt)
    stage.marks(s.marks)
    stage.setPose(r.p, r)
    const go = s.mode === 'show' ? (s.on && s.rest <= 0 ? dt * s.speed : 0) : s.mode === 'wrong' && bad.t > l.wrongs[s.wrong].act.len ? 0 : dt
    stage.spray(go, r.p.frame, r.spray.lines, go ? r.vel : { x: 0, y: 0, z: 0 }, r.spray.bite)
    stage.draw(dt)
    soles(r)
    label(r, dt)
  }

  function paint() {
    all('[data-view]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === s.view))
    all('[data-speed]').forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.speed) === s.speed))
    all('[data-mode]').forEach((b) => b.setAttribute('aria-selected', b.dataset.mode === s.mode))
    all('[data-front]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.front === s.front))
    all('[data-wrong]').forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.wrong) === s.wrong))
    all('[data-act]').forEach((b) => b.setAttribute('aria-pressed', Number(b.dataset.act) === s.act))
    $('[data-do=marks]').setAttribute('aria-pressed', s.marks)
    all('.panel').forEach((p) => { p.hidden = p.dataset.for !== s.mode })
    $('.play').innerHTML = s.on ? icon.pause : icon.play
    $('.say.bad strong').textContent = l.wrongs[s.wrong].see
    $('.say.bad span').textContent = `改法：${l.wrongs[s.wrong].fix}`
    if (trial && trial.sideways) $('.pedal').classList.toggle('flip', s.front === 'right')
    const shown = s.mode === 'show' ? act() : s.mode === 'wrong' ? l.wrongs[s.wrong].act : {}
    $('.soles').hidden = Boolean(shown.noSoles)
  }
  function track() {
    const ph = act().phases
    $('.track').innerHTML = ph.map((p, i) => `<button data-phase="${i}" style="flex:${(p.to - from(ph, i)).toFixed(2)}"><i></i><b>${i + 1}<u> ${p.name}</u></b></button>`).join('')
    $('.track').classList.toggle('many', ph.length > 5)
    s.phase = -1
  }
  const look = (v, quick) => { s.view = v; stage.view(v, quick) }
  const scene = (a, quick) => { stage.frame(a.look || l.look || null); look(a.view || 'side', quick) }
  function pick(i) { s.act = i; s.t = 0; s.laps = 0; s.rest = 0; track(); scene(act()) }
  function mode(m) { const was = s.mode; s.mode = m; s.on = true; $('.alert').hidden = true; if (m === 'try') { trial.reset(); $('.pedal input').value = trial.start; scene(trial) } if (m === 'wrong') { bad.t = 0; scene(l.wrongs[s.wrong].act) } if (m === 'show' && was !== 'show') scene(act()); paint() }
  function jump(i, k = s.act) { if (k !== s.act) pick(k); s.t = from(act().phases, i) + 0.01; s.rest = 0; s.on = true; if (s.mode !== 'show') mode('show'); paint() }

  root.onclick = (e) => {
    const b = e.target.closest('button')
    if (!b) return
    const d = b.dataset
    if (d.do === 'back') leave()
    if (d.do === 'play') { s.on = !s.on; paint() }
    if (d.do === 'marks') { s.marks = !s.marks; paint() }
    if (d.do === 'again') mode('try')
    if (d.view) { look(d.view); paint() }
    if (d.speed) { s.speed = Number(d.speed); s.on = true; paint() }
    if (d.mode) mode(d.mode)
    if (d.act) { pick(Number(d.act)); s.on = true; paint() }
    if (d.phase) jump(Number(d.phase))
    if (d.jump) { jump(Number(d.jump), Number(d.in)); root.scrollTo({ top: 0, behavior: 'smooth' }) }
    if (d.wrong) { s.wrong = Number(d.wrong); bad.t = 0; scene(l.wrongs[s.wrong].act); paint() }
    if (d.front) { s.front = d.front; stage.mirror(d.front === 'right'); stage.view(s.view || 'side'); save({ front: d.front }); paint() }
  }
  stage.onTurn(() => { s.view = ''; paint() })
  stage.mirror(s.front === 'right')
  track()
  scene(act(), true)
  paint()
  if (!still) handle = requestAnimationFrame(frame)
  return {
    close() { cancelAnimationFrame(handle); stage.close(); root.onclick = null; root.innerHTML = '' },
    at(o, dt = 0) { // for pictures and tests
      if (o.act !== undefined && o.act !== s.act) pick(o.act)
      const { bad: b, want, ...rest } = o
      Object.assign(s, rest)
      if (o.mode || o.wrong !== undefined || o.act !== undefined) scene(s.mode === 'wrong' ? l.wrongs[s.wrong].act : s.mode === 'try' ? trial : act(), true)
      if (o.view) look(o.view, true)
      if (o.front) { stage.mirror(o.front === 'right'); stage.view(s.view || 'side', true) }
      if (b !== undefined) bad.t = b
      if (want !== undefined) $('.pedal input').value = want
      paint()
      frame(performance.now(), dt)
    },
    hidden() { // words that stand on an arrow
      const out = []
      const busy = stage.busy().filter((k) => k.hard)
      for (const [k, o] of pool) { if (o.off) out.push(`${k} (no room)`); else if (busy.some((c) => inside(o.b, c, c.r - 5))) out.push(k) }
      return out
    },
    lesson: l, stage, state: s, get r() { return r },
  }
}
