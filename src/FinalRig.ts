import * as T from 'three'
import type { CreatureRig } from './CreatureRig'
import type { TitanBodyPart as Part } from './TitanBodyPart'
import type { XYZ } from './art'
import type { Route } from './ClimbAnchor'

const half = Math.PI / 2,
  front: XYZ = [0, 0, 1]
type Hold = [Part, XYZ, XYZ?]
export function buildLeviathan(r: CreatureRig) {
  const { shell, trim, light } = r,
    violet = 0xb76bff
  const body = r.part(r.t.root, 'Back', [0, 0, 0], 1050)
  body.art.stone(shell, [0, 0, 0], [20, 14, 30])
  const neck = r.part(body, 'Neck', [0, 0, -13], 750)
  neck.art.stone(trim, [0, 0, -2], [16, 12, 10])
  const head = r.part(neck, 'Head', [0, 0, -10])
  head.art.stone(shell, [0, 0, 0], [23, 16, 19])
  for (const side of [-1, 1]) {
    head.art.add(new T.ConeGeometry(2.1, 14, 7), trim, [side * 7, 7, -2], [0.57, 0, -side * 0.34])
    for (let j = 0; j < 3; j++) {
      head.art.add(
        new T.SphereGeometry(1.2 - j * 0.19, 10, 8),
        j === 1 ? violet : light,
        [side * (2 + j * 2.2), 5 + j * 0.36, -8.7 + j * 0.38],
        [0, 0, 0],
        true,
      )
      head.art.line(violet, [side * (1 + j * 2.1), 5.6 + j * 0.8, -9], [side * (2 + j * 2.1), 7.2, -6], 0.16)
    }
  }
  head.art.stone(trim, [0, -4, -7], [16, 5, 11])
  head.art.box(0x0c112b, [0, -1, -10], [14, 2, 5])
  r.socket(head, 9.5, 'Final')
  for (const s of [-1, 1]) {
    const fin = r.part(body, 'Fin' + s, [s * 8, -1, -4], 600)
    for (let j = 0; j < 6; j++) {
      fin.art.stone(
        j % 2 ? trim : shell,
        [s * (8 - j * 0.75), 0, j * 2 - 5],
        [22 - j * 2, 1.1, 3],
        [0.14, s * 0.41, s * 0.12],
      )
      fin.art.line(violet, [0, 0, j * 2 - 5], [s * (17 - j * 1.5), 2, j * 2 - 10], 0.16)
      head.art.add(
        new T.ConeGeometry(0.58, 2, 6),
        0xf4e1c6,
        [s * (1 + j * 1.09), -1.7, -12],
        [j % 2 ? 0.2 : -0.2, 0, 0],
      )
    }
    for (let j = 0; j < 4; j++) {
      head.art.stone(trim, [s * (4 + j * 1.8), 3 - j * 0.37, -7 + j], [4, 3, 4], [0.2, 0.12, s * 0.38])
      head.art.add(
        new T.SphereGeometry(1.24 - j * 0.15, 10, 7),
        j ? violet : light,
        [s * (4 + j * 1.9), 2 - j * 0.45, -9 + j],
        [0, 0, 0],
        true,
      )
      head.art.add(new T.ConeGeometry(1.7, 11, 6), trim, [s * (6 + j), 5, 3 + j * 2], [1.14, 0, -s * 0.47])
    }
    for (let j = -3; j <= 3; j++) {
      body.art.stone(trim, [s * 7, 3, j * 3.9], [7, 7, 5], [0.21, 0, -s * 0.45])
      body.art.line(light, [s * 9, 5.9, j * 3.9], [s * 10, 2, j * 3.9 + 1.7], 0.25)
    }
  }
  const chest = r.part(body, 'Chest', [0, -6, -5])
  chest.rotation.z = Math.PI
  r.socket(chest, 3, 'Primary')
  const port = r.part(body, 'Port', [-6, 6, 4]),
    star = r.part(body, 'Starboard', [6, 6, 4])
  for (const p of [port, star]) r.socket(p, 3)
  const spine = r.part(body, 'Spine', [0, 7, 11], 650)
  r.socket(spine, 2.4)
  const trail = r.path('A', [
    [spine, [0, 3, 0]],
    [body, [-4, 8, 8]],
    [port, [0, 3.6, 0]],
    [body, [0, 7.6, 4]],
    [star, [0, 3.6, 0]],
    [body, [9, 7, 0], [0.71, 0.71, 0]],
    [body, [11, 3, -1], [1, 0, 0]],
    [body, [11, -3, -2], [1, 0, 0]],
    [body, [8, -6, -4], [0.65, -0.76, 0]],
    [body, [5, -7.5, -5], [0, -1, 0]],
    [chest, [0, 3.6, 0]],
    [body, [0, -7.6, -11], [0, -1, 0]],
    [neck, [0, -6.7, -3], [0, -1, 0]],
    [head, [0, -8.5, 3], [0, -1, 0]],
    [head, [6, -8, 2], [0.5, -0.86, 0]],
    [head, [10, -5, 1], [0.92, -0.4, 0]],
    [head, [12, 0, 0], [1, 0, 0]],
    [head, [10, 5, 0], [0.9, 0.43, 0]],
    [head, [6, 8, 0], [0.5, 0.86, 0]],
    [head, [0, 10.1, 0]],
  ])
  const belly = r.path('D', [
    [body, [-9, -5, 5], [-0.8, -0.6, 0]],
    [body, [-5, -7.4, 2], [0, -1, 0]],
    [body, [-3, -7.5, -2], [0, -1, 0]],
  ])
  r.link(belly.at(-1)!, trail[10])
  for (let i = 0; i < 8; i++) {
    const s = i % 2 ? 1 : -1,
      k = Math.floor(i / 2),
      chain: Part[] = [],
      points: Hold[] = []
    r.tendrils.push(chain)
    let parent = body
    for (let j = 0; j < 9; j++) {
      const width = 2.53 - 0.18 * j
      const p = r.part(
        parent,
        j === 0 ? 'Organ' + i : j === 4 ? 'TentacleArmor' + i : 'T' + i + '-' + j,
        j ? [0, 0, 4.7] : [s * (4.8 + 1.5 * k), 4, 11 - 5 * k],
        j === 0 ? 650 : 450,
      )
      if (j === 4) r.zone('Joint' + i, p, 550)
      chain.push(p)
      p.art.add(
        new T.CylinderGeometry(width - 0.16, width, 5.3, 10),
        j === 4 ? trim : shell,
        [0, 0, 2.31],
        [half, 0, 0],
      )
      p.art.add(new T.IcosahedronGeometry(width, 1), trim, [0, 0, 0])
      for (const side of [-1, 1]) {
        p.art.line(i % 2 ? light : violet, [side * width * 0.9, 0, 0], [side * (width - 0.06), 0, 4.6], 0.12)
        for (const z of [1, 3.2])
          p.art.add(
            new T.TorusGeometry(0.33, 0.12, 5, 9),
            light,
            [side * width * 0.35, -width * 0.86, z],
            [half, 0, 0],
            true,
          )
      }
      points.unshift([p, [0, width + 0.45, j === 8 ? 5.6 : 2.3], j === 8 ? [0, 0.7, 0.72] : [0, 1, 0.14]])
      parent = p
    }
    const path = r.path(i < 2 ? 'A' : 'C', points)
    const base = r.path('C', [[body, [s * 5, 7.7, 11 - 5 * k]]])[0]
    r.link(path.at(-1)!, base)
    r.link(
      base,
      k === 0
        ? trail[0]
        : k === 1
          ? s < 0
            ? trail[2]
            : trail[4]
          : r.path('C', [[body, [s * 4, 7.6, 3 - 3 * k]]])[0],
    )
    if (k >= 2) r.link(base.forward!, s < 0 ? trail[2] : trail[4])
  }
  let parent = body
  const rear: Hold[] = []
  for (let j = 0; j < 9; j++) {
    const p = r.part(parent, j === 7 ? 'TailOrgan' : 'Tail' + j, j ? [0, 0, 5.4] : [0, -1, 14], 700)
    const w = 4 - j * 0.3
    p.art.add(new T.CylinderGeometry(w - 0.3, w, 6, 9), shell, [0, 0, 2.6], [half, 0, 0])
    p.art.add(new T.TorusGeometry(w, 0.15, 5, 12), light, [0, 0, 1], [0, 0, 0], true)
    if (j === 8) for (const s of [-1, 1]) p.art.stone(trim, [s * 5, 0, 3], [13, 1.3, 4], [0, -s * 0.48, 0])
    r.tail.push(p)
    rear.unshift([p, [0, w + 0.5, 2.6]])
    parent = p
  }
  rear.push([body, [0, 5, 15.6], [0, 0.75, 0.66]])
  r.link(r.path('B', rear).at(-1)!, trail[0])
  for (const a of r.t.anchors) {
    const tent = /^(T\d|Tentacle|Organ)/.test(a.owner)
    a.terrain =
      a.rest && !tent
        ? 'AIR POCKET PLATFORM'
        : tent
          ? a.rest
            ? 'SUCTION RIDGE'
            : 'TENTACLE SKIN'
          : a.owner === 'Chest'
            ? 'ABYSS ARMOR'
            : r.sockets.has(a.owner)
              ? 'BIOLUMINESCENT ORGAN'
              : 'WET CARAPACE'
    if (r.sockets.has(a.owner) && a.owner !== 'Spine')
      a.terrain = a.owner === 'Chest' ? 'ABYSS ARMOR' : 'BIOLUMINESCENT ORGAN'
    a.traction = a.rest ? 1.04 : tent ? 0.78 : 0.82
    a.maxDistance = 11
  }
  return { body, neck, head }
}

export function buildColossus(r: CreatureRig) {
  const { shell, trim, light } = r,
    violet = 0xb573ff
  const body = r.part(r.t.root, 'Back', [0, 0, 0], 1200)
  const trunk = r.part(body, 'Fortress', [0, 90, 0], 1200)
  const neck = r.part(trunk, 'Neck', [0, 70, 0], 1000)
  const head = r.part(neck, 'Head', [0, 19, 0])
  const block = (p: Part, y: number, w: number, h: number, z: number) => {
    p.art.box(shell, [0, y, 0], [w, h, z])
    for (const side of [-1, 1]) {
      p.art.box(trim, [side * w * 0.43, y, z * 0.5], [w * 0.08, h * 0.98, 1.3])
      p.art.line(
        light,
        [side * w * 0.32, y - h * 0.46, z * 0.52],
        [side * w * 0.32, y + h * 0.46, z * 0.52],
        0.27,
      )
      p.art.stone(shell, [side * w * 0.47, y + 1, 0], [w * 0.26, h * 0.88, z * 0.81], [0, 0, -side * 0.12])
    }
  }
  block(body, 85, 37, 20, 24)
  block(trunk, 20, 33, 38, 23)
  block(trunk, 51, 47, 32, 26)
  block(neck, 2, 19, 19, 19)
  block(head, 0, 24, 23, 21)
  for (const s of [-1, 1]) {
    head.art.stone(trim, [s * 8, 3, 10], [11, 5, 6], [0, 0, s * 0.39])
    head.art.box(light, [s * 7, 1, 13], [8, 1, 1], [0, 0, s * 0.39], true)
    head.art.add(new T.ConeGeometry(3, 17, 7), trim, [s * 12, 11, 2], [0, 0, -s * 0.36])
    for (let j = 0; j < 7; j++) {
      const y = 9 + j * 7
      trunk.art.line(j % 2 ? trim : violet, [s * 16, y, 12], [s * 6, y - 4, 12.9], 0.56)
      trunk.art.add(new T.OctahedronGeometry(1.55), light, [s * 17, y, 12], [0, 0, 0], true)
    }
  }
  for (const j of [0, 1, 2])
    head.art.add(
      new T.TorusGeometry(17 + j * 2, 0.28, 6, 64),
      j === 1 ? violet : light,
      [0, 3, -10],
      [0, 0.17 * j, 0],
      true,
    )
  for (let j = 0; j < 18; j++) {
    const a = (j * Math.PI) / 9
    head.art.add(
      new T.OctahedronGeometry(1.1),
      trim,
      [19 * Math.cos(a), 3 + 19 * Math.sin(a), -10],
      [0, 0, a],
    )
  }
  const socket = (p: Part, id: string, pos: XYZ, hidden?: string, hp?: number) => {
    const n = r.part(p, id, pos, hp)
    n.rotation.x = half
    r.socket(n, 2.7, hidden)
    return n
  }
  const node = socket(body, 'Node', [0, 85, 12])
  const left = socket(trunk, 'GeneratorArmor0', [-11, 12, 12], 'Port', 650)
  const right = socket(trunk, 'GeneratorArmor1', [11, 12, 12], 'Starboard', 650)
  const legacy = socket(trunk, 'Legacy', [0, 32, 13])
  const chest = socket(trunk, 'Chest', [0, 53, 13], 'Primary')
  r.socket(head, 13, 'Seal')
  r.zone('Final', head, 2500).center.copy(r.d.get('Seal').center)
  const f = (p: Part, x: number, y: number, z: number): Hold => [p, [x, y, z], front]
  const core = (p: Part): Hold => [p, [0, 3.3, 0], [0, 1, 0]]
  const column = r.path('B', [
    core(node),
    f(trunk, -4, 1, 13.5),
    f(trunk, -8, 6, 13),
    core(left),
    f(trunk, -6, 14, 13),
    f(trunk, 0, 14, 13),
    f(trunk, 6, 14, 13),
    core(right),
    f(trunk, 9, 18, 13),
    f(trunk, 6, 24, 13),
    f(trunk, 2, 28, 14),
    core(legacy),
    f(trunk, -2, 38, 14),
    f(trunk, 0, 43, 14),
    f(trunk, 0, 48, 14),
    core(chest),
  ])
  const inside = r.path('B', [f(trunk, 0, -3.8, 13.2), f(trunk, 0, 4, 13.2), f(trunk, 0, 10, 13.2)])
  inside.forEach((a) => (a.terrain = 'INNER PASSAGE'))
  column[0].connect(inside[0])
  r.link(inside.at(-1)!, column[5])
  const bridge: Hold[] = []
  for (let j = 0; j < 6; j++) {
    const p = r.part(trunk, 'Bridge' + j, [0, 58 + 5 * j, 16], 800)
    p.art.box(shell, [0, -0.8, 0], [7, 1.4, 4])
    p.art.box(violet, [0, 0, 1.85], [7, 0.32, 0.36], [0, 0, 0], true)
    bridge.push([p, [0, 0.46, 1.9], [0, 0.8, 0.6]])
  }
  const upper = r.path('E', [
    ...bridge,
    f(head, 0, 2, 12),
    f(head, 0, 8, 12),
    [head, [0, 12, 7], [0, 0.85, 0.52]],
    [head, [0, 13.6, 0]],
  ])
  r.link(column.at(-1)!, upper[0])
  for (const s of [-1, 1]) {
    const ankle = r.part(body, 'Ankle' + s, [s * 11, 0, 0], 650)
    const knee = r.part(ankle, 'Knee' + s, [0, 41, 0], 850)
    block(ankle, 23, 16, 36, 17)
    block(ankle, 4, 19, 8, 25)
    block(knee, 18, 18, 38, 19)
    const leg: Hold[] = [f(ankle, 0, 4, 13.2), f(ankle, 0, 9, 12.9)]
    for (let j = 0; j < 6; j++) leg.push(f(ankle, 0, 13 + 5 * j, 9.5))
    for (let j = 0; j < 7; j++) leg.push(f(knee, 0, 2 + j * 5, 10.4))
    leg.push(f(body, s * 10, 77, 13), f(body, s * 5, 81, 13))
    r.link(r.path('A', leg).at(-1)!, column[0])
    for (let j = 0; j < 5; j++) {
      const y = 5 + j * 7
      knee.art.stone(trim, [s * 6, y, 7], [5, 4, 5], [0, 0.33, s * 0.56])
      ankle.art.stone(trim, [s * 6, y + 2, 7], [5, 4, 5], [0, 0.33, s * 0.56])
      ankle.art.line(light, [s * 6, y + 2, 9.2], [s * 4, y + 5, 9.2], 0.21)
    }
    const arm = r.part(trunk, 'Arm' + s, [s * 32, 63, 0], 950)
    const fore = r.part(arm, 'Elbow' + s, [0, -38, 0], 950)
    const palm = r.part(fore, 'Hand' + s, [0, -33, 0], 850)
    block(arm, -17, 15, 41, 18)
    arm.art.stone(trim, [0, 0, 0], [24, 13, 24], [0.15, 0, s * 0.35])
    arm.art.add(new T.TorusGeometry(7, 0.66, 6, 24), light, [0, 0, 11], [0, 0, 0], true)
    arm.art.add(new T.OctahedronGeometry(5), violet, [0, 0, 11], [0, 0, 0], true)
    block(fore, -17, 14, 36, 15)
    block(palm, -6, 14, 13, 12)
    for (let j = -2; j <= 2; j++)
      palm.art.box(trim, [j * 2.9, -16, 2], [2.4, 10 - Math.abs(j), 5], [0.15, 0, j * 0.12])
    const armRoute: Hold[] = [f(palm, 0, -11, 7), f(palm, 0, -5, 7)]
    for (let j = 0; j < 7; j++) armRoute.push(f(fore, 0, -33 + 5 * j, 8.5))
    for (let j = 0; j < 8; j++) armRoute.push(f(arm, 0, -36 + 5 * j, 10.5))
    for (let j = 0; j < 5; j++) armRoute.push(f(trunk, s * (26 - 5 * j), 60 - j * 1.2, 14))
    r.link(r.path('C', armRoute).at(-1)!, column.at(-1)!)
    const wing = r.part(trunk, 'Wing' + s, [s * 19, 56, -12], 900)
    for (let j = 0; j < 9; j++) {
      const x = s * (35 - j * 2.3)
      wing.art.stone(
        j % 2 ? shell : trim,
        [x * 0.48, 20 - 5 * j, -4],
        [Math.abs(x) + 7, 5, 4],
        [0, s * 0.12, s * 0.72],
      )
      wing.art.line(j % 2 ? light : violet, [0, 2 - 5 * j, -3], [x, 36 - 6 * j, -4], 0.66)
    }
    const lift: Hold[] = []
    for (let j = 0; j < 10; j++) {
      const p = r.part(trunk, 'Lift' + s + ':' + j, [s * 20, 13 + 6 * j, 18], 650)
      p.art.box(trim, [0, -0.65, 0], [6, 1.3, 5])
      p.art.box(light, [0, 0, 2.3], [6, 0.3, 0.3], [0, 0, 0], true)
      lift.push([p, [0, 0.4, 1.8]])
    }
    const route = r.path('D', lift)
    column[s === 1 ? 7 : 3].connect(route[0])
    const crown = r.path('D', [
      [trunk, [s * 18, 70, 17], [0, 0.6, 0.8]],
      f(trunk, s * 11, 71, 16),
      f(trunk, s * 4, 68, 16),
    ])
    r.link(route.at(-1)!, crown[0])
    r.link(crown.at(-1)!, upper[2])
  }
  for (const a of r.t.anchors) {
    if (a.terrain !== 'INNER PASSAGE')
      a.terrain = (
        {
          A: 'FOUNDATION',
          B: 'DIVINE ARMOR',
          C: 'ARM JOINT',
          D: 'GRAVITY LIFT',
          E: 'ASCENDED DIMENSION',
        } as Record<Route, string>
      )[a.route]
    a.maxDistance = 12
  }
  return { body, neck, head }
}
