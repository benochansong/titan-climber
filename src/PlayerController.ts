import { Quaternion, Vector3 } from 'three'
import { ClimbingSystem } from './ClimbingSystem'
import { CollisionSystem } from './CollisionSystem'
import { PlayerStateMachine } from './PlayerStateMachine'
import { GripSystem } from './GripSystem'
import { HealthSystem } from './HealthSystem'
import { PlayerModel } from './PlayerModel'
import { Controls } from './InputManager'
import { config } from './GameConfig'
const tilt=new Quaternion(),right=new Vector3(1,0,0)
const c=config.player,up=new Vector3(0,1,0),base=c.height/2
export class PlayerController {
  position=new Vector3()
  velocity=new Vector3()
  model=new PlayerModel()
  fsm=new PlayerStateMachine()
  grip=new GripSystem()
  health=new HealthSystem()
  energy=c.energy
  private direction=new Vector3()
  private rotation=new Quaternion()
  get state(){return this.fsm.state}
  get height(){return Math.max(0,this.position.y-base)}
  constructor(readonly climb:ClimbingSystem,readonly collision:CollisionSystem){this.reset()}
  reset(){
    this.position.set(2.45,base,24)
    this.velocity.set(0,0,0)
    this.rotation.identity()
    this.model.root.quaternion.identity()
    this.fsm.enter('IDLE')
    this.grip.value=config.grip.max
    this.health.value=config.health.max
    this.climb.detach()
    this.model.pose(1,this)
  }
  update(dt:number,input:Controls,yaw:number){
    const {climb,position:p,velocity:v,fsm}=this
    if(this.state==='DEAD')return
    fsm.duration+=dt
    if(climb.leap){
      climb.fly(dt,input,p,v)
      fsm.enter(climb.active?'ATTACHING':climb.leap?'CLIMB_JUMP':'FALLING')
      this.model.pose(dt,this)
      return
    }
    if(input.grab && !climb.active && this.grip.value>=config.grip.regrab){
      const a=climb.nearest(p)
      if(a){climb.attach(a,p); v.setScalar(0)}
    }
    if(climb.active){
      if(input.jump&&(input.x||input.y)){
        if(this.grip.value>config.climb.jumpCost&&climb.startLeap(input,p,yaw)){
          this.grip.value-=config.climb.jumpCost
          fsm.enter('CLIMB_JUMP')
          return
        }
        input.jump=false
      }
      climb.update(dt,input,p,yaw)
      this.grip.update(dt,!!climb.target,input.run,climb.resting)
      this.rotation.setFromAxisAngle(up,Math.atan2(climb.normal.x,climb.normal.z))
      this.rotation.multiply(tilt.setFromAxisAngle(right,-Math.asin(climb.normal.y)))
      fsm.enter(climb.state)
      if(input.jump||!this.grip.value||climb.current?.active===false){
        v.copy(climb.normal).multiplyScalar(3.9)
        v.y=input.jump?2:0
        climb.detach()
        fsm.enter('DETACHING')
      }
    }else{
      const dir=this.direction.set(input.x,0,-input.y).normalize().applyAxisAngle(up,yaw)
      const speed=input.run?c.run:c.walk
      const k=1-Math.exp(-dt*(fsm.airborne?1.3:c.response))
      v.x+=(dir.x*speed-v.x)*k
      v.z+=(dir.z*speed-v.z)*k
      if(dir.lengthSq()) this.rotation.setFromAxisAngle(up,Math.atan2(-dir.x,-dir.z))
      if(!fsm.airborne){
        this.grip.recover(dt)
        if(input.jump){v.y=c.jump;fsm.enter('JUMPING')}
        else if(this.state!=='LANDING'||fsm.duration>.16) fsm.enter(dir.lengthSq()?(input.run?'RUNNING':'WALKING'):'IDLE')
      }
      if(fsm.airborne){
        v.y-=dt*c.gravity
        if(v.y<0||this.state==='DETACHING'&&fsm.duration>.11) fsm.enter('FALLING')
      }
      p.addScaledVector(v,dt)
      if(fsm.airborne&&p.y<=base){
        p.y=base
        this.health.land(-v.y)
        v.y=0
        fsm.enter(this.health.value?'LANDING':'DEAD')
      }
      this.collision.constrain(p)
    }
    this.model.root.quaternion.slerp(this.rotation,1-Math.exp(-dt*14))
    this.model.pose(dt,this)
  }
}
