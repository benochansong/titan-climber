import { GrappleSystem } from './GrappleSystem'
import { Quaternion, Vector3 } from 'three'
import { ClimbingSystem } from './ClimbingSystem'
import { CollisionSystem } from './CollisionSystem'
import { PlayerStateMachine } from './PlayerStateMachine'
import { SurvivalSystem } from './SurvivalSystem'
import { survival } from './SurvivalConfig'
import { ShakePattern } from './ShakePattern'
import { PlayerModel } from './PlayerModel'
import { Controls } from './InputManager'
import { config } from './GameConfig'
const tilt = new Quaternion(),
  right = new Vector3(1, 0, 0)
const c = config.player,
  up = new Vector3(0, 1, 0),
  base = c.height / 2
export class PlayerController {
  field?: import('./MotionField').MotionField
  position = new Vector3()
  velocity = new Vector3()
  model = new PlayerModel()
  fsm = new PlayerStateMachine()
  survival: SurvivalSystem
  readonly hook = new GrappleSystem(this)
  get grip() {
    return this.survival.grip
  }
  get health() {
    return this.survival.health
  }
  get energy() {
    return this.survival.energy
  }
  get grapple() {
    const nearest = this.climb.nearest(this.position, Infinity)
    return {
      connected: this.hook.connected,
      part: this.hook.anchor?.part.name,
      ropeLength: this.hook.connected ? this.hook.rope.length : 0,
      tension: this.hook.connected ? this.hook.rope.load : 0,
      speed: this.velocity.length(),
      emergency: this.hook.emergency,
      height: this.height,
      position: this.position,
      velocity: this.velocity,
      fallSpeed: this.survival.fallSpeed,
      distance: nearest?.world.distanceTo(this.position) ?? Infinity,
      nearest,
      grip: this.grip.value,
      energy: this.energy,
      balance: this.survival.balance,
      state: this.state,
      risk: this.survival.risk,
    }
  }
  private direction = new Vector3()
  private rotation = new Quaternion()
  get state() {
    return this.fsm.state
  }
  get height() {
    return Math.max(0, this.position.y - base)
  }
  constructor(
    readonly climb: ClimbingSystem,
    readonly collision: CollisionSystem,
    wave = new ShakePattern(),
  ) {
    this.survival = new SurvivalSystem(wave)
    this.reset()
  }
  reset() {
    this.position.set(2.45, base, 24)
    this.velocity.set(0, 0, 0)
    this.rotation.identity()
    this.model.root.quaternion.identity()
    this.fsm.enter('IDLE')
    this.fsm.duration = 0
    this.survival.reset()
    this.hook.aim.range = 40
    this.hook.rope.maximum = 45
    this.hook.reset()
    this.climb.detach()
    this.model.reset()
    this.model.pose(1, this)
  }
  update(dt: number, input: Controls, yaw: number) {
    const { climb, position: p, velocity: v, fsm } = this
    if (this.state === 'DEAD') return
    fsm.duration += dt
    const s = this.survival
    s.tick(dt, input, climb, fsm.airborne || !!climb.leap, this.height)
    if (!this.health.value) {
      fsm.enter('DEAD')
      climb.detach()
      this.hook.reset()
      return
    }
    if (this.hook.update(dt, input, yaw)) {
      if (!this.health.value) {
        fsm.enter('DEAD')
        this.hook.reset()
      }
      if (this.hook.anchor) {
        this.direction.subVectors(this.hook.anchor.world, p)
        this.rotation.setFromAxisAngle(up, Math.atan2(-this.direction.x, -this.direction.z))
      }
      this.model.root.quaternion.slerp(this.rotation, 1 - Math.exp(-dt * 9))
      this.model.pose(dt, this)
      return
    }
    if (climb.leap) {
      this.direction.copy(p)
      climb.fly(dt, input, p, v)
      s.score.distance += p.distanceTo(this.direction)
      s.score.climbing += dt
      if (!climb.active && !climb.leap) s.release()
      fsm.enter(climb.active ? 'ATTACHING' : climb.leap ? 'CLIMB_JUMP' : 'FALLING')
      this.model.pose(dt, this)
      return
    }
    if (input.grab && !climb.active && this.grip.value >= config.grip.regrab) {
      const aerial = this.state === 'FALLING' || this.state === 'DETACHING'
      const a = climb.nearest(p, aerial ? survival.crisis.airReach : config.climb.reach)
      if (
        a &&
        (!aerial ||
          (s.cooldown <= 0 &&
            s.fallTime < survival.crisis.airTime * s.rules.window * (1 + s.stats.save / 100) &&
            this.grip.value > config.grip.save &&
            a.velocity.length() < survival.crisis.recoverySpeed))
      ) {
        if (aerial) {
          s.adjustGrip(-config.grip.save)
          s.cooldown = survival.crisis.recoveryLockout
          s.events.emit('ON_EMERGENCY_RECOVERY')
          s.score.saves++
        }
        climb.attach(a, p)
        v.setScalar(0)
      }
    }
    if (climb.active) {
      const jump = input.jump && !s.blocked && !input.hold
      if (jump && (input.x || input.y)) {
        if (this.grip.value > config.climb.jumpCost && climb.startLeap(input, p, yaw)) {
          s.adjustGrip(-config.climb.jumpCost)
          s.balance = Math.max(0, s.balance - 8)
          s.release()
          fsm.enter('CLIMB_JUMP')
          return
        }
      }
      climb.limbs.support = s.oneHand ? 1 : s.crisis ? 2 : 4
      climb.update(
        dt,
        input,
        p,
        yaw,
        s.blocked ? 0 : s.speed,
        input.run && this.grip.level < 4 && !input.hold,
      )
      s.score.distance += climb.travelled
      const drop = s.attached(dt, climb, input, p)
      this.rotation.setFromAxisAngle(up, Math.atan2(climb.normal.x, climb.normal.z))
      this.rotation.multiply(tilt.setFromAxisAngle(right, -Math.asin(climb.normal.y)))
      fsm.enter(s.risk === 'STABLE' ? climb.state : s.risk)
      if (
        (jump && !input.x && !input.y) ||
        drop ||
        climb.current?.active === false ||
        (!climb.current && climb.target?.active === false)
      ) {
        v.copy(climb.normal).multiplyScalar(3.9)
        v.y = input.jump ? 2 : 0
        const point = climb.current ?? climb.target
        if (point)
          v.add(this.direction.copy(point.velocity).clampLength(0, point.titanId === 'storm' ? 35 : 6))
        s.release()
        climb.detach()
        fsm.enter('DETACHING')
      }
    } else if (this.field) {
      this.field.move(this, input, dt, yaw, this.rotation)
    } else {
      const dir = this.direction.set(input.x, 0, -input.y).normalize().applyAxisAngle(up, yaw)
      const stunned =
        this.state === 'LANDING' &&
        fsm.duration < (s.lastImpact > config.health.safeSpeed ? survival.landingStun : 0.16)
      const speed =
        stunned || s.bag.remaining
          ? 0
          : (input.run ? c.run : c.walk) * (1 + s.stats.move / 100) * s.environmentSpeed * s.combatSpeed
      const k = 1 - Math.exp(-dt * (fsm.airborne ? 1.3 * (1 + s.stats.air / 100) : c.response))
      v.x += (dir.x * speed - v.x) * k
      v.z += (dir.z * speed - v.z) * k
      if (dir.lengthSq()) this.rotation.setFromAxisAngle(up, Math.atan2(-dir.x, -dir.z))
      if (!fsm.airborne) {
        if (input.jump && !stunned && !s.bag.remaining) {
          v.y = c.jump
          fsm.enter('JUMPING')
        } else if (!stunned) fsm.enter(dir.lengthSq() ? (input.run ? 'RUNNING' : 'WALKING') : 'IDLE')
      }
      if (fsm.airborne) {
        v.y -= dt * c.gravity
        if (v.y < 0 || (this.state === 'DETACHING' && fsm.duration > 0.11)) fsm.enter('FALLING')
      }
      if (this.state === 'FALLING') {
        if (this.height > 1.6 || s.fallTime > 0) s.falling(dt, Math.max(0, -v.y))
        const impact = this.collision.sweep(p, v, dt)
        if (impact > config.health.safeSpeed) s.impact(impact, false)
      }
      p.addScaledVector(v, dt)
      if (fsm.airborne && p.y <= base) {
        p.y = base
        s.impact(-v.y, true)
        v.y = 0
        fsm.enter(this.health.value ? 'LANDING' : 'DEAD')
      }
      this.collision.constrain(p)
      if (!this.health.value) {
        fsm.enter('DEAD')
        this.hook.reset()
      }
    }
    this.model.root.quaternion.slerp(this.rotation, 1 - Math.exp(-dt * 14))
    this.model.pose(dt, this)
  }
}
