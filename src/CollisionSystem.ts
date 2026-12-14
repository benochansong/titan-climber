import * as T from 'three'
import { config } from './GameConfig'
export class CollisionSystem {
  private ray=new T.Raycaster()
  private dir=new T.Vector3()
  private hits:T.Intersection[]=[]
  private box=new T.Box3()
  readonly feet:T.Mesh[]
  constructor(readonly meshes:T.Mesh[]){
    this.feet=meshes.filter(m=>m.parent?.name.endsWith('Ankle'))
    for(const m of meshes) m.geometry.computeBoundingBox()
  }
  distance(from:T.Vector3,to:T.Vector3){
    this.dir.subVectors(to,from)
    const len=this.dir.length()
    this.ray.set(from,this.dir.normalize())
    this.ray.far=len+.28
    this.hits.length=0
    this.ray.intersectObjects(this.meshes,false,this.hits)
    return this.hits.length ? Math.max(.12,this.hits[0].distance-.26) : len
  }
  constrain(p:T.Vector3){
    const d=Math.hypot(p.x,p.z)
    if(d>config.arenaRadius){p.x*=config.arenaRadius/d;p.z*=config.arenaRadius/d}
    for(const m of this.feet){
      const b=this.box.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld).expandByScalar(config.player.radius)
      if(!b.containsPoint(p))continue
      const x=Math.abs(b.min.x-p.x)<Math.abs(b.max.x-p.x)?b.min.x:b.max.x
      const z=Math.abs(b.min.z-p.z)<Math.abs(b.max.z-p.z)?b.min.z:b.max.z
      if(Math.abs(x-p.x)<Math.abs(z-p.z))p.x=x
      else p.z=z
    }
  }
}
