import { DestructionSystem } from './DestructionSystem'
import { Vector3, MathUtils } from 'three'
import {
  bomb,
  combatRules,
  weapons,
  type Weapon,
  type CombatEvent,
  type Technique,
  type Strike,
} from './CombatConfig'
import { PartDamage, type Hit, type Impact } from './PartDamage'
import type { TitanAIController } from './TitanAIController'
import type { Controls } from './InputManager'
import type { SurvivalEvent } from './SurvivalEvents'
import { assists, grapple } from './GrappleConfig'
const up = new Vector3(0, 1, 0),
  temp = new Vector3(),
  dir = new Vector3(),
  zero = new Vector3()
type Move = { strike: Strike; w: Weapon; elapsed: number; hit: boolean; fired: boolean; dir: Vector3 }
type Charge = { hit: Impact; clock: number; strike: Strike; offset?: Vector3 }
export class CombatSystem {
  readonly damage: PartDamage
  readonly destruction: DestructionSystem
  readonly shots = Array.from({ length: 16 }, () => ({
    remaining: 0,
    firedFrom: new Vector3(),
    pos: new Vector3(),
    direction: new Vector3(),
    strike: undefined as Strike | undefined,
    speed: 0,
  }))
  readonly bombs: Charge[] = []
  readonly cooldown = weapons.map(() => 0)
  readonly origin = new Vector3()
  readonly facing = new Vector3(0, 0, -1)
  private oldOrigin = new Vector3()
  private serial = 0
  private contact?: Impact
  private listeners = new Set<(e: CombatEvent, h?: Hit, s?: Strike) => void>()
  weapon = 0
  menu = false
  action?: Move
  last?: Hit
  target = ''
  gauge = 0
  drive = 0
  stock: number = bomb.stock
  install = 0
  charging = false
  chargeTime = 0
  switchTime = 0
  combo = 0
  chain = 0
  counter = 0
  bonus = 1
  label = ''
  notice = ''
  noticeTime = 0
  hitTime = 0
  freeze = 0
  recoil = 0
  spent = 0
  gripSpent = 0
  private tickAim = 0
  private link = 0
  private streak = 0
  private previous = ''
  private buffered = 0
  private stun = 0
  private danger = 0
  private dodged = 0
  private lastRisk = 0
  private pending = -1
  private diveUsed = false
  private rescueTime = 0
  private precision = false
  private strikeSerial = -1
  constructor(readonly ai: TitanAIController) {
    this.damage = new PartDamage(ai.titan, ai.player.collision)
    this.destruction = new DestructionSystem(ai, this.damage)
    this.p.survival.events.subscribe((e) => this.survival(e))
  }
  get p() {
    return this.ai.player
  }
  get w() {
    return weapons[this.weapon]
  }
  get rules() {
    return combatRules[this.ai.level]
  }
  get air() {
    return !this.p.climb.active && (this.p.fsm.airborne || !!this.p.climb.leap || this.p.height > 0.3)
  }
  get progress() {
    return Math.min(1, this.chargeTime / (this.w.charge || 1))
  }
  get state() {
    const a = this.action
    if (this.stun > 0) return 'HIT_REACTION'
    if (this.switchTime) return 'WEAPON_SWITCHING'
    if (this.install) return 'BOMB_INSTALLING'
    if (this.charging) return this.progress === 1 ? 'CHARGED' : 'CHARGING'
    if (a)
      return a.elapsed < a.w.wind
        ? 'ATTACK_STARTUP'
        : a.elapsed < a.w.wind + a.w.active
          ? 'ATTACK_ACTIVE'
          : 'ATTACK_RECOVERY'
    return this.precision ? 'AIMING' : this.drive ? 'OVERDRIVE_ACTIVE' : 'COMBAT_IDLE'
  }
  get ready() {
    return this.blocked(this.w, false)
  }
  subscribe(fn: (e: CombatEvent, h?: Hit, s?: Strike) => void) {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }
  private emit(e: CombatEvent, h?: Hit, s = h ?? this.action?.strike) {
    for (const fn of this.listeners) fn(e, h, s)
  }
  tell(msg: string) {
    this.notice = msg
    this.noticeTime = 1
  }
  private gain(n: number) {
    if (!this.drive) this.gauge = Math.min(100, this.gauge + n * (1 + this.p.survival.stats.gauge / 100))
  }
  private grant(serial: number, perfect: boolean) {
    if (!serial || this.dodged === serial) return
    this.dodged = serial
    this.counter = this.rules.counter
    this.bonus = perfect ? 2 : 1.5
    this.gain(perfect ? 16 : 9)
    this.emit('ON_COUNTER_READY')
  }
  private survival(e: SurvivalEvent) {
    if (e === 'ON_RESCUE_SUCCESS') this.gain(12)
    if (e === 'ON_CLIMB_REATTACH' && this.rescueTime > 0) {
      this.p.survival.score.combat += 75
      this.rescueTime = 0
    }
    if (e === 'HOLD') this.grant(this.ai.action?.serial ?? 0, this.p.survival.resistance.result === 'PERFECT')
    if (e === 'HIT' || e === 'ON_SLIP' || e === 'ON_DEATH') {
      this.interrupt()
      this.combo = this.chain = 0
      this.stun = 0.24
    }
  }
  cancelCharge() {
    if (this.charging) {
      this.charging = false
      this.chargeTime = 0
      this.tell('충전 중단')
    }
  }
  private interrupt() {
    this.charging = false
    this.install = this.chargeTime = this.buffered = 0
    this.contact = this.action = undefined
    this.pending = -1
    this.chain = this.link = 0
    this.p.climb.limbs.busyHands = 0
    this.p.survival.combatSpeed = 1
  }
  ceaseFire() {
    this.interrupt()
    this.drive = 0
    this.p.survival.overdrive = false
    this.menu = false
    this.bombs.length = 0
    for (const shot of this.shots) {
      shot.remaining = 0
      shot.strike = undefined
    }
  }
  reset() {
    this.ceaseFire()
    this.drive = this.gauge = this.counter = this.freeze = 0
    this.bonus = 1
    this.p.survival.overdrive = false
    this.danger = this.dodged = this.lastRisk = this.stun = this.streak = this.hitTime = this.noticeTime = 0
    this.combo =
      this.weapon =
      this.switchTime =
      this.recoil =
      this.tickAim =
      this.rescueTime =
      this.spent =
      this.gripSpent =
        0
    this.menu = this.diveUsed = this.precision = false
    this.target = this.previous = this.label = this.notice = ''
    this.last = undefined
    this.cooldown.fill(0)
    this.stock = bomb.stock
    this.destruction.reset()
  }
  equip(index: number) {
    if (index < 0 || index >= weapons.length || this.weapon === index) return
    if (this.action || this.switchTime) {
      this.pending = index
      return
    }
    this.interrupt()
    this.weapon = index
    this.p.survival.gear.index = index
    this.switchTime = index === 3 ? 0.09 : 0.18
    this.emit('ON_EQUIP')
  }
  private blocked(w: Weapon, charged: boolean) {
    const p = this.p,
      c = p.climb,
      s = p.survival
    if (
      !s.health.value ||
      this.stun > 0 ||
      s.bag.remaining ||
      s.risk === 'SLIPPING' ||
      s.risk === 'CRITICAL_HANG' ||
      s.risk === 'RECOVERING'
    )
      return 'ATTACK BLOCKED'
    if (c.active) {
      if (c.target && !c.limbs.contacts[0].planted) return '지지하는 손이 필요합니다'
      const feet = Number(c.limbs.contacts[2].planted) + Number(c.limbs.contacts[3].planted)
      if (!c.current || (s.balance < 8 && !s.oneHand)) return 'UNSTABLE POSITION'
      if (
        w.hands === 2 &&
        (s.oneHand ||
          s.resistance.held ||
          feet < 2 ||
          c.target ||
          s.balance < this.rules.balance ||
          (!c.resting && c.current.profile.stability < 0.8))
      )
        return '양발 지지가 필요합니다'
      if (
        charged &&
        (s.oneHand ||
          s.resistance.held ||
          s.balance < this.rules.balance ||
          (!c.resting && c.limbs.count < 3))
      )
        return 'UNSTABLE POSITION'
      if (p.grip.value < Math.max(5, w.grip * this.rules.grip + 2)) return 'INSUFFICIENT GRIP'
    }
    if (w.id === 'HAMMER' && p.hook.connected) return '먼저 로프를 해제하세요'
    if (w.id === 'HAMMER' && this.air && p.velocity.y > 0) return '낙하 중 사용 가능'
    const dive = w.id === 'SPEAR' && this.air && !p.hook.connected
    if (dive && this.diveUsed) return '재부착 후 돌진 가능'
    const cost = s.gear.energyCost((charged || dive ? w.cost : w.energy) * this.rules.energy, 'combat')
    const reserve = this.air || c.active ? grapple.rescue * assists[this.ai.level].cost : 0
    if (cost && s.energy < cost + reserve) return s.energy >= cost ? '긴급 구조 에너지 보존' : 'LOW ENERGY'
    return ''
  }
  private technique(): Technique {
    const p = this.p
    if (p.climb.active) return 'CLIMB_ATTACK'
    if (p.hook.connected) return 'SWING_ATTACK'
    if (!this.air) return 'GROUND'
    return this.w.id === 'SPEAR'
      ? 'THUNDER_DIVE'
      : this.w.id === 'HAMMER'
        ? 'METEOR_HAMMER'
        : this.w.speed
          ? 'AERIAL_SHOT'
          : 'AIR_SLASH'
  }
  private aim() {
    const p = this.p
    this.origin.copy(p.position)
    this.origin.y += p.climb.active ? 0.2 : 0.34
    const ray = p.hook.aim
    this.facing.copy(ray.direction)
    if (!this.facing.lengthSq()) this.facing.set(0, 0, -1).applyQuaternion(p.model.root.quaternion)
    if (p.climb.active && !this.precision && !this.w.speed) this.facing.copy(p.climb.normal).negate()
    else if (this.w.speed || this.precision) {
      const target = this.damage.cast(ray.origin, this.facing, 70)
      if (target && temp.subVectors(target.point, this.origin).dot(this.facing) > 0)
        this.facing.copy(temp).normalize()
    }
  }
  private start(charged: boolean) {
    const w = this.w,
      p = this.p,
      s = p.survival,
      technique = this.technique()
    const block = this.blocked(w, charged)
    if (block) {
      this.tell(block)
      return
    }
    const diving = technique === 'THUNDER_DIVE'
    this.spent = s.gear.energyCost((charged || diving ? w.cost : w.energy) * this.rules.energy, 'combat')
    if (this.spent) {
      if (!s.spendEnergy(this.spent)) return
      s.gearDelay = Math.max(0.55, s.gearDelay)
    }
    this.gripSpent = p.climb.active
      ? w.grip * this.rules.grip * (1 - s.stats.slash / 100) * (s.oneHand ? 1.35 : 1)
      : 0
    if (this.gripSpent) {
      const before = p.grip.value
      s.adjustGrip(-this.gripSpent)
      this.gripSpent = before - p.grip.value
    }
    this.chain = this.link > 0 && !charged ? (this.chain % w.combo.length) + 1 : 1
    const strike: Strike = {
      serial: ++this.serial,
      weapon: w.id,
      build: s.gear.build,
      technique,
      stage: this.chain,
      charged,
      aim: this.precision,
      boost: !!this.drive,
      counter: this.counter ? this.bonus : 1,
      base: (charged ? w.charged : w.base) * (1 + s.stats.attack / 100),
      combo: w.combo[this.chain - 1],
      penetration: w.breakScale,
      scale: this.rules.damage,
    }
    this.counter = 0
    this.cooldown[this.weapon] = w.interval / (1 + s.stats.speed / 100)
    this.link = w.interval + this.rules.link
    this.aim()
    if (technique === 'METEOR_HAMMER') this.facing.set(0, -1, 0)
    if (diving) {
      this.diveUsed = true
      this.facing.y = Math.min(0.25, this.facing.y)
      this.facing.normalize()
    }
    if (w.id === 'PISTOL' && (this.air || s.oneHand))
      this.facing.applyAxisAngle(up, 0.018 * Math.sin(this.serial * 2.4))
    this.action = { strike, w, elapsed: 0, hit: false, fired: false, dir: this.facing.clone() }
    this.oldOrigin.copy(this.origin)
    this.emit('ON_WEAPON_ATTACK')
  }

  private dangerCheck() {
    const x = this.ai.action,
      p = this.p,
      h = this.ai.hitboxes
    if (!x || this.dodged === x.serial) return
    if (x.active) {
      let near = false
      for (let j = 0; j < h.count; j++) {
        const box = h.spheres[j]
        if (box.point.distanceTo(p.position) < box.radius + 2.3) near = true
      }
      if (
        x.a.kind === 'quake' &&
        h.radius > 0 &&
        h.radius < x.a.radius &&
        p.position.y < 3 &&
        Math.abs(temp.copy(p.position).setY(0).distanceTo(h.ground) - h.radius) < 0.65
      )
        near = true
      if (x.choice.plan && x.choice.plan.wall.bounds.distanceToPoint(p.position) < 4) near = true
      if (x.a.id === 'GRAPPLE_BREAKER' && p.hook.connected && p.hook.rope.load > 0.48) near = true
      if (near) {
        this.danger = x.serial
        this.lastRisk = this.ai.time
      }
      if (!near && x.struck && this.danger === x.serial && !x.hit && this.ai.time - this.lastRisk > 0.08)
        this.grant(x.serial, false)
    }
    if (x.done && this.danger === x.serial && !x.hit && this.ai.time - this.lastRisk < 0.5)
      this.grant(x.serial, false)
  }
  before(dt: number, i: Controls) {
    const p = this.p,
      s = p.survival,
      c = p.climb
    this.destruction.step(dt)
    this.precision = i.aim
    this.dangerCheck()
    if (!this.air) this.diveUsed = false
    if (i.special && !this.drive && this.gauge >= 100 && s.health.value) {
      this.drive = 8 + s.stats.duration
      this.gauge = 0
      s.overdrive = true
      this.emit('ON_OVERDRIVE_START')
    }
    if (this.drive > 0 && (this.drive = this.drive - dt < 1e-7 ? 0 : this.drive - dt) === 0) {
      s.overdrive = false
      this.emit('ON_OVERDRIVE_END')
    }
    const step = this.drive ? dt * 1.2 : dt
    for (let j = 0; j < this.cooldown.length; j++) this.cooldown[j] = Math.max(0, this.cooldown[j] - step)
    this.link -= step
    this.streak -= dt
    if (this.streak <= 0) this.combo = 0
    this.stun = Math.max(0, this.stun - dt)
    this.switchTime = Math.max(0, this.switchTime - dt)
    this.recoil = Math.max(0, this.recoil - dt)
    this.rescueTime -= dt
    this.noticeTime -= dt
    this.hitTime -= dt
    this.counter = Math.max(0, this.counter - dt)
    this.buffered = Math.max(0, this.buffered - dt)
    if (i.equip >= 0) this.equip(i.equip)
    if (this.pending >= 0 && !this.action && !this.switchTime) {
      const idx = this.pending
      this.pending = -1
      this.equip(idx)
    }
    if (i.bomb && !this.action && !this.switchTime && !this.charging) this.plant()
    if (this.install) this.installStep(dt, i)
    else if (this.charging) {
      if (i.hold || i.jump || i.use || (s.wave.active && c.active) || this.blocked(this.w, false)) {
        this.interrupt()
        this.tell('충전 중단')
      } else {
        this.chargeTime = Math.min(this.w.charge, this.chargeTime + step / (1 - s.stats.haste / 100))
        if (i.released || !i.attacking) {
          const full = this.progress === 1
          this.charging = false
          this.chargeTime = 0
          this.start(full)
        }
      }
    } else {
      if (i.attack) this.buffered = 0.18
      const repeat = i.attacking && (this.w.id === 'PISTOL' || (this.w.id === 'RIFLE' && !i.aim))
      if ((this.buffered > 0 || repeat) && !this.action && !this.switchTime && !this.cooldown[this.weapon]) {
        this.buffered = 0
        const block = this.ready
        if (block) this.tell(block)
        else if (this.w.charge && !repeat && i.attacking && !i.released) {
          this.charging = true
          this.emit('ON_CHARGING')
        } else this.start(false)
      }
    }
    const a = this.action
    if (a) {
      a.elapsed += step
      if (
        (a.strike.technique === 'CLIMB_ATTACK' && (!c.active || i.jump)) ||
        s.risk === 'SLIPPING' ||
        s.risk === 'CRITICAL_HANG' ||
        (c.active && i.hold && a.w.hands === 2)
      ) {
        this.interrupt()
      } else if (
        a.strike.technique === 'THUNDER_DIVE' &&
        this.state === 'ATTACK_ACTIVE' &&
        !a.hit &&
        !c.active &&
        !p.hook.connected &&
        this.air
      ) {
        p.velocity.addScaledVector(a.dir, 65 * dt).clampLength(0, 43)
      }
    }
    c.limbs.busyHands = c.active && (this.action || this.install) ? (this.install ? 1 : this.w.hands) : 0
    s.combatSpeed =
      this.install || (c.active && this.action?.w.hands === 2)
        ? 0
        : this.charging
          ? 0.38
          : this.action?.w.hands === 2
            ? 0.45
            : this.action
              ? 0.7
              : 1
  }
  private plant() {
    const p = this.p
    if (this.install) {
      this.cancelPlant()
      return
    }
    if (!this.stock || this.air || p.survival.crisis || this.stun || p.survival.bag.remaining) {
      this.tell('설치 불가')
      return
    }
    this.aim()
    if (p.climb.active) this.facing.copy(p.climb.normal).negate()
    const h = this.damage.cast(this.origin, this.facing, bomb.range)
    if (!h) {
      this.tell('표면에서 1.8m 이내로 접근')
      return
    }
    this.contact = h
    this.install = bomb.install
  }
  private cancelPlant() {
    this.install = 0
    this.contact = undefined
    this.tell('설치 취소')
  }
  private installStep(dt: number, i: Controls) {
    const h = this.contact!,
      p = this.p
    h.point.copy(h.local).applyMatrix4(h.part.matrixWorld)
    if (
      (h.panel && this.damage.get(h.panel).detached) ||
      i.jump ||
      i.fire ||
      i.use ||
      i.x ||
      i.y ||
      i.hold ||
      p.survival.wave.active ||
      this.air ||
      p.position.distanceTo(h.point) > bomb.range
    ) {
      this.cancelPlant()
      return
    }
    this.install = Math.max(0, this.install - dt)
    if (this.install) return
    const strike: Strike = {
      serial: ++this.serial,
      weapon: 'BOMB',
      technique: 'CORE_BOMB',
      stage: 1,
      base: bomb.base,
      combo: 1,
      charged: false,
      aim: false,
      counter: 1,
      boost: !!this.drive,
      penetration: bomb.breakScale,
      scale: this.rules.damage,
    }
    const plate = h.panel && this.damage.get(h.panel).plate
    const offset = plate ? plate.worldToLocal(h.point.clone()) : undefined
    this.bombs.push({ hit: h, clock: bomb.delay, strike, offset })
    this.stock--
    this.contact = undefined
    this.emit('ON_BOMB_ATTACHED', undefined, strike)
  }

  private hit(s: Strike, h: Impact, d: Vector3, v: Vector3, dt: number, falloff = 1) {
    const gear = this.p.survival.gear
    const shatter = s.charged && s.build?.active.includes('earth') && !gear.timers.has('earth')
    const hit = this.damage.resolve(s, h, d, v, dt, this.ai.combat.exposed, falloff * (shatter ? 1.35 : 1))
    if (hit && shatter) gear.trigger('earth', 6)
    if (hit?.crit && hit.weak < 2) this.emit('ON_CRITICAL_HIT', hit)
    if (!hit) return false
    const weak = hit.exposed,
      heavy = hit.damage >= 58,
      fast = hit.momentum >= 1.5
    this.last = hit
    this.hitTime = 1.18
    if (this.strikeSerial !== s.serial) {
      this.strikeSerial = s.serial
      this.streak = 4
      this.combo++
      const variety = this.previous !== s.weapon
      this.previous = s.weapon
      const aerial = !['GROUND', 'CLIMB_ATTACK', 'CORE_BOMB'].includes(s.technique)
      this.p.survival.score.combat += Math.round(
        hit.damage *
          (1 +
            (variety ? 0.4 : 0) +
            (aerial ? 0.45 : 0) +
            (s.aim ? 0.15 : 0) +
            (s.charged ? 0.4 : 0) +
            Math.min(0.8, this.combo * 0.06)),
      )
      if (aerial) this.rescueTime = 3
      this.gain(Math.min(14, hit.damage * 0.18) + (weak ? 5 : 0) + (fast ? 5 : 0) + Math.min(this.combo, 4))
      this.label =
        hit.counter === 2
          ? 'PERFECT COUNTER'
          : hit.counter > 1
            ? aerial
              ? 'AIR COUNTER'
              : 'COUNTER'
            : hit.boost
              ? 'OVERDRIVE STRIKE'
              : this.combo >= 12
                ? 'LEGENDARY HUNTER'
                : fast
                  ? s.weapon === 'SPEAR'
                    ? 'THUNDER IMPACT'
                    : 'MOMENTUM STRIKE'
                  : hit.weak >= 2
                    ? 'CRITICAL HIT'
                    : weak
                      ? 'WEAKPOINT STRIKE'
                      : heavy
                        ? 'TITAN BREAKER'
                        : s.technique === 'AIR_SLASH'
                          ? 'AERIAL SLASH'
                          : 'CLEAN HIT'
      if (heavy || fast) this.freeze = 0.05
    }
    this.ai.react(hit)
    this.emit('ON_ATTACK_HIT', hit)
    this.emit('ON_TITAN_PART_HIT', hit)
    this.emit('ON_PART_DURABILITY_CHANGED', hit)
    if (hit.threshold) this.emit('ON_PART_DAMAGE_THRESHOLD', hit)
    if (weak) this.emit('ON_WEAKPOINT_HIT', hit)
    if (hit.weak < 1) this.emit('ON_ARMOR_HIT', hit)
    if (hit.weak >= 2) this.emit('ON_CRITICAL_HIT', hit)
    if (hit.counter > 1) this.emit('ON_COUNTER_ATTACK', hit)
    if (fast) this.emit('ON_MOMENTUM_STRIKE', hit)
    if (s.weapon === 'PISTOL' || s.weapon === 'RIFLE') this.emit('ON_PROJECTILE_HIT', hit)
    return true
  }
  private melee(a: Move, dt: number) {
    const p = this.p,
      s = a.strike,
      w = a.w
    // Keep the swing attached to its current support, and sweep the moving reach.
    if (p.climb.active && !s.aim) a.dir.copy(p.climb.normal).negate()
    const fraction = MathUtils.clamp((a.elapsed - w.wind) / w.active, 0, 1)
    const angle = w.id === 'SPEAR' ? 0 : (fraction - 0.5) * (s.stage === 2 ? -1 : 1) * this.rules.angle * 3
    dir.copy(a.dir).applyAxisAngle(up, angle)
    const travel = temp.subVectors(this.origin, this.oldOrigin).length()
    let hit = this.damage.cast(this.origin, dir, w.range, s)
    if (hit === undefined && s.technique === 'GROUND' && !s.aim && w.id !== 'SPEAR') {
      const bias = dir.clone()
      bias.y -= this.rules.angle
      hit = this.damage.cast(this.origin, bias.normalize(), w.range, s)
      if (hit) dir.copy(bias)
    }
    if (hit === undefined && travel > 0.03)
      hit = this.damage.cast(
        this.oldOrigin,
        dir.clone().multiplyScalar(w.range).add(this.origin).sub(this.oldOrigin).normalize(),
        w.range + travel,
        s,
      )
    if (!hit) return
    const velocity = p.climb.current?.velocity ?? p.velocity
    a.hit = this.hit(s, hit, dir, velocity, dt)
    if (!a.hit) return
    if (s.technique === 'METEOR_HAMMER' && p.velocity.y < 0) p.velocity.y *= 0.67
    if (s.charged && s.build?.active.includes('fire') && p.survival.gear.trigger('fire', 6)) {
      const center = hit.point.clone().addScaledVector(hit.normal, 0.12)
      this.emit('ON_BOMB_EXPLODED')
      const burst = { ...s, burst: true }
      for (const other of this.damage.nearby(center, 4)) this.hit(burst, other, dir, velocity, dt, 0.45)
    }
    if (s.charged && w.id === 'HAMMER') {
      const center = hit.point.clone().addScaledVector(hit.normal, 0.12)
      for (const other of this.damage.nearby(center, 3.5)) this.hit(s, other, dir, velocity, dt, 0.45)
    }
  }
  private flight(dt: number) {
    for (const shot of this.shots) {
      if (!shot.remaining || !shot.strike) continue
      const env = this.p.field
      if (env)
        shot.direction
          .addScaledVector(env.wet ? env.current : env.gravity.vector, dt / shot.speed)
          .normalize()
      const distance = Math.min(shot.remaining, shot.speed * dt)
      const h = this.damage.cast(shot.pos, shot.direction, distance, shot.strike)
      shot.remaining -= distance
      shot.pos.addScaledVector(shot.direction, distance)
      if (h !== undefined) shot.remaining = 0
      if (h) {
        const core = this.damage.zone(h)
        if ((core.id === 'Final' || core.id === 'Primary') && shot.firedFrom.distanceTo(h.point) > 14) {
          this.tell('핵에서 14 m 이내로 접근하세요')
        } else if (this.hit(shot.strike, h, shot.direction, zero, dt)) continue
      }
      if (!shot.remaining) this.emit('ON_ATTACK_MISS', undefined, shot.strike)
    }
  }
  private detonate(dt: number) {
    for (let j = this.bombs.length - 1; j >= 0; j--) {
      if (!this.p.health.value) break
      const b = this.bombs[j],
        h = b.hit
      const loose = h.panel && this.damage.get(h.panel).detached
      const piece = h.panel ? this.destruction.debris.pool.get(h.panel) : undefined
      if (loose && piece?.active && b.offset) {
        h.point.copy(b.offset).applyMatrix4(piece.mesh.matrixWorld)
        h.normal.copy(h.localNormal).transformDirection(piece.mesh.matrixWorld)
      } else if (!loose) {
        h.normal.copy(h.localNormal).transformDirection(h.part.matrixWorld)
        h.point.copy(h.local).applyMatrix4(h.part.matrixWorld)
      }
      b.clock -= dt
      if (b.clock > 0) continue
      this.bombs.splice(j, 1)
      const center = h.point.clone().addScaledVector(h.normal, 0.09)
      this.emit('ON_BOMB_EXPLODED', undefined, b.strike)
      if (!loose) this.hit(b.strike, h, h.normal.clone().negate(), zero, dt)
      for (const other of this.damage.nearby(center, bomb.radius)) {
        this.hit(
          b.strike,
          other,
          dir.subVectors(other.point, center).normalize(),
          zero,
          dt,
          1 - other.distance / bomb.radius,
        )
      }
      const distance = this.p.position.distanceTo(center)
      if (distance < bomb.radius && !this.p.collision.obstruction(center, this.p.position, 0.15))
        this.p.survival.damage(
          36 * (1 - distance / bomb.radius) * this.p.survival.rules.damage,
          'ENVIRONMENT_DAMAGE',
        )
    }
  }
  after(dt: number) {
    const a = this.action,
      p = this.p
    if (!p.health.value) return
    this.tickAim -= dt
    if (this.tickAim <= 0) {
      this.tickAim = 0.08 / (1 + p.survival.stats.accuracy / 100)
      const ray = p.hook.aim
      const h = this.damage.cast(ray.origin, ray.direction, 70)
      this.target = h ? this.damage.zone(h).id : ''
    }
    if (a) {
      this.origin.copy(p.position)
      this.origin.y += p.climb.active ? 0.2 : 0.34
      if (this.state === 'ATTACK_ACTIVE' && !a.hit) {
        if (a.w.speed && !a.fired) {
          a.fired = true
          const shot = this.shots.find((b) => b.remaining === 0)
          if (shot) {
            shot.firedFrom.copy(this.origin)
            shot.pos.copy(this.origin)
            shot.direction.copy(a.dir)
            shot.speed = a.w.speed * (p.field?.wet ? 0.7 : 1)
            shot.remaining = a.w.range * (p.field?.wet ? 0.8 : 1)
            shot.strike = a.strike
            this.recoil = 0.095 / (1 + p.survival.stats.accuracy / 100)
            if (p.hook.connected) p.velocity.addScaledVector(a.dir, a.w.id === 'RIFLE' ? -0.47 : -0.16)
          }
        } else if (!a.w.speed) this.melee(a, dt)
      }
      this.oldOrigin.copy(this.origin)
      const end = (a.w.id === 'SPEAR' ? 0.89 : a.w.interval) / (1 + p.survival.stats.speed / 100)
      if (a.elapsed >= end) {
        if (!a.hit && !a.fired) {
          this.emit('ON_ATTACK_MISS')
          this.chain = 0
        }
        this.action = undefined
        p.climb.limbs.busyHands = 0
      }
    }
    this.flight(dt)
    this.detonate(dt)
  }
}
