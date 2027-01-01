// The courses.
import { COURSES } from '../teach/lessons.js'

export function mountLearn(root, { prefs, save, open }) {
  function paint() {
    const kind = prefs().kind || 'board'
    root.className = 'screen learn'
    root.innerHTML = `<header class="big"><h1>教學</h1><div class="kinds" role="group"><button data-kind="board" aria-pressed="${kind === 'board'}">單板</button><button data-kind="ski" aria-pressed="${kind === 'ski'}">雙板</button></div></header>
      <ol class="courses">${COURSES[kind].map((c, i) => `<li><button ${c.ready ? `data-lesson="${c.id}"` : 'disabled'} class="${c.ready ? 'ready' : ''}"><i>${i + 1}</i><div><b>${c.name}</b><span>${c.aim}</span>${c.ready ? '<em>可以試了</em>' : ''}</div>${c.ready ? '<svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>' : ''}</button></li>`).join('')}</ol>
      <p class="foot">先做了單板第 3 課當樣本。灰色的課還沒做。</p>`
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
