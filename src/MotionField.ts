import * as T from 'three'
import { config } from './GameConfig'
import type { Controls } from './InputManager'
import type { PlayerController } from './PlayerController'
import type { Creature } from './Creature'
import { ClimbAnchor } from './ClimbAnchor'

const V = T.Vector3,
  Y = new V(0, 1, 0),
  tmp = new V(),
  cmd = new V(),
  n = new V(),
  local = new V(),
  old = new V()
const g = config.player.gravity,
  clamp = T.MathUtils.clamp
export const oxygenConfig = {
  max: 100,
  swim: 1.2,
  boost: 2.4,
  climb: 1.5,
  combat: 1.8,
  surface: 20,
  air: 15,
  damage: 10,
  capsule: 40,
  count: 3,
  cooldown: 10,
}
export const sea = { level: 100, ax: 0.48, az: 0.31, fx: 0.09, fz: 0.12, speed: 1.6 }
export const waterLevel = (t: number, x: number, z: number) =>
  sea.level + sea.ax * Math.sin(t * sea.speed + x * sea.fx) + sea.az * Math.sin(t + z * sea.fz)
export const modes = ['NORMAL', 'REDUCED', 'HIGH', 'SIDE', 'REVERSE', 'RADIAL', 'ZERO'] as const
export type Gravity = (typeof modes)[number]
type Field = {
  id: string
  point: T.Vector3
  radius: number
  mode: Gravity
  priority: number
  source?: string
  expires: number
}
export class GravityFields {
  vector = new V(0, -g, 0)
  up = Y.clone()
  private from = this.vector.clone()
  private to = this.vector.clone()
  mode: Gravity = 'NORMAL'
  age = 1
  fields: Field[] = []
  scale = 1
  override?: Gravity
  transition = 1
  roll = 0
  update(dt: number, p: T.Vector3, time: number, global: Gravity, dead: (s: string) => boolean) {
    let best: Field | undefined
    for (const f of this.fields)
      if (
        time < f.expires &&
        (!f.source || !dead(f.source)) &&
        p.distanceToSquared(f.point) < f.radius * f.radius &&
        (!best || best.priority < f.priority)
      )
        best = f
    const mode = this.override ?? best?.mode ?? global
    if (mode !== this.mode) {
      this.from.copy(this.vector)
      this.age = 0
      this.mode = mode
    }
    const target = this.to.set(0, -g, 0)
    if (mode === 'REDUCED') target.y = -6
    if (mode === 'ZERO') target.y = -0.24
    if (mode === 'HIGH') target.y = -32
    if (mode === 'SIDE') target.set(16, 0, 0)
    if (mode === 'REVERSE') target.y = 13
    if (mode === 'RADIAL') target.subVectors(best?.point ?? tmp.set(0, 150, 0), p).setLength(13)
    this.age += dt
    this.vector.lerpVectors(
      this.from,
      target.multiplyScalar(this.scale),
      T.MathUtils.smoothstep(this.age, 0, this.transition),
    )
    if (this.vector.lengthSq() > 0.01) this.up.copy(this.vector).normalize().negate()
    this.roll +=
      (clamp(this.up.x * 0.44 + (this.up.y < 0 ? 0.22 : 0), -0.5, 0.5) - this.roll) * (1 - Math.exp(-dt * 3))
  }
}
export class Deck {
  group = new T.Group()
  anchor: ClimbAnchor
  previous = new T.Matrix4()
  mesh: T.Mesh<T.BoxGeometry, T.MeshStandardMaterial>
  sinking = 0
  state = 'STABLE'
  constructor(
    public id: string,
    readonly home: T.Vector3,
    public radius: number,
    readonly permanent: boolean,
    b: Creature,
  ) {
    this.mesh = new T.Mesh(
      new T.BoxGeometry(2 * radius, 1.4, 2 * radius),
      new T.MeshStandardMaterial({ color: b.trim, metalness: 0.51, roughness: 0.38 }),
    )
    this.mesh.position.y = -0.7
    this.group.add(this.mesh)
    const rim = new T.Mesh(
      new T.BoxGeometry(2 * radius + 0.1, 0.15, 2 * radius + 0.1),
      new T.MeshBasicMaterial({ color: permanent ? 0x4bffda : 0xffbf52 }),
    )
    this.group.add(rim)
    const beacon = new T.Mesh(new T.OctahedronGeometry(0.6), rim.material)
    beacon.position.y = 1.5
    this.group.add(beacon)
    this.group.position.copy(home)
    this.group.updateMatrixWorld(true)
    this.anchor = new ClimbAnchor(
      id,
      this.group,
      new V(0, 1, 0),
      new V(0, 0.7, 0.72),
      'D',
      'REST',
      'flat',
      'field',
    )
    this.anchor.owner = id
    this.anchor.terrain = b.ocean ? 'AIR POCKET PLATFORM' : 'STABLE GRAVITY'
    b.t.anchors.push(this.anchor)
    b.register(this.mesh)
    b.t.root.add(this.group)
  }
  step(dt: number, time: number, b: Creature, index: number) {
    const o = this.group
    if (b.divine && index >= 23) {
      o.visible = this.anchor.active = b.h.state === 'ESCAPE_SEQUENCE' || b.h.state === 'VICTORY'
      if (!o.visible) return
      this.mesh.layers.enable(0)
    }
    this.previous.copy(o.matrixWorld)
    o.position.copy(this.home)
    if (b.ocean && this.home.y > 99) {
      o.position.y = waterLevel(time, o.position.x, o.position.z) + 0.95
      o.rotation.z = 0.034 * Math.sin(time + index)
    }
    if (b.divine && !this.permanent) {
      const angle = time * 0.17 + index * 2.4
      o.position.x += Math.cos(angle) * 8
      o.position.z += Math.sin(angle) * 8
      o.position.y += Math.sin(time * 0.8 + index) * 2.4
      o.rotation.y = angle
    }
    if (this.sinking) {
      const t = (this.sinking += dt)
      this.state = t < 1 ? 'DAMAGED' : t < 2 ? 'TILTED' : t < 3 ? 'FLOODING' : t < 7 ? 'SINKING' : 'LOST'
      this.mesh.material.color.setHex(0xe65738)
      o.rotation.z += T.MathUtils.smoothstep(t, 0.9, 5) * 1.47
      o.position.y -= Math.min(101, Math.max(0, t - 2.1) ** 2 * 4.3)
      if (t > 3) {
        this.anchor.active = false
        this.mesh.layers.disable(0)
      }
      o.visible = t < 7 && o.position.y > 0
    }
    o.updateMatrixWorld(true)
    this.anchor.refresh(dt)
  }
  dispose() {
    this.group.removeFromParent()
    this.group.traverse((o) => {
      if (o instanceof T.Mesh) {
        o.material.dispose()
        o.geometry.dispose()
      }
    })
  }
}
export class MotionField {
  gravity = new GravityFields()
  decks: Deck[] = []
  support?: Deck
  depth = 0
  oxygen = 100
  capsules = oxygenConfig.count
  cooldown = 0
  exhaustion = 0
  current = new V()
  currentScale = 1
  vortex = 0
  flow = ''
  swim = ''
  supply = false
  submerged = false
  pressure = 0
  crossings = 0
  constructor(readonly b: Creature) {
    const add = (x: number, y: number, z: number, safe = true, r = 5) =>
      this.decks.push(new Deck('Haven' + this.decks.length, new V(x, y, z), r, safe, b))
    if (b.ocean) {
      add(-14, 101, 67, true, 6)
      add(-32, 101, 47, false)
      add(19, 101, 46, false)
      add(0, 101, -45)
      add(18, 101, -26, false)
      add(0, 67, 71)
      add(0, 68, -7)
      add(0, 28, 16)
      for (const s of [-1, 1])
        for (let j = 0; j < 4; j++) add(s * (29 + j * 11), 99 + (j % 2 ? 2 : -48), 21 - j * 19, j % 2 === 0)
    } else {
      for (let j = 0; j < 10; j++) {
        add(-30, 13 + j * 17, 27, j % 3 === 0)
        add(12, 11 + j * 19, 34, j % 2 === 0)
      }
      add(0, 194, 30)
      add(0, 181, 53)
      add(0, 165, 78, true, 9)
      for (let n = 0; n < 3; n++) {
        // Keep the first lip within a descending reel arc even at the low point of the crown.
        add(0, 199 - n * 2, 22 + n * 26)
        const d = this.decks.at(-1)!
        d.anchor.local.set(0, 2, -5)
        d.anchor.localNormal.set(0, 0.34, -0.94).normalize()
        d.group.children[2].position.copy(d.anchor.local)
        d.group.visible = d.anchor.active = false
        d.mesh.layers.disable(0)
      }
      this.gravity.fields.push(
        ...['Port', 'Starboard'].map((source, i) => ({
          id: source,
          source,
          mode: 'REDUCED' as const,
          point: new V(i ? 21 : -21, 103, 16),
          priority: 2,
          radius: 12,
          expires: Infinity,
        })),
      )
    }
  }
  sink(index?: number) {
    const d = index === undefined ? this.decks.find((o) => !o.permanent && !o.sinking) : this.decks[index]
    if (d && !d.permanent && !d.sinking) d.sinking = 0.001
  }
  get wet() {
    return this.b.ocean && this.depth > -0.6
  }
  capsule() {
    if (this.cooldown || this.oxygen >= this.b.p.survival.stats.oxygen || !this.capsules) return
    this.oxygen = Math.min(
      this.b.p.survival.stats.oxygen,
      this.oxygen + oxygenConfig.capsule * (1 + this.b.p.survival.stats.heal / 100),
    )
    this.capsules--
    this.cooldown = oxygenConfig.cooldown
    this.b.hazards.lessons[2] = true
  }
  water(dt: number, i: Controls, time: number) {
    const { p, h } = this.b,
      x = p.position,
      a = p.climb.current,
      o = oxygenConfig
    const last = this.submerged
    this.depth = waterLevel(time, x.x, x.z) - x.y
    this.submerged = this.depth > 0.45
    if (last !== this.submerged) this.crossings++
    this.swim =
      this.submerged !== last
        ? last
          ? 'WATER_EXIT'
          : 'WATER_ENTRY'
        : !this.wet
          ? ''
          : p.climb.active
            ? 'UNDERWATER_CLIMBING'
            : p.hook.connected
              ? 'UNDERWATER_GRAPPLING'
              : i.hold
                ? 'DIVING'
                : i.rise || i.jump
                  ? 'ASCENDING'
                  : this.submerged
                    ? p.velocity.length() > 15
                      ? 'UNDERWATER_RECOVERY'
                      : 'UNDERWATER_SWIMMING'
                    : 'SURFACE_SWIMMING'
    this.supply =
      a?.terrain === 'AIR POCKET PLATFORM' ||
      this.decks.some((d) => d.anchor.active && d.group.position.distanceToSquared(x) < 27)
    this.cooldown = Math.max(0, this.cooldown - dt)
    const rate = !this.submerged
      ? o.surface
      : this.supply
        ? o.air
        : h.c.action || i.attack
          ? -o.combat
          : p.climb.active
            ? -o.climb
            : i.run
              ? -o.boost
              : -o.swim
    this.oxygen = clamp(
      this.oxygen + dt * rate * (rate < 0 ? 1 - p.survival.stats.drain / 100 : 1),
      0,
      p.survival.stats.oxygen,
    )
    if (this.oxygen < 15 && p.survival.gear.has('abyss') && p.survival.gear.trigger('oxygen'))
      this.oxygen += 25
    if (!this.oxygen) {
      this.exhaustion += dt
      if (this.exhaustion >= 1) p.survival.damage(o.damage, 'ENVIRONMENT_DAMAGE', true)
    } else this.exhaustion = 0
    const current = this.current.set(0, 0, 0)
    this.flow = ''
    this.vortex = Math.max(0, this.vortex - dt)
    if (this.wet) {
      current.x = 1.4 * Math.sin(0.78 * time + x.z * 0.09)
      if (this.depth > 20) current.z = 3 * Math.sin(time * 0.46)
      if (this.depth > 60) {
        current.x += 3 * Math.cos(time)
        this.pressure += dt
        if (this.pressure > 4 && !this.supply) {
          this.pressure = 0
          p.survival.damage(3, 'ENVIRONMENT_DAMAGE', true)
        }
      }
      if (Math.hypot(x.x + 21, x.z - 18) < 9) {
        this.flow = 'UPWARD'
        current.y = 9
      }
      if (Math.hypot(x.x - 24, x.z + 21) < 9) {
        this.flow = 'DOWNWARD'
        current.y = -8
      }
      if (Math.abs(x.z - 38) < 7) {
        this.flow = 'CROSS'
        current.x = 7
      }
      if (this.vortex > 0 || Math.hypot(x.x - 42, x.z - 31) < 16) {
        const center = this.vortex ? this.b.hazards.center : tmp.set(42, x.y, 31)
        n.subVectors(center, x)
        if (n.lengthSq() < 20 ** 2) {
          this.flow = 'ABYSS VORTEX · 바깥으로 Shift'
          n.normalize()
          current.addScaledVector(n, 10).addScaledVector(cmd.set(-n.z, 0, n.x), 6)
        }
      }
      current
        .multiplyScalar(
          this.currentScale *
            (1 - p.survival.stats.current / 100) *
            (1 - this.b.tendrils.filter((_, k) => this.b.dead('Organ' + k)).length * 0.06),
        )
        .clampLength(0, 12)
      if (a && !i.hold && !a.rest)
        p.survival.balance = Math.max(
          0,
          p.survival.balance - dt * current.length() * 0.25 * (1 - p.survival.stats.water / 100),
        )
    }
  }
  accelerate(v: T.Vector3, dt: number) {
    if (this.wet) v.multiplyScalar(Math.exp(-0.74 * dt)).addScaledVector(this.current, dt)
    else v.addScaledVector(this.gravity.vector, dt)
  }
  move(p: PlayerController, i: Controls, dt: number, yaw: number, rotation: T.Quaternion) {
    const x = p.position,
      v = p.velocity,
      s = p.survival,
      field = this.gravity,
      up = field.up
    cmd.set(i.x, 0, -i.y).normalize().applyAxisAngle(Y, yaw)
    const last = this.support
    this.support = undefined
    if (last && last.anchor.active) {
      local.copy(x).applyMatrix4(new T.Matrix4().copy(last.previous).invert())
      if (
        Math.abs(local.x) <= last.radius + 0.1 &&
        Math.abs(local.z) <= last.radius + 0.1 &&
        Math.abs(local.y - 0.9) < 0.5
      )
        x.copy(local).applyMatrix4(last.group.matrixWorld)
    }
    old.copy(x)
    if (this.wet && !last?.anchor.active) {
      const rise = i.jump || i.rise
      cmd.y = i.hold ? -1 : rise ? 1 : 0
      cmd.normalize().multiplyScalar((i.run ? 11 : 6) * (1 + s.stats.swim / 100) * s.combatSpeed)
      cmd.addScaledVector(this.current, 0.42)
      if (!rise && !i.hold) cmd.y += clamp((this.depth + 0.21) * 3, -1, 1.25)
      v.lerp(cmd, 1 - Math.exp(-dt * 3.7))
      p.fsm.enter(cmd.lengthSq() > 2 ? 'WALKING' : 'IDLE')
      s.fallTime = 0
      if (cmd.x || cmd.z) rotation.setFromAxisAngle(Y, Math.atan2(-cmd.x, -cmd.z))
    } else {
      const side = up.x < -0.96,
        reverse = up.y < -0.96
      const wall = side && x.x >= 43.08 && x.x < 44 && Math.abs(x.z - 21) < 12 && x.y < 192
      const ceiling = reverse && x.y >= 207.08 && x.y < 208 && Math.abs(x.x) < 32 && Math.abs(x.z) < 35
      const on = !!last || wall || ceiling || (x.y <= 0.91 && up.y > 0.1)
      if (side) cmd.set(0, i.y, i.x).normalize()
      else cmd.addScaledVector(up, -up.dot(cmd))
      const k = 1 - Math.exp(-dt * (on ? 13 : 1.3))
      cmd.multiplyScalar((i.run ? 9.5 : 4.9) * (1 + s.stats.move / 100) * s.combatSpeed)
      v.lerp(cmd.addScaledVector(up, v.dot(up)), k)
      if (on && i.jump) {
        v.addScaledVector(last ? Y : up, 8.1)
        if (last) v.add(tmp.copy(last.anchor.velocity).clampLength(0, 7))
        p.fsm.enter('JUMPING')
      } else if (!on) {
        p.fsm.enter(v.dot(up) > 0 ? 'JUMPING' : 'FALLING')
        if (v.dot(up) < 0) s.falling(dt, -v.dot(up))
      } else p.fsm.enter(i.x || i.y ? 'WALKING' : 'IDLE')
      v.addScaledVector(field.vector, dt)
      rotation.setFromUnitVectors(Y, up)
      rotation.multiply(new T.Quaternion().setFromAxisAngle(Y, yaw))
    }
    v.clampLength(0, 36)
    if (!last) p.collision.sweep(x, v, dt)
    x.addScaledVector(v, dt)
    const land = (speed: number) => {
      if (!this.wet && speed > 0) s.impact(speed, true)
      p.fsm.enter('LANDING')
    }
    if (x.y < 0.9) {
      x.y = 0.9
      land(-v.y)
      v.y = Math.max(0, v.y)
    }
    if (this.b.divine) {
      if (x.x > 43.1 && old.x <= 43.11 && Math.abs(x.z - 21) < 12 && x.y < 192) {
        x.x = 43.1
        land(v.x)
        v.x = 0
      }
      if (x.y > 207.1 && old.y <= 207.11 && Math.abs(x.x) < 32 && Math.abs(x.z) < 35) {
        x.y = 207.1
        land(v.y)
        v.y = 0
      }
      if (x.y > 228) {
        x.y = 228
        v.y = Math.min(0, v.y)
      }
    }
    for (const d of this.decks) {
      const o = d.group
      if (
        !d.anchor.active ||
        Math.abs(x.y - o.position.y) > 3 ||
        Math.abs(x.x - o.position.x) > d.radius * 1.6 ||
        Math.abs(x.z - o.position.z) > d.radius * 1.6
      )
        continue
      o.worldToLocal(local.copy(x))
      if (
        Math.abs(local.x) > d.radius ||
        Math.abs(local.z) > d.radius ||
        local.y < 0.15 ||
        local.y > 0.97 ||
        v.y > 1.8
      )
        continue
      this.support = d
      if (!last) land(-v.y)
      x.copy(local.setY(0.9)).applyMatrix4(o.matrixWorld)
      v.y = 0
      break
    }
    p.collision.constrain(x)
  }
}
