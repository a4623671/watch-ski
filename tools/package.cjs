// Builds the watch package in "preview" mode, the only kind Zepp's developer mode installs by QR.
// usage: node tools/package.cjs <folder whose node_modules has @zeppos/zeus-cli> <output folder> <label>
// The package keeps the 48 h mark that Zepp's packer writes: build again shortly before it is needed.
const fs = require('fs')
const os = require('os')
const path = require('path')
const [tools, out] = process.argv.slice(2, 4).map((p) => path.resolve(p))
const label = process.argv[4]
const source = path.resolve(__dirname, '..')
const KEEP = ['app.js', 'app.json', 'package.json', 'page', 'app-service', 'shared', 'assets']
const { start } = require(path.join(tools, 'node_modules/@zeppos/zpm'))
const JSZip = require(require.resolve('jszip', { paths: [path.join(tools, 'node_modules/@zeppos/zeus-cli')] }))

;(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'watch-ski-'))
  for (const f of KEEP) fs.cpSync(path.join(source, f), path.join(dir, f), { recursive: true })
  const zab = await start({ path: dir, buildMode: 'preview', targets: ['active2-round'], sources: [], jsc: 'bin', png2vg: true, resize: true, prune: true, compress: true, ip: false, 'build-in-tmp': true, legacyZpkName: false })
  if (!zab) throw new Error('build failed')
  const zip = await JSZip.loadAsync(fs.readFileSync(path.join(dir, 'dist', zab)))
  const inner = Object.keys(zip.files).filter((n) => n.endsWith('.zpk'))
  if (inner.length !== 1) throw new Error(`${inner.length} packages inside`)
  const zpk = await zip.files[inner[0]].async('nodebuffer')
  const device = await JSZip.loadAsync(await (await JSZip.loadAsync(zpk)).files['device.zip'].async('nodebuffer'))
  const info = JSON.parse(await device.files['app.json'].async('string')).packageInfo
  console.log(Object.keys(device.files).join(' '))
  console.log(info.mode, 'built', new Date(info.timeStamp * 1000).toISOString(), 'mark', info.expiredTime / 3600, 'h')
  if (info.mode !== 'preview') throw new Error('not a preview package')
  const name = `watch-ski-round-${require(path.join(source, 'app.json')).app.version.name}-${label}.zip`
  fs.mkdirSync(out, { recursive: true })
  fs.writeFileSync(path.join(out, name), zpk)
  console.log('wrote', name, zpk.length)
})().catch((e) => { console.error(e); process.exit(1) })
