// What the app keeps on the watch: today's record, the chosen lodging, and the background altitude rows.
import { readFileSync, writeFileSync, rmSync } from '@zos/fs'

const read = (name) => {
  try {
    const t = readFileSync({ path: name, options: { encoding: 'utf8' } })
    return typeof t === 'string' && t ? JSON.parse(t) : null
  } catch (e) { return null }
}
const write = (name, data) => {
  try { writeFileSync({ path: name, data: JSON.stringify(data), options: { encoding: 'utf8' } }) } catch (e) { console.log('save failed', name) }
}
// Two copies in turn: if the watch dies while writing one, the other still opens.
let turn = 0
export function loadDay() {
  const a = read('day0.json')
  const b = read('day1.json')
  const best = !a ? b : !b ? a : a.n > b.n ? a : b
  turn = best ? best.n + 1 : 0
  return best ? best.v : {}
}
export function saveDay(v) { write(`day${turn % 2}.json`, { n: turn, v }); turn++ }
export const loadRows = () => { const r = read('alt.json'); return Array.isArray(r) ? r : [] }
export const saveRows = (rows) => write('alt.json', rows)
export const clearRows = () => { try { rmSync({ path: 'alt.json' }) } catch (e) { /* none yet */ } }
