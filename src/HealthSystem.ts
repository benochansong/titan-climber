import { config } from './GameConfig'
import { survival } from './SurvivalConfig'
export type Damage =
  | 'FALL_DAMAGE'
  | 'IMPACT_DAMAGE'
  | 'TITAN_SHAKE_DAMAGE'
  | 'TITAN_ATTACK_DAMAGE'
  | 'ENVIRONMENT_DAMAGE'
  | 'HEAT_DAMAGE'
  | 'ELECTRIC_DAMAGE'
  | 'CRUSH_DAMAGE'

export function impactDamage(speed: number) {
  const h = speed ** 2 / (2 * config.player.gravity),
    curve = survival.fallCurve
  if (h <= curve[0][0]) return 0
  for (let i = 1; i < curve.length; i++) {
    const [height, amount] = curve[i],
      [prev, min] = curve[i - 1]
    if (h <= height) return min + ((h - prev) * (amount - min)) / (height - prev)
  }
  return curve.at(-1)![1]
}
export class HealthSystem {
  value: number = config.health.max
  last?: Damage
  invincible = false
  flash = 0
  private immunity = 0
  private continuous = 0
  tick(dt: number) {
    this.immunity -= dt
    this.continuous -= dt
    this.flash = Math.max(0, this.flash - dt)
  }
  hit(amount: number, cause: Damage, ongoing = false, guard?: (n: number) => number) {
    if (!this.value || this.invincible || amount <= 0 || (ongoing ? this.continuous : this.immunity) > 0)
      return 0
    if (ongoing) this.continuous = survival.continuousInterval
    else this.immunity = survival.protection
    this.last = cause
    const taken = Math.min(guard ? guard(amount) : amount, this.value)
    this.value -= taken
    this.flash = 0.31
    return taken
  }
}
