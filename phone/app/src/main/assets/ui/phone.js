// What the phone itself does: GPS with the screen off, files, permissions. In a browser (for tests) a small stand-in.
const P = window.Phone
export const native = Boolean(P)
const none = { linked: '', asking: '', odd: false, on: false, until: 0, last: 0, note: '' }
const mem = { files: {}, on: '', share: { ...none } }
const call = (name, ...a) => { try { return P[name](...a) } catch (e) { return null } }
export const phone = native ? {
  start: () => call('start'), stop: () => call('stop'), recording: () => call('recording') || '',
  days: () => JSON.parse(call('days') || '[]'), read: (day, from = 0) => call('read', day, from) || '', remove: (day) => call('remove', day),
  state: () => JSON.parse(call('state') || '{}'), askBattery: () => call('askBattery'), openSettings: () => call('openSettings'), askLocation: () => call('askLocation'), openGps: () => call('openGps'),
  share: () => JSON.parse(call('share') || 'null') || none, linkAnswer: (yes) => call('linkAnswer', yes), unlink: () => call('unlink'), shareOn: () => call('shareOn'), shareOff: () => call('shareOff'), openSite: () => call('openSite'),
} : {
  start: () => { mem.on = new Date().toISOString().slice(0, 10); mem.files[mem.on] = mem.files[mem.on] || '' }, stop: () => { mem.on = ''; mem.share.on = false }, recording: () => mem.on,
  days: () => Object.entries(mem.files).map(([day, text]) => ({ day, size: text.length })), read: (day, from = 0) => (mem.files[day] || '').slice(from), remove: (day) => { delete mem.files[day] },
  state: () => ({ location: true, battery: false, gps: true }), askBattery() {}, openSettings() {}, askLocation() {}, openGps() {}, put: (day, text) => { mem.files[day] = text },
  share: () => mem.share, shared: (v) => Object.assign(mem.share, v), linkAnswer: (yes) => { mem.share = yes ? { ...none, linked: mem.share.asking } : { ...mem.share, asking: '', odd: false } }, unlink: () => { mem.share = { ...none } },
  shareOn: () => Object.assign(mem.share, { on: true, until: 0, last: 0, note: '' }), shareOff: () => Object.assign(mem.share, { on: false, until: 0 }), openSite() {},
}
const kept = 'watch-ski'
export const load = () => { try { return JSON.parse(localStorage.getItem(kept)) || {} } catch (e) { return {} } }
export const store = (v) => { try { localStorage.setItem(kept, JSON.stringify(v)) } catch (e) { /* full or switched off */ } }
