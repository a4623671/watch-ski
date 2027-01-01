import * as ui from '@zos/ui'
import { Geolocation, Barometer, Battery, Vibrator, VIBRATOR_SCENE_STRONG_REMINDER, VIBRATOR_SCENE_SHORT_STRONG } from '@zos/sensor'
import { setPageBrightTime, resetPageBrightTime, pauseDropWristScreenOff, resetDropWristScreenOff, pausePalmScreenOff, resetPalmScreenOff, setWakeUpRelaunch } from '@zos/display'
import { onKey, offKey, onGesture, offGesture, GESTURE_RIGHT, KEY_HOME, KEY_SELECT, KEY_SHORTCUT, KEY_BACK, KEY_EVENT_CLICK } from '@zos/interaction'
import { queryPermission, requestPermission } from '@zos/app'
import { start, stop } from '@zos/app-service'
import { exit } from '@zos/router'
import { MAP } from '../shared/tomamu'
import { createCore } from '../shared/core'
import { W, H } from '../shared/layout'
import { loadDay, saveDay, loadRows, clearRows } from '../shared/files'

const SERVICE = 'app-service/altitude'
const TEXTS = 14
const safe = (f) => { try { return f() } catch (e) { console.log(String(e && e.message ? e.message : e)); return null } }

Page({
  state: {},

  build() {
    const st = this.state
    safe(() => ui.setStatusBarVisible(false))
    st.canvas = ui.createWidget(ui.widget.CANVAS, { x: 0, y: 0, w: W, h: H })
    st.texts = []
    for (let i = 0; i < TEXTS; i++) {
      const w = ui.createWidget(ui.widget.TEXT, { x: 0, y: 0, w: 1, h: 1, text: '', text_size: 20, color: 0xffffff, align_h: ui.align.CENTER_H, align_v: ui.align.CENTER_V, text_style: ui.text_style.NONE })
      safe(() => w.setEnable(false))
      st.texts.push({ w, was: '' })
    }
    safe(() => { st.battery = new Battery() })
    safe(() => { st.buzzer = new Vibrator() })

    const saved = loadDay()
    st.core = createCore(MAP, {
      now: () => Date.now(),
      battery: () => { const b = safe(() => st.battery.getCurrent()); return b === null ? 0 : b },
      save: saveDay,
      clear: (keep) => { saveDay(keep); clearRows() },
      buzz: (strong) => safe(() => { st.buzzer.stop(); st.buzzer.setMode(strong ? VIBRATOR_SCENE_STRONG_REMINDER : VIBRATOR_SCENE_SHORT_STRONG); st.buzzer.start() }),
      service: (on) => this.service(on),
      awake: () => { st.drawnAt = 0 },
      exit: () => exit(),
    }, saved)
    if (st.core.recording) { st.core.catchUp(loadRows()); this.service(true) }

    // The system closes an app 10 s after its screen goes off, and GPS with it, so the screen stays on (nearly black).
    safe(() => setPageBrightTime({ brightTime: 2147483000 }))
    safe(() => pauseDropWristScreenOff({ duration: 0 }))
    safe(() => pausePalmScreenOff({ duration: 0 }))
    safe(() => setWakeUpRelaunch({ relaunch: true }))

    st.canvas.addEventListener(ui.event.CLICK_UP, (e) => { st.core.tap(e.x, e.y); this.draw(true) })
    safe(() => onKey({
      callback: (key, event) => {
        const top = key === KEY_HOME || key === KEY_SELECT
        if (!top && key !== KEY_SHORTCUT && key !== KEY_BACK) return false
        if (event === KEY_EVENT_CLICK) { st.core.key(top ? 'top' : 'bottom'); this.draw(true) }
        return true
      },
    }))
    // a sleeve brushing the glass must not close the app
    safe(() => onGesture({ callback: (g) => g === GESTURE_RIGHT && st.core.recording }))

    this.sensors()
    st.timer = setInterval(() => this.tick(), 1000)
    this.draw(true)
  },

  sensors() {
    const need = ['device:os.geolocation', 'device:os.barometer', 'device:os.bg_service']
    const have = safe(() => queryPermission({ permissions: need })) || []
    if (need.every((_, i) => have[i] === 2)) return this.listen()
    const r = safe(() => requestPermission({ permissions: need, callback: () => this.listen() }))
    if (r !== 0) this.listen()
  },

  listen() {
    const st = this.state
    if (st.gps) return
    safe(() => {
      st.gps = new Geolocation()
      st.onFix = () => {
        if (st.gps.getStatus() !== 'A') return
        const lat = st.gps.getLatitude()
        const lon = st.gps.getLongitude()
        if (!Number.isFinite(lat) || !Number.isFinite(lon) || (!lat && !lon)) return
        st.core.fix(lat, lon)
        this.draw()
      }
      st.gps.onChange(st.onFix)
      if (st.gps.onGnssChange) st.gps.onGnssChange((i) => st.core.satellites(i && i.nb_used_satellite))
      st.gps.start()
    })
    safe(() => { st.baro = new Barometer() })
    if (st.core.recording) this.service(true)
  },

  service(on) {
    safe(() => (on ? start({ file: SERVICE, param: '', complete_func: (i) => console.log('service', i && i.result) }) : stop({ file: SERVICE, complete_func: () => {} })))
  },

  tick() {
    const st = this.state
    if (st.baro) { const h = safe(() => st.baro.getAltitude()); if (Number.isFinite(h) && h > -500 && h < 9000) st.core.altitude(h) }
    st.core.tick()
    this.draw()
  },

  // The map costs about a tenth of a second, so it is redrawn only as often as it is useful.
  draw(now) {
    const st = this.state
    const s = st.core.s
    const gap = s.saver ? 3000 : s.screen === 'map' ? 900 : s.screen === 'all' ? 5000 : s.demo && s.demo.stage === 'map' ? 3000 : 950
    if (!now && Date.now() - (st.drawnAt || 0) < gap) return
    st.drawnAt = Date.now()
    const words = Object.values(safe(() => st.core.draw(st.canvas)) || {}).filter((t) => t.text)
    st.texts.forEach((slot, i) => {
      const t = words[i]
      const is = t ? `${t.x},${t.y},${t.w},${t.size},${t.color},${t.text}` : ''
      if (is === slot.was) return
      slot.was = is
      slot.w.setProperty(ui.prop.MORE, t
        ? { x: t.x, y: t.y, w: t.w, h: t.h, text: t.text, text_size: t.size, color: t.color, align_h: t.align === 'left' ? ui.align.LEFT : ui.align.CENTER_H, align_v: ui.align.CENTER_V }
        : { x: 0, y: 0, w: 1, h: 1, text: '' })
    })
  },

  onDestroy() {
    const st = this.state
    if (st.timer) clearInterval(st.timer)
    safe(() => st.core.recording && st.core.save())
    safe(() => { st.gps.offChange(st.onFix); st.gps.stop() })
    safe(() => offKey())
    safe(() => offGesture())
    safe(() => resetPageBrightTime())
    safe(() => resetDropWristScreenOff())
    safe(() => resetPalmScreenOff())
    if (!st.core || !st.core.recording) safe(() => setWakeUpRelaunch({ relaunch: false }))
  },
})
