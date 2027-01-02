// 「大家」: room for the group's own web page, which the phone lays over this one. This page shows while that one can't.
import { phone } from './phone.js'
import { esc } from './words.js'

export function mountGroup(root, { bar }) {
  root.className = 'screen group'
  let shown = ''
  let wrong = false
  const door = () => `<header class="big"><h1>大家</h1></header><div class="text in">
    <p class="aim">看同團的人在哪條雪道，比一比今天的紀錄。</p>
    <form class="paste"><label for="link">貼上邀請連結</label><input id="link" type="text" inputmode="url" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="https://">
      <p class="warn" role="alert">${wrong ? '這裡面沒有邀請連結，請整段複製再貼一次。' : ''}</p><button class="main" type="submit">打開</button></form>
    <h2>邀請連結在哪裡</h2><p>開團的人在滑雪網頁的「我的」按「複製邀請連結」，再傳給你。</p>
    <h2>誰看得到我</h2><p>只有同團的人。加入後還不會分享位置，每次開始紀錄時 App 會問你。</p></div>`
  const wait = (g) => `<div class="middle"><p class="busy">正在打開滑雪網頁</p><p class="hint">${esc(g.site)}</p></div>`
  const cut = () => `<div class="middle"><b>現在連不上滑雪網頁</b><p>雪道圖、你的紀錄和教學照常可以用。分享中的位置會先存著，有訊號再傳。</p><button data-do="again" class="main">再試一次</button></div>`
  function paint() {
    const g = phone.group()
    const html = !g.site ? door() : g.view === 'failed' ? cut() : wait(g)
    const typed = root.querySelector('input')
    if (html !== shown) { const was = typed ? typed.value : ''; shown = html; root.innerHTML = html; const now = root.querySelector('input'); if (now) now.value = was }
    if (g.site && g.view !== 'failed' && !document.querySelector('dialog').open) phone.groupShow(bar.getBoundingClientRect().height)
  }
  root.onsubmit = (e) => {
    e.preventDefault()
    root.querySelector('input').blur()
    wrong = !phone.groupPaste(root.querySelector('input').value)
    paint()
    if (!wrong) window.onResume2() // the question comes from there
  }
  root.onclick = (e) => { if (e.target.closest('[data-do=again]')) { phone.groupShow(bar.getBoundingClientRect().height); paint() } }
  if (phone.group().site) phone.groupShow(bar.getBoundingClientRect().height) // also tries again after a failure
  paint()
  return { paint, close() { phone.groupHide(); root.onclick = null; root.onsubmit = null } }
}
