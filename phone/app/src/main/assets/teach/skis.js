// The lessons for two skis: a shorter set.
import { RAD, clamp, vec } from './body.js'
import { glide, tumble, keys, ease, load, spread, brake, shiftTo, push } from './motion.js'
import { skier } from './body.js'
import { wedgeTrial } from './trials.js'

const { V, add, sum } = vec
const deg = (f) => (t) => f(t) * RAD
const W = (t) => ['weight', t, 'w']
const F = (at, t) => [at, t, 'f']
const T = (at, t) => [at, t, 't']
const X = (at, t) => [at, t, 'x']
const down = () => Math.PI / 2
const SAFE = [['停下來休息', '移到雪道旁邊，讓上面的人看得到你。窄的地方和轉彎後面不要停。'], ['誰先走', '你要讓下方的人。重新出發前，先看上面有沒有人滑下來。']]
const NIPO = { no: 24, level: 2, name: 'Hello Nipo（ハローニポコース）', why: '平均 7 度、最陡 9 度，搭 Nipo 雙人椅（ニポチェア）就到。官網說第一次滑的人也適合。' }

// ---------------------------------------------------------------- 1
const lean1 = keys([[0, 0], [4.4, 0], [5.3, -1], [6.1, -1], [7.2, 1], [8, 1], [9.4, 0]])
const bend1 = keys([[0, 0], [1.8, 0], [3, 1], [8.8, 1], [9.8, 0]])
const ready = glide({
  name: '站姿', theta: 0, len: 9.8, loop: true, view: 'side', heading: down, speed: () => 0, wedge: () => 0, edges: () => [0, 0],
  phases: [
    { to: 1.8, name: '站直', say: '兩腳和臀部一樣寬，站穩', more: '雪板平行，兩腳一樣重。', force: '整個腳底平均踩。', weight: '在兩腳中間。' },
    { to: 4.4, name: '彎膝', say: '小腿往前頂住靴子，膝蓋彎', more: '手放在看得到的前面，像端著托盤。', force: '小腿頂靴子前面，腳踝先彎，膝蓋再彎。', weight: '臀部在腳的上方，往下降。' },
    { to: 9.8, name: '前後', say: '往後會飄，往前會翹，中間最穩', more: '記住小腿碰著靴子的感覺，滑的時候一直保持。', force: '小腿一直貼著靴子前面。', weight: '前後晃過以後，回到腳掌中間。' },
  ],
  body: (t) => { const b = bend1(t); const l = lean1(t); return { most: 168, knee: 166 - b * 32 - Math.max(0, -l) * 8, ankle: 9 + b * 9 + l * 5, trunk: 8 + b * 14, lim: [2, 26], ...(Math.abs(l) > 0.02 ? { nudge: l * 0.09 } : {}) } },
  marks: (t, q) => {
    const l = lean1(t)
    const heel = clamp(0.5 - l * 0.4, 0.1, 0.9)
    return { lines: {}, soles: [0, 1].map(() => ({ heel, toe: 1 - heel })), arrows: q.phase === 1 ? [push(add(q.p.hips, V(0.34, 0, 0)), V(0, -1, 0), 0.3, 'weight')] : [], words: [[W('重心在兩腳中間')], [F('shin', '小腿頂住靴子'), T('hand', '手放在前面')], l < -0.4 ? [W('太後面了'), T('tipL', '板頭會飄')] : l > 0.4 ? [W('太前面了'), T('tailL', '板尾會飄')] : [W('中間最穩')]][q.phase] }
  },
})
const E0 = [-11, 11] // both uphill edges when the left side is uphill
const sideFall = tumble({
  name: '側倒', kind: skier, theta: 10 * RAD, len: 4.4, view: 'side', noSoles: true, heading: () => 0, look: { up: -0.1, z: -0.2 },
  phases: [
    { to: 1, name: '蹲低', say: '要倒了，先往下蹲', more: '離雪越近越不痛。', force: '膝蓋和腳踝彎起來。', weight: '往下降，留在雪板上方。' },
    { to: 2.2, name: '往山側坐', say: '往上坡那一側，用臀部側面著地', more: '不要往後坐在雪板後端，膝蓋容易扭到。', force: '大腿慢慢放，讓身體側邊貼到雪。', weight: '往上坡側移，離開雪板。' },
    { to: 4.4, name: '停住', say: '雪板橫著，讓身體停下來', more: '手往前收，不要撐在身後。', force: '雪板的上坡側板刃壓住雪。', weight: '落在大腿和臀部側面。' },
  ],
  moments: [
    [0, { edges: E0, knee: 142, trunk: 18, ang: 0.7 }],
    [0.3, { edges: E0, knee: 136, trunk: 18, ang: 0.7 }],
    [1, { edges: E0, set: { f: -0.06, r: 0.56, l: 0.16, trunk: 32, side: -0.05 }, hands: [[0.44, 0.8, 0.42], [0.46, 0.78, -0.02]] }],
    [2, { edges: [-16, 16], set: { f: -0.1, r: 0.19, l: 0.52, trunk: 24, side: 0.35 }, hands: [[0.36, 0.42, 0.9], [0.4, 0.5, 0.42]] }],
    [2.7, { edges: [-18, 18], set: { f: -0.1, r: 0.15, l: 0.56, trunk: 14, side: 0.95 }, hands: [[0.34, 0.24, 1.05], [0.36, 0.34, 0.7]], gaze: -0.2 }],
    [4.4, { edges: [-18, 18], set: { f: -0.1, r: 0.15, l: 0.56, trunk: 14, side: 0.95 }, hands: [[0.34, 0.24, 1.05], [0.36, 0.34, 0.7]], gaze: -0.2 }],
  ],
  marks: (t, q) => ({ ball: false, arrows: q.phase === 0 ? [push(add(q.p.hips, V(0.34, 0, 0)), V(0, -1, 0), 0.3, 'weight')] : q.phase === 1 ? [push(add(q.p.hips, V(0, 0.25, 0)), sum([q.p.frame.side, 1], [V(0, 1, 0), -0.7]), 0.36, 'weight')] : [], words: [[W('先蹲低')], [W('往上坡側坐')], [T('hand', '手放前面，不撐地'), F('tipL', '雪板保持橫的')]][q.phase] }),
})
const rise = tumble({
  name: '起身', kind: skier, theta: 10 * RAD, len: 6, view: 'side', noSoles: true, heading: () => 0, look: { up: -0.1, z: -0.2 },
  phases: [
    { to: 1.5, name: '擺好', say: '雪板移到下坡側，橫著放', more: '兩片平行，腳收到臀部旁邊。', force: '上坡側的板刃壓住雪，雪板才不會溜走。', weight: '坐在雪板的上坡側，越靠近越好站。' },
    { to: 3.6, name: '推地', say: '上坡側的手推雪，身體往雪板上移', more: '推不起來就先脫掉下坡側的雪板。', force: '手往下推，兩腳踩住雪板。', weight: '往前、往雪板上方移。' },
    { to: 6, name: '站起來', say: '重心到雪板上方，再站直', more: '膝蓋保留一點彎，檢查上面有沒有人再出發。', force: '大腿出力，小腿頂住靴子。', weight: '在兩腳正上方往上升。' },
  ],
  moments: [
    [0, { edges: [-16, 16], set: { f: -0.12, r: 0.15, l: 0.5, trunk: 20, side: 0.3 }, hands: [[0.2, 0.1, 1.0], [0.36, 0.4, 0.3]] }],
    [1.3, { edges: [-16, 16], set: { f: -0.12, r: 0.15, l: 0.44, trunk: 32, side: 0.12 }, hands: [[0.08, 0.04, 0.84], [0.42, 0.42, 0.16]] }],
    [2.4, { edges: [-14, 14], set: { f: -0.1, r: 0.3, l: 0.34, trunk: 48, side: 0.02 }, hands: [[0.16, 0.05, 0.72], [0.5, 0.42, 0.06]] }],
    [3.4, { edges: [-12, 12], set: { f: -0.12, r: 0.46, l: 0.18, trunk: 48, side: -0.1 }, hands: [[0.3, 0.38, 0.56], [0.52, 0.56, -0.04]] }],
    [4.2, { edges: E0, knee: 104, ankle: 18, trunk: 34, ang: 0.7 }],
    [5.5, { edges: E0, knee: 142, trunk: 18, ang: 0.7 }],
    [6, { edges: E0, knee: 142, trunk: 18, ang: 0.7 }],
  ],
  marks: (t, q) => ({ ball: q.phase === 2, arrows: q.phase === 1 && t < 3 ? [push(add(q.p.hands[0], V(0, 0.4, 0)), V(0, -1, 0), 0.34), push(add(q.p.hips, V(0, 0.2, 0)), sum([q.p.frame.side, -0.7], [V(0, 1, 0), 1]), 0.34, 'weight')] : q.phase === 2 ? [push(add(q.p.hips, V(0.34, -0.1, 0)), V(0, 1, 0), 0.32, 'weight')] : [], words: [[T('tipR', '雪板橫著、平行')], t < 3 ? [F('handFront', '這隻手往下推'), W('移到雪板上方')] : [W('移到雪板上方')], [W('在兩腳正上方'), F('shin', '小腿頂住靴子')]][q.phase] }),
})
const backSeat = (o) => glide({
  len: 3.4, theta: 8 * RAD, view: 'side', heading: down, speed: keys([[0, 1], [3.4, 3.6]]), wedge: () => 12, edges: () => [5, 5], phases: [{ to: 3.4 }], ...o,
  body: (t) => { const k = ease((t - 0.4) / 1.1); return { knee: 146 - k * 36, ankle: 17 - k * 13, free: { trunk: 20 - k * 2 }, reach: k * 0.3 } },
  marks: (t, q) => ({ soles: [0, 1].map(() => ({ heel: t > 0.9 ? 0.9 : 0.5, toe: t > 0.9 ? 0.05 : 0.5, bad: t > 0.9 })), lines: {}, arrows: t > 1 ? [shiftTo(q.p, sum([q.p.frame.along, -1]), 0.32, 'bad')] : [], words: t > 1 ? [X('weight', '重心掉到腳跟後面'), X('tipL', '板頭飄起來')] : [] }),
})
const backStand = backSeat({ theta: 0, speed: () => 0, wedge: () => 0, edges: () => [0, 0] })
const handBack = tumble({
  kind: skier, len: 2.8, theta: 10 * RAD, view: 'side', noSoles: true, heading: down, speed: keys([[0, 1.2], [1.6, 1.2], [2.6, 0.2]]), phases: [{ to: 2.8 }],
  moments: [[0, { wedge: 8 * RAD, knee: 142, trunk: 18 }], [0.5, { wedge: 8 * RAD, knee: 142, trunk: 18 }], [1.4, { wedge: 8 * RAD, set: { f: -0.4, r: 0.46, l: 0, trunk: -4 }, hands: [[-0.7, 0.42, 0.34], [-0.7, 0.42, -0.34]] }], [2, { wedge: 8 * RAD, set: { f: -0.62, r: 0.17, l: 0, trunk: -14 }, hands: [[-1.02, 0.05, 0.36], [-1.02, 0.05, -0.36]] }], [2.8, { wedge: 8 * RAD, set: { f: -0.62, r: 0.17, l: 0, trunk: -14 }, hands: [[-1.02, 0.05, 0.36], [-1.02, 0.05, -0.36]] }]],
  marks: (t, q) => ({ ball: false, arrows: t > 1.5 ? [push(add(q.p.hands[0], V(0, 0.04, 0)), V(0, 1, 0.1), 0.34, 'bad')] : [], words: t > 1.3 ? [X('hand', '手撐在身後'), X('knee', '膝蓋被雪板帶著扭')] : [] }),
})
const S1 = {
  id: 's1', name: '裝備、站姿、跌倒和起身', alias: '先站穩，再滑', aim: '會穿、會走、會跌倒，也會自己站起來。這一課在平地練。',
  key: ['小腿一直貼著靴子前面', '要倒就往上坡側坐'],
  acts: [ready, sideFall, rise],
  wrongs: [
    { name: '身體往後坐', see: '板頭飄起來，雪板就不聽話了。', fix: '小腿往前頂住靴子，手放到看得到的地方。', act: backStand },
    { name: '往後坐倒撐地', see: '手腕和膝蓋都容易受傷，雪板還會繼續往前滑。', fix: '先蹲低，往上坡那一側用臀部側面著地，手收到前面。', act: handBack },
  ],
  more: [['穿裝備', [
    ['靴子', '腳跟往後敲到底，從腳踝的扣子開始扣。腳趾能動，腳跟不會浮起來。'],
    ['穿上雪板', '把雪板橫放在坡上，先穿下坡側。刮掉鞋底的雪，鞋尖先進去，腳跟再踩下去，聽到喀一聲。'],
    ['脫下', '用雪杖或另一腳壓固定器後面的桿子，腳跟抬起來。'],
  ]], ['在平地走', [['往前', '雪板平行，一腳一腳往前滑步，雪杖在身後推。'], ['上坡', '雪板橫著，用上坡側板刃踩住，側著一步一步往上。']]]],
  drills: [['穿一片雪板走圈', '左右腳各走一圈，習慣滑的感覺。'], ['站著前後晃 10 次', '找到小腿貼住靴子的位置。'], ['側倒再站起來，左右各 3 次', '每次站起來前，先確認雪板是橫的。']],
  next: '做到這些，就可以學內八', ready: ['穿著雪板能走、能轉身', '跌倒會往旁邊坐，不往後倒', '不用人拉就能站起來'],
  place: { ...NIPO, but: '不用上山，在 Nipo 雙人椅（ニポチェア）下面的平地練就好。' }, safeTitle: '在雪場都要記得',
  safe: [['雪杖', '跌倒時放開雪杖，不要插在身體前面。'], ...SAFE, ['繩索和標示', '不要穿過繩索，也不要滑進標示關閉的地方。']],
}

// ---------------------------------------------------------------- 2
const wd = keys([[0, 25], [1.1, 25], [2.2, 12], [3.4, 12], [4.4, 16], [6.6, 16], [7.8, 26], [10.5, 25]])
const wedgeAct = glide({
  name: '內八煞車', theta: 8 * RAD, len: 10.5, loop: true, view: 'back', heading: down, wedge: wd, edges: (t) => { const e = 2 + (wd(t) - 6) * 0.62; return [e, e] },
  speed: keys([[0, 0], [1.5, 0], [3.5, 1.5], [4.6, 1.9], [6.6, 1.9], [8.9, 0], [10.5, 0]]),
  phases: [
    { to: 1.5, name: '站穩', say: '板頭靠近，板尾推開，站著不動', more: '像把一塊披薩放在腳下。板頭留一個拳頭的距離。', force: '兩片的內側板刃一樣用力。', weight: '在兩腳正中間，小腿貼著靴子。' },
    { to: 4.2, name: '放小', say: '板尾收小一點，開始往前滑', more: '腳跟往內收，板頭的距離不變。', force: '內側的力量放輕，雪板變平一點。', weight: '還是在中間，跟著雪板往前。' },
    { to: 6.7, name: '等速', say: '內八停在中間大小，速度不變', more: '看前面 10 公尺，不看板頭。', force: '兩腳一樣重，輕輕壓住內側。', weight: '在兩腳中間。' },
    { to: 10.5, name: '煞車', say: '腳跟往外推，板尾推大', more: '推大、壓內側，就會慢下來停住。', force: '兩腳的腳跟一起往外推，壓住內側板刃。', weight: '往下降一點，不要往後坐。' },
  ],
  marks: (t, q) => {
    const i = q.phase
    const a = i === 0 || i === 2 ? [load(q.p, 0, 0.5), load(q.p, 1, 0.5)] : i === 1 && t < 3.2 ? [0, 1].map((k) => { const s = spread(q.p, k, 0.7); return { from: s.to, to: s.from, ink: 'toes' } }) : i === 3 && t < 9 ? [spread(q.p, 0, 0.9), spread(q.p, 1, 0.9)] : []
    if (q.brake > 0.12) a.push(brake(q.p, q.vel, q.brake))
    return { arrows: a, words: [[W('重心在兩腳中間'), F('edgeR', '內側板刃壓住')], [T('tailL', '板尾收小'), W('跟著雪板往前')], [W('重心在中間'), F('edgeR', '兩腳一樣重')], [T('tailL', '板尾往外推'), ...(q.brake > 0.12 ? [F('brake', '雪把你推住')] : [W('停住了')])]][i] }
  },
})
const crossed = glide({
  len: 2.8, theta: 8 * RAD, view: 'back', heading: down, speed: keys([[0, 1.3], [1.6, 1.3], [2.4, 0.3]]), wedge: keys([[0, 14], [1.4, 27]]), edges: () => [9, 9], phases: [{ to: 2.8 }],
  body: (t) => { const k = ease((t - 0.5) / 0.9); return { gap: 0.14 - k * 0.19, lead: k * 0.06, waist: k * 12 } },
  marks: (t, q) => ({ arrows: t > 1 ? [push(add(q.p.skis[0].mid, V(0.4, 0.1, 0.5)), V(-1, 0, 0), 0.32, 'bad')] : [], words: t > 1 ? [X('tipR', '板頭疊在一起')] : [] }),
})
const oneSide = glide({
  len: 3.6, theta: 8 * RAD, view: 'back', heading: deg(keys([[0, 90], [0.5, 90], [3.4, 142]])), course: deg(keys([[0, 90], [0.5, 90], [3.4, 138]])), speed: () => 1.7, wedge: () => 17, edges: keys([[0, [9, 9]], [1.4, [13, 2]]]), out: keys([[0, 0.5], [1.5, 0.8]]), phases: [{ to: 3.6 }],
  marks: (t, q) => ({ arrows: t > 0.9 ? [load(q.p, 0, 0.9, 'bad')] : [], words: t > 0.9 ? [X('weight', '重量都在一隻腳'), X('tipR', '自己轉彎了')] : [] }),
})
const S2 = {
  id: 's2', name: '內八煞車', alias: '也叫犁式', aim: '把雪板排成內八，用板尾的開合控制速度，想停就停。', key: ['板尾推大就慢', '板尾收小就快'],
  acts: [wedgeAct], trial: wedgeTrial(),
  wrongs: [
    { name: '身體往後坐', see: '板頭太輕，推再大也煞不住。', fix: '小腿頂住靴子，臀部回到腳的上方，再把腳跟往外推。', act: backSeat({}) },
    { name: '板頭疊在一起', see: '雪板互相卡住，人往前倒。', fix: '推的是板尾。板頭一直保持一個拳頭的距離。', act: crossed },
    { name: '只推一隻腳', see: '會往旁邊轉過去，不會停。', fix: '兩腳的腳跟一起往外推，推的量一樣大。', act: oneSide },
  ],
  drills: [['站著開合 10 次', '在平地把板尾推開、收回，板頭不動。'], ['滑 5 公尺停一次，做 5 次', '每次都停到完全不動。'], ['大、中、小', '同一段坡，照口令換內八的大小，感覺速度變化。']],
  next: '做到這些，就可以學轉彎', ready: ['能停在自己選的位置', '滑的時候看前面，不看板頭', '內八再大，身體也不會往後坐'],
  place: { ...NIPO, but: '先走上去一小段，從緩的地方練停，再搭纜車。' },
  safe: [['停不下來時', '往上坡那一側坐下去，比繼續往下衝安全。'], ...SAFE],
}

// ---------------------------------------------------------------- 3
const L3 = 10
const w3 = (2 * Math.PI) / L3
const h3 = (t) => 90 - 46 * Math.cos(w3 * t)
const o3 = (t) => 0.5 + 0.27 * Math.sin(w3 * (t + 0.12))
const two = (len, list) => [0, 1].flatMap((n) => list.map((p) => ({ ...p, ...(n && p.b ? p.b : {}), to: ((n + p.to) * len) / 2 })))
const wedgeTurn = glide({
  name: '內八轉彎', theta: 8 * RAD, len: L3, loop: true, view: 'back', look: { zoom: 1.12 }, heading: deg(h3), course: deg((t) => 90 - 42 * Math.cos(w3 * (t - 0.14))), speed: (t) => 2 - 0.22 * Math.cos(2 * w3 * (t - 0.2)),
  wedge: () => 16, out: o3, edges: (t) => { const s = Math.sin(w3 * t); return [8 + s * 4.5, 8 - s * 4.5] },
  phases: two(L3, [
    { to: 0.24, name: '看右邊', say: '先看右邊，內八保持一樣大', more: '頭和眼睛先轉，肩膀留著朝山下。', force: '兩腳先一樣重。', weight: '在兩腳中間。', b: { name: '看左邊', say: '再看左邊，內八保持一樣大', more: '慢慢來，不用急著踩。' } },
    { to: 0.74, name: '踩左腳', say: '踩重左腳，就往右轉', more: '左腳的內側板刃一直壓著，轉到你要的方向。', force: '左腳往下踩，壓住大拇趾那一側。', weight: '往左腳上方移，大約左 7 成、右 3 成。', b: { name: '踩右腳', say: '踩重右腳，就往左轉', more: '右腳的內側板刃一直壓著。', force: '右腳往下踩，壓住大拇趾那一側。', weight: '往右腳上方移，大約右 7 成、左 3 成。' } },
    { to: 1, name: '回中間', say: '重量慢慢回到兩腳中間', more: '速度降下來，再換下一邊。', force: '左腳放輕，右腳跟上，兩腳一樣重。', weight: '回到兩腳中間。', b: { force: '右腳放輕，左腳跟上，兩腳一樣重。' } },
  ]),
  body: (t) => { const s = Math.sin(w3 * t); const g = clamp((90 - h3(t + 1.1)) + (h3(t) - 90), -40, 40); return { ang: 0.95, gaze: (h3(t) - h3(t + 1.3)) * RAD * 0.9 + 0 * g, twist: (h3(t) - 90) * RAD * 0.35, knee: 146 - Math.abs(s) * 8 } },
  marks: (t, q) => {
    const first = t < L3 / 2
    const k = (t % (L3 / 2)) / (L3 / 2)
    const i = first ? 0 : 1 // the outside ski
    const a = k > 0.2 && k < 0.78 ? [load(q.p, i, 0.9)] : []
    if (k > 0.1 && k < 0.34) a.push(shiftTo(q.p, sum([q.p.frame.side, i ? -1 : 1]), 0.26))
    return { arrows: a, words: k < 0.24 ? [T('eyes', first ? '先看右邊' : '先看左邊'), W('兩腳一樣重')] : k < 0.74 ? [W(first ? '重心移向左腳' : '重心移向右腳'), F(i ? 'skiR' : 'skiL', first ? '左腳踩重，往右轉' : '右腳踩重，往左轉')] : [W('回到兩腳中間')] }
  },
})
const leanIn = glide({
  len: 3.6, theta: 8 * RAD, view: 'back', look: { zoom: 1.1 }, heading: deg(keys([[0, 62], [3.6, 84]])), course: deg(keys([[0, 62], [3.6, 84]])), speed: keys([[0, 1.5], [3.6, 2.9]]), wedge: () => 16, edges: keys([[0, [8, 8]], [1.6, [3, 11]]]), out: keys([[0, 0.5], [1.5, 0.24]]), phases: [{ to: 3.6 }],
  body: (t) => ({ shift: -0.1 * ease((t - 0.5) / 1.1), ang: 0, arms: 0 }),
  marks: (t, q) => ({ arrows: t > 0.9 ? [shiftTo(q.p, sum([q.p.frame.side, -1]), 0.3, 'bad')] : [], words: t > 0.9 ? [X('weight', '身體倒向要去的那邊'), X('skiL', '外側腳沒有踩到')] : [] }),
})
const swing = glide({
  len: 3.4, theta: 8 * RAD, view: 'back', look: { zoom: 1.1 }, heading: deg(keys([[0, 80], [3.4, 90]])), speed: keys([[0, 1.5], [3.4, 2.8]]), wedge: () => 16, edges: () => [8, 8], phases: [{ to: 3.4 }],
  body: (t) => { const k = ease((t - 0.4) / 1); return { twist: -k * 0.85, turnHips: -k * 0.12, gaze: -k * 0.9 } },
  marks: (t) => ({ words: t > 0.9 ? [X('chest', '用肩膀去轉'), X('tipL', '雪板還是直直走')] : [] }),
})
const S3 = {
  id: 's3', name: '內八轉彎', alias: '踩左往右，踩右往左', aim: '保持內八，踩重一隻腳，就會往另一邊轉。', key: ['踩左腳，往右轉', '踩右腳，往左轉'],
  acts: [wedgeTurn],
  wrongs: [
    { name: '身體倒向內側', see: '外側腳沒有重量，雪板不轉，越滑越快。', fix: '想往右轉，就站到左腳上。肩膀保持水平，不要倒。', act: leanIn },
    { name: '用肩膀甩', see: '上半身轉了，雪板沒轉。', fix: '肩膀留著朝山下，用踩的，不用甩的。', act: swing },
  ],
  drills: [['直滑時左右踩', '內八往下滑，左腳重 2 秒、右腳重 2 秒，感覺方向改變。'], ['轉一個彎就停', '左右各 5 次。'], ['跟著別人的痕跡轉', '請會滑的朋友在前面畫大 S，你跟著走。']],
  next: '做到這些，就可以學併攏', ready: ['能接 6 個彎，速度不會變快', '說得出現在哪隻腳比較重', '兩邊轉起來一樣順'],
  place: { ...NIPO, but: '滑順了再去 28 號 Fairy Woods（フェアリーウッズ），平均 9 度、最陡 15 度。' },
  safe: [['轉彎前', '先看要轉過去的那邊，還有上面有沒有人。'], ...SAFE],
}

// ---------------------------------------------------------------- 4
const L4 = 9.6
const w4 = (2 * Math.PI) / L4
const h4 = (t) => 90 - 60 * Math.cos(w4 * t)
const outE = keys([[0, -6], [0.2, 7], [0.5, 12], [0.8, 13], [1, 8]])
const inE = keys([[0, 8], [0.2, 6], [0.46, 4], [0.74, -6], [1, -6]])
const wedge4 = keys([[0, 0], [0.05, 0], [0.22, 12], [0.48, 12], [0.76, 0], [1, 0]])
const share4 = keys([[0, 0.5], [0.12, 0.52], [0.4, 0.68], [0.75, 0.74], [1, 0.5]])
const halfOf = (t) => { const k = (((t % L4) + L4) % L4) / (L4 / 2); return k < 1 ? [0, k] : [1, k - 1] }
const match = glide({
  name: '轉彎後併攏', theta: 9 * RAD, len: L4, loop: true, view: 'back', look: { zoom: 1.14 }, heading: deg(h4), course: deg((t) => 90 - 52 * Math.cos(w4 * (t - 0.16))), speed: (t) => 2.7 - 0.4 * Math.cos(2 * w4 * (t - 0.25)),
  wedge: (t) => wedge4(halfOf(t)[1]), out: (t) => { const [n, k] = halfOf(t); return n ? 1 - share4(k) : share4(k) }, edges: (t) => { const [n, k] = halfOf(t); return n ? [inE(k), outE(k)] : [outE(k), inE(k)] },
  lead: (t) => 0.05 * Math.cos(w4 * t),
  phases: two(L4, [
    { to: 0.3, name: '開', say: '先開一個小內八，看向右邊', more: '內八小小的就好，重量準備換到左腳。', force: '左腳的腳跟往外推一點。', weight: '從中間開始往左腳移。', b: { say: '再開一個小內八，看向左邊', more: '和剛才一樣，換成右腳。', force: '右腳的腳跟往外推一點。', weight: '從中間開始往右腳移。' } },
    { to: 0.52, name: '踩外側', say: '踩重左腳，轉到朝正下方', more: '和內八轉彎一樣。', force: '左腳往下踩，壓住內側板刃。', weight: '大部分在左腳上方。', b: { say: '踩重右腳，轉到朝正下方', force: '右腳往下踩，壓住內側板刃。', weight: '大部分在右腳上方。' } },
    { to: 0.8, name: '併攏', say: '過了朝下的位置，右腳變輕，轉到平行', more: '輕的那隻腳慢慢靠過來，不是用力拉。', force: '左腳繼續踩。右腳放輕、放平，把它轉到和左腳平行。', weight: '穩穩站在左腳上。', b: { say: '過了朝下的位置，左腳變輕，轉到平行', force: '右腳繼續踩。左腳放輕、放平，把它轉到和右腳平行。', weight: '穩穩站在右腳上。' } },
    { to: 1, name: '平行滑', say: '兩片平行，把彎轉完', more: '速度降下來，再開始下一個彎。', force: '兩片都壓上坡側的板刃。', weight: '左腳多一點，慢慢回到中間。', b: { weight: '右腳多一點，慢慢回到中間。' } },
  ]),
  body: (t) => { const k = halfOf(t)[1]; return { ang: 1, gaze: (h4(t) - h4(t + 1.2)) * RAD * 0.8, twist: (h4(t) - 90) * RAD * 0.3, knee: 150 - ease((k - 0.35) / 0.45) * (1 - ease((k - 0.9) / 0.1)) * 14 } },
  marks: (t, q) => {
    const [n, k] = halfOf(t)
    const a = k > 0.28 && k < 0.9 ? [load(q.p, n, 0.9)] : k > 0.04 && k < 0.24 ? [spread(q.p, n, 0.6)] : []
    if (k >= 0.52 && k < 0.78) { const s = spread(q.p, 1 - n, 0.7); a.push({ from: s.to, to: s.from, ink: 'toes' }) }
    const out = n ? '右腳' : '左腳'
    const inn = n ? '左腳' : '右腳'
    return { arrows: a, words: k < 0.3 ? [T(n ? 'tailR' : 'tailL', `${out}的板尾推開一點`), T('eyes', n ? '看左邊' : '看右邊')] : k < 0.52 ? [F(n ? 'skiR' : 'skiL', `${out}踩重`), W(`重心在${out}上方`)] : k < 0.8 ? [T(n ? 'tailL' : 'tailR', `${inn}放輕，轉到平行`), F(n ? 'skiR' : 'skiL', `${out}繼續踩`)] : [W('兩片平行，慢慢回中間')] }
  },
})
const S4 = {
  id: 's4', name: '轉彎後併攏雙板', alias: '往平行轉彎前進', aim: '內八開始轉彎，轉到一半把雪板併成平行。熟了就越併越早，變成平行轉彎。', key: ['外側腳一直踩著', '內側腳放輕，再併過來'],
  acts: [match],
  wrongs: [
    { name: '身體往後坐', see: '內側腳抬不起來，雪板併不過去。', fix: '小腿頂住靴子，手放前面，先站穩外側腳。', act: backSeat({ wedge: keys([[0, 12], [3.4, 11]]) }) },
    { name: '倒向內側', see: '重量跑到內側腳，想放輕它卻放不掉。', fix: '過了朝下的位置，先確認外側腳踩得住，再併。', act: leanIn },
  ],
  drills: [['斜滑時抬內側腳', '橫越雪道時，上坡側的腳輕輕抬 3 次，練站在一隻腳上。'], ['越併越早', '前 3 個彎在最後才併，後 3 個彎一過朝下的位置就併。'], ['內八越開越小', '開始轉彎的內八，每趟小一點。']],
  next: '做到這些，就可以試中級雪道', ready: ['每個彎的後半段都是平行的', '外側腳的靴子一直有壓力', '速度快一點也不會往後坐'],
  place: { no: 28, level: 2, name: 'Fairy Woods（フェアリーウッズ）', why: '平均 9 度、最陡 15 度的初級雪道，寬度和坡度適合練併攏。', but: '順了以後，可以試 8 號 Panorama Ridge（パノラマリッジ），平均 10 度、最陡 18 度。' },
  safe: [['速度變快了', '回到大一點的內八，或把彎轉到往上坡一點，就會慢下來。'], ...SAFE],
}
export const SKI_LESSONS = [S1, S2, S3, S4]
