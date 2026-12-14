import { Matrix4, Vector3, Box3, MathUtils } from 'three'
import { TitanBodyPart } from './TitanBodyPart'
import type { TitanController } from './TitanController'
import type { CollisionSystem } from './CollisionSystem'
import { weapons, type Equipment, type Strike } from './CombatConfig'
const surfaces = {
  STONE: 1,
  ARMOR: 0.5,
  ARMORED_CORE: 0.5,
  CRACKED_SURFACE: 1.25,
  JOINT: 1.5,
  ENERGY_CONDUIT: 1.5,
  EXPOSED_CORE: 2,
  HEAD_CORE: 2.5,
}
export type Surface = keyof typeof surfaces
export type Impact = {
  part: TitanBodyPart
  point: Vector3
  local: Vector3
  localNormal: Vector3
  normal: Vector3
  distance: number
}
export type Hit = Strike & {
  titanId: string
  partId: string
  point: Vector3
  direction: Vector3
  surface: Surface
  exposed: boolean
  weak: number
  relative: number
  momentum: number
  damage: number
  impulse: number
  threshold: boolean
  remaining: number
}
const tmp = new Vector3(),
  inv = new Matrix4(),
  bounds = new Box3()
export function momentum(speed: number, weight: number) {
  if (!Number.isFinite(speed)) return 1
  const k = speed >= 40 ? 3 : speed >= 30 ? 2.5 : speed >= 20 ? 2 : speed >= 10 ? 1.5 : speed >= 5 ? 1.2 : 1
  return MathUtils.clamp(1 + (k - 1) * weight, 1, 3)
}
class Zone {
  titanId = 'guardian'
  damage = 0
  durability = 1000
  attackable = true
  defense = 0
  factor = 1
  lastSurface: Surface = 'STONE'
  exposed = false
  readonly modifiers: Partial<Record<Equipment, number>> = {}
  constructor(
    readonly id: string,
    readonly part: TitanBodyPart,
  ) {
    if (/Chest|Shoulder|Pelvis/.test(id)) {
      this.defense = 0.12
      this.modifiers.HAMMER = 1.22
    }
    if (/Knee|Elbow/.test(id)) this.modifiers.HAMMER = 1.25
    if (id === 'Head') this.factor = 1.12
  }
}
export class PartDamage {
  readonly zones = new Map<string, Zone>()
  private recent = new Map<number, Set<string>>()
  constructor(
    readonly titan: TitanController,
    readonly collision: CollisionSystem,
  ) {
    for (const part of titan.parts) {
      const name = part.name
      this.zones.set(name, new Zone(name, part))
      if (name === 'Chest') this.zones.set('Spine', new Zone('Spine', part))
      if (name.endsWith('Forearm') || name.endsWith('Ankle')) {
        const sub = name.slice(0, 2) + (name.endsWith('Ankle') ? 'Foot' : 'Elbow')
        this.zones.set(sub, new Zone(sub, part))
      }
    }
  }
  reset() {
    this.recent.clear()
    for (const z of this.zones.values()) {
      z.damage = 0
      z.durability = 1000
      z.lastSurface = 'STONE'
      z.exposed = false
      z.attackable = true
    }
  }
  zone(h: Impact) {
    let name = h.part.name
    if (name === 'Chest' && h.local.z < -1) name = 'Spine'
    if (name.endsWith('Forearm') && h.local.y > -0.9) name = name.slice(0, 2) + 'Elbow'
    if (name.endsWith('Ankle') && h.local.z > 1.85) name = name.slice(0, 2) + 'Foot'
    return this.zones.get(name)!
  }
  surface(h: Impact, opening: boolean): Surface {
    const id = this.zone(h).id,
      l = h.local
    for (const core of this.titan.weakPoints) {
      if (core.parent !== h.part) continue
      const radius = core.userData.size / 5
      if (
        Math.sign(l.z) !== Math.sign(core.position.z) ||
        Math.hypot(l.x - core.position.x, l.y - core.position.y) > radius + 0.13
      )
        continue
      if (id === 'Head') return opening ? 'HEAD_CORE' : 'ARMORED_CORE'
      if (id === 'Chest' || id === 'Spine') return opening ? 'EXPOSED_CORE' : 'ARMORED_CORE'
      return id.endsWith('Knee') ? 'JOINT' : 'ENERGY_CONDUIT'
    }
    if (/Elbow|Knee|Neck|Ankle/.test(id)) return 'JOINT'
    if (/Chest|Shoulder|Pelvis|Head|Forearm/.test(id)) return 'ARMOR'
    if (Math.abs(Math.sin(l.x * 1.9 + l.y * 0.6)) < 0.16) return 'CRACKED_SURFACE'
    return 'STONE'
  }
  cast(origin: Vector3, dir: Vector3, range: number) {
    const end = tmp.copy(dir).multiplyScalar(range).add(origin)
    const hit = this.collision.obstruction(origin, end, 0)
    if (!hit) return
    const part = hit.object.parent
    if (!(part instanceof TitanBodyPart) || !hit.face) return null
    return {
      part,
      point: hit.point,
      local: hit.point.clone().applyMatrix4(inv.copy(part.matrixWorld).invert()),
      localNormal: hit.face.normal.clone(),
      normal: hit.face.normal.clone().transformDirection(part.matrixWorld),
      distance: hit.distance,
    }
  }
  // Sample visible surfaces near an area hit. Only the first visible surface on each ray qualifies.
  nearby(origin: Vector3, radius: number) {
    const out: Impact[] = []
    for (const part of this.titan.parts) {
      bounds.copy(part.surface.geometry.boundingBox!).applyMatrix4(part.matrixWorld)
      if (bounds.distanceToPoint(origin) > radius) continue
      const dir = bounds
        .clampPoint(origin, new Vector3())
        .lerp(bounds.getCenter(tmp), 0.04)
        .sub(origin)
        .normalize()
      const hit = this.cast(origin, dir, radius)
      if (hit && hit.part === part) out.push(hit)
    }
    return out
  }
  resolve(
    s: Strike,
    h: Impact,
    dir: Vector3,
    velocity: Vector3,
    dt: number,
    opening: boolean,
    falloff = 1,
  ): Hit | undefined {
    const z = this.zone(h)
    if (!z.attackable || z.durability <= 0) return
    let seen = this.recent.get(s.serial)
    if (!seen) {
      if (this.recent.size >= 96) this.recent.delete(this.recent.keys().next().value!)
      this.recent.set(s.serial, (seen = new Set()))
    }
    if (seen.has(z.id) || (seen.size && s.weapon !== 'BOMB' && !(s.weapon === 'HAMMER' && s.charged))) return
    seen.add(z.id)
    const surface = this.surface(h, opening)
    const weak = surfaces[surface]
    const w = weapons.find((w) => w.id === s.weapon)
    const old = h.part.surface.userData.previousWorld
    const rel = velocity.clone()
    if (old && dt > 0) rel.addScaledVector(tmp.copy(h.local).applyMatrix4(old).sub(h.point), 1 / dt)
    const angle = MathUtils.clamp(-dir.dot(h.normal), 0, 1)
    const relative = Math.max(0, Math.min(rel.dot(dir), -rel.dot(h.normal))) * Math.sqrt(angle)
    const k = momentum(relative, w?.momentum ?? 0)
    const precision = s.weapon === 'RIFLE' ? (s.aim ? 1.15 : 1) * (weak > 1 ? 1.5 : 1) : 1
    const multiplier =
      s.combo *
      weak *
      k *
      s.counter *
      (s.boost ? 1.35 : 1) *
      precision *
      z.factor *
      (z.modifiers[s.weapon] ?? 1) *
      (1 - z.defense) *
      s.scale *
      falloff
    if (!Number.isFinite(multiplier) || multiplier <= 0) return
    const damage = Math.max(1, Math.round(s.base * Math.min(12, multiplier)))
    const before = z.durability
    z.damage += damage
    z.durability = Math.max(0, before - damage * s.penetration)
    z.lastSurface = surface
    z.exposed = weak > 1
    const threshold = [750, 500, 250, 0].some((n) => before > n && z.durability <= n)
    return {
      ...s,
      titanId: z.titanId,
      partId: z.id,
      point: h.point.clone(),
      direction: dir.clone(),
      surface,
      exposed: z.exposed,
      weak,
      relative,
      momentum: k,
      damage,
      impulse: damage * s.penetration,
      threshold,
      remaining: z.durability,
    }
  }
}
