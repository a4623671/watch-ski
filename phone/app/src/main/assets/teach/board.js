// The snowboard lessons: what moves (acts) and what is said about it. Front and back foot, so that they fit either stance.
import { RAD, clamp, vec } from './body.js'
import { ride, tumble, keys, ease, press, lift, brake, shiftTo, push, boardDefaults } from './motion.js'
import { slip, slipTrial, caught } from './heel.js'
import { leafTrial } from './trials.js'

const { V, add, sub, sum, unit } = vec
const deg = (f) => (t) => f(t) * RAD
const W = (t) => ['weight', t, 'w']
const F = (at, t) => [at, t, 'f']
const T = (at, t) => [at, t, 't']
const X = (at, t) => [at, t, 'x']
const bothPress = (q, end) => { const k = boardDefaults(q.p, q.e).soles[0][end]; return [0, 1].map((i) => press(q.p, i, end, k)) }
const toNose = (q, k = 0.3) => shiftTo(q.p, q.p.frame.along, k)
const toTail = (q, k = 0.3) => shiftTo(q.p, sum([q.p.frame.along, -1]), k)
const fixFront = [['快摔倒時', '身體放低，雙手握拳收在胸前，不要用手掌撐地。往後坐下時收下巴。'], ['停下來休息', '移到雪道旁邊，讓上面的人看得到你。窄的地方和轉彎後面不要停。'], ['誰先走', '你要讓下方的人。重新出發前，先看上面有沒有人滑下來。']]
const NIPO = { no: 24, level: 2, name: 'Hello Nipo（ハローニポコース）', why: '平均 7 度、最陡 9 度，搭 Nipo 雙人椅（ニポチェア）就到。官網說第一次滑的人也適合。' }
const FAIRY = { no: 28, level: 2, name: 'Fairy Woods（フェアリーウッズ）' }

// where the rider looks (degrees, as the heading), turned into how far head and shoulders turn
const lookTo = (heading, look) => (t) => { const g = clamp(heading(t) + 90 - look(t), -35, 82); return { gaze: g * RAD, twist: g * 0.3 * RAD, turnHips: g * 0.12 * RAD } }

// ---------------------------------------------------------------- 1
const flatStand = ride({
  name: '站姿', theta: 0, len: 10, loop: true, view: 'side', heading: () => 0, course: () => Math.PI / 2, speed: () => 0, edge: () => 0,
  phases: [
    { to: 2, name: '站直', say: '先輕鬆站著', more: '兩腳一樣重，肩膀和板子同一個方向。', force: '兩腳平均踩，腳底整片貼著板子。', weight: '在兩腳中間。' },
    { to: 5, name: '彎膝', say: '彎膝蓋和腳踝，身體往下降', more: '小腿往前靠，上半身還是立著。', force: '小腿輕壓靴子前面，膝蓋朝腳尖的方向彎。', weight: '直直往下降，還是在兩腳中間。' },
    { to: 7.3, name: '壓腳跟', say: '重量移到腳跟', more: '臀部往後一點，之後的「後刃」就是用這裡踩。', force: '兩腳的腳跟一起往下踩，腳尖放輕。', weight: '移到腳跟那一側的板邊上方。' },
    { to: 10, name: '壓腳尖', say: '重量移到腳尖', more: '小腿往前頂，之後的「前刃」就是用這裡踩。', force: '小腿頂住靴子前面，用腳掌前半往下踩。', weight: '移到腳尖那一側的板邊上方。' },
  ],
  body: (t) => {
    const low = keys([[0, 0], [1.9, 0], [3, 1], [9.2, 1], [10, 0]])(t)
    const side = keys([[0, 0], [5, 0], [5.8, -1], [7.2, -1], [8.2, 1], [9.2, 1], [10, 0]])(t)
    return { press: side * 0.085, most: 168, knee: 166 - low * 34, ankle: 7 + low * 9 + side * 5, trunk: 6 + low * 9 - side * 3, lim: [3, 30], gaze: 0.35 }
  },
  marks: (t, q) => {
    const side = keys([[0, 0], [5, 0], [5.8, -1], [7.2, -1], [8.2, 1], [9.2, 1], [10, 0]])(t)
    const heel = 0.5 - side * 0.42
    const i = q.phase
    const arrows = i === 1 ? [push(add(q.p.hips, V(0, 0, 0.3)), V(0, -1, 0), 0.32, 'weight')] : i === 2 ? [0, 1].map((k) => press(q.p, k, 'heel', heel)) : i === 3 ? [0, 1].map((k) => press(q.p, k, 'toe', 1 - heel)) : []
    return { soles: [0, 1].map(() => ({ heel, toe: 1 - heel })), lines: { heel: i === 2 ? heel : 0, toe: i === 3 ? 1 - heel : 0 }, arrows, words: [[W('重心在兩腳中間')], [W('直直往下降'), F('shin', '小腿往前靠')], [W('重心往後一點'), F('heel', '腳跟往下踩')], [W('重心往前一點'), F('toe', '腳尖往下踩')]][i] }
  },
})
const guard = [[0.3, 0.8, 0.12], [0.3, 0.8, -0.12]]
const backFall = tumble({
  name: '往後跌', look: { zoom: 1.02, up: -0.1, z: -0.2 }, theta: 10 * RAD, len: 4.6, view: 'side', noSoles: true,
  phases: [
    { to: 1, name: '快倒了', say: '快往後倒時，馬上蹲低', more: '離雪面越近，摔得越輕。', force: '彎膝蓋，不要硬撐。', weight: '往下降，不要往後甩。' },
    { to: 2, name: '坐下', say: '屁股先著地，坐在腳跟後面', more: '像坐到一張很矮的椅子上。', force: '大腿慢慢放，讓屁股落在板子後面的雪上。', weight: '落在屁股上，不落在手上。' },
    { to: 4.6, name: '滾到背', say: '順勢滾到背上，收下巴', more: '雙手握拳收在胸前，板子抬離雪面。', force: '肚子出力收下巴，頭不要碰到雪。', weight: '從屁股滾到背，力量分散開。' },
  ],
  moments: [
    [0, { edge: 15 * RAD, knee: 138, ankle: 16, trunk: 10 }],
    [0.35, { edge: 16 * RAD, knee: 132, ankle: 14, trunk: 12 }],
    [1, { edge: 20 * RAD, set: { f: -0.34, r: 0.5, trunk: 28 }, hands: [[0.05, 0.86, 0.2], [0.05, 0.86, -0.2]], look: 0.2 }],
    [1.9, { edge: 24 * RAD, set: { f: -0.58, r: 0.13, trunk: 12 }, hands: [[-0.28, 0.5, 0.13], [-0.28, 0.5, -0.13]], look: 0.5 }],
    [2.9, { edge: 46 * RAD, raise: 0.1, set: { f: -0.66, r: 0.14, trunk: -48 }, hands: [[-0.72, 0.42, 0.1], [-0.72, 0.42, -0.1]], look: 1.15 }],
    [4.6, { edge: 44 * RAD, raise: 0.08, set: { f: -0.66, r: 0.14, trunk: -46 }, hands: [[-0.72, 0.42, 0.1], [-0.72, 0.42, -0.1]], look: 1.15 }],
  ],
  marks: (t, q) => ({ arrows: q.phase === 0 || q.phase === 1 ? [push(add(q.p.hips, V(0, 0, 0.34)), V(0, -1, -0.25), 0.34, 'weight')] : [], ball: false, words: [[W('身體馬上放低')], [F('hips', '屁股先著地'), T('hand', '雙手收在胸前')], [T('eyes', '收下巴，頭不碰雪'), T('hand', '握拳收在胸前')]][q.phase] }),
})
const frontFall = tumble({
  name: '往前跌', look: { zoom: 1.2, up: -0.2, z: -0.4 }, theta: 10 * RAD, len: 4.6, view: 'side', noSoles: true, heading: () => Math.PI,
  phases: [
    { to: 1, name: '快倒了', say: '快往前倒時，膝蓋先彎', more: '雙手握拳，手肘彎著放在胸前。', force: '彎膝蓋讓身體變低。', weight: '往下降，再慢慢往前。' },
    { to: 2, name: '跪下', say: '膝蓋先碰雪', more: '不要伸直手臂去撐。', force: '兩邊膝蓋一起著地。', weight: '先落在膝蓋。' },
    { to: 4.6, name: '趴下', say: '前臂和胸口貼著雪滑出去', more: '頭抬起來看前面，板子抬離雪面才不會卡到。', force: '前臂整片貼雪，小腿往上勾。', weight: '分散在前臂、胸口和肚子。' },
  ],
  moments: [
    [0, { edge: -15 * RAD, knee: 140, ankle: 22, trunk: 2, lim: [12, 34] }],
    [0.35, { edge: -15 * RAD, knee: 132, ankle: 24, trunk: 4, lim: [12, 36] }],
    [1, { edge: -20 * RAD, set: { f: 0.02, r: 0.5, trunk: 24 }, wing: 1, hands: [[0.42, 0.72, 0.14], [0.42, 0.72, -0.14]], look: -0.2 }],
    [1.7, { edge: -38 * RAD, set: { f: 0.3, r: 0.44, trunk: 40 }, wing: 1, hands: [[0.78, 0.5, 0.16], [0.78, 0.5, -0.16]], look: -0.5 }],
    [2.7, { edge: -58 * RAD, raise: 0.12, set: { f: 0.66, r: 0.15, trunk: 80 }, wing: 1, hands: [[1.34, 0.1, 0.12], [1.34, 0.1, -0.12]], look: -1.3 }],
    [4.6, { edge: -56 * RAD, raise: 0.1, set: { f: 0.67, r: 0.15, trunk: 80 }, wing: 1, hands: [[1.35, 0.1, 0.12], [1.35, 0.1, -0.12]], look: -1.3 }],
  ],
  marks: (t, q) => ({ ball: false, arrows: q.phase === 0 ? [push(add(q.p.hips, V(0, 0, 0.34)), V(0, -1, 0), 0.34, 'weight')] : [], words: [[W('身體馬上放低'), T('hand', '握拳，手肘彎著')], [F('knee', '膝蓋先碰雪')], [T('hand', '前臂貼雪，不用手掌撐'), T('eyes', '頭抬起來')]][q.phase] }),
})
const getUp = tumble({
  name: '起身', look: { zoom: 1, up: -0.06, z: -0.1 }, theta: 10 * RAD, len: 6.2, view: 'side', noSoles: true,
  phases: [
    { to: 1.4, name: '坐好', say: '板子橫在下坡側，坐在雪上', more: '板子一定要橫著，不然一站起來就會往下衝。', force: '腳跟踩住，讓後刃咬進雪裡。', weight: '坐在板子後面，越靠近越好站。' },
    { to: 3.2, name: '抓板推地', say: '一手抓前刃，一手在身後推', more: '把身體拉向板子上方。', force: '身後的手推雪，前面的手把自己往前拉。', weight: '往前、往上，移到板子上方。' },
    { to: 4.6, name: '蹲著停', say: '先蹲在板子上停一下', more: '確定板子不會滑，再站起來。', force: '腳跟繼續踩住，腳尖微微抬起。', weight: '在後刃正上方，身體低低的。' },
    { to: 6.2, name: '站起來', say: '膝蓋慢慢伸，站起來', more: '不要一下子站直，膝蓋保留一點彎。', force: '大腿慢慢出力，兩腳一樣重。', weight: '留在後刃正上方往上升。' },
  ],
  moments: [
    [0, { edge: 22 * RAD, set: { f: -0.5, r: 0.13, trunk: 14 }, hands: [[-0.1, 0.5, 0.22], [-0.86, 0.03, -0.26]], look: 0.1 }],
    [0.7, { edge: 22 * RAD, set: { f: -0.47, r: 0.13, trunk: 24 }, hands: [[0.02, 0.34, 0.16], [-0.84, 0.03, -0.26]], look: 0.15 }],
    [1.5, { edge: 22 * RAD, set: { f: -0.44, r: 0.14, trunk: 42 }, hands: [[0.11, 0.1, 0.05], [-0.8, 0.03, -0.27]], look: 0.1 }],
    [2.6, { edge: 20 * RAD, set: { f: -0.36, r: 0.3, trunk: 46 }, hands: [[0.11, 0.1, 0.05], [-0.72, 0.03, -0.27]], look: 0 }],
    [3.4, { edge: 19 * RAD, set: { f: -0.3, r: 0.44, trunk: 40 }, hands: [[0.16, 0.42, 0.24], [-0.3, 0.3, -0.42]], look: -0.1 }],
    [4.3, { edge: 18 * RAD, knee: 92, ankle: 20, trunk: 30, lim: [6, 32] }],
    [4.7, { edge: 18 * RAD, knee: 94, ankle: 20, trunk: 30, lim: [6, 32] }],
    [5.8, { edge: 18 * RAD, knee: 139, ankle: 17, trunk: 12 }],
    [6.2, { edge: 18 * RAD, knee: 139, ankle: 17, trunk: 12 }],
  ],
  marks: (t, q) => ({
    ball: q.phase > 1, lines: { heel: 0.6 },
    arrows: q.phase === 1 ? [push(add(q.p.hands[1], V(0, 0.42, 0)), V(0, -1, 0), 0.34), push(add(q.p.hips, V(0, 0.16, 0)), sum([q.p.frame.side, 0.6], [q.p.frame.n, 0.7]), 0.36, 'weight')] : q.phase === 2 ? [0, 1].map((i) => press(q.p, i, 'heel', 0.7)) : q.phase === 3 ? [push(add(q.p.hips, V(0, -0.1, -0.3)), V(0, 1, 0), 0.34, 'weight')] : [],
    words: [[T('nose', '板子橫著放')], [F('handBack', '這隻手往下推'), T('handFront', '抓住前刃')], [W('蹲著停一下'), F('heel', '腳跟踩住')], [W('慢慢往上站'), F('heel', '腳跟踩住')]][q.phase],
  }),
})
const palms = tumble({
  len: 2.6, theta: 10 * RAD, view: 'side', noSoles: true, phases: [{ to: 2.6 }],
  moments: [[0, { edge: 15 * RAD, knee: 138, ankle: 16, trunk: 10 }], [0.4, { edge: 15 * RAD, knee: 142, ankle: 12, trunk: 4 }], [1.3, { edge: 24 * RAD, set: { f: -0.42, r: 0.46, trunk: -18 }, hands: [[-0.92, 0.22, 0.34], [-0.92, 0.22, -0.34]], look: -0.1 }], [1.9, { edge: 30 * RAD, set: { f: -0.56, r: 0.2, trunk: -22 }, hands: [[-1.06, 0.04, 0.36], [-1.06, 0.04, -0.36]], look: -0.1 }], [2.6, { edge: 30 * RAD, set: { f: -0.56, r: 0.2, trunk: -22 }, hands: [[-1.06, 0.04, 0.36], [-1.06, 0.04, -0.36]], look: -0.1 }]],
  marks: (t, q) => ({ ball: false, arrows: t > 1.5 ? [push(add(q.p.hands[0], V(0, -0.02, 0)), V(0, 1, 0.1), 0.34, 'bad')] : [], words: t > 1.2 ? [X('hand', '全身重量壓在手腕')] : [] }),
})
const stiff = ride({
  len: 2.6, theta: 0, view: 'side', heading: () => 0, course: () => 0, speed: () => 0, edge: () => 0, phases: [{ to: 2.6 }],
  body: (t) => { const k = ease((t - 0.3) / 0.8); return { most: 176, knee: 140 + k * 33, ankle: 16 - k * 14, lim: [0, 27], trunk: 12 - k * 8 } },
  marks: (t) => ({ words: t > 0.8 ? [X('knee', '膝蓋打直了'), X('weight', '重心太高')] : [] }),
})
const B1 = {
  id: 'b1', name: '裝備、站姿、跌倒和起身', alias: '先學會跌，才敢滑', look: { zoom: 0.94, up: -0.06 },
  aim: '穿好板子，會安全地跌倒，也會站起來。這一課在平地和很緩的坡練，不用滑。',
  key: ['站的時候，膝蓋永遠彎一點', '要跌就先蹲低，手收在胸前'],
  acts: [flatStand, backFall, frontFall, getUp],
  wrongs: [
    { name: '用手掌撐地', see: '全身的重量壓在手腕上，初學者最常這樣受傷。', fix: '先蹲低，雙手握拳收在胸前，讓屁股或前臂先碰雪。', act: palms },
    { name: '膝蓋打直', see: '重心太高，雪面一點起伏就把你彈倒。', fix: '膝蓋和腳踝都彎一點，像準備接球的樣子。', act: stiff },
  ],
  more: [['穿裝備', [
    ['靴子', '腳跟往後敲到底再綁緊。站直時腳趾輕碰到前面，往前屈膝時腳跟不會浮起來。'],
    ['哪隻腳在前', '請人從背後輕推一下，先踏出去的那隻腳通常放前面。試了不順就換邊。'],
    ['綁上固定器', '找平的地方，面向山上或坐著穿。先清掉鞋底的雪，腳跟往後貼緊靠背，先綁腳踝那條，再綁腳尖那條。'],
    ['安全帽和護具', '戴安全帽和手套。初學者建議加護腕和護臀。'],
  ]], ['起身的另一種方法', [['從趴著站起來', '坐著時抱住膝蓋翻身變成趴著，板子橫放，用前刃踩住雪，雙手推地站起來。很多人覺得這樣比較省力。']]]],
  drills: [['站姿蹲起 10 次', '慢慢下、慢慢上，上半身一直立著。'], ['坐下再站起來 5 次', '每次站起來前，先看板子有沒有橫著。'], ['往前跪趴 3 次', '從跪著開始，練前臂先碰雪、頭抬起來。']],
  next: '做到這些，就可以學單腳滑行', ready: ['不用人扶就能站起來', '跌倒時手會自動收到胸前', '能蹲著停 3 秒不晃'],
  place: { ...NIPO, but: '不用上山，在 Nipo 雙人椅（ニポチェア）下面的平地練就好。' }, safeTitle: '在雪場都要記得',
  safe: [['板子不要離手', '脫下的板子要翻面放，讓固定器插在雪裡，不然會自己滑走。'], fixFront[1], fixFront[2], ['繩索和標示', '不要穿過繩索，也不要滑進標示關閉的地方。']],
}

// ---------------------------------------------------------------- 2
const PUSH = [[0.6, 1.08], [2.3, 2.68]]
const skateSpeed = keys([[0, 0.25], [0.6, 0.25], [1.1, 1.0], [2.3, 0.72], [2.7, 1.25], [6.4, 0.75], [7.6, 0]])
const FORE = 0.22 // where the free foot steps down, beside the front foot
const footAt = (t, s, sAt) => { // the free foot: on the snow it stays where it stands
  for (const [a, b] of PUSH) {
    if (t >= a && t <= b) return { a: FORE - (s - sAt(a)), c: 0.3, u: -0.014, deg: 20, snow: 1, tip: 0 }
    if (t > a - 0.55 && t < a) { const k = ease((t - a + 0.55) / 0.55); const from = a === PUSH[0][0] ? 0.0 : -0.14; return { a: from + (FORE - from) * k, c: 0.3, u: -0.014 + Math.sin(k * Math.PI) * 0.09, deg: 20, snow: 1 } }
    if (t > b && t < b + 0.45 && a === PUSH[0][0]) { const k = ease((t - b) / 0.45); return { a: FORE - (sAt(b) - sAt(a)) * 1 + (-0.14 - (FORE - (sAt(b) - sAt(a)))) * k, c: 0.3, u: -0.014 + Math.sin(k * Math.PI) * 0.06, deg: 20, snow: 1 } }
  }
  const e = PUSH[1][1]
  const q = FORE - (sAt(e) - sAt(PUSH[1][0]))
  const k = ease((t - e) / 0.75)
  if (t > e) return { a: q + (-0.135 - q) * k, c: 0.3 + (-0.065 - 0.3) * k, u: -0.014 + (0.014 + 0) * k + Math.sin(k * Math.PI) * 0.13, deg: 20 - 29 * k, snow: 1 }
  return { a: 0, c: 0.3, u: -0.014, deg: 20, snow: 1 }
}
const sAt = (() => { const l = [0]; for (let i = 1; i <= 920; i++) l.push(l[i - 1] + (skateSpeed(i / 120) + skateSpeed((i - 1) / 120)) / 240); return (t) => l[Math.round(clamp(t, 0, 7.6) * 120)] })()
const skate = ride({
  name: '單腳滑行', theta: 1 * RAD, len: 7.6, cut: true, view: 'side', heading: () => 90 * RAD, course: () => 90 * RAD, speed: skateSpeed, edge: () => 0,
  front: keys([[0, 0.96], [2.85, 0.97], [3.8, 0.66], [7.6, 0.62]]),
  phases: [
    { to: 1.5, name: '踩推', say: '前腳站穩，後腳往後推雪', more: '後腳踩在靠近前腳的地方，步伐小一點。', force: '後腳往後推，前腳只負責站穩。', weight: '幾乎都在前腳上。' },
    { to: 3.1, name: '再推', say: '再推一次，讓板子動起來', more: '眼睛看前面，不看腳。', force: '後腳貼著地往後推，推完馬上收回來。', weight: '還是在前腳上，身體不要往後倒。' },
    { to: 4.1, name: '踩上板', say: '後腳踩到板子上', more: '踩在後固定器前面，鞋子側邊貼著固定器。', force: '後腳輕輕放上去，貼住後固定器。', weight: '慢慢回到兩腳中間，前腳多一點。' },
    { to: 7.6, name: '滑行', say: '板子放平，往前滑到自己停', more: '膝蓋彎著，看著要去的方向。', force: '兩腳平平踩，腳踝放鬆。', weight: '前腳比後腳多一點。' },
  ],
  body: (t, q) => { const on = ease((t - 2.9) / 0.8); return { backFoot: footAt(t, q.s, sAt), press: 0, knee: 134 + on * 10, ankle: 15, trunk: 14, lim: [4, 30], gaze: 1.15, twist: 0.42, turnHips: 0.3 - on * 0.1, arms: 0.25 } },
  marks: (t, q) => {
    const pushing = PUSH.some(([a, b]) => t >= a && t <= b)
    const back = q.p.feet[1].p
    const share = q.phase < 2 ? [1, pushing ? 0.5 : 0] : q.phase === 2 ? [0.9, 0.3] : [0.75, 0.5]
    return { soles: share.map((k) => ({ heel: k * 0.7, toe: k * 0.8 })), lines: {}, arrows: pushing ? [push(add(back, V(0, -0.1, 0)), sum([q.p.frame.along, -1]), 0.36)] : q.phase === 3 ? [push(add(q.p.feet[0].p, V(-0.2, 0.2, 0)), V(0, -1, 0), 0.24)] : [], words: [[W('重心在前腳'), F('back', '後腳往後推')], [W('重心留在前腳'), F('back', '後腳往後推')], [T('back', '貼著後固定器踩')], [W('前腳多一點'), T('eyes', '看前面')]][q.phase] }
  },
})
const chairTurn = (t) => keys([[0, 1.32], [1.5, 1.32], [3, 0.85], [6.5, 0.6]])(t)
const liftOff = (() => {
  const speed = keys([[0, 1.1], [2, 1.1], [3.2, 1.7], [4.6, 1.9], [6.5, 0.9]])
  const seatAt = [-0.27, 0.6]
  const back = { a: -0.135, c: -0.065, u: 0.0, deg: 6 }
  const a = tumble({
    name: '下纜車', theta: 6 * RAD, len: 6.5, view: 'side', look: { zoom: 1.12, up: 0.12 }, heading: () => 90 * RAD, speed,
    phases: [
      { to: 1.5, name: '板頭朝前', say: '快到時，把板頭轉向正前方', more: '坐到椅子前緣，後腳踩在後固定器前面。', force: '前腳腳尖微微抬起，讓板頭先碰到雪。', weight: '坐在椅子上，身體微微往前。' },
      { to: 3, name: '站起來', say: '板子貼平雪面，再站起來', more: '一手輕推椅子，不要抓著椅子不放。', force: '兩腳平平踩住板子，用大腿站起來。', weight: '往前移到前腳上方。' },
      { to: 5, name: '直直滑', say: '直直往前滑，離開下車區', more: '看前面，不要急著轉彎或煞車。', force: '兩腳平平踩，腳踝放鬆，板子保持平的。', weight: '前腳多一點，膝蓋彎著。' },
      { to: 6.5, name: '讓開', say: '滑到旁邊再停', more: '後面的人馬上就到，不要停在下車的地方。', force: '坡變平就會自己慢下來。', weight: '留在前腳多一點的位置。' },
    ],
    moments: [
      [0, { raise: 0.16, face: 1.32, backFoot: back, set: { f: seatAt[0], r: seatAt[1], trunk: 2 }, hands: [[0.02, 0.84, 0.18], [-0.34, 0.66, -0.34]], gaze: 0 }],
      [1.1, { raise: 0.02, face: 1.32, backFoot: back, set: { f: seatAt[0] + 0.02, r: seatAt[1] - 0.02, trunk: 8 }, hands: [[0.06, 0.84, 0.18], [-0.34, 0.64, -0.34]], gaze: 0 }],
      [1.6, { raise: 0, face: 1.32, backFoot: back, set: { f: seatAt[0] + 0.05, r: seatAt[1] - 0.01, trunk: 20 }, hands: [[0.14, 0.84, 0.2], [-0.34, 0.64, -0.34]], gaze: 0 }],
      [3, { edge: 0, press: 0, face: 0.85, front: 0.68, backFoot: back, knee: 132, ankle: 15, trunk: 18, lim: [4, 30], gaze: 0.55, twist: 0.2, arms: 0.2 }],
      [5, { edge: 0, press: 0, face: 0.6, front: 0.66, backFoot: back, knee: 140, ankle: 15, trunk: 15, lim: [4, 30], gaze: 0.75, twist: 0.25, arms: 0.2 }],
      [6.5, { edge: 0, press: 0, face: 0.6, front: 0.62, backFoot: back, knee: 140, ankle: 15, trunk: 15, lim: [4, 30], gaze: 0.75, twist: 0.25, arms: 0.2 }],
    ],
    marks: (t, q) => {
      const p = q.p
      const k = q.phase
      const gap = a.line.s(t) - a.line.s(Math.min(t, 1.9)) - 0.55 * Math.max(0, t - 1.9) // the chair goes on at its own pace
      const up = t < 1.1 ? 0 : 0
      const at = sum([p.frame.mid, 1], [p.frame.along, seatAt[0] - 0.02 - gap], [V(0, 1, 0), seatAt[1] - 0.1 + up + gap * 0.16], [p.frame.n, -0]) 
      const d = unit(V(0, 0, 1))
      const share = k === 0 ? [0.15, 0.05] : k === 1 ? [0.8, 0.55] : [0.75, 0.5]
      return { seat: gap < 5 ? { at, ahead: d } : null, ball: k > 0 && t > 2, soles: share.map((v) => ({ heel: v * 0.75, toe: v * 0.8 })), arrows: k === 1 ? [shiftTo(p, sum([p.frame.along, 1], [V(0, 1, 0), 0.8]), 0.34)] : k === 2 ? [push(add(p.feet[0].p, V(-0.2, 0.24, 0)), V(0, -1, 0), 0.24)] : [], words: [[T('nose', '板頭朝正前方'), T('back', '後腳貼著固定器')], [W('往前、往上站'), T('eyes', '看前面')], [W('前腳多一點'), F('front', '板子踩平')], [T('eyes', '滑到旁邊再停')]][k] }
    },
  })
  return a
})()
const leanBack = ride({
  len: 3, theta: 5 * RAD, view: 'side', heading: () => 90 * RAD, course: () => 90 * RAD, speed: keys([[0, 1], [3, 2.3]]), edge: () => 0, front: keys([[0, 0.6], [0.5, 0.6], [1.6, 0.06]]), phases: [{ to: 3 }],
  body: (t) => { const k = ease((t - 0.5) / 1.3); return { backFoot: { a: -0.135, deg: -9 }, press: 0, knee: 142 - k * 6, ankle: 13, trunk: 14, lim: [4, 30], gaze: 1.1, twist: 0.35, arms: 0.2 + k * 0.5, ...(k > 0.02 ? { free: { trunk: 12 - k * 8 }, shift: -k * 0.16 } : {}) } },
  marks: (t, q) => ({ lines: {}, soles: [{ heel: 0.2, toe: 0.15 }, { heel: 0.9, toe: 0.7, bad: t > 1 }], arrows: t > 1 ? [shiftTo(q.p, sum([q.p.frame.along, -1]), 0.34, 'bad')] : [], words: t > 1 ? [X('weight', '重心倒向後腳'), X('nose', '板子往前衝出去')] : [] }),
})
const lookDown = ride({
  len: 2.8, theta: 1 * RAD, view: 'front', heading: () => 90 * RAD, course: () => 90 * RAD, speed: () => 0.9, edge: () => 0, front: () => 0.62, phases: [{ to: 2.8 }],
  body: (t) => { const k = ease((t - 0.4) / 0.9); return { backFoot: { a: -0.135, deg: -9 }, press: 0, knee: 142 + k * 16, ankle: 13, lim: [0, 30], waist: k * 38, free: { trunk: 14 + k * 8 }, look: k * 0.6, gaze: 0.9 - k * 0.5, twist: 0.3, arms: 0.1 } },
  marks: (t) => ({ lines: {}, words: t > 1 ? [X('eyes', '低頭看腳'), X('weight', '重心跑到板子外面')] : [] }),
})
const B2 = {
  id: 'b2', name: '單腳滑行和下纜車', alias: '只有前腳綁在板子上',
  aim: '一隻腳穿著板子往前推、往前滑，平穩離開纜車。', key: ['重心放在前腳', '下車後直直滑，離開再停'],
  acts: [skate, liftOff],
  wrongs: [
    { name: '身體往後倒', see: '板子往前衝出去，人往後坐下。', fix: '鼻子和前腳的膝蓋對齊，把重量放回前腳。', act: leanBack },
    { name: '低頭看腳', see: '腰彎下去，重心跑到板子外面，很容易歪倒。', fix: '看前面遠一點的地方，腳的感覺用腳底去找。', act: lookDown },
  ],
  more: [['搭纜車前', [['排隊', '前腳綁好，後腳鬆開，把後腳的固定器扣好不要拖地。'], ['上車', '走到停止線，板頭朝前，看著後面的椅子，碰到小腿就坐下。'], ['坐穩', '放下安全桿，背包抱在前面。快到山頂，看到標示再打開安全桿。'], ['需要慢一點', '第一次搭就先跟工作人員說，他們可以把速度放慢。']]]],
  drills: [['平地推 10 公尺', '推 3 下就把後腳踩上板，滑到自己停。'], ['緩坡直滑 5 公尺', '選下面是平地的小坡，後腳踩上板直直滑，不用煞車。'], ['練站起來的動作', '坐在椅子前緣，不用手就站起來 5 次。']],
  next: '做到這些，就可以搭纜車學後刃', ready: ['後腳踩上板後能直直滑 5 公尺', '滑的時候看前面，不看腳', '知道下車後要往哪一邊讓開'],
  place: { ...NIPO, but: '先在平地練單腳滑行，再搭 Nipo 雙人椅（ニポチェア）。下車前看清楚要往哪一邊離開。' },
  safe: [['下車跌倒了', '先趕快爬到旁邊，讓後面的人下車，再站起來。'], ['錯過下車', '坐好不要跳，工作人員會把纜車停下來。'], fixFront[2]],
}

// ---------------------------------------------------------------- 3
const P3 = [
  { to: 2.3, name: '站穩', say: '腳尖抬起，踩住後刃', more: '腳跟把板邊壓進雪裡，板子就不會動。', force: '兩腳的腳跟一樣重，腳尖輕輕往上勾。', weight: '在後刃正上方。膝蓋微彎，上半身立著。' },
  { to: 4.3, name: '放開', say: '腳尖慢慢放低，板子開始滑', more: '只放一點點，前刃不能碰到雪。', force: '腳尖慢慢放低一點，腳跟還是踩著。', weight: '臀部和膝蓋往板子上方移一點。' },
  { to: 7.1, name: '等速', say: '腳尖停在中間，速度就不變', more: '兩腳出一樣的力，板子才會橫著走。', force: '腳尖停在中間不動，兩腳出一樣的力。', weight: '回到後刃正上方，跟著板子一起走。' },
  { to: 10, name: '煞車', say: '腳尖抬起來，往下坐', more: '後刃咬住雪，雪就把你推住。', force: '腳尖抬起來，腳跟壓進雪裡。', weight: '往後、往下坐，膝蓋彎得更多。' },
]
const heelAct = slip(1, {
  phases: P3,
  words: (i, q) => (i === 3 && q.v === 0 ? [W('停住了，慢慢站回來'), F('heel', '腳跟踩住'), T('toe', '腳尖抬起')] : [[W('重心在後刃上方'), F('heel', '腳跟踩住'), T('toe', '腳尖抬起')], [W('重心往前移一點'), T('toe', '腳尖慢慢放低')], [W('重心回到後刃上方'), F('heel', '兩腳一樣重')], [W('往後、往下坐'), ...(q.brake > 0.08 ? [F('brake', '雪把你往上坡推')] : []), T('toe', '腳尖抬起')]][i]),
})
const waistHeel = ride({
  len: 3.2, theta: 14 * RAD, view: 'side', heading: () => 0, course: () => 90 * RAD, speed: () => 0.75, edge: () => 11, phases: [{ to: 3.2 }],
  body: (t) => { const k = ease((t - 0.3) / 1.1); return { knee: 125 + k * 33, ankle: 13 - k * 7, free: { trunk: 9 + k * 11 }, waist: k * 42, arms: 0.1 - k * 0.3, look: k * 0.5 } },
  marks: (t) => ({ words: t > 0.9 ? [X('eyes', '低頭看腳'), X('weight', '重心跑到腳尖那側'), X('knee', '膝蓋打直')] : [] }),
})
const oneFoot = ride({
  len: 3.3, theta: 14 * RAD, view: 'front', heading: deg(keys([[0, 0], [0.5, 0], [2.7, 30]])), course: deg(keys([[0, 90], [0.5, 90], [2.7, 62]])), speed: keys([[0, 0.5], [0.5, 0.55], [2.9, 1.8]]), edge: keys([[0, 10], [2.7, 7]]), front: keys([[0, 0.5], [0.5, 0.5], [2, 0.86]]), phases: [{ to: 3.3 }],
  marks: (t, q) => ({ arrows: t > 0.9 ? [shiftTo(q.p, q.p.frame.along, 0.3, 'bad')] : [], words: t > 0.9 ? [X('weight', '重量跑到前腳'), X('nose', '這一頭往下掉')] : [] }),
})
const SAFE3 = [
  ['快摔倒時', '身體放低，雙手握拳收在胸前，不要用手掌撐地。往後坐下時收下巴。'],
  ['站起來', '板子橫放，坐在雪上。一手抓前刃，另一手在身後推，慢慢站起來。'],
  fixFront[1], fixFront[2],
]
const HEEL = {
  id: 'heel', name: '後刃側滑', alias: '也叫推坡',
  aim: '板子橫著往下滑，要慢就慢，想停就停。以後每一課的煞車都靠它。', key: ['腳尖放低，板子就走', '腳尖抬起，板子就停'],
  acts: [{ ...heelAct, name: '後刃側滑' }],
  trial: slipTrial(1, { title: '拖動腳尖，讓板子滑 3 公尺再停住', zones: ['太平', '滑', '慢、停'], ends: ['腳尖放低', '腳尖抬高'], high: '腳尖抬起：煞車', low: '腳尖放低：加速', middle: '腳尖在中間：等速', stuck: '前刃卡住', over: '重心衝到板子前面', fast: '有點快了，腳尖抬高一點', alert: ['前刃卡到雪了', '腳尖放得太低。下次只放低一點點，快了就抬起來。'] }),
  wrongs: [
    { name: '板子放太平', see: '前刃卡到雪，整個人往前摔。', fix: '腳尖那一側永遠比雪面高一點，小腿一直靠著靠背。', act: caught(1, [X('toe', '腳尖一直往下放'), X('toeEdge', '前刃卡住'), X('weight', '重心衝到板子前面')]) },
    { name: '彎腰看腳', see: '頭往前掉，重心跑到腳尖那側，想煞車時用不上力。', fix: '看遠方一個固定的點。要站低，就彎膝蓋，不要彎腰。', act: waistHeel },
    { name: '重量偏一隻腳', see: '比較重的那一頭往下掉，板子歪掉、越滑越快。', fix: '把重量移回另一隻腳，等板子橫回來再繼續。', act: oneFoot },
  ],
  drills: [['原地抬放腳尖 10 次', '不用滑動，感覺小腿碰到靠背。'], ['滑 3 公尺停一次，做 5 次', '每次都停到完全不動，再放下一次。'], ['先選好位置再停', '看一根桿子，滑到它旁邊停住。']],
  next: '做到這些，就可以學前刃', ready: ['連續 5 次停在自己選的位置', '滑的時候眼睛看遠方，不看腳', '板子一直橫著，沒有歪掉'],
  place: { ...NIPO, but: '別選太平的雪道，像 10 號平均只有 4 度，板子滑不動，前刃反而容易卡雪。' }, safeTitle: '先學會這些再滑', safe: SAFE3, note: '動畫的坡是 14 度，比初學雪道陡，動作才看得清楚。',
}

// ---------------------------------------------------------------- 4
const toeAct = slip(-1, {
  name: '前刃側滑',
  phases: [
    { to: 2.3, name: '站穩', say: '面向山上，小腿頂住靴子前面', more: '腳跟抬起來，前刃就咬進雪裡。', force: '小腿往前頂，兩腳的腳掌前半一樣重。', weight: '在前刃正上方。臀部往前，不要往後翹。' },
    { to: 4.3, name: '放開', say: '腳跟慢慢放低，板子開始滑', more: '只放一點點，後刃不能碰到雪。', force: '小腿頂的力量放掉一點，腳跟跟著降低。', weight: '臀部往板子上方移回一點。' },
    { to: 7.1, name: '等速', say: '腳跟停在中間，速度就不變', more: '抬頭看山上的一個點，不要看腳。', force: '小腿輕輕頂著不動，兩腳出一樣的力。', weight: '留在前刃上方，身體站高一點。' },
    { to: 10, name: '煞車', say: '膝蓋往雪裡頂，臀部往前', more: '前刃咬住雪，雪就把你推住。', force: '膝蓋和腳踝往前彎，小腿用力頂靴子。', weight: '往前刃的方向移，膝蓋彎得更多。' },
  ],
  words: (i, q) => (i === 3 && q.v === 0 ? [W('停住了，慢慢站回來'), F('toe', '腳尖踩住'), T('heel', '腳跟抬起')] : [[W('重心在前刃上方'), F('toe', '腳尖踩住'), T('heel', '腳跟抬起')], [W('重心移回來一點'), T('heel', '腳跟慢慢放低')], [W('重心在前刃上方'), F('shin', '小腿頂著靴子')], [W('膝蓋和臀部往前'), ...(q.brake > 0.08 ? [F('brake', '雪把你往上坡推')] : []), T('heel', '腳跟抬起')]][i]),
})
const bumOut = ride({
  len: 3.2, theta: 14 * RAD, view: 'side', heading: () => 180 * RAD, course: () => 90 * RAD, speed: keys([[0, 0.7], [3.2, 1.3]]), edge: keys([[0, -11], [1.6, -7]]), phases: [{ to: 3.2 }],
  body: (t) => { const k = ease((t - 0.3) / 1.1); return { knee: 142 + k * 24, ankle: 25 - k * 21, lim: [0, 34], waist: k * 40, free: { trunk: 3 + k * 14 }, arms: 0.1, look: k * 0.55 } },
  marks: (t) => ({ words: t > 0.9 ? [X('hips', '屁股往後翹'), X('weight', '重心離開前刃'), X('eyes', '低頭看雪')] : [] }),
})
const B4 = {
  id: 'b4', name: '前刃側滑', alias: '面向山上推坡',
  aim: '換成面向山上，用腳尖那一側慢慢滑、停下來。會兩邊的煞車，才能學轉彎。', key: ['小腿頂住靴子，板子就停', '腳跟放低一點，板子就走'],
  acts: [toeAct],
  trial: slipTrial(-1, { title: '拖動腳跟，讓板子滑 3 公尺再停住', zones: ['太平', '滑', '慢、停'], ends: ['腳跟放低', '腳跟抬高'], high: '腳跟抬起：煞車', low: '腳跟放低：加速', middle: '腳跟在中間：等速', stuck: '後刃卡住', over: '重心往後倒', fast: '有點快了，腳跟抬高一點', alert: ['後刃卡到雪了', '腳跟放得太低，會往山下的方向摔。下次只放低一點點。'] }),
  wrongs: [
    { name: '屁股往後翹', see: '重心離開前刃，板子咬不住雪，越滑越快。', fix: '肚子往山上推，讓臀部回到前刃上方，用小腿去頂靴子。', act: bumOut },
    { name: '腳跟放太低', see: '後刃卡到雪，整個人往山下倒。這一摔比較重。', fix: '腳跟永遠比雪面高一點。怕的時候先頂小腿煞車，不要站直。', act: caught(-1, [X('heel', '腳跟一直往下放'), X('heelEdge', '後刃卡住'), X('weight', '重心往後倒')]) },
  ],
  drills: [['扶著同伴頂小腿 10 次', '原地站著，同伴在山上那一側牽手，練腳跟抬起放下。'], ['滑 3 公尺停一次，做 5 次', '每次停住後，數 3 秒再放下一次。'], ['前刃、後刃輪流', '同一段坡，一趟用後刃，一趟用前刃，速度要差不多。']],
  next: '做到這些，就可以學落葉飄', ready: ['前刃也能連續 5 次停住', '滑的時候看著山上，不看板子', '小腿一直感覺得到靴子前面'],
  place: { ...NIPO, but: '太平的地方後刃容易卡雪，找坡度明顯一點的中段練。' },
  safe: [['看不到下面', '前刃是背對山下滑，每滑幾公尺就停下來，回頭看下面有沒有人。'], ['快摔倒時', '往前跪下，前臂貼雪，頭抬起來，不要用手掌撐。'], ...fixFront.slice(1)],
  note: '動畫的坡是 14 度，比初學雪道陡，動作才看得清楚。',
}

// ---------------------------------------------------------------- 5
function leaf(side, text) {
  const at = side > 0 ? 0 : 180
  const turn = keys([[0, 0], [1.2, 0], [2.3, 17], [3.9, 15], [5, 0], [6.4, 0], [7.5, -17], [9.1, -15], [10.2, 0], [11.2, 0]]) // nose down, tail down
  const run = keys([[0, 90], [1.2, 60], [2.2, 42], [3.9, 42], [5, 75], [5.7, 90], [6.4, 120], [7.4, 138], [9.1, 138], [10.2, 105], [11.2, 90]])
  const e = keys([[0, 18], [1, 18], [2.1, 8.5], [3.8, 9.5], [4.7, 17], [5.5, 18], [6.2, 18], [7.3, 8.5], [9, 9.5], [9.9, 17], [11.2, 18]])
  const end = side > 0 ? 'heel' : 'toe'
  return ride({
    name: text.name, theta: 12 * RAD, len: 11.2, loop: true, view: side > 0 ? 'front' : 'back', look: { zoom: 1.08 },
    heading: deg((t) => at + side * turn(t)), course: deg((t) => (side > 0 ? run(t) : 180 - run(t))), edge: (t) => side * e(t),
    speed: keys([[0, 0], [1.2, 0], [2.6, 1.5], [3.8, 1.75], [5.2, 0], [6.4, 0], [7.8, 1.5], [9, 1.75], [10.4, 0], [11.2, 0]]),
    front: keys([[0, 0.5], [0.7, 0.5], [1.6, 0.66], [3.7, 0.64], [4.6, 0.5], [5.9, 0.5], [6.8, 0.34], [8.9, 0.36], [9.8, 0.5], [11.2, 0.5]]),
    phases: text.phases,
    body: (t) => { const g = keys([[0, 0], [0.6, 0.2], [1.4, 1.0], [3.8, 0.9], [5, 0.1], [5.8, -0.2], [6.6, -0.95], [9, -0.85], [10.3, 0], [11.2, 0]])(t); return { gaze: g, twist: g * 0.22 } },
    marks: (t, q) => {
      const i = q.phase
      const arrows = []
      if (i === 0 && t > 0.5) arrows.push(toNose(q))
      if (i === 1) arrows.push(press(q.p, 0, end, 0.8))
      if (i === 2 || i === 5) { arrows.push(...bothPress(q, end)); if (q.brake > 0.1) arrows.push(brake(q.p, q.vel, q.brake)) }
      if (i === 3) arrows.push(toTail(q))
      if (i === 4) arrows.push(press(q.p, 1, end, 0.8))
      const b = (i === 2 || i === 5) && q.brake > 0.1 ? [F('brake', '雪把你推住')] : []
      return { arrows, words: [[W('重心移向前腳')], [F('front', text.front), T('nose', '板頭朝這邊走')], [W('回到兩腳中間'), ...b], [W('重心移向後腳')], [F('back', text.back), T('tail', '板尾朝這邊走')], [W('回到兩腳中間'), ...b]][i] }
    },
  })
}
const leafPhases = (edge) => [
  { to: 1.5, name: '移前', say: '眼睛看前腳那一側，重量移過去', more: '前腳的膝蓋和臀部一起往那邊移一點。', force: `前腳的${edge}多踩一點，後腳放輕。`, weight: '從中間移到前腳上方，大約前 6 成、後 4 成。' },
  { to: 3.9, name: '往前飄', say: '板頭微微朝下，斜斜滑過去', more: `還是用${edge === '腳跟' ? '後刃' : '前刃'}滑，不要換邊。`, force: `前腳踩著，${edge === '腳跟' ? '腳尖' : '腳跟'}保持抬起。`, weight: '留在前腳上方，不要再往前倒。' },
  { to: 5.5, name: '停', say: '重量回到中間，板子橫回來停住', more: '和側滑的煞車一樣。', force: edge === '腳跟' ? '兩腳一樣重，腳尖抬起來。' : '兩腳一樣重，小腿頂住靴子。', weight: '回到兩腳中間，往下蹲一點。' },
  { to: 6.7, name: '移後', say: '換看後腳那一側，重量移過去', more: '後腳的膝蓋和臀部一起往那邊移。', force: `後腳的${edge}多踩一點，前腳放輕。`, weight: '從中間移到後腳上方。' },
  { to: 9.1, name: '往回飄', say: '板尾帶頭，斜斜滑回來', more: '像落葉一樣，左右來回慢慢往下。', force: `後腳踩著，${edge === '腳跟' ? '腳尖' : '腳跟'}保持抬起。`, weight: '留在後腳上方。' },
  { to: 11.2, name: '停', say: '重量回中間，再停一次', more: '每次都完全停住，再換方向。', force: '兩腳一樣重，用同一邊的板刃煞車。', weight: '回到兩腳中間。' },
]
const leafHeel = leaf(1, { name: '用後刃', front: '前腳腳跟多踩一點', back: '後腳腳跟多踩一點', phases: leafPhases('腳跟') })
const leafToe = leaf(-1, { name: '用前刃', front: '前腳腳尖多踩一點', back: '後腳腳尖多踩一點', phases: leafPhases('腳尖') })
const noseDive = ride({
  len: 3.8, theta: 12 * RAD, view: 'front', look: { zoom: 1.08 }, heading: deg(keys([[0, 10], [0.6, 16], [3, 74]])), course: deg(keys([[0, 50], [0.8, 45], [3, 78]])), speed: keys([[0, 0.8], [0.8, 1.1], [3.4, 3.4]]), edge: keys([[0, 9], [3, 4]]), front: keys([[0, 0.6], [1.4, 0.88]]), phases: [{ to: 3.8 }],
  body: () => ({ gaze: 1, twist: 0.25 }),
  marks: (t, q) => ({ arrows: t > 0.8 ? [shiftTo(q.p, q.p.frame.along, 0.34, 'bad')] : [], words: t > 0.8 ? [X('weight', '重量一直留在前腳'), ...(t > 1.8 ? [X('nose', '板頭朝正下方，越來越快')] : [])] : [] }),
})
const B5 = {
  id: 'b5', name: '落葉飄', alias: '左右來回斜滑',
  aim: '用同一邊的板刃左右來回滑，學會用重量決定方向。', key: ['重量往哪一腳，就往哪邊走', '重量回中間，就停'],
  acts: [leafHeel, leafToe],
  trial: leafTrial(),
  wrongs: [
    { name: '重量放太久', see: '板頭轉成朝正下方，速度一下子變快。', fix: '一開始斜滑就準備回到中間。太快時兩腳踩一樣重，板子會橫回來。', act: noseDive },
    { name: '斜滑時放平', see: '下坡側的板刃卡到雪，人往山下摔。', fix: '不管往哪邊飄，下坡側的板刃都要保持抬起。', act: caught(1, [X('toe', '腳尖放低了'), X('toeEdge', '前刃卡住'), X('weight', '重心衝到板子前面')]) },
  ],
  drills: [['左右各飄 5 次', '每次都停住再換方向。'], ['畫一條寬一點的 Z', '從雪道中間到旁邊 3 分之 1 的寬度，不要滑到邊緣。'], ['後刃會了換前刃', '前刃看不到下面，每次換方向前先回頭看。']],
  next: '做到這些，就可以學轉彎', ready: ['兩邊都能停在想停的地方', '前刃、後刃都做得到', '方向是用重量換的，不是用手甩'],
  place: { ...NIPO, but: '要用到比較寬的地方，人多時先等旁邊的人滑過去。' },
  safe: [['橫越雪道前', '斜滑會切過別人的路線，先看上面有沒有人滑下來。'], ...fixFront],
}

// ---------------------------------------------------------------- 6
function single(toToe, text) {
  const flip = (a) => (toToe ? a : 180 - a)
  const sg = toToe ? 1 : -1
  const h = keys([[0, 14], [1.1, 14], [2.1, 30], [3.3, 88], [4.7, 148], [5.8, 172], [7.2, 178]])
  const c = keys([[0, 36], [1.1, 34], [2.1, 44], [3.3, 84], [4.7, 122], [5.8, 124], [7.2, 105]])
  const e = keys([[0, 10], [1.3, 10], [2.4, 5], [3.35, 0.4], [4.0, -7], [5, -11], [6, -15], [7.2, -18]])
  const from = toToe ? ['腳跟', '後刃'] : ['腳尖', '前刃']
  const to = toToe ? ['腳尖', '前刃', 'toe'] : ['腳跟', '後刃', 'heel']
  const head = (t) => flip(h(t))
  const look = keys([[0, 40], [0.9, 60], [1.6, 90], [3.3, 125], [4.7, 165], [7.2, 180]])
  return ride({
    name: text, theta: 11 * RAD, len: 7.8, cut: true, view: 'front', look: { zoom: 1.12 },
    heading: deg(head), course: deg((t) => flip(c(t))), edge: (t) => sg * e(t),
    speed: keys([[0, 0.9], [1.2, 1.0], [2.2, 1.45], [3.5, 2.6], [4.7, 2.5], [5.9, 1.5], [7.2, 0], [7.8, 0]]),
    front: keys([[0, 0.5], [0.9, 0.54], [1.9, 0.7], [3.4, 0.68], [4.6, 0.56], [5.8, 0.5], [7.8, 0.5]]),
    phases: [
      { to: 1.1, name: '斜滑', say: `先用${from[1]}斜斜地滑，慢慢的`, more: '和落葉飄一樣。先確認要去的那邊沒有人。', force: `${from[0]}踩著，兩腳差不多重。`, weight: `在${from[1]}上方。` },
      { to: 3.3, name: '板頭朝下', say: '看向要去的方向，重量放到前腳', more: '板子會放平，板頭自己轉向山下。這時會變快，不要往後退。', force: `${from[0]}慢慢放鬆，板子變平，前腳踩穩。`, weight: '移到前腳上方，大約前 7 成。' },
      { to: 4.9, name: '換刃', say: `板頭朝下之後，才壓${to[0]}`, more: `前腳先壓，後腳再跟上，板子就往旁邊轉。`, force: toToe ? '前腳的小腿和膝蓋先往前頂，後腳跟著把板尾推過去。' : '前腳的腳跟先踩、腳尖抬起，後腳跟著把板尾推過去。', weight: `從前腳上方，移到${to[1]}上方。` },
      { to: 7.8, name: '煞車', say: '板子橫過來，兩腳一樣重停住', more: '最後就是側滑的煞車。', force: toToe ? '小腿頂住靴子，兩腳一樣重。' : '腳尖抬起，兩腳的腳跟一樣重。', weight: `回到兩腳中間，在${to[1]}上方往下蹲。` },
    ],
    body: (t) => lookTo(head, (u) => flip(look(u)))(t),
    marks: (t, q) => {
      const i = q.phase
      const a = []
      if (i === 0) a.push(...bothPress(q, toToe ? 'heel' : 'toe'))
      if (i === 1 && t < 2.9) a.push(toNose(q))
      if (i === 2) { a.push(press(q.p, 0, to[2], 0.9)); if (t > 3.9) a.push(push(add(sum([q.p.frame.mid, 1], [q.p.frame.along, -0.6]), q.p.frame.n, 0.08), sum([q.p.frame.side, -sg]), 0.36, 'toes')) }
      if (i === 3) { a.push(...bothPress(q, to[2])); if (q.brake > 0.1) a.push(brake(q.p, q.vel, q.brake)) }
      const w = [[W(`重心在${from[1]}上方`), T('eyes', '看要去的方向')], t < 2.7 ? [W('重心移到前腳'), T('eyes', '看向山下')] : [W('留在前腳，不要後退'), T('nose', '板頭朝下，板子是平的')], [F('front', `前腳先壓${to[0]}`), ...(t > 3.9 ? [T('tail', '板尾跟著轉過去')] : [])], [W('回到兩腳中間'), ...(q.brake > 0.1 ? [F('brake', '雪把你推住')] : [F(to[2], `${to[0]}踩住`)])]][i]
      return { arrows: a, words: w }
    },
  })
}
const sitBack = (theta) => ride({
  len: 3.8, theta: theta * RAD, view: 'front', look: { zoom: 1.12 }, heading: deg(keys([[0, 24], [1.2, 50], [2.6, 80], [3.8, 84]])), course: deg(keys([[0, 40], [1.2, 55], [2.6, 80], [3.8, 84]])), speed: keys([[0, 1.1], [3.8, 4.2]]), edge: keys([[0, 8], [1.6, 4], [3, 3]]), front: keys([[0, 0.5], [0.5, 0.5], [1.7, 0.24]]), phases: [{ to: 3.8 }],
  body: (t) => { const k = ease((t - 0.5) / 1.2); return { gaze: 0.9, twist: 0.2, arms: 0.1 + k * 0.4, most: 168, knee: 138 - k * 10 } },
  marks: (t, q) => ({ arrows: t > 1 ? [shiftTo(q.p, sum([q.p.frame.along, -1]), 0.34, 'bad')] : [], words: t > 1 ? [X('weight', '重量退到後腳'), X('nose', '板頭太輕，轉不過去')] : [] }),
})
const early = (() => { // the new edge is pressed while the board still lies across: the lower edge catches
  const a = caught(1, [X('toe', '板子還橫著就壓腳尖'), X('toeEdge', '前刃卡住'), X('weight', '人往山下摔')])
  return a
})()
const B6 = {
  id: 'b6', name: '單次轉彎', alias: '從一邊的板刃換到另一邊',
  aim: '一次只轉一個彎，轉完就停。先學後刃轉前刃，再學前刃轉後刃。', key: ['重量放前腳，板頭就朝下', '板頭朝下之後，才換刃'],
  acts: [single(true, '後刃轉前刃'), single(false, '前刃轉後刃')],
  wrongs: [
    { name: '重量退到後腳', see: '板頭太輕轉不過去，直直往下衝。', fix: '變快時更要留在前腳。前面的肩膀和臀部往山下帶，板子才會轉。', act: sitBack(11) },
    { name: '太早換刃', see: '板子還橫著就壓另一邊，下坡側的板刃卡雪，馬上摔倒。', fix: '等板頭朝下、板子變平，再壓新的那一邊。', act: early },
  ],
  drills: [['原地轉頭再轉肩', '先看要去的方向，前手指過去，感覺重量自己到前腳。'], ['轉一個彎就停，左右各 5 次', '每次都用側滑的煞車停住。'], ['落葉飄接一個彎', '斜滑、看方向、轉、停，慢慢數 4 拍。']],
  next: '做到這些，就可以把彎接起來', ready: ['兩個方向都能轉過去再停', '板頭朝下時不會往後坐', '轉之前會先看那邊有沒有人'],
  place: { ...NIPO, but: '選人少、比較寬的那一段。先找地形是平緩到底的地方，心裡比較不怕。' },
  safe: [['轉彎前', '回頭看上面，確定要轉過去的那邊沒有人。'], ['太快了', '不要坐下，先把板子橫過來，用側滑煞車。'], ...fixFront.slice(1)],
}

// ---------------------------------------------------------------- 7, 8
function linked({ name, theta, len, wide, run, v, dv, e0, low, zoom, phases, words, view }) {
  const w = (2 * Math.PI) / len
  const head = (t) => 90 - wide * Math.cos(w * t) - wide * 0.1 * Math.cos(3 * w * t)
  const course = (t) => 90 - run * Math.cos(w * (t - 0.05 * len))
  const edge = (t) => { const c = Math.cos(w * (t + 0.062 * len)); return e0 * Math.sign(c) * Math.pow(Math.abs(c), 0.75) }
  const half = (t) => ((t % (len / 2)) / (len / 2)) // 0 and 1: across the hill; 0.5: straight down
  const look = (t) => 90 - 88 * Math.cos(w * (t + len * 0.09))
  return ride({
    name, theta: theta * RAD, len, loop: true, view: view || 'front', look: { zoom },
    heading: deg(head), course: deg(course), edge, speed: (t) => v - dv * Math.cos(2 * w * (t - 0.25)),
    front: (t) => { const k = half(t); return 0.5 + 0.17 * Math.sin(Math.PI * clamp((k - 0.04) / 0.92, 0, 1)) },
    phases,
    body: (t, q) => { // tall while the edges change, low when the turn is finished
      const k = half(t)
      const down = k > 0.5 ? Math.sin(Math.PI * clamp((k - 0.5) / 0.52, 0, 1) * 0.5) : 1 - ease(k / 0.34)
      const toe = 1 - ease((q.e + 6) / 12)
      return { ...lookTo(head, look)(t), knee: 152 - down * low * (1 - toe * (theta > 12 ? 0.5 : 0.25)), ankle: 14 + toe * (9 + down * 7) + down * 3, trunk: 12 - toe * (9 - down * 8) + down * 3, lim: [6, 34 + toe * 6], arms: 0.2 }
    },
    marks: (t, q) => {
      const k = half(t)
      const end = q.e > 0 ? 'heel' : 'toe'
      const a = []
      if (k > 0.03 && k < 0.34) a.push(toNose(q, 0.28))
      if (k >= 0.55) a.push(...[0, 1].map((i) => press(q.p, i, end, 0.5 + k * 0.4)))
      if (k >= 0.66) a.push(push(add(q.p.hips, sum([q.p.frame.side, 0.34])), V(0, -1, 0), 0.3, 'weight'))
      return { arrows: a, words: words(k, end, q) }
    },
  })
}
const s4 = (L, list) => [0, 1].flatMap((n) => list.map((p) => ({ ...p, ...(n && p.b ? p.b : {}), to: ((n + p.to) * L) / 2 })))
const linkAct = linked({
  name: '連續轉彎', theta: 10, len: 8.4, wide: 62, run: 44, v: 2.5, dv: 0.5, e0: 11, low: 26, zoom: 1.14,
  phases: s4(8.4, [
    { to: 0.38, name: '伸', say: '膝蓋伸一點，重量往前腳', more: '身體變輕，板子就容易放平，板頭朝下。', force: '腳跟慢慢放鬆，前腳踩穩。', weight: '往上、往前腳移。', b: { say: '再伸一次，重量往前腳', more: '和剛才一樣，只是換成從前刃出發。', force: '腳尖慢慢放鬆，前腳踩穩。' } },
    { to: 0.56, name: '換', say: '板頭朝下，換到腳尖', more: '板子平的時間很短，不要停在這裡。', force: '前腳先壓腳尖，後腳跟上。', weight: '從板子中間移到前刃上方。', b: { say: '板頭朝下，換到腳跟', force: '前腳先踩腳跟、抬腳尖，後腳跟上。', weight: '從板子中間移到後刃上方。' } },
    { to: 1, name: '壓', say: '膝蓋慢慢彎，把彎轉完', more: '板子要轉到橫的，速度才會降下來。', force: '兩腳一起壓腳尖，小腿頂住靴子。', weight: '在前刃上方，慢慢往下降。', b: { force: '兩腳一起踩腳跟，腳尖抬起。', weight: '在後刃上方，像慢慢坐下。' } },
  ]),
  words: (k, end) => (k < 0.38 ? [W('往上、往前腳移'), T('eyes', '先看下一個彎')] : k < 0.56 ? [T('nose', '板頭朝下'), F('front', end === 'heel' ? '前腳先踩腳跟' : '前腳先壓腳尖')] : [W('慢慢往下降'), F(end, end === 'heel' ? '腳跟踩住' : '腳尖踩住')]),
})
const straight = (theta, v0, v1) => linked2(theta, v0, v1)
function linked2(theta, v0, v1) { // turns that stop half way: the speed only grows
  const head = (t) => 90 - 26 * Math.cos(1.9 * t)
  return ride({
    len: 5.2, theta: theta * RAD, view: 'front', look: { zoom: 1.14 }, heading: deg(head), course: deg((t) => 90 - 16 * Math.cos(1.9 * (t - 0.17))), speed: keys([[0, v0], [5.2, v1]]), edge: (t) => 6 * Math.cos(1.9 * (t + 0.22)), phases: [{ to: 5.2 }],
    body: (t, q) => { const toe = 1 - ease((q.e + 5) / 10); return { ...lookTo(head, () => 90)(t), knee: 144 + toe * 6, ankle: 14 + toe * 9, trunk: 12 - toe * 9, lim: [6, 34 + toe * 4], arms: 0.3 } },
    marks: (t, q) => ({ arrows: t > 1.4 ? [push(add(q.p.spot, V(0, 0.1, 0.25)), q.vel, 0.3 + q.v * 0.06, 'bad')] : [], words: t > 1.4 ? [X('nose', '還沒橫過來就換邊'), X('weight', '一路變快')] : [] }),
  })
}
const B7 = {
  id: 'b7', name: '連續轉彎', alias: '把彎一個一個接起來',
  aim: '不用停下來，左一個彎、右一個彎，一路滑到底。', key: ['換刃時伸，轉彎時彎', '彎轉完再接下一個'],
  acts: [linkAct],
  wrongs: [
    { name: '彎轉一半就換', see: '板子一直朝山下，速度越來越快。', fix: '等板子橫過來、速度降下來，再開始下一個彎。', act: straight(10, 2.2, 5.6) },
    { name: '重量退到後腳', see: '板頭太輕，下一個彎轉不進去。', fix: '每次換刃前，前面的膝蓋和臀部先往山下帶。', act: sitBack(10) },
  ],
  drills: [['先接 2 個彎就停', '會了再接 3 個、4 個。'], ['邊滑邊數拍子', '伸、換、壓、壓，每個彎拍子一樣長。'], ['每個彎一樣大', '回頭看雪上的痕跡，左右兩邊要差不多圓。']],
  next: '做到這些，就可以控制速度', ready: ['能接 6 個彎不用停', '最後一個彎的速度和第一個一樣', '任何時候都能用側滑停住'],
  place: { ...FAIRY, why: '平均 9 度、最陡 15 度的初級雪道。24 號滑順了再來，坡度比較明顯。', but: '先在 24 號接 4 個彎試試，再換過來。' },
  safe: [['往下滑的人優先', '你在後面就要選好路線，離前面的人遠一點。'], ['太快了', '把這個彎轉久一點，讓板子橫過來，或直接用側滑停下。'], ...fixFront.slice(1)],
}

const steepWords = (k, end) => (k < 0.3 ? [W('伸起來，往前腳移'), T('eyes', '看下一個彎的出口')] : k < 0.55 ? [T('nose', '板頭很快通過朝下的位置'), F('front', end === 'heel' ? '前腳早點踩腳跟' : '前腳早點壓腳尖')] : k < 0.84 ? [W('往下壓低'), F(end, end === 'heel' ? '腳跟一直踩著' : '腳尖一直踩著')] : [T('nose', '板子轉到橫的'), F(end, '速度降下來了')])
const steepAct = linked({
  name: '圓一點的彎', theta: 15, len: 9, wide: 76, run: 54, v: 3, dv: 0.6, e0: 16, low: 40, zoom: 1.16, words: steepWords,
  phases: s4(9, [
    { to: 0.3, name: '伸', say: '坡越陡，越要往前腳移', more: '身體會想往山上躲，板子反而轉不動。', force: '腳跟放鬆，前腳踩穩。', weight: '往上、往前腳移，跟著坡往下。', b: { force: '腳尖放鬆，前腳踩穩。' } },
    { to: 0.55, name: '快換', say: '板頭朝下的時間越短越好', more: '早一點壓新的板刃，不要讓板子一直直衝。', force: '前腳早點壓腳尖，後腳馬上跟上。', weight: '移到前刃上方。', b: { force: '前腳早點踩腳跟，後腳馬上跟上。', weight: '移到後刃上方。' } },
    { to: 0.84, name: '壓低', say: '通過朝下的位置後，慢慢壓低', more: '從彎的中段就開始壓，不要等到最後才急煞。', force: '小腿頂住靴子，壓的力量慢慢加大。', weight: '在前刃上方，膝蓋彎得更多。', b: { force: '腳跟踩住、腳尖抬起，壓的力量慢慢加大。', weight: '在後刃上方，往下坐低。' } },
    { to: 1, name: '轉完', say: '板子轉到橫的，速度降下來再換', more: '要更慢，就把這個彎轉得更滿一點。', force: '兩腳一樣重，一直踩著同一邊。', weight: '低低的，在兩腳中間。' },
  ]),
})
const B8 = {
  id: 'b8', name: '控制速度，滑中級雪道', alias: '用彎的形狀控制速度',
  aim: '坡變陡時，用比較圓、比較滿的彎，讓速度保持一樣。', key: ['彎轉得越滿，速度越慢', '從彎的中段就開始壓低'],
  acts: [steepAct],
  wrongs: [
    { name: '彎太淺', see: '板子一直朝山下，坡一變陡就煞不住。', fix: '把每個彎轉到板子橫過來，覺得慢了才換下一個。', act: straight(15, 3, 7.4) },
    { name: '怕陡往後坐', see: '重量退到後腳，板頭轉不動，反而更快。', fix: '身體跟著坡往下，前面的肩膀往山下帶，重量回到前腳。', act: sitBack(15) },
  ],
  drills: [['同一段坡滑 3 種彎', '淺的、圓的、很滿的，感覺哪一種最慢。'], ['每 3 個彎停一次', '停得住，才代表速度是你控制的。'], ['先側滑再轉彎', '到陡的地方，先側滑下去幾公尺看清楚，再開始轉。']],
  next: '做到這些，中級雪道就可以慢慢玩', ready: ['陡的地方和緩的地方速度差不多', '看到有人停在前面，能提早慢下來', '累了會先休息，不硬撐'],
  place: { no: 8, level: 3, name: 'Panorama Ridge（パノラマリッジ）', why: '中級雪道，平均 10 度、最陡 18 度，是中級裡比較緩的。', but: '28 號最陡的地方能輕鬆滑，再去 8 號。之後可以試 12 號，最陡 25 度。' },
  safe: [['太陡不敢轉', '用後刃側滑慢慢下去就好，不丟臉，也最安全。'], ['雪面結冰', '板刃咬不住，彎放大、速度放慢，不要急煞。'], ...fixFront.slice(1)],
}
export const BOARD_LESSONS = [B1, B2, HEEL, B4, B5, B6, B7, B8]
