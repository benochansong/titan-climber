import * as T from 'three'
import type { Creature } from './Creature'
import type { Controls } from './InputManager'
import { MotionField, type Gravity } from './MotionField'
import type { CameraController } from './CameraController'
import type { AttackId } from './TitanAIConfig'
import { lastPatterns } from './BossPatterns'
const { clamp, smoothstep } = T.MathUtils
const v = new T.Vector3(),
  to = new T.Vector3(),
  tmp = new T.Vector3()
const divineGates: Record<string, string[]> = {
  GeneratorArmor0: ['Node'],
  GeneratorArmor1: ['Node'],
  Port: ['GeneratorArmor0', 'Node'],
  Starboard: ['GeneratorArmor1', 'Node'],
  Legacy: ['Port', 'Starboard'],
  Chest: ['Legacy'],
  Primary: ['Chest'],
  Head: ['Primary'],
  Seal: ['Head'],
  Final: ['Seal'],
}
const order = [
  'Node',
  'GeneratorArmor0',
  'Port',
  'GeneratorArmor1',
  'Starboard',
  'Legacy',
  'Chest',
  'Primary',
  'Head',
  'Seal',
  'Final',
]
const inherited: Record<string, string> = {
  DIVINE_STOMP: 'STONE',
  DIVINE_SHAKE: 'STONE',
  MAGNETIC_OVERLOAD: 'IRON',
  INFERNO_FIELD: 'MAGMA',
  CELESTIAL_LIGHTNING: 'STORM',
  ETERNAL_FROST: 'FROST',
  ARMOR_STORM: 'REAPER',
  ABYSS_VORTEX: 'ABYSS',
}
const gravityMoves: Record<string, Gravity> = {
  GRAVITY_CRUSH: 'HIGH',
  GRAVITY_REVERSE: 'REVERSE',
  GRAVITY_PULL: 'RADIAL',
  GRAVITY_REPULSE: 'ZERO',
  THE_END_OF_WORLD: 'REVERSE',
  CORE_DEFENSE_MAXIMUM: 'RADIAL',
}
const forms = ['DIVINE GUARDIAN', 'ASCENDED TITAN', 'GOD BEYOND TITANS']
const stages = [
  'STABLE WORLD',
  'FRACTURED WORLD',
  'GRAVITY DISTORTION',
  'COLLAPSING WORLD',
  'FINAL DIMENSION',
]
const sequence: Gravity[] = ['NORMAL', 'REDUCED', 'SIDE', 'REVERSE', 'NORMAL', 'HIGH', 'RADIAL', 'ZERO']
export class FinalEncounter {
  field: MotionField
  clock = 0
  form = 0
  stage = 0
  legacy = ''
  drill = 0
  lastSerial = -1
  dodged = -1
  avoided = 0
  changes = 0
  transfers = 0
  hooks = 0
  lastHold = ''
  lastHook = ''
  selectedArm = 0
  deep = 0
  transition = 0
  ascend = 0
  dark = 0
  forcedJoint = -1
  forcedStage = 0
  next = ''
  private forceDive = 0
  constructor(readonly b: Creature) {
    this.field = new MotionField(b)
    b.p.field = this.field
    b.hazards.lessons = Array(b.h.boss.lessons.length).fill(false)
  }
  spawn() {
    const { p, ocean } = this.b
    if (ocean) {
      p.position.set(-14, 101.95, 67)
      this.field.support = this.field.decks[0]
    } else p.position.set(-11, 0.9, 32)
  }
  entry() {
    return this.b.t.anchors.find((a) => a.owner === (this.b.ocean ? 'T0-8' : 'Ankle-1'))
  }
  open(id: string) {
    const b = this.b
    if (b.divine) {
      const visit = (key: string): boolean =>
        !divineGates[key] || divineGates[key].every((parent) => b.dead(parent) && visit(parent))
      return visit(id)
    }
    if (/^Joint/.test(id)) return b.dead('TentacleArmor' + id.slice(-1))
    return id === 'Chest'
      ? b.lost === 2
      : id === 'Primary'
        ? b.lost === 2 && b.dead('Chest')
        : id === 'Head'
          ? b.dead('Primary')
          : id === 'Final'
            ? b.dead('Head') && b.dead('Primary') && b.lost === 2
            : true
  }
  layer(id: string) {
    const b = this.b
    if (id === 'Chest') return 'Primary'
    if (id === 'Head') return b.divine && !b.dead('Seal') ? 'Seal' : 'Final'
    if (id.startsWith('GeneratorArmor')) return id.endsWith('0') ? 'Port' : 'Starboard'
    if (id.startsWith('TentacleArmor')) return 'Joint' + id.slice(-1)
    return id
  }
  get live() {
    return this.b.tendrils.reduce((n, _, i) => n + Number(!this.b.dead('Organ' + i)), 0)
  }
  allowed(id: AttackId) {
    const b = this.b
    if (b.ocean) {
      if (id === 'ABYSS_DIVE') return !b.dead('Primary')
      if (id === 'TAIL_CYCLONE') return !b.dead('TailOrgan')
      if (/ENCLOSURE|SWEEP|RAMPAGE/.test(id)) return this.live >= 2
      if (/TENTACLE|DEVASTATION/.test(id)) return this.live > 0
    } else {
      if (/FIST|HAND|SWEEP/.test(id)) return !b.dead('Arm1') || !b.dead('Arm-1')
      if (id === 'DIVINE_STOMP') return !b.dead('Knee1') || !b.dead('Knee-1')
      if (b.dead('Legacy') && inherited[id] && b.h.phase >= 5) return false
      if (id === 'CELESTIAL_BEAM') return !b.dead('Wing1') || !b.dead('Wing-1')
    }
    return true
  }
  broken(id: string) {
    const b = this.b
    if (id.startsWith('Organ')) {
      b.hazards.notice = 'TENTACLE DESTROYED'
      for (const a of b.t.anchors)
        if (a.owner === id) {
          a.traction = 1.15
          a.terrain = 'AIR POCKET PLATFORM'
        }
    }
    if (id === 'Seal') b.hazards.notice = 'CELESTIAL SEAL DESTROYED · FINAL GOD CORE EXPOSED'
    if (id === 'Node') b.hazards.notice = 'DIVINE ARMOR BREAK'
    if (b.lost === 2 && b.ocean) b.hazards.notice = 'ABYSS CORE EXPOSED'
    if (b.divine && ((b.lost === 2 && (id === 'Starboard' || id === 'Port')) || id === 'Primary')) {
      this.transition = 3.5
      b.hazards.notice = 'TITAN TRANSFORMATION · Ctrl'
    }
    b.hazards.until = this.clock + 2.5
    if (b.divine && id.startsWith('Lift') && b.p.hook.anchor?.owner === id) b.p.hook.release(false, true)
  }
  pose(dt: number) {
    const b = this.b,
      { ai, body, t } = b,
      x = ai.action,
      id = x?.a.id ?? '',
      fall = t.fall
    this.clock += dt
    const time = this.clock,
      u = x?.progress ?? 0,
      pulse = Math.sin(u * Math.PI),
      wave = Math.sin(2 * Math.PI * u) * pulse
    const shake = /SHAKE|ROAR|WRATH/.test(id) ? Math.sin(u * 29) * pulse : 0
    const wind = (x?.windup ?? 0) * (1 - (x?.recover ?? 0))
    if (b.ocean) {
      const slow = (0.43 + (0.57 * this.live) / 8) * (1 - 0.2 * (+b.dead('Fin-1') + +b.dead('Fin1')))
      this.forceDive = Math.max(0, this.forceDive - dt)
      if (x?.active && id === 'ABYSS_DIVE') this.forceDive = 6
      if (x?.active && id === 'LEVIATHAN_BREACH') this.forceDive = 0
      const deep = b.dead('Primary')
        ? 0
        : this.forceDive
          ? 54
          : b.lost
            ? (18 + 17 * Math.sin(time * 0.19)) * slow
            : 0
      this.deep += clamp(deep - this.deep, -dt * 7, dt * 6)
      const drift = smoothstep(time, 3, 13) * slow
      b.altitude =
        96 -
        this.deep -
        34 * (1 - b.intro) -
        68 * fall +
        Math.sin(time) * 0.64 +
        (id === 'LEVIATHAN_BREACH' ? 8 * pulse : 0)
      body.position.set(9 * Math.sin(time * 0.13) * drift, b.altitude, -7 * drift * Math.sin(time * 0.22))
      body.rotation.set(
        0.03 * Math.sin(time) + 0.035 * shake,
        0.38 * drift * Math.sin(time * 0.17),
        0.04 * Math.sin(time * 0.51),
      )
      b.neck.rotation.x = 0.09 * Math.sin(time * 0.8) + 0.22 * wind - 0.29 * pulse
      b.head.rotation.y = 0.14 * Math.sin(time * 1.1)
      for (const s of [-1, 1])
        b.nodes.get('Fin' + s)!.rotation.z = s * (b.dead('Fin' + s) ? -0.46 : 0.16 * Math.sin(time * 2))
      for (const [i, chain] of b.tendrils.entries()) {
        const side = i % 2 ? 1 : -1,
          k = Math.floor(i / 2),
          alive = !b.dead('Organ' + i)
        const active =
          alive &&
          (/SWEEP|RAMPAGE|ENCLOSURE|DEVASTATION/.test(id) || (i === this.selectedArm && /TENTACLE/.test(id)))
        const amp = (alive ? (b.dead('Joint' + i) ? 0.35 : 1) : 0.08) * (1 - fall)
        for (const [j, p] of chain.entries()) {
          const a = time * (0.69 + 0.055 * i) - j * 0.68 + i
          p.rotation.y =
            (j === 0 ? side * (0.21 + 0.61 * k) : 0) +
            amp *
              (0.046 * Math.sin(a) +
                (active ? (id === 'TENTACLE_ENCLOSURE' ? -0.14 * side * pulse : 0.16 * wave) : 0))
          p.rotation.x =
            (j === 0 ? -0.12 + 0.135 * k + (1 - b.intro) * 0.51 : 0) +
            amp * (0.035 * Math.sin(a + 0.9) + (active ? -0.044 * wind + 0.113 * pulse + 0.05 * shake : 0)) +
            (this.forcedJoint === i ? 0.06 : 0)
          p.rotation.z = 0.026 * Math.cos(a) * amp
        }
      }
      for (const [j, p] of b.tail.entries()) {
        p.rotation.x = j ? -0.024 : 0.53
        p.rotation.y = 0.116 * Math.sin(time - j * 0.61) + (id === 'TAIL_CYCLONE' ? 0.39 * wave : 0)
      }
    } else {
      const phase = b.h.phase
      this.transition = Math.max(0, this.transition - dt)
      const newForm = phase >= 6 ? 2 : phase >= 4 ? 1 : 0
      if (this.transition < 2.4) this.form = newForm
      const stage = Math.max(this.forcedStage, [0, 0, 1, 2, 2, 3, 4, 4][phase] ?? 0)
      if (this.stage < stage) {
        this.stage = stage
        this.field.sink()
      }
      this.ascend += clamp((this.form === 2 ? 1 : 0) - this.ascend, -dt * 0.52, dt * 0.52)
      const torso = b.nodes.get('Fortress')!
      const tilt = (+b.dead('Knee-1') - +b.dead('Knee1')) * 0.018
      b.altitude = 105
      body.position.y = -56 * fall + 24 * (1 - b.intro)
      torso.position.y = 90 + 9 * this.ascend + Math.sin(time * 1.2) * (0.25 + this.ascend) - 73 * fall
      torso.rotation.z = 0.022 * shake + 0.003 * Math.sin(time) + tilt + fall * 0.72
      b.neck.rotation.y = 0.055 * Math.sin(time * 0.74)
      for (const s of [-1, 1]) {
        b.nodes.get('Ankle' + s)!.position.y =
          (id === 'DIVINE_STOMP' && !b.dead('Knee' + s) ? 3.5 * (wind - pulse) : 0) - fall * 25
        const hand = !b.dead('Arm' + s) && /FIST|HAND|SWEEP|WRATH/.test(id)
        b.nodes.get('Arm' + s)!.rotation.x =
          -0.04 * Math.sin(time + s) - (hand ? 0.9 * pulse : 0) - fall * 0.8
        b.nodes.get('Elbow' + s)!.rotation.z = s * (0.04 * Math.sin(time) + (hand ? 0.44 * wave : 0))
        const wing = b.nodes.get('Wing' + s)!
        wing.scale.setScalar(
          b.dead(wing.name)
            ? 0.15
            : 0.16 + 0.84 * (this.form ? smoothstep(3.5 - this.transition, 1, 2.9) : 0),
        )
        wing.rotation.z = s * (0.1 * Math.cos(time) + fall)
        for (let j = 0; j < 10; j++) {
          const plate = b.nodes.get('Lift' + s + ':' + j)!
          const angle = time * 0.57 + j * 0.41
          const broken = b.dead(plate.name)
          plate.visible = phase >= 3 && !broken
          plate.position.set(
            s * (20 + Math.sin(angle) * 3),
            13 + 6 * j + Math.sin(angle) * 1.2,
            18 + Math.cos(angle) * 2,
          )
          plate.rotation.y = angle * (id === 'ARMOR_STORM' ? 1 + wave * 0.1 : 1)
          plate.rotation.z = this.field.gravity.roll
        }
      }
      for (let j = 0; j < 6; j++) {
        const panel = b.nodes.get('Bridge' + j)!
        panel.visible = phase >= 6
        panel.position.x = Math.sin(time * 0.8 + j) * 1.8 + fall * (j % 2 ? -24 : 24)
        panel.position.y = 58 + 5 * j + Math.sin(time + j) * 0.64 - fall * j * 5
      }
    }
    for (const [j, d] of this.field.decks.entries()) d.step(dt, time, b, j)
    t.root.updateMatrixWorld(true)
    for (const part of t.parts) {
      part.motion.sample(part, dt, x?.active ? x.a.id : undefined)
      if (part.visible) part.surface.layers.enable(0)
      else part.surface.layers.disable(0)
    }
    for (const a of t.anchors) {
      if (a.titanId === 'field') continue
      a.refresh(dt)
      a.active = a.part.visible && a.world.y > 0.2
      if (a.terrain === 'INNER PASSAGE') {
        a.active = b.dead('Fortress') || b.dead('Node')
        if (a.active && a.local.y < 0 && this.ascend > 0.2) {
          const node = t.anchors.find((point) => point.owner === 'Node')!
          node.forward = a
          a.back = node
        }
      }
    }
    for (const [id, m] of b.sockets) {
      const active = b.layer(id)
      const color = b.dead(active)
        ? 0x151727
        : b.open(active)
          ? b.d.get(active).core
            ? b.light
            : 0xff9b22
          : 0x7752ce
      m.material.color.set(color)
      m.material.emissive.set(color).multiplyScalar((1 + 0.6 * Math.sin(time * 4)) * b.intro * (1 - fall))
      m.rotation.y = time * 0.6
    }
  }

  private attack(dt: number, i: Controls) {
    const b = this.b,
      { p, ai, hazards: z } = b,
      x = ai.action,
      id = x?.a.id ?? '',
      a = p.climb.current,
      f = this.field
    z.radius = 0
    this.dark = Math.max(0, this.dark - dt)
    this.legacy = ''
    if (!x) return
    const u = x.progress
    if (x.serial !== this.lastSerial) {
      this.lastSerial = x.serial
      z.center.copy(p.position)
      this.selectedArm = Number(a?.owner.match(/^(?:T|Organ|TentacleArmor)(\d)/)?.[1] ?? x.serial % 8)
      for (let j = 0; j < 8 && b.dead('Organ' + this.selectedArm); j++)
        this.selectedArm = (this.selectedArm + 1) % 8
    }
    if (x.done) {
      if (this.dodged !== x.serial && !x.hit) {
        this.avoided++
        if (id === 'CELESTIAL_LIGHTNING') z.lessons[7] = true
      }
      this.dodged = x.serial
      return
    }
    const k = lastPatterns.findIndex((row) => row[0] === id)
    if (k < 0) return
    this.legacy =
      inherited[id] ??
      (id === 'TITAN_LEGACY_BURST' ? ['IRON', 'MAGMA', 'FROST'][Math.min(2, Math.floor(u * 3))] : '')
    const radius = (z.radius = [
      6, 10, 13, 9, 12, 8, 9, 6, 4, 15, 8, 13, 12, 14, 16, 11, 17, 15, 5, 18, 17, 7, 11, 10, 6, 9, 11, 10, 4,
      6, 9, 8, 4, 6, 8, 9, 14, 7, 15, 12, 13, 10, 9, 8, 9, 12, 9, 16,
    ][k])
    if (!x.active) return
    const dist = p.position.distanceTo(z.center)
    const inside = dist < radius
    let danger = inside && u > 0.34 && u < 0.7
    const pulse = Math.sin(u * Math.PI)
    if (/ROAR|WAVE|STOMP|APOCALYPSE|JUDGEMENT/.test(id))
      danger = Math.abs(dist - u * radius) < 1.45 && u > 0.18 && (!b.divine || p.state !== 'JUMPING')
    if (/BEAM/.test(id)) {
      const origin = b.head.motion.position
      to.subVectors(z.center, origin)
      const t = clamp(v.subVectors(p.position, origin).dot(to) / Math.max(1, to.lengthSq()), 0, 1.15)
      danger =
        tmp.copy(origin).addScaledVector(to, t).distanceTo(p.position) < radius * 0.64 && u > 0.27 && u < 0.81
    }
    if (/SHAKE/.test(id))
      danger = !!a && (!b.ocean || /^(T\d|Organ|Tentacle)/.test(a.owner)) && !i.hold && u > 0.42
    if (id === 'TENTACLE_ENCLOSURE') danger = u > 0.32 && dist > 5 && inside && p.position.x < z.center.x + 6
    if (/TENTACLE_SLAM|SWEEP|RAMPAGE/.test(id) && b.ocean) {
      const arm = b.tendrils[this.selectedArm]
      danger ||= u > 0.31 && arm.some((part) => part.motion.position.distanceToSquared(p.position) < 13)
    }
    if (id === 'BLACK_WATER' && inside) this.dark = 3
    if (id === 'WHIRLPOOL' || id === 'ABYSS_VORTEX_MAXIMUM') f.vortex = id === 'WHIRLPOOL' ? 3 : 5
    if (id === 'ABYSS_DIVE' || id === 'LEVIATHAN_BREACH') danger = inside && !a && u > 0.5
    if (/DEEP_CURRENT|TAIL_CYCLONE|OCEAN_DEVASTATION|TIDAL_WAVE/.test(id)) {
      f.current.addScaledVector(
        v.set(id === 'TIDAL_WAVE' ? 0 : 1, id === 'DEEP_CURRENT' ? -1 : 1, 1),
        pulse * 7,
      )
      if (a && !i.hold) p.survival.balance = Math.max(0, p.survival.balance - dt * 6)
    }
    if (
      /OCEAN_COLLAPSE|TENTACLE_SLAM|CELESTIAL_COLLAPSE|DIMENSION_BREAK|END_OF_WORLD/.test(id) &&
      !x.struck
    ) {
      x.struck = true
      f.sink()
    }
    if (/METEOR|RAMPAGE/.test(id)) danger = inside && Math.sin(u * 19) > 0 && u > 0.13
    if (id === 'CORE_DEFENSE_MAXIMUM') danger = inside && u > 0.52
    if (inside) {
      if (id === 'ABYSS_VORTEX' || id === 'GRAVITY_PULL' || id === 'GRAVITY_REPULSE') {
        p.velocity.addScaledVector(
          v.subVectors(z.center, p.position).normalize(),
          (id === 'GRAVITY_REPULSE' ? -26 : 19) * dt,
        )
      }
      if (this.legacy === 'FROST') p.survival.environmentSpeed = i.hold ? 1 : 0.47
      if (this.legacy === 'STORM') p.velocity.x += dt * 14
      if (this.legacy === 'IRON' && p.hook.connected) p.hook.rope.load += dt * 0.8
      if (this.legacy === 'MAGMA' && a && !i.hold) p.survival.adjustGrip(-dt * 5)
    }
    if (danger && !x.hit && !(i.hold && p.climb.resting)) z.hit(i)
  }
  step(dt: number, i: Controls) {
    const b = this.b,
      { ai, p, h, hazards: z } = b,
      { field: f } = this,
      g = f.gravity,
      x = ai.action,
      a = p.climb.current
    const time = this.clock
    p.survival.environmentSpeed = 1
    if (b.ocean) f.water(dt, i, time)
    else {
      const prev = g.mode
      const cycle = h.phase < 3 ? (['NORMAL'] as Gravity[]) : sequence
      const index = Math.floor(time / 7) % cycle.length
      const next = cycle[(index + 1) % cycle.length]
      let mode = cycle[index]
      this.next =
        time % 7 > 5 && cycle.length > 1
          ? 'GRAVITY SHIFT INCOMING · ' + next + ' ' + (7 - (time % 7)).toFixed(1)
          : ''
      if (x?.active) {
        if (x.a.id === 'ABSOLUTE_GRAVITY')
          mode = x.progress < 0.35 ? 'REVERSE' : x.progress < 0.7 ? 'SIDE' : 'ZERO'
        else if (z.center.distanceToSquared(p.position) < 17 ** 2) mode = gravityMoves[x.a.id] ?? mode
      }
      if (this.drill === 5) mode = time < 1 ? 'REDUCED' : 'SIDE'
      if (f.support?.permanent || a?.titanId === 'field') mode = 'NORMAL'
      g.update(dt, p.position, time, mode, (key) => b.dead(key))
      if (prev !== g.mode) this.changes++
      if (a && g.mode !== 'NORMAL' && !i.hold && !a.rest)
        p.survival.balance = Math.max(0, p.survival.balance - 2 * dt * (1 - p.survival.stats.gravity / 100))
    }
    this.attack(dt, i)
    if (a && a.id !== this.lastHold) {
      this.transfers++
      this.lastHold = a.id
    }
    if (p.hook.anchor && p.hook.anchor.id !== this.lastHook) {
      this.hooks++
      this.lastHook = p.hook.anchor.id
    }
    const ok = z.lessons
    if (b.ocean) {
      ok[0] ||= f.depth > 2 && i.hold
      ok[1] ||= f.crossings >= 2 && !f.submerged
      ok[3] ||= p.hook.connected && f.submerged
      ok[4] ||= this.transfers >= 2 && !!a && /^T/.test(a.owner)
      ok[5] ||= f.flow === 'CROSS' && p.velocity.x < -1
      ok[6] ||= this.drill === 7 && Math.hypot(p.position.x - 42, p.position.z - 31) >= 16
      ok[7] ||= this.drill === 8 && !f.support && f.wet && time > 2
      ok[8] ||= b.d.get('Primary').durability < b.d.get('Primary').max
    } else {
      ok[0] ||= this.transfers >= 2
      ok[1] ||= g.mode === 'REDUCED' && p.height > 2
      ok[2] ||= g.mode === 'SIDE' && p.position.x > -8 && !!(i.y || i.x)
      ok[3] ||= g.mode === 'REVERSE' && p.height > 3
      ok[4] ||= p.hook.connected && g.mode === 'SIDE' && g.age > 0.4
      ok[5] ||= a?.route === 'D' && this.transfers >= 2
      ok[6] ||= this.form === 1 && !!a && this.transition <= 0
      ok[8] ||= a?.owner === 'Head' && a.local.y > 13 && b.open('Final')
      ok[9] ||= p.hook.anchor?.id === 'Haven20'
    }
    h.tally.mastery = Math.min(
      2,
      this.avoided * 0.22 +
        Math.min(1, this.transfers / 20) +
        (b.ocean && f.oxygen > 25 ? 0.4 : Math.min(0.5, this.changes * 0.07)),
    )
  }
  get summary() {
    const f = this.field
    return (
      '이동 ' +
      this.transfers +
      ' · 갈고리 ' +
      this.hooks +
      ' · 회피 ' +
      this.avoided +
      (this.b.ocean
        ? ' · 잔여 산소 ' + Math.ceil(f.oxygen) + ' · 입출수 ' + f.crossings
        : ' · 중력 전환 ' + this.changes + ' · 변형 ' + this.form)
    )
  }
  get hud() {
    const { b, field: f } = this,
      z = b.hazards,
      a = b.p.climb.current
    const warning =
      this.clock < z.until
        ? z.notice
        : f.decks.some((d) => d.sinking && d.sinking < 3)
          ? b.ocean
            ? 'STRUCTURE SINKING'
            : 'WORLD COLLAPSING'
          : this.next
    const pair = ['Port', 'Starboard']
      .map((id, i) => (i ? 'R ' : 'L ') + Math.ceil(b.d.get(id).durability))
      .join(' / ')
    if (b.ocean) {
      const v = f.oxygen
      const status =
        v <= 0
          ? 'OXYGEN FAILURE'
          : v <= 10
            ? 'CRITICAL OXYGEN · Space ↑'
            : v <= 25
              ? 'DANGER'
              : v <= 50
                ? 'LOW OXYGEN'
                : v <= 75
                  ? 'STABLE'
                  : 'NORMAL'
      return (
        '<b>OXYGEN ' +
        Math.ceil(v) +
        ' · ' +
        status +
        '</b><progress max="' +
        b.p.survival.stats.oxygen +
        '" value="' +
        Math.round(v) +
        '"></progress>' +
        Math.max(0, f.depth).toFixed(1) +
        ' m · 5 ×' +
        f.capsules +
        ' ' +
        (f.cooldown ? Math.ceil(f.cooldown) + 's' : '') +
        ' · ' +
        f.swim +
        '<br>' +
        b.tendrils.map((_, i) => (b.dead('Organ' + i) ? '×' : b.dead('Joint' + i) ? '◩' : '◆')).join(' ') +
        '　' +
        pair +
        '<br>' +
        (warning || (f.supply ? 'AIR SUPPLY AVAILABLE' : f.flow || a?.terrain || '해류')) +
        ' ' +
        (f.current.x > 0 ? '→' : '←') +
        f.current.length().toFixed(1)
      )
    }
    const g = f.gravity,
      y = b.p.height
    return (
      '<b>' +
      forms[this.form] +
      ' · ' +
      (this.form === 2
        ? 'ASCENDED DIMENSION'
        : y > 160
          ? 'CELESTIAL CROWN'
          : y > 122
            ? 'DIVINE CHEST'
            : y > 76
              ? 'CENTRAL FORTRESS'
              : y > 30
                ? 'LOWER TITAN'
                : 'FOUNDATION') +
      '</b><br>' +
      g.mode +
      ' ' +
      (g.vector.x > 5 ? '→' : g.vector.y > 0 ? '↑' : '↓') +
      ' ' +
      (g.vector.length() / 22).toFixed(2) +
      'g · ' +
      Math.round(y) +
      'm · ' +
      pair +
      '<br>' +
      (warning || (this.legacy && this.legacy + ' LEGACY · ' + b.ai.action?.a.hint) || stages[this.stage])
    )
  }

  reach(phase: number) {
    const b = this.b
    const targets = b.divine
      ? order.slice(0, [0, 0, 1, 3, 5, 6, 8, 11][phase])
      : ['Port', 'Starboard', 'Chest', 'Primary', 'Head', 'Final'].slice(0, [0, 0, 1, 2, 4, 6][phase])
    for (const id of targets) if (!b.dead(id)) b.h.c.destruction.reduce(id)
    b.h.resolve(1 / 120)
  }
  train(n: number, view: CameraController) {
    const b = this.b,
      { p, t } = b,
      f = this.field,
      g = f.gravity
    this.drill = n
    let a, aim
    if (b.ocean) {
      f.support = undefined
      p.position.set(0, 99.8, 54)
      if (n === 2 || n === 3) p.position.y = 94
      if (n === 3) f.oxygen = 27
      if (n === 4) {
        p.position.set(0, 69, 85)
        aim = f.decks[5].anchor
      }
      if (n === 5) a = this.entry()
      if (n === 6) p.position.set(0, 85, 38)
      if (n === 7) p.position.set(43, 82, 31)
      if (n === 8) {
        const d = f.decks[1]
        f.support = d
        p.position.copy(d.group.position).y += 0.9
        f.sink(1)
      }
      if (n === 9) {
        this.reach(3)
        b.h.c.destruction.reduce('Chest')
        a = t.anchors.find((k) => k.owner === 'Chest')
      }
    } else {
      if (n === 1) a = this.entry()
      if (n >= 2 && n <= 4) {
        g.override = (['REDUCED', 'SIDE', 'REVERSE'] as const)[n - 2]
        g.update(1, p.position, 0, g.override, () => false)
      }
      if (n === 5) aim = this.entry()
      if (n === 6) this.reach(3)
      if (n === 7) this.reach(4)
      if (n === 8) {
        this.reach(4)
        b.ai.force('CELESTIAL_LIGHTNING')
      }
      if (n >= 9) {
        this.reach(6)
        b.h.c.destruction.reduce('Head')
        b.h.c.destruction.reduce('Seal')
        this.form = 2
        this.transition = 0
        this.ascend = 1
      }
      this.pose(0)
      if (n === 6) a = t.anchors.find((k) => k.owner === 'Lift-1:0')
      if (n === 7) a = t.anchors.find((k) => k.owner === 'Legacy')
      if (n === 9) a = t.anchors.find((k) => k.owner === 'Bridge5')
      if (n === 10) {
        t.fall = 0.15
        g.override = 'ZERO'
        g.update(1, p.position, 0, 'ZERO', () => false)
        p.position.set(0, 196, 46)
        aim = f.decks[20].anchor
      }
    }
    if (a) p.climb.attach(a, p.position.copy(a.world).addScaledVector(a.normal, 0.53))
    view.reset(p)
    if (aim) view.track(p, aim.world)
  }
  dispose() {
    for (const d of this.field.decks) d.dispose()
    this.b.p.field = undefined
  }
}
