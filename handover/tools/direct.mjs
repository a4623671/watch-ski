// Does the snow go the right way? World check on the real scene, for every moving part of every lesson, both stances.
import { open } from './gl.mjs'
import { serve } from './serve.mjs'
const only = process.argv[2] ? process.argv[2].split(',') : null
const { s, port } = await serve(); const { b, p } = await open(200, 300, 1)
p.on('pageerror', (e) => console.log('ERR', e.message))
await p.goto(`http://localhost:${port}/_/lesson.html`); await p.waitForFunction('window.ok')
const ids = await p.evaluate(async () => { const { LESSONS } = await import('/teach/lessons.js'); return Object.keys(LESSONS) })
let bad = 0; let all = 0
for (const id of ids.filter((i) => !only || only.includes(i))) {
  const out = await p.evaluate((id) => {
    const res = []
    for (const front of ['left', 'right']) {
      open2(id, front)
      const l = L.lesson
      let ground = null; const hill = []
      L.stage.scene.traverse((o) => { if (o.isMesh && o.material.map && o.geometry.type === 'PlaneGeometry') ground = o })
      for (const o of ground.parent.children) if (o !== ground) hill.push(o)
      const tex = ground.material.map; const par = ground.geometry.parameters
      const snap = () => { const f = { u: tex.offset.x, v: tex.offset.y, trees: hill.map((g) => [g.position.x, g.position.z]), tr: (L.r.swept || []).map((t) => t.length > 12 ? t.map((q) => [(q[0].x + q[1].x) / 2, Math.hypot((q[0].y + q[1].y) / 2, (q[0].z + q[1].z) / 2) * Math.sign((q[0].z + q[1].z))]) : null), vel: L.r.vel, go: L.r.go, sp: L.r.v }; return f }
      const wrap = (d) => d - Math.round(d)
      const check = (name, a, c, dt) => {
        const k = L.state.front === 'right' ? -1 : 1
        const want = [-(c.go.x - a.go.x) * k, -(c.go.s - a.go.s)] // opposite to where the rider went, in the scene
        const near = Math.hypot(...want)
        // the pattern at plane coordinates (X, Y) is tex(u * rep + off): it moves by -d(off) / rep in u, and Y up the plane is uphill (-z)
        const snow = [-wrap(c.u - a.u) / tex.repeat.x * par.width, wrap(c.v - a.v) / tex.repeat.y * par.height]
        const trees = a.trees.map((q, i) => [c.trees[i][0] - q[0], c.trees[i][1] - q[1]]).filter((d) => Math.hypot(...d) < 5)
        const off = (d) => Math.hypot(d[0] - want[0], d[1] - want[1])
        const r = { name: `${front} ${name}`, moved: near, snow: off(snow), trees: Math.max(...trees.map(off)), vel: Math.abs(near / dt - a.sp / 2 - c.sp / 2) }
        // rider's own velocity agrees with the way it goes
        const vs = [(a.vel.x + c.vel.x) / 2 * k, Math.hypot((a.vel.y + c.vel.y) / 2, (a.vel.z + c.vel.z) / 2)]
        r.way = Math.hypot(-want[0] / dt - vs[0], -want[1] / dt - vs[1])
        // the track: what was under the board is now behind it
        r.track = null
        for (const t of c.tr) if (t && near > 0.02) { const q = t[Math.min(t.length - 1, 12)]; const back = [-c.vel.x, -Math.hypot(c.vel.y, c.vel.z)]; r.track = Math.min(r.track === null ? 9 : r.track, q[0] * back[0] + q[1] * back[1]) }
        res.push(r)
      }
      l.acts.forEach((act, i) => { for (const f of [0.1, 0.3, 0.5, 0.7, 0.88]) { L.at({ mode: 'show', act: i, t: act.len * f, laps: 1, rest: 0, on: true, speed: 1 }, 0); const a = snap(); L.at({}, 0.05); check(`act ${i} ${f}`, a, snap(), 0.05) } })
      l.wrongs.forEach((w, i) => { for (const f of [0.15, 0.4, 0.6, 0.8]) { L.at({ mode: 'wrong', wrong: i, bad: w.act.len * f }, 0); const a = snap(); L.at({}, 0.05); check(`wrong ${i} ${f}`, a, snap(), 0.04) } })
      if (l.trial) { L.at({ mode: 'try' }, 0); l.trial.reset(); const max = l.trial.max; const min = l.trial.min || 0
        for (const [n, w] of [['low', min + (max - min) * 0.3], ['mid', (min + max) / 2], ['high', min + (max - min) * 0.72]]) { for (let k = 0; k < 24; k++) L.at({ want: w }, 0.05); const a = snap(); L.at({}, 0.05); check(`try ${n}`, a, snap(), 0.05) } }
    }
    return res
  }, id)
  const moving = out.filter((r) => r.moved > 0.004)
  const f = { snow: moving.filter((r) => r.snow > r.moved * 0.05 + 1e-4), trees: moving.filter((r) => r.trees > r.moved * 0.05 + 1e-4), way: moving.filter((r) => r.way > 0.25), track: moving.filter((r) => r.track !== null && r.track < 0), still: out.filter((r) => r.moved <= 1e-4 && r.snow > 1e-4) }
  all += moving.length
  console.log(id, 'moments', out.length, 'moving', moving.length, Object.entries(f).map(([k, v]) => `${k} wrong ${v.length}`).join(', '), [...f.trees, ...f.way, ...f.track].slice(0, 3).map((r) => `${r.name} moved ${r.moved.toFixed(3)} trees ${r.trees.toFixed(4)} vel ${r.vel.toFixed(2)} way ${r.way.toFixed(2)} track ${r.track}`).join(' | '))
  bad += Object.values(f).reduce((a, v) => a + v.length, 0)
}
console.log('moving moments', all, 'wrong', bad)
await b.close(); s.close()
