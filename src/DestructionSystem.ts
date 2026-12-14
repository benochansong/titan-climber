import { Vector3 } from 'three'
import { Debris } from './Debris'
import { FractureRoutes } from './FractureRoutes'
import { stages, chains, gates, scanner, type Zone } from './Structure'
import type { PartDamage } from './PartDamage'
import type { TitanAIController } from './TitanAIController'
import { TitanFunction } from './TitanFunction'

const awards: Record<string, number> = {
  Ankle: 200,
  Knee: 350,
  Elbow: 350,
  Joint: 350,
  Shoulder: 400,
  Secondary: 600,
  Primary: 1200,
  Final: 2000,
}
const names = [
  'PART_HIT',
  'PART_DAMAGED',
  'PART_CRACKED',
  'PART_CRITICAL',
  'ARMOR_CRACKED',
  'ARMOR_DESTROYED',
  'ARMOR_DETACHED',
  'PART_DESTROYED',
  'JOINT_DISABLED',
  'TITAN_STAGGER',
  'TITAN_KNEEL',
  'CLIMB_ANCHOR_DISABLED',
  'CLIMB_ANCHOR_CREATED',
  'CLIMB_ROUTE_CHANGED',
  'GRAPPLE_ANCHOR_DESTROYED',
  'DEBRIS_CREATED',
  'WEAKPOINT_DETECTED',
  'WEAKPOINT_EXPOSED',
  'CORE_DESTROYED',
  'PRIMARY_CORE_DESTROYED',
  'FINAL_CORE_UNLOCKED',
  'FINAL_CORE_DESTROYED',
  'DESTRUCTION_CHAIN',
  'BOSS_DEFEAT_READY',
  'PHASE_CANDIDATE',
  'COLLAPSE_RESCUE',
] as const
type Name = (typeof names)[number]
type Cause = {
  serial: number
  point: Vector3
  direction: Vector3
  weapon: string
  impulse: number
  momentum: number
}
export type DestructionEvent = {
  type: `ON_${Name}`
  id: number
  attackId: number
  titanId: string
  partId: string
  stage: string
  previous: string
  point: Vector3
  direction: Vector3
  damage: number
  weapon: string
  debris?: { mass: number; large: boolean }
  climbs: string[]
  hooks: string[]
  changed: string[]
  phase: number
  contact: string
  momentum: number
}
const v = new Vector3()
export class DestructionSystem {
  readonly routes: FractureRoutes
  readonly debris: Debris
  readonly log: DestructionEvent[] = []
  readonly complete = new Set<string>()
  private pending = new Map<Zone, Cause>()
  private listeners = new Set<(e: DestructionEvent) => void>()
  private serial = 0
  private rescue?: Zone
  private rescueTime = 0
  scanTime = 0
  cooldown = 0
  slow = 0
  phase = 1
  score = 0
  notice = ''
  noticeTime = 0
  get ready() {
    return this.phase === this.d.boss.phases.length
  }
  get player() {
    return this.ai.player
  }
  constructor(
    readonly ai: TitanAIController,
    readonly d: PartDamage,
  ) {
    this.routes = new FractureRoutes(d)
    this.debris = new Debris(ai, d.zones.values())
    d.onHit = (z, h, prev, impact) => {
      z.lastPoint.copy(impact.local)
      this.hit(z, h, prev)
    }
    this.player.survival.events.subscribe((e) => {
      if (e === 'ON_RESCUE_SUCCESS' && this.rescue && this.rescueTime > 0) {
        this.award(300, 'COLLAPSE RESCUE')
        this.emit('COLLAPSE_RESCUE', this.rescue)
        this.rescue = undefined
      }
    })
    this.reset()
  }
  reset() {
    this.d.reset(this.ai.level)
    this.debris.reset()
    this.log.length = 0
    this.complete.clear()
    this.pending.clear()
    this.rescue = undefined
    this.cooldown = this.scanTime = this.slow = this.score = this.noticeTime = 0
    this.notice = ''
    this.phase = 1
    this.ai.selector.body = new TitanFunction()
    this.player.survival.score.destruction = 0
    for (const z of this.d.zones.values()) this.routes.refresh(z)
  }
  subscribe(fn: (e: DestructionEvent) => void) {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }
  private emit(
    name: Name,
    z: Zone,
    h?: Cause,
    prev = z.level,
    level = z.level,
    contact = '',
    changed: string[] = [],
  ) {
    const f = this.debris.pool.get(z.id)
    const e: DestructionEvent = {
      type: `ON_${name}`,
      id: ++this.serial,
      attackId: h?.serial ?? 0,
      titanId: z.titanId,
      partId: z.id,
      stage: stages[level],
      previous: stages[prev],
      phase: this.phase,
      contact,
      changed,
      point: h?.point.clone() ?? z.center.clone().applyMatrix4(z.part.matrixWorld),
      direction: h?.direction.clone() ?? new Vector3(),
      damage: h?.impulse ?? 0,
      weapon: h?.weapon ?? '',
      momentum: h?.momentum ?? 1,
      debris: f?.active ? { mass: f.mass, large: f.large } : undefined,
      climbs: z.anchors.concat(z.replacements).map((a) => a.id),
      hooks: z.anchors.map((a) => a.id),
    }
    if (this.log.length >= 128) this.log.shift()
    this.log.push(e)
    for (const fn of this.listeners) fn(e)
  }
  private award(points: number, label: string) {
    this.score += points
    this.player.survival.score.destruction = this.score
    this.notice = label
    this.noticeTime = 2.1
  }
  status(id: string) {
    const z = this.d.get(id)
    if (z.level === 4) return 'DESTROYED'
    if (this.d.open(id)) {
      if (z.level === 3) return 'CRITICAL'
      return this.ai.combat.exposed ? 'VULNERABLE' : 'EXPOSED'
    }
    if (id === 'Final' && !this.d.get('Primary').detached) return 'SHIELDED'
    if (!this.d.titan.creature && gates[id]?.some((k) => this.d.get(k).detached)) return 'PARTIALLY_EXPOSED'
    if (z.discovered) return this.scanTime > scanner.duration - 0.6 ? 'DETECTED' : 'ARMORED'
    return 'HIDDEN'
  }
  scan() {
    const s = this.player.survival
    if (this.cooldown > 0 || !s.health.value || !s.spendEnergy(s.gear.energyCost(scanner.cost))) return false
    this.cooldown = scanner.cooldown
    this.scanTime = scanner.duration
    s.gearDelay = Math.max(s.gearDelay, 0.6)
    return true
  }
  inRange(z: Zone) {
    return (
      v.copy(z.center).applyMatrix4(z.part.matrixWorld).distanceToSquared(this.player.position) <=
      (scanner.range * (this.player.survival.gear.has('m10') ? 1.25 : 1)) ** 2
    )
  }
  private available() {
    return this.ai.selector.pool
      .filter((a) => !this.d.titan.creature || this.d.titan.creature.allowed(a.id))
      .flatMap((a) =>
        [-1, 1].filter((s) => this.ai.body.allowed(a.id, s)).map((s) => (s === 1 ? 'R ' : 'L ') + a.id),
      )
  }
  snapshot(includeActions = true) {
    let hp = 0,
      max = 0,
      armor = 0,
      outer = 0
    const broken: string[] = [],
      joints: string[] = []
    for (const z of this.d.zones.values()) {
      const w = z.core ? 2 : z.joint ? 1.35 : 1
      hp += w * z.durability
      max += w * z.max
      if (z.armor) {
        armor += z.durability
        outer += z.max
        if (z.detached) broken.push(z.id)
      }
      if (z.joint && !z.durability) joints.push(z.id)
    }
    const available = includeActions ? this.available() : []
    const mandatory = this.d.boss.goals
    return {
      integrity: hp / max,
      armor: armor / outer,
      broken,
      joints,
      available,
      posture: this.ai.body.posture,
      primary: this.status('Primary'),
      secondary: this.d.zones.has('Secondary') ? this.status('Secondary') : 'HIDDEN',
      shield: !this.d.get('Primary').detached,
      final: this.status('Final'),
      progress: 1 - mandatory.reduce((a, id) => a + this.d.get(id).fraction, 0) / mandatory.length,
      score: this.score,
      alive: this.player.health.value > 0,
      phase: this.phase,
      ready: this.ready,
    }
  }
  private hit(z: Zone, h: Cause, prev: number) {
    this.emit('PART_HIT', z, h, prev)
    if (prev === z.level) return
    for (let n = prev + 1; n <= z.level; n++) {
      this.emit(
        (['PART_CRACKED', 'PART_DAMAGED', 'PART_CRITICAL', 'PART_DESTROYED'] as const)[n - 1],
        z,
        h,
        (n - 1) as Zone['level'],
        n as Zone['level'],
      )
      if (n === 1 && z.plate) {
        this.award(50, 'ARMOR CRACKED')
        this.emit('ARMOR_CRACKED', z, h, 0, 1)
      }
      if (n === 2) this.award(0, 'PART DAMAGED')
      if (n === 3) this.award(0, z.plate ? 'ARMOR COLLAPSING' : 'CRITICAL')
    }
    this.routes.refresh(z)
    const before = this.available()
    this.ai.body.update(this.d, this.ai.time)
    const after = this.available(),
      changed = before.filter((k) => !after.includes(k))
    const x = this.ai.action
    if (z.level < 4) {
      if (x && !x.done && !this.ai.body.allowed(x.a.id, x.choice.side)) this.ai.stagger(1)
      return
    }
    const heavy = z.type === 'Knee' || z.id === 'Primary'
    if (
      heavy ||
      (x && !x.done && (!this.ai.body.allowed(x.a.id, x.choice.side) || x.choice.joint === z.id))
    ) {
      this.ai.stagger(((heavy ? 2.7 : 1.1) * this.d.rules.warning) / 1.65)
      this.emit('TITAN_STAGGER', z, h, prev, 4, '', changed)
    }
    this.award(
      awards[z.type] ?? 150,
      z.joint ? 'JOINT BREAKER' : z.core ? 'CORE BREAKER' : z.plate ? 'ARMOR BREAK' : 'STRUCTURAL COLLAPSE',
    )
    if (h.momentum >= 1.5) this.award(250, 'MOMENTUM BREAK')
    if (z.joint) this.emit('JOINT_DISABLED', z, h, prev, 4, '', changed)
    if (z.type === 'Knee') {
      this.award(0, 'TITAN CRIPPLER')
      this.emit('TITAN_KNEEL', z, h)
    }
    if (z.plate) {
      z.delay = this.d.rules.warning
      this.pending.set(z, h)
      this.emit('ARMOR_DESTROYED', z, h, prev, 4, '', changed)
    } else this.finish(z, h)
  }
  private finish(z: Zone, h: Cause) {
    z.detach()
    this.d.titan.creature?.broken(z.id)
    const contact = this.routes.collapse(z, this.player)
    if (contact === 'FALL' || contact === 'ROPE') {
      this.rescue = z
      this.rescueTime = 4
    }
    const before = this.available()
    this.ai.body.update(this.d, this.ai.time)
    const after = this.available(),
      changed = before.filter((k) => !after.includes(k))
    if (z.plate) {
      const f = this.debris.spawn(z, h.direction, h.impulse)
      this.emit('ARMOR_DETACHED', z, h, 4, 4, contact, changed)
      if (f) this.emit('DEBRIS_CREATED', z, h)
      this.award(0, 'ARMOR DESTROYED')
    }
    if (z.anchors.length) {
      this.emit('CLIMB_ANCHOR_DISABLED', z, h)
      this.emit('GRAPPLE_ANCHOR_DESTROYED', z, h, 4, 4, contact)
      this.emit('CLIMB_ANCHOR_CREATED', z, h)
      this.emit('CLIMB_ROUTE_CHANGED', z, h)
      this.award(0, contact === 'ROPE' ? 'GRAPPLE POINT LOST' : 'NEW CLIMB ROUTE')
    }
    if (z.core) this.emit('CORE_DESTROYED', z, h)
    if (z.id === 'Primary') {
      this.slow = 0.48
      this.emit('PRIMARY_CORE_DESTROYED', z, h)
      this.award(0, 'PRIMARY CORE DESTROYED')
    }
    for (const [id, parents] of Object.entries(gates)) {
      if (!this.d.zones.has(id)) continue
      if (this.d.boss.model !== 'stone' && id === 'Primary' && z.id !== 'Chest') continue
      if (!parents.includes(z.id) || !this.d.open(id)) continue
      const child = this.d.get(id)
      child.discovered = true
      this.emit('WEAKPOINT_EXPOSED', child, h)
      if (id === 'Primary') this.award(700, 'CORE EXPOSED')
      if (id === 'Final') {
        this.emit('FINAL_CORE_UNLOCKED', child, h)
        this.award(0, 'FINAL CORE UNLOCKED')
      }
    }
    for (const [key, parts] of Object.entries(chains)) {
      const ids = parts.map((k) => (this.d.zones.has(k) ? k : z.id.slice(0, 2) + k))
      const tag = key + (key === 'A' || key === 'B' ? z.id[0] : '')
      if (!ids.includes(z.id) || this.complete.has(tag) || !ids.every((k) => this.d.zones.get(k)?.detached))
        continue
      this.complete.add(tag)
      this.emit('DESTRUCTION_CHAIN', z, h)
      if (key !== 'D') this.award(0, this.complete.size >= 4 ? 'DESTRUCTION MASTER' : 'CHAIN DESTRUCTION')
    }
    const phase =
      this.d.boss.model !== 'stone'
        ? this.d.boss.phases.reduce((n, p, i) => (p.enter(this.d) ? i + 1 : n), 1)
        : this.d.get('Final').detached
          ? 5
          : this.d.open('Final')
            ? 4
            : this.d.get('Primary').detached
              ? 3
              : this.d.open('Primary') || z.joint
                ? 2
                : 1
    if (phase > this.phase) {
      this.phase = phase
      this.emit('PHASE_CANDIDATE', z, h)
    }
    if (z.id === 'Final') {
      this.emit('FINAL_CORE_DESTROYED', z, h)
      this.award(0, 'TITAN CONQUEROR')
      this.emit('BOSS_DEFEAT_READY', z, h)
    }
  }
  // Controlled damage for fixtures and the development panel. Never skip the dependency graph.
  reduce(id: string, fraction = 0) {
    const z = this.d.zones.get(id)
    if (!z || !this.d.open(id) || z.fraction <= fraction) return
    const prev = z.level,
      impulse = z.durability - Math.max(0, fraction) * z.max
    z.durability -= impulse
    z.lastPoint.copy(z.center)
    this.hit(
      z,
      {
        serial: -this.serial - 1,
        point: z.center.clone().applyMatrix4(z.part.matrixWorld),
        direction: new Vector3(0, 0, -1),
        momentum: 1,
        weapon: 'TEST',
        impulse,
      },
      prev,
    )
  }
  step(dt: number) {
    this.slow = Math.max(0, this.slow - dt)
    this.noticeTime -= dt
    this.rescueTime -= dt
    this.cooldown = Math.max(0, this.cooldown - dt)
    if (this.scanTime > 0) {
      this.scanTime = Math.max(0, this.scanTime - dt)
      for (const z of this.d.zones.values())
        if (!z.discovered && z.core && this.inRange(z)) {
          z.discovered = true
          this.emit('WEAKPOINT_DETECTED', z)
        }
    }
    this.debris.step(dt)
    for (const [z, h] of this.pending)
      if ((z.delay -= dt) <= 1e-8) {
        this.pending.delete(z)
        this.finish(z, h)
      }
  }
}
