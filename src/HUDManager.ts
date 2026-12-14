import { PlayerController } from './PlayerController'
import { config } from './GameConfig'
export const el=(id:string)=>document.getElementById(id)!
export type Mode='title'|'play'|'pause'|'dead'
export class HUDManager {
  private bars=[['체력','#ed674f',config.health.max],['악력','#ffca66',config.grip.max],['에너지','#70dfed',config.player.energy]].map(([name,color,max])=>{
    const row=document.createElement('div')
    row.innerHTML=name+'<span></span><progress style="--color:'+color+'" max="'+max+'"></progress>'
    el('stats').append(row)
    return {bar:row.querySelector('progress')!,text:row.querySelector('span')!}
  })
  constructor(){
    const dialog=document.querySelector('dialog')!
    el('keys').innerHTML=[['W A S D','이동 · 등반'],['MOUSE','시점 회전'],['SHIFT','달리기 · 고속 등반'],['SPACE','점프 · 등반 중 이탈'],['E','거인 붙잡기'],['방향 + SPACE','도약 후 E로 붙잡기'],['ESC','일시 정지']].map(([k,v])=>'<div><kbd>'+k+'</kbd>'+v+'</div>').join('')
    el('help').onclick=()=>dialog.showModal()
    el('close').onclick=()=>dialog.close()
  }
  menu(mode:Mode){
    document.body.className=mode==='play'?'play':mode==='title'?'':'stopped'
    el('menu').hidden=mode==='play'
    el('hud').hidden=mode!=='play'
    el('again').hidden=mode!=='pause'
    el('status').textContent=mode==='pause'?'일시 정지':mode==='dead'?'등반 실패':''
    el('start').querySelector('span')!.textContent=mode==='pause'?'계속하기':mode==='dead'?'다시 시작':'게임 시작'
  }
  update(p:PlayerController){
    const values=[p.health.value,p.grip.value,p.energy]
    this.bars.forEach(({bar,text},i)=>{
      bar.value=values[i]
      text.textContent=String(Math.ceil(values[i]))
    })
    document.body.classList.toggle('danger',p.grip.low)
    document.body.classList.toggle('wind',p.velocity.y< -12)
    el('height').textContent=p.height.toFixed(1)+' M'
    el('state').textContent=p.state
    const c=p.climb,a=c.current
    const route=el('route')
    const assist=(el('assist') as HTMLInputElement).checked
    route.hidden=!a||!assist
    if(a&&assist){
      const dirs=[[0,1,'↑'],[0,-1,'↓'],[-1,0,'←'],[1,0,'→']] as const
      const next=dirs.map(([x,y,s])=>c.choose(a,x,y)?s:c.choose(a,x,y,true)?s+' JUMP':'').join(' ')
      route.textContent=a.route+' / '+a.part.name+' · '+a.surface.toUpperCase()+'\n'+(c.resting?'REST POINT':a.risk?'UNSTABLE SURFACE':a.kind==='JOINT'?'JOINT MOVING':'')+'\n'+next
    }
    el('hint').textContent=c.leap?'E　공중 붙잡기':a?.kind==='JUMP'&&assist?'W + SPACE　도약 후 E':!p.climb.active&&p.climb.nearest(p.position)?'E　붙잡기':''
  }
}
