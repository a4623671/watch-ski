import {open} from './gl.mjs'; import {execFileSync} from 'child_process'
// node close.mjs out cols json... : only the small window, large
const [,,out,cols,...list]=process.argv; const {serve}=await import('./serve.mjs'); const {s,port}=await serve(); const {b,p}=await open(412,806,3)
p.on('pageerror',e=>console.log('ERR',e.message)); await p.goto(`http://localhost:${port}/_/steps.html?front=${process.env.FRONT||'left'}`); await p.waitForFunction('window.ok'); const files=[]
for(const [i,x] of list.entries()){ await p.evaluate(o=>{S.at(o,0);S.at({},.02);S.at({},0)},JSON.parse(x)); const e=await p.$('.close'); const f=`out/cl${i}.png`; await e.screenshot({path:f}); files.push(f)}
await b.close(); s.close(); execFileSync('montage',[...files,'-tile',cols+'x','-geometry','+6+6','-background','#888',out])
