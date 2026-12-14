import { Box3, Group, Vector3, Ray, MathUtils, type Mesh } from 'three'
import { randomSource, Sculpt } from './art'
import { config } from './GameConfig'
const arena = config.arenaRadius - 11
const masonry = [
  ['North Cliff', 0, -19, 21, 28, 6, 0, -1],
  ['East Wall', 22, 0, 5, 27, 18, 1, 0],
  ['West Wall', -22, 0, 5, 27, 18, -1, 0],
  ['South Ruin', -12, 22, 11, 22, 6, 0, 1],
  ['Boulder', 21, 20, 6, 7, 7, 0, 0],
  ['Pillar I', 5.9, 12, 2, 6, 2, 0, 0],
  ['Pillar II', -5, -9, 2, 5, 2, 0, 0],
] as const
export class TitanEnvironment {
  readonly root = new Group()
  readonly objects = masonry.map(([id, x, z, w, h, d, nx, nz], i) => {
    const pos = new Vector3(x, 0, z),
      normal = new Vector3(nx, 0, nz),
      group = new Group()
    const art = new Sculpt(randomSource(414 + i)),
      pillar = id.startsWith('Pillar')
    const rows = Math.ceil(h / 3.6),
      cols = Math.ceil(Math.max(w, d) / 5)
    for (let y = 0; y < rows; y++)
      for (let j = 0; j < cols; j++) {
        const wide = w > d,
          u = (j + 0.5) / cols - 0.5
        const center: [number, number, number] = [wide ? u * w : 0, ((y + 0.5) * h) / rows, wide ? 0 : u * d]
        const size: [number, number, number] = [wide ? w / cols : w, h / rows, wide ? d : d / cols]
        art.box(0x444447, center, size.map((n) => n * 0.97) as typeof size)
        art.stone((j + y) % 2 ? 0x606064 : 0x73716a, center, size, [0, 0, 0], 0.038)
      }
    if (pillar)
      for (const y of [0.5, h - 1, h - 0.25]) art.box(0xba9356, [0, y, 0], [w + 0.25, 0.28, d + 0.25])
    const mesh = art.bake(group)
    mesh.userData.solid = true
    this.root.add(group)
    group.position.copy(pos)
    group.updateMatrixWorld(true)
    const bounds = new Box3(new Vector3(x - w / 2, 0, z - d / 2), new Vector3(x + w / 2, h, z + d / 2))
    return {
      id,
      pos,
      normal,
      bounds,
      group,
      mesh,
      stage: 0,
      destructible: pillar,
      usable: !!(nx || nz),
      danger: 1.55,
      reach: 21,
    }
  })
  get meshes(): Mesh[] {
    return this.objects.map((o) => o.mesh)
  }
  reset() {
    for (const o of this.objects) {
      o.stage = 0
      o.group.visible = true
      o.mesh.layers.enable(0)
      o.group.scale.y = 1
      o.group.updateMatrixWorld(true)
    }
  }
  damage(o: Obstacle) {
    o.stage = Math.min(3, o.stage + 1)
    if (o.destructible) {
      o.group.visible = false
      o.mesh.layers.disable(0)
    } else {
      o.group.scale.y = 1 - o.stage * 0.018
      o.group.updateMatrixWorld(true)
    }
  }
  private temp = new Vector3()
  private ray = new Ray()
  covered(from: Vector3, to: Vector3) {
    this.ray.set(from, this.temp.subVectors(to, from).normalize())
    return this.objects.some(
      (o) =>
        o.group.visible &&
        this.ray.intersectBox(o.bounds, this.temp) &&
        from.distanceToSquared(this.temp) < from.distanceToSquared(to),
    )
  }
  clear(point: Vector3, margin = 5, ignore?: Obstacle, breakable = false) {
    if (point.lengthSq() > arena ** 2) return false
    for (const o of this.objects)
      if (
        o !== ignore &&
        o.group.visible &&
        !(breakable && o.destructible) &&
        o.bounds.clampPoint(point, this.temp).distanceToSquared(point) < margin ** 2
      )
        return false
    return true
  }
  path(from: Vector3, to: Vector3, wall?: Obstacle) {
    const steps = Math.ceil(from.distanceTo(to)),
      p = new Vector3()
    for (let j = 1; j <= steps; j++)
      if (!this.clear(p.lerpVectors(from, to, j / steps), 4.5, wall, true)) return false
    return true
  }
  plan(from: Vector3, yaw: number, local: Vector3, back: boolean, range: number, normal?: Vector3) {
    let best: Plan | undefined
    const surface = normal ?? local
    const side = !back && Math.abs(surface.x) > Math.abs(surface.z)
    const facing = back || (!side && surface.z < 0) ? Math.PI : side ? (Math.sign(local.x) * Math.PI) / 2 : 0
    const clearance = side ? 9.4 : facing === 0 ? 5.1 : 4.45
    for (const o of this.objects) {
      if (!o.usable || !o.group.visible || o.bounds.max.y * o.group.scale.y < local.y) continue
      const n = o.normal,
        turn = Math.atan2(n.x, n.z) - facing - yaw,
        delta = Math.atan2(Math.sin(turn), Math.cos(turn))
      if (Math.abs(delta) > 1.65) continue
      const end = o.bounds.clampPoint(from, new Vector3()).addScaledVector(n, -clearance)
      if (n.x) end.z = MathUtils.clamp(end.z, o.bounds.min.z + 5, o.bounds.max.z - 5)
      else end.x = MathUtils.clamp(end.x, o.bounds.min.x + 5, o.bounds.max.x - 5)
      const distance = from.distanceTo(end)
      if (
        distance > Math.min(o.reach, range) ||
        end.clone().sub(from).dot(n) < -0.2 ||
        !this.path(from, end, o)
      )
        continue
      // Reject wall hits where the occupied surface can't reach the wall after leaning.
      if (normal) {
        const predicted = local
          .clone()
          .applyAxisAngle(new Vector3(0, 1, 0), yaw + delta)
          .add(end)
        const lean = Math.max(0, local.y - 14) * (side ? 0.052 : 0.082)
        if (o.bounds.distanceToPoint(predicted) > o.danger + lean + 0.15) continue
      }
      const cost = distance + Math.abs(delta) * 6
      if (!best || cost < best.cost) best = { wall: o, end, delta, cost }
    }
    return best
  }
}
export type Obstacle = TitanEnvironment['objects'][number]
export type Plan = { wall: Obstacle; end: Vector3; delta: number; cost: number }
