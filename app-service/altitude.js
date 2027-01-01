// Runs while a day is being recorded, also when the watch has closed the app.
// GPS is not allowed here, the barometer is: enough for the number of runs and the drop.
import { Barometer, Time } from '@zos/sensor'
import { loadRows, saveRows } from '../shared/files'

const MAX = 1500 // rows, a long day at two a minute
let rows = []
let baro = null
let last = 0

function take(write) {
  try {
    const now = Date.now()
    const h = baro.getAltitude()
    if (Number.isFinite(h) && h > -500 && h < 9000 && now - last >= 20000) {
      rows.push([now, Math.round(h * 10) / 10])
      if (rows.length > MAX) rows.splice(0, rows.length - MAX)
      last = now
    }
    if (write) saveRows(rows)
  } catch (e) { /* next minute */ }
}
const onChange = () => take(false)

AppService({
  onInit() {
    rows = loadRows()
    try {
      baro = new Barometer()
      baro.onChange(onChange)
    } catch (e) { console.log('no barometer') }
    new Time().onPerMinute(() => take(true))
  },
  onDestroy() {
    try { baro.offChange(onChange) } catch (e) { /* gone */ }
    take(true)
  },
})
