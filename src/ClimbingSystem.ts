import { Vector3 } from 'three'
import { ClimbAnchor } from './ClimbAnchor'
import { config } from './GameConfig'
import { Controls } from './InputManager'
import { LimbContactSystem } from './LimbContactSystem'
import type { State } from './PlayerStateMachine'

const c = config.climb
export class ClimbingSystem {
  current?: ClimbAnchor
  target?: ClimbAnchor
  normal = new Vector3(0, 0, 1)
  limbs = new LimbContactSystem()
  private start = new Vector3()
  private delta = new Vector3()
  private buffer = 0
  private bx = 0
  private by = 0
  private returning = false
  private steps = 1
  private flight = 0
  private duration = 0
  private launch = new Vector3()
  private end = new Vector3()
  private catchBuffer = 0
  moveX = 0
  moveY = 0
  progress = 0
  idle = 0
  travelled = 0
  state: State = 'CLIMB_IDLE'
  leap?: ClimbAnchor
  constructor(readonly anchors: ClimbAnchor[]) {}
  nearest(p: Vector3, reach: number = c.reach) {
    let best: ClimbAnchor | undefined,
      dist = reach * reach
    for (const a of this.anchors) {
      if (!a.active || Math.abs(p.y - a.world.y) > reach) continue
      const d = this.delta.subVectors(p, a.world)
      if (d.lengthSq() < dist && d.dot(a.normal) > -0.14) {
        best = a
        dist = d.lengthSq()
      }
    }
    return best
  }
  attach(a: ClimbAnchor, p: Vector3, retain = false) {
    if (!a.active) return
    this.detach(retain)
    this.target = a
    this.retained = retain
    this.start.copy(p).addScaledVector(a.normal, -c.offset)
    this.normal.copy(a.normal)
    this.state = 'ATTACHING'
  }
  get active() {
    return !!(this.current || this.target)
  }
  get resting() {
    return this.current?.rest && !this.target && this.idle > 0.3
  }
  private retained = false
  detach(retain = false) {
    this.retained = false
    this.current = this.target = this.leap = undefined
    this.progress = this.buffer = this.idle = this.flight = this.catchBuffer = this.moveX = this.moveY = 0
    this.returning = false
    if (retain) {
      for (const k of this.limbs.contacts)
        if (!k.anchor?.active) {
          k.planted = false
          k.anchor = undefined
          k.part = undefined
        }
    } else this.limbs.clear()
  }
  choose(a: ClimbAnchor, x: number, y: number, jump = false, yaw = 0) {
    let score = 0.2,
      best: ClimbAnchor | undefined
    if (!x && !y) return
    if (!x && !jump) {
      const next = y > 0 ? a.forward : a.back
      if (next && a.reachable(next)) return next
      if (a.forward || a.back) return
    }
    // Tangent is continuous around the back. Camera alignment weights lateral intent without flipping it.
    const side = 0.83 + 0.17 * Math.abs(a.tangent.x * Math.cos(yaw) - a.tangent.z * Math.sin(yaw))
    for (const b of a.neighbors) {
      if (!a.reachable(b, jump)) continue
      const d = this.delta.subVectors(b.world, a.world)
      const dx = d.dot(a.tangent),
        dy = d.y
      if ((!x && Math.sign(dy) !== y) || (!y && Math.sign(dx) !== x)) continue
      if ((!x && Math.abs(dy) < 0.6) || (!y && Math.abs(dx) < 0.4)) continue
      let k = (dx * x * side + dy * y) / Math.max(0.01, Math.hypot(dx, dy))
      if (a.route === b.route) k += 0.09
      if (!x && Math.abs(dy) > 1) k += 0.14
      if (jump && a.jumps.has(b)) k += 0.42
      if (k > score) {
        score = k
        best = b
      }
    }
    return best
  }
  startLeap(i: Controls, p: Vector3, yaw: number) {
    const a = this.current
    if (!a || this.target || (!i.x && !i.y)) return false
    const b = this.choose(a, i.x, i.y, true, yaw)
    if (!b || b.velocity.length() > 9) return false
    this.detach()
    this.leap = b
    this.launch.copy(p)
    this.end.copy(b.world).addScaledVector(b.normal, c.offset).addScaledVector(b.velocity, 0.18)
    this.duration = 0.38 + 0.059 * p.distanceTo(this.end)
    return true
  }
  fly(dt: number, i: Controls, p: Vector3, v: Vector3) {
    const b = this.leap!
    this.flight += dt
    const t = Math.min(1, this.flight / this.duration)
    if (i.grab && t > 0.43) this.catchBuffer = 0.21
    this.catchBuffer -= dt
    // Ballistic arc with limited correction for target motion.
    const d = this.delta
      .copy(b.world)
      .addScaledVector(b.normal, c.offset)
      .sub(this.end)
      .clampLength(0, dt * 3)
    this.end.add(d)
    v.copy(p)
    p.lerpVectors(this.launch, this.end, t).addScaledVector(this.normal, 0.54 * Math.sin(Math.PI * t))
    p.y += 0.5 * config.player.gravity * this.duration ** 2 * t * (1 - t)
    v.subVectors(p, v)
      .multiplyScalar(1 / dt)
      .clampLength(0, 14)
    if (
      this.catchBuffer > 0 &&
      t > 0.69 &&
      b.active &&
      b.velocity.length() < 10 &&
      p.distanceTo(b.world) < c.grabRadius
    ) {
      this.attach(b, p)
      v.setScalar(0)
    } else if (t >= 1) {
      this.leap = undefined
      v.addScaledVector(this.normal, 4)
      v.y = Math.min(v.y, -1)
    }
  }
  update(dt: number, input: Controls, p: Vector3, yaw = 0, scale = 1, rapid = input.run) {
    this.travelled = 0
    const a = this.current
    if (scale > 0 && (input.x || input.y)) {
      this.bx = input.x
      this.by = input.y
      this.buffer = 0.13
    } else this.buffer -= dt
    if (scale > 0 && !this.target && a && this.buffer > 0) {
      this.target = this.choose(a, this.bx, this.by, false, yaw)
      if (this.target) {
        this.moveX = this.bx
        this.moveY = this.by
        this.buffer = 0
        this.steps = Math.ceil(a.world.distanceTo(this.target.world) / 0.56)
      }
    }
    const b = this.target
    if (b) {
      this.idle = 0
      const origin = a?.world ?? this.start
      const len = origin.distanceTo(b.world)
      if (a && !a.reachable(b)) {
        this.returning = true
        this.buffer = 0
      }
      const speed = a
        ? (rapid ? c.rush : c.speed) *
          b.profile.speed *
          scale *
          (a.route === 'C' ? 1.24 : a.route === 'D' ? 1.32 : 1)
        : c.attach
      const last = this.progress
      const t = (this.progress = Math.max(
        0,
        Math.min(1, this.progress + ((dt * speed) / Math.max(0.35, len)) * (this.returning ? -1 : 1)),
      ))
      if (a) this.travelled = Math.abs(last - t) * len
      this.normal
        .copy(a?.normal ?? b.normal)
        .lerp(b.normal, t)
        .normalize()
      const arc = a ? 0.19 + 0.67 * (1 - a.normal.dot(b.normal)) + (a.rest || b.rest ? 0.29 : 0) : 0
      p.lerpVectors(origin, b.world, t).addScaledVector(this.normal, c.offset + arc * Math.sin(Math.PI * t))
      this.state = !a
        ? 'ATTACHING'
        : this.returning
          ? 'RECOVERING'
          : a.part !== b.part
            ? 'CLIMB_TRANSITION'
            : this.moveY > 0
              ? 'CLIMB_UP'
              : this.moveY < 0
                ? 'CLIMB_DOWN'
                : this.moveX > 0
                  ? 'CLIMB_RIGHT'
                  : 'CLIMB_LEFT'
      if (t === 1 || (this.returning && t === 0)) {
        this.current = this.returning ? a : b
        this.target = undefined
        this.progress = 0
        this.returning = false
      }
    } else if (a) {
      this.idle += dt
      this.normal.copy(a.normal)
      p.copy(a.world).addScaledVector(this.normal, c.offset)
      this.state = this.resting
        ? 'RESTING'
        : a.kind === 'OVERHANG'
          ? 'OVERHANG'
          : this.idle < 0.27
            ? 'CLIMB_IDLE'
            : 'HANGING'
    }
    if (this.retained && !this.current) {
      for (const k of this.limbs.contacts)
        if (k.planted && k.part) k.point.copy(k.local).applyMatrix4(k.part.matrixWorld)
      return
    }
    this.retained = false
    this.limbs.update(this.current, this.target, this.progress, this.steps, this.state)
  }
}
