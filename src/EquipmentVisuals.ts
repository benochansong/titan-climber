import * as T from 'three'
import { Sculpt, bronze, dark } from './art'
import type { GameEngine } from './GameEngine'
import { equipped } from './Progression'
import { catalog } from './Gear'

const pigments: Record<string, number> = {
  earth: 0xffb93e,
  iron: 0x4cdeff,
  fire: 0xff5722,
  reaper: 0xff6431,
  storm: 0x998aff,
  frost: 0xa2faff,
  abyss: 0x46ffc9,
}
export function trim(g: GameEngine, preview = false) {
  const added: T.Group[] = [],
    p = g.player.model,
    fx = g.combatFX,
    r = g.hunt.records
  fx.tint.fill(0)
  if (!preview && (!g.hunt.active || r.standard || g.mission.lesson)) return
  for (let i = 0; i <= 10; i++) {
    const item = equipped(r.data.growth, i)
    if (!item) continue
    const { id, plus } = item,
      d = catalog[id],
      divine = d.rarity === 4,
      legend = d.rarity >= 3
    if (!plus && d.starter) continue
    const c = divine
      ? 0xffea97
      : (pigments[id] ?? (plus === 10 ? 0xffd359 : plus >= 9 ? 0xd293ff : plus >= 6 ? 0x76deff : 0xb5faff))
    const m = divine
      ? 0xca9039
      : id === 'frost'
        ? 0x74bcdf
        : id === 'iron'
          ? 0x5b667d
          : legend
            ? 0x283243
            : bronze
    const parents =
      i < 5
        ? [fx.arms[i]]
        : i === 7 || i === 8
          ? p.limbs.slice(i === 7 ? 0 : 2, i === 7 ? 2 : 4).map((l) => l.children[0])
          : [p.torso]
    for (const parent of parents) {
      const a = new Sculpt(),
        root = new T.Group()
      parent.add(root)
      added.push(root)
      const tier = plus === 10 ? 4 : Math.floor(plus / 3)
      if (i < 5) {
        if (legend || tier) fx.tint[i] = c
        for (let j = 0; j <= tier; j++)
          a.ring(j ? c : m, [0, 0, -0.19 - j * 0.061], 0.131 + j * 0.007, 0.016, !!j, 12)
        if (tier >= 2 || legend)
          for (const s of [-1, 1]) {
            const z = [-1.55, -1.42, -1, -0.44, -2.42][i]
            a.line(c, [s * 0.134, 0, -0.19], [s * (i === 1 ? 0.35 : 0.049), 0, z], 0.021)
            for (let j = 0; j < 1 + tier + (legend ? 3 : 0); j++) {
              const u = i === 1 ? z - 0.21 + j * 0.079 : z * 0.3 + j * z * 0.063
              a.stone(
                m,
                [s * (i === 1 ? 0.32 : 0.125), 0, u],
                [i === 1 ? 0.24 : 0.068, 0.109, 0.31],
                [0, -s * 0.57, 0],
                0.02,
              )
            }
            if (divine || plus === 10) a.line(c, [s * 0.201, 0, -0.32], [s * 0.09, 0, z], 0.019)
          }
      } else if (i === 6) {
        for (const s of [-1, 1]) {
          for (let j = 0; j < (legend ? 4 : 2); j++) {
            a.stone(
              m,
              [s * (0.246 + j * 0.022), 0.24 + j * 0.065, 0.17],
              [0.162, 0.16, 0.246],
              [0, 0, -s * 0.26],
            )
            a.line(c, [s * 0.253, 0.224 + j * 0.065, 0.306], [s * 0.37, 0.277 + j * 0.065, 0.295], 0.011)
            if (divine || id === 'frost')
              a.add(
                new T.ConeGeometry(0.063, 0.38, 5),
                m,
                [s * (0.29 + j * 0.038), 0.43 + j * 0.05, 0.2],
                [0.13, 0, -s * 0.54],
              )
          }
          if (id === 'abyss')
            a.add(new T.CylinderGeometry(0.078, 0.078, 0.47, 8), m, [s * 0.216, 0.31, 0.336])
        }
      } else if (i === 7 || i === 8) {
        a.stone(m, [0, -0.197, 0.03], [0.23, 0.23, 0.216])
        a.line(c, [-0.09, -0.217, 0.155], [0.09, -0.217, 0.155], 0.016)
      } else if (i === 5) {
        a.stone(m, [0, 0.826, 0.033], [0.388, 0.227, 0.384])
        a.box(c, [0, 0.82, 0.233], [0.22, 0.033, 0.028], [0, 0, 0], true)
      } else if (i === 9) {
        for (const s of [-1, 1]) {
          a.ring(m, [s * 0.149, 0.22, 0.367], 0.111, 0.025)
          a.ring(c, [s * 0.149, 0.22, 0.377], 0.081, 0.014, true)
          if (legend) a.line(c, [s * 0.235, 0.225, 0.39], [s * 0.326, 0.56, 0.3], 0.017)
        }
      } else {
        a.box(dark, [0, 0.36, 0.359], [0.139, 0.139, 0.067], [0, 0, 0.785])
        a.ring(c, [0, 0.36, 0.401], 0.072, 0.016, true)
      }
      if (i >= 5)
        for (let k = 0; k < tier; k++)
          a.box(
            c,
            [
              (k - (tier - 1) / 2) * 0.032,
              i === 5 ? 0.86 : i === 7 || i === 8 ? -0.15 : 0.28,
              i === 5 ? 0.237 : i === 7 || i === 8 ? 0.16 : 0.389,
            ],
            [0.019, 0.041, 0.016],
            [0, 0, 0.21],
            true,
          )
      a.bake(root)
    }
  }
  return () => {
    for (const root of added) {
      root.removeFromParent()
      root.traverse((x) => {
        if (x instanceof T.Mesh) x.geometry.dispose()
      })
    }
  }
}
