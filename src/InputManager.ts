export class Controls {
  x=0; y=0; run=false; jump=false; grab=false; dx=0; dy=0
  consume(){this.grab=this.jump=false; this.dx=this.dy=0}
}
export class InputManager extends Controls {
  private held=new Set<string>()
  constructor(canvas:HTMLCanvasElement,active:()=>boolean,pause:()=>void,debug:(key:string)=>void){
    super()
    const read=()=>{
      const pressed=(key:string)=>Number(this.held.has(key))
      this.x=pressed('KeyD')-pressed('KeyA')
      this.y=pressed('KeyW')-pressed('KeyS')
      this.run=this.held.has('ShiftLeft')||this.held.has('ShiftRight')
    }
    window.addEventListener('keydown',e=>{
      if(!active()||e.repeat) return
      if(e.code==='Escape'){ pause(); return }
      if(e.code==='Space'){ this.jump=true; e.preventDefault() }
      if(e.code==='KeyE') this.grab=true
      this.held.add(e.code)
      read()
      debug(e.code)
    })
    window.addEventListener('keyup',e=>{this.held.delete(e.code);read()})
    document.addEventListener('mousemove',e=>{
      if(active() && (document.pointerLockElement===canvas||e.buttons===1)){
        this.dx+=e.movementX
        this.dy+=e.movementY
      }
    })
    document.addEventListener('pointerlockchange',()=>{
      if(!document.pointerLockElement && active())pause()
    })
    window.addEventListener('blur',()=>{ if(active())pause() })
    canvas.addEventListener('click',()=>{if(active())this.lock(canvas)})
  }
  lock(canvas:HTMLCanvasElement){
    canvas.requestPointerLock?.()?.catch(()=>{ /* drag remains available when embedded */ })
  }
  reset(){this.held.clear(); this.x=this.y=0; this.run=false; this.consume()}
}
