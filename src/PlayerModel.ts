import * as T from 'three'
import { Sculpt, dark } from './art'
import type { PlayerController } from './PlayerController'

const plate = 0xa9afb0,
  cloth = 0x252d36,
  red = 0xb22116,
  ice = 0x8bffff
export class PlayerModel {
  private halo = new T.Mesh(
    new T.TorusGeometry(0.42, 0.016, 5, 36),
    new T.MeshBasicMaterial({ color: 0xffdc82, transparent: true, blending: T.AdditiveBlending }),
  )
  root = new T.Group()
  torso = new T.Group()
  limbs: T.Group[] = []
  scarf = new T.Group()
  private time = 0
  constructor() {
    this.root.add(this.torso)
    this.torso.add(this.halo)
    this.halo.position.set(0, 0.37, 0.35)
    const a = new Sculpt()
    a.stone(cloth, [0, 0.26, 0], [0.51, 0.61, 0.32])
    a.stone(plate, [0, 0.37, 0], [0.57, 0.34, 0.38])
    a.stone(dark, [0, 0.7, 0], [0.34, 0.39, 0.34])
    a.stone(plate, [0, 0.77, 0.01], [0.37, 0.28, 0.37])
    a.box(ice, [0, 0.7, -0.186], [0.29, 0.037, 0.03], [0, 0, 0], true)
    a.box(dark, [0, 0.29, 0.207], [0.37, 0.49, 0.21])
    a.box(ice, [0, 0.37, 0.317], [0.05, 0.26, 0.016], [0, 0, 0], true)
    for (const s of [-1, 1]) {
      a.ring(plate, [s * 0.149, 0.22, 0.32], 0.088, 0.026)
      a.box(cloth, [s * 0.24, 0.02, 0], [0.15, 0.19, 0.36])
      a.box(plate, [s * 0.24, 0.027, 0.18], [0.14, 0.15, 0.048])
      a.box(0xf69335, [s * 0.235, 0.77 * 0.1, 0.214], [0.063, 0.035, 0.02])
    }
    a.box(0x272e39, [-0.25, 0.29, 0.315], [0.086, 1.15, 0.08], [0, 0, 0.56])
    a.box(ice, [-0.32, 0.41, 0.357], [0.028, 0.78, 0.019], [0, 0, 0.56], true)
    a.stone(red, [0, 0.559, 0], [0.52, 0.159, 0.46])
    for (const s of [-1, 1]) {
      a.stone(0x394958, [s * 0.16, 0.764, 0.01], [0.115, 0.234, 0.28], [0, 0, -s * 0.12], 0.026)
      a.ring(0xd39252, [s * 0.139, 0.744, 0.159], 0.048, 0.013)
      a.box(ice, [s * 0.133, 0.744, 0.175], [0.052, 0.019, 0.022], [0, 0, 0], true)
      a.line(0xd99359, [s * 0.205, 0.42, -0.172], [s * 0.074, 0.11, -0.167], 0.025, false)
      a.stone(0x415364, [s * 0.161, 0.381, 0.285], [0.158, 0.219, 0.116], [0, 0, s * 0.14])
      a.ring(ice, [s * 0.15, 0.22, 0.344], 0.064, 0.009, true, 14)
      for (let j = 0; j < 4; j++)
        a.box(0x94a6a6, [s * 0.156, 0.323 + j * 0.038, 0.348], [0.115, 0.018, 0.035], [0, 0, s * 0.21])
      a.box(0xbe5129, [s * 0.218, 0.067, 0.205], [0.101, 0.117, 0.042])
    }
    a.stone(0x222838, [0, 0.757, 0.176], [0.185, 0.202, 0.073])
    a.box(red, [0, 0.79, 0.221], [0.155, 0.036, 0.012])
    a.bake(this.torso)
    this.torso.add(this.scarf)
    this.scarf.position.set(0.16, 0.534, 0.21)
    a.box(red, [0.185, -0.054, 0.075], [0.455, 0.136, 0.043], [0.1, -0.41, -0.33])
    a.box(red, [0.55, -0.16, 0.128], [0.397, 0.12, 0.035], [0, 0.12, -0.24])
    a.bake(this.scarf)
    for (let i = 0; i < 4; i++) {
      const hand = i < 2,
        s = i % 2 ? 1 : -1
      const limb = new T.Group(),
        joint = new T.Group()
      limb.position.set(s * (hand ? 0.32 : 0.147), hand ? 0.435 : 0, 0)
      joint.position.y = hand ? -0.31 : -0.413
      limb.add(joint)
      this.root.add(limb)
      this.limbs.push(limb)
      a.stone(
        cloth,
        [0, joint.position.y * 0.5, 0],
        [hand ? 0.158 : 0.21, -joint.position.y + 0.058, hand ? 0.172 : 0.229],
      )
      a.stone(plate, [0, hand ? -0.035 : -0.34, 0], [0.21, 0.195, 0.237])
      if (hand)
        for (let j = 0; j < 3; j++)
          a.stone(
            j === 0 ? 0xc2b095 : 0x5c7082,
            [s * 0.041, -0.012 - j * 0.058, 0],
            [0.236 - j * 0.014, 0.12, 0.281],
            [0.04, 0, s * 0.29],
            0.026,
          )
      a.bake(limb)
      a.stone(cloth, [0, -0.155, 0], [0.176, hand ? 0.359 : 0.41, 0.198])
      a.box(plate, [0, -0.169, 0.071], [0.136, 0.19, 0.071])
      a.stone(dark, [0, hand ? -0.344 : -0.381, hand ? 0 : -0.035], [0.18, 0.191, hand ? 0.193 : 0.326])
      for (let j = 0; j < 3; j++)
        a.box(j === 1 ? 0xdd8743 : plate, [0, -0.232 - j * 0.041, 0.099], [0.169, 0.024, 0.061])
      if (hand)
        for (let j = 0; j < 4; j++)
          a.box(0x465261, [s * 0.068, -0.399, -0.071 + j * 0.046], [0.062, 0.117, 0.042])
      else a.box(0x292b34, [0, -0.47, -0.04], [0.209, 0.064, 0.346])
      a.bake(joint)
    }
  }
  reset() {
    this.halo.visible = false
    this.time = 0
    for (const l of this.limbs) {
      l.quaternion.identity()
      l.children[0].quaternion.identity()
    }
  }
  pose(dt: number, p: PlayerController) {
    this.halo.visible = p.survival.gear.build.pieces === 6
    this.halo.material.opacity = 0.74 + 0.24 * Math.sin(this.time * 6)
    this.root.position.copy(p.position)
    const moving = p.climb.target,
      air = p.fsm.airborne || p.state === 'CLIMB_JUMP',
      run = p.state === 'RUNNING'
    const t = (this.time += dt * (run ? 15 : 10))
    const swim = p.field?.wet && !p.climb.active && !p.hook.connected
    const walk = run || p.state === 'WALKING'
    const blend = 1 - Math.exp(-dt * 17)
    this.scarf.rotation.z = 0.17 * Math.sin(t * 0.6) + (walk ? 0.21 : 0)
    this.torso.position.y = walk
      ? 0.038 * Math.abs(Math.sin(t))
      : p.state === 'LANDING'
        ? -0.12
        : 0.012 * Math.cos(t * 0.36)
    const s = p.survival
    this.torso.rotation.x = s.health.flash
      ? -0.26
      : run
        ? -0.23
        : s.resistance.held
          ? -0.27
          : p.climb.active
            ? -0.09
            : 0
    if (swim) this.torso.rotation.x = -0.53 - 0.17 * Math.cos(t * 0.42)
    this.torso.rotation.z = s.oneHand
      ? 0.24 * Math.sin(t * 0.44)
      : s.balance < 36
        ? 0.087 * Math.sin(t * 0.68)
        : p.climb.resting
          ? 0.025 * Math.sin(t * 0.26)
          : 0
    this.torso.position.y += s.fatigueRatio * 0.032 * Math.sin(t)
    this.torso.rotation.y = T.MathUtils.damp(
      this.torso.rotation.y,
      walk ? 0.12 * Math.sin(t) : p.hook.connected ? 0.12 : 0.028 * Math.sin(t * 0.31),
      9,
      dt,
    )
    this.scarf.scale.x = 1 + Math.min(0.21, p.velocity.length() * 0.008)
    for (const [i, l] of this.limbs.entries()) {
      const released =
        (i < 2 && p.climb.limbs.busyHands > 0 && (i === 1 || p.climb.limbs.busyHands === 2)) ||
        (p.survival.oneHand && i !== 0) ||
        (p.state === 'SLIPPING' && i > 1)
      if (p.climb.active && p.climb.current && !p.climb.resting && !released) {
        if (i < 2 && p.grip.level >= 2)
          p.climb.limbs.contacts[i].point.x += 0.009 * p.grip.level * Math.sin(t * 2.72)
        p.climb.limbs.solve(this.root, l, i, blend)
        continue
      }
      l.rotation.y *= 1 - blend
      l.children[0].rotation.y *= 1 - blend
      l.children[0].rotation.z *= 1 - blend
      const arm = i < 2,
        s = i % 2 ? 1 : -1,
        phase = Math.sin(t) * s * (arm ? -1 : 1)
      let swing = walk ? phase * (run ? 0.97 : 0.61) : air ? (arm ? -1.27 : 0.48 * s) : 0
      let bend = arm ? 0.21 : -0.12
      if (p.climb.active && !p.climb.resting && !released) {
        swing = (arm ? 2.55 : 0.72) + (moving ? phase * 0.54 : s * 0.18)
        bend = arm ? -0.68 : -1.24
      } else if (p.hook.connected) {
        swing = arm ? 2.3 : 0.46 + s * 0.19
        bend = arm ? -0.37 : -0.6
      } else if (walk) bend = arm ? (run ? 1.1 : 0.45) : -0.11 - Math.max(0, -phase) * 0.86
      if (swim) {
        swing = arm ? 1.44 + Math.sin(t * 0.61 + i * Math.PI) : 0.46 * phase
        bend = arm ? 0.6 : -0.47
      }
      l.rotation.x += (swing - l.rotation.x) * blend
      l.rotation.z += ((arm ? s * (p.hook.connected ? 0.18 : air ? 1.16 : 0.15) : 0) - l.rotation.z) * blend
      const j = l.children[0]
      j.rotation.x += (bend - j.rotation.x) * blend
    }
  }
}
