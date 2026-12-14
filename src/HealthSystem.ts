import { config } from './GameConfig'
const h=config.health
export class HealthSystem {
  value:number=h.max
  land(speed:number){this.value=Math.max(0,this.value-Math.max(0,speed-h.safeSpeed)*h.damagePerSpeed)}
}
