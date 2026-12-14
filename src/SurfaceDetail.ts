import { ornaments } from './TitanOrnaments'
import * as T from 'three'
import { randomSource, Sculpt } from './art'
import type { GameEngine } from './GameEngine'

// Packed repeatable weathering. Red = pits, green = erosion, blue = fissure network.
function etching() {
  const rand = randomSource(301),
    n = 256,
    bytes = new Uint8Array(n * n * 4)
  const cells = Array.from({ length: 48 }, () => [rand() * n, rand() * n])
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let a = 1e6,
        b = a
      const u = x + 2 * Math.sin(y * 0.27) + 5 * Math.cos(y * 0.0736),
        v = y + 3 * Math.sin(x * 0.147)
      for (const [px, py] of cells) {
        const dx = Math.abs(u - px),
          dy = Math.abs(v - py),
          d = Math.min(dx, n - dx) ** 2 + Math.min(dy, n - dy) ** 2
        if (d < a) {
          b = a
          a = d
        } else if (d < b) b = d
      }
      const seam = Math.sqrt(b) - Math.sqrt(a)
      const noise = rand()
      bytes.set(
        [noise * 255, Math.min(255, Math.sqrt(a) * 7 + noise * 43), 255 * Math.max(0, 1 - seam / 1.7), 255],
        (y * n + x) * 4,
      )
    }
  const tex = new T.DataTexture(bytes, n, n)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.generateMipmaps = true
  tex.minFilter = T.LinearMipMapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.needsUpdate = true
  return tex
}
let grain: T.DataTexture
export const surfaceTime = { value: 0 },
  detail = { value: 1 }
export function finish(m: T.MeshStandardMaterial, kind: number) {
  grain ??= etching()
  m.customProgramCacheKey = () => 'etched' + kind
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { etch: { value: grain }, etchTime: surfaceTime, etchAmount: detail })
    s.vertexShader =
      'varying vec3 relief;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n relief=position;')
    s.fragmentShader =
      'uniform float etchAmount,etchTime; uniform sampler2D etch; varying vec3 relief;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
 vec2 st=(relief.xy+relief.z*vec2(.64,.43)) * ${kind === 7 ? '.043' : '.185'};
 vec3 pat=texture2D(etch,st).rgb;
 vec3 grit=texture2D(etch,st*3.7).rgb;
 float seam=pat.b*pat.g;
 float gain=(.24*pat.r+.29*grit.r+.21*pat.g-.35);
 diffuseColor.rgb*=max(vec3(.2),vec3(1.+etchAmount*(gain-seam*.83)));
 ${kind === 0 ? 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.056,.083,.041),etchAmount*smoothstep(.66,.97,pat.g)*grit.g*.55);' : ''}
 ${kind === 2 ? 'diffuseColor.rgb+=vec3(.78,.085,.004)*seam*etchAmount*(.7+.28*sin(etchTime*2.+relief.y))*smoothstep(.24,.82,pat.g);' : ''}
 ${[1, 5, 7].includes(kind) ? 'diffuseColor.rgb+=vec3(.14,.12,.09)*grit.b*pat.r*etchAmount;' : ''}
 `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\n roughnessFactor=clamp(roughnessFactor+etchAmount*(pat.r-.5)*.23,.12,1.);',
        )
  }
  m.needsUpdate = true
}
export function monolith(a: Sculpt, name: string) {
  const s = name.startsWith('L') ? -1 : 1,
    rand = a.rand
  const slate = 0x485053,
    rust = 0x996039,
    moss = 0x465343,
    ivory = 0xffdb84
  if (name.endsWith('Shoulder')) {
    for (let j = 0; j < 7; j++) {
      const x = s * (0.6 + j * 0.55)
      a.stone(
        j % 3 ? slate : moss,
        [x, 2.8 + 0.35 * Math.sin(j) + rand() * 0.5, -0.46],
        [1.58, 2.5 + rand() * 2, 4.9 - j * 0.28],
        [0.16, 0, -s * (0.1 + j * 0.1)],
        0.15,
      )
      a.line(rust, [x, 2.56, 2.12 - j * 0.15], [x + s * 0.85, 4.15, 1.22 - j * 0.13], 0.086, false)
    }
    for (let k = 0; k < 4; k++) {
      const x = s * (3.42 - k * 0.22)
      a.stone(
        k % 2 ? 0x53565a : 0x343842,
        [x, 1 - k * 0.78, 0.18],
        [2.45, 1.65, 4.6],
        [0, s * 0.14, s * 0.31],
        0.07,
      )
      a.line(ivory, [x, 1.25 - k * 0.78, 2.52], [x + s * 0.5, 0.8 - k * 0.78, 2.51], 0.042)
    }
  } else if (name === 'Head') {
    for (const side of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        const x = side * (1.9 + j * 0.36)
        a.stone(
          0x434944,
          [x, 2.56 + j * 0.56, 0.1],
          [0.79, 4.25 - j * 0.25, 3.35 - j * 0.34],
          [0.12, side * 0.08, -side * (0.11 + j * 0.12)],
        )
        a.line(
          ivory,
          [x, 2.6 + j * 0.47, 1.9 - j * 0.17],
          [x + side * 0.5, 4.5 + j * 0.4, 1.85 - j * 0.17],
          0.034,
        )
      }
      a.stone(rust, [side * 1.72, 1.54, 2.16], [0.46, 2.64, 0.7], [0, 0, -side * 0.26], 0.03)
    }
    for (let j = -3; j <= 3; j++)
      a.stone(
        j % 2 ? slate : rust,
        [j * 0.38, 0.88, 2.13],
        [0.39, 1.29 - Math.abs(j) * 0.17, 0.79],
        [0.21, 0, j * 0.1],
        0.05,
      )
  } else if (name === 'Chest') {
    for (const sign of [-1, 1])
      for (let j = 0; j < 5; j++) {
        a.stone(
          j % 2 ? slate : 0x343c40,
          [sign * (5.6 - 0.22 * j), 4.45 - j * 1.1, -1],
          [2.6, 1.7, 4.26],
          [-0.14, sign * 0.24, sign * 0.3],
          0.065,
        )
        a.line(0x53cebc, [sign * 5, 4.67 - j * 1.1, 1.22], [sign * 6, 5.1 - j * 1.1, 1.3], 0.04)
      }
  } else if (name.endsWith('Forearm') || name.endsWith('Thigh')) {
    for (let j = 0; j < 5; j++) {
      const y = -0.96 - j * 0.92
      a.stone(j % 2 ? moss : slate, [s * 1.85, y, -0.3], [1.4, 1.45, 3.8], [0.14, s * 0.09, s * 0.29], 0.09)
      a.line(rust, [s * 2.36, y + 0.49, 1.2], [s * 2.48, y - 0.35, 1.32], 0.12, false)
    }
  } else if (name.endsWith('Hand')) {
    for (let j = 0; j < 4; j++)
      a.stone(0x555957, [s * (j - 1.5) * 0.78, -2.25, 1.08], [0.72, 1.68, 1.07], [0.3, 0, 0])
  } else return false
  return true
}
export class Relief {
  private mounts: { root: T.Group; parent: T.Object3D; distance: number; level: number }[] = []
  private owned = new Set<T.Material>()
  private restore: (() => void)[] = []
  private focus = new T.Vector3()
  constructor(
    readonly g: GameEngine,
    readonly id: number,
  ) {
    const stone = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: [0.82, 0.36, 0.68, 0.47, 0.27, 0.48, 0.31, 0.29][id],
      metalness: [0.07, 0.7, 0.09, 0.18, 0.14, 0.61, 0.12, 0.54][id],
      flatShading: true,
    })
    this.owned.add(stone)
    finish(stone, id)
    const copies = new Map<T.Material, T.Material>()
    for (const part of g.titan.parts) {
      const decorate = (m: T.Mesh) => {
        const old = m.material
        if (!(old instanceof T.MeshStandardMaterial) || !old.vertexColors) return
        if (!copies.has(old)) {
          const fresh = old.clone()
          finish(fresh, id)
          copies.set(old, fresh)
          this.owned.add(fresh)
        }
        m.material = copies.get(old)!
        this.restore.push(() => (m.material = old))
      }
      decorate(part.surface)
      for (const m of part.children) if (m instanceof T.Mesh && m.userData.zone) decorate(m)
      const a = new Sculpt(randomSource(91 + part.name.length))
      if (!(id === 0 ? monolith(a, part.name) : ornaments(a, id, part.name))) continue
      const root = new T.Group()
      a.bake(root, stone)
      part.add(root)
      this.mounts.push({
        root,
        parent: part,
        distance: [96, 122, 138, 186, 214, 196, 248, 510][id],
        level: 0,
      })
    }
  }
  draw(time: number, quality: number) {
    surfaceTime.value = time
    detail.value = [0.28, 0.65, 0.92, 1][quality]
    for (const m of this.mounts) {
      const d = m.parent.getWorldPosition(this.focus).distanceTo(this.g.view.camera.position) / m.distance
      const target = d < 0.25 ? 0 : d < 0.62 ? 1 : d < 1 ? 2 : 3
      if (target < m.level || d > [0.27, 0.65, 1.05, Infinity][m.level]) m.level = target
      const n = m.parent.name,
        h = this.g.hunt
      m.root.visible = m.level <= quality && m.level !== 3 && !this.g.combat.damage.zones.get(n)?.detached
      if (!m.root.visible) continue
      if (this.id === 3 && n.startsWith('Wing')) {
        const lost = this.g.beast?.dead(n.includes('-') ? 'Port' : 'Starboard')
        m.root.rotation.x = 0.036 * Math.sin(time * 5 + Number(n.at(-1)))
        m.root.scale.z = lost ? 0.54 : 1
      }
      if (this.id === 7 && h.phase >= 2) {
        const layer = h.phase >= 3 ? 2 : 1
        const shift = layer * (1 + 0.66 * Math.sin(time * 1.72 + n.length))
        m.root.position.y = shift
        m.root.position.x = n.includes('-') ? -shift : /1$/.test(n) ? shift : 0
        if (n === 'Fortress' || n === 'Back') m.root.rotation.y = 0.09 * layer * Math.sin(time * 0.89)
      }
    }
  }
  dispose() {
    for (const undo of this.restore) undo()
    for (const m of this.mounts) {
      m.root.removeFromParent()
      m.root.traverse((x) => {
        if (x instanceof T.Mesh) x.geometry.dispose()
      })
    }
    this.owned.forEach((m) => m.dispose())
  }
}
