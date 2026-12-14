import { MathUtils, Vector3 } from 'three'
import type { TitanAIController, Action } from './TitanAIController'
import { lower, up } from './TitanPerception'
import type { TitanBodyPart } from './TitanBodyPart'
const d = new Vector3(),
  start = new Vector3(),
  offset = new Vector3(),
  spot = new Vector3()
export class TitanHitboxes {
  radius = 0
  ground = new Vector3()
  danger = new Vector3()
  zone = 0
  readonly rocks = Array.from({ length: 7 }, () => ({ point: new Vector3(), visible: false }))
  readonly spheres = Array.from({ length: 18 }, () => ({ point: new Vector3(), radius: 0 }))
  count = 0
  private last = new Vector3()
  private previous = 0
  private valid = false
  reset() {
    this.radius = this.count = this.zone = this.previous = 0
    this.valid = false
    for (const r of this.rocks) r.visible = false
  }
  // Sweep relative motion, including a fast player crossing a moving palm.
  private sphere(part: TitanBodyPart, y: number, z: number, radius: number, p: Vector3) {
    const h = this.spheres[this.count++]
    h.radius = radius
    h.point.set(0, y, z).applyMatrix4(part.matrixWorld)
    start
      .set(0, y, z)
      .applyMatrix4(part.surface.userData.previousWorld)
      .sub(this.valid ? this.last : p)
    d.subVectors(h.point, p).sub(start)
    const t = MathUtils.clamp(-start.dot(d) / Math.max(1e-9, d.lengthSq()), 0, 1)
    return start.addScaledVector(d, t).lengthSq() <= (radius + 0.37) ** 2
  }
  private hazard(x: Action, p: Vector3) {
    const time = -x.remaining
    if (x.a.motion === 'COLLAPSING_TITAN') {
      let hit = false
      for (const [i, r] of this.rocks.entries()) {
        const age = time - i * 0.06
        r.visible = age >= 0 && age < 1.36
        if (!r.visible) continue
        r.point.copy(x.aim)
        r.point.x += Math.cos(i * 2.4) * Math.sqrt(i)
        r.point.z += Math.sin(i * 2.4) * Math.sqrt(i)
        r.point.y += 8 - age * age * 14
        if (p.distanceToSquared(r.point) < 1.22 ** 2) hit = true
      }
      return hit
    }
    if (x.a.id !== 'EARTH_SHATTER' && !x.choice.plan) return false
    const n = x.choice.plan?.wall.normal
    this.danger.copy(this.ground)
    if (n) this.danger.addScaledVector(n, -1.3)
    else this.danger.addScaledVector(d.set(0, 0, 5).applyAxisAngle(up, x.yaw), 1)
    this.zone = n ? 2.3 : 3.2
    let contact = false
    for (let i = 0; i < this.rocks.length; i++) {
      const rock = this.rocks[i],
        age = time - i * 0.064
      const y = (n ? 5 : 10) - age * age * 13
      rock.visible = age >= 0 && y > 0
      if (!rock.visible) continue
      rock.point.copy(this.danger)
      rock.point.x += Math.sin(i * 2.4) * Math.sqrt(i)
      rock.point.z += Math.cos(i * 2.4) * Math.sqrt(i)
      rock.point.y = y
      if (p.distanceToSquared(rock.point) < 0.85 ** 2) contact = true
    }
    return contact || (time > 0.7 && p.y < 1.28 && offset.copy(p).setY(0).distanceTo(this.danger) < this.zone)
  }
  private contact(ai: TitanAIController, x: Action, part: TitanBodyPart) {
    const p = ai.player.position,
      b = ai.titan.sides[x.choice.side === 1 ? 1 : 0],
      a = x.a,
      v = x.activeTime
    if (a.effect !== 'impact') return false
    let touch = false
    if (a.motion === 'ARM_WHIP' && x.progress > 0.13 && x.progress < 0.91) {
      for (const segment of [b.arm, b.fore, b.hand])
        for (const y of segment === b.hand ? [-1, -2.1] : [-0.65, -2.3, -4]) {
          if (this.sphere(segment, y, 0, a.radius, p)) touch = true
        }
    }
    if (
      (a.motion === 'TITAN_FIST' && Math.abs(x.remaining) < 0.2) ||
      ((a.motion === 'SWEEPING_HAND' || a.motion === 'LAST_GUARDIAN') &&
        x.progress > 0.13 &&
        x.progress < 0.88)
    ) {
      touch = this.sphere(b.hand, -1.55, 0.43, a.radius, p)
    }
    if (a.motion === 'RAMPAGE_CHARGE' && v > 0.08 && x.remaining > -0.09 && !ai.player.climb.active) {
      for (const side of ai.titan.sides) {
        for (const j of [side.foot, side.knee, side.thigh]) {
          if (this.sphere(j, j === side.foot ? 0 : -1, j === side.foot ? 1.5 : 0, 2.3, p)) touch = true
        }
      }
      for (const j of [ai.titan.pelvis, ai.titan.torso, ai.titan.chest]) {
        if (this.sphere(j, 1, 0, a.radius, p)) touch = true
      }
    }
    if (!x.struck) return touch
    if (a.motion === 'CORE_SURGE' && -x.remaining < 0.22)
      touch = this.sphere(ai.titan.head, 3.12, 2.74, a.radius, p)
    if (a.kind === 'quake') {
      const prev = this.radius
      this.radius = Math.min(a.radius, -x.remaining * a.speed!)
      const range = offset.copy(p).setY(0).distanceTo(this.ground)
      const front = prev < a.radius && range >= prev - 0.36 && range <= this.radius + 0.36 && p.y < 1.37
      const stomp = a.id !== 'FINAL_ROAR' && -x.remaining < 0.12 && this.sphere(part, -0.15, 1.1, 2, p)
      if (front || stomp) touch = true
    }
    if (x.choice.plan && -x.remaining < 0.32) {
      const wall = x.choice.plan.wall
      const contact = wall.bounds.clampPoint(p, spot).distanceTo(p) <= wall.danger
      const aligned = offset.subVectors(p, ai.position).dot(wall.normal) > 2
      const across = Math.abs(offset.x * wall.normal.z - offset.z * wall.normal.x)
      if (contact && aligned && across < 6.1 && p.y < wall.bounds.max.y * wall.group.scale.y) touch = true
    }
    return this.hazard(x, p) || touch
  }
  private impulse(ai: TitanAIController, x: Action, direct: boolean) {
    const p = ai.player,
      a = p.climb.current ?? p.climb.target,
      w = ai.titan.wave,
      id = x.a.motion
    if (!a || !x.a.shock || w.impulse) return
    if (
      !direct &&
      ['LAST_GUARDIAN', 'CORE_SURGE', 'COLLAPSING_TITAN', 'SWEEPING_HAND', 'ARM_WHIP', 'TITAN_FIST'].includes(
        id,
      )
    )
      return
    const name = a.part.name
    const side = name.startsWith('L ') ? -1 : name.startsWith('R ') ? 1 : 0
    let scale = 1
    if (id === 'LEG_SHAKE' && (!lower.test(name) || side !== x.choice.side)) scale = 0.12
    if (id === 'HEAD_THRASH' && !/Head|Neck/.test(name)) scale = 0.13
    if (id === 'STONE_STOMP' && (!lower.test(name) || side !== x.choice.side)) scale = 0.62
    if (x.choice.plan && !direct) scale = 0.23
    const k =
      ai.selector.pressure.shock *
      ai.power *
      scale *
      (0.84 + 0.36 * Math.min(1, a.acceleration.length() / 85))
    w.impulse = {
      id: x.a.id,
      serial: x.serial,
      time: ai.time,
      position: a.world.clone(),
      direction: a.acceleration.clone().normalize().negate(),
      part: name,
      relative: p.position.clone().sub(a.world),
      contacts: p.climb.limbs.count,
      balance: p.survival.balance,
      gripBefore: p.grip.value,
      held: p.survival.resistance.held,
      force: x.a.shock * k,
      grip: x.a.grip * k,
    }
    w.until = 0
    ai.emit('ON_SHAKE_IMPULSE')
  }
  step(ai: TitanAIController, dt: number) {
    const x = ai.action,
      p = ai.player,
      t = ai.titan,
      w = t.wave
    this.count = 0
    p.hook.rope.transfer = x?.active ? x.a.tension : 0
    w.combat = true
    w.precision = ai.rules.precision
    if (!x || x.done) {
      this.reset()
      w.impulse = undefined
      w.until = Infinity
      return
    }
    if (this.previous !== x.serial) {
      this.reset()
      w.id = this.previous = x.serial
      w.impulse = undefined
    }
    w.until = w.impulse ? w.until - dt : x.remaining > 0 ? x.remaining : Infinity
    const b = t.sides[x.choice.side === 1 ? 1 : 0]
    const part = t.parts.find((j) => j.name === x.choice.joint) ?? t.torso
    x.center.copy(part.motion.position)
    if (x.a.joint === 'Hand' || x.a.motion === 'ARM_WHIP')
      x.center.set(0, -1.55, 0.43).applyMatrix4(b.hand.matrixWorld)
    if (x.a.travel) {
      for (const o of ai.terrain.objects)
        if (o.destructible && o.group.visible && o.bounds.distanceToPoint(ai.position) < 5.25) {
          ai.terrain.damage(o)
          x.center.copy(o.pos)
          ai.emit('ON_ENVIRONMENT_IMPACT')
        }
    }
    if (x.active) {
      const strike = !x.struck && x.remaining <= 0
      if (strike) {
        x.struck = true
        this.ground.copy(x.center).setY(0)
        if (x.choice.plan) {
          const wall = x.choice.plan.wall
          wall.bounds.clampPoint(ai.position, this.ground)
          x.center.copy(this.ground).setY(Math.min(wall.bounds.max.y, x.aim.y))
          ai.terrain.damage(wall)
          ai.emit('ON_ENVIRONMENT_IMPACT')
        }
        if (x.a.kind === 'quake') ai.emit('ON_SHOCKWAVE_CREATED')
        ai.emit('ON_ATTACK_IMPACT')
      }
      const hit = this.contact(ai, x, part)
      if (hit && !x.hit) {
        x.hit = true
        ai.recentImpact = ai.time
        ai.pressure = Math.min(100, ai.pressure + 22)
        p.survival.damage(
          x.a.damage *
            ai.selector.pressure.damage *
            Math.min(
              1.65,
              p.survival.rules.damage * (t.variant === 'iron' ? 1.15 : t.variant === 'magma' ? 1.25 : 1),
            ) *
            ai.power,
          x.choice.plan ? 'CRUSH_DAMAGE' : 'TITAN_ATTACK_DAMAGE',
        )
        if (!p.climb.active) {
          const push = d
            .subVectors(p.position, x.a.kind === 'quake' ? this.ground : x.center)
            .setY(0)
            .normalize()
          p.velocity.addScaledVector(push, Math.min(9, x.a.shock * 0.18 * ai.power))
        }
      }
      if (strike || hit) this.impulse(ai, x, hit)
    }
    this.last.copy(p.position)
    this.valid = true
  }
}
