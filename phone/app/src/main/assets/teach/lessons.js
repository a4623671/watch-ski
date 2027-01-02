// The courses. Written for this app; the movement follows the instructor manuals in SOURCES.
import { BOARD_LESSONS } from './board.js'
import { SKI_LESSONS } from './skis.js'

export const SOURCES = [
  ['加拿大單板教練協會 CASI《Pocket Guide》《Reference Guide》', 'casi-acms.com'],
  ['紐西蘭單板教練協會 SBINZ《Snowboard Manual》2018，初學者章節', 'nzsia.org'],
  ['紐西蘭滑雪教練協會 NZSIA 教學手冊，初學到平行轉彎的順序', 'nzsia.org'],
  ['美國滑雪教練協會 PSIA《Alpine Level I》', 'thesnowpros.org'],
  ['Renee Harrington《Skiing and Snowboarding》，北卡羅來納州立大學', 'ncstate.pressbooks.pub'],
  ['國際滑雪總會 FIS 雪道行為規則', 'fis-ski.com'],
  ['星野 TOMAMU 雪場官網的雪道坡度', 'snowtomamu.jp'],
]
export const LESSONS = Object.fromEntries([...BOARD_LESSONS, ...SKI_LESSONS].map((l) => [l.id, l]))
const short = (l, aim) => ({ id: l.id, name: l.name, aim })
const AIM = {
  b1: '穿好板子，會安全地跌倒，也會站起來', b2: '一腳穿板往前滑，平穩離開纜車', heel: '板子橫著往下滑，想停就停', b4: '換成面向山上，用腳尖那一側煞車',
  b5: '左右來回滑，學會控制方向', b6: '從後刃換到前刃，再換回來', b7: '把轉彎接起來，一路滑到底', b8: '坡變陡時也保持一樣的速度',
  s1: '會走、會跌倒，也會站起來', s2: '用內八字控制速度，想停就停', s3: '踩重一邊，往另一邊轉', s4: '從內八慢慢變成平行轉彎',
}
export const COURSES = { board: BOARD_LESSONS.map((l) => short(l, AIM[l.id])), ski: SKI_LESSONS.map((l) => short(l, AIM[l.id])) }
