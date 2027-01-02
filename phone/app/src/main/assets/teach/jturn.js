// J turn: straight down, then one turn across the hill to a stop. The sample of the lesson form with one thing per step.
import { RAD, clamp, vec } from './body.js'
import { ride, keys, push } from './motion.js'
import { caught } from './heel.js'

const { V, add, sum } = vec
const deg = (f) => (t) => f(t) * RAD
const toeSpot = (p, i) => sum([p.feet[i].p, 1], [p.frame.across, 0.2], [p.frame.up, -0.02])

// each foot by itself: the front foot begins, the back foot follows
const hook = [keys([[0, 0], [2.7, 0], [3.6, 1], [20, 1]]), keys([[0, 0], [4.5, 0], [5.3, 1], [20, 1]])]
const share = keys([[0, 55], [2.6, 55], [3.5, 65], [4.6, 65], [5.8, 55], [6.6, 50], [20, 50]]) // of the front foot, a teaching value
const head = keys([[0, 90], [2.9, 90], [4.4, 62], [6.1, 24], [7.4, 8], [8.8, 4]])
const way = keys([[0, 90], [3.2, 90], [4.4, 74], [6.1, 40], [7.4, 27], [8.8, 26]])

const foot = (i, t) => {
  const k = hook[i](t)
  const s = (i ? 100 - share(t) : share(t)) / 100
  const hard = clamp((t - 6.2) / 1, 0, 1)
  return { tilt: k, heel: clamp(s * (0.62 + k * (0.75 + hard * 0.5)), 0, 1), toe: clamp(s * 0.62 * (1 - k), 0, 1), share: Math.round(i ? 100 - share(t) : share(t)) }
}

// the board gives way between the feet: degrees more or less than the whole board, front and back. Shown larger than in real life
const edge = keys([[0, 0.5], [2.8, 0.5], [4.4, 7], [6, 15], [7.4, 19], [8.8, 20]])
const bendAt = (t) => { const d = (hook[0](t) - hook[1](t)) * 13; return [d, -Math.min(edge(t), d)] }

const run = ride({
  theta: 7 * RAD, len: 8.8, cut: true, view: 'toes', look: { zoom: 1.1, up: 0.03 },
  heading: deg(head), course: deg(way), edge,
  speed: keys([[0, 1], [2.4, 2.1], [4.4, 2.4], [6.2, 2], [8.2, 0], [8.8, 0]]), front: (t) => share(t) / 100,
  phases: [
    { to: 2.6, name: '踩平', say: '板頭朝山下，兩腳踩平，直直滑', feet: ['踩平', '踩平'], active: [0, 1] },
    { to: 4.4, name: '前腳鉤', say: '前腳先鉤：腳尖往上，腳跟踩住', feet: ['腳尖鉤、腳跟踩', '還是踩平'], active: [0] },
    { to: 6.2, name: '後腳鉤', say: '後腳跟著鉤，板子就會轉過去', feet: ['繼續鉤著', '腳尖鉤、腳跟踩'], active: [1] },
    { to: 8.8, name: '坐低停', say: '兩腳都鉤住，坐低一點，停下來', feet: ['鉤住不放', '鉤住不放'], active: [0, 1] },
  ],
  body: (t) => {
    const g = clamp(head(t) + 90 - keys([[0, 90], [2.4, 88], [3.2, 50], [5, 15], [7, 30], [8.8, 60]])(t), -35, 82)
    const down = clamp((t - 6.2) / 1.2, 0, 1)
    return { gaze: g * RAD, twist: g * 0.3 * RAD, turnHips: g * 0.12 * RAD, knee: 146 - down * 46, ankle: 15 + down * 8, most: 168, arms: 0.16 }
  },
  marks: (t, q) => {
    const i = q.phase
    const p = q.p
    if (i === 0) return { arrows: [push(sum([p.frame.mid, 1], [p.frame.along, 0.82], [p.frame.n, 0.07]), p.frame.along, 0.5, 'weight')], words: [['nose', '直直往下', 'w']] }
    if (i === 3) return { arrows: [push(add(p.hips, sum([p.pelvis.f, 0.2], [V(0, 1, 0), 0.1])), V(0, -1, 0), 0.4, 'weight')], words: [['hips', '坐低', 'w']] }
    const k = i === 1 ? 0 : 1
    return { arrows: [push(sum([toeSpot(p, k), 1], [p.frame.across, 0.055], [p.frame.up, 0.03]), p.frame.up, 0.24, 'toes')], words: [[toeSpot(p, k), k ? '後腳鉤' : '前腳鉤', 't']] }
  },
})

const fall = caught(1, [['toe', '腳尖踩下去', 'x'], ['toeEdge', '板子卡住', 'x'], ['weight', '人往山下摔', 'x']])

export const JTURN = {
  id: 'jheel', name: 'J turn', alias: '後刃', kind: 'board', act: run, feetAt: (t) => [foot(0, t), foot(1, t)], bendAt,
  what: '直直滑下去，再轉一個彎停住。雪上的痕跡像一個 J。',
  home: {
    ask: '赤腳站在不滑的地板上，一手扶牆。不用裝備。',
    steps: [['兩腳踩平，膝蓋彎一點', [0, 0]], ['前腳腳尖鉤起來，數到 2', [1, 0]], ['後腳也鉤起來，數到 2', [1, 1]]],
    end: '兩腳慢慢放平，再做 5 次。站不穩就停，不要在樓梯或地毯邊緣做。',
  },
  wrong: { name: '腳尖踩下去會怎樣？', see: '山下那側的板邊會卡住雪，人往前摔。', fix: '還沒停住以前，兩腳的腳尖都要一直鉤著。', act: fall, feetAt: (t) => { const k = clamp((t - 0.6) / 1.3, 0, 1); const f = { tilt: 1 - k * 2, heel: 0.6 * (1 - k), toe: 0.8 * k, share: 50, bad: k > 0.5 }; return [f, f] }, feet: (f) => (f.tilt > 0.35 ? '鉤著' : f.tilt < -0.35 ? '腳尖踩下去' : '腳尖放低') },
  snow: ['找很緩、人少的地方，底下要有一段平地。', '出發前回頭看，上面沒有人再滑。', '直滑 2 到 3 公尺就開始鉤，停住後再來一次。'],
  more: [
    ['踩平', '兩腳一起踩著整片腳底，膝蓋彎一點。', '在兩腳中間，稍微偏前腳。', '看山下。'],
    ['前腳鉤', '前腳的腳跟往下踩、腳尖往上鉤，板頭那一半先立起來。', '多放一點在前腳，不要往後退。', '先轉頭，看要停的那一邊。'],
    ['後腳鉤', '後腳做一樣的動作，板尾跟著轉過來。', '慢慢回到兩腳中間，在腳跟上方。', '繼續看要停的那一邊。'],
    ['坐低停', '兩腳的腳跟一樣重，膝蓋多彎一點。', '在後刃上方往下降，像坐矮椅子，上半身不要往前折。', '看前面遠一點的地方。'],
  ],
}
