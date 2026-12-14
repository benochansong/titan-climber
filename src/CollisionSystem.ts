import * as T from 'three'
import { config } from './GameConfig'
export class CollisionSystem {
  radius: number = config.arenaRadius
  private ray = new T.Raycaster()
  private dir = new T.Vector3()
  private hits: T.Intersection[] = []
  private box = new T.Box3()
  readonly feet: T.Mesh[]
  private inner: T.Mesh[]
  private nearby(from: T.Vector3, to: T.Vector3) {
    // The ruined wall starts beyond radius 32. Interior rays never need its triangles.
    return Math.max(from.x ** 2 + from.z ** 2, to.x ** 2 + to.z ** 2) < 32 ** 2 ? this.inner : this.meshes
  }
  constructor(readonly meshes: T.Mesh[]) {
    this.inner = meshes.filter((m) => !m.userData.perimeter)
    this.feet = meshes.filter((m) => m.userData.solid || m.parent?.name.endsWith('Ankle'))
    for (const m of meshes) m.geometry.computeBoundingBox()
  }
  register(m: T.Mesh, solid = false) {
    m.geometry.computeBoundingBox()
    this.meshes.push(m)
    this.inner.push(m)
    if (solid) this.feet.push(m)
  }
  unregister(m: T.Mesh) {
    for (const list of [this.meshes, this.inner, this.feet]) {
      const i = list.indexOf(m)
      if (i >= 0) list.splice(i, 1)
    }
  }
  obstruction(from: T.Vector3, to: T.Vector3, margin = 0.03) {
    const len = this.dir.subVectors(to, from).length()
    if (len <= margin) return
    this.ray.set(from, this.dir.normalize())
    this.ray.far = len - margin
    this.hits.length = 0
    this.ray.intersectObjects(this.nearby(from, to), false, this.hits)
    return this.hits[0]
  }
  distance(from: T.Vector3, to: T.Vector3) {
    this.dir.subVectors(to, from)
    const len = this.dir.length()
    this.ray.set(from, this.dir.normalize())
    this.ray.far = len + 0.28
    this.hits.length = 0
    this.ray.intersectObjects(this.nearby(from, to), false, this.hits)
    return this.hits.length ? Math.max(0.12, this.hits[0].distance - 0.26) : len
  }
  private inverse = new T.Matrix4()
  private normal = new T.Vector3()
  private center = new T.Vector3()
  sweep(p: T.Vector3, v: T.Vector3, dt: number) {
    const len = v.length() * dt
    if (!len) return 0
    this.ray.set(p, this.dir.copy(v).normalize())
    this.ray.far = len + config.player.radius
    this.hits.length = 0
    for (const mesh of this.nearby(p, p)) {
      const sphere = mesh.geometry.boundingSphere
      if (
        sphere &&
        this.center.copy(sphere.center).applyMatrix4(mesh.matrixWorld).distanceToSquared(p) >
          (sphere.radius * mesh.matrixWorld.getMaxScaleOnAxis() + this.ray.far) ** 2
      )
        continue
      this.ray.intersectObject(mesh, false, this.hits)
    }
    const hit = this.hits[0]
    if (!hit?.face) return 0
    this.normal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld)
    const mesh = hit.object
    const motion = mesh.userData.previousWorld as T.Matrix4 | undefined
    let relative = 0
    if (motion) {
      const prev = this.center
        .copy(hit.point)
        .applyMatrix4(this.inverse.copy(mesh.matrixWorld).invert())
        .applyMatrix4(motion)
      relative = T.MathUtils.clamp(this.dir.subVectors(hit.point, prev).dot(this.normal) / dt, -18, 18)
    }
    const speed = relative - v.dot(this.normal)
    if (speed <= 0) return 0
    v.addScaledVector(this.normal, speed * 1.06)
    if (this.normal.y > 0.74) {
      this.dir
        .set(
          p.x - hit.object.parent!.matrixWorld.elements[12],
          0,
          p.z - hit.object.parent!.matrixWorld.elements[14],
        )
        .normalize()
      v.addScaledVector(this.dir, dt * 20)
    }
    return mesh.userData.striking ? 0 : speed
  }
  constrain(p: T.Vector3) {
    const d = Math.hypot(p.x, p.z)
    if (d > this.radius) {
      p.x *= this.radius / d
      p.z *= this.radius / d
    }
    for (const m of this.feet) {
      if (m.layers.mask === 0) continue
      const b = this.box
        .copy(m.geometry.boundingBox!)
        .applyMatrix4(m.matrixWorld)
        .expandByScalar(config.player.radius)
      if (!b.containsPoint(p)) continue
      const x = Math.abs(b.min.x - p.x) < Math.abs(b.max.x - p.x) ? b.min.x : b.max.x
      const z = Math.abs(b.min.z - p.z) < Math.abs(b.max.z - p.z) ? b.min.z : b.max.z
      if (Math.abs(x - p.x) < Math.abs(z - p.z)) p.x = x
      else p.z = z
    }
  }
}
