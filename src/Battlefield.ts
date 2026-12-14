import * as T from 'three'
import type { GameEngine } from './GameEngine'
import { ClimbAnchor } from './ClimbAnchor'
import { Sculpt, randomSource } from './art'
import { lava, springs, vents } from './BossField'

export class Battlefield {
  private root = new T.Group()
  private restore: (() => void)[] = []
  private gas = new T.InstancedMesh(
    new T.ConeGeometry(2.6, 8, 9),
    new T.MeshBasicMaterial({ color: 0xff9324, transparent: true, opacity: 0.55 }),
    4,
  )
  private temp = new T.Object3D()
  private stone = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true })
  private glow = new T.MeshBasicMaterial({ vertexColors: true })
  private particles = new T.Points(
    new T.BufferGeometry(),
    new T.PointsMaterial({ size: 0.16, transparent: true, opacity: 0.76 }),
  )
  private metal = false
  private smoke?: T.InstancedMesh
  private tint = new T.Color()
  constructor(private g: GameEngine) {
    const { scene, ruins } = g.world,
      b = g.hunt.boss,
      rand = randomSource(815),
      art = new Sculpt(rand)
    scene.add(this.root)
    const solid = (x: number, y: number, z: number, w: number, h: number, d: number) => {
      const m = new T.Mesh(new T.BoxGeometry(w, h, d), this.stone)
      m.visible = false
      m.position.set(x, y, z)
      this.root.add(m)
      m.updateMatrixWorld(true)
      g.player.collision.register(m, true)
      this.restore.push(() => g.player.collision.unregister(m))
    }
    const ancient = b.model === 'stone'
    this.metal = b.model === 'iron'
    if (!ancient) {
      const fog = scene.fog,
        sky = scene.background
      scene.fog = new T.FogExp2(this.metal ? 0x172e51 : 0x7a231a, 0.011)
      scene.background = new T.Color(this.metal ? 0x0e2248 : 0xab3622)
      for (const o of scene.children) {
        if (o.userData.ancient) {
          o.visible = false
          this.restore.push(() => (o.visible = true))
        }
        if (o instanceof T.Light) {
          const color = o.color.clone()
          o.color.setHex(this.metal ? 0x9dbffe : 0xff9869)
          this.restore.push(() => o.color.copy(color))
        }
      }
      ruins.layers.disable(0)
      g.player.collision.radius = this.metal ? 110 : 130
      this.restore.push(() => {
        scene.fog = fog
        scene.background = sky
        ruins.layers.enable(0)
        g.player.collision.radius = 36
      })
      const floor = new T.Mesh(
        new T.PlaneGeometry(300, 300),
        new T.MeshStandardMaterial({ color: this.metal ? 0x29354a : 0x332734, roughness: 0.82 }),
      )
      floor.rotation.x = -Math.PI / 2
      floor.position.y = -0.035
      floor.receiveShadow = true
      this.root.add(floor)
      for (const o of g.terrain.objects) {
        const old = o.mesh.material
        const mat = new T.MeshStandardMaterial({ color: this.metal ? 0x243952 : 0x31252e, roughness: 0.65 })
        o.mesh.material = mat
        if (o.destructible) {
          const old = o.mesh.geometry,
            dim = o.bounds.getSize(new T.Vector3())
          const geometry = this.metal
            ? new T.BoxGeometry(dim.x, dim.y, dim.z)
            : new T.CylinderGeometry(0.7, 1.2, dim.y, 6)
          geometry.translate(0, dim.y * 0.5, 0)
          geometry.computeBoundingBox()
          o.mesh.geometry = geometry
          const accent = new T.Mesh(
            new T.BoxGeometry(1.9, 0.26, 2.06),
            new T.MeshBasicMaterial({ color: this.metal ? 0x68eeff : 0xff7c3a }),
          )
          accent.position.y = dim.y * 0.78
          o.mesh.add(accent)
          this.restore.push(() => {
            accent.removeFromParent()
            accent.geometry.dispose()
            accent.material.dispose()
            o.mesh.geometry = old
            geometry.dispose()
          })
        }
        this.restore.push(() => {
          o.mesh.material = old
          mat.dispose()
        })
      }
      for (let j = 0; j < 112; j++) {
        const a = j * 2.4,
          r = 49 + rand() * 82,
          x = r * Math.sin(a),
          z = r * Math.cos(a),
          h = 14 + rand() * rand() * 73
        if (this.metal) {
          art.box(0x203049, [x, h * 0.5, z], [9, h, 8], [0, a, 0.04 * rand()])
          for (let k = 0; k < h / 3; k++)
            if (rand() > 0.32)
              art.box(k % 4 ? 0x2c80b2 : 0xf5bc66, [x, k * 3, z], [9.2, 0.46, 8.21], [0, a, 0], true)
          art.line(0x8da9bf, [x, h, z], [x, h + 6, z], 0.18, false)
        } else {
          art.add(
            new T.CylinderGeometry(2, rand() * 7 + 6, h, 6),
            0x30232e,
            [x, h * 0.38, z],
            [rand() * 0.15, a, rand() * 0.2],
          )
          if (j % 6 === 0) art.add(new T.CylinderGeometry(5, 24, h * 0.8, 8), 0x51212a, [x, h * 0.35, z])
        }
      }
      for (const s of [-1, 1]) {
        for (let k = 0; k < 16; k++) {
          const z = 7 * k - 56
          if (this.metal) {
            art.box(0xb4c2c5, [s * 6, 0.018, z], [0.2, 0.02, 3])
            if (k % 3 === 0) {
              solid(s * 16, 1, z, 3, 2, 5)
              art.box(0x813e37, [s * 16, 0.61, z], [3, 1.3, 5])
              art.box(0x1c2433, [s * 16, 1.63, z], [2.55, 1, 2.6])
              art.box(0xff5032, [s * 16, 0.8, z + 2.55], [2, 0.17, 0.05], [0, 0, 0], true)
            }
          } else {
            art.stone(0x40313b, [s * (20 + rand() * 16), -0.34, z], [3 + rand() * 5, 1.1, 3.4])
          }
        }
        if (this.metal) {
          solid(s * 37, 14, 0, 9, 1.8, 125)
          art.box(0x293447, [s * 37, 14, 0], [9, 1.8, 125])
          for (let k = -3; k < 4; k++) art.box(0x324055, [s * 37, 7, k * 18], [3, 14, 4])
          for (let k = 0; k < 4; k++) {
            const x = s * (27 + k * 5),
              z = 28 - k * 18
            solid(x, 13, z, 7, 26, 8)
            art.box(0x172538, [x, 13, z], [7, 26, 8])
            art.box(k % 2 ? 0xe44182 : 0x29d4ff, [x - s * 3.55, 19, z], [0.1, 8, 6], [0, 0, 0], true)
            for (let n = -1; n <= 1; n++)
              art.box(0x1e2635, [x - s * 3.67, 19 + n * 1.6, z], [0.11, 0.36, 4], [0.34, 0, 0])
          }
        }
        for (const z of [16, -14]) {
          const x = s * 15
          solid(x, 7, z, 3.6, 14, 3.8)
          let lower: ClimbAnchor | undefined
          if (this.metal) art.box(0x455f7a, [x, 7, z], [3.6, 14, 3.8])
          else art.add(new T.CylinderGeometry(1.7, 2.32, 14, 7), 0x412f37, [x, 7, z])
          for (const y of [5, 10, 14]) {
            const point = new T.Vector3(x - s * 2.06, y, z)
            const a = new ClimbAnchor(
              'FIELD-' + x + '-' + z + '-' + y,
              this.root,
              point,
              new T.Vector3(-s, 0, 0),
              'D',
              'REST',
              'flat',
              'field',
            )
            a.terrain = this.metal ? 'EXPOSED FRAME' : 'COOLING PLATFORM'
            if (lower) a.connect(lower)
            a.maxDistance = 5.2
            lower = a
            g.titan.anchors.push(a)
            this.restore.push(() => {
              const i = g.titan.anchors.indexOf(a)
              if (i >= 0) g.titan.anchors.splice(i, 1)
            })
            art.box(0x61ffde, point.toArray(), [0.53, 0.29, 2.46], [0, 0, 0], true)
          }
        }
      }
      if (!this.metal) {
        for (const [x, z, w, d] of lava) {
          art.box(0xee370e, [x, 0.04, z], [w, 0.04, d], [0, 0, 0], true)
          for (let k = 0; k < 14; k++)
            art.box(
              0xff9a23,
              [x + (rand() - 0.5) * w * 0.83, 0.07, z + (rand() - 0.5) * d * 0.83],
              [w * 0.13, 0.04, d * 0.08],
              [0, 0, 0],
              true,
            )
        }
        for (const [x, z] of springs)
          art.add(new T.TorusGeometry(3.2, 0.15, 6, 32), 0x66f5ce, [x, 0.1, z], [Math.PI / 2, 0, 0], true)
        for (const [x, z] of vents)
          art.add(new T.TorusGeometry(2.6, 0.13, 6, 14), 0xff6831, [x, 0.1, z], [Math.PI / 2, 0, 0], true)
        this.gas.frustumCulled = false
        this.root.add(this.gas)
      }
      if (!this.metal) {
        for (const s of [-1, 1]) {
          const x = s * 32,
            z = -43
          art.add(new T.CylinderGeometry(6, 27, 33, 13), 0x4c1e24, [x, 16, z])
          art.add(new T.TorusGeometry(6, 0.6, 6, 16), 0xff9829, [x, 32.5, z], [Math.PI / 2, 0, 0], true)
          for (let j = 0; j < 11; j++) {
            const dx = Math.sin(j * 2.4),
              dz = Math.cos(j * 2.4)
            art.line(0xff641c, [x + 6 * dx, 32.5, z + 6 * dz], [x + 19 * dx, 12.5, z + 19 * dz], 0.3)
          }
        }
      }
      const points = Array.from({ length: 2400 }, (_, j) => (j % 3 === 1 ? rand() * 52 : rand() * 76 - 38))
      this.particles.geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
      this.particles.material.color.setHex(this.metal ? 0x7cddff : 0xff9737)
      this.smoke = new T.InstancedMesh(
        new T.IcosahedronGeometry(1),
        new T.MeshBasicMaterial({ transparent: true, opacity: 0.46, depthWrite: false }),
        40,
      )
      this.smoke.frustumCulled = false
      this.root.add(this.particles, this.smoke)
    } else {
      for (const r of [7, 7.5, 13, 13.3])
        art.add(new T.TorusGeometry(r, 0.043, 5, 48), 0xb78b55, [0, 0.052, 0], [Math.PI / 2, 0, 0], true)
      for (const s of [-1, 1]) {
        art.stone(0x897966, [s * 9, 10, -27], [5, 21, 5])
        for (let j = 0; j < 6; j++)
          art.box(0xb99a64, [s * 9, j * 3 + 2, -24.4], [2.5, 0.12, 0.17], [0, 0, s * 0.24], true)
        art.add(new T.CylinderGeometry(1.65, 2, 14, 10), 0x776c60, [s * 24, 1.4, 19], [0, 0, s * 1.46])
      }
      art.stone(0x7c7565, [0, 21, -27], [26, 3.3, 6])
    }
    art.bake(this.root, this.stone)
    for (const m of this.root.children)
      if (m instanceof T.Mesh && m.material.vertexColors && m.material !== this.stone) m.material = this.glow
  }
  update(time: number, energy: number) {
    if (this.smoke) {
      const smoke = this.smoke
      for (let i = 0; i < smoke.count; i++) {
        const u = (time * 0.31 + i * 0.133) % 1,
          s = i % 2 ? 1 : -1
        const width = this.metal ? 0.48 + u * 1.1 : 2 + u * 4
        this.temp.position.set(
          s * (this.metal ? 16 : 32) + Math.sin(i * 4.25) + u * u * 5,
          (this.metal ? 1 : 32) + u * (this.metal ? 9 : 20),
          this.metal ? (i % 4 < 2 ? 7 : -14) : -43,
        )
        this.temp.scale.setScalar(width * (1 - u * u))
        this.temp.rotation.set(u, i, u * 2)
        this.temp.updateMatrix()
        smoke.setMatrixAt(i, this.temp.matrix)
        smoke.setColorAt(i, this.tint.setHex(u < 0.28 ? 0xff771a : 0x272531))
      }
      smoke.instanceMatrix.needsUpdate = true
      if (smoke.instanceColor) smoke.instanceColor.needsUpdate = true
    }
    this.glow.color.setScalar(0.5 + energy * 0.45 + 0.11 * Math.sin(time * (this.metal ? 17 : 3)))
    this.particles.position.y = 3 * Math.sin(time * 0.6)
    if (this.g.hunt.boss.model !== 'magma') return
    for (const [j, [x, z]] of vents.entries()) {
      const u = (time + j * 2) % 10
      this.temp.position.set(x, u > 8 ? 4 : 0.1, z)
      this.temp.scale.set(1, u > 8 ? 1 : u > 6 ? 0.1 : 0.001, 1)
      this.temp.updateMatrix()
      this.gas.setMatrixAt(j, this.temp.matrix)
    }
    this.gas.instanceMatrix.needsUpdate = true
  }
  dispose() {
    this.root.removeFromParent()
    if (!this.gas.parent) {
      this.gas.dispose()
      this.gas.geometry.dispose()
      this.gas.material.dispose()
    }
    if (!this.particles.parent) {
      this.particles.geometry.dispose()
      this.particles.material.dispose()
    }
    this.root.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Points) {
        o.geometry.dispose()
        o.material.dispose()
        if (o instanceof T.InstancedMesh) o.dispose()
      }
    })
    for (const undo of this.restore) undo()
  }
}
