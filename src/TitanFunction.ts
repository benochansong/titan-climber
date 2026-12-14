import { patterns } from './BossPatterns'
const moves = new Map<string, string>(patterns.map((p) => [p[0], p[2]]))
import type { PartDamage } from './PartDamage'
import type { AttackId } from './TitanAIConfig'
export const arms = new Set<AttackId>([
  'LAST_GUARDIAN',
  'ARM_WHIP',
  'SWEEPING_HAND',
  'TITAN_FIST',
  'WALL_CRUSH',
])
const legs = new Set<AttackId>(['LEG_SHAKE', 'STONE_STOMP', 'EARTH_SHATTER'])
const energy = new Set<AttackId>(['EARTH_SHATTER', 'GRAPPLE_BREAKER'])
export class TitanFunction {
  disabled = new Set<string>()
  walk = 1
  turn = 1
  travel = 1
  recovery = 1
  shake = 1
  guard = 0
  knees = 0
  until = 0
  bend = 0
  side = 0
  power = true
  head = false
  chest = false
  limbs = [-1, 1].map(() => ({ leg: 0, arm: 0, knee: false, hand: 0, drop: 0 }))
  get posture() {
    return this.knees === 2
      ? 'KNEELING'
      : this.bend > 0.25
        ? 'HALF KNEEL'
        : this.walk < 0.94
          ? 'LIMPING'
          : 'UPRIGHT'
  }
  limb(side: number) {
    return this.limbs[side > 0 ? 1 : 0]
  }
  update(d: PartDamage, time: number) {
    this.disabled.clear()
    if (d.boss.model !== 'stone') for (const z of d.zones.values()) if (!z.durability) this.disabled.add(z.id)
    if (d.titan.creature) {
      this.walk = d.titan.creature.mobility
      this.recovery = 1 + (1 - this.walk) * 0.25
      return
    }
    const harm = (id: string) => [0, 0.08, 0.35, 0.7, 1][d.get(id).level]
    const prev = this.knees
    let feet = 0,
      legs = 0
    this.knees = 0
    for (const side of [-1, 1]) {
      const b = this.limb(side),
        h = (k: string) => harm((side === 1 ? 'R ' : 'L ') + k)
      const foot = Math.max(h('Foot') * 0.72, h('Ankle'))
      b.knee = h('Knee') === 1
      if (b.knee) {
        this.knees++
        this.side = side
      }
      b.leg = Math.max(h('Knee'), h('Patella'), foot * 0.66, h('Thigh') * 0.77, h('Calf') * 0.74)
      b.arm = Math.max(h('Joint'), h('Elbow'), h('Arm'), h('Shoulder') * 0.49, h('Forearm') * 0.65)
      b.hand = Math.max(h('Hand'), h('Wrist'))
      feet += foot
      legs += b.leg
    }
    if (this.knees > prev) this.until = time + 7
    const spine = Math.max(harm('Secondary'), harm('Spine')),
      balance = Math.max(harm('Pelvis'), harm('Abdomen'))
    this.power = harm('Primary') < 1
    this.head = d.open('Final')
    this.chest = d.open('Primary')
    this.guard = d.rules.guard
    this.walk = this.knees === 2 ? 0 : Math.max(0.22, 1 - 0.33 * legs - 0.16 * feet - 0.14 * balance)
    this.turn = Math.max(0.17, 1 - 0.2 * feet - 0.48 * spine - 0.08 * legs)
    this.travel = Math.max(0.3, 1 - 0.21 * feet - 0.28 * legs)
    this.shake = Math.max(0.3, 1 - 0.56 * spine - 0.18 * harm('Conduit') - 0.12 * balance)
    this.recovery = Math.min(
      2.3,
      1 + 0.37 * spine + 0.28 * balance + 0.1 * legs + 0.35 * harm('Primary') + 0.12 * harm('Frame'),
    )
  }
  step(dt: number, time: number) {
    const target = this.knees === 2 ? 1 : time < this.until ? 0.87 : this.knees ? 0.16 : 0
    this.bend += Math.max(-dt * 0.66, Math.min(dt * 0.76, target - this.bend))
    for (const b of this.limbs) b.drop += (b.arm - b.drop) * (1 - Math.exp(-3 * dt))
  }
  allowed(id: AttackId, s: number) {
    const side = s === 1 ? 'R ' : 'L '
    if ((id === 'PLASMA_BURST' || id === 'MISSILE_BARRAGE') && this.disabled.has(side + 'Forearm'))
      return false
    if (id === 'OVERHEAT_VENT' && this.disabled.has('Back')) return false
    if (id === 'LAVA_ERUPTION' && (this.disabled.has(side + 'Forearm') || this.disabled.has(side + 'Vent')))
      return false
    if (
      !this.power &&
      ['CORE_FLARE', 'REACTOR_OVERLOAD', 'FULL_BODY_ELECTRIFY', 'ENERGY_BEAM', 'GRAPPLE_JAMMER'].includes(id)
    )
      return false
    id = (moves.get(id) ?? id) as AttackId
    const b = this.limb(s)
    if (arms.has(id))
      return (
        b.arm < 1 &&
        ((id !== 'SWEEPING_HAND' && id !== 'LAST_GUARDIAN') || b.hand < 1) &&
        !(id === 'WALL_CRUSH' && this.knees === 2)
      )
    if (legs.has(id) && b.knee) return false
    if (!this.power && energy.has(id)) return false
    if (id === 'TITAN_SPIN' && (this.shake < 0.64 || this.knees === 2)) return false
    if (this.knees === 2 && ['KNEEL_AND_RISE', 'RAMPAGE_CHARGE', 'BACK_SLAM'].includes(id)) return false
    return true
  }
  force(id: AttackId, s: number) {
    const b = this.limb(s)
    if (arms.has(id)) return Math.max(0.25, 1 - b.arm * 0.56 - b.hand * 0.38)
    if (legs.has(id)) return 1 - b.leg * 0.62
    if (id === 'RAMPAGE_CHARGE') return this.travel
    return this.shake * (this.power ? 1 : 0.81)
  }
}
