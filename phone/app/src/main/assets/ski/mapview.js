// The trail map: pan, pinch, runs by level, lifts, the yellow way, where you are.
import { pointAt } from './track.js'
import { tiny } from './names.js'

const COLOR = { 1: '#2a9d4e', 2: '#2a9d4e', 3: '#1f6bff', 4: '#14213d', 0: '#93a3ba' }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

export function createMapView(canvas, map, { onMove, onRun } = {}) {
  const c = canvas.getContext('2d')
  const v = { x: 0, y: 0, k: 0.15, w: 0, h: 0, follow: false }
  let data = { here: null, guide: null, trail: null, pick: 0 }
  let due = 0
  const all = map.ways.flatMap((w) => w.pts)
  const box = [Math.min(...all.map((p) => p.x)), Math.min(...all.map((p) => p.y)), Math.max(...all.map((p) => p.x)), Math.max(...all.map((p) => p.y))]
  const X = (x) => v.w / 2 + (x - v.x) * v.k
  const Y = (y) => v.h / 2 - (y - v.y) * v.k

  const line = (pts) => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(X(p.x), Y(p.y)) : c.moveTo(X(p.x), Y(p.y)))) }
  const piece = (l) => { // part of a way between two distances along it
    const a = Math.min(l.s0, l.s1)
    const b = Math.max(l.s0, l.s1)
    return [pointAt(l.way, a), ...l.way.pts.filter((p) => p.s > a && p.s < b), pointAt(l.way, b)]
  }
  const stroke = (color, width, dash = []) => { c.strokeStyle = color; c.lineWidth = width; c.setLineDash(dash); c.stroke(); c.setLineDash([]) }

  function draw() {
    due = 0
    const ratio = Math.min(window.devicePixelRatio || 1, 3)
    const w = canvas.clientWidth
    const h = canvas.clientHeight
    if (!w || !h) return
    if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) { canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio) }
    if (v.w !== w || v.h !== h) { const first = !v.w; v.w = w; v.h = h; if (first) whole() }
    c.setTransform(ratio, 0, 0, ratio, 0, 0)
    c.lineJoin = c.lineCap = 'round'
    const sky = c.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, '#f7fafd'); sky.addColorStop(1, '#e9f0f8')
    c.fillStyle = sky
    c.fillRect(0, 0, w, h)
    const wide = clamp(26 * v.k, 3.2, 15)
    if (data.guide && data.guide.ok) for (const l of data.guide.legs) { line(piece(l)); stroke('#14213d', wide + 11); line(piece(l)); stroke('#ffcf4a', wide + 8) }
    for (const way of map.ways) if (way.k === 'link' || (way.k === 'run' && !way.no)) { line(way.pts); stroke('#fff', wide * 0.55 + 2.5); line(way.pts); stroke('#a9b7ca', wide * 0.55) }
    for (const way of map.ways) if (way.k === 'run' && way.no) { line(way.pts); stroke(data.pick === way.no ? '#14213d' : '#fff', wide + (data.pick === way.no ? 7 : 3)) }
    for (const way of map.ways) if (way.k === 'run' && way.no) { line(way.pts); stroke(COLOR[way.d], wide) }
    if (data.trail && data.trail.length > 1) { line(data.trail); stroke('rgba(224,74,16,.9)', 2.4) }
    for (const way of map.ways) if (way.k === 'lift') {
      line(way.pts); stroke('#fff', 5.5); line(way.pts); stroke('#5b3a86', 2.4)
      if (v.k > 0.1) for (let s = 90; s < way.len - 40; s += Math.max(90, 26 / v.k)) { const p = pointAt(way, s); c.beginPath(); c.arc(X(p.x), Y(p.y), 2.6, 0, 7); c.fillStyle = '#5b3a86'; c.fill() }
      for (const p of [way.pts[0], way.pts[way.pts.length - 1]]) { c.beginPath(); c.roundRect(X(p.x) - 5, Y(p.y) - 5, 10, 10, 3); c.fillStyle = '#5b3a86'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke() }
    }
    const taken = []
    const osm = canvas.parentElement.querySelector('.osm')
    if (osm) taken.push([osm.offsetLeft + osm.offsetWidth / 2, osm.offsetTop + osm.offsetHeight / 2, osm.offsetWidth / 2, osm.offsetHeight / 2])
    for (const p of map.places) taken.push([X(p.p[0]), Y(p.p[1]), 8, 8])
    const free = (x, y, hw, hh) => { if (x + hw < 0 || x - hw > w || y + hh < 0 || y - hh > h) return false; if (taken.some((t) => Math.abs(t[0] - x) < t[2] + hw && Math.abs(t[1] - y) < t[3] + hh)) return false; taken.push([x, y, hw, hh]); return true }
    // run numbers, the picked and guided ones first
    const first = (way) => (way.no === data.pick || (data.guide && data.guide.run && data.guide.run.no === way.no) ? 0 : 1)
    const r = clamp(8 + v.k * 14, 11, 17)
    const spots = []
    for (const way of map.ways.filter((q) => q.k === 'run' && q.no).sort((a, b) => first(a) - first(b) || b.len - a.len)) {
      for (const tries of way.len * v.k > 420 ? [[0.25, 0.33, 0.17], [0.7, 0.62, 0.8]] : [[0.5, 0.4, 0.62, 0.3, 0.72]]) { // slides along the run until nothing is in the way
        const at = tries.map((f) => { const p = pointAt(way, way.len * f); return [X(p.x), Y(p.y)] }).find(([a, b]) => free(a, b, r + 1, r + 1))
        if (!at) continue
        const [x, y] = at
        spots.push([x, y, way.no])
        c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = COLOR[way.d]; c.fill(); c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke()
        c.fillStyle = '#fff'; c.font = `800 ${Math.round(r * 1.12)}px system-ui,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(way.no, x, y + 0.5)
      }
    }
    draw.spots = spots
    // a name beside its spot, below it or above it, never cut off; the Japanese follows when there is room (zoomed in)
    const word = (text, jp, x, y, gap, color) => {
      if (x < -10 || x > w + 10 || y < -10 || y > h + 10) return
      const lines = v.k > 0.2 && jp !== text ? [[text, 13], [jp, 11]] : [[text, 13]]
      const font = (size) => `700 ${size}px system-ui,"Noto Sans TC","Noto Sans JP",sans-serif`
      const half = Math.max(...lines.map(([q, size]) => { c.font = font(size); return c.measureText(q).width / 2 }))
      const tall = lines.length * 14
      const mid = clamp(x, half + 8, w - half - 8)
      const spot = [[mid, y + gap - 7 + tall / 2], [mid, y - gap + 4 - tall / 2], [x + half + 14, y], [x - half - 14, y]].find(([a, b]) => a - half > 2 && a + half < w - 2 && b - tall / 2 > 2 && b + tall / 2 < h - 2 && free(a, b, half + 3, tall / 2))
      if (!spot) return
      const [px, py] = spot
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 4; c.strokeStyle = 'rgba(255,255,255,.95)'; c.fillStyle = color
      lines.forEach(([q, size], i) => { const ty = py - tall / 2 + 7 + i * 14; c.font = font(size); c.strokeText(q, px, ty); c.fillText(q, px, ty) })
    }
    const houses = map.places.map((p) => [X(p.p[0]), Y(p.p[1]), p]).filter(([x, y]) => x > -20 && x < w + 20 && y > -20 && y < h + 20)
    for (const [x, y] of houses) { c.fillStyle = '#e04a10'; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - 8, y); c.lineTo(x, y - 8); c.lineTo(x + 8, y); c.lineTo(x + 6, y); c.lineTo(x + 6, y + 7); c.lineTo(x - 6, y + 7); c.lineTo(x - 6, y); c.closePath(); c.stroke(); c.fill() }
    for (const [x, y, p] of houses) word(tiny(p), p.name, x, y, 17, '#a8350a')
    for (const way of map.ways) if (way.k === 'lift') { const p = pointAt(way, way.len * 0.62); word(tiny(map.lifts[way.no]), map.lifts[way.no].name, X(p.x), Y(p.y), 15, '#4a2c73') }
    if (data.here) {
      const q = data.here
      const x = X(q.x)
      const y = Y(q.y)
      c.beginPath(); c.arc(x, y, clamp((q.acc || 10) * v.k, 15, 90), 0, 7); c.fillStyle = 'rgba(224,74,16,.18)'; c.fill()
      c.save(); c.translate(x, y); c.beginPath(); c.arc(0, 0, 15, 0, 7); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#14213d'; c.stroke()
      c.fillStyle = '#e04a10'
      if (q.heading === null || q.heading === undefined) { c.beginPath(); c.arc(0, 0, 8, 0, 7); c.fill() } else { c.rotate((q.heading * Math.PI) / 180); c.beginPath(); c.moveTo(0, -10); c.lineTo(7.5, 8); c.lineTo(0, 4); c.lineTo(-7.5, 8); c.closePath(); c.fill() }
      c.restore()
    }
  }
  const ask = () => { if (!due) due = requestAnimationFrame(draw) }
  const keep = () => { v.k = clamp(v.k, 0.06, 1.6); v.x = clamp(v.x, box[0], box[2]); v.y = clamp(v.y, box[1], box[3]) }
  function fit(a, pad = 34, low = 0) { // low: the part at the bottom that something else covers
    const k = Math.min((v.w - pad * 2) / Math.max(60, a[2] - a[0]), (v.h - low - pad * 2) / Math.max(60, a[3] - a[1]))
    v.k = clamp(k, 0.06, 0.55)
    v.x = (a[0] + a[2]) / 2
    v.y = (a[1] + a[3]) / 2 - low / 2 / v.k
    v.follow = false
    ask()
  }
  const whole = () => fit(box, 22, 26)

  const fingers = new Map()
  let moved = 0
  let tapAt = 0
  canvas.style.touchAction = 'none'
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.offsetX, e.offsetY]); if (fingers.size === 1) moved = 0 })
  canvas.addEventListener('pointermove', (e) => {
    if (!fingers.has(e.pointerId)) return
    const before = [...fingers.values()].map((p) => [...p])
    fingers.set(e.pointerId, [e.offsetX, e.offsetY])
    const now = [...fingers.values()]
    const mid = (l) => [l.reduce((a, p) => a + p[0], 0) / l.length, l.reduce((a, p) => a + p[1], 0) / l.length]
    const a = mid(before)
    const b = mid(now)
    moved += Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1])
    v.x -= (b[0] - a[0]) / v.k
    v.y += (b[1] - a[1]) / v.k
    if (now.length === 2) { zoom(Math.hypot(now[0][0] - now[1][0], now[0][1] - now[1][1]) / (Math.hypot(before[0][0] - before[1][0], before[0][1] - before[1][1]) || 1), b); moved += 9 }
    if (moved > 8 && v.follow) { v.follow = false; if (onMove) onMove() }
    keep(); ask()
  })
  const up = (e) => {
    if (!fingers.delete(e.pointerId) || fingers.size || moved > 8) return
    const now = Date.now()
    if (now - tapAt < 320) { zoom(1.8, [e.offsetX, e.offsetY]); keep(); ask(); tapAt = 0; return }
    tapAt = now
    const hit = (draw.spots || []).map((s) => [Math.hypot(s[0] - e.offsetX, s[1] - e.offsetY), s[2]]).sort((a, b) => a[0] - b[0])[0]
    if (onRun) onRun(hit && hit[0] < 15 ? [hit[1]] : nearRuns(e.offsetX, e.offsetY, hit))
  }
  function nearRuns(px, py, hit) { // a finger beside the line is good enough; more than one when they lie too close to tell apart
    const near = {}
    if (hit && hit[0] < 28) near[hit[1]] = hit[0] - 6
    for (const way of map.ways) if (way.k === 'run' && way.no) for (let i = 1; i < way.pts.length; i++) {
      const [ax, ay, bx, by] = [X(way.pts[i - 1].x), Y(way.pts[i - 1].y), X(way.pts[i].x), Y(way.pts[i].y)]
      const l = (bx - ax) ** 2 + (by - ay) ** 2
      const t = l ? clamp(((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / l, 0, 1) : 0
      const d = Math.hypot(ax + (bx - ax) * t - px, ay + (by - ay) * t - py)
      if (d < 26 && !(near[way.no] <= d)) near[way.no] = d
    }
    const list = Object.entries(near).map(([no, d]) => [d, Number(no)]).sort((a, b) => a[0] - b[0])
    return list.filter((q) => q[0] < list[0][0] + 13).slice(0, 4).map((q) => q[1])
  }
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', (e) => fingers.delete(e.pointerId))
  function zoom(f, [px, py]) { const wx = v.x + (px - v.w / 2) / v.k; const wy = v.y - (py - v.h / 2) / v.k; v.k = clamp(v.k * f, 0.06, 1.6); v.x = wx - (px - v.w / 2) / v.k; v.y = wy + (py - v.h / 2) / v.k }

  return {
    set(d) { Object.assign(data, d); if (v.follow && data.here) { v.x = data.here.x; v.y = data.here.y } ask() },
    follow() { if (!data.here) return false; v.follow = true; v.k = Math.max(v.k, 0.3); v.x = data.here.x; v.y = data.here.y; ask(); return true },
    place: (p) => [X(p.x), Y(p.y)],
    get following() { return v.follow },
    whole, fit, draw, ask,
    fitGuide(guide, low = 0) { const p = guide.legs.flatMap((l) => piece(l)); if (data.here) p.push(data.here); fit([Math.min(...p.map((q) => q.x)), Math.min(...p.map((q) => q.y)), Math.max(...p.map((q) => q.x)), Math.max(...p.map((q) => q.y))], 46, low) },
  }
}
