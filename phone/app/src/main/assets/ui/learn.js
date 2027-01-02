// The courses.
import { COURSES } from '../teach/lessons.js'
import { JTURN } from '../teach/jturn.js'

export function mountLearn(root, { prefs, save, open }) {
  function paint() {
    const kind = prefs().kind || 'board'
    root.className = 'screen learn'
    root.innerHTML = `<header class="big"><h1>教學</h1><div class="kinds" role="group"><button data-kind="board" aria-pressed="${kind === 'board'}">單板</button><button data-kind="ski" aria-pressed="${kind === 'ski'}">雙板</button></div></header>
      ${kind === 'board' ? `<ol class="courses"><li><button data-lesson="${JTURN.id}" class="ready new"><i>樣本</i><div><b>${JTURN.name}（${JTURN.alias}）</b><span>新的教法：一次只看一個動作</span></div><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button></li></ol>` : ''}<ol class="courses">${COURSES[kind].map((c, i) => `<li><button data-lesson="${c.id}" class="ready"><i>${i + 1}</i><div><b>${c.name}</b><span>${c.aim}</span></div><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button></li>`).join('')}</ol>
      <p class="foot">${kind === 'board' ? '照順序學最順。前兩課在平地就能練。' : '雙板只放最基本的 4 課，照順序學。'}</p>`
  }
  root.onclick = (ev) => {
    const b = ev.target.closest('button')
    if (!b) return
    if (b.dataset.kind) { save({ kind: b.dataset.kind }); paint() }
    if (b.dataset.lesson) open('lesson', { id: b.dataset.lesson })
  }
  paint()
  return { close() { root.onclick = null } }
}
