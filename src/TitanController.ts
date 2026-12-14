import * as T from 'three'
import { bronze, dark, glow, gold, hot, randomSource, Sculpt, type XYZ } from './art'
import { config } from './GameConfig'
import { TitanBodyPart as Part } from './TitanBodyPart'
import { ClimbAnchor } from './ClimbAnchor'

const basalt=0x414b51, stone=0x687479, edge=0x88908b, shade=0x303940
function rune(a:Sculpt,x:number,y:number,z:number,s:number) {
  for(const f of [-1,1]) {
    a.line(gold,[x,y+s*.5,z],[x+f*s*.27,y,z],s*.032)
    a.line(gold,[x+f*s*.27,y,z],[x,y-s*.5,z],s*.032)
  }
  a.line(hot,[x,y-s*.18,z],[x,y+s*.18,z],s*.04)
}
export class TitanController {
  readonly root=new T.Group()
  readonly parts:Part[]=[]
  readonly weakPoints:T.Sprite[]=[]
  readonly anchors:ClimbAnchor[]=[]
  private random=randomSource(754)
  private time=0
  private joint(parent:T.Group,name:string,p:XYZ){
    const part=new Part(parent,name,p,this.random)
    this.parts.push(part)
    return part
  }
  private pelvis=this.joint(this.root,'Pelvis',[0,13.2,0])
  private torso=this.joint(this.pelvis,'Abdomen',[0,1.45,0])
  private chest=this.joint(this.torso,'Chest',[0,3.55,0])
  private neck=this.joint(this.chest,'Neck',[0,6.15,0])
  private head=this.joint(this.neck,'Head',[0,1.05,.23])
  private sides=[-1,1].map(s=>{
    const side=s<0?'L':'R'
    const shoulder=this.joint(this.chest,side+' Shoulder',[s*5.6,4,0])
    const arm=this.joint(shoulder,side+' Arm',[s*.75,-.6,0])
    const fore=this.joint(arm,side+' Forearm',[0,-4.55,0])
    const hand=this.joint(fore,side+' Hand',[0,-4.85,0])
    const thigh=this.joint(this.pelvis,side+' Thigh',[s*2.45,-.8,0])
    const knee=this.joint(thigh,side+' Knee',[0,-5.1,0])
    const shin=this.joint(knee,side+' Calf',[0,-1,0])
    const foot=this.joint(shin,side+' Ankle',[0,-5.1,0])
    return {s,shoulder,arm,fore,hand,thigh,knee,shin,foot}
  })
  get surfaces(){ return this.parts.map(p=>p.surface) }
  private weak(part:Part,x:number,y:number,z:number,r:number) {
    const a=part.art,d=Math.sign(z), rot:XYZ=[0,0,Math.PI/4]
    a.ring(dark,[x,y,z],r,.19*r,false,12)
    a.ring(bronze,[x,y,z+d*.09*r],r*.93,.09*r,false,12)
    a.ring(gold,[x,y,z+d*.16*r],r*.85,.026*r,true)
    a.box(dark,[x,y,z],[1.06*r,1.06*r,.34*r],rot)
    a.box(gold,[x,y,z+d*.19*r],[.88*r,.88*r,.12*r],rot,true)
    a.box(hot,[x,y,z+d*.26*r],[.53*r,.53*r,.1*r],rot,true)
    for(let i=0;i<12;i++){
      const t=i*Math.PI/6
      a.box(gold,[x-r*Math.sin(t),y+r*Math.cos(t),z+d*.2*r],[.048*r,.14*r,.04],[0,0,t],true)
    }
    const halo=glow(part,[x,y,z+d*r*.42],r*5)
    halo.name=part.name+' Core'
    halo.userData.size=r*5
    this.weakPoints.push(halo)
  }
  constructor(){
    const a=this.pelvis.art,b=this.torso.art,c=this.chest.art,h=this.head.art
    a.stone(basalt,[0,0,0],[7.7,3.3,4.35])
    a.stone(shade,[0,.56,0],[8.2,.95,4.7])
    a.box(bronze,[0,.5,2.33],[5.8,.16,.22])
    a.stone(dark,[0,-.1,2.18],[2.4,2.45,.65])
    rune(a,0,.15,2.57,1.7)
    b.stone(shade,[0,1.7,0],[5.7,5,3.95])
    for(let i=0;i<3;i++) b.stone(i%2?basalt:stone,[0,.55+i*1.18,.25],[6+i*.33,1.14,4.24+i*.1])
    c.stone(basalt,[0,2.8,0],[10.8,6.8,5.5])
    c.stone(shade,[0,2.9,.38],[7.6,5.8,5.3])
    this.weak(this.chest,0,3.1,3.18,1.58)
    this.weak(this.chest,0,3,-2.9,1.15)
    this.neck.art.stone(dark,[0,.35,0],[4.35,2.45,3.9])
    h.stone(shade,[0,1.72,0],[4.15,4.56,3.65])
    h.stone(basalt,[0,3.23,0],[4.9,1.8,4.1])
    h.stone(dark,[0,1.84,1.69],[3.95,2.55,1.04])
    h.stone(stone,[0,.48,1.84],[2.5,1.46,1.22])
    h.stone(bronze,[0,2.32,2.21],[.54,3.24,.68])
    this.weak(this.head,0,3.12,2.55,.48)
    for(const {s,shoulder,arm,fore,hand,thigh,knee,shin,foot} of this.sides){
      const q=shoulder.art
      h.stone(stone,[s*1.56,1.05,1.8],[.81,2.43,1.31],[0,0,-s*.21])
      h.box(gold,[s*.975,1.96,2.255],[1.32,.235,.13],[0,0,s*.22],true)
      h.box(hot,[s*.94,1.97,2.33],[.81,.12,.07],[0,0,s*.22],true)
      glow(this.head,[s*.93,1.96,2.46],2.45)
      h.stone(edge,[s*1.16,2.61,1.84],[2.23,.73,1.48],[0,0,s*.22])
      h.stone(stone,[s*2.07,3.31,-.14],[.83,3.83,2.15],[.22,0,-s*.39])
      h.box(bronze,[s*.65,.61,2.44],[.14,1.39,.11])
      c.stone(stone,[s*3.43,4.27,1.86],[3.95,2.9,2.76],[0,0,s*.38])
      c.stone(edge,[s*3.23,5.5,1.2],[4.59,1.08,3.52],[0,0,s*.22])
      for(let i=0;i<3;i++){
        c.stone(i===0?stone:basalt,[s*(3.13+.25*i),.53+i*1.06,1.74],[3.3,1.18,2.1],[0,0,s*.39])
        c.line(gold,[s*1.5,3.6+i*.36,3.43],[s*4.66,4.71+i*.36,3.43],i===0?.067:.028)
      }
      q.stone(basalt,[s*.57,.08,0],[5.24,4.85,5.22])
      q.stone(stone,[s*.85,1.25,0],[5.96,3.36,5.82],[0,0,-s*.13])
      for(let i=0;i<5;i++){
        q.stone(i%2?basalt:stone,[s*(i*.82-.95),2.57+this.random(),-.42],[1.31,1.2+this.random()*2,2+this.random()*1.9],[.34,0,-s*.45])
      }
      this.weak(shoulder,s*.88,1.03,3.04,.79)
      arm.art.stone(shade,[0,-2.36,0],[3.24,5.42,3.54])
      arm.art.stone(stone,[0,-2.4,.92],[3.6,3.15,2.15])
      fore.art.stone(basalt,[0,-2.5,0],[4.05,5.53,4.14])
      fore.art.stone(stone,[s*.6,-2.05,.83],[3.6,4.37,3.28],[0,0,-s*.12])
      rune(fore.art,s*.54,-2.05,2.56,2.3)
      for(const y of [-.52,-4.38]) fore.art.stone(shade,[0,y,.06],[4.3,.85,4.47])
      hand.art.stone(shade,[0,-.98,0],[3.34,2.7,3.4])
      for(let i=0;i<4;i++) hand.art.stone(basalt,[i*.78-1.15,-2.1,.88],[.76,2.39,1.85],[-.28,0,0])
      hand.art.stone(stone,[-s*1.49,-1.3,1.16],[1.12,2,1.84],[0,0,-s*.45])
      thigh.art.stone(shade,[0,-2.33,0],[4.15,5.92,4.02])
      thigh.art.stone(stone,[s*.34,-2.38,1.08],[3.65,4.82,2.44],[0,0,-s*.12])
      knee.art.stone(basalt,[0,-.33,.26],[4.35,3.29,4.47])
      this.weak(knee,0,-.35,2.62,.81)
      shin.art.stone(shade,[0,-2.49,0],[3.37,5.48,3.36])
      shin.art.stone(stone,[0,-2.17,.49],[3.73,4.26,3.28])
      shin.art.stone(basalt,[0,-4.39,.17],[3.76,1.08,3.86])
      rune(shin.art,0,-2.43,2.26,2.23)
      foot.art.stone(shade,[0,-.12,.59],[4.27,2.16,5.12])
      for(let i=-1;i<=1;i++) foot.art.stone(stone,[i*1.31,-.49,2.75],[1.37,1.46,2.64])
    }
    for(const part of this.parts) {
      part.finish()
      this.decorate(part)
    }
    this.root.updateMatrixWorld(true)
    this.route()
    this.reset()
  }
  private decorate(part:Part){
    const g=part.surface.geometry
    g.computeBoundingBox()
    const bounds=g.boundingBox!, size=bounds.getSize(new T.Vector3())
    const ray=new T.Raycaster(),a=part.art
    for(let i=0;i<10;i++){
      let x=bounds.min.x+(.1+this.random()*.8)*size.x
      let y=bounds.max.y-this.random()*size.y*.75
      let prev:XYZ|undefined
      for(let j=0;j<5;j++){
        ray.set(new T.Vector3(x,y,8),new T.Vector3(0,0,-1))
        const hit=ray.intersectObject(part.surface,false)[0]
        if(hit){
          const p:XYZ=[x,y,hit.point.z+.018]
          if(prev && Math.abs(prev[2]-p[2])<.45) a.line(i===2?gold:dark,prev,p,i===2?.022:.034,i===2)
          prev=p
        }
        x+=(this.random()-.5)*.66
        y-=.08+this.random()*.4
      }
    }
    for(let j=0;j<6;j++){
      const s=j%2?1:-1
      a.stone(basalt,[bounds.getCenter(new T.Vector3()).x+s*size.x*.42,bounds.min.y+size.y*(.2+.6*this.random()),.13],[size.x*.24,size.y*.29,size.z*.58],[.17,0,s*.29])
    }
    a.bake(part)
  }
  private route(){
    const ray=new T.Raycaster()
    const routes:ClimbAnchor[][][]=[]
    for(const {s,foot,shin,knee,thigh,shoulder} of this.sides){
      const rows:[Part,number,number,number][]=[
        [foot,1.16,2.45,.7],[shin,2.62,2.45,.7],[shin,4.57,2.45,.7],
        [knee,6.91,2.45,.7],[thigh,8.96,2.46,.7],[thigh,11,2.45,.7],
        [this.pelvis,13.5,2.18,.7],[this.torso,15.36,1.92,.7],[this.torso,17.29,1.68,.7],
        [this.chest,19.17,1.7,.76],[this.chest,21.1,2.49,.8],[this.chest,22.6,3.96,.74],
        [shoulder,24.04,5.69,.7],[shoulder,25.32,4.52,.57],
        [this.head,26.34,1.64,.45],[this.head,27.94,1.03,.49],[this.head,29.33,.99,.48]
      ]
      const route:ClimbAnchor[][]=[]
      for(const [part,y,center,spread] of rows) {
        const pair=[-1,1].map(side=>{
          const x=s*(center+side*spread)
          ray.set(new T.Vector3(x,y,9),new T.Vector3(0,0,-1))
          const hit=ray.intersectObjects(this.surfaces,false)[0]
          const z=Math.max(hit?.point.z??2.1,part===foot?3.93:part===shoulder?2.72:2.15)
          const normal=new T.Vector3(.12*side*s,0,1).normalize()
          const p=part.worldToLocal(new T.Vector3(x,y,z+.095))
          const anchor=new ClimbAnchor(part,p,normal)
          const ledge=new Sculpt()
          ledge.stone(basalt,[p.x,p.y-.13,p.z-1.21],[1.17,.61,2.59])
          ledge.box(bronze,[p.x,p.y,p.z],[.64,.17,.22])
          ledge.box(gold,[p.x,p.y+.04,p.z+.13],[.53,.064,.045],[0,0,0],true)
          ledge.bake(part)
          this.anchors.push(anchor)
          return anchor
        })
        pair[0].connect(pair[1])
        const last=route.at(-1)
        if(last) pair.forEach((a,i)=>a.connect(last[i]))
        route.push(pair)
      }
      routes.push(route)
    }
    for(let i=0;i<routes[0].length;i++) {
      const l=routes[0][i][0],r=routes[1][i][0]
      if(l.world.distanceTo(r.world)<2.3) l.connect(r)
    }
  }
  reset(){ this.time=0; this.update(0) }
  update(dt:number,onStep?:(p:T.Vector3)=>void){
    const prev=this.time,t=this.time+=dt,rate=Math.PI*2/config.guardian.strideSeconds
    const phase=t*rate, rock=Math.sin(phase),breath=Math.sin(t*1.38)
    const tremor=Math.sin(t*9)*Math.max(0,Math.cos(t*.49)-.88)
    this.root.position.z=11*Math.sin(t*.044)
    this.pelvis.position.set(.31*rock,13.2-.12*rock*rock,0)
    this.pelvis.rotation.y=.048*rock
    this.torso.rotation.set(.013*breath,.068*Math.sin(t*.47)+tremor*.16,-.02*rock)
    this.chest.position.y=3.55+.11*breath
    this.chest.rotation.y=.046*Math.sin(t*.63)
    this.neck.rotation.x=.09+.046*Math.sin(t*.7)
    this.head.rotation.y=.22*Math.sin(t*.52)
    for(const {s,thigh,knee,shin,foot,arm,fore,shoulder,hand} of this.sides){
      const lift=Math.max(0,s*rock)**2
      thigh.rotation.x=s*.086*Math.cos(phase)-.09*lift
      knee.rotation.x=.065+.17*lift
      shin.rotation.x=-.055
      foot.rotation.x=-thigh.rotation.x-knee.rotation.x-shin.rotation.x
      foot.position.y=-5.1+.12*rock*rock+.37*lift
      arm.rotation.z=s*(.19+.055*breath)
      arm.rotation.x=-s*.19*Math.cos(phase)
      fore.rotation.x=-.22+.13*Math.sin(t*.78+s)
      hand.rotation.z=-s*.19
      shoulder.rotation.z=s*.037*breath
    }
    for(const core of this.weakPoints) core.scale.setScalar(core.userData.size*(1+.1*Math.sin(t*3)))
    this.root.updateMatrixWorld(true)
    for(const a of this.anchors) a.refresh()
    if(Math.floor(prev*rate/Math.PI)!==Math.floor(phase/Math.PI)) {
      onStep?.(this.sides[rock>0?0:1].foot.getWorldPosition(new T.Vector3()))
    }
  }
}
