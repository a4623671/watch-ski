// Ties the pages together.
import { load, store } from './ui/phone.js'
import { createEngine } from './ui/engine.js'
import { mountSki } from './ui/ski.js'
import { mountRecords } from './ui/records.js'
import { mountLearn } from './ui/learn.js'
import { mountSettings } from './ui/settings.js'
import { answerLink } from './ui/share.js'
import { mountLesson } from './teach/player.js'

const VERSION = '0.3.0'
const NAV = [
  ['ski', '滑雪', '<path d="M3 19l6.5-12 4 7 2.5-4 5 9z"/>'],
  ['records', '紀錄', '<path d="M4 19V11M10 19V5M16 19v-6M21 19H2.5"/>'],
  ['learn', '教學', '<path d="M12 6.5C10 5 7 4.5 3.5 4.8v13c3.500-.3 6.500.2 8.500 1.700 2-1.500 5-2 8.500-1.700v-13C17 4.500 14 5 12 6.500zM12 6.500v13"/>'],
  ['settings', '設定', '<path d="M4 7h9M18 7h2M4 17h2M11 17h9"/><circle cx="15.500" cy="7" r="2.500"/><circle cx="8.500" cy="17" r="2.500"/>'],
]
const app = document.getElementById('app')
app.innerHTML = `<main class="screen"></main><nav class="tabs">${NAV.map(([k, t, d]) => `<button data-go="${k}"><svg viewBox="0 0 24 24">${d}</svg>${t}</button>`).join('')}</nav><dialog><h2></h2><p></p><div class="row"><button value="no" class="plain">取消</button><button value="yes" class="main"></button></div></dialog>`
let state = load()
const prefs = () => state
const save = (v) => { state = { ...state, ...v }; store(state) }
let page = null
let name = ''

function ask(title, text, yes, only) { // one question at a time, in the app's own look
  const d = app.querySelector('dialog')
  d.querySelector('h2').textContent = title
  d.querySelector('p').textContent = text
  d.querySelector('[value=yes]').textContent = yes
  d.querySelector('[value=no]').hidden = Boolean(only)
  d.showModal()
  return new Promise((done) => { const end = (v) => { d.close(); d.onclick = null; d.oncancel = null; done(v) }; d.onclick = (e) => { const b = e.target.closest('button'); if (b) end(b.value === 'yes') }; d.oncancel = (e) => { e.preventDefault(); end(false) } })
}
const engine = createEngine(prefs, () => { if (name === 'ski' && page) page.paint() })

function open(where, opts = {}) {
  if (page && page.close) page.close()
  const old = app.querySelector('main')
  const root = document.createElement('main')
  old.replaceWith(root)
  name = where
  const tools = { engine, prefs, save, ask, open, version: VERSION, ...opts }
  page = where === 'ski' ? mountSki(root, tools) : where === 'records' ? mountRecords(root, tools) : where === 'learn' ? mountLearn(root, tools) : where === 'settings' ? mountSettings(root, tools) : mountLesson(root, { id: opts.id, prefs: state, save, leave: () => open('learn'), still: opts.still })
  app.querySelector('nav').hidden = where === 'lesson'
  app.querySelectorAll('nav button').forEach((b) => (b.dataset.go === where ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')))
  window.page = page
}
app.querySelector('nav').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && b.dataset.go !== name) open(b.dataset.go) })

// called by the phone
window.onFix = (line) => engine.fix(line.split(',').map((v) => (v === '' ? null : Number(v))))
window.onResume2 = () => { engine.wake(); if (name === 'settings') page.paint(); else if (name === 'ski') page.paint(true); if (!app.querySelector('dialog').open) answerLink(ask).then((done) => { if (done) { open('ski') } }) }
window.onBack = () => { // true: handled here
  if (app.querySelector('dialog').open) { app.querySelector('dialog').dispatchEvent(new Event('cancel', { cancelable: true })); return true }
  if (page && page.back && page.back()) return true
  if (name === 'lesson') { open('learn'); return true }
  if (name !== 'ski') { open('ski'); return true }
  return false
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) engine.wake() })
engine.wake()
open('ski')
window.onResume2()
Object.assign(window, { engine, go: open, ready: true })
