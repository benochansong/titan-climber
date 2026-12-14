import * as T from 'three'
import { Sculpt, type XYZ } from './art'

// All coordinates are joint-local. Only the original surface participates in casts.
export function ornaments(a: Sculpt, id: number, n: string) {
  const side = n.startsWith('L') || n.includes('-1') ? -1 : 1
  const black = 0x172136,
    gold = 0xc48839,
    steel = 0x536577
  const c = [0, 0x87f7ff, 0xff7316, 0x94faff, 0xe7ffff, 0xff5729, 0x52ffda, 0xffe490][id]
  const spike = (p: XYZ, to: XYZ, w: number, color: number) => {
    const d = new T.Vector3(...to).sub(new T.Vector3(...p)),
      g = new T.ConeGeometry(w, d.length(), 6)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()))
    a.add(g, color, [(p[0] + to[0]) / 2, (p[1] + to[1]) / 2, (p[2] + to[2]) / 2])
  }
  const sides = [-1, 1]
  if (id <= 2) {
    const lava = id === 2
    if (n === 'Head') {
      for (const s of sides) {
        if (lava) {
          a.stone(black, [s * 3, 3.3, 0], [2.2, 4, 2.9], [0.2, 0, -s * 0.77])
          spike([s * 4, 4.3, 0.22], [s * 5.5, 8.4, -2], 1.2, black)
          spike([s * 3.6, 4.2, 0], [s * 3.6, 6.5, -1], 0.65, 0x70291e)
          a.line(c, [s * 1.6, 1.6, 2.6], [s * 4.3, 4.9, 0.97], 0.12)
        } else {
          a.box(steel, [s * 2.65, 2.35, 0], [1.25, 4.3, 4.6], [0.05, 0, -s * 0.15])
          for (let k = 0; k < 5; k++)
            a.box(
              k === 2 ? c : black,
              [s * 2.77, 1.18 + k * 0.49, 2.35],
              [1.04, 0.26, 0.4],
              [0, 0, s * 0.18],
              k === 2,
            )
          a.line(steel, [s * 2.92, 3, -1], [s * 3.28, 7, -0.7], 0.14, false)
        }
        for (let k = 0; k < 4; k++)
          a.box(
            lava ? 0x5b2b28 : steel,
            [s * (0.23 + k * 0.44), 0.89, 2.63],
            [0.31, 1.48 - 0.12 * k, 0.66],
            [0.2, 0, 0],
          )
      }
    } else if (n.endsWith('Shoulder')) {
      for (let j = 0; j < 5; j++) {
        const x = side * (1 + j * 0.72)
        if (lava) {
          const tip: XYZ = [x + side * (0.6 + j * 0.56), 4.6 + a.rand() * 3, -1.3]
          spike([x, 1.3, 0], tip, 1.39, black)
          a.line(c, [x, 2, 1.32], [tip[0], tip[1] - 0.55, -1.03], 0.076)
        } else {
          a.box(
            j % 2 ? black : steel,
            [x, 2.8 - 0.24 * j, -0.2],
            [1, 2.7, 6.3 - j * 0.29],
            [0, 0, -side * 0.25],
          )
          a.box(c, [x, 3.2 - 0.24 * j, 3 - j * 0.14], [0.49, 0.11, 0.19], [0, 0, 0], true)
          a.add(
            new T.CylinderGeometry(0.54, 0.8, 4 + j * 0.41, 10),
            black,
            [x, 3, -2],
            [0.1, 0, -0.14 * side],
          )
        }
      }
    } else if (/Forearm|Hand|Calf/.test(n)) {
      for (let i = 0; i < 4; i++) {
        const x = side * (i - 1.5) * 0.88
        if (n.endsWith('Hand'))
          a.stone(lava ? black : steel, [x, -2.94, 1.5], [0.81, 2.89, 1.47], [0.18, 0, 0])
        else if (lava) spike([side * 1.3, -i, 0], [side * 4, 2 - i, -1], 1, black)
        else a.line(i % 2 ? steel : gold, [x, -4, 1.72], [x, -0.45, 1.72], 0.24, false)
        a.line(c, [x, -2.88, 2.02], [x, -1.92, 2.07], 0.04)
      }
    } else if (n === 'Chest') {
      for (const s of sides)
        for (let i = 0; i < 5; i++) {
          const x = s * (5.4 - i * 0.28)
          a.stone(lava ? black : steel, [x, 6 - i * 1.2, 0], [3, 1.43, 5], [-0.24, 0, s * 0.45])
          a.line(c, [x - s, 5.6 - i * 1.2, 2.7], [x + s, 6.4 - i * 1.2, 2.6], 0.06)
        }
    } else return false
  } else if (id === 7) {
    if (n === 'Head') {
      a.ring(gold, [0, 3, -14], 24, 1.1)
      a.ring(c, [0, 3, -14], 26, 0.28, true, 64)
      for (let i = 0; i < 25; i++) {
        const t = (i * Math.PI) / 24
        spike(
          [23 * Math.cos(t), 3 + 23 * Math.sin(t), -14],
          [(i % 2 ? 29 : 36) * Math.cos(t), 3 + (i % 2 ? 29 : 36) * Math.sin(t), -14],
          1.54,
          gold,
        )
      }
      for (const s of sides) {
        for (let i = 0; i < 4; i++) {
          const x = s * (9 + i * 3)
          a.stone(i % 2 ? gold : black, [x, 3 + i, 3], [5, 32 - i, 15 - i * 2], [0.06, 0, -s * 0.2], 0.012)
          spike([x, 11, 4], [x + s * (5 + i), 22 + i * 2, -4], 3.5, gold)
          a.line(c, [x, -10, 11 - i], [x + s * 3, 14, 11 - i], 0.21)
        }
        a.stone(black, [s * 5, -7, 11], [7, 18, 4], [0.15, 0, -s * 0.25], 0.015)
        for (let j = 0; j < 3; j++)
          a.line(gold, [s * (1 + j * 2), -14, 12], [s * (4 + j * 2), -3, 14], 0.46, false)
      }
    } else if (n === 'Fortress' || n === 'Back') {
      const y = n === 'Back' ? 93 : 61
      for (const s of sides)
        for (let j = 0; j < (y > 90 ? 3 : 7); j++) {
          const x = s * (y > 90 ? 20 : 26 - j * 1.68)
          a.stone(j % 3 ? black : gold, [x, y - 7 * j, 1], [20, 10, 26], [0.04, 0, s * 0.43], 0.023)
          a.line(gold, [x - s * 8, y - 7 * j - 3, 14], [x + s * 9, y - 7 * j + 4, 14], 0.89, false)
          a.line(c, [x - s * 8, y - 7 * j - 4, 14], [x + s * 9, y - 7 * j + 3, 14], 0.18)
        }
    } else if (n.startsWith('Wing')) {
      for (let j = 0; j < 12; j++) {
        const x = side * (4 + j * 2.4)
        spike([x, 1, -5], [x + side * (21 + j), 54 - j * 8, -8], 4, j % 3 ? gold : black)
        a.line(c, [x, 3, -0.9], [x + side * (21 + j), 54 - j * 8, -8], 0.23)
      }
    } else if (/^Arm|^Elbow|^Knee|^Ankle/.test(n)) {
      const arm = n.startsWith('Arm'),
        y = arm ? 6 : n.startsWith('Elbow') ? -3 : 32
      for (let j = 0; j < 5; j++) {
        const x = side * ((arm ? 15 : 9) - 0.95 * j)
        a.stone(
          j % 2 ? 0x302c32 : black,
          [x, y - j * 6, 0],
          [arm ? 20 : 11, 11, arm ? 29 : 20],
          [0, 0, side * 0.38],
          0.034,
        )
        a.line(
          gold,
          [x - side * 6, y - j * 6 - 2, arm ? 14 : 10],
          [x + side * 6, y - j * 6 + 3, arm ? 14 : 10],
          0.8,
          false,
        )
        if (arm) spike([x, y - j * 6, 0], [x + side * 17, y + 20 - j * 7, -4], 6, gold)
      }
    } else if (n.startsWith('Hand')) {
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 3; j++)
          a.stone(j === 1 ? gold : black, [i * 4 - 6, -9 - j * 6, 5 - j], [3.86, 6.5, 6], [0.17, 0, 0], 0.025)
    } else return false
  } else {
    const ice = id === 4,
      mech = id === 5,
      sea = id === 6
    const hide = ice ? 0x548da8 : mech ? 0xb87237 : sea ? 0x155969 : 0x364f95
    const ivory = ice ? 0xaff6ff : mech ? steel : sea ? 0x49b6b1 : 0xbacedb
    if (n === 'Head') {
      const scale = sea ? 2 : 1
      for (const s of sides) {
        for (let j = 0; j < 5; j++) {
          const x = s * (3.5 + j * 0.32) * scale
          a.stone(
            j % 2 ? black : hide,
            [x, (2.3 - j * 0.63) * scale, (-4 + j * 1.5) * scale],
            [2.6 * scale, 2.48 * scale, 5 * scale],
            [0.3, s * 0.33, s * 0.42],
          )
          if (!mech)
            spike(
              [x, scale, (-2 + j) * scale],
              [x + s * (3 + j * 0.77) * scale, (5 - j * 0.92) * scale, (3 + j) * scale],
              1.2 * scale,
              ivory,
            )
          a.line(
            c,
            [x, scale * (2.7 - j * 0.63), (-6 + j * 1.5) * scale],
            [x + s * 1.2 * scale, (3.6 - j * 0.63) * scale, (-4 + j * 1.5) * scale],
            0.14 * scale,
          )
        }
        if (ice) spike([s * 4, 2, 0], [s * 8, 14, -2], 2.4, ivory)
        if (mech) for (let i = 0; i < 6; i++) a.box(black, [s * (0.4 + i * 0.59), -0.85, -6], [0.39, 3, 2.5])
        else if (!ice) {
          for (let j = 0; j < 7; j++)
            spike(
              [s * (2 + j * 0.22) * scale, 0, (-9 + j) * scale],
              [s * (2 + j * 0.21) * scale, -(j % 2 ? 2.5 : 1.62) * scale, (-9.45 + j) * scale],
              0.44 * scale,
              0xffefce,
            )
        }
      }
      if (!ice && !mech)
        for (const j of [0, 1])
          a.stone(
            hide,
            [0, (j ? -2.94 : 1) * scale, -6.8 * scale],
            [5.2 * scale, 1.96 * scale, 7 * scale],
            [j ? 0.16 : -0.06, 0, 0],
          )
    } else if (n === 'Neck' || n === 'Back' || /^Tail\d/.test(n)) {
      const back = n === 'Back',
        tail = n.startsWith('Tail'),
        size = tail ? 0.33 : back && id !== 3 ? 1.65 : 1
      for (let j = 0; j < (tail ? 1 : back ? 7 : 3); j++) {
        const z = tail ? 1.5 : (back ? -6 : -5) * size + j * 2 * size
        for (const s of sides) {
          const x = s * (back ? 4.8 : 3.3) * size
          a.stone(
            j % 2 ? black : hide,
            [x, (back ? 2.8 : 2) * size, z],
            [4 * size, 3.6 * size, 3 * size],
            [0.3, 0, -s * 0.57],
          )
          if (ice || mech)
            spike(
              [x, 3 * size, z],
              [x * 1.64, (ice ? 7 + a.rand() * 5 : 5.25) * size, z + 3],
              1.38 * size,
              ivory,
            )
          a.line(c, [x, 4 * size, z], [x * 1.4, 2.75 * size, z + 0.5], size * 0.079)
        }
        if (!mech) spike([0, 3 * size, z], [0, (ice ? 9 : 7) * size, z + 4 * size], 1.45 * size, hide)
      }
    } else if (n.startsWith('Wing') && n.includes(':')) {
      const chord = 14 - Number(n.at(-1)) * 3
      for (let j = 0; j < 5; j++) {
        const x = side * j * 2.2
        spike([x, 0, 0], [x + side * 3, 0, chord + 1 - j * 0.55], 0.68, ivory)
        a.line(c, [x, 0.84, 0], [x + side * 2, 0.72, -0.45], 0.087)
      }
    } else if (mech && /^Leg\d$|Knee/.test(n)) {
      for (const s of sides) {
        a.line(steel, [s * 1.82, -1, 0], [s * 1.82, -12, 0], 0.46, false)
        a.line(black, [s * 1.82, -2, 0], [s * 1.82, -8, 0], 0.68, false)
      }
      a.add(new T.CylinderGeometry(2.52, 2.52, 4.75, 12), hide, [0, 0, 0], [0, 0, 1.57])
    } else if (mech && n.includes('Jaw')) {
      for (let i = 0; i < 6; i++)
        spike([0, 0, -i * 2], [n.endsWith('-1') ? 3.5 : -3.5, 0, -i * 2 - 2], 1.2, steel)
    } else if (ice && n.endsWith('Foot')) {
      for (let i = -2; i <= 2; i++) spike([i * 1.3, 1.6, -3], [i * 1.86, 0.12, -8 + Math.abs(i)], 1.22, ivory)
    } else if (sea && /^T\d-[1357]$/.test(n)) {
      const r = 2.3 - Number(n.at(-1)) * 0.16
      for (const s of sides)
        for (let j = 0; j < 3; j++)
          a.add(
            new T.TorusGeometry(r * 0.31, r * 0.13, 4, 9),
            ivory,
            [s * r * 0.54, -r * 0.72, j * 1.56],
            [1.57, 0, s * 0.35],
          )
    } else if (sea && n.startsWith('Fin')) {
      for (let i = 0; i < 7; i++)
        spike([0, 0, 0], [side * (15 + Math.sin(i * 0.49) * 9), 0, 3 * i - 9], 1.6, ivory)
    } else return false
  }
  return true
}
