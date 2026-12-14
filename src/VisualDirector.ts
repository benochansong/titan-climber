import { Breakables } from './Breakables'
import { trim } from './EquipmentVisuals'
import * as T from 'three'
import { Relief, finish } from './SurfaceDetail'
import { lit, randomSource, Sculpt } from './art'
import { registry } from './BossConfig'
import type { GameEngine } from './GameEngine'
export const qualities = ['LOW', 'MEDIUM', 'HIGH', 'ULTRA']
export const resolution = [0.65, 0.85, 1, 1]
export const particles = [0.3, 0.6, 1, 1.5]
const sunColors = [0xffd492, 0x9dbafa, 0xff9973, 0xcfdbff, 0xd3fbff, 0xffc58c, 0x8bdaff, 0xffdc89]
export const auras = [0xffbd55, 0x4bfaff, 0xff4714, 0x86daff, 0xc8faff, 0xff7136, 0x39fff8, 0xffcd55]
const input = (id: string) => document.getElementById(id) as HTMLInputElement
const value = (id: string) => Number(input(id).value)
export class Adaptive {
  debt = 0
  sum = 0
  frames = 0
  delay = 0
  sample(ms: number) {
    if (!(ms > 0 && ms < 300)) return
    this.delay = Math.max(0, this.delay - ms)
    this.sum += ms
    this.frames++
    if (this.sum < 2500) return
    const avg = this.sum / this.frames
    this.sum = this.frames = 0
    if (this.delay) return
    const next = T.MathUtils.clamp(this.debt + (avg > 21 ? 1 : avg < 15 ? -1 : 0), 0, 6)
    if (next !== this.debt) {
      this.debt = next
      this.delay = next ? 5500 : 8000
    }
  }
}
export class VisualDirector {
  land?: Breakables
  private relief?: Relief
  private untrim?: () => void
  private fill = new T.PointLight(0xffcb81, 0, 18)
  private sun: T.DirectionalLight
  private rim: T.DirectionalLight
  private anchor = new T.Vector3()
  private rays = new T.Group()
  private halo = new T.Mesh(
    new T.RingGeometry(0.984, 1, 80),
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
    }),
  )
  private memories = new T.Group()
  private frames: number[] = []
  private report?: HTMLElement
  private level = 2
  private applied = ''
  private adaptive = new Adaptive()
  private elapsed = 0
  private next = 0
  private weather = new T.Points(
    new T.BufferGeometry(),
    new T.PointsMaterial({ size: 0.066, transparent: true, opacity: 0.7, depthWrite: false }),
  )
  private drift = new T.Vector3()
  private id = 0
  private gate = new T.Group()
  load = 0
  ai = 0
  physics = 0
  constructor(readonly g: GameEngine) {
    const scene = g.world.scene
    ;[this.sun, this.rim] = scene.children.filter(
      (x) => x instanceof T.DirectionalLight,
    ) as T.DirectionalLight[]
    scene.add(this.sun.target, this.fill, this.weather, this.gate)
    const rand = randomSource(675)
    this.weather.geometry.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        Array.from({ length: 900 * 3 }, () => rand() * 52 - 26),
        3,
      ),
    )
    this.weather.frustumCulled = false
    const a = new Sculpt(rand)
    for (const sign of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        const x = sign * (11 + 6 * j),
          h = 15 + j * 2
        for (let i = 0; i < 7; i++)
          a.stone(
            i % 2 ? 0x625a51 : 0x676659,
            [x, (h * (i + 0.5)) / 7, -24],
            [3.1, h / 7 + 0.08, 3.8],
            [0, 0, 0],
            0.035,
          )
        for (const y of [1, h - 1, h]) a.box(0x423933, [x, y, -24], [4, 0.66, 4.75])
        a.line(0xf5ac41, [x, 2, -21.97], [x, h - 2, -21.97], 0.035)
        a.stone(0x66564a, [x + sign * 2, h + 0.7, -24], [9, 2, 4], [0, 0.03, sign * 0.25])
      }
      for (let k = 0; k < 8; k++) {
        const x = sign * 19,
          y = k * 0.44
        a.box(0x71634f, [x, y, -11 - k * 0.67], [12, 0.5, 1.17])
      }
    }
    a.bake(this.gate)
    finish(lit, 0)
    if (import.meta.env.DEV) {
      this.report = document.createElement('pre')
      this.report.style.cssText =
        'position:fixed;top:12px;right:12px;background:#05121bef;color:#bafce3;padding:12px;z-index:55;font:13px/1.45 monospace;pointer-events:none'
      document.body.append(this.report)
      this.report.hidden = true
      window.addEventListener('keydown', (e) => {
        if (e.code === 'F8' && this.report) {
          e.preventDefault()
          this.report.hidden = !this.report.hidden
        }
      })
    }
    scene.add(this.halo, this.rays, this.memories)
    for (let i = 0; i < 26; i++) {
      const j = 2.4 * i,
        len = 1 + rand() * 3
      a.line(
        i % 3 ? 0xffcd73 : 0xfffce4,
        [0.38 * Math.cos(j), 0.38 * Math.sin(j), 0],
        [len * Math.cos(j), len * Math.sin(j), -rand()],
        0.022,
      )
    }
    a.bake(this.rays)
    for (const [i, c] of auras.entries()) {
      const jewel = new T.Group()
      a.add(new T.OctahedronGeometry(0.75), c, [0, 0, 0], [0, 0, 0], true)
      a.ring(0xffdf94, [0, 0, 0], 1.42, 0.055, true)
      a.bake(jewel)
      this.memories.add(jewel)
      jewel.rotation.z = i * 0.35
    }
    this.mount()
  }
  clear(reuseGuardian = false) {
    this.land?.dispose()
    this.land = undefined
    this.untrim?.()
    this.untrim = undefined
    // The guardian's base skeleton lives for the whole session, unlike temporary rigs.
    if (reuseGuardian && this.id === 0) return
    this.relief?.dispose()
    this.relief = undefined
  }
  mount() {
    const g = this.g
    this.id = Math.max(0, registry.indexOf(g.hunt.boss))
    this.relief ??= new Relief(g, this.id)
    this.untrim = trim(g)
    if (g.hunt.active && !g.mission.lesson) this.land = new Breakables(g, this.id)
    this.gate.visible = this.id === 0
    this.sun.color.setHex(sunColors[this.id])
    this.rim.color.setHex(this.id === 0 ? 0x9eddec : auras[this.id])
    this.rim.intensity = this.id === 2 ? 1.7 : 1.1
    this.fill.color.setHex(auras[this.id])
    this.weather.material.color.setHex(
      [0xffdb99, 0x79cdf9, 0xff6c28, 0xe0f6ff, 0xdfffff, 0xffc876, 0xcceeff, 0xffcf8a][this.id],
    )
    this.weather.material.size = this.id === 4 ? 0.125 : 0.072
    this.applied = ''
    this.apply()
  }
  apply() {
    document.getElementById('hud')!.classList.toggle('emphasis', input('contrast').checked)
    const r = this.g.renderer,
      q = (this.level = Math.max(0, qualities.indexOf(input('quality').value))),
      n = this.adaptive.debt
    this.g.world.setGroundDetail(n >= 5 ? 0 : q)
    const map = this.sun.shadow
    const pixels =
      Math.min(1.5, devicePixelRatio) *
      Number((document.getElementById('resolution') as HTMLInputElement)?.value || 1) *
      resolution[q] *
      (n >= 1 ? 0.82 : 1)
    if (r.getPixelRatio() !== pixels) r.setPixelRatio(pixels)
    r.shadowMap.enabled = q !== 0 && input('shadows').checked
    const size = [512, 1024, 2048, 3072][q]
    if (map.mapSize.x !== size) {
      map.map?.dispose()
      map.map = null
      map.mapSize.set(size, size)
    }
    const d = [22, 31, 46, 60][q] * (n >= 3 ? 0.72 : 1)
    Object.assign(map.camera, { left: -d, right: d, bottom: -d, top: d, far: 260 })
    map.camera.updateProjectionMatrix()
    this.g.view.rollScale = value('tilt')
    this.applied = q + '/' + n
  }
  draw(dt: number) {
    const g = this.g,
      h = g.hunt,
      p = g.player,
      r = g.renderer
    const n = this.adaptive.debt
    if (this.applied !== qualities.indexOf(input('quality').value) + '/' + n) this.apply()
    const q = this.level,
      t = (this.elapsed += dt)
    this.relief?.draw(t, q)
    this.land?.quality(q, n, value('motes'))
    if (g.beast?.arena)
      g.beast.arena.weatherStrength = value('weather') * value('motes') * (n >= 2 ? 0.45 : 1)
    const intro = h.state === 'BOSS_INTRO',
      ending = h.state === 'VICTORY',
      combat = h.fighting
    const focus =
      combat || h.state === 'ESCAPE_SEQUENCE'
        ? p.position
        : this.anchor.set(0, this.id === 6 ? 100 : this.id === 7 ? 125 : 15, 0)
    this.sun.target.position.copy(focus)
    this.sun.position.set(59, 88, -37).add(focus)
    const low = g.view.reduced
    const exposure = value('brightness'),
      pressure = g.beast?.hazards.weather ?? 0
    const flash = low ? 0 : value('flash') * Math.min(1, g.combat.hitTime > 1.06 ? 1 : 0)
    this.fill.position.copy(p.position)
    this.fill.position.y += 3
    this.fill.intensity = combat ? (6 + flash * 20) * value('emission') : 0
    this.sun.intensity =
      (intro
        ? 2 + 1.35 * Math.min(1, h.age / 4)
        : ending
          ? 3.9
          : this.id === 7
            ? 3.35 - 0.16 * h.phase
            : 3.35) * exposure
    const finale = h.state === 'FINAL_STRIKE' || h.state === 'BOSS_DEFEATED'
    const phase = h.state === 'PHASE_TRANSITION'
    const shock = g.ai.action?.active && g.beast?.hazards
    const impact = shock && shock.radius > 0 && g.ai.action!.activeTime >= 0.24
    this.halo.visible = !!(finale || phase || impact) && !low
    this.rays.visible = finale && !low
    if (this.halo.visible) {
      const pos = finale
        ? h.strike?.point
        : phase
          ? (g.beast?.body.motion.position ?? g.titan.chest.motion.position)
          : shock
            ? shock.center
            : undefined
      this.halo.position.copy(pos ?? focus)
      this.halo.quaternion.copy(g.view.camera.quaternion)
      const u = finale
        ? h.age + (h.state === 'BOSS_DEFEATED' ? 1 : 0)
        : phase
          ? h.age
          : g.ai.action!.activeTime
      this.halo.scale.setScalar(
        impact && !phase && !finale && shock
          ? shock.radius
          : (0.8 + u * 9) * (phase && this.id === 7 ? 6 : 1),
      )
      this.halo.material.color.setHex(auras[this.id])
      this.halo.material.opacity = value('flash') * Math.max(0, 1 - u * 0.58)
      this.rays.position.copy(this.halo.position)
      this.rays.quaternion.copy(this.halo.quaternion)
      this.rays.scale.setScalar(Math.min(1, u * 5) * Math.max(0, 1 - u * 0.68) * 3 * value('flash'))
    }
    this.memories.visible = this.id === 7 && ending && h.age >= 14 && h.age < 30
    if (this.memories.visible) {
      const cam = g.view.camera
      this.memories.quaternion.copy(cam.quaternion)
      this.memories.position.set(0, 0, -54).applyQuaternion(cam.quaternion).add(cam.position)
      for (const [i, m] of this.memories.children.entries()) {
        const theta = (i * Math.PI) / 4 + (low ? 0 : h.age * 0.1)
        m.position.set(24 * Math.cos(theta), 17 * Math.sin(theta), 0)
        m.scale.setScalar((Math.floor(h.age - 14) === i ? 1.9 : 0.68) * Math.min(1, (30 - h.age) / 3))
      }
    }
    if (ending) this.sun.color.setHex(sunColors[this.id]).lerp(this.rim.color, Math.min(1, h.age / 8))
    if (phase)
      this.fill.intensity += low ? 0 : 12 * Math.sin(Math.PI * Math.min(1, h.age / 1.8)) * value('flash')
    const wet = !!p.field?.submerged
    const attr = this.weather.geometry.getAttribute('position') as T.BufferAttribute
    this.weather.visible = !!h.active && value('weather') > 0
    if (this.weather.visible) {
      this.weather.position.copy(combat ? p.position : focus)
      const wind = g.beast?.hazards.wind
      this.drift.set(
        wind?.x || 0.75,
        wet ? 1.65 : this.id === 2 ? 2.1 : this.id === 6 ? -10 : this.id === 4 ? -2.15 : -0.5,
        wind?.z || 0.45,
      )
      const count = Math.floor(
        (this.id === 4 ? 350 + pressure * 65 : 300) *
          particles[q] *
          value('weather') *
          value('motes') *
          (n >= 2 ? 0.42 : 1),
      )
      this.weather.geometry.setDrawRange(0, Math.min(attr.count, count))
      for (let j = 0; j < Math.min(count, attr.count); j++) {
        attr.setXYZ(
          j,
          ((attr.getX(j) + 78 + this.drift.x * dt) % 52) - 26,
          ((attr.getY(j) + 78 + this.drift.y * dt) % 52) - 26,
          ((attr.getZ(j) + 78 + this.drift.z * dt) % 52) - 26,
        )
      }
      attr.needsUpdate = true
    }
    const filter =
      n >= 4 || !q
        ? 'none'
        : 'contrast(1.08) saturate(' +
          (wet ? 1.24 : 1.12) +
          ') brightness(' +
          Math.round((1 + flash * 0.045) * 100) +
          '%)' +
          (input('blur').checked && !low && p.velocity.length() > 28 ? ' blur(.45px)' : '')
    if (g.canvas.style.filter !== filter) g.canvas.style.filter = filter
    if (this.report && !this.report.hidden && t > this.next) {
      this.next = t + 0.5
      let meshes = 0,
        lights = 0
      g.world.scene.traverseVisible((o) => {
        if (o instanceof T.Mesh) meshes++
        if (o instanceof T.Light) lights++
      })
      let large = this.land?.large ?? 0
      for (const f of g.combat.destruction.debris.pool.values()) if (f.large && f.active) large++
      const a = [...this.frames].sort((a, b) => a - b),
        avg = a.reduce((n, v) => n + v, 0) / a.length
      this.report.textContent = [
        qualities[q] + ' / AUTO ' + n + ' · ' + h.boss.name + ' P' + h.phase,
        'FPS ' +
          Math.round(1 / dt) +
          ' AVG ' +
          Math.round(1000 / avg) +
          ' P95 ' +
          (a[Math.floor(0.95 * a.length)] || 0).toFixed(1) +
          ' ms',
        'Frame ' +
          (dt * 1000).toFixed(1) +
          ' ms · update ' +
          this.physics.toFixed(2) +
          ' ms incl AI ' +
          this.ai.toFixed(2),
        r.info.render.calls + ' draws · ' + r.info.render.triangles + ' tris · ' + meshes + ' meshes',
        'Weather ' +
          (this.weather.visible ? this.weather.geometry.drawRange.count : 0) +
          ' · lights ' +
          lights +
          ' · shadow ' +
          (r.shadowMap.enabled ? this.sun.shadow.mapSize.x : 0),
        'Large ' +
          large +
          ' · Fragments ' +
          (this.land?.count || 0) +
          ' · broken ' +
          (this.land?.structures.filter((o) => !o.hp).length || 0),
        'Geometry ' +
          r.info.memory.geometries +
          ' · tex ' +
          r.info.memory.textures +
          ' · load ' +
          this.load.toFixed(1) +
          'ms',
      ].join('\n')
    }
    if (this.frames.length >= 180) this.frames.shift()
    this.frames.push(dt * 1000)
    if (!input('autoquality').checked) {
      if (this.adaptive.debt || this.adaptive.frames || this.adaptive.delay) this.adaptive = new Adaptive()
    } else if (g.mode === 'play' && !g.combat.menu) this.adaptive.sample(dt * 1000)
  }
}
