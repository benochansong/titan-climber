import { Vector3 } from 'three'
import type { PlayerController } from './PlayerController'
import type { ClimbAnchor } from './ClimbAnchor'
import type { Controls } from './InputManager'
import { config } from './GameConfig'
import { grapple as g, assists } from './GrappleConfig'
import { RopePhysics } from './RopePhysics'
import { GrappleTargeting } from './GrappleTargeting'
import { AirCombo } from './AirCombo'

export class GrappleSystem {
  readonly aim = new GrappleTargeting()
  readonly rope = new RopePhysics()
  readonly combo = new AirCombo()
  readonly head = new Vector3()
  readonly launch = new Vector3()
  private direction = new Vector3()
  private temp = new Vector3()
  private before = new Vector3()
  private boostDir = new Vector3()
  private up = new Vector3(0, 1, 0)
  private travelled = 0
  private aimDelay = 0
  private buffered = 0
  private grabBuffer = 0
  private previous?: ClimbAnchor
  private chain = 0
  private slowUsed = false
  private slowCooldown = 0
  private overload = false
  private rescueHeight = 0
  private groundContact = false
  anchor?: ClimbAnchor
  projectile?: ClimbAnchor
  firing = false
  released = false
  cooldown = 0
  boostCD = 0
  boost = 0
  returnTime = 0
  flash = 0
  message = ''
  messageTime = 0
  emergency = false
  slow = 0
  allowSlow = true
  precision = false
  canGrab?: ClimbAnchor
  get connected() {
    return !!this.anchor
  }
  get motion() {
    if (this.boost > 0) return 'AIR_BOOSTING'
    if (!this.anchor) return this.released ? 'GRAPPLE_RELEASE' : 'AIRBORNE'
    if (this.rope.load >= 0.79) return 'GRAPPLE_OVERLOAD'
    if (this.emergency) return 'GRAPPLE_EMERGENCY'
    if (this.rope.rate < -0.05) return 'GRAPPLE_REELING'
    if (this.rope.rate > 0.05) return 'GRAPPLE_EXTENDING'
    return 'GRAPPLE_SWINGING'
  }
  get equipment() {
    if (this.firing) return this.flash > 0 ? 'GRAPPLE_FIRING' : 'GRAPPLE_PROJECTILE'
    if (this.anchor) return 'GRAPPLE_ATTACHED'
    if (this.messageTime > 0 && this.message === 'GRAPPLE FAILED') return 'GRAPPLE_FAILED'
    return this.precision ? 'GRAPPLE_AIMING' : 'READY'
  }
  constructor(private p: PlayerController) {}
  get tuning() {
    return assists[this.p.survival.difficulty]
  }
  get rescue() {
    return (
      !this.p.field?.wet &&
      !this.anchor &&
      this.p.height > 1.2 &&
      this.p.velocity.y < -3 &&
      !this.p.climb.active
    )
  }
  reset() {
    this.anchor = this.projectile = this.previous = this.canGrab = undefined
    this.firing = this.released = this.emergency = this.overload = this.groundContact = this.precision = false
    this.cooldown = this.boostCD = this.boost = this.flash = this.returnTime = this.messageTime = 0
    this.aimDelay =
      this.buffered =
      this.grabBuffer =
      this.chain =
      this.slow =
      this.slowCooldown =
      this.travelled =
        0
    this.jammed = false
    this.message = ''
    this.slowUsed = false
    this.rope.reset(g.min)
    this.aim.reset()
    this.combo.reset()
    this.head.setScalar(0)
  }
  private say(msg: string, time = 0.9) {
    this.message = msg
    this.messageTime = time
  }
  jammed = false
  get cost() {
    return this.p.survival.gear.energyCost((this.rescue ? g.rescue : g.shot) * this.tuning.cost, 'shot')
  }
  get reserve() {
    const s = this.p.survival
    return (
      this.rescue && (s.gear.has('m11') || s.gear.build.learned.rescue === 3) && !s.gear.timers.has('battery')
    )
  }
  get blocked() {
    if (this.jammed) return 'GRAPPLE JAMMER'
    if (this.cooldown || this.p.survival.bag.remaining) return 'WAIT'
    if (this.p.energy < this.cost && !this.reserve) return 'LOW ENERGY'
    return ''
  }
  private fire() {
    const p = this.p,
      s = p.survival
    const rescue = this.rescue,
      goal = this.aim.find(p, rescue, this.precision)
    const cost = this.cost
    const reserve = rescue && goal && s.energy < cost && this.reserve && s.gear.trigger('battery')
    if (!reserve && !s.spendEnergy(cost)) {
      this.say('LOW ENERGY')
      return
    }
    s.gearDelay = g.regenerationDelay
    this.emergency = rescue
    this.projectile = goal
    this.launch.copy(p.position).addScaledVector(this.up, 0.24)
    this.head.copy(this.launch)
    this.direction.copy(this.aim.direction)
    this.firing = true
    this.cooldown = g.cooldown * (1 - s.stats.cool / 100)
    this.flash = 0.095
    this.travelled = this.returnTime = 0
    this.say(rescue ? 'EMERGENCY GRAPPLE' : '', 0.38)
    s.events.emit('ON_GRAPPLE_FIRE')
    if (rescue) s.events.emit('ON_EMERGENCY_GRAPPLE')
  }
  private miss() {
    this.firing = false
    this.projectile = undefined
    this.emergency = false
    this.returnTime = 0.23
    this.say('GRAPPLE FAILED')
    this.p.survival.events.emit('ON_GRAPPLE_MISS')
  }
  private fly(dt: number) {
    const p = this.p,
      a = this.projectile
    if (a && (!a.active || !a.connectable)) {
      this.miss()
      return
    }
    const dir = a ? this.temp.subVectors(a.world, this.head) : this.direction
    const remain = a ? dir.length() : Infinity
    const step = Math.min(
      this.aim.range - this.travelled,
      g.projectile * (1 + p.survival.stats.launch / 100) * dt,
      remain,
    )
    this.before.copy(this.head)
    this.head.addScaledVector(dir.normalize(), step)
    this.travelled += step
    const contact = p.collision.obstruction(this.before, this.head, remain <= step ? 0.16 : 0.005)
    if (contact || this.head.distanceTo(p.position) > this.rope.maximum || this.head.y < 0) {
      if (contact) this.head.copy(contact.point)
      this.miss()
      return
    }
    if (a && remain <= step + 0.0001) {
      if (p.collision.obstruction(p.position, a.world, 0.16)) {
        this.miss()
        return
      }
      this.latch(a)
      return
    }
    if (this.travelled >= this.aim.range - 0.001) this.miss()
  }
  latch(a: ClimbAnchor) {
    if (!a.active || !a.connectable) return
    const p = this.p,
      s = p.survival
    if (p.climb.active) {
      const from = p.climb.current ?? p.climb.target
      if (from) p.velocity.copy(from.velocity).clampLength(0, 7)
      s.release()
    }
    p.climb.detach()
    this.firing = false
    this.projectile = undefined
    this.anchor = a
    this.head.copy(a.world)
    this.released = this.overload = false
    this.rope.reset(p.position.distanceTo(a.world), this.emergency || p.velocity.y < -6)
    this.rescueHeight = p.height
    this.groundContact = p.height < 0.05
    if (!this.emergency && this.groundContact) p.velocity.y = Math.max(p.velocity.y, 3.4)
    s.bag.cancel()
    this.say('GRAPPLE ATTACHED')
    s.events.emit('ON_GRAPPLE_HIT')
    s.events.emit('ON_GRAPPLE_ATTACH')
    s.events.emit('GRAPPLE_ATTACH')
    if (this.chain > 0 && this.previous && this.previous.part !== a.part) {
      this.combo.award(6, a.id)
      this.say('CHAIN GRAPPLE')
      s.events.emit('ON_CHAIN_GRAPPLE')
    } else this.combo.award(0, a.id)
    this.previous = a
    this.chain = 0
  }
  release(jump = false, broken = false) {
    const p = this.p,
      s = p.survival
    if (!this.anchor) return
    const a = this.anchor
    if (!broken && p.velocity.length() > 16 && s.gear.has('storm') && s.gear.trigger('storm', 8))
      p.velocity.multiplyScalar(1.16).clampLength(0, g.maxSpeed)
    if (jump) {
      if (p.velocity.length() > 7) this.combo.award(1, a.id)
      p.velocity.y += Math.min(4, 1.8 + p.velocity.length() * 0.11)
      p.velocity.clampLength(0, g.maxSpeed)
    }
    this.anchor = this.canGrab = undefined
    this.emergency = false
    this.released = true
    this.chain = g.chainTime
    this.returnTime = 0.24
    s.release()
    s.events.emit('GRAPPLE_RELEASE')
    s.events.emit('ON_GRAPPLE_RELEASE')
    if (broken) {
      s.events.emit('ON_ROPE_BREAK')
      this.say('ROPE RELEASED')
    } else this.messageTime = 0
    p.fsm.enter('GRAPPLE_RELEASE')
  }
  private nearby() {
    const p = this.p
    const a = p.climb.nearest(p.position, g.reattach)
    if (!a || (!a.rest && p.grip.value <= g.catchCost) || p.velocity.distanceTo(a.velocity) > g.catchSpeed)
      return
    if (
      this.temp.subVectors(p.position, a.world).dot(a.normal) < 0.04 ||
      p.collision.obstruction(p.position, a.world, 0.17)
    )
      return
    return a
  }
  private confirmRescue() {
    const p = this.p
    if (!this.emergency) return
    this.emergency = false
    if (!this.groundContact && p.height > 1 && this.rescueHeight > 2) {
      this.say('RESCUE SUCCESS', 1.24)
      this.combo.award(4, this.anchor!.id)
      p.survival.events.emit('ON_RESCUE_SUCCESS')
    }
  }
  private catch(a: ClimbAnchor) {
    const p = this.p,
      s = p.survival
    const rescued = this.emergency && !this.groundContact
    this.confirmRescue()
    if (this.previous?.part !== a.part) this.combo.award(3, a.id)
    if (p.velocity.length() > 7) this.combo.award(7, a.id)
    this.release()
    this.released = false
    this.boost = this.grabBuffer = 0
    if (this.firing) this.miss()
    if (!a.rest) s.adjustGrip(-g.catchCost * (1 - Math.min(0.5, s.stats.rescue * 0.1)))
    s.balance = Math.max(
      24,
      s.balance - p.velocity.distanceTo(a.velocity) * 0.64 * (1 - (rescued ? s.stats.rescue * 0.08 : 0)),
    )
    p.velocity.setScalar(0)
    p.climb.attach(a, p.position)
    p.fsm.enter('CLIMB_REATTACHING')
    s.events.emit('ON_CLIMB_REATTACH')
    this.canGrab = undefined
    this.say(rescued ? 'RESCUE SUCCESS' : 'PERFECT LANDING')
  }
  private boostStep(dt: number, i: Controls, yaw: number) {
    const p = this.p,
      s = p.survival
    if (i.boost && this.boostCD <= 0 && p.height > 0.06 && !p.climb.active && !p.climb.leap) {
      if (!s.spendEnergy(s.gear.energyCost(g.boostCost * this.tuning.cost, 'boost'))) this.say('LOW ENERGY')
      else {
        this.boost = g.boostTime
        this.boostCD = g.boostCooldown
        this.boostDir
          .set(i.x, 0.24, -(i.y || (!i.x ? 1 : 0)))
          .normalize()
          .applyAxisAngle(this.up, yaw)
        if (p.field && !p.field.wet) this.boostDir.addScaledVector(p.field.gravity.up, 0.38).normalize()
        s.gearDelay = g.regenerationDelay
        s.events.emit('ON_AIR_BOOST')
        this.combo.award(5, this.previous?.id ?? 'air')
        this.say('AIR BOOST', 0.48)
        if (!this.connected) this.released = true
      }
    }
    if (this.boost > 0) {
      p.velocity.addScaledVector(this.boostDir, g.boostAcceleration * Math.min(dt, this.boost))
      this.boost = Math.max(0, this.boost - dt)
    }
  }
  private swing(dt: number, i: Controls, yaw: number) {
    const p = this.p,
      s = p.survival,
      a = this.anchor!,
      r = this.rope
    if (!a.active || !a.connectable) {
      s.events.emit('ON_ANCHOR_DESTROYED')
      this.release(false, true)
      return
    }
    this.head.copy(a.world)
    const hit = p.collision.obstruction(p.position, a.world, 0.19)
    if (hit) {
      r.bend.copy(hit.point)
      r.blocked += dt
      if (r.blocked > g.blockedTime) {
        this.release(false, true)
        return
      }
    } else r.blocked = 0
    const tension = r.load
    r.reel(dt, i, p, s.gear.energyCost(this.tuning.cost))
    const impact = r.integrate(dt, p, a, i, yaw, this.tuning.strength * (1 + s.stats.tension / 100))
    if (r.load > 0.79) {
      if (!this.overload) s.events.emit('ON_ROPE_OVERLOAD')
      this.overload = true
      if (s.spendEnergy(dt * 2 * this.tuning.cost)) r.critical = Math.max(0, r.critical - dt * 0.2)
    } else this.overload = false
    if (tension < 0.59 && r.load >= 0.59) s.events.emit('ROPE_TAUT')
    if (p.height < 0.02) this.groundContact = true
    if (r.taut && p.velocity.y > -5) this.confirmRescue()
    if (p.velocity.length() > 14 && r.taut) this.combo.award(2, a.id)
    if (impact > 22 || r.critical > g.overloadTime || p.position.distanceTo(a.world) > r.length + 0.72)
      this.release(false, true)
  }
  private coast(dt: number, i: Controls, yaw: number) {
    const p = this.p,
      s = p.survival,
      v = p.velocity
    const input = this.temp.set(i.x, 0, -i.y).normalize().applyAxisAngle(this.up, yaw)
    v.multiplyScalar(Math.exp(-g.drag * dt)).addScaledVector(
      input,
      g.thrust * (1 + s.stats.air / 100) * 0.66 * dt,
    )
    if (p.field) p.field.accelerate(v, dt)
    else v.y -= this.rope.gravity * dt
    v.clampLength(0, g.maxSpeed)
    if (v.y < 0) s.falling(dt, -v.y)
    const impact = p.collision.sweep(p.position, v, dt)
    if (impact > config.health.safeSpeed) s.impact(impact, false)
    p.position.addScaledVector(v, dt)
    p.collision.constrain(p.position)
    if (p.position.y <= config.player.height / 2) {
      p.position.y = config.player.height / 2
      s.impact(Math.max(0, -v.y), true)
      v.y = 0
      this.released = false
      this.boost = 0
      p.fsm.enter('LANDING')
    }
  }
  update(dt: number, i: Controls, yaw: number) {
    const p = this.p,
      s = p.survival
    this.precision = i.aim
    this.combo.tick(
      dt,
      s.score,
      p.climb.resting === true || (!this.anchor && !p.fsm.airborne && !p.climb.active && !p.climb.leap),
    )
    this.cooldown = Math.max(0, this.cooldown - dt)
    this.boostCD = Math.max(0, this.boostCD - dt)
    this.returnTime = Math.max(0, this.returnTime - dt)
    this.flash = Math.max(0, this.flash - dt)
    this.messageTime = Math.max(0, this.messageTime - dt)
    this.chain -= dt
    this.aimDelay -= dt
    this.slowCooldown -= dt
    this.slow = Math.max(0, this.slow - dt / g.slow)
    if (p.climb.active || p.height < 0.05) this.slowUsed = false
    if (
      this.allowSlow &&
      this.rescue &&
      p.velocity.y < -7 &&
      p.height > 5 &&
      !this.slowUsed &&
      this.slowCooldown <= 0
    ) {
      this.slow = g.slowTime
      this.slowUsed = true
      this.slowCooldown = 4
    }
    if (!this.anchor && !this.firing && this.aimDelay <= 0) {
      this.aim.find(p, this.rescue, i.aim)
      this.aimDelay = 0.045
    }
    this.buffered = i.fire ? g.buffer : this.buffered - dt
    this.grabBuffer = i.grab ? g.buffer : this.grabBuffer - dt
    if (this.anchor && (i.fire || i.jump)) {
      this.release(i.jump)
      this.buffered = 0
    } else if (
      !this.jammed &&
      this.buffered > 0 &&
      this.cooldown <= 0 &&
      !this.firing &&
      !this.anchor &&
      !s.bag.remaining
    ) {
      this.fire()
      this.buffered = 0
    }
    if (this.firing) this.fly(dt)
    if (this.connected && this.p.survival.gearDelay < 0.25) this.p.survival.gearDelay = 0.25
    this.boostStep(dt, i, yaw)
    if (!this.anchor && p.field && (p.field.wet || !this.boost)) {
      this.released = false
      return false
    }
    if (!this.anchor && !this.released) return false
    this.canGrab = this.nearby()
    if (
      this.canGrab &&
      this.grabBuffer > 0 &&
      (!p.field || this.canGrab !== this.previous || !this.anchor || this.canGrab === this.anchor)
    ) {
      this.catch(this.canGrab)
      return true
    }
    if (this.anchor) this.swing(dt, i, yaw)
    else this.coast(dt, i, yaw)
    if (this.anchor || this.released) p.fsm.enter(this.motion)
    return true
  }
}
