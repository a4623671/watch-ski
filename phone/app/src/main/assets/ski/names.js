// What things are called on the screen: English or Chinese first, the Japanese of the signs in brackets.
// Runs carry the resort's own English names (see tomamu.js); lifts and lodgings are listed here.
const LIFT = { gondola: '雲海纜車', tomamu: 'Tomamu Express 四人椅', powder: 'Powder Express 四人椅', romance: 'Romance 雙人椅', tower: 'Tower Express 四人椅', nipo: 'Nipo 雙人椅' }
const PLACE = { リゾナーレトマム: 'RISONARE Tomamu', 'ザ・タワー': 'The Tower', クラブメッド: 'Club Med', リゾートセンター: '度假村中心' }
export const short = (o) => o.en || LIFT[o.id] || PLACE[o.name] || o.name
/** For a place on the map, where there is little room. */
export const tiny = (o) => short(o).replace(/ (四人椅|雙人椅)$/, '')
export const full = (o) => (short(o) === o.name ? o.name : `${short(o)}（${o.name}）`)
/** The same for a page, with the Japanese a little smaller. */
export const named = (o) => (short(o) === o.name ? o.name : `${short(o)}<i class="jp">（${o.name}）</i>`)
