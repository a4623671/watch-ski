import {open} from './gl.mjs'; const {serve}=await import('./serve.mjs'); const {s,port}=await serve(); const {b,p}=await open(412,806,1)
const ok=(n,y,m='')=>console.log(y?'ok  ':'FAIL',n,y?'':m)
for (const front of ['left','right']) {
 await p.goto(`http://localhost:${port}/_/steps.html?front=${front}`); await p.waitForFunction('window.ok'); await p.evaluate(()=>{S.at({step:1,t:4.35},0);S.at({},.02)})
 const look=()=>p.evaluate(()=>{S.at({},.05);const c=S.stage.cam.position;const q=S.stage.feetInWindow();const B=[...document.querySelectorAll('.close b')].map(e=>({t:e.textContent,x:e.getBoundingClientRect().x,r:e.getBoundingClientRect().right}));return {main:[c.x,c.y,c.z].map(v=>v.toFixed(4)).join(),yaw:S.stage.near2.yaw,pitch:S.stage.near2.pitch,top:document.querySelector('main').scrollTop,q,B}})
 const r=await p.$eval('.close',e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]}); const X=r[0]+r[2]/2,Y=r[1]+r[3]/2
 const a=await look(); ok(front+': names as from the front', front==='left'?(a.B[0].t==='前腳（左）'&&a.B[0].x>a.B[1].x):(a.B[0].t==='前腳（右）'&&a.B[0].x<a.B[1].x),JSON.stringify(a.B))
 ok('  names stand over their own foot',(a.B[0].x>a.B[1].x)===(a.q[0].x>a.q[1].x))
 await p.touchscreen.touchStart(X,Y); for(let i=1;i<=12;i++){await p.touchscreen.touchMove(X+i*5,Y+i*6)}; await p.touchscreen.touchEnd()
 const c=await look(); ok('  a finger turns it',Math.abs(c.yaw-a.yaw)>.5&&c.pitch>a.pitch,JSON.stringify([a.yaw,c.yaw])); ok('  the main scene stays',c.main===a.main,c.main+' '+a.main); ok('  the page does not move',c.top===0,c.top)
 // half round: names change places
 for(let k=0;k<2;k++){await p.touchscreen.touchStart(X-60,Y);for(let i=1;i<=12;i++)await p.touchscreen.touchMove(X-60+i*8,Y);await p.touchscreen.touchEnd()}
 const d=await look(); ok('  from behind they change places',(d.B[0].x>d.B[1].x)===(d.q[0].x>d.q[1].x)&&(d.q[0].x>d.q[1].x)!==(a.q[0].x>a.q[1].x),JSON.stringify([d.yaw,d.q,d.B])); ok('  names do not cover each other',Math.max(d.B[0].x,d.B[1].x)>=Math.min(d.B[0].r,d.B[1].r))
 await p.touchscreen.tap(X,Y); await p.touchscreen.tap(X,Y); let e; for(let i=0;i<30;i++) e=await look(); ok('  two taps bring it back',Math.abs(e.yaw-a.yaw)<.01&&Math.abs(e.pitch-a.pitch)<.01,JSON.stringify([e.yaw,e.pitch]))
 const m=await p.$eval('canvas',e=>{const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+60]}); await p.touchscreen.touchStart(...m); for(let i=1;i<10;i++) await p.touchscreen.touchMove(m[0]+i*6,m[1]); await p.touchscreen.touchEnd(); const f=await look(); ok('  the main scene turns by itself',f.main!==e.main&&f.yaw===e.yaw)
}
await b.close(); s.close()
