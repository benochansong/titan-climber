import * as T from 'three'
import { PlayerController } from './PlayerController'
import { el } from './HUDManager'
export class DebugManager {
  infinite=false
  speed=1
  private index=0
  private group=new T.Group()
  private buffer:T.BufferAttribute
  constructor(scene:T.Scene,private p:PlayerController){
    scene.add(this.group)
    this.group.visible=false
    const geo=new T.BufferGeometry()
    this.buffer=new T.BufferAttribute(new Float32Array(p.climb.anchors.length*60),3)
    geo.setAttribute('position',this.buffer)
    const lines=new T.LineSegments(geo,new T.LineBasicMaterial({color:0x65ffdf,depthTest:false,transparent:true}))
    lines.frustumCulled=false
    this.group.add(lines)
    for(const mesh of p.collision.feet) this.group.add(new T.BoxHelper(mesh))
  }
  key(code:string){
    if(this.group.visible){
      if(code==='KeyG')this.infinite=!this.infinite
      if(code==='KeyT')this.speed=this.speed?0:1
      if(code==='KeyY')this.speed=this.speed===1?2:this.speed===2?.5:1
      if(code==='BracketRight'||code==='BracketLeft'){
        const c=this.p.climb
        this.index=(this.index+(code==='BracketRight'?1:-1)+c.anchors.length)%c.anchors.length
        const a=c.anchors[this.index]
        this.p.position.copy(a.world).addScaledVector(a.normal,.53)
        c.attach(a,this.p.position)
      }
    }
    if(code==='F3'){
      this.group.visible=!this.group.visible
      el('debug').hidden=!this.group.visible
    }
  }
  update(ms:number){
    if(!this.group.visible)return
    const p=this.p,c=p.climb
    let i=0
    const point=(v:T.Vector3)=>this.buffer.setXYZ(i++,v.x,v.y,v.z)
    for(const l of c.limbs.contacts){point(l.point);point(l.goal)}
    for(const a of c.anchors){
      point(a.world);point(a.world.clone().add(a.tangent))
      point(a.world);point(a.world.clone().add(a.normal))
      for(const b of a.neighbors){point(a.world);point(b.world)}
    }
    ;(this.group.children[0] as T.LineSegments).geometry.setDrawRange(0,i)
    this.buffer.needsUpdate=true
    for(const obj of this.group.children) if(obj instanceof T.BoxHelper)obj.update()
    el('debug').textContent=[p.state,c.current?.id,c.current?.part.name,c.current?.local.toArray().map(n=>n.toFixed(2)),c.target?.id,c.current&&c.target?c.current.world.distanceTo(c.target.world).toFixed(2):'',ms.toFixed(1)+' ms',c.limbs.count+' contacts',p.height.toFixed(2)+' m',Math.round(1000/ms)+' FPS'].join('\n')
  }
}
