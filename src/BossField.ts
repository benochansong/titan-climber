import * as T from 'three'
import type { BossEncounterSystem } from './BossEncounter'
import type { Action } from './TitanAIController'
import { devices } from './BossConfig'

const v = new T.Vector3(),
  axis = new T.Vector3(0, 1, 0)
export const lava = [
  [-21, 20, 5, 33],
  [27, -25, 5, 53],
  [-6, -37, 68, 5],
  [52, 22, 38, 7],
  [-51, -15, 6, 73],
]
export const springs = [
  [-10, 15],
  [11, 12],
  [0, -13],
]
export const vents = [
  [-13, 7],
  [14, -7],
  [11, 26],
  [-11, -6],
]
export function voltage(t: number) {
  return t < 5 ? 'OFFLINE' : t < 5.8 ? 'CHARGING' : t < 6.5 ? 'WARNING' : 'ACTIVE'
}
export function thermal(t: number) {
  return t < 7
    ? 'COOL'
    : t < 8
      ? 'WARM'
      : t < 10
        ? 'HEATING'
        : t < 15
          ? 'HOT'
          : t < 16.5
            ? 'ERUPTING'
            : 'COOLING'
}
const hot = (s: string) => s === 'HOT' || s === 'ERUPTING'
const live = (s: string) => s === 'ACTIVE' || s === 'OVERLOAD'
export const heatName = (n: number) =>
  n >= 100
    ? 'HEAT FAILURE'
    : n > 90
      ? 'CRITICAL HEAT'
      : n > 75
        ? 'OVERHEATING'
        : n > 50
          ? 'HOT'
          : n > 25
            ? 'WARM'
            : 'SAFE'
export class BossField {
  heat = 0
  maxHeat = 0
  coolant = 2
  cooldown = 0
  jam = 0
  ash = 0
  warning = ''
  surface = ''
  avoided = 0
  exposed = 0
  cooled = 0
  overheat = 0
  forced = ''
  trainingSafe = ''
  private serial = -1
  private lastContact = ''
  private impact = false
  private lastHit = false
  private count = 0
  private from = new T.Vector3()
  private aim = new T.Vector3()
  private delta = new T.Vector3()
  private source = ''
  private map = new Map<string, string>()
  private zones = Array.from({ length: 18 }, () => ({ center: new T.Vector3(), radius: 0, danger: false }))
  private shots = Array.from({ length: 9 }, () => ({
    pos: new T.Vector3(),
    velocity: new T.Vector3(),
    life: 0,
    age: 0,
  }))
  private trail = Array.from({ length: 9 }, () => ({ pos: new T.Vector3(), life: 0 }))
  private used = 0
  private group = new T.Group()
  private rings = new T.InstancedMesh(
    new T.SphereGeometry(1, 14, 9),
    new T.MeshBasicMaterial({ wireframe: true, transparent: true, opacity: 0.29, depthWrite: false }),
    21,
  )
  private bolts = new T.InstancedMesh(new T.IcosahedronGeometry(0.53), new T.MeshBasicMaterial(), 9)
  private beam = new T.Mesh(
    new T.CylinderGeometry(1, 1, 1, 8),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.86 }),
  )
  private temp = new T.Object3D()
  private color = new T.Color()
  private get c() {
    return this.h.c
  }
  private get iron() {
    return this.h.boss.model === 'iron'
  }
  constructor(
    readonly h: BossEncounterSystem,
    scene?: T.Scene,
  ) {
    this.rings.frustumCulled = this.bolts.frustumCulled = false
    this.rings.count = this.bolts.count = 0
    this.beam.visible = false
    this.group.add(this.rings, this.bolts, this.beam)
    scene?.add(this.group)
  }
  dispose() {
    this.group.removeFromParent()
    for (const mesh of [this.rings, this.beam, this.bolts]) {
      mesh.geometry.dispose()
      mesh.material.dispose()
      if (mesh instanceof T.InstancedMesh) mesh.dispose()
    }
    this.c.damage.blocked.clear()
  }
  get shield() {
    const n = devices.map((id) => this.c.damage.get(id).fraction)
    return n[0] + n[1] === 0
      ? 'SHIELD OFFLINE'
      : n[0] + n[1] < 0.55
        ? 'UNSTABLE SHIELD'
        : n.includes(0)
          ? 'WEAKENED SHIELD'
          : 'FULL SHIELD'
  }
  state(name: string) {
    return this.map.get(name) ?? (this.iron ? 'OFFLINE' : 'COOL')
  }
  brightness(name: string) {
    const state = this.state(name)
    return live(state) || hot(state)
      ? 1.6
      : state === 'HEATING' || state === 'WARNING'
        ? 1 + 0.5 * Math.sin(this.h.time * 14)
        : state === 'DESTROYED'
          ? 0
          : 0.38
  }
  use() {
    if (this.iron || this.cooldown > 0 || !this.coolant || !this.heat || !this.h.fighting) return false
    this.heat = Math.max(0, this.heat - 35 * (1 + this.c.p.survival.stats.heal / 100))
    this.coolant--
    this.cooldown = 12
    return true
  }
  private cycles() {
    const t = this.h.time,
      pace = { NOVICE: 0.88, NORMAL: 1, VETERAN: 1.09, NIGHTMARE: 1.16 }[this.c.p.survival.difficulty],
      d = this.c.damage,
      ai = this.c.ai,
      x = ai.action,
      f = x?.a.effect,
      age = -(x?.remaining ?? 1)
    const fan = d.get('Back')
    if (fan.detached && !this.overheat) this.overheat = t + 4
    this.map.clear()
    d.blocked.clear()
    for (const [index, part] of ai.titan.parts.entries()) {
      const id = part.name,
        side = id.startsWith('L ') ? 'L Shoulder' : id.startsWith('R ') ? 'R Shoulder' : 'Primary'
      const disabled = d.get(side).detached
      const selected = id === this.source
      let status: string
      if (this.iron) {
        const force =
          ((f === 'spark' || f === 'shock') && selected) ||
          (f === 'cascade' && index % 3 === Math.floor(age / 0.66) % 3)
        status =
          disabled || (!ai.body.power && f !== 'shock')
            ? 'DESTROYED'
            : this.forced || voltage((t * pace + index * 1.47) % 9)
        if (force && (!disabled || (f === 'shock' && side === 'Primary')))
          status = age < 0 ? 'WARNING' : 'OVERLOAD'
        if (!disabled && this.overheat > t && id === 'Chest')
          status = this.overheat - t > 2.5 ? 'WARNING' : 'OVERLOAD'
      } else {
        status = this.forced || thermal((t * pace + index * 3.27) % 18.5)
        if (disabled && !ai.body.power && id.includes('Shoulder')) status = 'COOLING'
        if ((f === 'hot' && selected) || (f === 'overflow' && index % 3 === 0))
          status = age < 0 ? 'HEATING' : 'ERUPTING'
        if (devices.includes(id) && hot(status)) d.blocked.add(id)
      }
      this.map.set(id, id === this.trainingSafe ? 'OFFLINE' : status)
    }
    for (const a of ai.titan.anchors)
      if (a.terrain === 'MAGNETIC ANCHOR') a.inactivePower = live(this.state(a.part.name))
  }
  private resources(dt: number) {
    const p = this.c.p,
      s = p.survival,
      a = p.climb.current ?? p.climb.target,
      n = a?.part.name ?? '',
      st = this.state(n),
      pos = p.position
    this.cooldown = Math.max(0, this.cooldown - dt)
    this.jam = Math.max(0, this.jam - dt)
    this.ash = Math.max(0, this.ash - dt)
    this.warning = ''
    this.surface = a?.terrain ?? ''
    if (a && !a.rest) s.adjustGrip(-(this.h.boss.strain - 1) * dt * 2)
    if (this.iron) {
      const hazard =
        a &&
        !a.rest &&
        ['ROTATING JOINT', 'METAL ARMOR', 'ELECTRIC PANEL', 'MAGNETIC ANCHOR'].includes(a.terrain)
      if (hazard && live(st)) {
        this.warning = '⚡ ELECTRIC FIELD ACTIVE'
        this.exposed += dt
        s.adjustGrip(-6 * dt)
        s.balance = Math.max(0, s.balance - 5 * dt)
        s.damage(8 * Math.min(1.25, s.rules.damage), 'ELECTRIC_DAMAGE', true)
        s.gearDelay = Math.max(s.gearDelay, 0.4)
      } else if (hazard) this.warning = '⚡ ' + st
    } else {
      const floor = p.height < 1.2
      const lavaContact =
        floor && lava.some(([x, z, w, d]) => Math.abs(pos.x - x) < w / 2 && Math.abs(pos.z - z) < d / 2)
      const cool = floor && springs.some(([x, z]) => Math.hypot(pos.x - x, pos.z - z) < 3.2)
      const steam = vents.some(
        ([x, z], i) => pos.y < 8 && (this.h.time + i * 2) % 10 > 8 && Math.hypot(pos.x - x, pos.z - z) < 2.6,
      )
      let rate = cool
        ? -15
        : lavaContact
          ? 35
          : steam
            ? 24
            : a?.rest
              ? -15
              : !a
                ? pos.distanceTo(this.c.ai.titan.chest.motion.position) > 10
                  ? -3
                  : 0.38
                : st === 'COOL' || st === 'COOLING'
                  ? -8
                  : hot(st)
                    ? st === 'HOT'
                      ? 10
                      : 19
                    : 2
      if (a && !a.rest && a.terrain === 'HOT SURFACE') rate += 4
      if (a && !a.rest && a.terrain === 'MOLTEN CRACK' && hot(st)) rate += 7
      if (n === 'Chest' && a && !a.rest && this.overheat > this.h.time) rate += 6
      this.heat = T.MathUtils.clamp(this.heat + rate * dt * (rate > 0 ? 1 - s.stats.heat / 100 : 1), 0, 100)
      this.maxHeat = Math.max(this.maxHeat, this.heat)
      if (rate < 0 && this.heat > 0) this.cooled += dt
      if (this.heat > 50 && a && !a.rest) s.adjustGrip(-dt * (this.heat > 75 ? 4 : 1.5))
      if (this.heat > 75) this.exposed += dt
      const directHit = p.health.last === 'TITAN_ATTACK_DAMAGE' && p.health.flash > 0
      if (!directHit && (lavaContact || steam || (this.heat > 90 && rate > 0)))
        s.damage(
          (lavaContact || this.heat === 100 ? 14 : 7) * Math.min(1.3, s.rules.damage),
          'HEAT_DAMAGE',
          true,
        )
      this.warning =
        cool || a?.rest
          ? '❄ COOLING POINT AVAILABLE'
          : lavaContact
            ? '▲ LAVA'
            : steam
              ? '▲ STEAM'
              : a
                ? '▲ ' + st
                : ''
    }
    if (
      this.lastContact &&
      this.lastContact !== n &&
      ['WARNING', 'HEATING'].includes(this.state(this.lastContact))
    )
      this.avoided++
    this.lastContact = n
  }
  private area(pos: T.Vector3, r: number, on: boolean) {
    const zone = this.zones[this.count++]

    zone.center.copy(pos)
    zone.radius = r
    zone.danger = on
    return on && this.c.p.position.distanceToSquared(pos) < r * r
  }
  private begin(x: Action) {
    if (this.serial !== -1 && !this.impact) this.avoided++
    this.serial = x.serial
    this.impact = this.lastHit = false
    this.used = 0
    this.source = this.c.p.climb.current?.part.name ?? 'Chest'
    const t = this.c.ai.titan,
      side = t.sides[x.choice.side === 1 ? 1 : 0],
      f = x.a.effect
    this.from.copy(f === 'pulse' || f === 'salvo' ? side.fore.motion.position : t.head.motion.position)
    this.aim.copy(x.aim)
    this.delta.subVectors(this.aim, this.from).normalize()
    for (const shot of this.shots) shot.life = 0
  }
  private projectile(x: Action, dt: number, age: number) {
    const f = x.a.effect,
      n = f === 'salvo' ? 6 : f === 'pulse' ? 4 : 3
    let hit = false
    if (age < 0) {
      this.area(this.aim, 1.55, false)
      return false
    }
    if (this.used < n && age >= this.used * 0.16) {
      const b = this.shots[this.used++]
      b.pos.copy(this.from)
      b.pos.x += ((this.used % 3) - 1) * 1.36
      b.velocity
        .subVectors(this.aim, b.pos)
        .normalize()
        .multiplyScalar(f === 'fireball' ? 30 : 41)
      b.age = 0
      b.life = 1.78
    }
    for (const b of this.shots)
      if (b.life > 0) {
        b.life -= dt
        b.age += dt
        if (f === 'salvo' && b.age < 0.37)
          b.velocity.lerp(v.subVectors(this.c.p.position, b.pos).normalize().multiplyScalar(41), dt * 4)
        b.pos.addScaledVector(b.velocity, dt)
        if (b.pos.y < 0) b.life = 0
        else if (b.pos.distanceToSquared(this.c.p.position) < 1.05) {
          hit = true
          b.life = 0
        }
      }
    return hit
  }
  private attack(x: Action, dt: number) {
    const a = x.a,
      f = a.effect,
      t = this.c.ai.titan,
      p = this.c.p,
      pos = p.position,
      age = -x.remaining,
      on = age >= 0 && age < 0.62
    if (x.serial !== this.serial) this.begin(x)
    if (f === 'impact') {
      if (x.hit) this.impact = true
      if (x.hit && !this.lastHit && !this.iron)
        this.heat = Math.min(100, this.heat + 9 * (1 - this.c.p.survival.stats.heat / 100))
      this.lastHit = x.hit
      return
    }
    let hit = false
    const point = (id: string) =>
      this.c.damage.get(id).center.clone().applyMatrix4(this.c.damage.get(id).part.matrixWorld)
    switch (f) {
      case 'pulse':
      case 'salvo':
      case 'fireball':
        hit = this.projectile(x, dt, age)
        break
      case 'beam':
      case 'breath': {
        this.beam.visible = age < 0.73
        const width = f === 'beam' ? 0.78 : 3.1
        this.beam.material.color.setHex(this.iron ? 0x66edff : 0xff7921)
        this.beam.position.copy(this.from).addScaledVector(this.delta, 26)
        this.beam.quaternion.setFromUnitVectors(axis, this.delta)
        this.beam.scale.set(on ? width : 0.1, 52, on ? width : 0.1)
        const distance = v.subVectors(pos, this.from).dot(this.delta)
        hit =
          on &&
          distance >= 0 &&
          distance <= 52 &&
          v.addScaledVector(this.delta, -distance).length() < width + 0.35
        break
      }
      case 'push':
      case 'pull':
      case 'jam': {
        const inside = this.area(this.aim, 7, age >= 0 && age < 1.25)
        if (inside && f === 'jam') this.jam = 0.3
        if (inside && f !== 'jam') {
          const dir = v.subVectors(pos, t.chest.motion.position).normalize()
          if (!p.climb.active) p.velocity.addScaledVector(dir, (f === 'push' ? 1 : -1) * dt * 12)
          else if (!p.survival.resistance.held) p.survival.balance = Math.max(0, p.survival.balance - 12 * dt)
        }
        break
      }
      case 'vent':
        hit = this.area(point('Back'), 5.6, on)
        break
      case 'shield':
        hit = this.area(point('Final'), 4.7, on)
        break
      case 'blast':
      case 'flare':
        hit = this.area(point('Primary'), 7, on)
        break
      case 'eruption':
        hit = this.area(point((x.choice.side === 1 ? 'R' : 'L') + ' Shoulder'), 5.2, on)
        break
      case 'heat':
        hit = this.area(t.chest.motion.position, 16, on)
        break
      case 'ash':
        if (this.area(this.aim, 10, on)) this.ash = 2
        break
      case 'trail':
        if (age >= -0.24 && this.used < 9 && x.progress >= this.used / 10) {
          const q = this.trail[this.used++]
          q.life = 5
          q.pos.copy(this.c.ai.position)
        }
        break
      case 'last':
      case 'inferno':
      case 'cataclysm':
      case 'rain': {
        const n = f === 'last' ? 3 : this.c.damage.get('Back').detached ? 4 : 7
        for (let j = 0; j < n; j++) {
          const a = j * 2.4,
            r = j ? 6 + (j % 2) * 4 : 0,
            delay = j * (f === 'cataclysm' ? 0.22 : 0.115)
          const mark = v.copy(this.aim)
          mark.x += Math.sin(a) * r
          mark.z += Math.cos(a) * r
          const active = age >= delay && age < delay + 0.64
          if (f === 'rain') {
            const b = this.shots[j]
            b.life = age > delay - 0.72 && age < delay + 0.28 ? 1 : 0
            b.pos.copy(mark)
            b.pos.y -= 16 * (age - delay)
            if (b.life && pos.distanceToSquared(b.pos) < 2.25) hit = true
          }
          if (this.area(mark, f === 'rain' ? 1.5 : 3.1, active) && f !== 'rain') hit = true
        }
        break
      }
    }
    if (hit && !this.impact) {
      this.impact = x.hit = true
      if (!this.iron)
        this.heat = Math.min(
          100,
          this.heat + (f === 'heat' ? 24 : 12) * (1 - this.c.p.survival.stats.heat / 100),
        )
      if (a.damage)
        p.survival.damage(
          a.damage * Math.min(1.55, this.h.boss.attack * p.survival.rules.damage),
          'TITAN_ATTACK_DAMAGE',
        )
    }
  }
  step(dt: number) {
    this.count = 0
    this.beam.visible = false
    const x = this.c.ai.action
    if (x && !x.done) this.attack(x, dt)
    else for (const s of this.shots) s.life = 0
    for (const q of this.trail)
      if (q.life > 0) {
        q.life -= dt
        if (this.area(q.pos, 3.2, true))
          this.heat = Math.min(100, this.heat + dt * 5 * (1 - this.c.p.survival.stats.heat / 100))
      }
    this.cycles()
    this.resources(dt)
    if (!this.iron && x && x.remaining > 0 && ['eruption', 'inferno', 'cataclysm'].includes(x.a.effect))
      this.warning = '▲ LAVA ERUPTION'
    if (this.jam) this.warning = '⚡ GRAPPLE JAMMER'
  }
  draw() {
    const obj = this.temp,
      m = this.rings
    let n = 0,
      k = 0
    const draw = (pos: T.Vector3, r: number, color: number) => {
      obj.position.copy(pos)
      obj.scale.setScalar(r)
      obj.updateMatrix()
      m.setMatrixAt(n, obj.matrix)
      m.setColorAt(n++, this.color.setHex(color))
    }
    for (let j = 0; j < this.count; j++) {
      const z = this.zones[j]
      draw(z.center, z.radius, z.danger ? 0xff3924 : 0xffcc77)
    }
    for (const shot of this.shots)
      if (shot.life > 0) {
        obj.position.copy(shot.pos)
        obj.scale.setScalar(1)
        obj.updateMatrix()
        this.bolts.setMatrixAt(k++, obj.matrix)
      }
    this.bolts.material.color.setHex(this.iron ? 0x62faff : 0xff6d1a)
    this.bolts.count = k
    this.bolts.instanceMatrix.needsUpdate = true
    for (const part of this.c.ai.titan.parts) {
      if (n >= 21) break
      const state = this.state(part.name)
      if (live(state) || hot(state) || state === 'WARNING' || state === 'HEATING')
        draw(part.motion.position, 1.5, live(state) ? 0x69ddff : hot(state) ? 0xff4111 : 0xffd464)
    }
    m.count = n
    m.instanceMatrix.needsUpdate = true
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }
  stop() {
    this.group.visible = false
    this.ash = this.jam = 0
  }
}
