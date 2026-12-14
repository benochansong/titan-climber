import { pose } from './TitanMotion'
import type { TitanAIController } from './TitanAIController'
import { ShakePattern } from './ShakePattern'
import * as T from 'three'
import { bronze, dark, glow, gold, hot, randomSource, Sculpt, type XYZ } from './art'
import { config } from './GameConfig'
import { TitanBodyPart as Part } from './TitanBodyPart'
import { buildRoutes } from './ClimbRouteManager'
import { ClimbAnchor } from './ClimbAnchor'

const basalt = 0x414b51,
  stone = 0x687479,
  edge = 0x88908b,
  shade = 0x303940
function rune(a: Sculpt, x: number, y: number, z: number, s: number) {
  for (const f of [-1, 1]) {
    a.line(gold, [x, y + s * 0.5, z], [x + f * s * 0.27, y, z], s * 0.032)
    a.line(gold, [x + f * s * 0.27, y, z], [x, y - s * 0.5, z], s * 0.032)
  }
  a.line(hot, [x, y - s * 0.18, z], [x, y + s * 0.18, z], s * 0.04)
}
export class TitanController {
  readonly root = new T.Group()
  readonly parts: Part[] = []
  readonly weakPoints: T.Sprite[] = []
  readonly anchors: ClimbAnchor[] = []
  private random = randomSource(754)
  readonly wave = new ShakePattern()
  private time = 0
  private preview = false
  showcase(value: boolean) {
    this.preview = value
    for (const part of this.parts)
      for (const child of part.children)
        if (child.name === 'Climbing surface') child.visible = !value && !child.userData.disabled
  }
  private joint(parent: T.Group, name: string, p: XYZ) {
    const part = new Part(parent, name, p, this.random)
    this.parts.push(part)
    return part
  }
  readonly pelvis = this.joint(this.root, 'Pelvis', [0, 13.2, 0])
  readonly torso = this.joint(this.pelvis, 'Abdomen', [0, 1.45, 0])
  readonly chest = this.joint(this.torso, 'Chest', [0, 3.55, 0])
  readonly neck = this.joint(this.chest, 'Neck', [0, 6.15, 0])
  readonly head = this.joint(this.neck, 'Head', [0, 1.05, 0.23])
  readonly sides = [-1, 1].map((s) => {
    const side = s < 0 ? 'L' : 'R'
    const shoulder = this.joint(this.chest, side + ' Shoulder', [s * 5.6, 4, 0])
    const arm = this.joint(shoulder, side + ' Arm', [s * 0.75, -0.6, 0])
    const fore = this.joint(arm, side + ' Forearm', [0, -4.55, 0])
    const hand = this.joint(fore, side + ' Hand', [0, -4.85, 0])
    const thigh = this.joint(this.pelvis, side + ' Thigh', [s * 2.45, -0.8, 0])
    const knee = this.joint(thigh, side + ' Knee', [0, -5.1, 0])
    const shin = this.joint(knee, side + ' Calf', [0, -1, 0])
    const foot = this.joint(shin, side + ' Ankle', [0, -5.1, 0])
    return { s, shoulder, arm, fore, hand, thigh, knee, shin, foot }
  })
  get surfaces() {
    return this.parts.map((p) => p.surface)
  }
  private weak(part: Part, x: number, y: number, z: number, r: number) {
    const a = part.art,
      d = Math.sign(z),
      rot: XYZ = [0, 0, Math.PI / 4]
    a.ring(dark, [x, y, z], r, 0.19 * r, false, 12)
    a.ring(bronze, [x, y, z + d * 0.09 * r], r * 0.93, 0.09 * r, false, 12)
    a.ring(gold, [x, y, z + d * 0.16 * r], r * 0.85, 0.026 * r, true)
    a.box(dark, [x, y, z], [1.06 * r, 1.06 * r, 0.34 * r], rot)
    a.box(gold, [x, y, z + d * 0.19 * r], [0.88 * r, 0.88 * r, 0.12 * r], rot, true)
    a.box(hot, [x, y, z + d * 0.26 * r], [0.53 * r, 0.53 * r, 0.1 * r], rot, true)
    for (let i = 0; i < 12; i++) {
      const t = (i * Math.PI) / 6
      a.box(
        gold,
        [x - r * Math.sin(t), y + r * Math.cos(t), z + d * 0.2 * r],
        [0.048 * r, 0.14 * r, 0.04],
        [0, 0, t],
        true,
      )
    }
    const halo = glow(part, [x, y, z + d * r * 0.42], r * 5)
    halo.name = part.name + ' Core'
    halo.userData.size = r * 5
    this.weakPoints.push(halo)
  }
  constructor() {
    const a = this.pelvis.art,
      b = this.torso.art,
      c = this.chest.art,
      h = this.head.art
    a.stone(basalt, [0, 0, 0], [7.7, 3.3, 4.35])
    a.stone(shade, [0, 0.56, 0], [8.2, 0.95, 4.7])
    a.box(bronze, [0, 0.5, 2.33], [5.8, 0.16, 0.22])
    a.stone(dark, [0, -0.1, 2.18], [2.4, 2.45, 0.65])
    rune(a, 0, 0.15, 2.57, 1.7)
    b.stone(shade, [0, 1.7, 0], [5.7, 5, 3.95])
    for (let i = 0; i < 3; i++)
      b.stone(i % 2 ? basalt : stone, [0, 0.55 + i * 1.18, 0.25], [6 + i * 0.33, 1.14, 4.24 + i * 0.1])
    c.stone(basalt, [0, 2.8, 0], [10.8, 6.8, 5.5])
    c.stone(shade, [0, 2.9, 0.38], [7.6, 5.8, 5.3])
    this.weak(this.chest, 0, 3.1, 3.18, 1.58)
    this.weak(this.chest, 0, 3, -2.9, 1.15)
    this.neck.art.stone(dark, [0, 0.35, 0], [4.35, 2.45, 3.9])
    h.stone(shade, [0, 1.72, 0], [4.15, 4.56, 3.65])
    h.stone(basalt, [0, 3.23, 0], [4.9, 1.8, 4.1])
    h.stone(dark, [0, 1.84, 1.69], [3.95, 2.55, 1.04])
    h.stone(stone, [0, 0.48, 1.84], [2.5, 1.46, 1.22])
    h.stone(bronze, [0, 2.32, 2.21], [0.54, 3.24, 0.68])
    this.weak(this.head, 0, 3.12, 2.55, 0.48)
    for (const { s, shoulder, arm, fore, hand, thigh, knee, shin, foot } of this.sides) {
      const q = shoulder.art
      h.stone(stone, [s * 1.56, 1.05, 1.8], [0.81, 2.43, 1.31], [0, 0, -s * 0.21])
      h.box(gold, [s * 0.975, 1.96, 2.255], [1.32, 0.235, 0.13], [0, 0, s * 0.22], true)
      h.box(hot, [s * 0.94, 1.97, 2.33], [0.81, 0.12, 0.07], [0, 0, s * 0.22], true)
      glow(this.head, [s * 0.93, 1.96, 2.46], 2.45)
      h.stone(edge, [s * 1.16, 2.61, 1.84], [2.23, 0.73, 1.48], [0, 0, s * 0.22])
      h.stone(stone, [s * 2.07, 3.31, -0.14], [0.83, 3.83, 2.15], [0.22, 0, -s * 0.39])
      h.box(bronze, [s * 0.65, 0.61, 2.44], [0.14, 1.39, 0.11])
      c.stone(stone, [s * 3.43, 4.27, 1.86], [3.95, 2.9, 2.76], [0, 0, s * 0.38])
      c.stone(edge, [s * 3.23, 5.5, 1.2], [4.59, 1.08, 3.52], [0, 0, s * 0.22])
      for (let i = 0; i < 3; i++) {
        c.stone(
          i === 0 ? stone : basalt,
          [s * (3.13 + 0.25 * i), 0.53 + i * 1.06, 1.74],
          [3.3, 1.18, 2.1],
          [0, 0, s * 0.39],
        )
        c.line(
          gold,
          [s * 1.5, 3.6 + i * 0.36, 3.43],
          [s * 4.66, 4.71 + i * 0.36, 3.43],
          i === 0 ? 0.067 : 0.028,
        )
      }
      q.stone(basalt, [s * 0.57, 0.08, 0], [5.24, 4.85, 5.22])
      q.stone(stone, [s * 0.85, 1.25, 0], [5.96, 3.36, 5.82], [0, 0, -s * 0.13])
      for (let i = 0; i < 5; i++) {
        q.stone(
          i % 2 ? basalt : stone,
          [s * (i * 0.82 - 0.95), 2.57 + this.random(), -0.42],
          [1.31, 1.2 + this.random() * 2, 2 + this.random() * 1.9],
          [0.34, 0, -s * 0.45],
        )
      }
      this.weak(shoulder, s * 0.88, 1.03, 3.04, 0.79)
      arm.art.stone(shade, [0, -2.36, 0], [3.24, 5.42, 3.54])
      arm.art.stone(stone, [0, -2.4, 0.92], [3.6, 3.15, 2.15])
      fore.art.stone(basalt, [0, -2.5, 0], [4.05, 5.53, 4.14])
      fore.art.stone(stone, [s * 0.6, -2.05, 0.83], [3.6, 4.37, 3.28], [0, 0, -s * 0.12])
      rune(fore.art, s * 0.54, -2.05, 2.56, 2.3)
      for (const y of [-0.52, -4.38]) fore.art.stone(shade, [0, y, 0.06], [4.3, 0.85, 4.47])
      hand.art.stone(shade, [0, -0.98, 0], [3.34, 2.7, 3.4])
      for (let i = 0; i < 4; i++)
        hand.art.stone(basalt, [i * 0.78 - 1.15, -2.1, 0.88], [0.76, 2.39, 1.85], [-0.28, 0, 0])
      hand.art.stone(stone, [-s * 1.49, -1.3, 1.16], [1.12, 2, 1.84], [0, 0, -s * 0.45])
      thigh.art.stone(shade, [0, -2.33, 0], [4.15, 5.92, 4.02])
      thigh.art.stone(stone, [s * 0.34, -2.38, 1.08], [3.65, 4.82, 2.44], [0, 0, -s * 0.12])
      knee.art.stone(basalt, [0, -0.33, 0.26], [4.35, 3.29, 4.47])
      this.weak(knee, 0, -0.35, 2.62, 0.81)
      shin.art.stone(shade, [0, -2.49, 0], [3.37, 5.48, 3.36])
      shin.art.stone(stone, [0, -2.17, 0.49], [3.73, 4.26, 3.28])
      shin.art.stone(basalt, [0, -4.39, 0.17], [3.76, 1.08, 3.86])
      rune(shin.art, 0, -2.43, 2.26, 2.23)
      foot.art.stone(shade, [0, -0.12, 0.59], [4.27, 2.16, 5.12])
      for (let i = -1; i <= 1; i++) foot.art.stone(stone, [i * 1.31, -0.49, 2.75], [1.37, 1.46, 2.64])
    }
    for (const part of this.parts) {
      part.finish()
      this.decorate(part)
    }
    this.root.updateMatrixWorld(true)
    this.anchors = buildRoutes(this.parts)
    this.reset()
  }
  private decorate(part: Part) {
    const g = part.surface.geometry
    g.computeBoundingBox()
    const bounds = g.boundingBox!,
      size = bounds.getSize(new T.Vector3())
    const ray = new T.Raycaster(),
      a = part.art
    for (let i = 0; i < 10; i++) {
      let x = bounds.min.x + (0.1 + this.random() * 0.8) * size.x
      let y = bounds.max.y - this.random() * size.y * 0.75
      let prev: XYZ | undefined
      for (let j = 0; j < 5; j++) {
        ray.set(new T.Vector3(x, y, 8), new T.Vector3(0, 0, -1))
        const hit = ray.intersectObject(part.surface, false)[0]
        if (hit) {
          const p: XYZ = [x, y, hit.point.z + 0.018]
          if (prev && Math.abs(prev[2] - p[2]) < 0.45)
            a.line(i === 2 ? gold : dark, prev, p, i === 2 ? 0.022 : 0.034, i === 2)
          prev = p
        }
        x += (this.random() - 0.5) * 0.66
        y -= 0.08 + this.random() * 0.4
      }
    }
    for (let j = 0; j < 6; j++) {
      const s = j % 2 ? 1 : -1
      a.stone(
        basalt,
        [
          bounds.getCenter(new T.Vector3()).x + s * size.x * 0.42,
          bounds.min.y + size.y * (0.2 + 0.6 * this.random()),
          0.13,
        ],
        [size.x * 0.24, size.y * 0.29, size.z * 0.58],
        [0.17, 0, s * 0.29],
      )
    }
    a.bake(part)
  }
  creature?: import('./Creature').Creature
  variant: import('./BossConfig').BossDefinition['model'] = 'stone'
  articulation?: (dt: number) => void
  kneel = 0
  fall = 0
  reset() {
    this.kneel = this.fall = 0
    this.root.position.setScalar(0)
    this.root.rotation.y = 0
    this.wave.reset()
    this.time = 0
    this.update(0)
  }
  update(dt: number, onStep?: (p: T.Vector3) => void, ai?: TitanAIController) {
    for (const part of this.parts) {
      const data = part.surface.userData
      data.previousWorld ??= new T.Matrix4()
      data.previousWorld.copy(part.surface.matrixWorld)
    }
    if (this.creature) return this.creature.pose(dt)
    const wave = this.wave
    if (!this.preview && !ai) wave.tick(dt)
    const pulse = this.preview || ai ? 0 : wave.pulse
    const windup =
      this.preview || ai
        ? 0
        : wave.warning
          ? Math.sin((1.5 - wave.until) * 1.047)
          : wave.active
            ? Math.max(0, 1 + wave.until * 3)
            : 0
    const prev = this.time,
      t = (this.time += dt),
      rate = (Math.PI * 2) / config.guardian.strideSeconds
    const phase = t * rate,
      rock = Math.sin(phase),
      breath = Math.sin(t * 1.38)
    const tremor = Math.sin(t * 9) * Math.max(0, Math.cos(t * 0.49) - 0.88)
    this.root.position.y = wave.index === 3 ? 0.38 * windup - 0.24 * pulse : 0
    this.root.position.z = 11 * Math.sin(t * 0.044)
    this.pelvis.position.set(0.31 * rock, 13.2 - 0.12 * rock * rock, 0)
    this.pelvis.rotation.set(0, 0.048 * rock, 0)
    this.head.rotation.x = this.head.rotation.z = 0
    this.torso.rotation.set(0.058 * breath, 0.068 * Math.sin(t * 0.47) + tremor * 0.16, -0.02 * rock)
    this.torso.rotation.x += 0.038 * windup
    this.torso.rotation.z +=
      wave.index === 1 ? pulse * Math.sin(9 * t) * 0.074 : pulse * Math.sin(18 * t) * 0.022
    this.chest.position.y = 3.55 + 0.11 * breath
    this.chest.rotation.y = 0.046 * Math.sin(t * 0.63)
    this.neck.rotation.z = 0
    this.neck.rotation.x = 0.09 + 0.046 * Math.sin(t * 0.7)
    this.head.rotation.y = 0.22 * Math.sin(t * 0.52)
    for (const { s, thigh, knee, shin, foot, arm, fore, shoulder, hand } of this.sides) {
      const lift = Math.max(0, s * rock) ** 2
      thigh.rotation.z = 0
      thigh.rotation.x = s * 0.086 * Math.cos(phase) - 0.09 * lift
      knee.rotation.x = 0.065 + 0.17 * lift
      shin.rotation.x = -0.055
      foot.rotation.x = -thigh.rotation.x - knee.rotation.x - shin.rotation.x
      foot.position.y = -5.1 + 0.12 * rock * rock + 0.37 * lift
      const low = this.preview ? 0 : (0.5 + 0.5 * Math.cos(t * 0.59 + s * 0.7)) ** 2
      const extension = 1 + 0.98 * low
      arm.scale.y = extension
      hand.scale.y = 1 / extension
      arm.rotation.y = fore.rotation.y = fore.rotation.z = 0
      arm.rotation.z = s * (0.23 + 0.065 * breath)
      arm.rotation.x = -s * 0.24 * Math.cos(phase) * (1 - low)
      shoulder.rotation.x = 0.07 * Math.sin(phase * s)
      if (wave.index === 2 && s === 1) arm.rotation.z += 0.36 * pulse - 0.06 * windup
      fore.rotation.x = -0.22 + 0.13 * Math.sin(t * 0.78 + s)
      hand.rotation.z = -s * 0.19
      shoulder.rotation.z = s * 0.037 * breath
    }
    for (const core of this.weakPoints)
      core.scale.setScalar(core.userData.size * (1 + 0.1 * Math.sin(t * 3) + windup * 1.1 + pulse))
    if (ai) pose(ai)
    if (this.kneel || this.fall) {
      const k = this.kneel,
        f = this.fall,
        blend = T.MathUtils.lerp
      this.pelvis.position.y = blend(this.pelvis.position.y, 7.3 - 3.55 * f, k)
      this.pelvis.rotation.x = f * 1.57
      this.torso.rotation.x = blend(this.torso.rotation.x, 0.29 * (1 - f), k)
      this.torso.rotation.z *= 1 - f
      this.neck.rotation.x *= 1 - f
      this.head.rotation.y += 0.88 * f
      for (const b of this.sides) {
        b.thigh.rotation.x = blend(b.thigh.rotation.x, -1.08 * (1 - f), k)
        b.knee.rotation.x = blend(b.knee.rotation.x, 2.1 * (1 - f), k)
        b.shin.rotation.x *= 1 - f
        b.foot.rotation.x = blend(b.foot.rotation.x, -0.94, k)
        b.arm.rotation.z = blend(b.arm.rotation.z, b.s * 1.14, f)
        b.fore.rotation.x = blend(b.fore.rotation.x, -0.12, f)
        b.arm.rotation.x *= 1 - f
      }
    }
    this.articulation?.(dt)
    this.root.updateMatrixWorld(true)
    for (const part of this.parts) {
      part.motion.sample(part, dt, ai?.action?.active ? ai.action.a.id : undefined)
      // The combat volume owns damage while this joint is part of a strike.
      const action = ai?.action
      part.surface.userData.striking =
        !!action &&
        !action.done &&
        (action.a.id === 'RAMPAGE_CHARGE' ||
          (action.a.kind === 'quake' && action.choice.joint === part.name) ||
          (action.a.kind === 'contact' &&
            /Hand|Arm|Forearm/.test(part.name) &&
            action.choice.joint[0] === part.name[0]))
    }
    for (const a of this.anchors) a.refresh(dt)
    if (!ai && Math.floor((prev * rate) / Math.PI) !== Math.floor(phase / Math.PI)) {
      onStep?.(this.sides[rock > 0 ? 0 : 1].foot.getWorldPosition(new T.Vector3()))
    }
  }
}
