import { open } from './gl.mjs'
import { serve } from './serve.mjs'
const { s, port } = await serve()
const { b, p } = await open(412, 892, 1)
let errs = 0
p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('con', m.text().slice(0, 200)) })
p.on('pageerror', (e) => { errs++; console.log('ERR', e.message) })
await p.goto(`http://localhost:${port}/index.html`)
await p.waitForFunction('window.ready')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const text = (q) => p.$eval(q, (e) => e.innerText.replace(/\n/g, ' '))
await p.click('[data-go=learn]'); await wait(200)
let done = 0
for (const id of process.argv.slice(2)) {
  if (id[0] === 's' && !done) { done = 1; await p.click('[data-kind=ski]') }
  await p.click(`[data-lesson=${id}]`); await wait(250)
  const press = async (q) => { for (const k of await p.$$eval(q, (l) => l.map((e) => Object.entries(e.dataset).map(([a, v]) => `[data-${a}="${v}"]`).join('')))) { await p.evaluate((x) => document.querySelector(x).click(), k); await wait(40) } }
  for (const q of ['.acts button', '.track button', '.speeds button', '.views button', '.feet button', '.modes button', '[data-wrong]', '.moments button']) await press(q)
  const t = await p.evaluate(() => page.hidden()); if (t.length) console.log(id, t)
  await p.evaluate(() => onBack()); await wait(60)
}
console.log('lessons pressed', process.argv.slice(2).join(' '), 'errors', errs)
await b.close()
s.close()
