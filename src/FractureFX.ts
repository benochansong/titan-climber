import { Vector3, Mesh, MeshBasicMaterial, RingGeometry, DoubleSide, Group } from 'three'
import { Sculpt, type XYZ } from './art'
import type { DestructionSystem } from './DestructionSystem'
import type { SceneManager } from './SceneManager'
import type { Zone } from './Structure'
import type { Soundscape } from './Soundscape'
import type { CameraController } from './CameraController'
const temp = new Vector3(),
  forward = new Vector3(0, 0, 1)
function fissure() {
  const g = new Group(),
    a = new Sculpt()
  for (let i = 0; i < 7; i++) {
    const angle = i * 2.4
    let start: XYZ = [0, 0, 0]
    for (let k = 1; k <= 4; k++) {
      const f = angle + 0.17 * Math.sin(i + k * 4)
      const end: XYZ = [Math.sin(f) * k * 0.27, Math.cos(f) * k * 0.27, 0]
      a.line(k === 4 ? 0xff6735 : 0xffde78, start, end, 0.009 * (5 - k))
      start = end
    }
  }
  return a.bake(g)
}
export class FractureFX {
  private cracks = new Map<Zone, Mesh>()
  private cores = new Map<Zone, Mesh<RingGeometry, MeshBasicMaterial>>()
  private shell = new RingGeometry(0.84, 1, 8)
  private spent = new RingGeometry(0, 1, 8)
  private pulses = Array.from(
    { length: 5 },
    () =>
      new Mesh(
        new RingGeometry(0.92, 1, 32),
        new MeshBasicMaterial({ color: 0xffc767, transparent: true, side: DoubleSide, depthWrite: false }),
      ),
  )
  private cursor = 0
  private dust = 0
  constructor(
    private system: DestructionSystem,
    private world: SceneManager,
    private view: CameraController,
    sound: Soundscape,
  ) {
    const line = fissure()
    for (const z of system.d.zones.values()) {
      const crack = new Mesh(line.geometry, line.material)
      crack.userData.fracture = true
      crack.visible = false
      z.part.add(crack)
      this.cracks.set(z, crack)
      if (z.core || z.id === 'Conduit') {
        const core = new Mesh(this.shell, new MeshBasicMaterial({ color: 0x61ffe1, side: DoubleSide }))
        core.userData.fracture = true
        core.visible = false
        core.position.copy(z.center)
        core.position.z += Math.sign(z.center.z) * 0.105
        core.scale.setScalar(z.id === 'Primary' ? 1.32 : z.id === 'Secondary' ? 1.03 : 0.56)
        z.part.add(core)
        this.cores.set(z, core)
      }
    }
    for (const m of this.pulses) {
      m.visible = false
      world.scene.add(m)
    }
    system.debris.onLand = (p) => {
      world.burst(p)
      sound.fracture('LAND', p, system.player.position)
    }
    system.subscribe((e) => {
      const z = system.d.get(e.partId)
      if (e.type === 'ON_PART_HIT' && this.cracks.has(z)) {
        const m = this.cracks.get(z)!
        m.position.copy(z.lastPoint)
        if (z.plate) {
          m.position.copy(z.center)
          m.position.z +=
            Math.sign(z.center.z) * (z.dimensions.z * 0.5 + (system.d.boss.model === 'stone' ? 0.103 : 0.37))
          m.rotation.set(0, 0, 0)
        } else {
          const n = temp.copy(e.direction).negate().transformDirection(z.part.matrixWorld.clone().invert())
          m.position.addScaledVector(n, 0.055)
          m.quaternion.setFromUnitVectors(forward, n)
        }
      }
      if (e.type === 'ON_PART_CRACKED' || e.type === 'ON_PART_CRITICAL') world.burst(e.point, false)
      sound.fracture(e.type, e.point, system.player.position)
      if (['ON_ARMOR_DETACHED', 'ON_CORE_DESTROYED', 'ON_TITAN_KNEEL'].includes(e.type)) {
        const p = z.plate ? temp.copy(z.center).applyMatrix4(z.part.matrixWorld) : e.point
        world.burst(p)
        if (!view.reduced) {
          view.shake = Math.min(0.37, 0.46 / (1 + p.distanceTo(system.player.position) * 0.07))
          const pulse = this.pulses[this.cursor++ % this.pulses.length]
          pulse.visible = true
          pulse.position.copy(p)
          pulse.scale.setScalar(0.35)
          pulse.material.color.set(z.core ? 0x76fff0 : 0xffbc53)
          pulse.material.opacity = 0.8
        }
      }
    })
    this.update(0)
  }
  update(dt: number) {
    const { d } = this.system
    if (d.titan.creature) return
    this.dust -= dt
    for (const [z, m] of this.cracks) {
      m.visible = z.level > 0 && !(z.plate && z.detached)
      if (m.visible) {
        m.scale.setScalar(z.level * 0.32)
        if (z.level >= 3 && !z.detached && this.dust < 0 && !this.view.reduced && this.system.inRange(z))
          this.world.burst(temp.copy(m.position).applyMatrix4(z.part.matrixWorld), false)
      }
      if (z.plate) z.plate.rotation.z = z.delay && !this.view.reduced ? 0.017 * Math.sin(z.delay * 43) : 0
    }
    if (this.dust < 0) this.dust = 0.35
    for (const [z, m] of this.cores) {
      m.visible = d.open(z.id) || (z.id === 'Final' && d.get('Head').detached)
      m.geometry = z.detached ? this.spent : this.shell
      m.material.color.set(
        z.detached ? 0x21292c : !d.open(z.id) ? 0xff7446 : z.level >= 3 ? 0xffffff : 0x45ffe6,
      )
    }
    for (const sprite of d.titan.weakPoints) {
      const name = sprite.parent!.name
      const id =
        name === 'Head'
          ? 'Final'
          : name === 'Chest'
            ? sprite.position.z < 0
              ? 'Secondary'
              : 'Primary'
            : name.slice(0, 2) + (name.endsWith('Knee') ? 'Patella' : 'Joint')
      sprite.visible = d.open(id) && !d.get(id).detached
    }
    for (const pulse of this.pulses)
      if (pulse.visible) {
        pulse.quaternion.copy(this.view.camera.quaternion)
        pulse.scale.addScalar(dt * 12)
        pulse.material.opacity -= dt * 2
        if (!dt || pulse.material.opacity <= 0) pulse.visible = false
      }
  }
}
