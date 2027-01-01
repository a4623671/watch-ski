// Lets node load the watch files: '@zos/...' becomes a pretend watch, missing '.js' endings are added.
import { registerHooks } from 'node:module'
registerHooks({
  resolve(spec, ctx, next) {
    if (spec.startsWith('@zos/')) return { url: 'zos:' + spec.slice(5), shortCircuit: true }
    if (spec.startsWith('.') && !/\.m?js$/.test(spec)) return next(spec + '.js', ctx)
    return next(spec, ctx)
  },
  load(url, ctx, next) {
    if (!url.startsWith('zos:')) return next(url, ctx)
    const name = url.slice(4)
    const keys = Object.keys(globalThis.ZOS[name])
    return { format: 'module', shortCircuit: true, source: `const m = globalThis.ZOS[${JSON.stringify(name)}]\n${keys.map((k) => `export const ${k} = m.${k}`).join('\n')}` }
  },
})
