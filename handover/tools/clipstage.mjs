import { open } from './gl.mjs'
import { serve } from './serve.mjs'
import fs from 'fs'
const [, , n, id, act, t0, sec, view] = process.argv
const { s, port } = await serve()
const { b, p } = await open(412, 760, 1.5)
await p.goto(`http://localhost:${port}/_/lesson.html`); await p.waitForFunction('window.ok')
fs.mkdirSync(`out/clip-${n}`, { recursive: true })
const o = act[0] === 'x' ? { mode: 'wrong', wrong: +act.slice(1), bad: +t0 } : { mode: 'show', act: +act, t: +t0 }
await p.evaluate((id, o, v) => { open2(id); L.at(o, 0); if (v) L.at({ view: v }, 0); L.at({}, .01); L.at({}, 0) }, id, o, view)
await new Promise((r) => setTimeout(r, 300))
for (let i = 0; i < sec * 20; i++) { await p.evaluate(() => L.at({}, 1 / 20)); await (await p.$('.stage')).screenshot({ path: `out/clip-${n}/${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 90 }) }
await b.close(); s.close()
