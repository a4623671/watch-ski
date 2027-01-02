// The ski page with sharing, on a phone-sized screen, every state pictured
import { open } from './gl.mjs'
import { serve } from './serve.mjs'
const { s, port } = await serve()
const { b, p } = await open(412, 892, 1)
let errs = 0
p.on('pageerror', (e) => { errs++; console.log('ERR', e.message) })
await p.goto(`http://localhost:${port}/index.html`); await p.waitForFunction('window.ready')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const text = (q) => p.evaluate((q) => { const e = document.querySelector(q); return e ? e.innerText.replace(/\n+/g, ' | ') : '-' }, q)
const set = (v) => p.evaluate(async (v) => { const { phone } = await import('/ui/phone.js'); phone.shared(v); window.onResume2() }, v)
const st = () => p.evaluate(async () => { const { phone } = await import('/ui/phone.js'); return JSON.stringify(phone.share()) })
let n = 0
const shot = async (w) => { await wait(350); await p.screenshot({ path: `out/share-${++n}.png` }); console.log(n, w) }
console.log('never linked:', await text('.share'))
await set({ asking: 'group.example.org' }); await shot('question: ' + await text('dialog'))
await p.click('dialog [value=no]'); await wait(200); console.log('after no', await st())
await set({ asking: 'group.example.org' }); await wait(200); await p.click('dialog [value=yes]'); await shot('linked: ' + await text('.share'))
await p.click('[data-do=start]'); await wait(700)
await p.evaluate(async () => { const { sampleDay } = await import('/ski/sample.js'); const { graph } = await import('/ui/engine.js'); const { phone } = await import('/ui/phone.js'); phone.put(phone.recording(), sampleDay(graph, { t0: Date.UTC(2027, 0, 20, 1, 0), rides: 5 }).map((r) => r.map((v) => (v === null ? '' : v)).join(',')).join('\n') + '\n') })
await wait(1500); await shot('asked: ' + await text('.share'))
await p.click('[data-do=sharenot]'); await shot('not today: ' + await text('.share')); console.log(await st())
await p.click('[data-do=shareon]'); await shot('waiting for signal: ' + await text('.share'))
const until = Date.now() + 3 * 3600000
await set({ until, last: Date.now() }); await shot('sharing: ' + await text('.share'))
await set({ last: Date.now() - 600000 }); await shot('no signal: ' + await text('.share'))
await p.click('[data-do=pick]'); await wait(200); await p.evaluate(() => document.querySelector('.list [data-pick]').click()); await wait(200); await p.evaluate(() => document.querySelector('[data-run]').click()); await shot('with the way')
await p.click('[data-do=shareoff]'); console.log('off', await text('.share'))
for (const note of ['late', 'over', 'stopped']) { await set({ on: false, note }); await wait(200); console.log(note, await text('.share')) }
await set({ on: false, linked: '', note: 'gone' }); await shot('gone: ' + await text('.share')); await p.click('[data-do=noted]'); await wait(400); console.log('noted', await text('.share'))
await set({ odd: true }); await shot('odd: ' + await text('dialog')); await p.click('dialog [value=yes]'); await wait(200)
await p.evaluate(() => go('settings')); console.log(await p.evaluate(() => document.querySelector('.settings').innerText.match(/分享位置給同團的人[\s\S]{0,70}/)[0]))
await set({ linked: 'group.example.org' }); await p.evaluate(async () => { const { phone } = await import('/ui/phone.js'); phone.grouped({ site: 'group.example.org', view: 'ready' }); page.paint() }); await p.evaluate(() => { const r = document.querySelector('[data-do=forget]'); r.scrollIntoView({ block: 'center' }) }); await shot('settings'); await p.click('[data-do=forget]'); await wait(200); console.log(await text('dialog')); await p.click('dialog [value=yes]'); await wait(300); console.log(await st())
await p.evaluate(() => go('records')); console.log(await p.evaluate(() => [...document.querySelectorAll('.foot')].pop().innerText)); await set({ linked: 'x.y' }); await p.evaluate(() => go('records')); console.log(await p.evaluate(() => [...document.querySelectorAll('.foot')].pop().innerText))
console.log('errors', errs); await b.close(); s.close()
