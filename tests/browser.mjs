import {chromium} from 'playwright-core'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
await mkdir('.test',{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',port:5278}})
await server.listen()
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1280,height:760}})
 const errors=[]
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text());console.log(m.text().slice(0,180))})
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 await page.goto(server.resolvedUrls.local[0])
 await page.waitForFunction(()=>window.game?.renderer.info.render.calls>0,null,{timeout:15000})
 await page.evaluate(()=>document.fonts.ready)
 const shot=name=>page.screenshot({path:'.test/'+name+'.jpg',quality:90})
 await shot('title')
 await page.click('#start')
 await page.waitForFunction(()=>game.mode==='play')
 await shot('play')
 console.log('Frame sample',await page.evaluate(async()=>{
   const frames=[]
   for(let i=0;i<25;i++)frames.push(await new Promise(requestAnimationFrame))
   const ms=(frames.at(-1)-frames[0])/24
   return {ms,fps:1000/ms,calls:game.renderer.info.render.calls,triangles:game.renderer.info.render.triangles}
 }))
 const stats=await page.evaluate(()=>{
   game.renderer.setAnimationLoop(null)
   const g=game,p=g.player,i=g.input
   function advance(n){for(let k=0;k<n;k++)g.advance(1/60)}
   p.reset();g.titan.reset()
   i.jump=true;advance(15)
   const jump=p.height
   advance(60)
   const landed=p.state
   i.y=1;i.run=true
   for(let k=0;k<300&&!p.climb.nearest(p.position);k++)advance(1)
   const z=p.position.z
   i.grab=true;i.run=false
   let peak=0,names=new Set()
   for(let k=0;k<1000;k++){
     advance(1);peak=Math.max(peak,p.height);names.add(p.climb.current?.part.name)
     if(peak>28.1)break
   }
   i.y=0
   g.hud.update(p)
   g.renderer.render(g.world.scene,g.view.camera)
   return {jump,landed,z,peak,names:[...names],state:p.state}
 })
 console.log(stats)
 await shot('climb')
 assert.ok(stats.jump>1&&stats.landed==='IDLE'&&stats.z<9&&stats.peak>28)
 const result=await page.evaluate(()=>{
   const g=game
   g.input.y=-1;g.advance(.05);g.input.y=0
   for(let k=0;k<12;k++)g.advance(.1)
   g.player.grip.value=.01
   for(let k=0;k<400&&g.mode==='play';k++)g.advance(.1)
   const mode=g.mode, size=g.world.scene.children.length
   for(let i=0;i<10;i++){g.player.reset();g.titan.reset();g.world.reset();g.view.reset(g.player)}
   return [mode,g.player.state,g.player.health.value,g.player.grip.value,size===g.world.scene.children.length]
 })
 assert.deepEqual(result,['dead','IDLE',100,100,true])
 await page.click('#start')
 assert.equal(await page.evaluate(()=>game.mode),'play')
 assert.deepEqual(errors,[])
}finally{await browser.close();await server.close()}
