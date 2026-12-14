import * as T from 'three'
import { Sculpt, randomSource, type XYZ } from './art'
import type { TitanBodyPart } from './TitanBodyPart'
import type { PartDamage } from './PartDamage'
import { ClimbAnchor, type Route, type Kind } from './ClimbAnchor'
import { Zone } from './Structure'
import { stone } from './BossConfig'

const shape: Record<string, [XYZ, XYZ]> = {
  Pelvis: [
    [0, 0, 0],
    [8.2, 3.8, 4.25],
  ],
  Abdomen: [
    [0, 1.5, 0],
    [6.4, 4.1, 3.95],
  ],
  Chest: [
    [0, 3, 0],
    [10.8, 6.5, 5.55],
  ],
  Neck: [
    [0, 0.45, 0],
    [3.7, 2.2, 3.5],
  ],
  Head: [
    [0, 2, 0],
    [4.8, 4.45, 4.45],
  ],
  Shoulder: [
    [0.86, 0.3, 0],
    [4.7, 4.4, 5.26],
  ],
  Arm: [
    [0, -2, 0],
    [3.2, 5.45, 3.68],
  ],
  Forearm: [
    [0, -2.4, 0],
    [3.87, 4.96, 4.3],
  ],
  Hand: [
    [0, -1, 0],
    [3.16, 2.75, 3.3],
  ],
  Thigh: [
    [0, -2.2, 0],
    [3.89, 5.8, 4.1],
  ],
  Knee: [
    [0, -0.45, 0],
    [4.11, 2.66, 4.25],
  ],
  Calf: [
    [0, -2.42, 0],
    [3.34, 5.57, 3.83],
  ],
  Ankle: [
    [0, -0.13, 0.85],
    [4.15, 2.12, 5.7],
  ],
}
const dark = 0x162132,
  steel = 0x7793aa,
  ice = 0x55f2ff,
  ember = 0xff6317,
  black = 0x211b29
const axis: XYZ = [Math.PI / 2, 0, 0]

// The common biped has socket transforms. Each rig supplies its own geometry,
// hit surfaces, moving mechanisms and independent ledge graph.
export class BossRig {
  private restore: (() => void)[] = []
  private attached: T.Object3D[] = []
  private material = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true })
  private lights = new Map<TitanBodyPart, T.MeshBasicMaterial>()
  private motors: { obj: T.Object3D; id: string; rate: number }[] = []
  private rods: T.Object3D[] = []
  private bridge: ClimbAnchor[] = []
  private time = 0
  private barrier?: T.Mesh<T.SphereGeometry, T.MeshBasicMaterial>
  private vents: { obj: T.Mesh; id: string }[] = []
  private ledges: { hold: ClimbAnchor; mesh: T.Mesh }[] = []
  detail(camera: T.Camera) {
    for (const { hold, mesh } of this.ledges)
      mesh.visible = hold.active && camera.position.distanceToSquared(hold.world) < (hold.rest ? 32 : 21) ** 2
    for (const m of this.motors)
      m.obj.visible = camera.position.distanceToSquared(m.obj.getWorldPosition(this.focus)) < 48 ** 2
  }
  private focus = new T.Vector3()
  private get metal() {
    return this.d.boss.model === 'iron'
  }
  constructor(private d: PartDamage) {
    const t = d.titan,
      b = d.boss
    if (b === stone) return
    this.material.metalness = this.metal ? 0.63 : 0.08
    this.material.roughness = this.metal ? 0.31 : 0.88
    const previous = t.anchors.slice()
    t.anchors.length = 0
    this.restore.push(() => {
      t.anchors.splice(0, t.anchors.length, ...previous)
    })
    t.variant = b.model
    if (!this.metal)
      for (const { s, shoulder } of t.sides) {
        const id = (s === 1 ? 'R' : 'L') + ' Vent'
        const zone = new Zone(id, shoulder)
        zone.center.set(2 * s, 3, -1.4)
        zone.titanId = b.id
        zone.max = zone.durability = Math.round(b.hp.Vent * d.rules.hp)
        d.zones.set(id, zone)
        this.restore.push(() => d.zones.delete(id))
      }
    const rand = randomSource(this.metal ? 82 : 101)
    for (const part of t.parts) {
      for (const child of part.children) {
        if (
          child === part.surface ||
          child instanceof T.Group ||
          child.userData.zone ||
          child.userData.fracture
        )
          continue
        const mask = child.layers.mask
        child.layers.disable(0)
        this.restore.push(() => (child.layers.mask = mask))
      }
      const name = part.name.replace(/^[LR] /, ''),
        side = part.name.startsWith('L ') ? -1 : 1
      const [[ox, y, z], [w, h, depth]] = shape[name],
        x = ox * side,
        front = z + depth * 0.5
      const a = new Sculpt(rand)
      if (this.metal) {
        a.box(dark, [x, y, z], [w * 0.91, h, depth * 0.88])
        for (const s of [-1, 1]) {
          a.box(steel, [x + s * w * 0.32, y, z], [w * 0.34, h * 0.82, depth], [0, 0, s * 0.05])
          a.line(
            ice,
            [x + s * w * 0.22, y - h * 0.32, front + 0.02],
            [x + s * w * 0.22, y + h * 0.32, front + 0.02],
            0.04,
          )
          a.box(0x465871, [x, y + h * 0.38 * s, z], [w, h * 0.13, depth * 0.91])
        }
        a.box(0x4a6481, [x, y, z], [w * 0.33, h * 0.68, depth * 0.98])
        if (name === 'Chest') {
          for (const s of [-1, 1]) {
            a.box(dark, [s * 4.4, 5.14, -2.2], [2.18, 5.5, 2.55], [0.22, 0, 0])
            for (let k = 0; k < 4; k++)
              a.box(0xec463a, [s * 4.4, 6.7 - k * 0.4, -0.89], [1.36, 0.15, 0.12], [0, 0, 0], true)
          }
          this.rotor(part, 'Back', [0, 3, -3.59], 1.4, 4)
        }
        if (name === 'Head') {
          a.box(0xc7d3de, [0, 3.77, 0], [5.5, 1.41, 4.6])
          a.box(0x061126, [0, 1.02, 2.25], [4.5, 0.74, 0.31])
          a.box(0xff435e, [0, 1.02, 2.43], [3.8, 0.16, 0.06], [0, 0, 0], true)
          for (const s of [-1, 1])
            a.box(steel, [s * 2.5, 3.41, -0.6], [0.42, 3.6, 1.15], [-0.31, 0, s * 0.12])
        }
        if (name === 'Hand')
          for (let j = -2; j < 3; j++)
            a.box(steel, [j * 0.63, -2.67, 0.3], [0.5, 1.68, 1.24], [-0.17, 0, j * 0.06])
        if (name === 'Thigh' || name === 'Calf') {
          const piston = new T.Mesh(new T.CylinderGeometry(0.32, 0.32, 3.25, 10), this.material)
          piston.position.set(side * 1.7, -2.49, 1.2)
          part.add(piston)
          this.attached.push(piston)
          this.rods.push(piston)
          a.line(0x263445, [side * 1.7, -2.4, 1.2], [side * 1.7, -4.4, 1.2], 0.48, false)
        }
        if (name === 'Knee' || name === 'Shoulder') {
          a.add(new T.CylinderGeometry(1.67, 1.67, w + 0.52, 16), dark, [x, y, z], [0, 0, Math.PI / 2])
          this.rotor(part, part.name, [x, y, front + 0.07], 1.19, side * 1.2)
        }
        if (name === 'Forearm')
          for (let j = -1; j <= 1; j++)
            a.add(new T.CylinderGeometry(0.38, 0.52, 3, 10), 0xb4c8db, [side * 2, -2.7, j * 0.85])
      } else {
        a.stone(black, [x, y, z], [w * 0.96, h * 1.1, depth * 0.93], [0, 0, 0], 0.09)
        for (let j = 0; j < 18; j++) {
          const angle = j * 2.4,
            height = (rand() - 0.5) * h * 0.88
          a.add(
            new T.DodecahedronGeometry(w * (0.1 + rand() * 0.094)),
            j % 3 ? 0x342c37 : 0x514044,
            [x + w * 0.386 * Math.sin(angle), y + height, z + depth * 0.32 * Math.cos(angle)],
            [rand(), angle, rand()],
            false,
            0.22,
          )
        }
        for (const s of [-1, 1]) {
          let last: XYZ = [x + s * 0.18 * w, y - h * 0.46, front]
          for (let j = 1; j <= 7; j++) {
            const point: XYZ = [x + s * w * (0.1 + 0.19 * rand()), y - h * 0.46 + h * 0.128 * j, front + 0.04]
            a.line(j % 3 ? ember : 0xffcd52, last, point, 0.038 + 0.048 * rand())
            if (j % 3 === 1)
              a.line(ember, point, [point[0] + s * w * 0.14, point[1] + 0.31, front - 0.02], 0.033)
            last = point
          }
        }
        if (name === 'Shoulder' || name === 'Chest') {
          for (const s of name === 'Chest' ? [-1, 1] : [side]) {
            const pos: XYZ = [s * (name === 'Chest' ? 3 : 1.55), name === 'Chest' ? 6 : 2, -1.4]
            a.add(new T.CylinderGeometry(0.93, 1.82, 3.1, 7, 1, true), black, pos, [0, 0, -s * 0.36])
            a.add(
              new T.CylinderGeometry(0.79, 0.86, 0.23, 9),
              ember,
              [pos[0] + s * 0.5, pos[1] + 1.36, pos[2]],
              [0, 0, -s * 0.36],
              true,
            )
          }
        }
        if (name === 'Head')
          for (const s of [-1, 1]) {
            a.add(new T.ConeGeometry(1, 4.75, 6), black, [s * 2.42, 3.5, 0], [0.05, 0, -s * 0.63])
            a.line(0xffc321, [s * 0.2, 1.25, 2.31], [s * 1.86, 1.69, 2.32], 0.113)
          }
        if (name === 'Hand')
          for (let k = -1; k <= 1; k++)
            a.add(
              new T.ConeGeometry(0.6, 2.6, 6),
              black,
              [k * 1.07, -2.1, 0.62],
              [Math.PI - 0.38, 0, k * 0.23],
            )
      }
      if (name === 'Chest' || name === 'Head') {
        const y = name === 'Chest' ? 3.1 : 3.12,
          z = name === 'Chest' ? 3.25 : 2.43,
          r = name === 'Chest' ? 1.28 : 0.65
        a.ring(dark, [0, y, z], r, 0.18)
        a.add(new T.CylinderGeometry(r * 0.83, r * 0.83, 0.23, 10), this.metal ? ice : ember, [0, y, z], axis)
        a.ring(this.metal ? ice : 0xffce49, [0, y, z + 0.14], r * 0.77, 0.13, true)
      }
      const shell = new T.Group(),
        mesh = a.bake(shell, this.material)
      const orig = part.surface,
        geometry = orig.geometry,
        mat = orig.material
      orig.geometry = mesh.geometry
      orig.material = this.material
      orig.geometry.computeBoundingBox()
      this.restore.push(() => {
        orig.geometry.dispose()
        orig.geometry = geometry
        orig.material = mat
      })
      for (const obj of shell.children.slice())
        if (obj !== mesh && obj instanceof T.Mesh) {
          const light = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
          obj.material = light
          this.lights.set(part, light)
          part.add(obj)
          this.attached.push(obj)
        }
    }
    for (const z of d.zones.values())
      if (z.plate) {
        const plate = z.plate,
          old = plate.material
        const outer = new T.MeshStandardMaterial({
          color: this.metal ? 0x354c6a : 0x38212a,
          metalness: this.material.metalness,
          roughness: this.material.roughness,
          flatShading: true,
        })
        plate.material = outer
        this.restore.push(() => {
          plate.material = old
          outer.dispose()
        })
        for (const child of plate.children) {
          const visible = child.visible
          child.visible = false
          this.restore.push(() => (child.visible = visible))
        }
        const a = new Sculpt(rand),
          w = z.dimensions.x,
          h = z.dimensions.y,
          f = z.type === 'Back' ? -1 : 1,
          m = f * z.dimensions.z * 0.73
        const accent = this.metal ? ice : ember
        for (const s of [-1, 1]) {
          if (this.metal) a.box(steel, [s * w * 0.37, 0, m], [w * 0.19, h * 0.9, 0.12])
          else a.stone(black, [s * w * 0.32, 0, m], [w * 0.35, h, 0.27], [0, 0, s * 0.16])
          a.line(
            accent,
            [s * w * 0.45, -h * 0.31, m + f * 0.16],
            [s * w * 0.26, h * 0.26, m + f * 0.16],
            0.042,
          )
        }
        if (z.type === 'Shoulder' || z.id === 'Head' || z.id === 'Chest') {
          a.ring(accent, [0, 0, m + 0.18], Math.min(w, h) * 0.38, 0.09, true, this.metal ? 24 : 7)
          if (!this.metal) {
            for (let j = 0; j < 7; j++) {
              const angle = j * 2.4,
                x = Math.cos(angle),
                y = Math.sin(angle)
              a.line(
                j % 2 ? ember : 0xffc666,
                [0, 0, m + 0.23],
                [x * w * 0.48, y * h * 0.43, m + 0.24],
                0.045,
              )
            }
          } else if (z.type === 'Head')
            a.box(0xff5145, [0, -0.13, m + 0.24], [2.2, 0.14, 0.18], [0, 0, 0], true)
          if (z.type === 'Shoulder') {
            a.add(new T.OctahedronGeometry(0.73), accent, [0, 0, m + 0.22], [0, 0, 0], true)
            this.rotor(plate, z.id, [0, 0, m + 0.24], 1.06, this.metal ? 1.4 : 0.23)
          }
        }
        const layer = new T.Group()
        a.bake(layer, this.material)
        plate.add(layer)
        this.attached.push(layer)
      }
    this.barrier = new T.Mesh(
      new T.SphereGeometry(1, 18, 12),
      new T.MeshBasicMaterial({
        color: this.metal ? ice : ember,
        wireframe: true,
        transparent: true,
        opacity: 0.19,
        depthWrite: false,
      }),
    )
    this.barrier.scale.set(2.53, 2.19, 1.15)
    this.barrier.position.set(0, 3, 3.12)
    t.chest.add(this.barrier)
    this.attached.push(this.barrier)
    for (const { shoulder, s } of t.sides)
      if (!this.metal) {
        const obj = new T.Mesh(
          new T.TorusGeometry(0.88, 0.18, 6, 10),
          new T.MeshBasicMaterial({ color: 0xffb438 }),
        )
        obj.position.set(s * 2.05, 3.38, -1.4)
        obj.rotation.set(Math.PI / 2, 0, -s * 0.36)
        shoulder.add(obj)
        this.attached.push(obj)
        this.vents.push({ obj, id: (s === 1 ? 'R' : 'L') + ' Vent' })
      }
    t.root.scale.setScalar(b.height / 30)
    this.routes()
    t.articulation = (dt) => this.animate(dt)
    t.update(0)
  }
  private rotor(part: T.Object3D, id: string, at: XYZ, r: number, rate: number) {
    const obj = new T.Group(),
      a = new Sculpt()
    for (let j = 0; j < 8; j++) {
      const q = (j * Math.PI) / 4
      a.box(
        this.metal ? steel : black,
        [Math.cos(q) * r * 0.74, Math.sin(q) * r * 0.74, 0],
        [r * 0.57, 0.23, 0.12],
        [0, 0, q + 0.34],
      )
    }
    a.ring(this.metal ? ice : ember, [0, 0, 0], r, 0.038, true)
    a.bake(obj, this.material)
    obj.position.set(...at)
    part.add(obj)
    this.attached.push(obj)
    this.motors.push({ obj, rate, id })
  }
  private routes() {
    const t = this.d.titan,
      scale = t.root.scale.y
    for (const b of t.sides) {
      const s = b.s,
        prefix = s === 1 ? 'R' : 'L'
      const line = (route: Route, nodes: [TitanBodyPart, number, number, number, Kind?][]) => {
        const list: ClimbAnchor[] = []
        for (const [part, x, y, z, k = 'NORMAL'] of nodes) {
          const norm = route === 'B' ? new T.Vector3(s * 0.83, 0, 0.55) : new T.Vector3(0, 0, Math.sign(z))
          const a = new ClimbAnchor(
            route + prefix + '-' + list.length,
            part,
            new T.Vector3(x * s, y, z),
            norm,
            route,
            k,
            k === 'REST' ? 'flat' : k === 'JOINT' ? 'joint' : 'stable',
            this.d.boss.id,
          )
          const index = list.length
          a.terrain = this.metal
            ? k === 'REST'
              ? 'VENTILATION PLATFORM'
              : k === 'JOINT'
                ? 'ROTATING JOINT'
                : route === 'B'
                  ? 'EXPOSED FRAME'
                  : index % 4 === 2
                    ? 'MAGNETIC ANCHOR'
                    : index % 3 === 1
                      ? 'ELECTRIC PANEL'
                      : 'METAL ARMOR'
            : k === 'REST'
              ? 'COOLING PLATFORM'
              : k === 'JOINT'
                ? 'UNSTABLE CRUST'
                : index % 4 === 2
                  ? 'MOLTEN CRACK'
                  : route === 'C'
                    ? 'HOT SURFACE'
                    : route === 'A'
                      ? 'COOLED BASALT'
                      : 'WARM ROCK'
          a.maxDistance = 5.8
          if (index) a.connect(list[index - 1])
          list.push(a)
          t.anchors.push(a)
          const grip = new T.Mesh(
            new T.BoxGeometry(1.25 / scale, 0.12, k === 'REST' ? 0.71 : 0.22),
            new T.MeshBasicMaterial({ color: k === 'REST' ? 0x52ffcc : route === 'D' ? 0xff9b45 : 0xffd382 }),
          )
          grip.position.copy(a.local)
          grip.rotation.y = Math.atan2(norm.x, norm.z)
          this.ledges.push({ hold: a, mesh: grip })
          part.add(grip)
          this.attached.push(grip)
          if (route === 'D' && index === 9) {
            this.bridge.push(a)
            grip.name = 'Fan hatch'
          }
        }
        return list
      }
      const A = line('A', [
        [b.foot, 0, 0, 3.97],
        [b.shin, 0, -3.85, 2.24],
        [b.shin, 0, -2, 2.32],
        [b.knee, 0, -0.45, 3.04, 'JOINT'],
        [b.thigh, 0, -3.4, 2.35, 'REST'],
        [b.thigh, 0, -1.4, 2.45],
        [t.pelvis, 2.3, 0.1, 2.71],
        [t.torso, 1.5, 1, 2.68, 'REST'],
        [t.torso, 1.1, 2.8, 2.85],
        [t.chest, 1.08, 1, 3.64, 'REST'],
        [t.chest, 1.06, 3, 4.03, 'WEAKPOINT'],
        [t.chest, 1.34, 5.35, 3.9, 'REST'],
        [t.neck, 1.47, 0.75, 2.53],
        [t.head, 1, 1, 2.92, 'REST'],
        [t.head, 0.66, 3.11, 3.14, 'WEAKPOINT'],
        [t.head, 0.65, 4.18, 2.47, 'REST'],
      ])
      const B = line('B', [
        [b.foot, 2.04, 0.05, 1.6],
        [b.shin, 1.92, -3.4, 1.1],
        [b.shin, 1.9, -1.5, 1.13],
        [b.knee, 2.24, 0.18, 1.2, 'JOINT'],
        [b.thigh, 2.17, -3.51, 1.12],
        [b.thigh, 2.15, -1.25, 1.19, 'REST'],
        [t.pelvis, 4.37, 0.33, 1.35],
        [t.torso, 3.56, 1.72, 1.6],
        [t.chest, 5.5, 0.2, 1.85],
        [t.chest, 5.64, 2.32, 2.43, 'REST'],
        [t.chest, 5.65, 4, 2.7],
        [b.shoulder, 0.75, 1.14, 3.75, 'REST'],
        [t.chest, 3.56, 5.35, 3.48, 'REST'],
      ])
      const C = line('C', [
        [b.hand, 0, -2.21, 2.16],
        [b.hand, 0, -0.35, 2.2],
        [b.fore, 0, -3.5, 2.96],
        [b.fore, 0, -1.8, 2.99, 'REST'],
        [b.fore, 0, -0.21, 2.37, 'JOINT'],
        [b.arm, 0, -3.08, 2.15],
        [b.arm, 0, -1.14, 2.2],
        [b.shoulder, 0.7, -0.8, 3.39],
      ])
      const D = line('D', [
        [b.foot, 0, 0.08, -2.19],
        [b.shin, 0, -3.17, -2.24],
        [b.shin, 0, -1.23, -2.29],
        [b.knee, 0, 0.03, -2.47, 'JOINT'],
        [b.thigh, 0, -3.4, -2.41],
        [b.thigh, 0, -1.32, -2.36],
        [t.pelvis, 2.4, 0.22, -2.58, 'REST'],
        [t.torso, 1.59, 1.53, -2.48],
        [t.chest, 1.25, 0.52, -3.6],
        [t.chest, 1.01, 2.4, -3.93, 'REST'],
        [t.chest, 1.45, 3.87, -3.66, 'WEAKPOINT'],
        [t.chest, 2, 5.99, -3.19, 'REST'],
        [t.neck, 1.68, 1, -2.4],
        [t.head, 1, 1.8, -2.5],
        [t.head, 0.7, 3.62, -2.61, 'REST'],
      ])
      C.at(-1)!.connect(B[11])
      B[9].connect(C[6])
      B[6].connect(A[6])
      B[4].connect(A[4])
      B[10].connect(B[12])
      B[12].connect(A[11])
      D[8].connect(D[10], true)
      for (const j of [9, 10, 11, 13, 14]) {
        const other = t.anchors.find((a) => a.id === 'AL-' + j)
        if (other && other !== A[j]) other.connect(A[j])
      }
    }
  }
  private animate(dt: number) {
    this.time += dt
    if (this.barrier) {
      this.barrier.visible = !this.d.open('Chest')
      this.barrier.rotation.y = 0.15 * Math.sin(this.time)
      this.barrier.material.opacity =
        0.05 + 0.075 * (this.d.get('R Shoulder').fraction + this.d.get('L Shoulder').fraction)
    }
    for (const { obj, id } of this.vents) obj.visible = !this.d.get(id).detached
    const t = this.d.titan
    for (const m of this.motors)
      if (this.d.get(m.id).durability) m.obj.rotation.z += m.rate * dt * (1 - t.fall)
    for (const [j, piston] of this.rods.entries()) piston.scale.y = 1 + 0.17 * Math.sin(this.time * 2 + j)
    for (const b of t.sides) {
      if (this.metal) {
        b.shoulder.rotation.x += 0.123 * Math.sin(this.time * 1.4 + b.s)
        b.knee.rotation.x += 0.047 * Math.sin(this.time * 1.6 + b.s)
      } else {
        b.shoulder.rotation.z += b.s * 0.12
        b.arm.rotation.z += b.s * 0.09
      }
    }
    for (const a of this.bridge) a.active = a.connectable = this.d.get('Back').detached
  }
  light(power: number, temperature: (name: string) => number) {
    for (const [part, m] of this.lights) {
      const v = temperature(part.name)
      m.color.setRGB(1, this.metal ? 1 : 0.41 + v * 0.59, this.metal ? 1 : 0.46)
      m.color.multiplyScalar(power * (this.metal ? 0.75 + v * 0.7 : 0.29 + v + 0.1 * Math.sin(this.time * 3)))
    }
  }
  dispose() {
    const t = this.d.titan
    t.articulation = undefined
    t.variant = 'stone'
    t.root.scale.setScalar(1)
    for (const obj of this.attached) {
      obj.removeFromParent()
      obj.traverse((child) => {
        if (child instanceof T.Mesh) {
          child.geometry.dispose()
          if (child.material instanceof T.MeshBasicMaterial && !child.material.vertexColors)
            child.material.dispose()
        }
      })
    }
    for (const light of this.lights.values()) light.dispose()
    this.material.dispose()
    for (const undo of this.restore) undo()
  }
}
