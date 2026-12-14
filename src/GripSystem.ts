import { config } from './GameConfig'
const g=config.grip
export class GripSystem {
  value:number=g.max
  get low(){return this.value<=g.max*g.warning}
  update(dt:number,moving:boolean,fast:boolean,rest=false,multiplier=1){
    const drain=rest?-g.rest:(moving?(fast?g.rush:g.move):g.hang)*multiplier
    this.value=Math.min(g.max,Math.max(0,this.value-dt*drain))
  }
  recover(dt:number){this.value=Math.min(g.max,this.value+dt*g.recover)}
}
