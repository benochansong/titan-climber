import * as T from 'three'
import type { BossEncounterSystem } from './BossEncounter'
import type { AttackId } from './TitanAIConfig'
import type { Controls } from './InputManager'
import { CreatureRig } from './CreatureRig'
import { FinalEncounter } from './FinalEncounter'
import { lastPatterns, beastPatterns } from './BossPatterns'
import { organs } from './BossConfig'
import { CreatureHazards } from './CreatureHazards'
import { CreatureArena } from './CreatureArena'
const attacks = new Map<string, (typeof beastPatterns)[number][7] | 'ocean' | 'divine'>(
  [...beastPatterns, ...lastPatterns].map((row) => [row[0], row[7]]),
)
const { smoothstep, clamp } = T.MathUtils

const target = new T.Vector3()
export class Creature extends CreatureRig {
  readonly ai
  readonly p
  readonly hazards
  end?: FinalEncounter
  arena?: CreatureArena
  speed = 0
  altitude = 0
  landed = false
  landing = 0
  private fallFrom = 0
  private gaitTime = 0
  private turn = 0
  private sink = 0
  private choice = 0
  private inheritance = 0
  private evacuate = 0
  private initialRadius

  wingScale = 1
  heightOverride = 0
  speedOverride = -1
  jointScale = 1
  tailScale = 1
  intro = 1
  constructor(
    readonly h: BossEncounterSystem,
    scene?: T.Scene,
  ) {
    super(h.c.damage)
    this.t.creature = this
    this.ai = h.c.ai
    this.p = h.c.p
    this.initialRadius = this.d.collision.radius
    this.d.collision.radius = this.ocean ? 250 : this.divine ? 400 : this.dragon ? 200 : this.ice ? 160 : 210
    this.hazards = new CreatureHazards(this)
    this.altitude = this.dragon ? 25 : this.base
    if (this.ocean || this.divine) this.end = new FinalEncounter(this)
    if (scene) this.arena = new CreatureArena(this, scene)
  }
  spawn() {
    this.p.position.set(this.dragon ? 4 : 0, 0.9, this.dragon ? 39 : this.ice ? 34 : 32)
    this.end?.spawn()
    for (const o of this.ai.terrain.objects) {
      o.group.visible = false
      o.mesh.layers.disable(0)
    }
  }
  entry() {
    if (this.end) return this.end.entry()
    return this.t.anchors.find((a) =>
      this.dragon
        ? a.owner === 'TailArmor'
        : this.ice
          ? a.route === 'B' && a.owner === 'Back' && a.local.y < 0
          : a.owner === 'Leg3 Knee',
    )
  }
  dead(id: string) {
    return !!this.d.zones.get(id)?.detached
  }
  get lost() {
    return +this.dead('Port') + +this.dead('Starboard')
  }
  get legsLost() {
    let count = 0
    for (const a of this.legs) if (this.dead(a.hip.name)) count++
    return count
  }
  get mobility() {
    const k = this.legsLost
    return this.mech
      ? k >= 7
        ? 0
        : k >= 5
          ? 0.23
          : k >= 3
            ? 0.52
            : k
              ? 0.77
              : 1
      : Math.max(0.25, 1 - k * 0.19)
  }
  get shape() {
    return attacks.get(this.ai.action?.a.id ?? '')
  }
  open(id: string): boolean {
    if (!this.d.zones.has(id)) return false
    if (this.end) return this.end.open(id)
    if (id === 'Chest') return this.lost === 2 && (!this.dragon || this.landed)
    if (id === 'Primary') return this.open('Chest') && this.dead('Chest')
    if (id === 'Head') return this.dead('Primary')
    if (id === 'Final') return this.dead('Head') && this.dead('Primary')
    if (this.dragon && organs.includes(id)) return this.dead('WingArmor' + organs.indexOf(id))
    if (id === 'TailOrgan') return this.dead('TailArmor')
    return true
  }
  layer(id: string) {
    if (!this.dead(id)) return id
    if (this.end) return this.end.layer(id)
    return (
      (
        {
          Chest: 'Primary',
          Head: 'Final',
          WingArmor0: 'Port',
          WingArmor1: 'Starboard',
          TailArmor: 'TailOrgan',
        } as Record<string, string>
      )[id] ?? id
    )
  }
  broken(id: string) {
    const part = this.nodes.get(id)
    if (this.ice && part && this.d.get(id).armor) this.hazards.shatter(part.motion.position)
    if (part) {
      const m = new T.MeshStandardMaterial({ color: this.ice ? 0x425972 : 0x392f37, flatShading: true })
      part.surface.material = m
      part.userData.spent = m
      if (/^Leg\d$/.test(id)) {
        for (const a of this.t.anchors)
          if (a.owner.startsWith(id)) {
            a.damage = 2
            a.connectable = false
          }
        const p = this.p
        if (p.hook.anchor?.owner.startsWith(id)) p.hook.release(false, true)
      }
    }
    if (this.end) return this.end.broken(id)
    if (id === 'Back')
      for (const a of this.t.anchors)
        if (a.owner === 'Back') {
          a.terrain = this.ice ? 'EXPOSED ROCK' : 'EXPOSED FRAME'
          a.traction = 1.15
          a.connectable = true
        }
    if (this.dragon && organs.includes(id)) {
      const index = organs.indexOf(id)
      if (index === this.hazards.side && ['wing', 'wingShake'].includes(this.shape ?? '')) this.ai.stagger(1)
    }
    if (this.dragon && this.lost === 2 && !this.landing) {
      this.landing = 0.001
      this.fallFrom = this.altitude
      this.ai.stagger(5)
    }
    this.hazards.notice = id.startsWith('Leg')
      ? 'LEG DISABLED'
      : id.includes('Pincer')
        ? 'PINCER DESTROYED'
        : id.startsWith('Tail')
          ? 'TAIL DAMAGED'
          : organs.includes(id)
            ? this.dragon
              ? 'WING DAMAGED'
              : this.ice
                ? 'CRYSTAL DESTROYED'
                : 'TRANSMISSION OFFLINE'
            : ''
    this.hazards.until = this.h.time + 2
  }
  allowed(id: AttackId) {
    const shape = attacks.get(id)
    if (!shape || !this.h.boss.phases.some((p) => p.attacks.includes(id))) return false
    if (this.end) return this.end.allowed(id)
    if (this.dragon) {
      if (['wing', 'wingShake', 'gust', 'vortex', 'dive'].includes(shape) || id === 'AERIAL_ROLL')
        return !this.lost || (this.lost === 1 && !['vortex', 'dive', 'roll'].includes(shape))
      if (shape === 'claw') return this.legsLost < 4
      if (id === 'THUNDER_SCALE' && this.dead('Primary')) return false
    }
    if (this.ice && shape === 'horn') return !this.dead('L Horn') || !this.dead('R Horn')
    if (this.mech) {
      const pincers = +this.dead('L Pincer') + +this.dead('R Pincer')
      if (shape === 'both') return !pincers
      if (shape === 'pinch') return pincers < 2
      if (shape === 'shots') return !this.dead('Stinger')
      if (shape === 'burrow') return this.legsLost < 3
      if (shape === 'leg' || shape === 'stomp') return this.legsLost < 7
    }
    if (shape === 'charge') return this.mobility > 0.3
    if (shape === 'tail' || shape === 'tailShake')
      return !this.dead('TailOrgan') && this.tail.filter((p) => this.dead(p.name)).length < 4
    return true
  }
  choose() {
    const ai = this.ai,
      att = this.h.config?.attacks
    if (
      !att?.length ||
      this.p.position.distanceToSquared(this.body.motion.position) > (this.divine ? 245 : 115) ** 2
    )
      return
    if (this.divine && this.h.phase === 4) {
      const legacy = [
        'DIVINE_SHAKE',
        'MAGNETIC_OVERLOAD',
        'INFERNO_FIELD',
        'CELESTIAL_LIGHTNING',
        'ETERNAL_FROST',
        'ARMOR_STORM',
        'ABYSS_VORTEX',
      ] as const
      const power = legacy[this.inheritance % 7]
      if ((ai.selector.cooldown.get(power) ?? 0) <= ai.time && ai.force(power)) {
        this.inheritance++
        return
      }
    }
    const a = this.p.climb.current
    let best = -Infinity,
      id: AttackId | undefined
    for (let j = 0; j < att.length; j++) {
      const k = att[j],
        shape = attacks.get(k)!
      if (!this.allowed(k) || (ai.selector.cooldown.get(k) ?? 0) > ai.time) continue
      let score = (j * 13 + this.choice * 7) % att.length
      if (a && ['roll', 'core', 'scales'].includes(shape)) score += 2
      if (
        (a?.owner.startsWith('Wing') && shape === 'wingShake') ||
        (a?.owner.startsWith('Tail') && shape === 'tailShake') ||
        (this.p.hook.connected && shape === 'gust')
      )
        score += 8
      if (this.mech && this.legsLost >= 5 && ['tail', 'pinch', 'shots'].includes(shape)) score += 6
      if (a && ['ground', 'stomp', 'burrow'].includes(shape)) score -= 5
      if (!a && ['shots', 'bolt', 'ground'].includes(shape)) score += 3
      if (ai.selector.recent.includes(k)) score -= 13
      if (score > best) {
        best = score
        id = k
      }
    }
    if (id && ai.force(id)) this.choice++
  }
  pose(dt: number) {
    if (this.end) return this.end.pose(dt)
    const { ai, t, body, dragon, ice, mech } = this,
      x = ai.action,
      f = this.shape,
      time = ai.time,
      fall = t.fall
    const u = x?.progress ?? 0,
      pulse = Math.sin(u * Math.PI),
      strain = (x?.windup ?? 0) * (1 - (x?.recover ?? 0)),
      swing = Math.sin(u * 6.283) * pulse,
      shake = Math.sin(u * 25) * pulse
    const airborne = dragon && !this.landed
    if (airborne) {
      const flight = smoothstep(time, 0, 4)
      if (this.landing) {
        this.landing += dt
        this.altitude = T.MathUtils.lerp(this.fallFrom, this.base, smoothstep(this.landing, 1.2, 4.8))
        if (this.landing >= 4.8) {
          this.landed = true
          this.hazards.impact = true
        }
      } else {
        const height = this.heightOverride || 25 + (this.lost ? 5 : 22) * (1 - Math.cos(time * 0.18))
        this.altitude += clamp(height - this.altitude, -6 * dt, 6 * dt)
      }
      const speed =
        this.speedOverride >= 0
          ? this.speedOverride
          : f === 'dive'
            ? 15 + 20 * pulse
            : f === 'vortex'
              ? 15 + 10 * pulse
              : 15
      this.speed = flight * speed * (this.lost === 1 ? 0.64 : 1) * (1 - smoothstep(this.landing, 0, 3.8))
      this.turn += (this.speed * dt) / 48
      ai.position.set(48 * (Math.cos(this.turn) - 1), 0, -48 * Math.sin(this.turn))
      ai.yaw = this.turn
    } else {
      this.speed =
        (ice ? 2.3 : 3.2) *
        this.mobility *
        (1 - smoothstep(fall, 0, 0.6)) *
        (1 + 6 * (f === 'charge' ? pulse : 0))
      ai.yaw += this.speed * dt * 0.025
      ai.position.x += -Math.sin(ai.yaw) * this.speed * dt
      ai.position.z += -Math.cos(ai.yaw) * this.speed * dt
      if (mech && this.mobility && time > 10 && f !== 'charge' && f !== 'burrow') {
        const shift = Math.sin((time - 10) * 0.21) * 1.4
        ai.position.x += (Math.sin(ai.yaw) - Math.sin(ai.yaw + shift)) * this.speed * dt
        ai.position.z += (Math.cos(ai.yaw) - Math.cos(ai.yaw + shift)) * this.speed * dt
        ai.position.clampLength(0, 135)
      }
      const goal = this.base - (mech ? Math.min(5, this.legsLost * 0.85) : this.legsLost * 0.68)
      this.altitude += clamp(goal - this.altitude, -dt * 2, dt * 2)
    }
    const sink = f === 'burrow' ? smoothstep(u, 0, 0.32) * (1 - smoothstep(u, 0.55, 0.92)) : 0
    if (sink > 0 && !this.sink) {
      this.evacuate = 3.8
      const p = this.p
      if (p.hook.anchor?.titanId === this.d.boss.id) p.hook.release(false, true)
      if (p.climb.active && p.climb.current?.titanId !== 'field') {
        p.climb.detach()
        p.survival.release()
        p.velocity.set(6, 5, 1)
        p.fsm.enter('DETACHING')
      }
    }
    if (sink > 0.98 && x) {
      target.copy(x.aim).setY(0).clampLength(0, 105)
      ai.position.lerpVectors(x.origin, target, smoothstep(u, 0.33, 0.54))
    }
    if (this.evacuate > 0) {
      this.evacuate -= dt
      if (this.p.fsm.airborne) this.p.velocity.y = Math.max(-10, this.p.velocity.y)
    }
    this.sink = sink
    const air = airborne ? smoothstep(this.altitude, this.base, 22) : 0
    const yaw = ai.yaw + (f === 'roll' && !dragon ? swing * 1.24 : 0)
    t.root.position.copy(ai.position)
    t.root.rotation.y = yaw
    const tilt = this.legs.reduce((sum, l) => sum + (this.dead(l.hip.name) ? l.side : 0), 0)
    const dip = f === 'dive' ? Math.min(18, this.altitude - 10) * pulse : 0
    body.position.y =
      this.altitude -
      dip -
      (1 - this.intro) * (dragon ? 15 : ice ? 9 : 33) -
      sink * 64 +
      Math.sin(time * 2) * 0.27 -
      fall * this.base * 0.75
    body.rotation.set(
      (f === 'dive' ? -0.42 * swing : 0.038 * Math.sin(time * 1.3)) + (f === 'air' ? -0.21 * strain : 0),
      ai.recoil,
      fall * (ice ? 1.27 : 0.47) +
        air *
          ((this.dead('TailOrgan') ? 0.13 : 0.075) * Math.sin(time * 1.56) +
            (this.dead('Port') ? 0.14 : this.dead('Starboard') ? -0.14 : 0)) -
        0.038 * tilt +
        (f === 'roll' ? (air > 0 ? 6.2831853 * smoothstep(u, 0, 1) : 0.28 * shake) : 0) +
        0.22 * (f === 'vortex' ? swing : 0),
    )
    this.gaitTime += dt * this.jointScale * this.mobility * (1 + 3 * (f === 'charge' ? pulse : 0))
    this.gait(this.gaitTime, this.mobility, ['stomp', 'leg', 'claw'].includes(f ?? '') ? pulse * 2 : 0, air)
    this.neck.rotation.x =
      0.08 * Math.sin(time * 1.1) + (f === 'cone' ? -0.42 * strain + 0.64 * pulse : 0) - fall * 0.55
    this.head.rotation.y = f === 'horn' ? 1.35 * swing : 0.13 * Math.sin(time * 0.83)
    this.head.rotation.x = (f === 'air' || f === 'cone' ? -0.45 * strain : 0) - 0.23 * fall
    for (const [j, chain] of this.wings.entries()) {
      const s = j ? 1 : -1
      for (const [k, b] of chain.entries()) {
        const flap = Math.sin(time * 2.6 - k * 0.47) * (k ? 0.26 : 0.48)
        b.rotation.z =
          s *
          (this.dead(organs[j])
            ? -0.14
            : air * (0.18 + flap * this.wingScale) +
              (f === 'gust' ? 0.6 * swing : f === 'wingShake' ? 0.28 * shake : 0))
        b.rotation.y = s * (0.1 + fall * 0.22)
      }
    }
    for (const [j, b] of this.tail.entries()) {
      const weak = this.dead(b.name) ? 0.15 : 1
      b.rotation.y =
        weak *
        this.tailScale *
        (0.094 * Math.sin(time * 1.7 - j * 0.63) +
          (f === 'tail' ? 0.37 * swing : f === 'tailShake' ? 0.18 * shake : 0))
      b.rotation.y = clamp(b.rotation.y, -b.userData.rig.maxAngle, b.userData.rig.maxAngle)
      b.rotation.x =
        (mech ? (j === 0 ? -0.46 : -0.37) : 0.02) +
        weak * (0.051 * Math.cos(time * 1.2 - j * 0.65) + (f === 'tail' ? -0.23 * pulse : 0)) +
        0.28 * fall
    }
    for (const [j, b] of this.claws.entries()) {
      const active = (f === 'both' || (f === 'pinch' && this.hazards.side === j)) && !this.dead(b.name)
      b.rotation.y = (j ? 1 : -1) * (0.07 * Math.sin(time * 2) + (active ? pulse * 0.81 - 0.23 * strain : 0))
      b.rotation.x = this.dead(b.name) ? -0.46 : active ? -0.57 * pulse : 0.12 * Math.cos(time * 1.3)
      for (const k of [-1, 1])
        this.nodes.get(b.name + ' Jaw' + k)!.rotation.y =
          k * (active ? -0.36 * strain + 0.91 * pulse : 0.1 * Math.sin(time * 1.9))
    }
    t.root.updateMatrixWorld(true)
    for (const part of t.parts) {
      part.motion.sample(part, dt, x?.active ? x.a.id : undefined)
      if (sink > 0.01) part.surface.layers.disable(0)
      else part.surface.layers.enable(0)
    }
    for (const a of t.anchors) {
      a.refresh(dt)
      if (a.titanId === this.d.boss.id) {
        a.active = sink <= 0.01 && a.world.y > 0.2
        if (this.rail.includes(a)) {
          a.active &&= this.dead('Back') || (mech && this.legsLost >= 3)
          for (const m of a.markers) m.visible = a.active
        }
        if (mech && a.owner.startsWith('Tail')) a.canJump = Math.abs(a.part.rotation.y) < 0.26
      }
    }
    for (const [id, m] of this.sockets) {
      const active = this.layer(id),
        z = this.d.get(active)
      const c = z.detached ? 0x182334 : !this.open(active) ? 0x667390 : z.core ? this.light : 0xffb02b
      const charged = dragon && this.hazards.lightning === 'WARNING' && !z.detached
      m.material.color.set(c)
      m.material.emissive
        .set(charged ? 0xb2eeff : c)
        .multiplyScalar(
          z.detached ? 0 : charged ? 1 + 0.8 * Math.sin(time * 25) : 0.45 + 0.24 * Math.sin(time * 4),
        )
      m.rotation.y = time * 0.4
    }
  }
  step(dt: number, i: Controls) {
    if (this.end) this.end.step(dt, i)
    else this.hazards.step(dt, i)
  }
  dispose() {
    this.end?.dispose()
    this.arena?.dispose()
    this.d.collision.radius = this.initialRadius
    this.p.survival.environmentSpeed = 1
    this.p.hook.aim.visibility = 1
    for (const p of this.t.parts) p.userData.spent?.dispose()
    this.ai.terrain.reset()
    super.dispose()
  }
}
