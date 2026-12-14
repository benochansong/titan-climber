import * as T from 'three'
import { Sculpt, dark, bronze } from './art'
import type { CombatSystem } from './CombatSystem'
import { weapons } from './CombatConfig'
import type { SceneManager } from './SceneManager'

const axis = new T.Vector3(0, 0, -1),
  up = new T.Vector3(0, 1, 0),
  dir = new T.Vector3(),
  q = new T.Quaternion()
function model(index: number) {
  const root = new T.Group(),
    art = new Sculpt(),
    w = weapons[index],
    color = w.color
  art.box(dark, [0, 0, 0], [0.095, 0.12, 0.4])
  for (const z of [-0.14, 0.17]) art.box(bronze, [0, 0, z], [0.12, 0.14, 0.048])
  if (index === 0) {
    art.box(dark, [0, 0, -0.22], [0.36, 0.095, 0.1])
    art.box(color, [0, 0, -0.91], [0.094, 0.048, 1.36], [0, 0, 0], true)
    art.box(0xe0ffff, [-0.04, 0, -0.94], [0.026, 0.053, 1.4], [0, 0, 0], true)
    art.box(color, [0, 0, -1.61], [0.079, 0.05, 0.1], [0, 0.54, 0], true)
  } else if (index === 1) {
    art.box(dark, [0, 0, -0.7], [0.105, 0.105, 1.56])
    art.stone(0x363e49, [0, 0, -1.47], [0.6, 1.04, 0.67])
    for (const s of [-1, 1]) {
      art.box(bronze, [0, s * 0.46, -1.47], [0.63, 0.14, 0.73])
      art.box(color, [0, s * 0.34, -1.47], [0.66, 0.055, 0.7], [0, 0, 0], true)
    }
  } else if (index === 4) {
    art.line(0x465264, [0, 0, 0.68], [0, 0, -1.95], 0.056, false)
    art.line(color, [0, 0, -0.1], [0, 0, -2.28], 0.028)
    for (const s of [-1, 1]) art.line(color, [s * 0.134, 0, -1.66], [0, 0, -2.51], 0.052)
    art.ring(color, [0, 0, -1.88], 0.155, 0.022, true)
  } else {
    const l = index === 2 ? 1.09 : 0.47
    art.box(0x3a4551, [0, 0.064, -l * 0.37], [0.16, 0.17, l])
    art.box(0x9bafb2, [0, 0.124, -l * 0.44], [0.17, 0.095, l * 0.68])
    art.box(color, [0, 0.065, -l * 0.38], [0.185, 0.044, l * 0.84], [0, 0, 0], true)
    art.ring(color, [0, 0.056, -l * 0.9], 0.074, 0.02, true)
  }
  for (const s of [-1, 1]) {
    if (index === 0) {
      art.line(0xb39158, [s * 0.185, 0, -0.17], [s * 0.081, 0, -0.54], 0.032, false)
      art.line(color, [s * 0.161, 0, -0.28], [s * 0.038, 0, -0.85], 0.013)
    } else if (index === 1) {
      art.add(new T.TorusGeometry(0.235, 0.034, 5, 12), color, [s * 0.322, 0, -1.46], [0, 1.57, 0], true)
      art.box(bronze, [s * 0.32, 0, -1.46], [0.05, 0.215, 0.215], [0.78, 0, 0])
    } else if (index === 4) {
      art.line(bronze, [0, 0, -1.27], [s * 0.204, 0, -1.87], 0.031, false)
      art.line(color, [s * 0.204, 0, -1.87], [s * 0.037, 0, -2.36], 0.017)
    } else
      for (let j = 0; j < (index === 2 ? 7 : 3); j++) {
        art.box(bronze, [s * 0.099, 0.078, -j * 0.113], [0.022, 0.155, 0.062], [0.29, 0, 0])
        art.box(color, [s * 0.116, 0.077, -j * 0.113], [0.016, 0.095, 0.029], [0.29, 0, 0], true)
      }
  }
  art.bake(root)
  return root
}
function orb(radius: number) {
  return new T.Mesh(new T.IcosahedronGeometry(radius, 1), new T.MeshBasicMaterial({ color: 0x73eaff }))
}
export class CombatEffects {
  readonly tint = new Array<number>(5).fill(0)
  readonly arms = weapons.map((_, j) => model(j))
  private glow = orb(0.105)
  private shots: Array<ReturnType<typeof orb>>
  private charges = Array.from({ length: 3 }, () => orb(0.175))
  private pulses = Array.from(
    { length: 8 },
    () =>
      new T.Mesh(
        new T.RingGeometry(0.84, 1, 24),
        new T.MeshBasicMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false }),
      ),
  )
  private cursor = 0
  private trail = new T.InstancedMesh(
    new T.IcosahedronGeometry(1),
    new T.MeshBasicMaterial({ color: 0x80fffc, transparent: true, opacity: 0.3, depthWrite: false }),
    12,
  )
  private tip = new T.Object3D()
  private trailCount = 0
  private stamp = 0
  reduced = false
  constructor(
    private c: CombatSystem,
    world: SceneManager,
  ) {
    const hand = c.p.model.limbs[1].children[0]
    for (const arm of this.arms) {
      hand.add(arm)
      arm.position.y = -0.34
    }
    hand.add(this.glow)
    this.glow.position.y = -0.34
    this.shots = c.shots.map(() => orb(0.064))
    this.trail.frustumCulled = false
    world.scene.add(...this.shots, ...this.charges, ...this.pulses, this.trail)
    c.subscribe((e, h) => {
      if (e === 'ON_ATTACK_HIT' && h) {
        world.burst(h.point, h.damage >= 55)
        if (this.reduced) return
        const pulse = this.pulses[this.cursor++ % this.pulses.length]
        pulse.position.copy(h.point).addScaledVector(h.direction, -0.09)
        pulse.quaternion.setFromUnitVectors(axis, h.direction)
        pulse.material.color.setHex(
          h.exposed
            ? 0xffdc66
            : h.boost
              ? 0xff683c
              : (weapons.find((w) => w.id === h.weapon)?.color ?? 0xff6e37),
        )
        pulse.userData.life = 0.33
        pulse.userData.stretch =
          h.weapon === 'BLADE' ? 2.78 : h.weapon === 'SPEAR' ? 0.42 : h.weapon === 'RIFLE' ? 0.79 : 1
        pulse.rotation.z += h.stage % 2 ? 0.71 : -0.71
        if (h.crit) pulse.material.color.setHex(0xfffae1)
        pulse.userData.size =
          h.weapon === 'BOMB' || (h.charged && h.build?.active.includes('fire'))
            ? 4
            : h.crit || h.boost
              ? 2.9
              : h.damage >= 55 || h.weapon === 'HAMMER'
                ? 2
                : h.weapon === 'PISTOL'
                  ? 0.63
                  : 1
        if (h.exposed)
          for (const core of c.ai.titan.weakPoints)
            if (core.parent?.name === h.partId) core.scale.multiplyScalar(1.55)
      }
    })
    this.reset()
  }
  reset() {
    for (const m of [...this.arms, ...this.pulses, ...this.charges, ...this.shots, this.glow]) {
      m.visible = false
      m.userData.life = 0
    }
    this.trail.count = this.trailCount = 0
  }
  update(dt: number) {
    const c = this.c,
      p = c.p,
      a = c.action,
      arm = this.arms[c.weapon]
    const active = c.state === 'ATTACK_ACTIVE'
    const free = !p.climb.active || p.climb.resting || p.climb.limbs.busyHands > 0
    const ready = !!(a || c.charging || c.install || p.hook.precision || c.switchTime)
    const swing = a ? T.MathUtils.clamp((a.elapsed - a.w.wind) / a.w.active, 0, 1) : 0
    for (const obj of this.arms) obj.visible = free && obj === arm && !c.install
    this.glow.visible = !!(c.drive || c.charging || c.recoil || c.install) && !this.reduced
    this.glow.material.color.setHex(c.drive ? 0xff8031 : this.tint[c.weapon] || c.w.color)
    this.glow.scale.setScalar(1 + 1.65 * c.progress)
    if (free && ready) {
      for (const k of [0, 1]) {
        if (!k && (c.w.hands === 1 || c.install || p.hook.connected)) continue
        const limb = p.model.limbs[k]
        const arc = c.w.speed || !a ? 0 : Math.sin(swing * Math.PI)
        const weight = 1 - Math.exp(-dt * 45)
        const lift = c.install
          ? 1.22
          : c.w.id === 'HAMMER'
            ? 2.55 - 1.48 * swing
            : 1.13 + arc * 0.54 + c.recoil
        limb.quaternion.slerp(q.setFromEuler(this.tip.rotation.set(lift, 0, k ? 0.12 : 0.42)), weight)
        limb.children[0].quaternion.slerp(
          q.setFromEuler(this.tip.rotation.set(0.37, k ? 0 : -0.55, 0)),
          weight,
        )
      }
    }
    if (arm.visible) {
      arm.scale.setScalar(1 - Math.min(0.93, c.switchTime * 5))
      if (ready) {
        dir.copy(a?.dir ?? p.hook.aim.direction)
        if (a && !c.w.speed) {
          const vertical =
            a.strike.stage === 3 || (c.w.id === 'HAMMER' && (a.strike.stage === 2 || a.strike.charged))
          if (vertical) dir.y += 1.7 - 3 * swing
          else if (c.w.id !== 'SPEAR')
            dir.applyAxisAngle(up, (swing - 0.5) * (a.strike.stage === 2 ? -2.3 : 2.3))
          if (a.strike.stage === 2) dir.y += 0.4 - swing
        }
        arm.parent!.getWorldQuaternion(q).invert()
        arm.quaternion.setFromUnitVectors(axis, dir.normalize()).premultiply(q)
      } else arm.rotation.set(-0.32, -0.63, 0.19)
    }
    if (!this.reduced && active && !c.w.speed && arm.visible) {
      this.tip.position.set(0, 0, c.weapon === 4 ? -2.42 : -1.55)
      arm.localToWorld(this.tip.position)
      this.tip.scale.setScalar(c.drive ? 0.14 : 0.07)
      this.tip.updateMatrix()
      this.trail.setMatrixAt(this.stamp++ % 12, this.tip.matrix)
      this.trail.count = Math.min(12, ++this.trailCount)
      this.trail.instanceMatrix.needsUpdate = true
      this.trail.material.color.setHex(c.drive ? 0xff8a31 : this.tint[c.weapon] || c.w.color)
    } else this.trail.count = this.trailCount = 0
    this.shots.forEach((mesh, j) => {
      const shot = c.shots[j]
      mesh.visible = shot.remaining > 0
      if (mesh.visible) {
        mesh.position.copy(shot.pos)
        mesh.quaternion.setFromUnitVectors(axis, shot.direction)
        mesh.scale.set(1, 1, shot.speed * 0.06)
        mesh.material.color.setHex(shot.strike?.weapon === 'RIFLE' ? 0x83ccff : 0xffcf5b)
      }
    })
    this.charges.forEach((mesh, j) => {
      const b = c.bombs[j]
      mesh.visible = !!b
      if (b) {
        mesh.position.copy(b.hit.point)
        mesh.material.color.setHex(this.reduced || Math.sin(20 * b.clock) > 0 ? 0xff5424 : 0xffdf78)
      }
    })
    for (const pulse of this.pulses) {
      pulse.userData.life = Math.max(0, pulse.userData.life - dt)
      pulse.visible = pulse.userData.life > 0
      if (pulse.visible) {
        pulse.material.opacity = pulse.userData.life / 0.33
        pulse.scale.setScalar((1 - pulse.material.opacity) * pulse.userData.size + 0.08)
        pulse.scale.x *= pulse.userData.stretch
      }
    }
  }
}
