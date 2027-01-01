// A pretend run that can be watched anywhere. It drives a second copy of the app with its own clock
// and a made-up skier, so nothing of it reaches the real record. It waits for the key it has just explained.
import { pointAt } from './track.js'
import { drawDemoCard, demoHint, DEMO_MARK } from './hud.js'

const SPEED = { lift: 4, run: 11, link: 3 }
const FAST = 5 // pretend seconds per real second

const CARDS = {
  intro: { title: '看一趟假的滑行', lines: ['這不是你真正的位置', '跟著黃色提示按鍵就好'], top: '上鍵：開始看', bottom: '下鍵：離開' },
  end: { title: '示範結束', lines: ['地圖的下鍵：選雪道', '紀錄的下鍵：暫停、結束', '以現場繩索和路標為準'], top: '上鍵：再看一次', bottom: '下鍵：離開' },
}

export function createDemo(createCore, raw, { place, level, battery, buzz }) {
  let now = 0
  let core = null
  let legs = []
  let pos = null
  let h = 0
  let stage = 'intro'
  let since = 0 // real seconds in this stage

  const go = (next) => { stage = next; since = 0 }
  const start = () => {
    now = Date.UTC(2027, 0, 20, 1, 30) // 10:30 in Japan, an ordinary day in the season
    core = createCore(raw, { now: () => now, battery, buzz, save() {}, clear() {}, service() {}, awake() {}, exit() {} }, { place, level })
    const way = core.map.ways.find((w) => w.k === 'lift' && core.map.lifts[w.no].id === 'tomamu')
    legs = [{ way, s0: 0, s1: way.len }]
    pos = { leg: 0, s: way.len * 0.72 }
    h = 800
    core.key('top')
    for (let i = 0; i < 20; i++) step(true)
    go('press')
  }
  // one pretend second; hold: stay on the lift until a run is chosen
  const step = (hold) => {
    now += 1000
    const l = legs[pos.leg]
    const dir = l.s1 >= l.s0 ? 1 : -1
    const v = SPEED[l.way.k] * (hold ? 0.4 : 1)
    if (!hold || pos.s < l.s1 * 0.96) {
      pos.s += dir * v
      h += l.way.k === 'lift' ? v * 0.22 : l.way.k === 'run' ? -v * 0.16 : 0
    }
    if ((l.s1 - pos.s) * dir <= 0) { if (pos.leg < legs.length - 1) { pos.leg++; pos.s = legs[pos.leg].s0 } else pos.s = l.s1 }
    const p = pointAt(legs[pos.leg].way, pos.s)
    core.altitude(h, now)
    core.fix(core.map.origin.lat + p.y / core.map.ky, core.map.origin.lon + p.x / core.map.kx)
    core.s.touched = now
    core.tick()
  }
  const HINTS = {
    press: ['下鍵：選雪道', '現在按一次'],
    follow: ['跟著黃線走', '下一步寫在這裡'],
    stats: ['上鍵：看紀錄', '現在按一次'],
    all: ['上鍵：看全山圖', '再按一次'],
    map: ['上鍵：回地圖', '再按一次'],
    dark: ['20 秒沒按會變暗', '按任一鍵就亮回來'],
  }
  const WANT = { press: 'bottom', stats: 'top', all: 'top', map: 'top' }

  return {
    get card() { return !!CARDS[stage] },
    get stage() { return stage },
    get core() { return core },
    // true: leave the demo
    key(k) {
      if (CARDS[stage]) { if (k === 'bottom') return true; start(); return false }
      if (stage === 'choose') {
        core.key(k)
        if (core.s.screen === 'map' && core.s.target && core.s.guide && core.s.guide.ok) {
          legs = core.s.guide.legs.map((l) => ({ way: l.way, s0: l.s0, s1: l.s1 }))
          pos = { leg: 0, s: legs[0].s0 }
          go('follow')
        } else if (core.s.screen === 'map') go('press')
        return false
      }
      if (WANT[stage] !== k) return false
      core.key(k)
      go({ press: 'choose', stats: 'all', all: 'map', map: 'dark' }[stage])
      return false
    },
    // once a real second; true: leave the demo
    tick() {
      if (CARDS[stage]) return false
      since++
      for (let i = 0; i < (stage === 'press' || stage === 'choose' ? 1 : FAST); i++) step(stage === 'press' || stage === 'choose')
      if (stage === 'follow' && since > 5) go('ride')
      else if (stage === 'ride' && since > 8) go('stats')
      else if (stage === 'dark' && since > 5) go('finish')
      else if (stage === 'finish' && (since > 25 || (!core.s.target && !core.s.toast))) go('end')
      return false
    },
    draw(c) {
      if (CARDS[stage]) return drawDemoCard(c, CARDS[stage])
      const T = core.draw(c)
      const mark = T.clock || T.title
      mark.text = DEMO_MARK
      mark.size = 21
      mark.color = 0xff79b0
      return HINTS[stage] ? demoHint(c, T, HINTS[stage]) : T
    },
  }
}
