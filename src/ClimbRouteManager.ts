import { locate, plates, anchorOwner } from './Structure'
import { Vector3, Raycaster } from 'three'
import { bronze, gold, Sculpt, type XYZ } from './art'
import { ClimbAnchor, type Kind, type Route, type Surface } from './ClimbAnchor'
import type { TitanBodyPart as Part } from './TitanBodyPart'
type Spec = [Part, number, number, number, Kind?, Surface?]

// Neutral pose samples are converted once. The graph has no dependency on world axes at runtime.
export function buildRoutes(parts: Part[]) {
  const anchors: ClimbAnchor[] = [],
    ray = new Raycaster()
  const part = (name: string) => parts.find((p) => p.name === name)!
  const belly = part('Abdomen'),
    hip = part('Pelvis'),
    chest = part('Chest'),
    head = part('Head'),
    neck = part('Neck')
  const art = new Map<string, { p: Part; b: Sculpt; owner: string }>()
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'L' : 'R',
      limb = (name: string) => part(side + ' ' + name)
    const foot = limb('Ankle'),
      shin = limb('Calf'),
      knee = limb('Knee'),
      thigh = limb('Thigh'),
      shoulder = limb('Shoulder')
    const hand = limb('Hand'),
      fore = limb('Forearm'),
      arm = limb('Arm')
    function node(route: Route, spec: Spec, yaw = 0) {
      const [
        bone,
        y,
        x,
        z,
        kind = 'NORMAL',
        surface = kind === 'REST'
          ? 'flat'
          : kind === 'JOINT'
            ? 'joint'
            : kind === 'OVERHANG'
              ? 'overhang'
              : kind === 'UNSTABLE'
                ? 'broken'
                : 'stable',
      ] = spec
      const n = new Vector3(Math.sin(yaw) * s, kind === 'OVERHANG' ? -0.38 : 0, Math.cos(yaw)).normalize()
      const position = new Vector3(x * s, y, z)
      if (yaw === 0 || yaw === Math.PI) {
        ray.set(new Vector3(x * s, y, n.z * 8), new Vector3(0, 0, -n.z))
        const hit = ray.intersectObject(bone.surface, false)[0]
        if (hit) position.z = n.z * Math.max(Math.abs(z), Math.abs(hit.point.z) + 0.095)
      }
      const p = bone.worldToLocal(position)
      const plate = plates[locate(bone.name, p).replace(/^[LR] /, '')]
      if (
        plate &&
        Math.abs(n.z) > 0.95 &&
        Math.sign(plate[0][2]) === Math.sign(n.z) &&
        Math.abs(p.x - plate[0][0] * (bone.name.startsWith('L ') ? -1 : 1)) < plate[1][0] * 0.5 + 0.1 &&
        Math.abs(p.y - plate[0][1]) < plate[1][1] * 0.5 + 0.1
      ) {
        p.z = n.z * Math.max(Math.abs(p.z), Math.abs(plate[0][2]) + plate[1][2] / 2 + 0.066)
      }
      const a = new ClimbAnchor(route + side + '-' + anchors.length, bone, p, n, route, kind, surface)
      anchors.push(a)
      return a
    }
    const chain = (route: Route, specs: Spec[], yaw = 0) => {
      const line = specs.map((v) => node(route, v, yaw))
      line.slice(1).forEach((a, i) => line[i].connect(a, line[i].kind === 'JUMP'))
      return line
    }
    const front = [-1, 1].map((k) =>
      chain('A', [
        [foot, 1.16, 2.45 + 0.7 * k, 4.05, 'HANDHOLD'],
        [shin, 2.65, 2.45 + 0.7 * k, 2.32],
        [shin, 4.55, 2.45 + 0.7 * k, 2.33],
        [knee, 6.91, 2.45 + 0.7 * k, 2.84, 'JOINT'],
        [thigh, 8.96, 2.46 + 0.7 * k, 2.58, 'REST'],
        [thigh, 11, 2.45 + 0.7 * k, 2.39],
        [hip, 13.49, 2.18 + 0.7 * k, 2.54, 'JOINT'],
        [belly, 15.36, 1.92 + 0.7 * k, 2.56, 'REST'],
        [belly, 17.29, 1.68 + 0.7 * k, 2.59],
        [chest, 19.17, 1.7 + 0.76 * k, 3.22],
        [chest, 21.1, 2.49 + 0.8 * k, 3.52, 'WEAKPOINT'],
        [chest, 22.6, 3.96 + 0.74 * k, 3.48],
        [shoulder, 24.04, 5.69 + 0.7 * k, 3.29, 'REST'],
        [shoulder, 25.32, 4.52 + 0.57 * k, 2.79],
        [head, 26.34, 1.64 + 0.45 * k, 2.69],
        [head, 27.94, 1.03 + 0.49 * k, 2.8],
        [head, 29.33, 0.99 + 0.48 * k, 2.6, 'REST'],
      ]),
    )
    front[0].forEach((a, i) => {
      a.connect(front[1][i])
      if (i > 0) {
        a.connect(front[1][i - 1])
        front[1][i].connect(front[0][i - 1])
      }
    })
    const back = chain(
      'B',
      [
        [foot, 1.22, 2.45, -2.04],
        [shin, 2.83, 2.96, -1.87],
        [shin, 4.74, 2.23, -1.88, 'FOOTHOLD'],
        [knee, 6.83, 2.82, -2.14, 'JOINT'],
        [thigh, 8.98, 1.58, -2.24, 'REST'],
        [thigh, 10.7, 2.68, -2.16, 'NORMAL', 'smooth'],
        [hip, 12.62, 1.67, -2.32],
        [hip, 14, 2.4, -2.52, 'REST'],
        [belly, 15.69, 0.75, -2.28],
        [belly, 17.28, 2.5, -2.14, 'REST'],
        [chest, 19.12, 1.17, -2.91],
        [chest, 20.65, 3.23, -2.84, 'REST'],
        [chest, 22.16, 1.29, -3.15, 'WEAKPOINT'],
        [chest, 23.94, 2.8, -2.9, 'REST'],
        [neck, 25.2, 0.98, -2.12, 'JOINT'],
        [head, 26.74, 1.68, -1.91],
        [head, 28, 0.55, -1.97],
        [head, 29.38, 1.16, -1.96, 'REST'],
      ],
      Math.PI,
    )
    const fast = chain('C', [
      [hand, 9.54, 6.35, 2, 'HANDHOLD'],
      [hand, 11.05, 6.35, 2.14],
      [fore, 12.39, 6.35, 2.36, 'JOINT'],
      [fore, 13.74, 6.35, 2.66],
      [fore, 15.04, 6.35, 2.66, 'REST'],
      [fore, 16.43, 6.35, 2.47],
      [arm, 17.67, 6.35, 2.04, 'JOINT'],
      [arm, 19.15, 6.35, 2.2],
      [arm, 20.56, 6.35, 2.21],
      [shoulder, 22.2, 6.35, 3.04, 'JOINT'],
    ])
    fast.at(-1)!.connect(front[1][12])
    const shortcut = chain(
      'D',
      [
        [foot, 1.31, 4.74, 1.46],
        [shin, 3.63, 4.47, 0.85, 'UNSTABLE'],
        [knee, 6.42, 4.8, 0.88, 'JOINT'],
        [thigh, 9.23, 4.76, 0.94, 'UNSTABLE'],
        [thigh, 11.62, 4.68, 1.06, 'OVERHANG'],
        [hip, 14.04, 4.34, 1.27, 'JUMP', 'broken'],
        [chest, 18.39, 5.34, 1.76, 'OVERHANG'],
        [chest, 21.32, 5.84, 2.43, 'UNSTABLE'],
      ],
      1.13,
    )
    shortcut[7].connect(front[1][12])
    for (const [i, j, k] of [
      [0, 0, 0],
      [2, 3, 3],
      [3, 4, 4],
      [5, 6, 7],
      [7, 10, 11],
    ]) {
      const a = shortcut[i],
        p = a.world
      const bridge = node('D', [a.part as Part, p.y, Math.abs(p.x), -1.04, 'FOOTHOLD'], 2)
      a.connect(front[1][j])
      a.connect(bridge)
      bridge.connect(back[k])
    }
    const flank = node('B', [shoulder, 24.03, 5.8, -2.94, 'REST'], Math.PI)
    flank.connect(back[13])
    const out = node('C', [shoulder, 24.03, 8.98, 1.65], 1.24)
    const rear = node('C', [shoulder, 24.03, 8.83, -1.38], 2.03)
    front[1][12].connect(out)
    out.connect(rear)
    rear.connect(flank)
    for (const a of anchors.filter((a) => a.id[1] !== side)) {
      for (const b of anchors)
        if (
          b.id[1] === side &&
          b.route === a.route &&
          Math.abs(b.world.y - a.world.y) < 0.3 &&
          a.world.distanceTo(b.world) < 2.42
        )
          a.connect(b)
    }
  }
  // Bake all ledges per bone, including physical footholds below resting centers.
  for (const a of anchors) {
    const owner = anchorOwner(a)
    if (!art.has(owner)) art.set(owner, { p: a.part as Part, b: new Sculpt(), owner })
    const builder = art.get(owner)!.b,
      n = a.localNormal,
      p = a.local
    const rot: XYZ = [0, Math.atan2(n.x, n.z), 0]
    const at = (h: number, z: number): XYZ => [p.x + z * n.x, p.y + h, p.z + z * n.z]
    builder.stone(
      a.risk ? 0x643d30 : a.rest ? 0x747a68 : 0x424d53,
      at(-0.13, -0.86),
      [1.05, 0.57, 1.93],
      rot,
      a.risk ? 0.18 : 0.065,
    )
    builder.box(bronze, at(0, 0), [0.62, 0.16, 0.18], rot)
    builder.box(a.risk ? 0xff6740 : gold, at(0.04, 0.1), [0.54, 0.057, 0.05], rot, true)
    if (a.rest) {
      builder.box(0x626963, at(-1.07, -0.08), [1.55, 0.32, 2.51], rot)
      builder.box(0x93ffcf, at(-1, 1.19), [1.11, 0.045, 0.041], rot, true)
    }
  }
  for (const { p, b, owner } of art.values()) {
    const offset = p.children.length
    b.bake(p)
    for (const mesh of p.children.slice(offset)) {
      mesh.name = 'Climbing surface'
      mesh.userData.owner = owner
    }
  }
  return anchors
}
