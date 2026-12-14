import * as T from 'three'
import { Sculpt, glow } from './art'
import type { PlayerController } from './PlayerController'
import { grapple as g } from './GrappleConfig'

// A single reusable instance buffer. Sag and vibration never feed back into the constraint.
export class RopeRenderer {
  private material = new T.MeshBasicMaterial({ color: 0x8fffff })
  private rope = new T.InstancedMesh(new T.CylinderGeometry(0.018, 0.018, 1, 6), this.material, g.segments)
  private metal = new T.Group()
  private launcher = new T.Group()
  private drum = new T.Group()
  private flare = glow(this.launcher, [0, 0, -0.16], 0.9)
  private jets = new T.Group()
  private from = new T.Vector3()
  private to = new T.Vector3()
  private last = new T.Vector3()
  private point = new T.Vector3()
  private segment = new T.Vector3()
  private sample = new T.Object3D()
  private upward = new T.Vector3(0, 1, 0)
  reduced = false
  private tint = new T.Color()
  private t = 0
  constructor(
    scene: T.Scene,
    private p: PlayerController,
  ) {
    const a = new Sculpt()
    a.box(0x343d45, [0, 0, 0], [0.16, 0.182, 0.43])
    a.box(0x9fb7bd, [0, 0.038, -0.12], [0.18, 0.139, 0.21])
    a.box(0x87ffff, [0, 0.116, -0.12], [0.071, 0.019, 0.12], [0, 0, 0], true)
    a.bake(this.launcher)
    a.ring(0xb7d0d1, [0, 0, 0], 0.082, 0.018)
    a.box(0x65f8ff, [0, 0, 0], [0.021, 0.14, 0.02], [0, 0, 0], true)
    a.bake(this.drum)
    this.launcher.add(this.drum)
    this.drum.position.z = 0.23
    p.model.torso.add(this.launcher)
    this.launcher.position.set(0.276, 0.453, 0.073)
    p.model.torso.add(this.jets)
    for (const s of [-1, 1]) {
      a.box(0x353c44, [s * 0.137, 0.18, 0.31], [0.09, 0.11, 0.11])
      a.add(
        new T.ConeGeometry(0.072, 0.73, 7),
        0x50daff,
        [s * 0.137, 0.09, 0.68],
        [Math.PI * 0.61, 0, 0],
        true,
      )
    }
    a.bake(this.jets)
    a.add(new T.OctahedronGeometry(0.14), 0xb3d3d8, [0, 0, 0])
    for (const s of [-1, 1])
      a.box(0x82ffff, [s * 0.119, 0, -0.08], [0.041, 0.038, 0.24], [0, -s * 0.5, 0], true)
    for (let i = 0; i < 3; i++)
      a.ring(0x84ffff, [0, 0, 0.045 + i * 0.072], 0.144 - 0.019 * i, 0.011, true, 12)
    a.bake(this.metal)
    glow(this.metal, [0, 0, -0.11], 0.92)
    this.rope.frustumCulled = false
    scene.add(this.rope, this.metal)
    this.update(0)
  }
  update(dt: number) {
    const h = this.p.hook,
      r = h.rope
    this.t += dt
    this.flare.visible = h.flash > 0
    this.jets.visible = h.boost > 0
    this.jets.scale.z = 0.84 + 0.17 * Math.sin(77 * this.t)
    this.drum.rotation.z += dt * (h.firing ? 24 : h.connected ? r.rate * 1.45 : 0)
    this.rope.visible = this.metal.visible = h.connected || h.firing || h.returnTime > 0
    if (!this.rope.visible) return
    this.launcher.getWorldPosition(this.from)
    this.to.copy(h.head)
    if (h.returnTime > 0) this.to.lerp(this.from, 1 - h.returnTime / 0.24)
    this.metal.position.copy(this.to)
    this.metal.lookAt(this.from)
    this.material.color.setHex(
      h.connected && r.load > 0.79 ? 0xff6344 : h.connected && r.load > 0.59 ? 0xffb63f : 0x89f8ff,
    )
    const loose = h.connected
      ? Math.min(4, Math.max(0, r.length - this.from.distanceTo(this.to)) * 0.53)
      : 0.04
    this.last.copy(this.from)
    for (let j = 1; j <= g.segments; j++) {
      const t = j / g.segments,
        u = Math.sin(Math.PI * t)
      if (h.connected && r.blocked)
        this.point.lerpVectors(
          t <= 0.5 ? this.from : r.bend,
          t <= 0.5 ? r.bend : this.to,
          t <= 0.5 ? t * 2 : 2 * t - 1,
        )
      else this.point.lerpVectors(this.from, this.to, t)
      this.point.y = Math.max(0.05, this.point.y - u * loose)
      this.point.x +=
        u * (0.023 * Math.sin(t * 6 + this.t * 8) + r.load * 0.026 * Math.sin(this.t * 83 + t * 12))
      const len = this.segment.subVectors(this.point, this.last).length()
      this.sample.position.lerpVectors(this.point, this.last, 0.5)
      this.sample.scale.set(1, len + 0.002, 1)
      this.sample.quaternion.setFromUnitVectors(this.upward, this.segment.normalize())
      this.sample.updateMatrix()
      this.rope.setMatrixAt(j - 1, this.sample.matrix)
      const pulse = this.reduced
        ? 0
        : Math.pow(Math.max(0, Math.cos((t + this.t * (r.rate < 0 ? 1.5 : -1.5)) * 6.28)), 14)
      this.rope.setColorAt(j - 1, this.tint.setRGB(0.6 + pulse, 0.7 + pulse, 0.79 + pulse))
      this.last.copy(this.point)
    }
    if (this.rope.instanceColor) this.rope.instanceColor.needsUpdate = true
    this.rope.instanceMatrix.needsUpdate = true
  }
}
