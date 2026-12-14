import { grapple } from './GrappleConfig'
import { Group, Vector3 } from 'three'
import type { TitanBodyPart } from './TitanBodyPart'
import { config } from './GameConfig'

export type Kind =
  'NORMAL' | 'HANDHOLD' | 'FOOTHOLD' | 'REST' | 'UNSTABLE' | 'OVERHANG' | 'JUMP' | 'JOINT' | 'WEAKPOINT'
export type Route = 'A' | 'B' | 'C' | 'D' | 'E'
export const surfaces = {
  stable: { cost: 1, speed: 1, stability: 1 },
  smooth: { cost: 1.7, speed: 0.82, stability: 0.69 },
  broken: { cost: 1.5, speed: 1, stability: 0.5 },
  overhang: { cost: 1.3, speed: 0.88, stability: 0.42 },
  joint: { cost: 1.1, speed: 0.97, stability: 0.74 },
  flat: { cost: 1, speed: 1, stability: 1 },
}
export type Surface = keyof typeof surfaces
const up = new Vector3(0, 1, 0)
export class ClimbAnchor {
  readonly neighbors = new Set<ClimbAnchor>()
  readonly jumps = new Set<ClimbAnchor>()
  readonly world = new Vector3()
  readonly normal = new Vector3()
  readonly tangent = new Vector3()
  readonly velocity = new Vector3()
  readonly acceleration = new Vector3()
  readonly previous = new Vector3()
  readonly holds: Vector3[]
  markers: import('three').Object3D[] = []
  forward?: ClimbAnchor
  back?: ClimbAnchor
  traction = 1
  terrain = ''
  inactivePower = false
  damage = 0
  owner = ''
  active = true
  connectable = true
  emergency = true
  get maxTension() {
    return (1 - this.damage * 0.1) * grapple.maxForce * (0.67 + 0.33 * this.profile.stability)
  }
  canJump = true
  maxDistance: number = config.climb.stepLimit
  get rest() {
    return this.kind === 'REST'
  }
  get risk() {
    return this.profile.stability < 0.72
  }
  get destructible() {
    return !!this.owner || this.surface === 'broken'
  }
  get profile() {
    if (this.traction !== 1)
      return {
        speed: Math.min(1.25, 0.45 + 0.55 * this.traction),
        cost: 1.6 - 0.62 * this.traction,
        stability: this.traction,
      }
    if (this.terrain === 'METAL ARMOR') return { cost: 1.1, speed: 0.96, stability: 0.85 }
    if (this.terrain === 'EXPOSED FRAME') return { cost: 0.75, speed: 1.18, stability: 1 }
    if (this.terrain === 'MAGNETIC ANCHOR') return { cost: 0.9, speed: 1.1, stability: 1.4 }
    return this.damage >= 2 ? surfaces.broken : surfaces[this.surface]
  }
  get difficulty() {
    return 'ABCDE'.indexOf(this.route) + 1
  }
  constructor(
    readonly id: string,
    readonly part: TitanBodyPart | Group,
    readonly local: Vector3,
    readonly localNormal: Vector3,
    readonly route: Route,
    readonly kind: Kind,
    readonly surface: Surface,
    readonly titanId = 'guardian',
  ) {
    const side = up.clone().cross(localNormal).normalize()
    this.holds = [0, 1, 2, 3].map((i) => {
      const p = local.clone().addScaledVector(side, (i % 2 ? 1 : -1) * (i < 2 ? 0.34 : 0.23))
      p.y += i < 2 ? 0.72 : this.rest ? -0.88 : -0.54
      if (this.rest && i >= 2) p.addScaledVector(localNormal, config.climb.offset)
      if (this.destructible) p.y += i % 2 ? 0.105 : -0.09
      return p
    })
    this.refresh()
  }
  refresh(dt = 0) {
    this.previous.copy(this.world)
    this.world.copy(this.local).applyMatrix4(this.part.matrixWorld)
    this.normal.copy(this.localNormal).transformDirection(this.part.matrixWorld)
    this.tangent.crossVectors(up, this.normal).normalize()
    this.acceleration.copy(this.velocity).negate()
    this.velocity.subVectors(this.world, this.previous).multiplyScalar(dt > 0 ? 1 / dt : 0)
    this.acceleration.add(this.velocity).multiplyScalar(dt > 0 ? 1 / dt : 0)
  }
  connect(other: ClimbAnchor, jump = false) {
    this.neighbors.add(other)
    other.neighbors.add(this)
    if (jump) {
      this.jumps.add(other)
      other.jumps.add(this)
    }
  }
  reachable(b: ClimbAnchor, jump = false) {
    return (
      this.active &&
      b.active &&
      this.normal.dot(b.normal) > -0.3 &&
      (jump ? this.canJump : !this.jumps.has(b)) &&
      this.world.distanceToSquared(b.world) <
        (jump ? config.climb.leap : Math.min(this.maxDistance, b.maxDistance)) ** 2
    )
  }
}
