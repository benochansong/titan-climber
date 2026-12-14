import { Mesh, Vector3 } from 'three'
import { Sculpt, bronze, gold, dark, type XYZ } from './art'
import type { TitanBodyPart } from './TitanBodyPart'
import type { Surface } from './PartDamage'
import type { Equipment } from './CombatConfig'
import type { ClimbAnchor } from './ClimbAnchor'

export const tuning = {
  NOVICE: { hp: 0.75, armor: 0, warning: 2.5, precision: 1.15, guard: 0.65 },
  NORMAL: { hp: 1, armor: 0, warning: 1.65, precision: 1, guard: 1 },
  VETERAN: { hp: 1.25, armor: 0.06, warning: 1.3, precision: 0.92, guard: 1.2 },
  NIGHTMARE: { hp: 1.5, armor: 0.1, warning: 1.05, precision: 0.84, guard: 1.4 },
}
export const scanner = { range: 35, duration: 5, cooldown: 12, cost: 5 }
export const stages = ['INTACT', 'CRACKED', 'DAMAGED', 'CRITICAL', 'DESTROYED'] as const
export const integrity: Record<string, number> = {
  Ankle: 180,
  Foot: 180,
  Calf: 250,
  Knee: 220,
  Thigh: 350,
  Pelvis: 400,
  Abdomen: 350,
  Spine: 450,
  Hand: 180,
  Wrist: 180,
  Forearm: 280,
  Vent: 400,
  Elbow: 250,
  Arm: 350,
  Shoulder: 400,
  Neck: 300,
  Chest: 210,
  'Chest Lower': 120,
  'Chest Upper': 90,
  'Chest L': 90,
  'Chest R': 90,
  Head: 450,
  Back: 300,
  Frame: 200,
  Conduit: 150,
  Primary: 500,
  Secondary: 260,
  Final: 700,
  Joint: 160,
  Patella: 120,
}
export const gates: Record<string, string[]> = {
  Primary: ['Chest', 'Chest Lower'],
  Final: ['Primary', 'Head'],
  Secondary: ['Back'],
  Spine: ['Back'],
  Frame: ['Chest Lower'],
  Conduit: ['Chest Upper'],
  ...Object.fromEntries(
    ['L ', 'R '].flatMap((s) => [
      [s + 'Joint', [s + 'Shoulder']],
      [s + 'Patella', [s + 'Knee']],
    ]),
  ),
}
export const chains: Record<string, string[]> = {
  A: ['Ankle', 'Knee'],
  B: ['Shoulder', 'Joint'],
  C: ['Back', 'Secondary'],
  D: [...gates.Primary, 'Primary'],
  E: [...gates.Final, 'Final'],
}
// Local plate centres and dimensions. The original relief remains the inner collider.
export const plates: Record<string, [XYZ, XYZ]> = {
  Chest: [
    [0, 3.04, 3.54],
    [3.82, 2.8, 0.32],
  ],
  'Chest Lower': [
    [0, 0.9, 3.1],
    [3.8, 1.4, 0.36],
  ],
  'Chest Upper': [
    [0, 5.3, 3.32],
    [3.8, 1.6, 0.36],
  ],
  'Chest L': [
    [-3.49, 3.32, 3.24],
    [3, 4.6, 0.38],
  ],
  'Chest R': [
    [3.49, 3.32, 3.24],
    [3, 4.6, 0.38],
  ],
  Back: [
    [0, 3, -3.18],
    [4.2, 4.45, 0.34],
  ],
  Head: [
    [0, 2.5, 2.62],
    [3.35, 2.24, 0.32],
  ],
  Shoulder: [
    [0.8, 1.14, 3.06],
    [3.38, 2.98, 0.44],
  ],
  Knee: [
    [0, -0.36, 2.69],
    [2.63, 2.04, 0.35],
  ],
  Pelvis: [
    [0, 0, 2.43],
    [3.08, 1.98, 0.31],
  ],
  Abdomen: [
    [0, 1.6, 2.21],
    [2.79, 2.5, 0.32],
  ],
  Forearm: [
    [0.48, -2.48, 2.47],
    [2.34, 2.9, 0.3],
  ],
}
export function locate(name: string, l: Vector3) {
  const prefix = name.slice(0, 2)
  if (name === 'Chest')
    return l.z < -1
      ? 'Back'
      : l.x < -1.94
        ? 'Chest L'
        : l.x > 1.94
          ? 'Chest R'
          : l.y < 1.62
            ? 'Chest Lower'
            : l.y > 4.47
              ? 'Chest Upper'
              : 'Chest'
  if (name.endsWith('Forearm')) return l.y > -0.9 ? prefix + 'Elbow' : l.y < -3.98 ? prefix + 'Wrist' : name
  if (name.endsWith('Ankle') && l.z > 1.85) return prefix + 'Foot'
  return name
}
// The jaw, rear holds and lateral bridges are fixed to stone, outside the panel footprint.
export function anchorOwner(a: ClimbAnchor) {
  const id = locate(a.part.name, a.local),
    plate = plates[id.replace(/^[LR] /, '')]
  if (!plate) return id
  const [center, size] = plate,
    p = a.local,
    x = center[0] * (id.startsWith('L ') ? -1 : 1)
  if (
    Math.sign(p.z) !== Math.sign(center[2]) ||
    Math.abs(p.x - x) > size[0] * 0.5 + 0.31 ||
    Math.abs(p.y - center[1]) > size[1] * 0.5 + 0.36
  )
    return 'fixed ' + a.part.name
  return id
}
export class Zone {
  titanId = 'guardian'
  damage = 0
  durability = 0
  max = 0
  attackable = true
  factor = 1
  lastSurface: Surface = 'STONE'
  exposed = false
  discovered = false
  delay = 0
  detached = false
  lastPoint = new Vector3()
  anchors: ClimbAnchor[] = []
  supports: ClimbAnchor[] = []
  replacements: ClimbAnchor[] = []
  readonly modifiers: Partial<Record<Equipment, number>> = {}
  readonly type: string
  readonly plate?: Mesh
  readonly center = new Vector3()
  readonly dimensions = new Vector3()
  readonly layer: string
  readonly parent: string
  private resistance = 0
  get fraction() {
    return this.durability / this.max
  }
  get level() {
    return this.fraction > 0.75
      ? 0
      : this.fraction > 0.5
        ? 1
        : this.fraction > 0.25
          ? 2
          : this.durability > 0
            ? 3
            : 4
  }
  get stage() {
    return stages[this.level]
  }
  get defense() {
    return this.resistance * (1 - 0.2 * this.level)
  }
  get armor() {
    return !!this.plate || (!!this.customHP && /Armor|Chest|Head|Back/.test(this.id))
  }
  get joint() {
    if (this.customHP) return /Leg\d|Tail|Wing|Pincer|Joint|Arm-?1|Knee|Ankle/.test(this.id)
    return /Knee|Elbow|Wrist|Ankle|Neck|Joint|Patella/.test(this.type)
  }
  get core() {
    if (this.customHP)
      return /Primary|Final|Port|Starboard|Legacy|Node|Seal|Organ|Stinger|Spine/.test(this.id)
    return /Primary|Final|Secondary|Joint|Patella/.test(this.type)
  }
  constructor(
    readonly id: string,
    readonly part: TitanBodyPart,
    readonly customHP?: number,
  ) {
    this.type = id.replace(/^[LR] /, '')
    this.parent = gates[id]?.[0] ?? part.parent?.name ?? ''
    const spec = customHP ? undefined : plates[this.type]
    const face = this.type
    this.layer =
      spec || this.armor
        ? 'OUTER ARMOR'
        : this.core
          ? 'CORE'
          : this.type === 'Conduit'
            ? 'ENERGY CONDUIT'
            : 'INNER STRUCTURE'
    if (!customHP) part.surface.geometry.boundingBox!.getCenter(this.center)
    if (spec) {
      const [pos, [w, h, d]] = spec
      this.center.set(...pos)
      if (id.startsWith('L ')) this.center.x *= -1
      this.dimensions.set(w, h, d)
      const a = new Sculpt(),
        f = Math.sign(pos[2]),
        z = f * d * 0.5,
        r = Math.min(w, h) * 0.27
      const left = id.startsWith('L ') || id.endsWith(' L'),
        side = left ? -1 : 1
      const relief = face === 'Chest' || face === 'Head' || face === 'Shoulder'
      const rim = face === 'Head' ? 0x384052 : face === 'Shoulder' ? 0x748387 : 0x535f66
      a.box(dark, [0, 0, 0], [w, h, d * 0.88])
      a.stone(rim, [0, 0, z * 0.43], [w, h, d * 0.63], [0, 0, 0], 0.018)
      for (const s of [-1, 1]) {
        a.box(bronze, [s * w * 0.43, 0, z], [0.11, h * 0.69, 0.06])
        a.box(gold, [0, s * h * 0.42, z], [w * 0.62, 0.046, 0.04])
      }
      if (face === 'Head') {
        for (const s of [-1, 1]) {
          const tilt: XYZ = [0, 0, s * 0.23]
          a.box(dark, [s * 0.79, -0.28, z], [1.49, 0.57, 0.06], tilt)
          a.box(gold, [s * 0.82, -0.25, z + 0.055], [1.18, 0.19, 0.038], tilt, true)
          a.box(0xffffb6, [s * 0.71, -0.27, z + 0.078], [0.79, 0.074, 0.02], tilt, true)
          a.box(0x778186, [s * 0.88, 0.18, z], [1.56, 0.41, 0.11], tilt)
        }
        a.box(bronze, [0, 0.17, z + 0.052], [0.33, 1.89, 0.08])
        a.box(gold, [0, 0.49, z + 0.1], [0.3, 0.3, 0.02], [0, 0, Math.PI / 4], true)
      } else if (face === 'Chest R' || face === 'Chest L' || face === 'Forearm') {
        for (let k = -1; k <= 1; k++) {
          const rot: XYZ = [0, 0, side * 0.43]
          a.box(dark, [0, k * h * 0.21, z], [w * 0.86, h * 0.13, 0.073], rot)
          a.box(bronze, [0, k * h * 0.21, z + 0.04], [w * 0.82, h * 0.05, 0.03], rot)
          a.box(gold, [0, k * h * 0.21, z + 0.06], [w * 0.53, 0.042, 0.016], rot, k === 0)
        }
      } else {
        if (relief) {
          a.ring(bronze, [0, 0, z], r * 1.21, 0.082, false, 12)
          a.ring(gold, [0, 0, z + 0.046], r * 1.18, 0.026, true, 12)
          for (let j = 0; j < 12; j++) {
            const angle = (Math.PI * j) / 6
            a.box(
              gold,
              [-Math.sin(angle) * r * 1.35, Math.cos(angle) * r * 1.35, z + 0.03],
              [0.047, 0.155, 0.032],
              [0, 0, angle],
              true,
            )
          }
        }
        const rot: XYZ = [0, 0, Math.PI / 4]
        a.box(bronze, [0, 0, z], [r * 1.43, r * 1.43, 0.06], rot)
        a.box(dark, [0, 0, z + f * 0.034], [r * 1.18, r * 1.18, 0.055], rot)
        a.box(gold, [0, 0, z + f * 0.071], [r * 0.57, r * 0.57, 0.035], rot, true)
        if (face === 'Knee' || face === 'Chest Lower') {
          for (const s of [-1, 1])
            a.box(gold, [s * w * 0.26, 0, z + 0.048], [w * 0.14, 0.05, 0.035], [0, 0, s * 0.24], true)
        }
      }
      const offset = part.children.length
      const m = (this.plate = a.bake(part))
      for (const detail of part.children.slice(offset)) if (detail !== m) m.add(detail)
      m.position.copy(this.center)
      m.name = 'Plate ' + id
      m.userData.zone = id
      m.updateMatrixWorld(true)
      this.modifiers.HAMMER = 1.22
    }
    if (this.joint) this.modifiers.HAMMER = 1.25
    this.reset(tuning.NORMAL)
  }
  reset(rule: typeof tuning.NORMAL) {
    this.max = this.durability = Math.round((this.customHP ?? integrity[this.type]) * rule.hp)
    this.resistance = (this.plate ? 0.12 : this.joint ? 0.04 : 0) + (this.plate ? rule.armor : 0)
    this.damage = this.delay = 0
    this.attackable = true
    this.lastSurface = 'STONE'
    this.exposed = this.discovered = this.detached = false
    if (this.plate) {
      this.plate.visible = true
      this.plate.layers.enable(0)
    }
  }
  detach() {
    this.delay = 0
    this.detached = true
    if (this.plate) {
      this.plate.visible = false
      this.plate.layers.disable(0)
    }
  }
}
