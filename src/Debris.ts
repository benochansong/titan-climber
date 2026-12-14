import { Group, Mesh, MeshBasicMaterial, RingGeometry, Vector3, Quaternion, Box3 } from 'three'
import type { TitanAIController } from './TitanAIController'
import type { Zone } from './Structure'
import { config } from './GameConfig'
const local = new Vector3(),
  inverse = new Quaternion(),
  box = new Box3(),
  axis = new Vector3()
const ring = new RingGeometry(0.91, 1, 32)
const warning = new MeshBasicMaterial({ color: 0xff6b38, transparent: true, opacity: 0.81 })
export class Fragment {
  readonly mesh: Mesh
  readonly marker = new Mesh(ring, warning)
  readonly v = new Vector3()
  readonly spin = new Vector3()
  readonly half = new Vector3()
  readonly large: boolean
  readonly mass: number
  age = 0
  active = false
  landed = false
  hit = false
  constructor(
    readonly z: Zone,
    root: Group,
    ai: TitanAIController,
  ) {
    this.mesh = z.plate!.clone()
    this.half.copy(z.dimensions).multiplyScalar(0.5)
    this.large = z.dimensions.x * z.dimensions.y > 7
    this.mass = z.dimensions.x * z.dimensions.y * z.dimensions.z * 45
    this.marker.rotation.x = -Math.PI / 2
    this.marker.scale.setScalar(this.half.x)
    root.add(this.mesh, this.marker)
    ai.player.collision.register(this.mesh, true)
    this.clear()
  }
  clear() {
    this.mesh.visible = this.marker.visible = this.active = false
    this.mesh.layers.disable(0)
  }
  start(direction: Vector3, impulse: number) {
    this.age = 0
    this.active = this.mesh.visible = this.marker.visible = true
    this.landed = this.hit = false
    const { part, plate } = this.z,
      m = this.mesh
    plate!.matrixWorld.decompose(m.position, m.quaternion, m.scale)
    m.updateMatrixWorld(true)
    const n = axis.set(0, 0, Math.sign(this.z.center.z)).applyQuaternion(m.quaternion)
    const k = Math.min(4, impulse / this.mass)
    this.v
      .copy(part.motion.velocity)
      .add(local.copy(part.motion.angularVelocity).cross(localOffset(m, part.motion.position)))
      .clampLength(0, 16)
    this.v.addScaledVector(n, 3 + k).addScaledVector(direction, k * 0.45)
    this.spin
      .copy(part.motion.angularVelocity)
      .clampLength(0, 4)
      .add(axis.set(0.74 + k * 0.4, 0.3, 0.25).applyQuaternion(m.quaternion))
  }
  step(dt: number, ai: TitanAIController, land: (p: Vector3) => void) {
    const m = this.mesh,
      p = m.position,
      v = this.v
    this.age += dt
    if (this.age > 9) {
      this.clear()
      return
    }
    if (this.age > 8) {
      m.scale.setScalar(9 - this.age)
      m.layers.disable(0)
      m.updateMatrixWorld(true)
    }
    if (this.landed) return
    v.y -= dt * config.player.gravity
    p.addScaledVector(v, dt)
    m.rotateOnWorldAxis(axis.copy(this.spin).normalize(), this.spin.length() * dt)
    const time =
      (Math.sqrt(v.y * v.y + 2 * config.player.gravity * Math.max(0, p.y)) + v.y) / config.player.gravity
    this.marker.position.copy(p).addScaledVector(v, time).setY(0.09)
    const player = ai.player
    // Resolve contact in the panel's rotating local frame. Warning circles never deal damage.
    local.copy(player.position).sub(p).applyQuaternion(inverse.copy(m.quaternion).invert()).divide(m.scale)
    if (
      !this.hit &&
      this.age > 0.13 &&
      v.y < -2 &&
      axis
        .copy(local)

        .clamp(localOffsetVector.copy(this.half).negate(), this.half)
        .distanceTo(local) < config.player.radius
    ) {
      this.hit = true
      player.survival.damage((this.large ? 23 : 10) * player.survival.rules.damage, 'ENVIRONMENT_DAMAGE')
    }
    m.updateMatrixWorld(true)
    const bounds = box.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld)
    let floor = 0
    for (const o of ai.terrain.objects) {
      if (!o.group.visible || !bounds.intersectsBox(o.bounds)) continue
      if (bounds.min.y > o.bounds.max.y - 0.55) floor = o.bounds.max.y
      else {
        const n = axis.copy(p).sub(o.pos).setY(0).normalize()
        if (v.dot(n) < 0) v.addScaledVector(n, -1.4 * v.dot(n))
        p.addScaledVector(n, dt * 2)
      }
    }
    if (bounds.min.y <= floor && v.y <= 0) {
      p.y += floor - bounds.min.y
      this.landed = true
      this.marker.visible = false
      m.updateMatrixWorld(true)
      if (this.large) m.layers.enable(0)
      land(p)
    }
  }
}
const localOffsetVector = new Vector3()
function localOffset(m: Mesh, p: Vector3) {
  return localOffsetVector.copy(m.position).sub(p)
}
export class Debris {
  root = new Group()
  enabled = true
  reserved?: (large: boolean) => number
  pool = new Map<string, Fragment>()
  onLand?: (p: Vector3) => void
  constructor(
    readonly ai: TitanAIController,
    zones: Iterable<Zone>,
  ) {
    for (const z of zones) if (z.plate) this.pool.set(z.id, new Fragment(z, this.root, ai))
  }
  reset() {
    for (const f of this.pool.values()) f.clear()
  }
  spawn(z: Zone, d: Vector3, impulse: number) {
    const f = this.pool.get(z.id)
    if (!f || !this.enabled) return
    this.reserve(f.large, (this.reserved?.(f.large) ?? 0) + 1)
    f.start(d, impulse)
    return f
  }
  reserve(large: boolean, n: number) {
    const live = [...this.pool.values()]
      .filter((k) => k.large === large && k.active)
      .sort((a, b) => b.age - a.age)
    while (live.length + n > (large ? 20 : 40) && live.length) live.shift()!.clear()
  }
  step(dt: number) {
    for (const f of this.pool.values()) if (f.active) f.step(dt, this.ai, this.onLand ?? noop)
  }
}
function noop() {}
