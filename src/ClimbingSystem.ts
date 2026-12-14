import { Vector3 } from 'three'
import { ClimbAnchor } from './ClimbAnchor'
import { config } from './GameConfig'
import { Controls } from './InputManager'

const c=config.climb
export class ClimbingSystem {
  current?:ClimbAnchor
  target?:ClimbAnchor
  normal=new Vector3(0,0,1)
  private start=new Vector3()
  private delta=new Vector3()
  progress=0
  constructor(readonly anchors:ClimbAnchor[]){}
  nearest(p:Vector3) {
    let best:ClimbAnchor|undefined,dist:number=c.reach
    for(const a of this.anchors){
      const d=this.delta.subVectors(p,a.world)
      if(d.length()<dist && d.dot(a.normal)>-.15){best=a;dist=d.length()}
    }
    return best
  }
  attach(a:ClimbAnchor,p:Vector3){
    this.current=undefined
    this.target=a
    this.start.copy(p).addScaledVector(a.normal,-c.offset)
    this.normal.copy(a.normal)
    this.progress=0
  }
  get active(){return !!(this.current||this.target)}
  detach(){this.current=this.target=undefined; this.progress=0}
  choose(a:ClimbAnchor,x:number,y:number){
    let score=.21,best:ClimbAnchor|undefined
    for(const b of a.neighbors){
      const d=this.delta.subVectors(b.world,a.world)
      if(d.length()>c.stepLimit) continue
      const k=(d.x*x+d.y*y)/Math.max(.01,Math.hypot(d.x,d.y))
      if(k>score){score=k; best=b}
    }
    return best
  }
  update(dt:number,input:Controls,p:Vector3){
    const a=this.current
    if(!this.target&&a) this.target=this.choose(a,input.x,input.y)
    const b=this.target
    if(b){
      const origin=a?.world??this.start
      const len=origin.distanceTo(b.world)
      const speed=a?(input.run?c.rush:c.speed):c.attach
      this.progress=Math.min(1,this.progress+dt*speed/Math.max(.35,len))
      const t=this.progress
      this.normal.copy(a?.normal??b.normal).lerp(b.normal,t).normalize()
      p.lerpVectors(origin,b.world,t).addScaledVector(this.normal,c.offset+.19*Math.sin(Math.PI*t))
      if(t===1){this.current=b; this.target=undefined;this.progress=0}
    }else if(a){
      this.normal.copy(a.normal)
      p.copy(a.world).addScaledVector(this.normal,c.offset)
    }
  }
}
