// Level, lodging, stance, and the one thing the phone needs to keep recording in a pocket.
import { map, LEVELS } from './engine.js'
import { phone } from './phone.js'
import { LEVEL } from './words.js'
import { section } from './share.js'
import { named } from '../ski/names.js'

export function mountSettings(root, { prefs, save, version, ask, open }) {
  function paint() {
    const p = prefs()
    const s = phone.state()
    const pick = (name, list, now) => `<div class="choices" role="group">${list.map(([v, t]) => `<button data-set="${name}" data-v="${v}" aria-pressed="${String(v) === String(now)}">${t}</button>`).join('')}</div>`
    root.className = 'screen settings'
    root.innerHTML = `<header class="big"><h1>設定</h1></header>
      <section class="need ${s.battery && s.location ? 'ok' : ''}"><h2>${s.battery && s.location ? '關掉螢幕也能紀錄' : '讓手機在口袋裡也能紀錄'}</h2>
        ${s.location ? '' : '<p>先允許精確位置。</p><button data-do="location" class="main">允許位置</button>'}
        ${s.location && !s.battery ? '<p>有些手機（像 vivo）會關掉背景的 App。按下面這顆，再選「允許」就好。</p><button data-do="battery" class="main">允許在背景執行</button>' : ''}
        ${s.location && s.battery ? `<p>定位和背景執行都開好了。</p>` : ''}
        <details><summary>紀錄還是中斷的話</summary><p>到手機的「設定」搜尋「後台耗電」，把這個 App 改成允許高耗電。</p><button data-do="settings" class="plain">打開手機的 App 設定</button></details></section>
      <h2 class="sec">推薦到哪個難度</h2>${pick('level', LEVELS.map((l) => [l, LEVEL[l]]), p.level || 2)}
      <h2 class="sec">單板站法</h2>${pick('front', [['left', '左腳在前'], ['right', '右腳在前']], p.front || 'left')}<p class="foot">不知道的話，想像在地板滑一小段：先踩出去的那隻腳通常在前。</p>
      <h2 class="sec">回哪間飯店</h2>${pick('place', map.places.map((q, i) => [i, named(q)]), p.place || 0)}
      ${section(phone.group().site)}
      <h2 class="sec">關於</h2><p class="about">雪道和纜車的位置：© OpenStreetMap contributors（ODbL 1.0）。雪道編號、難度和纜車時間來自星野 TOMAMU 雪場官網，2027 年 1 月 2 日查的。</p><p class="about">這不是雪場的官方 App，也不是救援工具。請以現場的路標、繩索和巡邏員為準。</p><p class="about">版本 ${version}</p>`
  }
  root.onclick = async (ev) => {
    const b = ev.target.closest('button')
    if (!b) return
    const d = b.dataset
    if (d.set) { save({ [d.set]: d.set === 'front' ? d.v : Number(d.v) }); paint() }
    if (d.do === 'battery') phone.askBattery()
    if (d.do === 'location') phone.askLocation()
    if (d.do === 'settings') phone.openSettings()
    if (d.do === 'look') open('group')
    if (d.do === 'forget' && await ask('從 App 移除這個團？', '位置不會再傳過去，這支手機也會登出。已經傳過去的紀錄會留在網頁上，要刪除的話，先到「大家」的「我的」刪。', '移除')) { phone.groupForget(); setTimeout(paint, 300) }
  }
  paint()
  return { paint, close() { root.onclick = null } }
}
