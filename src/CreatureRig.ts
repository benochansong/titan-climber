import { buildLeviathan, buildColossus } from './FinalRig'
import * as T from 'three'
import { TitanBodyPart as Part } from './TitanBodyPart'
import { ClimbAnchor, type Route } from './ClimbAnchor'
import { randomSource, Sculpt, type XYZ } from './art'
import { Zone } from './Structure'
import type { PartDamage } from './PartDamage'
import { organs } from './BossConfig'

const V = T.Vector3,
  half = Math.PI / 2
const down = new V(0, -1, 0),
  v = new V(),
  elbow = new V(),
  q = new T.Quaternion()
type Leg = {
  hip: Part
  knee: Part
  foot: Part
  side: number
  length: number
  rest: T.Vector3
  plant: T.Vector3
}
const sides = [-1, 1]
export class CreatureRig {
  readonly ocean: boolean
  readonly divine: boolean
  readonly tendrils: Part[][] = []
  readonly dragon: boolean
  readonly ice: boolean
  readonly mech: boolean
  readonly shell: number
  readonly trim: number
  readonly light: number
  readonly base: number
  readonly width: number
  readonly depth: number
  readonly rand = randomSource(849)
  readonly rail: ClimbAnchor[]
  readonly legs: Leg[] = []
  readonly tail: Part[] = []
  readonly wings: Part[][] = []
  readonly claws: Part[] = []
  readonly nodes = new Map<string, Part>()
  readonly sockets = new Map<string, T.Mesh<T.IcosahedronGeometry, T.MeshStandardMaterial>>()
  readonly body: Part
  readonly head: Part
  readonly neck: Part
  readonly t
  private saved
  private oldZones
  private hidden: T.Mesh[]
  private parts: Part[]
  private holds: ClimbAnchor[]
  private collisions: T.Mesh[] = []
  constructor(readonly d: PartDamage) {
    const t = (this.t = d.titan)
    this.parts = t.parts.splice(0)
    this.holds = t.anchors.splice(0)
    this.oldZones = d.zones
    d.zones = new Map()
    this.hidden = d.collision.meshes.filter((m) => m.layers.isEnabled(0))
    this.hidden.forEach((m) => m.layers.disable(0))
    this.saved = d.collision.feet.splice(0)
    t.pelvis.visible = false
    t.variant = d.boss.model
    const dragon = (this.dragon = t.variant === 'storm'),
      ice = (this.ice = t.variant === 'frost'),
      mech = (this.mech = t.variant === 'desert')
    this.ocean = t.variant === 'abyss'
    this.divine = t.variant === 'god'
    if (this.ocean || this.divine) {
      this.shell = this.ocean ? 0x102641 : 0x1c182b
      this.trim = this.ocean ? 0x36567d : 0xc58b36
      this.light = this.ocean ? 0x33ffeb : 0xffecaa
      this.width = this.ocean ? 10 : 22
      this.depth = this.ocean ? 15 : 13
      this.base = this.ocean ? 96 : 0
      const r = this.ocean ? buildLeviathan(this) : buildColossus(this)
      this.body = r.body
      this.head = r.head
      this.neck = r.neck
      this.rail = []
      this.bake()
      return
    }
    const shell = (this.shell = dragon ? 0x203961 : ice ? 0x5182a4 : 0x242331),
      trim = (this.trim = dragon ? 0x90accb : ice ? 0xb6e5ee : 0xc58c3b),
      light = (this.light = dragon ? 0x46dfff : ice ? 0x86ffff : 0xff4926)
    const w = (this.width = dragon ? 6 : 11),
      l = (this.depth = dragon ? 9 : 16),
      h = ice ? 8 : 5
    this.base = dragon ? 9 : ice ? 18 : 12
    const body = (this.body = this.part(t.root, 'Back', [0, 0, 0], ice ? 900 : dragon ? 500 : 950))
    body.art.stone(shell, [0, 0, 0], [2 * w, 2 * h, 2 * l], [0, 0, 0], 0.023)
    for (const s of sides)
      for (let j = -3; j <= 3; j++) {
        const z = j * l * 0.24,
          x = s * w * (0.82 - 0.022 * j * j)
        body.art.stone(
          j % 2 ? trim : shell,
          [x, 1, z],
          [w * 0.54, h * 1.49, l * 0.32],
          [0.12, s * 0.08, -s * 0.33],
        )
        body.art.line(light, [x, 1, z], [x * 1.22, 1, z + 0.8], 0.14)
        if (!mech)
          body.art.add(
            new T.ConeGeometry(ice ? 1.6 : 0.82, ice ? 6 : 3, 5),
            trim,
            [x * 0.74, h - 0.5, z],
            [0.48, 0, -s * 0.37],
          )
      }
    const neck = (this.neck = this.part(body, 'Neck', [0, 1, -l + 0.9], 620))
    neck.art.stone(shell, [0, 0, -3], [w, h * 1.35, 8])
    for (let j = 0; j < 4; j++)
      neck.art.add(
        new T.CylinderGeometry(2.8 + j * 0.24, 2.9 + j * 0.24, 1.2, 9),
        j % 2 ? trim : shell,
        [0, 0, -6 + j * 1.6],
        [half, 0, 0],
      )
    const head = (this.head = this.part(neck, 'Head', [0, 0, -7]))
    head.art.stone(shell, [0, 0, -1], [ice ? 12 : 9, 8, 9])
    head.art.stone(trim, [0, -1.3, -4], [6, 3.2, dragon ? 8 : 6])
    head.art.box(0x121926, [0, -1.5, -6], [5.4, 0.76, 3])
    for (const s of sides) {
      head.art.stone(trim, [s * 2.9, 1.3, -4.2], [3, 1, 2.8], [0, s * 0.25, s * 0.3])
      head.art.box(light, [s * 2.65, 0.78, -5.21], [2, 0.5, 1.25], [0, s * 0.2, s * 0.34], true)
      for (let j = 0; j < 5; j++)
        head.art.add(
          new T.ConeGeometry(0.37, 1, 4),
          0xffefd4,
          [s * 2.55, -1.7, -4.8 - 0.51 * j],
          [Math.PI, 0, 0],
        )
      if (!mech) {
        const horn = this.part(head, s < 0 ? 'L Horn' : 'R Horn', [s * 3, 2, -1], 450)
        horn.art.add(new T.ConeGeometry(1.1, 8, 6), trim, [s * 1.4, 2, 2], [0.83, 0, -s * 0.38])
        if (ice) {
          horn.art.line(0xffeed9, [s, -4, -2], [s * 3, -5, -9], 1, false)
          horn.art.add(new T.ConeGeometry(1, 7, 7), 0xffeed9, [s * 3, -3, -11], [-0.83, 0, 0])
          this.path('C', [
            [horn, [s * 2, 3, -0.3]],
            [horn, [s, 1.5, -1]],
            [head, [s * 2, 4.5, -1]],
          ])
        }
      }
    }
    if (ice) {
      const trunk = this.part(head, 'Trunk', [0, -2, -6], 510)
      for (let i = 0; i < 7; i++)
        trunk.art.add(new T.CylinderGeometry(2 - i * 0.14, 1.9 - i * 0.14, 2.1, 9), i % 2 ? shell : trim, [
          0,
          -i * 1.8,
          -Math.sin(i * 0.6) * 2,
        ])
      const trunkPath = this.path(
        'C',
        Array.from({ length: 7 }, (_, i) => [
          trunk,
          [0, (i - 6) * 1.8, -Math.sin((6 - i) * 0.6) * 2 - 2.2],
          [0, 0, -1],
        ]),
      )
      this.link(trunkPath.at(-1)!, this.path('C', [[head, [0, 2, -6], [0, 1, -1]]])[0])
    }
    if (ice) {
      t.root.scale.setScalar(1.55)
      const crystal = new T.MeshPhysicalMaterial({
        color: 0x89edff,
        emissive: 0x144564,
        roughness: 0.16,
        metalness: 0.18,
        flatShading: true,
        transparent: true,
        opacity: 0.81,
      })
      body.userData.ice = crystal
      for (const s of sides)
        for (let j = 0; j < 5; j++) {
          const peak = new T.Mesh(new T.OctahedronGeometry(1), crystal)
          const height = 6 + Math.sin((Math.PI * j) / 4) * 12
          peak.scale.set(2.3, height * 0.65, 2.45)
          peak.position.set(s * (w - 0.4), h + height * 0.31, j * 4 - 6)
          peak.rotation.set(0.26, 0, -0.24 * s)
          peak.userData.owner = 'Back'
          body.add(peak)
        }
    }
    const deck = h + 0.47
    const chest = this.part(body, 'Chest', [0, h, -l * 0.63])
    this.socket(chest, 2.3, 'Primary')
    this.socket(head, 5.3, 'Final')
    const center = this.path('A', [
      [body, [0, deck, 4]],
      [body, [0, deck, 1]],
    ])
    const stations: ClimbAnchor[] = []
    for (const [j, s] of sides.entries()) {
      const id = organs[j],
        port = this.part(
          body,
          dragon ? 'WingArmor' + j : id,
          [s * w * 0.8, h - 0.3, 0],
          dragon ? 650 : undefined,
        )
      this.socket(port, 2.5, dragon ? id : undefined)
      if (ice)
        for (let i = 0; i < 6; i++)
          port.art.add(
            new T.OctahedronGeometry(1).scale(1, 3 + (i % 3), 1),
            trim,
            [s * (1 + i * 0.35), 1, i - 3],
            [0.21 * i, 0, -s * 0.47],
          )
      const station = this.path(s < 0 ? 'B' : 'C', [[port, [0, 3.1, 0]]])[0]
      stations.push(station)
      if (dragon) this.wing(s, port, station)
      if (mech) this.pincer(s, station)
      this.limbs(s, station)
    }
    const bridge = this.path('A', [
      [body, [-w * 0.4, deck, 0]],
      [body, [0, deck, 0]],
      [body, [w * 0.4, deck, 0]],
    ])
    const connector = this.path('A', [[body, [-w * 0.41, deck, 1.5]]])[0]
    this.link(center.at(-1)!, connector)
    this.link(connector, stations[0])
    this.link(stations[0], bridge[0])
    this.link(bridge.at(-1)!, stations[1])
    stations[1].back = bridge.at(-1)!
    stations[0].back = connector
    const finish = this.path('A', [
      [body, [w * 0.39, deck, -l * 0.27]],
      [chest, [0, 2.95, 0]],
      [body, [0, deck, -l * 0.9]],
      [neck, [0, h * 0.7 + 0.55, -2]],
      [neck, [0, 4, -5]],
      [head, [0, 5.85, 0]],
    ])
    this.link(stations[1], finish[0])
    for (const a of t.anchors)
      if (!a.forward && a.route === 'C' && ice && a !== finish.at(-1)) this.link(a, finish.at(-1)!)
    if (!ice) this.chain(center[0])
    else {
      const spine = this.part(body, 'Spine', [0, h, l * 0.62], 550)
      this.socket(spine, 2.6)
      body.art.stone(trim, [0, -6, l], [5, 2.3, 5])
      this.link(
        this.path('B', [
          [body, [0, -6, l + 3], [0, 0, 1]],
          [body, [0, 0, l + 0.55], [0, 0, 1]],
          [body, [0, 4, l + 0.45], [0, 0.4, 1]],
          [body, [0, deck, l * 0.8]],
          [spine, [0, 3.1, 0]],
          [body, [0, deck, 7]],
        ]).at(-1)!,
        center[0],
      )
    }
    // Side ladders join the ventral rails to the upper deck.
    for (const s of sides) {
      const route = this.path('D', [
        [body, [s * w * 0.55, -h - 0.6, 4], [s * 0.5, -1, 0.2]],
        [body, [s * w * 0.85, -h, 4], [s, -0.5, 0]],
        [body, [s * (w + 1.3), -2, 4], [s, 0, 0]],
        [body, [s * (w + 1.5), 2, 4], [s, 0.2, 0]],
        [body, [s * w * 0.85, deck, 4], [s * 0.48, 1, 0.15]],
        [body, [s * w * 0.43, deck, 4]],
      ])
      this.link(route.at(-1)!, center[0])
    }
    // Breakable access rail, initially recessed under the back plates.
    const hatch = this.path('D', [
      [body, [0, -h - 0.51, l * 0.78], [0, -0.74, 1]],
      [body, [0, -h * 0.56, l + 1], [0, 0, 1]],
      [body, [0, 0, l + 1], [0, 0, 1]],
      [body, [0, h * 0.55, l + 1], [0, 0.45, 1]],
      [body, [0, deck, l * 0.84]],
      [body, [0, deck, l * 0.51]],
    ])
    this.link(hatch.at(-1)!, center[0])
    this.rail = hatch
    this.bake()
  }
  private bake() {
    const { t, d } = this
    for (const part of t.parts) {
      part.finish()
      this.register(part.surface, /Foot/.test(part.name))
      const holds = t.anchors.filter((a) => a.part === part)
      const scope = /Wing/.test(part.name)
        ? /WING|DIVE|AERIAL|CYCLONE/
        : /Pincer/.test(part.name)
          ? /PINCER|CRUSH/
          : /Tail|Stinger/.test(part.name)
            ? /TAIL|STINGER|SCORPION/
            : /Leg/.test(part.name)
              ? /STOMP|CHARGE|CLAW|HYDRAULIC/
              : /Horn|Head|Neck/.test(part.name)
                ? /BREATH|ROAR|HORN/
                : /./
      part.userData.rig = {
        holds,
        attacks: [...new Set(d.boss.phases.flatMap((p) => p.attacks))].filter((id) => scope.test(id)),
        zone: d.get(part.name),
        maxAngle: part.name.startsWith('Tail') ? 0.96 : Math.PI,
      }
      if (!this.sockets.has(part.name)) part.surface.geometry.boundingBox!.getCenter(d.get(part.name).center)
    }
  }
  register(m: T.Mesh, solid = false) {
    this.d.collision.register(m, solid)
    this.collisions.push(m)
  }
  zone(id: string, p: Part, hp: number) {
    const z = new Zone(id, p, hp)
    z.titanId = this.d.boss.id
    z.reset(this.d.rules)
    this.d.zones.set(id, z)
    return z
  }
  part(parent: T.Group, id: string, pos: XYZ, hp = this.d.boss.hp[id]) {
    const p = new Part(parent, id, pos, this.rand)
    this.t.parts.push(p)
    this.nodes.set(id, p)
    this.zone(id, p, hp)
    return p
  }
  socket(p: Part, y: number, inner?: string) {
    const zone = this.d.get(p.name)
    zone.center.set(0, y, 0)
    if (inner) this.zone(inner, p, this.d.boss.hp[inner] ?? 400).center.copy(zone.center)
    p.art.add(new T.CylinderGeometry(1.65, 2.25, 1.95, 10), this.trim, [0, y - 1.18, 0])
    p.art.add(new T.TorusGeometry(1.48, 0.13, 6, 16), 0xffc647, [0, y - 0.14, 0], [half, 0, 0], true)
    const mesh = new T.Mesh(
      new T.IcosahedronGeometry(1.24, 1),
      new T.MeshStandardMaterial({ flatShading: true }),
    )
    mesh.position.set(0, y - 0.49, 0)
    mesh.scale.y = 0.65
    p.add(mesh)
    this.sockets.set(p.name, mesh)
  }
  link(a: ClimbAnchor, b: ClimbAnchor) {
    a.connect(b)
    a.forward = b
    b.back ??= a
  }
  path(r: Route, points: [Part, XYZ, XYZ?][]) {
    const path: ClimbAnchor[] = []
    for (const [p, pos, n = [0, 1, 0.21]] of points) {
      const id = r + '-' + this.t.anchors.length,
        rest = !!this.sockets.get(p.name) || path.length % 3 === 0
      const a = new ClimbAnchor(
        id,
        p,
        new V(...pos),
        new V(...n).normalize(),
        r,
        rest ? 'REST' : 'JOINT',
        rest ? 'flat' : 'joint',
        this.d.boss.id,
      )
      a.owner = p.name
      a.maxDistance = this.ice ? 12 : 8.5
      a.terrain = this.ice
        ? rest
          ? 'WARM PLATFORM'
          : r === 'B'
            ? 'CRACKED ICE'
            : r === 'C'
              ? 'FROZEN CRYSTAL'
              : r === 'D'
                ? 'SNOW COVERED ROCK'
                : 'SOLID ICE'
        : this.dragon
          ? 'STORM SCALES'
          : 'METAL ARMOR'
      if (this.ice) a.traction = rest ? 1 : r === 'C' ? 0.52 : r === 'D' ? 0.91 : r === 'B' ? 0.64 : 0.72
      if (path.length) this.link(path.at(-1)!, a)
      path.push(a)
      this.t.anchors.push(a)
      if (this.divine || this.ocean) continue
      const base = a.local.clone().addScaledVector(a.localNormal, -0.26)
      const marker = new Sculpt()
      const rot = new T.Euler().setFromQuaternion(
        new T.Quaternion().setFromUnitVectors(new V(0, 0, 1), a.localNormal),
      )
      marker.box(this.trim, base.toArray(), [1.42, 0.47, 0.43], [rot.x, rot.y, rot.z])
      marker.box(rest ? 0xffba3e : 0x58ffed, pos, [1.24, 0.18, 0.19], [rot.x, rot.y, rot.z], true)
      const count = p.children.length
      marker.bake(p)
      a.markers = p.children.slice(count)
      for (const m of a.markers) {
        m.userData.marker = true
        m.castShadow = false
      }
    }
    return path
  }
  private wing(s: number, parent: Part, end: ClimbAnchor) {
    const chain: Part[] = [],
      points: [Part, XYZ][] = []
    for (let j = 0; j < 3; j++) {
      const wing = this.part(
        chain.at(-1) ?? parent,
        'Wing' + s + ':' + j,
        [s * (j ? 11 : 0), j ? 0 : -3, 0],
        390,
      )
      const chord = 14 - j * 3
      wing.art.line(this.trim, [0, 0, 0], [s * 11, 0, 0], 0.78, false)
      for (let k = 0; k < 4; k++) {
        const x = k * 2.75
        wing.art.stone(
          k % 2 ? 0x335685 : 0x263e6f,
          [s * (x + 1.37), 0, chord * 0.36],
          [3, 0.48, chord - x * 0.35],
          [0, 0, 0],
          0.025,
        )
        wing.art.line(this.shell, [s * x, 0, 0], [s * (x + 2), 0, chord - x * 0.17], 0.24, false)
        wing.art.line(this.light, [s * x, 0.3, 1], [s * (x + 2), 0.28, chord - x * 0.21], 0.071)
        points.unshift([wing, [s * (x + 1), 1, 0]])
      }
      chain.push(wing)
    }
    this.wings.push(chain)
    const path = this.path(s < 0 ? 'B' : 'C', points)
    this.link(path.at(-1)!, end)
  }
  private chain(end: ClimbAnchor) {
    const points: [Part, XYZ, XYZ?][] = [],
      mech = this.mech,
      len = mech ? 5 : 3
    for (let i = 0; i < 8; i++) {
      const id = i === 7 ? (mech ? 'Stinger' : 'TailArmor') : 'Tail' + i
      const part = this.part(
        this.tail.at(-1) ?? this.body,
        id,
        [0, 0, i ? len : this.depth - 1],
        i === 7 && mech ? 700 : 450,
      )
      const r = mech ? 2.32 : 3 - 0.23 * i
      part.art.add(
        new T.CylinderGeometry(r * 0.88, r, len + 0.53, 9),
        this.shell,
        [0, 0, len / 2],
        [half, 0, 0],
      )
      part.art.add(new T.CylinderGeometry(r + 0.17, r + 0.1, 0.86, 9), this.trim, [0, 0, 0.6], [half, 0, 0])
      for (const s of sides) part.art.line(this.light, [s * r, 0, 0], [s * r * 0.89, 0, len], 0.11)
      if (i === 7) {
        this.socket(part, r + 1, mech ? undefined : 'TailOrgan')
        part.art.add(new T.ConeGeometry(r, 6, 6), this.trim, [0, 0, len + 2], [half, 0, 0])
        points.unshift([part, [0, r + 1.55, 0]])
        if (!mech) points.unshift([part, [2.3, 0.1, 2], [1, 0, 0.4]], [part, [1.9, 1.5, 1], [1, 0.7, 0.2]])
      } else points.unshift([part, [0, r + 0.47, len * 0.45]])
      this.tail.push(part)
    }
    points.push([this.body, [0, 5.6, this.depth * 0.76]])
    if (mech) points.push([this.body, [0, 5.6, 8]])
    const trail = this.path(mech ? 'C' : 'A', points)
    this.link(trail.at(-1)!, end)
    if (mech) {
      let join = this.t.anchors.find((a) => a.owner === 'Leg3')!
      while (join.owner !== 'Back') join = join.forward!
      const spur = this.path('B', [[this.body, [-5.8, 5.7, 5]]])[0]
      this.link(join.forward!, spur)
      this.link(spur, end)
    }
  }
  private pincer(s: number, end: ClimbAnchor) {
    const p = this.part(this.body, s < 0 ? 'L Pincer' : 'R Pincer', [s * 9, 0, -10], 650)
    this.claws.push(p)
    p.art.line(this.shell, [0, 0, 0], [s * 7, 0, -9], 2.4, false)
    p.art.stone(this.trim, [s * 7, 0, -11], [9, 6, 9])
    for (const j of sides) {
      const jaw = this.part(p, p.name + ' Jaw' + j, [s * 7 + j * 3, 0, -13], 320)
      jaw.art.stone(this.shell, [j, 0, -4], [3.7, 4, 10], [0, -j * 0.22, 0])
      jaw.art.line(this.trim, [j * 2, 0, -8], [-j * 2, 0, -12], 0.72, false)
      jaw.art.line(this.light, [0, 2, -1], [j * 2, 2, -7], 0.1)
    }
    const path = this.path('B', [
      [p, [s * 7, 3.7, -13]],
      [p, [s * 7, 3.7, -9]],
      [p, [s * 4, 3, -5]],
      [p, [s * 2, 3.4, -2]],
      [this.body, [s * 8, 5.7, -7]],
      [this.body, [s * 8, 5.7, -4]],
    ])
    this.link(path.at(-1)!, end)
  }
  private limbs(s: number, end: ClimbAnchor) {
    const n = this.mech ? 4 : 2
    for (let j = 0; j < n; j++) {
      const id = 'Leg' + (this.legs.length + 1),
        z = (j / (n - 1) - 0.5) * this.depth * 1.32,
        x = s * this.width * 0.8
      const hip = this.part(this.body, id, [x, 0, z], this.mech ? 350 : 500),
        len = this.mech ? 14 : this.ice ? 10 : 5.5
      const knee = this.part(hip, id + ' Knee', [0, -len, 0], 460),
        foot = this.part(knee, id + ' Foot', [0, -len, 0], 360)
      const r = this.mech ? 1.68 : this.ice ? 3.2 : 1.59
      for (const p of [hip, knee]) {
        p.art.add(new T.CylinderGeometry(r, r * 0.75, len, 8), this.shell, [0, -len * 0.5, 0])
        p.art.add(new T.CylinderGeometry(r * 1.23, r * 1.23, r * 2, 9), this.trim, [0, 0, 0], [half, 0, 0])
        p.art.line(this.light, [0, 0, r * 1.25], [0, -len * 0.8, r * 0.86], 0.13)
        if (this.mech)
          for (const k of sides) p.art.line(0xb5c0cc, [k * r, 0, 0], [k * r, -len, 0], 0.43, false)
      }
      foot.art.stone(this.trim, [0, 1, 0], [2.4 * r, 2.5, 3 * r])
      for (let i = -1; i <= 1; i++)
        foot.art.add(new T.ConeGeometry(0.54, 3.4, 5), 0xe3d6b2, [i * r * 0.7, 0.6, -r * 1.5], [-half, 0, 0])
      this.legs.push({
        hip,
        knee,
        foot,
        length: len,
        side: s,
        rest: new V(x + s * (this.mech ? 18 : 2), 0.18, z * 1.23),
        plant: new V(),
      })
      const points: [Part, XYZ, XYZ?][] = []
      for (const p of [knee, hip])
        for (let k = Math.ceil(len / 3) - 1; k >= 0; k--)
          points.push([p, [0, (-len * k) / Math.ceil(len / 3), r * 1.32], [0, 0, 1]])
      points.push(
        [this.body, [s * (this.width + 1), 2, z + 2], [s, 0.4, 0.15]],
        [this.body, [x, this.ice ? 8.5 : 5.65, z + 2]],
      )
      for (let k = 1; k < Math.ceil(Math.abs(z + 2) / 4); k++)
        points.push([
          this.body,
          [x, this.ice ? 8.5 : 5.65, (z + 2) * (1 - k / Math.ceil(Math.abs(z + 2) / 4))],
        ])
      this.link(this.path(j === 0 ? 'A' : 'B', points).at(-1)!, end)
    }
  }
  contact?: (pos: import('three').Vector3) => void
  private lifted = new Set<number>()
  // Plant each foot in world space during stance, then solve a two-link chain in torso space.
  gait(time: number, walk: number, lift: number, air: number) {
    this.body.updateWorldMatrix(true, false)
    const inv = q.copy(this.body.getWorldQuaternion(q)).invert()
    for (const [i, { hip, knee, foot, length, rest, side, plant }] of this.legs.entries()) {
      const failed = this.d.get(hip.name).detached,
        phase = (time * 0.56 + i * 0.5 + Math.floor(i / 2) * 0.17) % 1
      v.copy(rest).applyMatrix4(this.t.root.matrixWorld)
      v.y = 0.26
      if (plant.lengthSq() === 0 || plant.distanceToSquared(v) > 64) plant.copy(v)
      if (phase > 0.5 || air > 0.1) plant.lerp(v, Math.min(1, (phase - 0.5) * 0.12 + 0.1 * air))
      v.copy(plant)
      v.y += failed ? 3 : (Math.max(0, -Math.sin(phase * 6.283)) * walk + lift) * 2.3
      if (!failed && air <= 0.1 && v.y > 0.52) this.lifted.add(i)
      if (failed || air > 0.1) this.lifted.delete(i)
      else if (v.y <= 0.28 && this.lifted.delete(i)) this.contact?.(plant)
      this.body.worldToLocal(v)
      v.sub(hip.position)
      v.lerp(elbow.set(side * 1.4, -length * 1.43, 4), air)
      const dist = Math.min(length * 1.999, Math.max(1, v.length()))
      v.normalize()
      elbow
        .set(this.mech ? -side : side, this.mech ? 1 : 0.1, i % 2 ? 1 : -1)
        .addScaledVector(v, -elbow.dot(v))
        .normalize()
      elbow.multiplyScalar(Math.sqrt(length * length - dist * dist * 0.25)).addScaledVector(v, dist / 2)
      hip.quaternion.setFromUnitVectors(down, elbow.normalize())
      v.multiplyScalar(dist)
        .addScaledVector(elbow, -length)
        .normalize()
        .applyQuaternion(foot.quaternion.copy(hip.quaternion).invert())
      knee.quaternion.setFromUnitVectors(down, v)
      foot.quaternion.copy(hip.quaternion).multiply(knee.quaternion).invert().multiply(inv)
    }
  }
  dispose() {
    const { t, d } = this
    for (const m of this.collisions) d.collision.unregister(m)
    d.collision.feet.push(...this.saved)
    this.hidden.forEach((m) => m.layers.enable(0))
    this.body.removeFromParent()
    this.body.traverse((o) => {
      if (o instanceof T.Mesh) o.geometry.dispose()
    })
    this.sockets.forEach((m) => m.material.dispose())
    this.body.userData.ice?.dispose()
    t.root.scale.setScalar(1)
    t.parts.splice(0, t.parts.length, ...this.parts)
    t.anchors.splice(0, t.anchors.length, ...this.holds)
    t.pelvis.visible = true
    t.variant = 'stone'
    t.creature = undefined
    t.root.rotation.set(0, 0, 0)
    d.zones = this.oldZones
  }
}
