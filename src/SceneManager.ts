import { indexWall } from './WallRaycast'
import * as T from 'three'
import { randomSource, Sculpt, type XYZ } from './art'

const sky = new T.ShaderMaterial({
  side: T.BackSide,
  depthWrite: false,
  vertexShader: `
  varying vec3 v;
  void main(){
    v=position;
    gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
  }`,
  fragmentShader: `
  varying vec3 v;
  float hash(vec2 p) {return fract(sin(dot(p,vec2(43.17,82.34)))*4326.78);}
  float noise(vec2 p) {
    vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
    return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
  }
  void main(){
    vec3 dir=normalize(v);
    float h=max(0.,dir.y);
    vec2 p=dir.xz/(h+.1)*vec2(3.,6.);
    float n=0.,a=.54;
    for(int i=0;i<6;i++){n+=noise(p)*a; p=p*2.08+27.; a*=.51;}
    float r=distance(dir,normalize(vec3(.32,.49,-1.)));
    vec3 col=mix(vec3(.81,.66,.44),vec3(.044,.143,.196),smoothstep(.0,.78,h));
    col=mix(col,vec3(.022,.067,.095),smoothstep(.41,.94,n)*.93);
    col+=vec3(1.,.64,.28)*(.64*exp(-3.6*r)+.7*exp(-9.*r)+1.3*(1.-smoothstep(.097,.099,r)))*(1.15-.76*n);
    col+=vec3(.4,.29,.19)*smoothstep(.54,.71,n)*exp(-3.*r);
    col=mix(vec3(.42,.4,.34),col,smoothstep(-.13,.09,dir.y));
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  }`,
})
export class SceneManager {
  scene = new T.Scene()
  private dust: T.Points
  private particles = new T.InstancedMesh(
    new T.IcosahedronGeometry(1),
    new T.MeshBasicMaterial({ color: 0xc1a684 }),
    96,
  )
  private pool = Array.from({ length: 96 }, () => ({
    p: new T.Vector3(),
    v: new T.Vector3(),
    life: 0,
    size: 0,
  }))
  private cursor = 0
  private matrix = new T.Matrix4()
  private readonly groundDetail: T.BufferGeometry
  private readonly paving: number
  private readonly gravel: number
  setGroundDetail(level: number) {
    this.groundDetail.setDrawRange(0, level === 0 ? this.paving : level === 1 ? this.gravel : Infinity)
  }
  readonly ruins: T.Mesh
  constructor() {
    const scene = this.scene,
      rand = randomSource(17)
    scene.fog = new T.FogExp2(0xb5b0a1, 0.017)
    const dome = new T.Mesh(new T.SphereGeometry(245, 32, 16), sky)
    dome.frustumCulled = false
    scene.add(dome, new T.HemisphereLight(0xc6e3ff, 0x948077, 1.28))
    const sun = new T.DirectionalLight(0xffdfaa, 3.18)
    sun.position.set(42, 55, -24)
    sun.castShadow = true
    Object.assign(sun.shadow.camera, { left: -39, right: 39, top: 44, bottom: -34, far: 145 })
    sun.shadow.mapSize.set(2048, 2048)
    sun.shadow.normalBias = 0.035
    sun.shadow.bias = -0.00016
    const rim = new T.DirectionalLight(0xffd5a2, 1.33)
    rim.position.set(-18, 22, 8)
    scene.add(sun, rim)
    const ground = new T.Mesh(new T.PlaneGeometry(235, 235), new T.MeshStandardMaterial({ color: 0x635b50 }))
    ground.rotation.x = -Math.PI / 2
    ground.position.y = -0.034
    ground.receiveShadow = true
    scene.add(ground)
    const land = new Sculpt(rand),
      ruins = new Sculpt(rand)
    for (let i = 0; i < 134; i++) {
      const a = rand() * 6.283,
        r = 48 + rand() * 69,
        h = 9 + rand() * rand() * 76
      land.stone(
        0x45545b,
        [r * Math.sin(a), h * 0.28 - 3, r * Math.cos(a)],
        [10 + rand() * 23, h, 17],
        [0, a, (rand() - 0.5) * 0.61],
        0.24,
      )
    }
    for (let x = -14; x <= 14; x++)
      for (let z = -14; z <= 14; z++) {
        const p: XYZ = [x * 3, -0.27 - rand() * 0.05, z * 3]
        land.stone(rand() > 0.45 ? 0x746d61 : 0x645e55, p, [3.23, 0.55, 3.23], [0, rand() * 0.08, 0], 0.04)
      }
    this.paving = land.solidVertices
    for (let i = 0; i < 1800; i++) {
      const x = rand() * 76 - 38,
        z = rand() * 76 - 38,
        k = 0.05 + rand() ** 4 * 0.32
      land.add(
        new T.DodecahedronGeometry(k),
        rand() < 0.4 ? 0x514a42 : 0x827766,
        [x, -0.04, z],
        [rand(), 0, rand()],
      )
    }
    this.gravel = land.solidVertices
    for (let i = 0; i < 540; i++) {
      const x = rand() * 80 - 40,
        z = rand() * 80 - 40
      if (Math.abs(x) < 6 && Math.abs(z) < 24) continue
      for (let j = 0; j < 12; j++)
        land.add(
          new T.ConeGeometry(0.044, 0.22 + rand() * 0.61, 3),
          rand() > 0.4 ? 0xab7b36 : 0xd19c4f,
          [x + rand(), 0.12, z + rand()],
          [rand() * 0.63, 0, rand() - 0.84],
        )
    }
    const floor = land.bake(scene)
    this.groundDetail = floor.geometry
    floor.castShadow = false
    for (const m of [floor, ground, dome]) m.userData.ancient = true
    const ends: number[] = []
    for (let i = 0; i < 40; i++) {
      const t = (i * Math.PI) / 20,
        x = Math.sin(t) * 41,
        z = Math.cos(t) * 41
      const height = 3 + Math.floor(rand() * 5) * 3
      for (let y = 0; y < height; y += 3) {
        ruins.stone(0x756d61, [x, 1.5 + y, z], [3.15, 3.1, 3.15], [0, t, 0], 0.04)
      }
      for (const y of [0.4, 1.28, height - 0.3, height + 0.5])
        ruins.box(0x544f48, [x, y, z], [3.69, 0.64, 3.69], [0, t, 0])
      if (i % 3 === 0) ruins.stone(0x68675e, [x, height + 1, z], [11, 2, 3.7], [0, t, 0.29])
      if (i % 4 === 0) {
        for (let j = 0; j < 5; j++)
          ruins.box(
            0x871915,
            [x * 0.95 + j * 0.29 - 0.58, height - 3, z * 0.95],
            [0.34, 5 + rand() * 3, 0.14],
            [0.1, 0, 0],
          )
      }
      for (let j = 0; j < 8; j++)
        ruins.stone(
          0x565450,
          [x + rand() * 6 - 3, 0.17, z + rand() * 6 - 3],
          [rand() * 4, rand() * 4, rand() * 4],
          [rand(), t, 0],
        )
      ends.push(ruins.solidVertices)
    }
    this.ruins = ruins.bake(scene)
    indexWall(this.ruins, ends)
    this.ruins.userData.ancient = true
    this.ruins.userData.perimeter = true
    const mote = new T.BufferGeometry()
    mote.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        Array.from({ length: 1440 * 3 }, (_, i) => (i % 3 === 1 ? rand() * 44 : rand() * 86 - 43)),
        3,
      ),
    )
    this.dust = new T.Points(
      mote,
      new T.PointsMaterial({
        color: 0xffd386,
        size: 0.065,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    )
    this.particles.frustumCulled = false
    scene.add(this.dust, this.particles)
    this.update(0)
  }
  burst = (p: T.Vector3, step = true) => {
    for (let i = 0; i < (step ? 44 : 5); i++) {
      const bit = this.pool[this.cursor++ % this.pool.length],
        s = step ? 1 : 0.26
      bit.p.copy(p)
      bit.v.set(Math.random() * 12 - 6, Math.random() * 3, Math.random() * 12 - 6).multiplyScalar(s)
      bit.life = step ? 1.15 : 0.5
      bit.size = s * (0.06 + Math.random() * 0.17)
    }
  }
  reset() {
    this.dust.rotation.y = 0
    this.cursor = 0
    for (const b of this.pool) b.life = 0
    this.update(0)
  }
  update(dt: number) {
    this.dust.rotation.y += dt * 0.014
    let n = 0
    for (const b of this.pool)
      if (b.life > 0) {
        b.p.addScaledVector(b.v, dt)
        b.v.y -= dt * 7
        const r = b.size * b.life
        this.particles.setMatrixAt(n++, this.matrix.makeScale(r, r, r).setPosition(b.p))
        b.life -= dt
      }
    this.particles.count = n
    this.particles.instanceMatrix.needsUpdate = true
  }
}
