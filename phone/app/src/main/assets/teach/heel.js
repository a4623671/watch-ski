// The movement of the heel side slip: what the edge does, what the speed does, and the body that fits both.
import { pose, pull, SLOPE, RAD } from './body.js'

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const ease = (t) => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u) }
export const STAND = 18 // degrees of edge that hold the rider still
export const FLAT = 3 // below this the lower edge touches the snow

// how the body answers: lower and further back while braking, taller while sliding
const shape = (edge, slow) => {
  const open = clamp((12 - edge) / 6, 0, 1)
  return { knee: 139 - slow * 27 + open * 6, ankle: 17 - slow * 4, trunk: 12 + slow * 4, arms: 0.1 }
}
export const bodyFor = (edge, acc, low = clamp(-acc / 1.6, 0, 1), more = {}) => pose({ theta: SLOPE, edge: edge * RAD, acc, ...shape(edge, low), ...more })
// sinks quickly when the brake comes on, rises slowly afterwards
export const sink = (low, acc, dt) => { const want = clamp(-acc / 1.6, 0, 1); return low + (want - low) * (1 - Math.exp(-dt / (want > low ? 0.16 : 0.75))) }

export const PHASES = [
  { key: 'stand', name: '站穩', from: 0, to: 2.1, say: '腳尖抬起，腳跟踩住，板子就不動', more: '膝蓋微彎，小腿靠著後面的靠背，眼睛看遠方。' },
  { key: 'release', name: '放低', from: 2.1, to: 4.1, say: '腳尖慢慢放低一點，板子開始滑', more: '臀部和膝蓋跟著往板子上方移一點。只放一點點，不能放到全平。' },
  { key: 'slide', name: '等速滑', from: 4.1, to: 7, say: '腳尖停在中間，用一樣的速度往下滑', more: '兩腳出一樣的力，板子才會橫著直直往下。' },
  { key: 'stop', name: '煞車', from: 7, to: 10, say: '腳尖抬起，膝蓋彎，像要坐下', more: '臀部往後、往下坐，腳跟壓進雪裡。雪會把你往上坡推，就慢下來停住。' },
]
export const LENGTH = 10
const KEYS = [[0, STAND], [2.1, STAND], [3.2, 7], [3.9, 7], [4.5, 10], [7, 10], [7.9, 17], [8.5, 21], [9.1, 21], [9.9, STAND], [10.1, STAND]]
const edgeAt = (t) => { const i = Math.max(0, KEYS.findIndex((k) => k[0] > t) - 1); const [a, b] = [KEYS[i], KEYS[i + 1]]; return a[1] + (b[1] - a[1]) * ease((t - a[0]) / (b[0] - a[0])) }

// the whole slide worked out once, 120 steps a second
export function timeline() {
  const dt = 1 / 120
  const n = Math.round(LENGTH / dt) + 1
  const edge = []
  const v = [0]
  const x = [0]
  const raw = []
  for (let i = 0; i < n; i++) {
    edge.push(edgeAt(i * dt))
    const a = pull(edge[i])
    const next = Math.max(0, v[i] + a * dt)
    raw.push((next - v[i]) / dt)
    v.push(next)
    x.push(x[i] + next * dt)
  }
  const acc = raw.map((_, i) => { // muscles do not jerk: the body answers over a few tenths of a second
    let s = 0
    let w = 0
    for (let k = -42; k <= 42; k += 2) { const g = Math.exp(-((k / 17) ** 2) / 2); s += (raw[clamp(i + k, 0, n - 1)]) * g; w += g }
    return s / w
  })
  const low = []
  for (let i = 0; i < n; i++) low.push(sink(i ? low[i - 1] : 0, acc[i], dt))
  const at = (list, t) => { const p = clamp(t / dt, 0, n - 1); const i = Math.min(n - 2, Math.floor(p)); return list[i] + (list[i + 1] - list[i]) * (p - i) }
  return { edge: (t) => at(edge, t), v: (t) => at(v, t), x: (t) => at(x, t), acc: (t) => at(acc, t), low: (t) => at(low, t), total: x[n - 1], top: Math.max(...v) }
}

// between two worked-out bodies
const part = (a, b, t) => (typeof a === 'number' ? a + (b - a) * t : Array.isArray(a) ? a.map((v, i) => part(v, b[i], t)) : Object.fromEntries(Object.keys(a).map((k) => [k, part(a[k], b[k], t)])))
export function keeper(make, step = 0.05) {
  const kept = new Map()
  const get = (i) => { if (!kept.has(i)) kept.set(i, make(i * step)); return kept.get(i) }
  return (t) => { const i = Math.floor(t / step); return part(get(i), get(i + 1), t / step - i) }
}

// what the sole feels: share of the weight on the heel, and which way the toes are going
export function feel(edge, acc) {
  return { heel: clamp(0.52 + (edge - 5) * 0.03, 0.5, 1), toes: edge >= 14 ? clamp((edge - 10) / 10, 0, 1) : edge < 9 ? -clamp((12 - edge) / 7, 0, 1) : 0, brake: clamp(-acc / 2.6, 0, 1) }
}
