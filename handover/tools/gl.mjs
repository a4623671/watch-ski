import chromium from '@sparticuz/chromium'
import puppeteer from 'puppeteer-core'
export async function open(w=412,h=892,dpr=2){
  const b = await puppeteer.launch({ args:[...chromium.args.filter(a=>!/disable-webgl|use-gl|use-angle/.test(a)),'--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-sandbox'], executablePath: await chromium.executablePath(), headless:'shell' })
  const p = await b.newPage(); await p.setViewport({width:w,height:h,deviceScaleFactor:dpr,isMobile:true,hasTouch:true})
  return {b,p}
}
