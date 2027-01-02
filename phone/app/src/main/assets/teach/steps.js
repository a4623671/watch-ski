// The lesson form with one thing per step: the movement stops by itself, one arrow, one sentence, both feet large.
import { createStage } from './stage.js'
import { spotOn } from './motion.js'
import { vec } from './body.js'
import { hookView, pressView, STEPS } from './feet.js'

const { sum } = vec
const VIEWS = [['toes', '斜前方'], ['front', '山下'], ['side', '側面'], ['back', '山上'], ['top', '上面']]
const SPEEDS = [[0.8, '正常'], [0.4, '慢'], [0.2, '很慢']]
const HOME = { yaw: 0.66, pitch: 0.1 } // the small window: from the front, a little towards the nose
const GLOW = { now: 0x0b8a4a, bad: 0xc9173a }
const LR = { left: ['左腳', '右腳'], right: ['右腳', '左腳'] } // front foot, back foot

const page = (l) => {
  const ph = l.act.phases
  return `
<header class="bar"><button class="back" data-do="back" aria-label="返回"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
  <div><h1>${l.name}</h1><p>單板・${l.alias}</p></div></header>
<div class="stage low"><canvas aria-label="可以用手指轉動的 3D 示範"></canvas><div class="tags" aria-hidden="true"></div><figure class="path" aria-hidden="true"></figure><div class="close" role="img" aria-label="兩隻腳的 3D 特寫，可以拖著轉，點兩下回到正面"><b></b><b></b><em>拖著轉</em></div></div>
<div class="names" style="--n:${ph.length}">${ph.map((p, i) => `<button data-step="${i}"><b>${i + 1}</b><span>${p.name}</span></button>`).join('')}</div>
<p class="one" aria-live="polite"></p>
<section class="both"><div class="pair"></div><p class="key"></p>
  <div class="swap" role="group" aria-label="腳的圖"><button data-foot="hook">踩鉤圖</button><button data-foot="press">壓力圖</button></div></section>
<div class="go"><button class="plain" data-do="again">再看一次</button><button class="main" data-do="next"></button></div>
<article class="text">
  <p class="aim">${l.what}</p>
  <h2>先在家試</h2><p>${l.home.ask}</p>
  <ol class="home">${l.home.steps.map(([a, f]) => `<li><div>${f.map((k) => hookView({ tilt: k }, { shoe: 'foot' })).reverse().join('')}</div><b>${a}</b></li>`).join('')}</ol><p class="small">圖的左邊是後腳，右邊是前腳。${l.home.end}</p>
  <h2>${l.wrong.name}</h2><p>${l.wrong.see}${l.wrong.fix}</p><button class="plain wide" data-do="wrong">看這個錯誤</button>
  <h2>在雪上第一次做</h2><ol class="drills">${l.snow.map((a) => `<li><span>${a}</span></li>`).join('')}</ol>
  <details class="deep"><summary>詳細</summary>
    <h3>哪隻腳在前</h3><div class="picks" role="group"><button data-front="left">左腳在前</button><button data-front="right">右腳在前</button></div>
    <h3>從哪裡看</h3><div class="picks" role="group">${VIEWS.map(([k, n]) => `<button data-view="${k}">${n}</button>`).join('')}</div>
    <h3>速度</h3><div class="picks" role="group">${SPEEDS.map(([k, n]) => `<button data-speed="${k}">${n}</button>`).join('')}</div>
    <p class="small">板子在兩腳中間扭的幅度，還有腳尖抬的高度，都畫得比實際大一點，比較看得清楚。</p>
    ${l.more.map(([n, force, weight, eyes], i) => `<h3>${i + 1}. ${n}</h3><dl class="safe"><dt>發力</dt><dd>${force}</dd><dt>重心</dt><dd>${weight}</dd><dt>眼睛</dt><dd>${eyes}</dd></dl>`).join('')}
  </details>
  <p class="small">這裡只幫你先看懂動作，不能代替現場的教練。第一次滑，建議先上一堂課。</p>
</article>`
}

export function mountSteps(root, { lesson: l, prefs, save, leave, still = false }) {
  root.innerHTML = page(l)
  root.className = 'screen lesson steps'
  root.scrollTop = 0
  const $ = (q) => root.querySelector(q)
  const all = (q) => [...root.querySelectorAll(q)]
  const canvas = $('canvas')
  const stage = createStage(canvas)
  const small = $('.close')
  const eye = Object.assign(stage.near2, { el: small, far: 1.62, up: -0.03 }, HOME)
  const ph = l.act.phases
  const s = { i: 0, t: 0, run: true, on: true, wrong: false, speed: 0.8, view: l.act.view, front: prefs.front || 'left', foot: prefs.foot || 'hook', shift: 52 }
  const from = (i) => (i ? ph[i - 1].to : 0)
  const act = () => (s.wrong ? l.wrong.act : l.act)
  const stop = () => (s.wrong ? act().len : s.all ? l.act.len : ph[s.i].to) - 1e-4

  // ---- the way seen from above: what gives the turn its name
  const way = Array.from({ length: 45 }, (_, k) => { const t = (k / 44) * l.act.len; return [l.act.line.x(t), l.act.line.s(t)] })
  function path() {
    const m = s.front === 'right' ? -1 : 1
    const xs = way.map((q) => q[0] * m)
    const x0 = (Math.min(...xs) + Math.max(...xs)) / 2
    const k = 62 / Math.max(...way.map((q) => q[1]))
    const at = (q) => `${(36 + (q[0] * m - x0) * k).toFixed(1)} ${(8 + q[1] * k).toFixed(1)}`
    const done = way.filter((_, n) => (n / 44) * l.act.len <= s.t + 0.01)
    $('.path').hidden = s.wrong
    $('.path').innerHTML = `<svg viewBox="0 0 72 80"><path d="M${way.map(at).join('L')}" stroke="#b9c8dc" stroke-width="5"/><path d="M${done.map(at).join('L')}" stroke="#1f6bff" stroke-width="5"/><circle cx="${at(done[done.length - 1]).split(' ')[0]}" cy="${at(done[done.length - 1]).split(' ')[1]}" r="6" fill="#1f6bff" stroke="#fff" stroke-width="2"/></svg><figcaption>從上面看</figcaption>`
  }

  // ---- both feet, in the order in which the rider shows them
  // ---- the small window: drag to turn it, two taps to come back
  const flip = () => (s.front === 'right' ? -1 : 1)
  let held = null
  let tapped = 0
  small.onpointerdown = (e) => { held = { x: e.clientX, y: e.clientY, far: 0 }; s.home = false; small.setPointerCapture(e.pointerId); e.preventDefault() }
  small.onpointermove = (e) => {
    if (!held) return
    const dx = e.clientX - held.x
    const dy = e.clientY - held.y
    Object.assign(held, { x: e.clientX, y: e.clientY, far: held.far + Math.abs(dx) + Math.abs(dy) })
    eye.yaw -= dx * 0.016 * flip()
    eye.pitch = Math.max(0.02, Math.min(0.8, eye.pitch + dy * 0.012))
    if (held.far > 12) small.classList.add('known')
  }
  small.onpointerup = small.onpointercancel = (e) => {
    const still2 = held && held.far < 8
    held = null
    if (!still2) return
    if (e.timeStamp - tapped < 350) { s.home = true; eye.yaw = Math.atan2(Math.sin(eye.yaw), Math.cos(eye.yaw)); tapped = 0 } else tapped = e.timeStamp
  }
  const names = [...small.querySelectorAll('b')]
  function close(dt) {
    if (s.home) {
      const k = 1 - Math.exp(-dt / 0.09)
      eye.yaw += (HOME.yaw - eye.yaw) * k
      eye.pitch += (HOME.pitch - eye.pitch) * k
      if (Math.abs(eye.yaw - HOME.yaw) + Math.abs(eye.pitch - HOME.pitch) < 0.003) { Object.assign(eye, HOME); s.home = false }
    }
    const at = stage.feetInWindow()
    if (!at) return
    const w = small.clientWidth
    const wide = names.map((b) => b.offsetWidth)
    const x = at.map((q, i) => Math.max(2, Math.min(w - wide[i] - 2, q.x - wide[i] / 2)))
    const [a, b] = at[0].x <= at[1].x ? [0, 1] : [1, 0] // never one over the other
    const over = x[a] + wide[a] + 3 - x[b]
    if (over > 0) { x[a] = Math.max(2, x[a] - over / 2); x[b] = Math.min(w - wide[b] - 2, Math.max(x[b], x[a] + wide[a] + 3)); x[a] = Math.min(x[a], x[b] - wide[a] - 3) }
    names.forEach((e, i) => { e.style.transform = `translateX(${x[i].toFixed(1)}px)` })
  }

  let drawn = ''
  function feet() {
    const f = s.wrong ? l.wrong.feetAt(s.t) : l.feetAt(s.t)
    const order = s.front === 'right' ? [0, 1] : [1, 0]
    const html = order.map((k) => {
      const left = LR[s.front][k] === '左腳'
      const now = !s.wrong && ph[s.i].active.includes(k) && ph[s.i].active.length === 1
      const text = s.wrong ? l.wrong.feet(f[k]) : ph[s.i].feet[k]
      return `<figure class="${now ? 'now' : ''}${f[k].bad ? ' bad' : ''}"><figcaption><b>${k ? '後腳' : '前腳'}</b>${LR[s.front][k]}</figcaption>${s.foot === 'hook' ? hookView(f[k]) : pressView(f[k], { left })}<p>${s.foot === 'hook' ? text : `${f[k].share}%`}</p></figure>`
    }).join('')
    if (html === drawn) return
    drawn = html
    $('.pair').innerHTML = html
  }

  // ---- one word beside the one arrow
  const point = (p, at) => (typeof at !== 'string' ? at : at === 'hips' ? p.hips : at === 'weight' ? p.com : at === 'nose' ? sum([p.frame.mid, 1], [p.frame.along, 1]) : at === 'toeEdge' ? sum([p.frame.mid, 1], [p.frame.along, 0.5], [p.frame.across, 0.13]) : spotOn(p, 0, at))
  function label(r) {
    const w = (r.words || [])[0]
    const box = $('.tags')
    if (!w) { box.innerHTML = ''; return }
    if (box.dataset.say !== w[1] + w[2]) { box.dataset.say = w[1] + w[2]; box.innerHTML = `<span class="${w[2]}">${w[1]}</span>` }
    const e = box.firstChild || box.appendChild(Object.assign(document.createElement('span'), { className: w[2], textContent: w[1] }))
    const q = stage.onPage(point(r.p, w[0]))
    const shut = small.offsetLeft + (flip() > 0 ? small.offsetWidth : 0) // the small window's inner side
    let down = 0
    let side = q.x > canvas.clientWidth / 2 + flip() * s.shift ? 26 : -26 - e.offsetWidth
    if (q.y > small.offsetTop - 30 && (flip() > 0 ? q.x + side < shut + 4 : q.x + side + e.offsetWidth > shut - 4)) { side = -e.offsetWidth / 2; down = 44 }
    e.style.transform = `translate(${Math.max(8, Math.min(canvas.clientWidth - e.offsetWidth - 8, q.x + side)).toFixed(1)}px,${Math.max(8, Math.min(canvas.clientHeight - 40, q.y + down - (w[0] === 'nose' ? 62 : 18))).toFixed(1)}px)`
  }

  const lit = () => (s.wrong ? l.wrong.feetAt(s.t).map((f) => (f.bad ? GLOW.bad : 0)) : [0, 1].map((k) => (ph[s.i].active.includes(k) && ph[s.i].active.length === 1 ? GLOW.now : 0)))

  let handle = 0
  let last = 0
  function frame(now, forced) {
    handle = still ? 0 : requestAnimationFrame(frame)
    const dt = forced !== undefined ? forced : Math.min(0.1, (now - last) / 1000 || 0)
    last = now
    if (forced === undefined && document.hidden) return
    const before = s.t
    if (s.run) {
      s.t = Math.min(stop(), s.t + dt * s.speed)
      if (s.all && !s.wrong) { const i = ph.findIndex((p) => s.t < p.to); if (i !== s.i && i >= 0) { s.i = i; paint() } }
      if (s.t >= stop()) { s.run = false; paint() }
    }
    const r = act().at(s.t, 0)
    stage.setPose(r.p, { ...r, ball: false, lines: s.wrong ? r.lines : {}, arrows: r.arrows.slice(0, s.wrong ? 2 : 1), bend: s.wrong ? [0, 0] : l.bendAt(s.t), glow: lit() })
    stage.spray(s.t - before, r.p.frame, r.spray.lines, s.t > before ? r.vel : { x: 0, y: 0, z: 0 }, r.spray.bite)
    stage.draw(dt)
    label(r)
    close(dt)
    feet()
    path()
  }

  function paint() {
    const p = ph[s.i]
    names.forEach((b, k) => { b.textContent = `${k ? '後腳' : '前腳'}（${LR[s.front][k][0]}）`; b.className = s.wrong ? 'bad' : p.active.length === 1 && p.active[0] === k ? 'now' : '' })
    $('.stage').classList.toggle('flip', s.front === 'right')
    all('[data-step]').forEach((b, i) => { b.setAttribute('aria-pressed', !s.wrong && i === s.i) })
    for (const [k, v] of [['view', s.view], ['speed', String(s.speed)], ['front', s.front], ['foot', s.foot]]) all(`[data-${k}]`).forEach((b) => b.setAttribute('aria-pressed', b.dataset[k] === v))
    $('.one').textContent = s.wrong ? l.wrong.see : p.say
    $('.one').classList.toggle('bad', s.wrong)
    $('.key').innerHTML = s.foot === 'hook' ? '' : `${STEPS.map(([n, c]) => `<i style="background:${c}"></i>${n}`).join('')}<span>比例是教學用的，不是量出來的</span>`
    const next = ph[s.i + 1]
    $('[data-do=next]').textContent = s.wrong ? '回到正確動作' : next && !s.all ? `下一步：${next.name}` : s.all ? '一步一步看' : '連起來看'
    $('.pair').classList.toggle('press', s.foot === 'press')
    $('.go').classList.toggle('wait', s.run)
  }
  const look = (v, quick) => { s.view = v; stage.frame(act().look || null); stage.view(v, quick) }
  function step(i) { Object.assign(s, { i, t: from(i), run: true, all: false }); if (s.wrong) { s.wrong = false; look(l.act.view) } paint() }

  root.onclick = (e) => {
    const b = e.target.closest('button')
    if (!b) return
    const d = b.dataset
    const top = () => root.scrollTo({ top: 0, behavior: 'smooth' })
    if (d.do === 'back') leave()
    if (d.do === 'again') { if (s.wrong || s.all) { s.t = 0; s.i = s.wrong ? s.i : 0; s.run = true; paint() } else step(s.i) }
    if (d.do === 'next') { if (s.wrong || s.all) step(0); else if (ph[s.i + 1]) step(s.i + 1); else { step(0); s.all = true; paint() } }
    if (d.do === 'wrong') { Object.assign(s, { wrong: true, all: false, t: 0, run: true }); look(l.wrong.act.view); paint(); top() }
    if (d.step) step(Number(d.step))
    if (d.foot) { s.foot = d.foot; save({ foot: d.foot }); paint() }
    if (d.view) { look(d.view); paint() }
    if (d.speed) { s.speed = Number(d.speed); paint() }
    if (d.front) { s.front = d.front; turned(); look(s.view || l.act.view); save({ front: d.front }); paint() }
  }
  stage.onTurn(() => { s.view = ''; paint() })
  const turned = () => { stage.mirror(s.front === 'right'); stage.shift(flip() * s.shift) }
  turned()
  look(s.view, true)
  paint()
  if (!still) handle = requestAnimationFrame(frame)
  return {
    close() { cancelAnimationFrame(handle); stage.close(); root.onclick = null; root.innerHTML = '' },
    at(o, dt = 0) { // for pictures and tests
      if (o.eye) Object.assign(eye, o.eye)
      if (o.step !== undefined) step(o.step)
      const { step: _, eye: __, ...rest } = o
      Object.assign(s, rest)
      if (o.wrong !== undefined || o.view || o.front) { turned(); look(o.view || act().view, true) }
      paint()
      frame(performance.now(), dt)
    },
    lesson: l, stage, state: s,
  }
}
