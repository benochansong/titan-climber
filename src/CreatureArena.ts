import { FinalArena } from './FinalArena'
import * as T from 'three'
import { Sculpt, randomSource, type XYZ } from './art'
import { ClimbAnchor } from './ClimbAnchor'
import type { Creature } from './Creature'

const V = T.Vector3
export class CreatureArena {
  finale?: FinalArena
  root = new T.Group()
  private previous
  private hidden: T.Object3D[] = []
  private fog
  private ring = new T.Mesh(
    new T.TorusGeometry(1, 0.011, 5, 64),
    new T.MeshBasicMaterial({ color: 0xff674a, depthTest: false, transparent: true, opacity: 0.85 }),
  )
  private rays = new T.Group()
  private breath = new T.Mesh(
    new T.ConeGeometry(28, 48, 20, 1, true),
    new T.MeshBasicMaterial({
      color: 0x70e7ff,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    }),
  )
  private axis = new V(0, 1, 0)
  private dir = new V()
  private warning = new T.Mesh(
    new T.SphereGeometry(1, 16, 10),
    new T.MeshBasicMaterial({ color: 0xff7544, transparent: true, opacity: 0.12, depthWrite: false }),
  )
  private snow
  private sky
  private particles = new Float32Array(640 * 3)
  private bullets
  private shards
  private rubble
  private lake
  private draft
  private hardware
  constructor(
    readonly b: Creature,
    private scene: T.Scene,
  ) {
    const { dragon, ice, mech } = b,
      r = b.d.collision.radius
    this.previous = [scene.fog, scene.background] as const
    for (const obj of scene.children)
      if (obj.visible && obj.userData.ancient) {
        this.hidden.push(obj)
        obj.visible = false
      }
    this.fog = scene.fog = new T.FogExp2(dragon ? 0x607998 : ice ? 0xa0c7d8 : 0xd29a69, 0.0065)
    scene.background = this.fog.color
    const rand = randomSource(553),
      root = this.root
    scene.add(root)
    const floor = new T.Mesh(
      new T.CircleGeometry(r + 40, 80),
      new T.MeshStandardMaterial({
        color: b.ocean ? 0x0f2942 : b.divine ? 0x403349 : dragon ? 0x424857 : ice ? 0xb0c9dc : 0xbc7c48,
        roughness: 0.79,
      }),
    )
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    root.add(floor)
    const sky = (this.sky = new T.Mesh(
      new T.SphereGeometry(265, 40, 18),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        uniforms: {
          haze: { value: this.fog.color },
          zenith: {
            value: new T.Color(
              b.ocean ? 0x071938 : b.divine ? 0x180c32 : dragon ? 0x101633 : ice ? 0x245589 : 0x5c5160,
            ),
          },
          time: { value: 0 },
        },
        vertexShader:
          'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec3 dir;uniform vec3 haze,zenith;uniform float time;
 float hash(vec2 v){return fract(sin(dot(v,vec2(132.54,78.2)))*43758.54);}
 float noise(vec2 v){vec2 i=floor(v),t=smoothstep(vec2(0.),vec2(1.),fract(v));return mix(mix(hash(i),hash(i+vec2(1.,0.)),t.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),t.x),t.y);}
 void main(){vec3 d=normalize(dir);float k=max(0.,d.y);vec2 p=3.*d.xz/(k+.16)+time*.054;float cloud=.0;
 for(int i=0;i<5;i++){cloud+=noise(p)/exp2(float(i+1));p*=2.1;}
 float sun=length(d-normalize(vec3(-.57,.48,-1.)));
 vec3 c=mix(haze,zenith,smoothstep(-.04,.8,k));c=mix(c,haze*1.15,smoothstep(.37,.8,cloud)*.8);
 c+=vec3(1.,.83,.65)*(.18*exp(-4.*sun)+1.-smoothstep(.071,.077,sun))*(1.-cloud);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
      }),
    ))
    root.add(sky)
    const art = new Sculpt(rand)
    for (let j = 0; j < 62; j++) {
      const theta = (j * Math.PI) / 31,
        x = Math.cos(theta) * r,
        z = Math.sin(theta) * r,
        h = 15 + rand() * (mech ? 33 : 85)
      art.stone(
        b.end ? b.shell : ice ? 0x8aacbf : dragon ? 0x38415a : 0x88543f,
        [x, 0, z],
        [31, h * 2, 34],
        [0, theta, 0.12],
      )
      if (ice) art.add(new T.ConeGeometry(13, h * 0.7, 5), 0xc9f5fb, [x, h, z], [0.1, 0, 0.25])
      if (dragon && j % 3 === 0) art.stone(0x3c4959, [x * 0.62, h + 24, z * 0.62], [19, 13, 21])
      if (mech && j % 3 === 0) {
        art.box(0x544241, [x * 0.78, 6, z * 0.78], [16, 14, 25])
        for (let k = 0; k < 3; k++)
          art.add(new T.CylinderGeometry(1.4, 2, 37, 8), 0x534445, [x * 0.78 + k * 4, 18, z * 0.78])
      }
    }
    for (let j = 0; j < 110; j++) {
      const theta = j * 1.676,
        d = 42 + rand() * (r - 53)
      art.stone(
        ice ? 0xc3dbe6 : mech ? 0xd59756 : 0x505b6c,
        [Math.cos(theta) * d, -1.2, Math.sin(theta) * d],
        [11 + rand() * 27, 2 + rand() * 3, 10],
        [0, theta, 0],
      )
    }
    const nodes: XYZ[] = []
    for (let j = 0; j < (b.end ? 0 : 12); j++) {
      const theta = (j * Math.PI) / 6
      nodes.push([
        Math.cos(theta) * (dragon ? 91 : 65) - (dragon ? 40 : 0),
        dragon ? 34 + 10 * Math.sin(theta * 3) : 18,
        Math.sin(theta) * (dragon ? 91 : 65),
      ])
    }
    if (dragon) nodes.push([19, 28, 34], [-15, 36, 47], [-43, 51, 2])
    if (mech) nodes.push([-32, 14, 32])
    for (const [j, [x, h, z]] of nodes.entries()) {
      const pillar = new T.Group()
      pillar.position.set(x, 0, z)
      root.add(pillar)
      const col = new Sculpt(rand)
      col.stone(ice ? 0x8baaba : dragon ? 0x323c52 : 0x775046, [0, h * 0.5, 0], [5, h, 5], [0, 0, 0], 0.028)
      for (let k = 3; k < h; k += 3) {
        col.box(b.trim, [0, k, 0], [5.5, 0.36, 5.5])
        const n = new V(-Math.sign(x), 0, 0)
        const a = new ClimbAnchor(
          'RIDGE-' + j + '-' + k,
          pillar,
          new V(3 * n.x, k, 0),
          n,
          'D',
          'REST',
          'flat',
          'field',
        )
        b.t.anchors.push(a)
        col.box(0x6cffe7, [3 * n.x, k, 0], [0.32, 0.26, 1.7], undefined, true)
      }
      if (mech) {
        col.box(0x463636, [4, 1.1, 3], [5, 2.6, 8], [0, 0.4, 0.32])
        col.box(0xa16231, [4, 3, 3], [3, 2, 4])
      }
      if (dragon && j % 2 === 0 && j < 12) {
        const [u, v, w] = nodes[j + 1]
        for (const s of [-1, 1]) art.line(0x232936, [x, h, z + s], [u, v, w + s], 0.13, false)
        for (let k = 0; k < 18; k++)
          art.box(
            0x615355,
            [x + ((u - x) * k) / 18, h + ((v - h) * k) / 18 - 0.6, z + ((w - z) * k) / 18],
            [2.8, 0.28, 3],
          )
      }
      b.register(col.bake(pillar), true)
    }
    art.bake(root)
    this.hardware = new T.InstancedMesh(
      new T.CylinderGeometry(0.31, 0.31, 0.47, 6),
      new T.MeshStandardMaterial({ color: b.trim }),
      Math.max(1, b.legs.length * 4),
    )
    this.hardware.visible = mech
    this.hardware.frustumCulled = false
    root.add(this.hardware)
    this.lake = new T.Mesh(
      new T.CircleGeometry(13, 44),
      new T.MeshStandardMaterial({ color: 0x428aba, roughness: 0.13 }),
    )
    this.lake.rotation.x = -Math.PI / 2
    this.lake.position.set(24, 0.07, 0)
    this.lake.visible = ice
    root.add(this.lake)
    this.draft = new T.Mesh(
      new T.CylinderGeometry(6, 6, dragon ? 29 : 0.4, 28, 1, true),
      new T.MeshBasicMaterial({
        side: T.DoubleSide,
        color: ice ? 0xffb13c : 0x86faff,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
      }),
    )
    this.draft.position.set(dragon ? 4 : 0, dragon ? 14.5 : 0.25, dragon ? 39 : 34)
    this.draft.visible = !mech && !b.end
    root.add(this.draft)
    if (ice) {
      const a = new Sculpt()
      for (let k = 0; k < 3; k++)
        a.add(
          new T.TorusGeometry(5.6 - k * 0.68, 0.12, 5, 36),
          0xffa32b,
          [0, 0.14, 34],
          [Math.PI / 2, 0, 0],
          true,
        )
      a.box(0x334960, [11, 2, 33], [10, 4, 8])
      a.box(0xffb043, [11, 3, 29], [8, 0.44, 0.13], undefined, true)
      a.bake(root)
    }
    const bolts = new Sculpt()
    for (let j = 0; j < 3; j++) {
      let from: XYZ = [0, 0, 0]
      for (let k = 1; k < 11; k++) {
        const to: XYZ = [rand() * 3 - 1.5, 4 * k, rand() * 3 - 1.5]
        bolts.line(j ? b.light : 0xffffff, from, to, 0.11)
        from = to
      }
    }
    bolts.bake(this.rays)
    this.ring.rotation.x = Math.PI / 2
    this.ring.renderOrder = 10
    this.bullets = new T.InstancedMesh(
      new T.OctahedronGeometry(0.85),
      new T.MeshBasicMaterial({ color: b.light }),
      5,
    )
    this.rubble = new T.InstancedMesh(
      new T.OctahedronGeometry(1.6),
      new T.MeshStandardMaterial({ color: b.trim }),
      12,
    )
    this.shards = new T.InstancedMesh(
      new T.OctahedronGeometry(1.54),
      new T.MeshStandardMaterial({ color: 0x8ffbff, flatShading: true }),
      10,
    )
    root.add(this.shards)
    for (const m of [this.bullets, this.rubble, this.shards]) m.frustumCulled = false
    root.add(this.breath, this.warning, this.rays, this.ring, this.bullets, this.rubble)
    for (let i = 0; i < this.particles.length; i++) this.particles[i] = rand() * 54 - 27
    this.snow = new T.Points(
      new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(this.particles, 3)),
      new T.PointsMaterial({
        color: ice ? 0xffffff : mech ? 0xffcf88 : 0x98c2ff,
        size: 0.108,
        transparent: true,
        opacity: 0.82,
      }),
    )
    root.add(this.snow)
    if (b.end) this.finale = new FinalArena(b, root)
    root.updateMatrixWorld(true)
    this.draw(new T.PerspectiveCamera(), 'MEDIUM')
  }
  private temp = new T.Matrix4()
  private clock = 0
  weatherStrength = 1
  draw(camera: T.Camera, quality: string) {
    const b = this.b,
      h = b.hazards,
      x = b.ai.action,
      t = b.h.time,
      dt = Math.max(0, t - this.clock),
      m = this.temp
    this.clock = t
    this.sky.position.copy(camera.position)
    this.sky.material.uniforms.time.value = t
    this.fog.density = 0.005 + h.weather * (b.mech ? 0.0042 : 0.0019)
    this.finale?.draw(camera, this.fog, quality)
    this.snow.position.copy(camera.position)
    const count = quality === 'LOW' ? 140 : quality === 'MEDIUM' ? 340 : 640
    this.snow.geometry.setDrawRange(
      0,
      Math.round(count * this.weatherStrength * (b.ice ? 0.7 + h.weather * 0.1 : 0.2 + h.weather * 0.24)),
    )
    for (let j = 0; j < count * 3; j++) {
      const delta =
        j % 3 === 1
          ? b.ocean
            ? 1.35
            : b.ice
              ? -3
              : b.dragon
                ? -12
                : 0.4
          : j % 3 === 0
            ? h.wind.x + 1
            : h.wind.z
      this.particles[j] = T.MathUtils.euclideanModulo(this.particles[j] + dt * delta + 27, 54) - 27
    }
    this.snow.geometry.attributes.position.needsUpdate = true
    this.lake.material.color.set(h.iceBreak > 1.35 ? 0x172e4c : 0x428aba)
    const impact = h.shockwave > 0
    this.ring.visible = impact || h.radius > 0
    this.ring.position.copy(impact ? b.ai.position : h.center)
    this.ring.position.y += 0.21
    this.ring.scale.setScalar(impact ? 40 * (1 - h.shockwave / 1.2) : h.radius)
    this.ring.material.color.set(x?.active ? 0xff4322 : 0xffbd47)
    this.warning.visible = !!h.radius
    this.warning.scale.setScalar(h.radius)
    this.warning.position.copy(h.center)
    this.warning.material.opacity = 0.095 + 0.04 * Math.sin(t * 12)
    this.breath.visible = b.shape === 'cone' && !!x && !x.done
    if (this.breath.visible) {
      this.dir.set(0, 0, 1).transformDirection(b.head.matrixWorld)
      this.breath.position.copy(b.head.motion.position).addScaledVector(this.dir, -24)
      this.breath.quaternion.setFromUnitVectors(this.axis, this.dir)
      this.breath.material.opacity = x?.active ? 0.4 : 0.09
      this.breath.material.color.set(b.ice ? 0xbdfaff : 0x568dff)
    }
    this.rays.visible =
      b.dragon && h.lightning === 'DISCHARGING' && ['bolt', 'cloud', 'scales'].includes(b.shape ?? '')
    this.rays.position.copy(h.center)
    this.rays.rotation.y = t * 23
    this.shards.count = 0
    for (const s of h.shards)
      if (s.life > 0)
        this.shards.setMatrixAt(this.shards.count++, m.makeRotationX(s.life * 3).setPosition(s.pos))
    this.shards.instanceMatrix.needsUpdate = true
    this.bullets.count = 0
    for (const s of h.shots)
      if (s.life > 0) this.bullets.setMatrixAt(this.bullets.count++, m.makeTranslation(s.pos))
    this.bullets.instanceMatrix.needsUpdate = true
    this.rubble.visible =
      !!x?.active && ['debris', 'burrow', 'eruption', 'ground', 'cliff'].includes(b.shape ?? '')
    if (this.rubble.visible && x) {
      for (let j = 0; j < 12; j++)
        this.rubble.setMatrixAt(
          j,
          m.makeTranslation(
            h.center.x + Math.sin(j * 2) * 5,
            h.center.y + (b.shape === 'debris' ? 20 - 53 * x.progress : 8 * Math.sin(Math.PI * x.progress)),
            h.center.z + Math.cos(j * 2) * 5,
          ),
        )
      this.rubble.instanceMatrix.needsUpdate = true
    }
    for (const a of b.t.anchors) {
      const show = a.active && a.world.distanceToSquared(camera.position) < (quality === 'LOW' ? 32 : 55) ** 2
      for (const m of a.markers) m.visible = show
    }
    const far = camera.position.distanceToSquared(b.body.motion.position) > 75 ** 2
    this.hardware.visible = b.mech && !far && quality !== 'LOW'
    if (this.hardware.visible) {
      let j = 0
      for (const l of b.legs)
        for (const s of [-1, 1])
          for (const p of [l.knee, l.hip])
            this.hardware.setMatrixAt(j++, m.makeTranslation(1.1 * s, 0, 1.93).premultiply(p.matrixWorld))
      this.hardware.instanceMatrix.needsUpdate = true
    }
    for (const p of b.t.parts) {
      p.surface.castShadow =
        (b.end ? camera.position.distanceToSquared(p.motion.position) < 45 ** 2 : !far) && quality !== 'LOW'
      for (const o of p.children)
        if (o instanceof T.Mesh && o !== p.surface && !o.userData.marker && !o.userData.owner)
          o.visible = !far || !o.castShadow
    }
  }
  dispose() {
    this.root.removeFromParent()
    this.root.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Points) {
        o.geometry.dispose()
        if (!o.material.vertexColors) o.material.dispose()
        if (o instanceof T.InstancedMesh) o.dispose()
      }
    })
    this.hidden.forEach((o) => (o.visible = true))
    this.scene.fog = this.previous[0]
    this.scene.background = this.previous[1]
  }
}
