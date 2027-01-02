import { open } from './gl.mjs'; import { serve } from './serve.mjs'
const { s, port } = await serve(); const { b, p } = await open(412, 892, 1); let errs = 0
p.on('pageerror', (e) => { errs++; console.log('ERR', e.message) })
await p.goto(`http://localhost:${port}/index.html`); await p.waitForFunction('window.ready')
const wait = (ms) => new Promise((r) => setTimeout(r, ms)); let n = 0
const shot = async () => { await wait(300); await p.screenshot({ path: `out/group-${++n}.png` }) }
const view = (v) => p.evaluate(async (v) => { const { phone } = await import('/ui/phone.js'); phone.grouped(v); window.onGroup() }, v)
await p.click('[data-go=group]'); await shot()
await p.type('#link', 'hello'); await p.click('.paste button'); await wait(100); console.log(await p.$eval('.paste .warn', (e) => e.textContent), '|', await p.$eval('#link', (e) => e.value))
await p.evaluate(() => { document.querySelector('#link').value = '來滑雪 https://group.example.org/#ABCDE23456' }); await p.click('.paste button'); await shot(); console.log(await p.$eval('dialog', (e) => e.innerText.replace(/\n/g, ' | ')))
await p.click('dialog [value=yes]'); await p.evaluate(() => window.onGroup()); await shot()
await view({ view: 'failed' }); await shot()
await p.evaluate(() => go('settings')); await p.evaluate(() => document.querySelector('[data-do=forget]').scrollIntoView({ block: 'center' })); await shot(); await p.click('[data-do=forget]'); await wait(200); console.log(await p.$eval('dialog', (e) => e.innerText.replace(/\n/g, ' | '))); await p.click('dialog [value=yes]'); await wait(500); console.log(await p.evaluate(() => document.querySelector('.settings').innerText.match(/同團的滑雪網頁[\s\S]{0,60}/)[0]))
console.log('back', await p.evaluate(() => { go('group'); return [onBack(), onBack()] }), 'errors', errs); await b.close(); s.close()
