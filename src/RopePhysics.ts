import { MathUtils, Vector3 } from 'three'
import { grapple as g } from './GrappleConfig'
import { config } from './GameConfig'
import type { ClimbAnchor } from './ClimbAnchor'
import type { PlayerController } from './PlayerController'
import type { Controls } from './InputManager'

export class RopePhysics {
  length: number = g.min
  goal: number = g.min
  rate = 0
  load = 0
  critical = 0
  taut = false
  payout = false
  blocked = 0
  bend = new Vector3()
  transfer = 0
  maximum: number = g.max
  forceScale = 1
  gravity: number = config.player.gravity
  private normal = new Vector3()
  private rel = new Vector3()
  private step = new Vector3()
  private correction = new Vector3()
  private command = new Vector3()
  private up = new Vector3(0, 1, 0)
  get level() {
    return this.load >= 1
      ? 'CRITICAL'
      : this.load >= 0.79
        ? 'ROPE OVERLOAD'
        : this.load >= 0.59
          ? 'HIGH TENSION'
          : 'NORMAL'
  }
  reset(distance: number, rescue = false) {
    this.goal = this.length = MathUtils.clamp(distance, g.min, this.maximum)
    this.rate = this.load = this.blocked = this.critical = 0
    this.taut = false
    this.payout = rescue
  }
  reel(dt: number, i: Controls, p: PlayerController, cost: number) {
    if (i.wheel) this.goal = MathUtils.clamp(this.goal + i.wheel * g.notch, g.min, this.maximum)
    if (this.blocked > 0) this.goal = Math.max(this.goal, this.length)
    const delta = this.goal - this.length
    if (this.rate * delta < 0) this.rate = 0
    const speed = Math.min(
      Math.abs(delta) / dt,
      Math.sqrt(2 * g.reelAccel * Math.abs(delta)),
      delta < 0 ? g.reel * (1 + p.survival.stats.reel / 100) : g.extend,
    )
    this.rate += MathUtils.clamp(Math.sign(delta) * speed - this.rate, -g.reelAccel * dt, g.reelAccel * dt)
    if (this.rate < 0 && (this.blocked > 0 || !p.survival.spendEnergy(cost * g.reelCost * dt))) {
      this.goal = this.length
      this.rate = 0
    }
    if (Math.abs(delta) <= Math.abs(this.rate * dt)) {
      this.length = this.goal
      this.rate = 0
    } else this.length = MathUtils.clamp(this.length + this.rate * dt, g.min, this.maximum)
  }
  integrate(dt: number, p: PlayerController, a: ClimbAnchor, i: Controls, yaw: number, strength: number) {
    const x = p.position,
      v = p.velocity
    const cmd = this.command.set(i.x, 0, -i.y).normalize().applyAxisAngle(this.up, yaw)
    const n = this.normal.subVectors(x, a.world).normalize()
    cmd.addScaledVector(n, -cmd.dot(n))
    v.multiplyScalar(Math.exp(-g.drag * dt)).addScaledVector(
      cmd,
      g.thrust * (1 + p.survival.stats.air / 100) * dt,
    )
    if (p.field) p.field.accelerate(v, dt)
    else v.y -= this.gravity * dt
    v.clampLength(0, g.maxSpeed)
    const ground = config.player.height * 0.5
    // Only correct the outward radial component. The new anchor transform already includes its motion.
    const rel = this.rel.subVectors(v, a.velocity)
    const radial = rel.dot(n)
    const tangentialSq = Math.max(0, rel.lengthSq() - radial * radial)
    const forecast = this.step.copy(x).addScaledVector(v, dt)
    const span = this.correction.subVectors(forecast, a.world)
    const distance = span.length()
    this.taut = distance > this.length - g.slack
    if (this.payout && radial > g.brake * dt && distance > this.length) {
      const out = Math.min(
        distance - this.length,
        Math.max(0, radial - g.brake * dt) * dt,
        this.maximum - this.length,
      )
      this.length += out
      this.goal += out
    } else if (radial <= g.brake * dt) this.payout = false
    let impulse = 0
    if (distance > this.length) {
      const excess = distance - this.length
      const dv = Math.min(excess / dt, Math.max(0, radial) + g.reel * (1 + p.survival.stats.reel / 100) + 4)
      v.addScaledVector(span.normalize(), -dv)
      impulse = dv / dt
    }
    v.clampLength(0, g.maxSpeed)
    const impact = p.collision.sweep(x, v, dt)
    if (impact > config.health.safeSpeed) p.survival.impact(impact, false)
    x.addScaledVector(v, dt)
    if (x.y < ground) {
      if (v.y < -config.health.safeSpeed) p.survival.impact(-v.y, true)
      x.y = ground
      v.y = Math.max(0, v.y)
    }
    p.collision.constrain(x)
    const pull = this.taut ? Math.min(95, Math.max(0, -a.acceleration.dot(n)) * this.transfer) : 0
    const force =
      pull +
      (this.taut ? Math.max(impulse, tangentialSq / this.length) + Math.max(0, -this.rate) * 1.2 : 0) +
      (this.blocked > 0 ? 65 : 0) +
      impact * 5
    const ratio =
      (force / (a.maxTension * strength * this.forceScale)) * (i.hold ? 0.64 : 1) * (this.rate > 0 ? 0.71 : 1)
    this.load += (Math.min(2, ratio) - this.load) * (1 - Math.exp(-dt * 10))
    this.critical = Math.max(0, this.critical + (this.load >= 1 ? dt : -dt * 1.8))
    return impact
  }
}
