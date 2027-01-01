// data/osm-raw.txt + the names below -> shared/tomamu.js (metres, y = north)
import { readFileSync, writeFileSync } from 'node:fs'
const ORIGIN = { lat: 43.07, lon: 142.615 }
const KX = 111412.84 * Math.cos((ORIGIN.lat * Math.PI) / 180) - 93.5 * Math.cos((3 * ORIGIN.lat * Math.PI) / 180)
const KY = 111132.92 - 559.82 * Math.cos((2 * ORIGIN.lat * Math.PI) / 180)

// official number, name on the signs, difficulty on snowtomamu.jp (2026/27): 1 first steps, 2 beginner, 3 intermediate, 4 advanced
const RUNS = [
  [1, 'ドラゴンリッジ', 'Dragon Ridge', 3, [441167464]],
  [2, 'グローリー', 'The Glory', 4, [912892836]],
  [3, 'ショートストーリー', 'Short Story', 3, [912892838]],
  [4, 'ノーグラビティ', 'No Gravity', 4, [912892849, 912892851]],
  [5, 'ノーススター', 'North Star', 4, [912892850]],
  [6, 'シルキーウェイ', 'Silky Way', 3, [912892847, 912892846]],
  [7, 'ナチュラルテレイン', 'Natural Terrain', 3, [912892848]],
  [8, 'パノラマリッジ', 'Panorama Ridge', 3, [912892845]],
  [9, 'プラチナベル', 'Platinum Bell', 2, [441166253]],
  [10, 'シルバーベル', 'Silver Bell', 2, [441167463]],
  [11, 'アスペンバーン', 'Aspen Bahn', 3, [912892837]],
  [12, 'ナスターコース', 'Nastar', 3, [912892841]],
  [13, 'クネクネフォレスト', 'Twisting Forest', 2, [912892839]],
  [14, 'エキシビジョン', 'Exhibition', 3, [441164002]],
  [15, 'ハイウェイコースター', 'Highway Coaster', 3, [441164388]],
  [16, 'ビギナースチョイス', "Beginner's Choice", 2, [912892842]],
  [17, '森の迷路', 'Forest Maze', 2, [921870263]],
  [18, 'グランプリZ', 'Grand Prix Z', 4, [327229202]],
  [19, 'ジェミニ', 'Gemini', 3, [922436137]],
  [20, 'ヴィーナス', 'Venus', 3, [912882831]],
  [21, 'ロードトゥゴンドラ', 'Road to Gondola', 2, [912892853, 913297517]],
  [22, 'ムーンシャイン', 'Moonshine', 3, [327228180]],
  [23, 'サンシャイン', 'Sunshine', 2, [327228181]],
  [24, 'ハローニポコース', 'Hello Nipo', 1, [327228176]],
  [25, 'フリーウェイ', 'Freeway', 3, [327229203]],
  [26, 'バードウォッチャー', 'Bird Watcher', 3, [922436139, 922436140]],
  [27, 'ホタルストリート', 'Hotalu Street', 2, [912882840]],
  [28, 'フェアリーウッズ', 'Fairy Woods', 2, [912882835]],
  [29, 'パインロード', 'Pine Road', 2, [912882839]],
]
const NO_NAME = [[441162834, 3], [921870262, 2]] // in OpenStreetMap, not on the resort's own list
// The last two join the top of the Tomamu Express and the start of run 13: 86 m, nearly flat (856, 860, 854 m on GSI's
// elevation map) and tagged easy in OpenStreetMap, so it can be used both ways.
const LINKS = [441161652, 912882830, 912882832, 912882833, 912882836, 912882841, 912892840, 912892843, 912892844, 913279899, 921854899, 921858779, 1059466158, 1059466160, 'unload']
// hours 2026/27 from snowtomamu.jp: [from MMDD, to MMDD, open, close]; they change with the weather
const LIFTS = [
  ['gondola', '雲海ゴンドラ', '纜車', 303766870, [[1201, 1225, 900, 1500], [1226, 119, 900, 1530], [120, 210, 900, 1530], [211, 331, 900, 1530], [401, 405, 900, 1500]]],
  ['tomamu', 'トマムエキスプレス', '四人椅', 441164004, [[1201, 331, 900, 1530]]],
  ['powder', 'パウダーエキスプレス', '四人椅', 441164003, [[1201, 331, 930, 1530]]],
  ['romance', 'ロマンスチェア', '雙人椅', 441161653, [[1201, 1225, 900, 1600], [1226, 331, 900, 1630]]],
  ['tower', 'タワーエキスプレス', '四人椅', 441157575, [[1201, 1225, 845, 1530], [1226, 331, 845, 1800], [401, 405, 845, 1530]]],
  ['nipo', 'ニポチェア', '雙人椅', 441161650, [[1201, 1225, 900, 1600], [1226, 331, 900, 1700], [401, 405, 900, 1530]]],
]
// [name, where it is, where to ski to if that is somewhere else]
const PLACES = [
  ['リゾナーレトマム', [43.0668716, 142.6342482]], ['ザ・タワー', [43.0634481, 142.6313356]],
  ['クラブメッド', [43.0635974, 142.6190609], [43.065246, 142.6222619]], ['リゾートセンター', [43.0648513, 142.6232222], [43.065246, 142.6222619]],
]
const raw = {}
for (const l of readFileSync(new URL('../data/osm-raw.txt', import.meta.url), 'utf8').split('\n')) {
  if (!l || l[0] === '#') continue
  const [head, pts] = l.split('|')
  raw[head.split(' ')[0]] = pts.trim().split(' ').map((q) => {
    const [a, b] = q.split(',')
    return xy(Number('43.0' + b), Number('142.' + a))
  })
}
function xy(lat, lon) { return [Math.round((lon - ORIGIN.lon) * KX), Math.round((lat - ORIGIN.lat) * KY)] }
// The first 15 m of run 15 are the flat space where the Tomamu Express unloads; run 13 leaves from there too.
{
  const w = raw[441164388]
  const [x, y] = xy(43.0695054, 142.6062238)
  const j = w.findIndex((p) => p[0] === x && p[1] === y)
  if (j < 1) throw Error('run 15 changed in the data')
  raw.unload = w.slice(0, j + 1)
  raw[441164388] = w.slice(j)
}
const take = (id) => { const p = raw[id]; if (!p) throw Error('missing ' + id); delete raw[id]; return p.flat() }

const ways = []
const runs = RUNS.map(([no, name, en, level, ids]) => { for (const id of ids) ways.push({ k: 'run', no, d: level, p: take(id) }); return { no, name, en, d: level } })
for (const [id, d] of NO_NAME) ways.push({ k: 'run', no: 0, d, p: take(id) })
for (const id of LINKS) ways.push({ k: 'link', no: 0, d: 0, p: take(id) })
const lifts = LIFTS.map(([id, name, type, osm, hours], i) => { ways.push({ k: 'lift', no: i, d: 0, p: take(osm) }); return { id, name, type, hours } })
console.log('not used:', Object.keys(raw).join(' ')) // expect the freeride way, the magic carpet and nothing else
writeFileSync(new URL('../shared/tomamu.js', import.meta.url),
  `// Made by tools/build-map.mjs. Map data (c) OpenStreetMap contributors, ODbL 1.0.\n// Lift hours and difficulty: snowtomamu.jp, 2026/27, read 2027-01-02.\nexport const MAP = {\n  name: 'トマム', origin: ${JSON.stringify(ORIGIN)}, kx: ${KX.toFixed(3)}, ky: ${KY.toFixed(3)}, utcOffsetH: 9,\n  runs: [\n${runs.map((r) => '    ' + JSON.stringify(r)).join(',\n')}\n  ],\n  lifts: [\n${lifts.map((r) => '    ' + JSON.stringify(r)).join(',\n')}\n  ],\n  places: ${JSON.stringify(PLACES.map(([name, p, stop]) => ({ name, p: xy(...p), stop: xy(...(stop || p)) })))},\n  ways: [\n${ways.map((w) => '    ' + JSON.stringify(w)).join(',\n')}\n  ],\n}\n`)
