import {open} from './gl.mjs'; import {serve} from './serve.mjs'; import {execFileSync} from 'child_process'; import fs from 'fs'
// node shots.mjs out.png cols 'lesson|{opts}' ...
const [,,out,cols,...list]=process.argv
const {s,port}=await serve(); const {b,p}=await open(412,892,1)
p.on('pageerror',e=>console.log('ERR',e.message)); p.on('console',m=>/error/i.test(m.type())&&console.log(m.text()))
await p.goto(`http://localhost:${port}/_/lesson.html`); await p.waitForFunction('window.ok',{timeout:20000})
const files=[]; fs.mkdirSync('out/s'+process.pid+'',{recursive:true})
for(const [i,x] of list.entries()){ const [id,o]=x.split('|'); await p.evaluate((id,o)=>{ if(window.L.lesson.id!==id) window.open2(id); L.at(o,0); L.at({},0.02); L.at({},0)},id,JSON.parse(o)); const e=await p.$('.stage'); const f=`out/s${process.pid}/${i}.png`; await e.screenshot({path:f}); files.push(f); const h=await p.evaluate(()=>L.hidden()); if(h.length) console.log(x,'COVER',h.join(';')) }
await b.close(); s.close()
execFileSync('montage',[...files,'-tile',cols+'x','-geometry','+3+3',out])
