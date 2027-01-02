// Sharing the position with the group's page: asked anew with every recording, always visible while it is on.
import { phone } from './phone.js'
import { esc, hm } from './words.js'

const NOTE = {
  late: '今天過了晚上 8 點，明天再分享。',
  over: '今天的分享時間到了，已經停止。',
  stopped: '你在網頁上停止了分享。',
  gone: '分享停了，網頁不再收這支手機的位置。可能是團結束了、你離開了，或改用別支手機傳。到「大家」就能重新連接。',
}
const look = '<button data-do="look" class="plain">看大家在哪</button>'

// one strip on the ski page; nothing at all for somebody who never linked a page
export function strip(s, { live, asked }) {
  if (!s.linked) return s.note ? `<div class="card share"><p>${NOTE[s.note] || ''}</p><div class="row"><button data-do="noted" class="plain">知道了</button></div></div>` : ''
  if (!live) return `<div class="card share"><p>${s.note === 'late' || s.note === 'over' ? NOTE[s.note] : '開始紀錄後，會問你今天要不要分享位置。'}</p><div class="row">${look}</div></div>`
  if (s.on) {
    const quiet = s.until && s.last && Date.now() - s.last > 120000
    const text = !s.until ? '等有訊號就開始傳' : quiet ? `沒訊號，先存著（${hm(s.last)}）` : '同團的人看得到你'
    return `<div class="card share live"><p><b>${s.until ? `分享中，到 ${hm(s.until)}` : '分享已打開'}</b><span>${text}</span></p><div class="row"><button data-do="shareoff" class="plain">停止分享</button><button data-do="look" class="plain">看大家</button></div></div>`
  }
  if (!asked) return '<div class="card share ask"><p><b>今天要分享位置嗎？</b><span>同團的人會看到你在哪條雪道，日本時間晚上 8 點自動停。</span></p><div class="row"><button data-do="sharenot" class="plain">不分享</button><button data-do="shareon" class="main">分享位置</button></div></div>'
  return `<div class="card share"><p>${NOTE[s.note] || '現在沒有分享位置。'}</p><div class="row">${s.note === 'late' || s.note === 'over' ? '' : '<button data-do="shareon" class="plain">分享位置</button>'}${look}</div></div>`
}

// A page asked to be linked. Any page can ask, so its name is shown and nothing happens before the yes.
let asking = false
export async function answerLink(ask) {
  const s = phone.share()
  if (asking || !(s.asking || s.odd)) return false
  asking = true
  if (s.odd) { await ask('這個連結不能用', '請回到滑雪網頁，再按一次打開 App 的按鈕。', '知道了', true); phone.linkAnswer(false) } else {
    const old = s.linked && s.linked !== s.asking ? `原本連的 ${s.linked} 會解除。` : ''
    const yes = s.opens ? await ask('要在 App 打開這個滑雪網頁嗎？', `${s.asking}\n它會放在「大家」這頁。加入之後，每次開始紀錄，App 都會先問你要不要分享位置。${old}`, '打開')
      : await ask('要把滑雪位置傳到這個網頁嗎？', `${s.asking}\n只有同團的人看得到。每次開始紀錄，App 都會先問你要不要分享。${old}`, '可以')
    phone.linkAnswer(yes)
  }
  asking = false
  return !s.odd
}

export const section = (site) => `<h2 class="sec">同團的滑雪網頁</h2>${site ? `<p class="about">${esc(site)}</p><div class="row in"><button data-do="look" class="plain">打開「大家」</button><button data-do="forget" class="plain">從 App 移除</button></div>` : '<p class="about">還沒有加入。到「大家」貼上邀請連結就可以。沒有加入時，位置不會離開手機。</p>'}`
export const promise = (s) => (s.linked ? '紀錄存在這支手機裡。你打開分享的時候，位置也會傳到同團的網頁。' : '紀錄只存在這支手機裡，不會上傳。')
