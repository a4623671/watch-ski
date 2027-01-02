import {open} from './gl.mjs'; import fs from 'fs'
const {serve}=await import('./serve.mjs'); const {s,port}=await serve(); const {b,p}=await open(412,806,1.5)
p.on('pageerror',e=>console.log('ERR',e.message)); await p.goto(`http://localhost:${port}/_/steps.html`); await p.waitForFunction('window.ok'); await p.addStyleTag({content:'.tags span{animation:none!important}#tap{position:fixed;z-index:99;width:54px;height:54px;margin:-27px;border-radius:50%;background:rgba(20,33,61,.28);border:3px solid rgba(20,33,61,.55);pointer-events:none}'})
fs.mkdirSync('out/jclip',{recursive:true}); for(const f of fs.readdirSync('out/jclip')) fs.truncateSync('out/jclip/'+f)
let n=0; const shot=async()=>{await p.screenshot({path:`out/jclip/${String(n++).padStart(4,'0')}.jpg`,type:'jpeg',quality:88})}
const still=async(sec)=>{await shot(); const f=`out/jclip/${String(n-1).padStart(4,'0')}.jpg`; for(let i=1;i<sec*20;i++) fs.copyFileSync(f,`out/jclip/${String(n++).padStart(4,'0')}.jpg`)}
const play=async()=>{for(let i=0;i<400&&await p.evaluate(()=>S.state.run);i++){await p.evaluate(()=>S.at({},1/20));await shot()}}
const tap=async(q)=>{await p.evaluate((q)=>{const r=document.querySelector(q).getBoundingClientRect();const e=document.createElement('div');e.id='tap';e.style.left=r.x+r.width/2+'px';e.style.top=r.y+r.height/2+'px';document.body.append(e)},q);await still(.35);await p.evaluate((q)=>{document.querySelector('#tap').remove();document.querySelector(q).click();S.at({},0)},q)}
const dot=async(x,y)=>p.evaluate((x,y)=>{let e=document.querySelector('#tap');if(x===null){e&&e.remove();return}if(!e){e=document.createElement('div');e.id='tap';e.style.cssText='width:40px;height:40px;margin:-20px';document.body.append(e)}e.style.left=x+'px';e.style.top=y+'px'},x,y)
const turnIt=async()=>{const r=await p.$eval('.close',e=>{const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}); let [x,y]=r; await dot(x,y); await still(.3); await p.mouse.move(x,y); await p.mouse.down()
 const go=async(dx,dy,n)=>{for(let i=0;i<n;i++){x+=dx;y+=dy;await p.mouse.move(x,y);await dot(x,y);await p.evaluate(()=>S.at({},1/20));await shot()}}
 await go(-2.4,0,24); await still(.9); await go(2.6,0,46); await still(.4); await go(-1.2,1.6,22); await still(.8); await p.mouse.up(); await dot(null); await still(.3)
 for(let k=0;k<2;k++){await dot(r[0],r[1]);await shot();await shot();await dot(null);await shot();await shot()} await p.mouse.move(r[0],r[1]);for(let k=0;k<2;k++){await p.mouse.down();await p.mouse.up()}
 for(let i=0;i<14;i++){await p.evaluate(()=>S.at({},1/20));await shot()}}
await p.evaluate(()=>S.at({speed:1},0)); await play(); await still(1)
await tap('[data-do=next]'); await play(); await still(1); await p.screenshot({path:'out/still2.png'}); await turnIt(); await still(.6)
await tap('[data-do=next]'); await play(); await still(1.4); await p.screenshot({path:'out/still3.png'})
await tap('[data-do=next]'); await play(); await still(1.2)
console.log(n); await b.close(); s.close()
