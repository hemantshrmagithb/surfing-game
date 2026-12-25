import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome'})
try{
  const p=await browser.newPage({viewport:{width:1152,height:648}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250))})
  await p.addInitScript(()=>{
    window.down=[]
    navigator.getGamepads=()=>[{axes:[0,0],buttons:Array.from({length:17},(_,i)=>({pressed:down.includes(i)}))}]
    let queue=[],t=0
    const native=window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame=f=>f.name==='frame'?queue.push(f):native(f)
    window.advance=(frames,buttons=[])=>{
      window.down=buttons
      for(let i=0;i<frames;i++){
        t=Math.max(t+140,performance.now())
        const work=queue.splice(0)
        work.forEach(f=>f(t))
      }
    }
  })
  await p.goto('http://127.0.0.1:5173/')
  const shot=async name=>p.screenshot({path:'/tmp/krabi-'+name+'.jpg',quality:92})
  const step=(n,keys=[])=>p.evaluate(([n,b])=>advance(n,b),[n,keys])
  await p.click('[data-help]')
  await shot('controls')
  await p.keyboard.press('Escape')
  console.time('start')
  await step(1,[0])
  await p.waitForSelector('#hud')
  console.timeEnd('start')
  console.log(await p.getAttribute('canvas','data-backend'))
  await step(4)
  await shot('break')
  await step(1,[0])
  await step(5,[2,4])
  await shot('trick')
  await step(8)
  console.log(await p.innerText('#hud'))
  await step(1,[9])
  assert(await p.isVisible('#menu'))
  await step(1)
  await step(1,[0])
  assert(await p.isVisible('#hud'))
  for(let i=0;i<8;i++){
    await step(6)
    console.log(await p.innerText('#clock'),await p.innerText('#hint'))
  }
  await step(6,[6])
  await shot('tube')
  await step(10,[6])
  console.log(await p.innerText('#hud'))
  await step(34,[6])
  await step(1,[3])
  await step(4)
  await shot('special')
  console.log(await p.innerText('#hud'),errors)
  assert.equal(errors.length,0)
}finally{await browser.close()}
