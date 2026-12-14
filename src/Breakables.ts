import * as T from 'three'
import { ClimbAnchor } from './ClimbAnchor'
import { Sculpt, randomSource } from './art'
import type { GameEngine } from './GameEngine'
import type { Strike } from './CombatConfig'

const palette = [0x94816c, 0x456282, 0x443442, 0x4d546e, 0x84cfea, 0x8c5440, 0x316472, 0x393046]
const lights = [0xffc366, 0x63dfff, 0xff5728, 0x74beff, 0xcaffff, 0xff843c, 0x41ffdb, 0xffce71]
const surfaces = ['sandstone', 'composite', 'basalt', 'slate', 'glacier', 'alloy', 'hull', 'divine']
const down = new T.Vector3(0, -23, 0)
const V = T.Vector3
type State = 'INTACT' | 'CRACKED' | 'DAMAGED' | 'COLLAPSING' | 'DESTROYED'
export class Landmark {
  readonly id: string
  readonly material: string
  readonly maxHP = 100
  hp = this.maxHP
  stage: State = 'INTACT'
  readonly essential = false
  readonly destructible = true
  readonly bounds = new T.Box3()
  readonly root = new T.Group()
  readonly facade = new T.Group()
  readonly scars = new T.Group()
  readonly stripe = new T.Group()
  readonly ruin = new T.Group()
  readonly anchors: ClimbAnchor[] = []
  readonly proxy: T.Mesh
  readonly ledge: T.Mesh
  private elapsed = 0
  private attack = -1
  private playerHit = -1
  private direction = new V()
  constructor(
    readonly system: Breakables,
    index: number,
    x: number,
    y: number,
    z: number,
    readonly height: number,
  ) {
    const { g, id, root, material } = system,
      side = -Math.sign(x)
    this.material = surfaces[id]
    this.id = this.material + '-' + index
    root.add(this.root)
    this.root.position.set(x, y, z)
    this.root.add(this.facade, this.scars, this.stripe, this.ruin)
    const w = 4,
      h = height,
      a = new Sculpt(),
      stone = palette[id],
      c = lights[id]
    const proxy = (group: T.Group, width: number, height: number, dx = 0) => {
      const m = new T.Mesh(new T.BoxGeometry(width, height, w), material)
      m.userData.landmark = this
      m.position.set(dx, height / 2, 0)
      m.visible = false
      group.add(m)
      return m
    }
    this.proxy = proxy(this.root, w, h)
    this.ledge = proxy(this.ruin, 6, 2.4, side)
    this.ruin.position.set(side * 1.5, id === 6 ? -10 : id === 7 ? -4 : 0, 0)
    this.root.updateMatrixWorld(true)
    const grip = (parent: T.Group, x: number, y: number, fallen = false) => {
      const anchor = new ClimbAnchor(
        this.id + '-' + this.anchors.length,
        parent,
        new V(x, y, 0),
        new V(side, 0, 0),
        'B',
        'REST',
        'flat',
        'field',
      )
      anchor.terrain =
        fallen && id === 4 ? 'WARM PLATFORM' : fallen && id === 6 ? 'AIR POCKET PLATFORM' : 'RUIN'
      anchor.active = anchor.connectable = !fallen
      if (!fallen && this.anchors.length) anchor.connect(this.anchors.at(-1)!)
      this.anchors.push(anchor)
      g.titan.anchors.push(anchor)
      a.box(fallen && id === 4 ? 0xff9143 : 0x68ffdc, [x, y, 0], [0.14, 0.19, 1.63], undefined, true)
    }
    for (let i = 0; i < h / 3; i++) {
      const b = i * 3 + 1.5
      if (id === 0 || id === 2 || id === 3 || id === 4) {
        a.stone(stone, [0, b, 0], [4.35, 3.28, 4.35], [0, 0.08 * i, 0], 0.045)
        for (const s of [-1, 1]) {
          if (id === 4 || id === 2)
            a.add(
              new T.ConeGeometry(0.86, 4, 5),
              i % 2 ? stone : id === 4 ? 0xd6fcff : 0x612e2a,
              [s * 1.7, b + 1, 0.28],
              [0.13, 0, -s * 0.29],
            )
          a.line(c, [-0.82 * s, b - 1.43, s * 2.1], [0.84 * s, b + 0.84, s * 2.11], 0.043)
        }
      } else {
        a.box(stone, [0, b, 0], [4, 2.95, 4])
        for (const s of [-1, 1])
          for (let j = 0; j < 4; j++)
            a.box(
              j % 3 ? c : 0x192842,
              [-1.38 + j * 0.92, b, s * 2.01],
              [0.64, id === 1 ? 1.61 : 0.33, 0.09],
              undefined,
              j % 3 !== 0,
            )
        if (id === 5 || id === 6) a.add(new T.CylinderGeometry(0.38, 0.38, 3, 9), 0x3a3940, [-side * 2, b, 1])
        if (id === 7) a.box(c, [0, b, 2.1], [1.37, 1.37, 0.15], [0, 0, 0.785], true)
      }
      a.box(id === 7 ? 0xc18a40 : 0x373740, [0, b + 1.25, 0], [4.38, 0.36, 4.39])
      grip(this.facade, side * 2.31, b)
    }
    a.bake(this.facade)
    for (const s of [-1, 1])
      for (let j = 0; j < 9; j++) {
        const b = (h * j) / 9,
          v = Math.sin(j * 3.6),
          u = Math.sin((j + 1) * 3.6)
        a.line(0xff8e42, [s * 2.26, b, v], [s * 2.26, b + h / 9, u], 0.077)
        a.line(0xff8e42, [v, b, s * 2.26], [u, b + h / 9, s * 2.26], 0.067)
      }
    a.bake(this.scars)
    for (let j = 0; j < 6; j++) a.box(0xff6037, [0, 0.68 + j * 1.49, 0], [4.52, 0.19, 4.52], [0, 0, 0], true)
    a.add(new T.RingGeometry(4.55, 4.82, 36), 0xff7d33, [0, 0.16, 0], [-Math.PI / 2, 0, 0], true)
    a.bake(this.stripe)
    a.stone(stone, [side, 1, 0], [6.34, 2.3, 4.24], [0, 0, 0], 0.032)
    a.box(id === 4 ? 0xf89743 : stone, [side, 2.19, 0], [6.24, 0.42, 4.15])
    grip(this.ruin, side * 4.26, 1.88, true)
    a.bake(this.ruin)
    this.ruin.visible = this.stripe.visible = this.scars.visible = false
    this.install(this.proxy)
  }
  private install(mesh: T.Mesh) {
    this.system.g.player.collision.register(mesh, true)
    this.bounds.copy(mesh.geometry.boundingBox!).applyMatrix4(mesh.matrixWorld)
  }
  strike(s: Strike, d: T.Vector3) {
    if (this.playerHit === s.serial) return
    this.playerHit = s.serial
    this.damage(s.charged || s.weapon === 'HAMMER' ? 55 : s.weapon === 'PISTOL' ? 18 : 34, d)
  }
  private damage(amount: number, d: T.Vector3) {
    if (!this.hp) return
    this.hp = Math.max(0, this.hp - amount)
    this.direction.copy(d).normalize()
    this.stage = this.hp >= 66 ? 'CRACKED' : this.hp > 0 ? 'DAMAGED' : 'COLLAPSING'
    this.scars.visible = true
    this.stripe.visible = this.hp <= 33
    this.system.g.world.burst(this.root.position)
    this.system.g.sound?.fracture('ON_PART_CRACKED', this.root.position)
    if (!this.hp) this.system.g.combat.tell('붕괴 경고 · 주황색 원에서 이탈')
  }
  step(dt: number) {
    if (this.stage === 'DESTROYED') return
    const { g } = this.system,
      { ai, player: p, beast: b } = g,
      x = ai.action,
      h = ai.hitboxes
    if (this.hp && x?.active && x.serial !== this.attack) {
      let impact: T.Vector3 | undefined
      const test = (q: T.Vector3, r: number) => {
        if (r > 0 && this.bounds.distanceToPoint(q) <= r) impact = q
      }
      if (b) {
        if (x.activeTime > 0.24) {
          test(b.hazards.center, b.hazards.radius)
          if (b.shape === 'pinch' || b.shape === 'both' || b.shape === 'tail' || b.shape === 'dive')
            for (const part of b.t.parts) {
              if (/Pincer|Tail|Stinger|Head/.test(part.name)) test(part.motion.position, 3)
            }
        }
      } else {
        for (let i = 0; i < h.count; i++) test(h.spheres[i].point, h.spheres[i].radius)
        if (x.a.kind === 'quake') test(h.ground, h.radius)
        if (x.a.travel) test(ai.position, 5.25)
        if (h.zone > 0) test(h.danger, h.zone)
      }
      if (impact) {
        this.attack = x.serial
        this.damage(x.a.travel ? 100 : 55, this.direction.subVectors(this.root.position, impact))
      }
    }
    if (this.hp) return
    this.elapsed += dt
    this.facade.rotation.z = 0.016 * Math.sin(this.elapsed * 22)
    if (this.elapsed < 0.84) return
    this.stage = 'DESTROYED'
    this.facade.visible = this.scars.visible = this.stripe.visible = false
    this.ruin.visible = true
    p.collision.unregister(this.proxy)
    for (const a of this.anchors) {
      a.active = a.connectable = a.part === this.ruin
      if (!a.active) {
        if (p.hook.anchor === a) p.hook.release(false, true)
        if (p.climb.current === a || p.climb.target === a || p.climb.leap === a) p.climb.detach()
      }
    }
    this.install(this.ledge)
    this.system.scatter(this, this.direction)
    g.world.burst(this.root.position, true)
    g.sound?.fracture('ON_ARMOR_DETACHED', this.root.position)
    if (this.root.position.distanceTo(p.position) < 22) g.view.shake = Math.max(g.view.shake, 0.19)
  }
  dispose() {
    const p = this.system.g.player
    p.collision.unregister(this.proxy)
    p.collision.unregister(this.ledge)
    for (const a of this.anchors) {
      a.active = a.connectable = false
      const j = p.climb.anchors.indexOf(a)
      if (j >= 0) p.climb.anchors.splice(j, 1)
    }
  }
}

export class Breakables {
  readonly root = new T.Group()
  readonly material = new T.MeshBasicMaterial()
  readonly structures: Landmark[] = []
  readonly horizon = new T.Group()
  private rand = randomSource(123)
  private chips = new T.InstancedMesh(
    new T.DodecahedronGeometry(1),
    new T.MeshStandardMaterial({ flatShading: true }),
    180,
  )
  private bodies = Array.from({ length: 180 }, (_, i) => ({
    life: 0,
    hit: false,
    v: new V(),
    p: new V(),
    size: i < 12 ? 0.86 : i < 36 ? 0.44 : 0.129,
    floor: 0,
  }))
  private sample = new T.Object3D()
  private normal = new V()
  private cap = 60
  count = 0
  large = 0
  medium = 0
  constructor(
    readonly g: GameEngine,
    readonly id: number,
  ) {
    g.combat.destruction.debris.reserved = (large) => (large ? this.large : this.medium)
    this.root.add(this.horizon, this.chips)
    this.chips.count = 0
    this.chips.frustumCulled = false
    this.chips.material.color.setHex(palette[id])
    g.world.scene.add(this.root)
    const radius = [16, 18, 18, 35, 33, 38, 39, 61][id]
    for (let j = 0; j < 4; j++) {
      const x = (j % 2 ? 1 : -1) * radius,
        z = (j < 2 ? 1 : -1) * radius * 0.52
      const y = id === 6 ? 97 : id === 7 ? 28 + j * 22 : 0
      this.structures.push(new Landmark(this, j, x, y, z, id === 3 ? 27 : id === 7 ? 18 : j < 2 ? 12 : 15))
    }
    const a = new Sculpt(this.rand),
      c = lights[id]
    for (let i = 0; i < 22; i++) {
      const ang = i * 2.4,
        r = (id < 3 ? 58 : id === 7 ? 355 : 184) + this.rand() * 29,
        x = Math.cos(ang) * r,
        z = Math.sin(ang) * r
      const h = this.rand() * 32 + 12
      if (id === 1 || id === 5) {
        a.box(palette[id], [x, h * 0.5, z], [9, h, 9])
        for (let j = 0; j < h - 1; j += 3)
          for (const s of [-1, 1]) a.box(c, [x, j + 1, z + s * 4.6], [7, 0.31, 0.11], undefined, true)
        if (id === 5)
          for (let j = 0; j < 3; j++)
            a.add(new T.CylinderGeometry(1, 1.64, 18, 9), 0x574340, [x + j * 3, h + 7, z])
      } else if (id === 6) {
        a.stone(0x335566, [x, 99, z], [22, 6, 8], [0, ang, 0.17])
        a.line(c, [x, 99, z], [x + 2, 119, z], 0.29)
        a.box(0x557378, [x, 104, z], [7, 7, 6])
      } else if (id === 7) {
        a.ring(c, [x, h * 3, z], 33, 0.42, true)
        for (let j = -2; j <= 2; j++)
          a.box(0x443945, [x + j * 9, h * 3, z], [5, 45 - Math.abs(j) * 8, 7], [0, 0, -j * 0.17])
      } else {
        a.add(new T.ConeGeometry(18, h * 2, 7), palette[id], [x, 1, z], [0.15, 0, 0.24])
        if (id === 2) a.line(c, [x, h * 0.91, z], [x + 5, h + 8, z], 0.49)
        if (id === 3) a.stone(palette[id], [x, h + 27, z], [9, 17, 7])
        if (id === 4) a.add(new T.ConeGeometry(7, h, 5), 0xb3e3f6, [x + 9, h * 0.74, z], [0, 0, 0.32])
      }
    }
    a.bake(this.horizon)
  }
  quality(q: number, debt: number, amount: number) {
    this.horizon.visible = q > 0 && debt < 5
    this.cap = 36 + (debt === 6 ? 0 : Math.round([18, 44, 88, 144][q] * amount))
  }
  scatter(o: Landmark, dir: T.Vector3) {
    this.count = 1
    const debris = this.g.combat.destruction.debris
    const random = randomSource(489 + this.structures.indexOf(o))
    for (let i = 0; i < 36; i++) {
      const large = i < 3,
        medium = i >= 3 && i < 9
      const b = this.bodies.find(
        (f, j) => !f.life && (large ? j < 12 : medium ? j >= 12 && j < 36 : j >= 36 && j < this.cap),
      )
      if (!b) continue
      if (large) this.large++
      else if (medium) this.medium++
      b.p.copy(o.root.position)
      b.p.y += o.height * (0.3 + 0.65 * random())
      b.floor = this.id === 6 ? 86 : this.id === 7 ? o.root.position.y - 28 : 0
      b.v.set(random() * 7 - 3.5, random() * 4, random() * 7 - 3.5).addScaledVector(dir, 3)
      b.hit = false
      b.life = large ? 5 : medium ? 3 : 1.4
    }
    debris.reserve(true, this.large)
    debris.reserve(false, this.medium)
  }
  step(dt: number) {
    if (!this.g.hunt.fighting) return
    for (const o of this.structures) o.step(dt)
    if (!this.count) return
    const p = this.g.player
    this.large = this.medium = this.count = 0
    for (const b of this.bodies) {
      if (!b.life) continue
      b.life = Math.max(0, b.life - dt)
      if (!b.life) continue
      if (b.size > 0.8) this.large++
      else if (b.size > 0.4) this.medium++
      b.v.addScaledVector(p.field?.gravity.vector ?? down, dt)
      b.p.addScaledVector(b.v, dt)
      if (b.size > 0.4 && b.p.y < b.floor + b.size) {
        b.p.y = b.floor + b.size
        if (b.v.y < -6 && b.size > 0.8) {
          this.g.world.burst(b.p)
          this.g.sound?.fracture('LAND', b.p)
        }
        b.v.y = Math.abs(b.v.y) * 0.24
        b.v.multiplyScalar(0.71)
      }
      if (b.size > 0.8) {
        for (const s of this.structures)
          if (s.bounds.containsPoint(b.p)) {
            const n = this.normal.subVectors(b.p, s.root.position).setY(0).normalize()
            if (b.v.dot(n) < 0) b.v.reflect(n)
          }
        if (!b.hit && b.v.y < -4 && b.p.distanceToSquared(p.position) < 1.37) {
          b.hit = true
          p.survival.damage(6, 'ENVIRONMENT_DAMAGE')
        }
      }
      this.sample.position.copy(b.p)
      this.sample.rotation.set(b.life * 3, b.p.x, b.life)
      this.sample.scale.setScalar(b.size * Math.min(1, b.life * 3))
      this.sample.updateMatrix()
      this.chips.setMatrixAt(this.count++, this.sample.matrix)
    }
    this.chips.count = this.count
    this.chips.instanceMatrix.needsUpdate = true
  }
  dispose() {
    this.g.combat.destruction.debris.reserved = undefined
    this.root.removeFromParent()
    for (const o of this.structures) o.dispose()
    this.root.traverse((m) => {
      if (m instanceof T.Mesh) m.geometry.dispose()
    })
    this.chips.dispose()
    this.chips.material.dispose()
    this.material.dispose()
  }
}
