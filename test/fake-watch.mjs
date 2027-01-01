// A pretend Active 2: clock, files, keys, sensors, widgets. Everything the page asks of Zepp OS.
import './hooks.mjs'
export const watch = { now: 0, files: {}, gps: null, baro: 800, gnss: null, key: null, touch: null, gesture: null, service: null, svcMinute: null, buzz: 0, exited: false, ops: 0, widgets: [], frames: 0, max: 0, timers: [], started: 0, bright: false, log: [], perms: 2 }
Date.now = () => watch.now
globalThis.setInterval = (f) => { watch.timers.push(f); return f }
globalThis.clearInterval = (f) => { watch.timers = watch.timers.filter((x) => x !== f) }
class Geo {
  onChange(f) { watch.onFix = f } offChange() { watch.onFix = null } onGnssChange(f) { watch.gnss = f }
  start() { watch.gpsOn = true } stop() { watch.gpsOn = false }
  getStatus() { return watch.gps ? 'A' : 'V' } getLatitude() { return watch.gps && watch.gps[0] } getLongitude() { return watch.gps && watch.gps[1] }
}
class Baro { onChange(f) { watch.onBaro = f } offChange() {} getAltitude() { return watch.baro } }
const canvas = () => {
  const c = { addEventListener: (_, f) => { watch.touch = f }, setPaint() {} }
  for (const n of ['drawLine', 'drawPoly', 'drawCircle', 'strokeCircle', 'drawText']) c[n] = (p) => {
    watch.ops++; watch.frame = (watch.frame || 0) + 1
    for (const v of Object.values(p)) if (typeof v === 'number' && !Number.isFinite(v)) throw Error(n + ' got ' + JSON.stringify(p))
  }
  return c
}
globalThis.ZOS = {
  ui: {
    widget: { CANVAS: 1, TEXT: 2 }, prop: { MORE: 1 }, align: { CENTER_H: 1, CENTER_V: 2, LEFT: 3 }, text_style: { NONE: 0 }, event: { CLICK_UP: 1 }, setStatusBarVisible() {},
    createWidget(k, o) { if (k === 1) return canvas(); const w = { o, setEnable() {}, setProperty(_, p) { if (/NaN|undefined|null|Infinity/.test(String(p.text)) || !(p.w > 0) || Number.isNaN(p.text_size)) throw Error('bad text ' + JSON.stringify(p)); w.o = { ...w.o, ...p } } }; watch.widgets.push(w); return w },
  },
  sensor: {
    Geolocation: Geo, Barometer: Baro, Battery: class { getCurrent() { return 64 } },
    Vibrator: class { setMode() {} start() { watch.buzz++ } stop() {} }, Time: class { onPerMinute(f) { watch.svcMinute = f } },
    VIBRATOR_SCENE_STRONG_REMINDER: 1, VIBRATOR_SCENE_SHORT_STRONG: 2,
  },
  display: { setPageBrightTime() { watch.bright = true }, resetPageBrightTime() { watch.bright = false }, pauseDropWristScreenOff() {}, resetDropWristScreenOff() {}, pausePalmScreenOff() {}, resetPalmScreenOff() {}, setWakeUpRelaunch(o) { watch.relaunch = o.relaunch } },
  interaction: { onKey(o) { watch.key = o.callback }, offKey() { watch.key = null }, onGesture(o) { watch.gesture = o.callback }, offGesture() {}, GESTURE_RIGHT: 4, KEY_HOME: 1, KEY_SELECT: 2, KEY_SHORTCUT: 3, KEY_BACK: 4, KEY_EVENT_CLICK: 1 },
  app: { queryPermission: ({ permissions }) => permissions.map(() => watch.perms), requestPermission(o) { o.callback([2]); return 0 } },
  'app-service': { start(o) { watch.service = o.file; o.complete_func({ result: true }); return 0 }, stop() { watch.service = null } },
  router: { exit() { watch.exited = true } },
  fs: { readFileSync: ({ path }) => { if (!(path in watch.files)) throw Error('no file'); return watch.files[path] }, writeFileSync: ({ path, data }) => { watch.files[path] = data }, rmSync: ({ path }) => { delete watch.files[path] } },
}
let def
globalThis.Page = (o) => { def = o }
globalThis.AppService = (o) => { watch.svc = o }
await import('../page/index.js')
await import('../app-service/altitude.js')
export function open() { const p = Object.create(def); p.state = {}; watch.widgets = []; watch.exited = false; p.build(); return p }
export const texts = () => watch.widgets.map((w) => w.o.text).filter(Boolean)
export const press = (k) => { watch.key(k === 'top' ? 1 : 3, 1) }
export function second({ lat, lon, h }) {
  watch.now += 1000
  watch.gps = lat === undefined ? null : [lat, lon]
  if (h !== undefined) watch.baro = h
  watch.frame = 0
  if (watch.onFix) watch.onFix()
  for (const f of watch.timers) f()
  watch.max = Math.max(watch.max, watch.frame)
}
