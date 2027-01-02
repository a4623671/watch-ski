// Two pictures of what the feet do. Both are drawn from the same numbers, so they can never disagree.
// A foot: { tilt: -1..1 (1 = toes pulled up, heel pressed; -1 = the other way round), heel: 0..1, toe: 0..1, share: 0..100, bad }
const INK = { down: '#d9430a', up: '#0b7f46', bad: '#c9173a', dark: '#14213d', soft: '#51607f' }
const sign = (x, y, up, word, c) => { // a word with its arrow; x is the middle, y the tip of the arrow
  const d = up ? 1 : -1
  const box = up ? y + 52 : y - 86
  return `<g fill="${c}"><path d="M${x} ${y}l${21} ${22 * d}h-12v${28 * d}h-18v${-28 * d}h-12z"/><rect x="${x - 19}" y="${box}" width="38" height="36" rx="10"/><text x="${x}" y="${box + 26}" text-anchor="middle" font-size="25" font-weight="700" fill="#fff">${word}</text></g>`
}
const SHOE = {
  boot: '<path d="M-44 0C-49-9-47-20-43-28L-46-78C-46-86 2-88 4-80L8-44C17-36 38-31 50-20C57-13 57-4 53 0Z" fill="#33405f"/><path d="M-46-70C-30-76-8-77 5-72" fill="none" stroke="#5b6a8e" stroke-width="5"/><path d="M-43 0h95" stroke="#fff" stroke-width="5"/><path d="M-50 2L-56-62" stroke="#14213d" stroke-width="7" stroke-linecap="round"/><path d="M-47-36C-25-33-4-38 9-47" fill="none" stroke="#f0718c" stroke-width="9" stroke-linecap="round"/><path d="M28-32C38-25 45-16 47-4" fill="none" stroke="#f0718c" stroke-width="8" stroke-linecap="round"/>',
  foot: '<path d="M-42-1C-47-12-43-22-40-30L-41-78H-8L-6-46C4-36 24-28 42-20C52-16 56-8 52-1Z" fill="#f3c9a8" stroke="#a8714b" stroke-width="2.5" stroke-linejoin="round"/><path d="M-44-78H-5V-60H-43Z" fill="#33405f"/>',
}
/** From the side, toes to the right: which end is pressed and which is pulled up. */
export function hookView(f, { shoe = 'boot' } = {}) {
  const a = -f.tilt * (shoe === 'boot' ? 17 : 21)
  const board = shoe === 'boot'
  const pivot = f.tilt >= 0 ? (board ? -62 : -36) : (board ? 70 : 42)
  const on = Math.abs(f.tilt) > 0.35
  const heel = f.tilt > 0
  const c = f.bad ? [INK.bad, INK.bad] : [INK.down, INK.up]
  return `<svg viewBox="0 30 190 156" role="img" aria-label="${on ? (heel ? '腳跟踩，腳尖鉤' : '腳尖踩，腳跟鉤') : '整個腳底踩平'}">
  <rect x="0" y="166" width="190" height="20" rx="8" fill="${board ? '#e3edf8' : '#efe7dc'}"/>
  <g transform="translate(95 ${board ? 158 : 166}) rotate(${a.toFixed(1)} ${pivot} ${board ? 8 : 0}) scale(.94)">${board ? '<rect x="-62" y="0" width="132" height="9" rx="4.5" fill="#ffcf4a" stroke="#14213d" stroke-width="2"/>' : ''}${SHOE[shoe]}</g>
  ${on ? sign(heel ? 22 : 168, heel ? 156 : 156, false, '踩', c[0]) + sign(heel ? 168 : 22, heel ? 34 : 34, true, '鉤', c[1]) : ''}</svg>`
}

const SOLE = 'M-13 -24C-13 -37 -6 -41 1 -41C9 -41 14 -34 13 -22C12 -11 9 -6 9 2C9 10 12 16 11 25C10 34 5 38 -1 38C-8 38 -12 33 -12 25C-12 14 -13 -12 -13 -24Z'
export const STEPS = [['沒壓', '#dfe5ee'], ['輕', '#ffd75e'], ['中', '#f5821f'], ['重', '#b3121d']]
export const level = (v) => (v < 0.15 ? 0 : v < 0.4 ? 1 : v < 0.7 ? 2 : 3)
/** From above: where the sole is pressed, in three clear steps. left: a left foot */
export function pressView(f, { left = true } = {}) {
  const id = `s${left ? 'l' : 'r'}`
  const mid = Math.min(f.heel, f.toe)
  const word = (v) => STEPS[level(v)][0]
  const side = left ? 1 : -1
  const at = 95 - side * 22
  const tx = 95 + side * 46
  const end = left ? 'start' : 'end'
  const line = (y, name, v) => `<text x="${tx}" y="${y}" text-anchor="${end}" font-size="21" font-weight="700" fill="${INK.dark}">${name}</text><text x="${tx}" y="${y + 25}" text-anchor="${end}" font-size="21" fill="${INK.soft}">${word(v)}</text>`
  return `<svg viewBox="0 6 190 190" role="img" aria-label="腳尖${word(f.toe)}，腳跟${word(f.heel)}"><g transform="translate(${at} 101) scale(${-side * 2.25} 2.25)"><clipPath id="${id}"><path d="${SOLE}"/></clipPath><g clip-path="url(#${id})"><rect x="-20" y="-44" width="40" height="36" fill="${STEPS[level(f.toe)][1]}"/><rect x="-20" y="-8" width="40" height="20" fill="${STEPS[level(mid)][1]}"/><rect x="-20" y="12" width="40" height="30" fill="${STEPS[level(f.heel)][1]}"/></g><path d="${SOLE}" fill="none" stroke="${INK.dark}" stroke-width="1.5"/></g>${line(48, '腳尖', f.toe)}${line(140, '腳跟', f.heel)}</svg>`
}
