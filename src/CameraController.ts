import { MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { Controls } from './InputManager'
import { config } from './GameConfig'
import { PlayerController } from './PlayerController'
const c=config.camera
export class CameraController {
  camera=new PerspectiveCamera(62,1,c.near,c.far)
  private aim=new Vector3()
  private dest=new Vector3()
  private pitch=.24
  yaw=0
  shake=0
  reset(p:PlayerController){
    this.aim.copy(p.position); this.pitch=.24;this.yaw=this.shake=0
    this.update(1,p,new Controls())
  }
  intro(){
    const cam=this.camera
    cam.position.set(-7,2.25,29)
    cam.fov=58
    cam.lookAt(-7.8,14.4,0)
    cam.updateProjectionMatrix()
  }
  update(dt:number,p:PlayerController,input:Controls){
    this.yaw-=input.dx*c.sensitivity
    this.pitch=MathUtils.clamp(this.pitch-input.dy*c.sensitivity,-1.2,1.12)
    const climbing=p.climb.active
    const distance=climbing?c.climbing:c.ground
    this.dest.copy(p.position)
    this.dest.y+=climbing?.32:1.5
    this.aim.lerp(this.dest,1-Math.exp(-dt*16))
    const d=distance*Math.cos(this.pitch)
    this.dest.set(d*Math.sin(this.yaw),-distance*Math.sin(this.pitch),d*Math.cos(this.yaw)).add(this.aim)
    this.dest.y=Math.max(.38,this.dest.y)
    const allowed=p.collision.distance(this.aim,this.dest)
    this.dest.sub(this.aim).setLength(allowed)
    this.camera.position.copy(this.aim).add(this.dest)
    this.shake*=Math.exp(-dt*7)
    this.camera.position.y+=(Math.random()-.5)*this.shake
    this.camera.lookAt(this.aim)
    this.camera.fov=62
    this.camera.updateProjectionMatrix()
  }
}
