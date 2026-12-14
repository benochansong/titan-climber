import * as T from 'three'
import type { TitanAIController } from './TitanAIController'
import type { SceneManager } from './SceneManager'
import { randomSource } from './art'

function band(inner: number, color: number, opacity: number) {
  const mesh = new T.Mesh(
    new T.RingGeometry(inner, 1, 96),
    new T.MeshBasicMaterial({ color, transparent: true, opacity, side: T.DoubleSide, depthWrite: false }),
  )
  mesh.rotation.x = -Math.PI / 2
  return mesh
}
const offset = new T.Vector3(),
  temp = new T.Object3D()
export class TitanEffects {
  private group = new T.Group()
  private pulse = new T.Mesh(
    new T.SphereGeometry(1, 18, 12),
    new T.MeshBasicMaterial({ color: 0xff5b21, wireframe: true, transparent: true, depthWrite: false }),
  )
  private front = band(0.965, 0xffd486, 0.92)
  private dust = band(0.845, 0xffba70, 0.32)
  private hazard = band(0, 0xff5817, 0.31)
  private marker = band(0.93, 0xff6933, 0.97)
  private trail = new T.InstancedMesh(
    new T.SphereGeometry(1, 8, 5),
    new T.MeshBasicMaterial({ color: 0xffdaa1, transparent: true, opacity: 0.087, depthWrite: false }),
    12,
  )
  private rocks = new T.InstancedMesh(
    new T.DodecahedronGeometry(0.48),
    new T.MeshStandardMaterial({ color: 0x574537 }),
    7,
  )
  private track = new T.Mesh(
    new T.PlaneGeometry(9.4, 18),
    new T.MeshBasicMaterial({ color: 0xff6130, transparent: true, opacity: 0.17, depthWrite: false }),
  )
  private cracks = new T.LineSegments(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({ color: 0xff9745, transparent: true, opacity: 0.9 }),
  )
  private trailCount = 0
  private serial = 0
  private clock = 0
  constructor(private world: SceneManager) {
    const lines: number[] = [],
      rand = randomSource(77)
    for (let i = 0; i < 27; i++) {
      const theta = (6.283 * i) / 27
      let x = 0,
        z = 0
      for (let j = 0; j < 6; j++) {
        const angle = theta + (rand() - 0.5) * 0.68,
          length = 0.16 * rand() + 0.06
        lines.push(x, 0, z, (x += Math.cos(angle) * length), 0, (z += Math.sin(angle) * length))
      }
    }
    this.cracks.geometry.setAttribute('position', new T.Float32BufferAttribute(lines, 3))
    this.track.rotation.x = -Math.PI / 2
    this.rocks.frustumCulled = this.trail.frustumCulled = false
    this.group.add(
      this.pulse,
      this.front,
      this.dust,
      this.hazard,
      this.marker,
      this.cracks,
      this.track,
      this.trail,
      this.rocks,
    )
    this.group.visible = false
    world.scene.add(this.group)
  }
  update(ai: TitanAIController) {
    const x = ai.action,
      h = ai.hitboxes
    this.group.visible = !!x && !x.done && !ai.titan.creature
    if (!this.group.visible || !x) return
    if (this.serial !== x.serial) {
      this.serial = x.serial
      this.trailCount = this.trail.count = 0
      this.clock = 0
    }
    const surge = x.a.motion === 'CORE_SURGE',
      rain = x.a.id === 'COLLAPSING_TITAN'
    this.pulse.visible = surge || rain
    if (this.pulse.visible) {
      if (surge) this.pulse.position.set(0, 3.12, 2.74).applyMatrix4(ai.titan.head.matrixWorld)
      else this.pulse.position.copy(x.aim)
      this.pulse.scale.setScalar(x.a.radius)
      this.pulse.material.opacity =
        0.09 + 0.12 * x.windup + (x.struck ? 0.08 : 0.04 * Math.sin(x.elapsed * 10))
    }
    const wave = x.a.kind === 'quake'
    this.front.visible = this.dust.visible = h.radius > 0 && h.radius < x.a.radius
    this.cracks.visible = wave && x.struck
    if (this.cracks.visible) {
      for (const mesh of [this.front, this.dust, this.cracks]) {
        mesh.position.copy(h.ground).setY(0.102)
        mesh.scale.setScalar(h.radius)
      }
    }
    this.marker.visible = !x.struck && (wave || x.a.motion === 'TITAN_FIST')
    if (this.marker.visible) {
      this.marker.scale.setScalar(wave ? 2.35 : x.a.radius)
      this.marker.position.copy(wave ? x.center : x.aim).setY(0.117)
    }
    this.hazard.visible = h.zone > 0
    this.hazard.position.copy(h.danger).setY(0.12)
    this.hazard.scale.setScalar(h.zone)
    this.track.visible = x.a.motion === 'RAMPAGE_CHARGE' && !x.struck
    this.track.position.copy(x.origin).lerp(x.end, 0.57).setY(0.09)
    this.track.rotation.set(-Math.PI / 2, x.yaw, 0, 'YXZ')
    let n = 0
    for (const r of h.rocks)
      if (r.visible) {
        temp.position.copy(r.point)
        temp.rotation.set(x.elapsed * 4, n * 1.36, x.elapsed * 3)
        temp.scale.setScalar(rain ? 1.62 : 1)
        temp.updateMatrix()
        this.rocks.setMatrixAt(n++, temp.matrix)
      }
    this.rocks.count = n
    this.rocks.instanceMatrix.needsUpdate = true
    this.trail.visible = x.active && x.a.cue === 'trail'
    if (ai.time < this.clock) return
    this.clock = ai.time + 0.026
    if (this.trail.visible) {
      temp.position.copy(x.center)
      temp.scale.setScalar(1.64)
      temp.updateMatrix()
      this.trail.setMatrixAt(this.trailCount++ % 12, temp.matrix)
      this.trail.count = Math.min(this.trailCount, 12)
      this.trail.instanceMatrix.needsUpdate = true
    }
    if (x.center.distanceToSquared(ai.player.position) > 34 ** 2) return
    if (this.front.visible) {
      for (let j = 0; j < 3; j++) {
        const angle = Math.random() * Math.PI * 2
        this.world.burst(
          offset.set(Math.sin(angle), 0, Math.cos(angle)).multiplyScalar(h.radius).add(h.ground),
          false,
        )
      }
    }
    if (x.active && (x.a.kind === 'shake' || x.a.cue === 'roar'))
      this.world.burst(
        ai.titan.parts[Math.floor(ai.time * 42) % ai.titan.parts.length].motion.position,
        false,
      )
  }
}
