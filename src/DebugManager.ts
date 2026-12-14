import * as T from 'three'
import { PlayerController } from './PlayerController'
import { el } from './HUDManager'
export class DebugManager {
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
    for(const a of c.anchors){
      point(a.world);point(a.world.clone().add(a.normal))
      for(const b of a.neighbors){point(a.world);point(b.world)}
    }
    this.buffer.needsUpdate=true
    for(const obj of this.group.children) if(obj instanceof T.BoxHelper)obj.update()
    el('debug').textContent=[p.state,c.current?.part.name,p.height.toFixed(2)+' m',Math.round(1000/ms)+' FPS'].join('\n')
  }
}
