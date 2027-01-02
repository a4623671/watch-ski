// What the eye sees: two pictures a moment apart, and where marks in the snow should have gone
import { open } from './gl.mjs'; import { serve } from './serve.mjs'; import fs from 'node:fs'
const [, , tag, list] = process.argv
const { s, port } = await serve(); const { b, p } = await open(412, 760, 1)
p.on('pageerror', (e) => console.log('ERR', e.message))
await p.goto(`http://localhost:${port}/_/lesson.html`); await p.waitForFunction('window.ok'); fs.mkdirSync(`out/pix-${tag}`, { recursive: true })
const jobs = []
for (const id of list.split(',')) for (const front of id[0] === 's' ? ['left'] : ['left', 'right']) for (const view of ['side', 'back', 'front', 'top']) for (const mode of ['show', 'wrong', 'try']) {
  const r = await p.evaluate((id, front, view, mode) => {
    open2(id, front); const l = L.lesson; const st = L.stage
    if (mode === 'try' && !l.trial) return null
    const acts = mode === 'show' ? l.acts : mode === 'wrong' ? l.wrongs.map((w) => w.act) : [null]
    let best = { v: 0 } // the fastest moment
    if (mode === 'try') { L.at({ mode, marks: false, view }, 0); l.trial.reset(); const w = id === 'b5' ? 17 : id[0] === 's' ? 8 : 8; for (let k = 0; k < 30; k++) L.at({ want: w }, 0.05); best = { v: L.r.v } } else {
      acts.forEach((a, i) => { for (let k = 1; k < 24; k++) { const t = a.len * k / 25; const v = a.at(t, 0).v; const sp = typeof v === 'number' ? v : 0; if (sp > best.v) best = { v: sp, i, t } } })
      if (best.v < 0.15) return null
      L.at(mode === 'show' ? { mode, act: best.i, t: best.t, laps: 1, rest: 0, on: true, marks: false } : { mode, wrong: best.i, bad: best.t, marks: false }, 0); L.at({ view }, 0); L.at({}, 0.001); L.at({}, 0) }
    window.go0 = { ...L.r.go }; return best
  }, id, front, view, mode)
  if (!r || r.v < 0.15) continue
  const name = `${id}-${front}-${view}-${mode}`
  const e = await p.$('.stage canvas'); const box = { type: 'png' }
  await e.screenshot({ path: `out/pix-${tag}/${name}-0.png`, ...box })
  const dt = Math.min(0.1, 0.11 / r.v)
  const pts = await p.evaluate((dt, mode) => {
    const st = L.stage; const th = L.r.p.theta; const k = L.state.front === 'right' ? -1 : 1
    const at = (x, z) => st.onPage({ x: x * k, y: -Math.sin(th) * z, z: Math.cos(th) * z })
    const grid = []; for (let x = -3; x <= 3; x += 0.3) for (let z = -3; z <= 3; z += 0.3) if (Math.hypot(x, z) > 1.1) grid.push([x, z])
    const a = grid.map(([x, z]) => at(x, z)); const g0 = L.r.go
    L.at({}, mode === 'wrong' ? dt / 0.8 : dt); const g1 = L.r.go; const d = [(g1.x - g0.x) * k, g1.s - g0.s]
    return grid.map(([x, z], i) => [a[i].x, a[i].y, at(x - d[0], z - d[1]), at(x + d[0], z + d[1])]).map(([x, y, q, w]) => [x, y, q.x, q.y, w.x, w.y])
  }, dt, mode)
  await e.screenshot({ path: `out/pix-${tag}/${name}-1.png`, ...box })
  jobs.push({ name, pts })
}
fs.writeFileSync(`out/pix-${tag}/${list}.json`, JSON.stringify(jobs)); await b.close(); s.close()
