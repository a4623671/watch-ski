import {open} from './gl.mjs'; import {execFileSync} from 'child_process'
// node steps.mjs out.png cols json...
const [,,out,cols,...list]=process.argv; const {serve}=await import('./serve.mjs'); const {s,port}=await serve(); const {b,p}=await open(412,806,1)
p.on('pageerror',e=>console.log('ERR',e.message)); await p.goto(`http://localhost:${port}/_/steps.html?front=${process.env.FRONT||'left'}`); await p.waitForFunction('window.ok',{timeout:20000}); const files=[]
for(const [i,x] of list.entries()){const o=JSON.parse(x); const {scroll=0,...q}=o; await p.evaluate((o,y)=>{S.at(o,0);S.at({},.02);S.at({},0);document.querySelector('main').scrollTop=y;document.querySelectorAll('.tags span').forEach(e=>e.style.animation='none')},q,scroll); await new Promise(r=>setTimeout(r,120)); const f=`out/st${i}.png`; await p.screenshot({path:f}); files.push(f)}
await b.close(); s.close(); execFileSync('montage',[...files,'-tile',cols+'x','-geometry','+6+6','-background','#888',out])
