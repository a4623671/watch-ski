// The test build on an emulator: the app's own pages, a stand-in group page over HTTPS, GPS, screenshots.
// Needs adb with one device, the debug APK (first argument) and cert.sh run before the build.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import https from 'node:https'
import net from 'node:net'
const here = new URL('.', import.meta.url).pathname
const out = process.env.OUT || here + 'out/'
fs.mkdirSync(out, { recursive: true })
const PKG = 'app.watchski'
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 5e7, timeout: 60000 }).trim()
const sh = (s) => adb('shell', s)
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
let bad = 0
const ok = (name, yes, more = '') => { console.log(yes ? 'ok  ' : 'FAIL', name, yes ? '' : more); if (!yes) bad++ }
const until = async (f, ms = 20000) => { const end = Date.now() + ms; let v; let err; while (Date.now() < end) { try { v = await f(); if (v) return v } catch (e) { err = e } await wait(300) } return v || (err && `(${err.message})` ? null : v) }
const shot = (n) => fs.writeFileSync(`${out}${n}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 5e7 }))

// ---- the net as the emulator sees it: a proxy that knows two made-up hosts and nothing else
const seen = []; const rows = []; const share = { on: false }; let down = false; let strangers = 0
const site = https.createServer({ key: fs.readFileSync(here + 'made/page.key'), cert: fs.readFileSync(here + 'made/page.pem') }, async (q, r) => {
  const b = []; for await (const c of q) b.push(c); const body = Buffer.concat(b).toString()
  seen.push(`${q.headers.host} ${q.method} ${q.url}`)
  const json = (o) => { r.writeHead(200, { 'content-type': 'application/json' }); r.end(JSON.stringify(o)) }
  const day = () => ({ share: { on: share.on, until: share.on ? Date.now() + 3600000 : 0 }, last: 1 })
  if (q.url === '/') { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return r.end(fs.readFileSync(here + 'page.html')) }
  if (q.url.startsWith('/api/') && !q.url.startsWith('/api/file') && q.headers.authorization !== 'Bearer ABCDEFGH.' + '2'.repeat(32)) { r.writeHead(401); return r.end('{}') }
  if (q.url === '/api/share') { share.on = JSON.parse(body).on; return json(day()) }
  if (q.url === '/api/track') { rows.push(...JSON.parse(body).rows.split('\n')); return json(day()) }
  if (q.url === '/api/file/abc/day.gpx') { r.writeHead(200, { 'content-type': 'application/gpx+xml', 'content-disposition': 'attachment' }); return r.end('<gpx/>') }
  r.writeHead(404); r.end()
}).on('tlsClientError', () => { strangers++ }).listen(0)
const proxy = http.createServer((q, r) => { r.writeHead(502); r.end() }).on('connect', (q, c) => {
  if (down || !/^(ski|other)\.example\.com:443$/.test(q.url)) return c.end('HTTP/1.1 502 no\r\n\r\n')
  const s = net.connect(site.address().port, '127.0.0.1', () => { c.write('HTTP/1.1 200 ok\r\n\r\n'); s.pipe(c); c.pipe(s) }); s.on('error', () => c.destroy()); c.on('error', () => s.destroy())
}).listen(0)
await wait(200)

// ---- both web views, through the test build's developer port
async function views() {
  const pid = sh(`pidof ${PKG}`).split(' ')[0]
  adb('forward', 'tcp:9333', `localabstract:webview_devtools_remote_${pid}`)
  return (await fetch('http://127.0.0.1:9333/json')).json()
}
const own = 'appassets.androidplatform.net'
async function run(where, code, pressed = false) {
  const v = (await views()).find((t) => t.type === 'page' && t.url.includes(where))
  if (!v) throw new Error('no page ' + where)
  const ws = new WebSocket(v.webSocketDebuggerUrl)
  return new Promise((done, no) => {
    const t = setTimeout(() => { ws.close(); no(new Error('silent')) }, 8000)
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: code, awaitPromise: true, returnByValue: true, userGesture: pressed } }))
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id !== 1) return; clearTimeout(t); ws.close(); if (m.result.exceptionDetails) no(new Error(m.result.exceptionDetails.exception?.description || 'threw')); else done(m.result.result.value) }
    ws.onerror = () => { clearTimeout(t); no(new Error('no line')) }
  })
}
const app = (c) => run(own, c)
const page = (c) => run('ski.example.com', c)
const click = (q) => app(`(()=>{const b=document.querySelector(${JSON.stringify(q)});b.click();return true})()`)
const link = (host, o) => `tomamuski://${host}?c=${encodeURIComponent(Buffer.from(JSON.stringify(o)).toString('base64'))}`
const view = (u) => sh(`am start -W -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d '${u}' ${PKG}`)

try {
  sh(`settings put global http_proxy 10.0.2.2:${proxy.address().port}`)
  adb('install', '-r', process.argv[2])
  for (const q of ['ACCESS_FINE_LOCATION', 'ACCESS_COARSE_LOCATION', 'POST_NOTIFICATIONS']) try { sh(`pm grant ${PKG} android.permission.${q}`) } catch { /* not on this version */ }
  sh(`am start -W -n ${PKG}/.phone.MainActivity`)
  ok('the app opens', await until(() => app('window.ready===true')))
  ok('the web view can draw lessons', await until(() => app("!!document.createElement('canvas').getContext('webgl2')")))
  shot('1-ski')
  ok('nothing goes out by itself', seen.length === 0, seen.join())

  await click('[data-go=group]'); await wait(500); shot('2-door')
  view(link('open', { site: 'https://ski.example.com', hash: 'ABCDE23456' }))
  ok('a link is a question first', await until(() => app("document.querySelector('dialog').open&&document.querySelector('dialog').innerText.includes('ski.example.com')")))
  shot('3-question'); ok('nothing is asked of the page before the yes', seen.length === 0, seen.join())
  await click('dialog [value=yes]')
  ok('the page opens in the app', await until(() => page('window.saw&&saw.app')))
  ok('with the code of the invitation', await page('saw.hash') === '#ABCDE23456')
  ok('the page has no way into the app', await page('saw.bridge') === 'undefined')
  ok('the app connects by itself', await until(() => app("JSON.parse(Phone.share()).linked==='ski.example.com'")))
  ok('and tells the page', await until(() => page("saw.said.some((o)=>o.linked==='ABCDEFGH')")), JSON.stringify(await page('saw.said')))
  await wait(700); shot('4-page')
  const size = await page('[innerWidth,innerHeight,document.visibilityState]'); const whole = await app('[innerWidth,innerHeight,document.querySelector("nav").getBoundingClientRect().height]')
  ok('the page ends where the app\'s bar begins', Math.abs(whole[1] - whole[2] - size[1]) < 2.5 && size[2] === 'visible', JSON.stringify([size, whole]))
  ok('no other site inside', await page("fetch('https://other.example.com/').then(()=>'yes',()=>'no')") === 'no' && !seen.some((x) => x.startsWith('other')))
  const front = () => sh('dumpsys activity activities | grep -E "topResumedActivity|mResumedActivity" | head -1')
  await run('ski.example.com', "location.href='https://other.example.com/?by=itself';1", false).catch(() => {}); await wait(1500)
  ok('the page cannot leave by itself', await page("location.host") === 'ski.example.com' && front().includes(PKG), front())
  await run('ski.example.com', "document.getElementById('away').click();1", true).catch(() => {})
  ok('a link that is pressed opens the browser', await until(() => !front().includes(PKG)), front())
  sh(`am start -W -n ${PKG}/.phone.MainActivity`); await wait(1500); ok('and the page is still there', await until(() => page("document.visibilityState==='visible'")))

  await page('saw.card=true'); sh('input keyevent 4'); await wait(700)
  ok('back goes to the page first', await page('saw.card===false') && await app("document.querySelector('nav [aria-current]').dataset.go") === 'group')
  sh('input keyevent 4')
  ok('then to the ski page', await until(() => app("document.querySelector('nav [aria-current]').dataset.go==='ski'")))
  ok('where the page is out of sight', await until(() => page("document.visibilityState==='hidden'")))

  await click('[data-do=start]')
  ok('recording asks about sharing', await until(() => app("!!document.querySelector('[data-do=shareon]')")))
  ok('not shared before the answer', !seen.some((x) => x.includes('/api/share')))
  for (let i = 0; i < 6; i++) { adb('emu', 'geo', 'fix', String(142.62 + i * 1e-4), '43.07', '700', '9'); await wait(1000) }
  ok('positions are recorded', await until(() => app('Phone.read(Phone.recording(),0).split("\\n").length>2')))
  shot('5-ask'); await click('[data-do=shareon]')
  ok('sharing starts', await until(() => share.on))
  for (let i = 0; i < 22; i++) { adb('emu', 'geo', 'fix', String(142.621 + i * 1e-4), '43.07', '700', '9'); await wait(1000) }
  ok('rows arrive', await until(() => rows.length > 3), String(rows.length)); shot('6-sharing')
  ok('the notification says so', await until(() => sh('dumpsys notification --noredact').includes('分享位置中')))
  sh('input keyevent 223'); await wait(1500); const n = rows.length
  for (let i = 0; i < 24; i++) { adb('emu', 'geo', 'fix', String(142.624 + i * 1e-4), '43.07', '700', '9'); await wait(1000) }
  ok('also with the screen off', rows.length > n, `${n} ${rows.length}`)
  sh('input keyevent 224'); sh('wm dismiss-keyguard'); await wait(1500)
  await until(() => app('1')); await click('[data-do=shareoff]')
  ok('sharing stops on the page too', await until(() => !share.on))

  await click('[data-go=group]')
  ok('the page is as it was left', await until(() => page("document.visibilityState==='visible'&&saw.hash==='#ABCDE23456'")))
  await page("document.getElementById('name').focus();1"); await wait(500)
  const spot = await page("(()=>{const r=document.getElementById('name').getBoundingClientRect();return [r.left+40,r.top+r.height/2,devicePixelRatio]})()")
  const top = Number((/(?:statusBars|STATUS_BAR)[^\n]*?frame=\[0,0\]\[\d+,(\d+)\]/.exec(sh('dumpsys window | grep -E "statusBars|STATUS_BAR" || true')) || [0, 0])[1]) || 0
  sh(`input tap ${Math.round(spot[0] * spot[2])} ${Math.round(spot[1] * spot[2] + top)}`); await wait(2500); shot('7-typing')
  const typing = await page('innerHeight'); ok('the keyboard does not cover the page', typing < size[1] - 60, `${typing} ${size[1]}`)
  sh('input keyevent 4'); await wait(1200)
  await run('ski.example.com', "document.getElementById('pic').click();1", true); await wait(3000); shot('8-picture')
  const top2 = front()
  ok('the picture chooser opens', /documentsui|photopicker|intentresolver|ResolverActivity|PickActivity|GetContent/i.test(top2), top2)
  sh('input keyevent 4'); await wait(1500)
  ok('and may be left without a picture', await until(() => page('typeof saw.picked==="undefined"')))
  strangers = 0
  await page("location.href='/api/file/abc/day.gpx';1").catch(() => {})
  ok("a file goes to the phone's own downloader", await until(() => strangers > 0 || sh('ls /sdcard/Download').includes('day.gpx') || /providers\.downloads\/\.DownloadJobService/.test(sh('dumpsys jobscheduler')), 20000)) // it waits: the made-up net here is none that it trusts
  ok('and the page stays', await page("location.pathname==='/'"))

  sh(`am force-stop ${PKG}`); down = true; sh(`am start -W -n ${PKG}/.phone.MainActivity`)
  await until(() => app('window.ready===true')); await click('[data-go=group]')
  ok('without signal it says so', await until(() => app("!!document.querySelector('[data-do=again]')"), 30000)); shot('9-nosignal')
  await click('[data-go=ski]'); ok('and the rest works', await app("!!document.querySelector('[data-do=pick]')"))
  down = false; await click('[data-go=group]')
  ok('and it comes back, still joined', await until(() => page("localStorage.getItem('me')==='ABCDEFGH'&&saw.hash===''")))
  await click('[data-go=learn]'); await wait(400); shot('10-learn')
  await app("go('lesson',{id:'heel'});1"); ok('a lesson plays', await until(() => app('!!(page.r&&page.r.p)'), 60000)); await wait(6000); shot('11-lesson')
  await click('[data-do=back]').catch(() => {})
  await app('Phone.groupForget();1')
  ok('removed: nothing is left', await until(() => app("JSON.parse(Phone.group()).site===''&&JSON.parse(Phone.share()).linked===''")))
  const log = adb('logcat', '-d'); ok('no crash', !log.includes(`Process: ${PKG}`)); ok('no key in the log', !log.includes('2'.repeat(32)))
} catch (e) { console.log('FAIL stopped:', e.stack); bad++; try { shot('0-stopped') } catch { /* no device */ } }
fs.writeFileSync(out + 'logcat.txt', adb('logcat', '-d').split('\n').filter((l) => /watchski|AndroidRuntime|chromium|cr_/i.test(l)).slice(-400).join('\n').replaceAll('2'.repeat(32), '(key)'))
console.log(bad ? `${bad} wrong` : 'all right')
process.exit(bad ? 1 : 0)
