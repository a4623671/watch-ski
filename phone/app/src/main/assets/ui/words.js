// Numbers and times the way they are said.
export const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]))
export const far = (m) => (m >= 995 ? `${(m / 1000).toFixed(1)} 公里` : `${Math.max(10, Math.round(m / 10) * 10)} 公尺`)
export const km = (m) => (m / 1000).toFixed(1)
export const kmh = (v) => (v === null || v === undefined ? '–' : String(Math.round(v * 3.6)))
export const mins = (ms) => { const m = Math.max(1, Math.round(ms / 60000)); return m < 60 ? `${m} 分` : `${Math.floor(m / 60)} 小時${m % 60 ? ` ${m % 60} 分` : ''}` }
export const hm = (ms, zone) => new Date(ms + (zone === undefined ? -new Date(ms).getTimezoneOffset() * 60000 : zone * 3600000)).toISOString().slice(11, 16)
export const clockOf = (min) => `${Math.floor(min / 60)}:${String(Math.floor(min % 60)).padStart(2, '0')}`
export const LEVEL = { 1: '初心者', 2: '初級', 3: '中級', 4: '高級' }
export const dayName = (d) => { const [y, m, dd] = d.split('-').map(Number); return `${m} 月 ${dd} 日（${'日一二三四五六'[new Date(y, m - 1, dd).getDay()]}）` }
export const badge = (run) => `<i class="run d${run.d}">${run.no}</i>`
