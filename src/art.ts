import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export function randomSource(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
export type XYZ = [number, number, number]
export const lit = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.91 })
const light = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
export const gold = 0xffbe46,
  hot = 0xfff1ae,
  bronze = 0x976037,
  dark = 0x20262c

// Batch the rigid details of each articulated part into a stone and an emissive draw.
export class Sculpt {
  private solid: T.BufferGeometry[] = []
  private bright: T.BufferGeometry[] = []
  constructor(public rand = randomSource(536)) {}
  add(g: T.BufferGeometry, color: number, p: XYZ, rotation: XYZ = [0, 0, 0], glow = false, noise = 0) {
    if (g.index) g = g.toNonIndexed()
    g.deleteAttribute('uv')
    g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rotation)))
    g.translate(...p)
    const rgb = new T.Color(color),
      count = g.attributes.position.count
    const colors = new Float32Array(count * 3)
    for (let i = 0; i < count; i += 3) {
      const k = noise ? 0.94 + (this.rand() - 0.5) * noise : 1
      for (let j = 0; j < 3; j++)
        rgb
          .clone()
          .multiplyScalar(k)
          .toArray(colors, (i + j) * 3)
    }
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    ;(glow ? this.bright : this.solid).push(g)
  }
  box(c: number, p: XYZ, size: XYZ, rot: XYZ = [0, 0, 0], glow = false) {
    this.add(new T.BoxGeometry(...size), c, p, rot, glow)
  }
  ring(c: number, p: XYZ, r: number, w: number, glow = false, segments = 32) {
    this.add(new T.TorusGeometry(r, w, 5, segments), c, p, [0, 0, 0], glow)
  }
  line(c: number, a: XYZ, b: XYZ, w: number, glow = true) {
    const d = new T.Vector3(...b).sub(new T.Vector3(...a))
    const g = new T.CylinderGeometry(w, w, d.length(), 5)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()))
    this.add(g, c, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [0, 0, 0], glow)
  }
  // Asymmetric, bevelled rock strata. Faces share positions but carry independent tints.
  stone(c: number, p: XYZ, [w, h, d]: XYZ, rot: XYZ = [0, 0, 0], jitter = 0.09) {
    const vertices: number[] = [],
      rim: XYZ[] = []
    for (const [y, s] of [
      [-0.5, 0.71],
      [-0.32, 1],
      [0.33, 0.98],
      [0.5, 0.77],
    ]) {
      for (const [x, z] of [
        [-0.65, 1],
        [0.65, 1],
        [1, 0.55],
        [1, -0.62],
        [0.63, -1],
        [-0.6, -1],
        [-1, -0.63],
        [-1, 0.61],
      ]) {
        const j = () => (this.rand() - 0.5) * jitter
        rim.push([w * (x * s * 0.5 + j()), h * (y + j()), d * (z * s * 0.5 + j())])
      }
    }
    for (let i = 0; i < 8; i++) {
      const n = (i + 1) % 8
      for (let k = 0; k < 24; k += 8) {
        const a = i + k,
          b = n + k
        vertices.push(...rim[a], ...rim[b], ...rim[a + 8], ...rim[b], ...rim[b + 8], ...rim[a + 8])
      }
      vertices.push(0, -h * 0.5, 0, ...rim[n], ...rim[i], 0, h * 0.5, 0, ...rim[i + 24], ...rim[n + 24])
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    g.computeVertexNormals()
    this.add(g, c, p, rot, false, 0.35)
  }
  get solidVertices() {
    return this.solid.reduce((n, g) => n + g.attributes.position.count, 0)
  }
  bake(parent: T.Object3D, material: T.Material = lit) {
    const merge = (arr: T.BufferGeometry[], mat: T.Material) => {
      const mesh = new T.Mesh(mergeGeometries(arr), mat)
      mesh.castShadow = mesh.receiveShadow = mat !== light
      parent.add(mesh)
      arr.length = 0
      return mesh
    }
    if (!this.solid.length && this.bright.length) return merge(this.bright, light)
    if (this.bright.length) merge(this.bright, light)
    return merge(this.solid, material)
  }
}
let halo: T.SpriteMaterial | undefined
export function glow(parent: T.Object3D, p: XYZ, size: number) {
  if (!halo) {
    const data = new Uint8Array(64 * 64 * 4)
    for (let i = 0; i < 4096; i++) {
      const r = Math.hypot((i % 64) - 31.5, Math.floor(i / 64) - 31.5) / 32
      data.set([255, 255, 255, 255 * Math.max(0, 1 - r) ** 3], i * 4)
    }
    const map = new T.DataTexture(data, 64, 64)
    map.needsUpdate = true
    halo = new T.SpriteMaterial({
      map,
      color: 0xff8b1a,
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    })
  }
  const sprite = new T.Sprite(halo)
  sprite.position.set(...p)
  sprite.scale.setScalar(size)
  parent.add(sprite)
  return sprite
}
