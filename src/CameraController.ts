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
  shakeScale=1
  zoom=1
  private manual=0
  private range:number=c.ground
  private autoPitch=0
  reset(p:PlayerController){
    this.manual=this.autoPitch=0;this.range=c.ground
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
    this.manual=input.dx||input.dy?1.45:Math.max(0,this.manual-dt)
    const n=p.climb.normal
    if(climbing&&!this.manual){
      const angle=Math.atan2(n.x,n.z)-this.yaw
      this.yaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-dt*5))
      this.pitch+=((p.climb.resting?-.36:p.height>18?-.14:.09)-this.pitch)*(1-Math.exp(-dt*2.3))
    }
    this.autoPitch+=((p.velocity.y< -6?-.59:0)-this.autoPitch)*(1-Math.exp(-dt*4))
    const pitch=this.pitch+this.autoPitch
    this.range+=((climbing?(p.climb.resting?5.65:c.climbing):c.ground)*this.zoom-this.range)*(1-Math.exp(-dt*5))
    const distance=this.range
    this.dest.copy(p.position)
    this.dest.y+=climbing?.32:1.5
    this.aim.lerp(this.dest,1-Math.exp(-dt*16))
    const d=distance*Math.cos(pitch)
    this.dest.set(d*Math.sin(this.yaw),-distance*Math.sin(pitch),d*Math.cos(this.yaw)).add(this.aim)
    this.dest.y=Math.max(.38,this.dest.y)
    const allowed=p.collision.distance(this.aim,this.dest)
    this.dest.sub(this.aim).setLength(allowed)
    this.camera.position.copy(this.aim).add(this.dest)
    this.shake*=Math.exp(-dt*7)
    this.camera.position.y+=(Math.random()-.5)*this.shake*this.shakeScale
    this.camera.lookAt(this.aim)
    this.camera.fov+=((62+(p.climb.leap?7:Math.max(0,-p.velocity.y*.43)))-this.camera.fov)*(1-Math.exp(-dt*6))
    this.camera.updateProjectionMatrix()
  }
}
