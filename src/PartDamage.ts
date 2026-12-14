import { stone, devices } from './BossConfig'
import { Matrix4, Vector3, Box3, MathUtils } from 'three'
import { TitanBodyPart } from './TitanBodyPart'
import type { TitanController } from './TitanController'
import type { CollisionSystem } from './CollisionSystem'
import { weapons, type Strike } from './CombatConfig'
import { Zone, locate, gates, tuning } from './Structure'
import type { Difficulty } from './SurvivalConfig'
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
  panel?: string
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
export class PartDamage {
  zones = new Map<string, Zone>()
  private recent = new Map<number, Set<string>>()
  boss = stone
  blocked = new Set<string>()
  rules = tuning.NORMAL
  onHit?: (z: Zone, hit: Hit, prev: number, h: Impact) => void
  constructor(
    readonly titan: TitanController,
    readonly collision: CollisionSystem,
  ) {
    for (const p of titan.parts) {
      const name = p.name,
        side = name.slice(0, 2)
      const extra =
        name === 'Chest'
          ? [
              'Chest Lower',
              'Chest Upper',
              'Chest L',
              'Chest R',
              'Back',
              'Spine',
              'Secondary',
              'Primary',
              'Frame',
              'Conduit',
            ]
          : name === 'Head'
            ? ['Final']
            : name.endsWith('Ankle')
              ? [side + 'Foot']
              : name.endsWith('Forearm')
                ? [side + 'Elbow', side + 'Wrist']
                : name.endsWith('Knee')
                  ? [side + 'Patella']
                  : name.endsWith('Shoulder')
                    ? [side + 'Joint']
                    : []
      for (const id of [name, ...extra]) {
        const z = new Zone(id, p)
        this.zones.set(id, z)
        if (z.plate) this.collision.register(z.plate)
      }
    }
    for (const [child, parents] of Object.entries(gates))
      this.get(child).center.copy(this.get(parents.at(-1)!).center)
    this.get('Primary').center.set(0, 3.1, 3.55)
    this.get('Final').center.set(0, 3.12, 2.74)
    this.get('Spine').center.set(0, 1, -2.8)
  }
  get(id: string) {
    return this.zones.get(id)!
  }
  reset(level: Difficulty = 'NORMAL') {
    this.rules = tuning[level]
    this.recent.clear()
    this.blocked.clear()
    for (const z of this.zones.values()) {
      z.reset(this.rules)
      z.titanId = this.boss.id
      const hp = this.boss.hp[z.type]
      if (hp) z.max = z.durability = Math.round(hp * this.rules.hp)
    }
  }
  open(id: string): boolean {
    if (this.titan.creature) return this.titan.creature.open(id)
    if (this.boss !== stone) {
      if (id === 'Chest') return devices.every((n) => this.get(n).detached)
      if (id === 'Primary') return this.open('Chest') && this.get('Chest').detached
      if (id === 'Head') return this.get('Primary').detached
    }
    return !gates[id] || gates[id].every((k) => this.get(k).detached)
  }
  zone(h: Impact) {
    if (
      this.titan.creature?.ocean &&
      h.part.name === 'Head' &&
      h.local.distanceToSquared(this.get('Head').center) > 12
    )
      return this.get('Neck')
    if (this.titan.creature) return this.get(h.panel ?? this.titan.creature.layer(h.part.name))
    const l = h.local,
      id =
        h.panel ??
        (this.boss.model === 'magma' && h.part.name.endsWith('Shoulder') && l.z < 0 && l.y > 1.1
          ? h.part.name.slice(0, 2) + 'Vent'
          : locate(h.part.name, l)),
      z = this.get(id)
    // A contact saved before detachment (e.g. planted charge) cannot migrate through a plate.
    if (h.panel || !z.detached) return z
    const near = (k: string, r: number) => {
      const c = this.get(k).center
      return Math.sign(l.z) === Math.sign(c.z) && Math.hypot(c.x - l.x, c.y - l.y) <= r * this.rules.precision
    }
    const side = id.slice(0, 2)
    if (id === 'Chest' && near('Primary', 2.04) && this.open('Primary')) return this.get('Primary')
    if (id === 'Head' && near('Final', 1.28) && this.open('Final')) return this.get('Final')
    if (id === 'Back')
      return this.get(near('Secondary', 1.55) && !this.get('Secondary').detached ? 'Secondary' : 'Spine')
    if (id === 'Chest Lower') return this.get('Frame')
    if (id === 'Chest Upper') return this.get('Conduit')
    if (id.endsWith('Shoulder') && near(side + 'Joint', 1.82)) return this.get(side + 'Joint')
    if (id.endsWith('Knee') && near(side + 'Patella', 1.36)) return this.get(side + 'Patella')
    return z
  }
  surface(h: Impact, _opening: boolean): Surface {
    const z = this.zone(h)
    if (z.id === 'Final') return 'HEAD_CORE'
    if (this.boss !== stone && devices.includes(z.id)) return 'ENERGY_CONDUIT'
    if (z.core) return 'EXPOSED_CORE'
    if (z.id === 'Conduit') return 'ENERGY_CONDUIT'
    if (z.level > 0) return 'CRACKED_SURFACE'
    if (z.joint) return 'JOINT'
    if (['Chest', 'Head', 'Back'].includes(z.id)) return 'ARMORED_CORE'
    return z.armor ? 'ARMOR' : 'STONE'
  }
  cast(origin: Vector3, dir: Vector3, range: number, strike?: Strike) {
    const end = tmp.copy(dir).multiplyScalar(range).add(origin)
    const hit = this.collision.obstruction(origin, end, 0)
    if (!hit) return
    if (strike) hit.object.userData.landmark?.strike(strike, dir)
    const part = hit.object.parent
    if (!(part instanceof TitanBodyPart) || !hit.face) return null
    return {
      part,
      panel: hit.object.userData.zone as string | undefined,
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
    for (const z of this.zones.values()) {
      if (!z.plate || z.detached) continue
      const dir = z.center.clone().applyMatrix4(z.part.matrixWorld).sub(origin)
      if (dir.length() > radius + 2.5) continue
      const h = this.cast(origin, dir.normalize(), radius)
      if (h?.panel === z.id) out.push(h)
    }
    return out
  }
  private bonus(z: Zone, s: Strike) {
    if (this.boss === stone) return 1
    if (z.customHP) {
      if (s.weapon === 'HAMMER' || s.weapon === 'BOMB') return z.armor || z.joint ? 1.85 : 1
      if (s.weapon === 'PISTOL') return z.joint || s.technique !== 'GROUND' ? 1.65 : 1
      if (s.weapon === 'BLADE' && (z.core || z.level)) return 1.65
      if (s.weapon === 'RIFLE' && s.technique !== 'GROUND') return 1.55
    }
    const table = this.boss.efficiency
    if (s.weapon === 'RIFLE' && (z.core || devices.includes(z.id))) return table.RIFLE
    if (s.weapon === 'PISTOL' && (devices.includes(z.id) || z.type === 'Forearm')) return table.PISTOL
    if (s.weapon === 'BOMB' && z.plate) return table.BOMB
    if (s.weapon === 'HAMMER' && z.plate) return table.HAMMER
    if (s.weapon === 'SPEAR') return s.technique === 'THUNDER_DIVE' ? table.SPEAR : 1.3
    if (s.weapon === 'BLADE' && (z.level || this.boss.model === 'magma')) return table.BLADE
    return 1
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
    if (
      this.blocked.has(z.id) ||
      !z.attackable ||
      z.durability <= 0 ||
      !this.open(z.id) ||
      !Number.isFinite(s.base * s.penetration) ||
      s.base <= 0 ||
      s.penetration <= 0
    )
      return
    if ((z.id === 'Final' || z.id === 'Primary') && s.technique === 'GROUND') return
    let seen = this.recent.get(s.serial)
    if (!seen) {
      if (this.recent.size >= 96) this.recent.delete(this.recent.keys().next().value!)
      this.recent.set(s.serial, (seen = new Set()))
    }
    if (
      seen.has(z.id) ||
      (seen.size && !s.burst && s.weapon !== 'BOMB' && !(s.weapon === 'HAMMER' && s.charged))
    )
      return
    const surface = this.surface(h, opening)
    const weak = surfaces[surface]
    const w = weapons.find((w) => w.id === s.weapon)
    const old = h.part.surface.userData.previousWorld
    const rel = velocity.clone()
    if (old && dt > 0) rel.addScaledVector(tmp.copy(h.local).applyMatrix4(old).sub(h.point), 1 / dt)
    const angle = MathUtils.clamp(-dir.dot(h.normal), 0, 1)
    const relative = Math.max(0, Math.min(rel.dot(dir), -rel.dot(h.normal))) * Math.sqrt(angle)
    const a = s.build?.stats
    const raw = momentum(relative, w?.momentum ?? 0)
    const k = Math.min(3, raw > 1 ? raw * (1 + (a?.momentum ?? 0) / 100) : raw)
    const crit = !!(a?.critical && weak > 1 && Math.random() * 100 < a.critical)
    const extra = a
      ? (s.charged ? a.charge : 0) +
        (s.counter > 1 ? a.counter : 0) +
        (weak > 1 ? a.weak : 0) +
        (crit ? a.critDamage : 0) +
        (z.core ? a.core : 0) +
        (s.stage === 3 ? a.combo : 0) +
        (s.technique === 'CLIMB_ATTACK' ? a.climbHit : 0) +
        (['METEOR_HAMMER', 'THUNDER_DIVE'].includes(s.technique) ? a.dive : 0)
      : 0
    const structure = a
      ? a.part +
        (z.joint ? a.joint : 0) +
        (z.armor || z.level ? a.shell : 0) +
        (relative >= 16 && k > 1 && s.build?.active.includes('reaper') ? 20 : 0)
      : 0
    const penetration = s.penetration * (1 + structure / 100)
    const precision = s.weapon === 'RIFLE' ? (s.aim ? 1.15 : 1) * (weak > 1 ? 1.5 : 1) : 1
    const multiplier =
      s.combo *
      weak *
      k *
      s.counter *
      (1 + extra / 100) *
      (s.boost ? 1.35 + (a?.drive ?? 0) / 100 : 1) *
      precision *
      (opening && (z.core || z.plate) ? 1.25 : 1) *
      ((z.level || z.core) && s.weapon === 'BLADE' ? 1.25 : z.level && s.weapon === 'SPEAR' ? 1.18 : 1) *
      this.bonus(z, s) *
      z.factor *
      (z.modifiers[s.weapon] ?? 1) *
      (1 - z.defense) *
      s.scale *
      falloff
    if (!Number.isFinite(multiplier) || multiplier <= 0) return
    const damage = Math.max(1, Math.round(s.base * Math.min(12, multiplier)))
    if (
      !Number.isSafeInteger(damage) ||
      !Number.isFinite(damage * penetration) ||
      penetration <= 0 ||
      !Number.isFinite(relative) ||
      !Number.isFinite(z.damage + damage)
    )
      return
    seen.add(z.id)
    const prev = z.level,
      before = z.durability
    z.damage += damage
    z.durability = Math.max(0, before - damage * penetration)
    z.lastSurface = surface
    z.exposed = weak > 1
    const threshold = prev !== z.level
    const hit: Hit = {
      ...s,
      penetration,
      crit,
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
      impulse: damage * penetration,
      threshold,
      remaining: z.durability,
    }
    this.onHit?.(z, hit, prev, h)
    return hit
  }
}
