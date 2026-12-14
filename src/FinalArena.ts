import * as T from 'three'
import { Sculpt, randomSource } from './art'
import type { Creature } from './Creature'
import { sea } from './MotionField'

export class FinalArena {
  grips = new T.InstancedMesh(new T.BoxGeometry(1.32, 0.24, 0.27), new T.MeshBasicMaterial(), 220)
  private axis = new T.Vector3(0, 0, 1)
  private tint = new T.Color()
  private tide = { value: 0 }
  water?: T.Mesh<T.PlaneGeometry, T.MeshPhongMaterial>
  orbit = new T.Group()
  rupture = new T.Group()
  beam = new T.Mesh(
    new T.CylinderGeometry(0.34, 0.68, 1, 12),
    new T.MeshBasicMaterial({ color: 0xff9a62, transparent: true, opacity: 0.82 }),
  )
  debris = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshStandardMaterial({ color: 0x645770, flatShading: true }),
    80,
  )
  private tmp = new T.Object3D()
  private v = new T.Vector3()
  constructor(
    readonly b: Creature,
    root: T.Group,
  ) {
    const rand = randomSource(127)
    const art = new Sculpt(rand)
    if (b.ocean) {
      const geo = new T.PlaneGeometry(580, 580, 132, 132)
      geo.rotateX(-Math.PI / 2)
      this.water = new T.Mesh(
        geo,
        new T.MeshPhongMaterial({
          color: 0x147594,
          emissive: 0x073146,
          shininess: 56,
          flatShading: false,
          transparent: true,
          depthWrite: false,
          opacity: 0.61,
          side: T.DoubleSide,
        }),
      )
      this.water.material.onBeforeCompile = (shader) => {
        // Analytic height + first derivatives use the same clock and constants as swimming.
        shader.uniforms.tide = this.tide
        shader.vertexShader =
          'uniform float tide;\n' +
          shader.vertexShader
            .replace(
              '#include <beginnormal_vertex>',
              `
 float wx=tide*${sea.speed}+position.x*${sea.fx};
 float wz=tide+position.z*${sea.fz};
 vec3 objectNormal=normalize(vec3(-${sea.ax * sea.fx}*cos(wx),1.,-${sea.az * sea.fz}*cos(wz)));
 `,
            )
            .replace(
              '#include <begin_vertex>',
              `#include <begin_vertex>
 transformed.y+=${sea.ax}*sin(wx)+${sea.az}*sin(wz);`,
            )
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
      float swell = sin(vViewPosition.x*.39+vViewPosition.z*.21+sin(vViewPosition.z*.63))*.48+sin(vViewPosition.y*3.7)*.5;
      diffuseColor.rgb += vec3(.13,.47,.5)*smoothstep(.68,1.,swell);
      `,
        )
      }
      this.water.position.y = sea.level
      this.water.frustumCulled = false
      root.add(this.water)
      for (let j = 0; j < 7; j++) {
        const arc = new T.Mesh(
          new T.TorusGeometry(14 - j * 1.7, 0.12, 5, 50, 4.7),
          new T.MeshBasicMaterial({ color: 0x56ffda, transparent: true, opacity: 0.58 }),
        )
        arc.rotation.x = Math.PI / 2
        arc.rotation.z = j * 0.61
        arc.position.y = 5 - j * 2
        this.orbit.add(arc)
      }
      for (let j = 0; j < 54; j++) {
        const a = j * 2.39,
          d = 65 + rand() * 90,
          x = Math.sin(a) * d,
          z = Math.cos(a) * d,
          h = rand() * 73 + 24
        art.stone(0x162b45, [x, h * 0.4, z], [17, h, 14], [0, a, 0.23])
        art.add(new T.CylinderGeometry(2, 3, h, 8), 0x31436d, [x, h * 0.5, z], [0, 0, 0.14])
        art.add(
          new T.TorusGeometry(3, 0.31, 5, 14),
          0x59d3e6,
          [x - h * 0.064, h, z],
          [Math.PI / 2, 0, 0],
          true,
        )
      }
      for (let j = 0; j < 4; j++) {
        const x = j * 10 - 65
        art.box(0x314762, [x, 98, -39], [10, 6, 17])
        art.box(0xd57444, [x, 102, -39], [8, 4, 9])
        art.line(0xffd39d, [x - 4, 103, -34], [x + 4, 103, -34], 0.15)
        art.box(0x132d55, [x, 90, -39], [4, 21, 6])
      }
      art.stone(0x273148, [26, 8, 43], [15, 11, 67], [0.24, 0.21, -0.46])
      art.box(0x527081, [26, 14, 43], [12, 9, 17], [0.24, 0.21, -0.46])
      for (let k = 0; k < 72; k++) {
        const x = rand() * 150 - 75,
          y = rand() * 68 + 5,
          z = rand() * 142 - 71
        art.add(new T.IcosahedronGeometry(0.43), k % 2 ? 0x63fff3 : 0x956fff, [x, y, z], [0, 0, 0], true)
      }
    } else {
      const cracks = new Sculpt(rand)
      for (let j = 0; j < 48; j++) {
        const a = j * 2.4,
          d = 80 + rand() * 96,
          x = d * Math.sin(a),
          z = d * Math.cos(a),
          h = 10 + rand() * 87
        art.box(0x393248, [x, h * 0.45, z], [14, h, 14], [0.13, 0, 0.04])
        for (let y = 5; y < h; y += 9) art.box(0xeeb76b, [x, y, z], [14.3, 0.24, 14.3], [0.13, 0, 0.04], true)
        cracks.line(0xb17dff, [x, 0.3, z], [x * 0.18, 0.25, z * 0.22], 0.42)
        if (j % 4 === 0) cracks.line(0xd798ff, [x, h, z], [x * 0.54, 221, z * 0.88], 0.48)
      }
      cracks.bake(this.rupture)
      for (let j = 0; j < 3; j++) {
        const ring = new T.Mesh(
          new T.TorusGeometry(41 + j * 6, 0.39, 6, 76),
          new T.MeshBasicMaterial({ color: j ? 0xffd47e : 0xbc7aff }),
        )
        ring.rotation.set(1.24 + j * 0.21, j * 0.21, 0.34)
        this.orbit.add(ring)
      }
      art.box(0x584577, [44.5, 96, 21], [1, 192, 24])
      art.box(0x433654, [0, 208.5, 0], [64, 1, 70])
      for (let j = 0; j < 15; j++) art.box(0xf1cc84, [43.91, j * 13, 21], [0.2, 0.48, 24], [0, 0, 0], true)
    }
    art.bake(root)
    this.grips.frustumCulled = false
    root.add(this.grips)
    root.add(this.rupture, this.orbit, this.beam, this.debris)
    this.debris.frustumCulled = false
  }
  draw(camera: T.Camera, fog: T.FogExp2, quality: string) {
    const b = this.b,
      e = b.end!,
      f = e.field,
      t = e.clock,
      x = b.ai.action,
      z = b.hazards
    // Keep the upper decks out of the helmet shot. Their collision and active flags are gameplay-owned.
    if (b.divine)
      for (const d of f.decks)
        if (d.home.y > 140) for (const child of d.group.children) child.visible = b.h.state !== 'BOSS_INTRO'
    this.grips.count = 0
    for (const a of b.t.anchors) {
      if (
        !a.active ||
        a.titanId !== b.h.boss.id ||
        a.world.distanceToSquared(camera.position) > (quality === 'LOW' ? 32 : 55) ** 2
      )
        continue
      const j = this.grips.count++
      this.tmp.position.copy(a.world)
      this.tmp.quaternion.setFromUnitVectors(this.axis, a.normal)
      this.tmp.scale.setScalar(1)
      this.tmp.updateMatrix()
      this.grips.setMatrixAt(j, this.tmp.matrix)
      this.grips.setColorAt(
        j,
        this.tint.setHex(a.terrain === 'AIR POCKET PLATFORM' ? 0x7effac : a.rest ? 0xffb640 : 0x61ffef),
      )
    }
    this.grips.instanceMatrix.needsUpdate = true
    if (this.grips.instanceColor) this.grips.instanceColor.needsUpdate = true
    const ending = b.h.state === 'VICTORY' ? T.MathUtils.smoothstep(b.h.age, 0, 8) : 0
    if (this.water) {
      const depth = Math.max(0, 100 - camera.position.y)
      fog.color
        .setHex(depth > 1 ? 0x0a466a : 0x537693)
        .lerp(this.vColor.setHex(0x070939), Math.min(1, depth / 95))
      fog.density = 0.006 + Math.min(0.037, depth * 0.0005) + e.dark * 0.015
      this.tide.value = t
      this.water.material.shininess = quality === 'ULTRA' ? 96 : quality === 'HIGH' ? 57 : 22
      this.orbit.position.set(42, 84, 31)
      if (f.vortex > 0) this.orbit.position.copy(z.center)
    } else {
      fog.color.setHex([0x90808b, 0x9e746c, 0x775884, 0x613959, 0x2d244d][e.stage])
      fog.density = 0.0028
      this.orbit.position.copy(b.nodes.get('Fortress')!.motion.position).y += 45
      this.orbit.visible = (e.form > 0 || b.h.state === 'BOSS_INTRO') && b.t.fall < 0.87
      this.debris.visible = ending < 0.93
      this.rupture.visible = e.stage > 0 && ending < 0.8
    }
    fog.color.lerp(this.vColor.setHex(0xa4ccdf), ending)
    this.orbit.rotation.y = t * (b.ocean ? 1.9 : 0.34)
    this.beam.visible = !!x && !x.done && /BEAM/.test(x.a.id)
    if (this.beam.visible) {
      const a = b.head.motion.position
      this.beam.position.lerpVectors(a, z.center, 0.5)
      this.beam.quaternion.setFromUnitVectors(this.up, this.v.subVectors(z.center, a).normalize())
      this.beam.scale.set(x?.active ? 4 : 0.14, a.distanceTo(z.center), x?.active ? 4 : 0.14)
    }
    this.debris.count = quality === 'LOW' ? 23 : 80
    const crash = !!x?.active && /METEOR|COLLAPSE|END_OF_WORLD/.test(x.a.id)
    for (let j = 0; j < this.debris.count; j++) {
      const d = this.tmp,
        angle = j * 2.4 + t * 0.036,
        r = 52 + (j % 50)
      d.position.set(
        Math.sin(angle) * r,
        b.ocean ? 101 + Math.sin(t + j) : e.stage >= 2 || !b.h.phase ? j * 2.45 + Math.sin(j + t) * 4 : 2,
        Math.cos(angle) * r,
      )
      d.rotation.set(j + t * 0.16, angle, j * 0.3)
      d.scale.setScalar(b.ocean ? 0.27 : 1 + (j % 6))
      if (crash && j < 12) {
        d.position
          .copy(z.center)
          .add(this.v.set(Math.sin(j) * 5, 23 - 36 * ((x!.progress + j / 12) % 1), Math.cos(j) * 5))
        d.scale.setScalar(0.8)
      }
      d.updateMatrix()
      this.debris.setMatrixAt(j, d.matrix)
    }
    this.debris.instanceMatrix.needsUpdate = true
  }
  private up = new T.Vector3(0, 1, 0)
  private vColor = new T.Color()
}
