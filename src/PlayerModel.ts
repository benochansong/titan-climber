import * as T from 'three'
import { Sculpt, dark } from './art'
import type { PlayerController } from './PlayerController'

const plate=0xa9afb0,cloth=0x252d36,red=0xb22116,ice=0x8bffff
export class PlayerModel {
  root=new T.Group()
  torso=new T.Group()
  limbs:T.Group[]=[]
  scarf=new T.Group()
  private time=0
  constructor(){
    this.root.add(this.torso)
    const a=new Sculpt()
    a.stone(cloth,[0,.26,0],[.51,.61,.32])
    a.stone(plate,[0,.37,0],[.57,.34,.38])
    a.stone(dark,[0,.7,0],[.34,.39,.34])
    a.stone(plate,[0,.77,.01],[.37,.28,.37])
    a.box(ice,[0,.7,-.186],[.29,.037,.03],[0,0,0],true)
    a.box(dark,[0,.29,.207],[.37,.49,.21])
    a.box(ice,[0,.37,.317],[.05,.26,.016],[0,0,0],true)
    for(const s of [-1,1]){
      a.ring(plate,[s*.149,.22,.32],.088,.026)
      a.box(cloth,[s*.24,.02,0],[.15,.19,.36])
      a.box(plate,[s*.24,.027,.18],[.14,.15,.048])
      a.box(0xf69335,[s*.235,.77*.1,.214],[.063,.035,.02])
    }
    a.box(0x272e39,[-.25,.29,.315],[.086,1.15,.08],[0,0,.56])
    a.box(ice,[-.32,.41,.357],[.028,.78,.019],[0,0,.56],true)
    a.stone(red,[0,.559,0],[.52,.159,.46])
    a.bake(this.torso)
    this.torso.add(this.scarf)
    this.scarf.position.set(.16,.534,.21)
    a.box(red,[.185,-.054,.075],[.455,.136,.043],[.1,-.41,-.33])
    a.box(red,[.55,-.16,.128],[.397,.12,.035],[0,.12,-.24])
    a.bake(this.scarf)
    for(let i=0;i<4;i++){
      const hand=i<2,s=i%2?1:-1
      const limb=new T.Group(),joint=new T.Group()
      limb.position.set(s*(hand?.32:.147),hand?.435:0,0)
      joint.position.y=hand?-.31:-.413
      limb.add(joint)
      this.root.add(limb)
      this.limbs.push(limb)
      a.stone(cloth,[0,joint.position.y*.5,0],[hand?.158:.21,-joint.position.y+.058,hand?.172:.229])
      a.stone(plate,[0,hand?-.035:-.34,0],[.21,.195,.237])
      a.bake(limb)
      a.stone(cloth,[0,-.155,0],[.176,hand?.359:.41,.198])
      a.box(plate,[0,-.169,.071],[.136,.19,.071])
      a.stone(dark,[0,hand?-.344:-.381,hand?0:-.035],[.18,.191,hand?.193:.326])
      a.bake(joint)
    }
  }
  pose(dt:number,p:PlayerController){
    this.root.position.copy(p.position)
    const moving=p.climb.target,air=p.fsm.airborne||p.state==='CLIMB_JUMP',run=p.state==='RUNNING'
    const t=this.time+=dt*(run?15:10)
    const walk=run||p.state==='WALKING'
    const blend=1-Math.exp(-dt*17)
    this.scarf.rotation.z=.17*Math.sin(t*.6)+(walk?.21:0)
    this.torso.position.y=walk?.038*Math.abs(Math.sin(t)):p.state==='LANDING'?-.12:.012*Math.cos(t*.36)
    this.torso.rotation.x=run?-.23:p.climb.active?-.09:0
    for(const [i,l] of this.limbs.entries()){
      const released=p.state==='ONE_HAND_HANG'&&i!==0||p.state==='SLIPPING'&&i>1
      if(p.climb.active&&p.climb.current&&!p.climb.resting&&!released){
        p.climb.limbs.solve(this.root,l,i,blend)
        continue
      }
      l.rotation.y*=1-blend
      l.children[0].rotation.y*=1-blend
      l.children[0].rotation.z*=1-blend
      const arm=i<2,s=i%2?1:-1,phase=Math.sin(t)*s*(arm?-1:1)
      let swing=walk?phase*(run?.97:.61):air?(arm?-1.27:.48*s):0
      let bend=arm?.21:-.12
      if(p.climb.active&&!p.climb.resting&&!released){
        swing=(arm?2.55:.72)+(moving?phase*.54:s*.18)
        bend=arm?-.68:-1.24
      }else if(walk) bend=arm?(run?1.1:.45):-.11-Math.max(0,-phase)*.86
      l.rotation.x+=(swing-l.rotation.x)*blend
      l.rotation.z+=((arm?s*(air?1.16:.15):0)-l.rotation.z)*blend
      const j=l.children[0]
      j.rotation.x+=(bend-j.rotation.x)*blend
    }
  }
}
