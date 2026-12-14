import { Loadout, type Growth } from './Progression'
import { MathUtils, Vector3 } from 'three'
import type { ClimbingSystem } from './ClimbingSystem'
import type { Controls } from './InputManager'
import { config } from './GameConfig'
import { GripSystem } from './GripSystem'
import { HealthSystem, impactDamage, type Damage } from './HealthSystem'
import { difficulties, items, survival as s, type Difficulty } from './SurvivalConfig'
import { ResistanceSystem, type Hold } from './ResistanceSystem'
import { SurvivalScore } from './SurvivalScore'
import { SurvivalEvents } from './SurvivalEvents'
import { ConsumableSystem } from './ConsumableSystem'
import { ShakePattern } from './ShakePattern'

const g = config.grip,
  r = s.crisis
type Risk = 'STABLE' | 'UNSTABLE' | 'SLIPPING' | 'ONE_HAND_HANG' | 'CRITICAL_HANG' | 'RECOVERING'
export class SurvivalSystem {
  extraMed = 0
  readonly gear = new Loadout()
  get stats() {
    return this.gear.stats
  }
  deploy(g: Growth, level: number, weapon: number) {
    this.gear.configure(g, level, weapon)
    this.health.value = this.stats.hp
    this.grip.value = this.grip.max = this.stats.grip
    this.energy = this.stats.energy
  }
  readonly events = new SurvivalEvents()
  readonly health = new HealthSystem()
  readonly grip = new GripSystem()
  readonly bag = new ConsumableSystem()
  readonly score = new SurvivalScore()
  readonly resistance = new ResistanceSystem()
  difficulty: Difficulty = 'NORMAL'
  overdrive = false
  environmentSpeed = 1
  combatSpeed = 1
  balance: number = s.balance
  fatigue = 0
  gearDelay = 0
  energy: number = config.player.energy
  risk: Risk = 'STABLE'
  elapsed = 0
  buff = 0
  cooldown = 0
  fallTime = 0
  fallSpeed = 0
  lastImpact = 0
  deltaBalance = 0
  shock = 0
  resting = false
  canSave = false
  private wasEmpty = false
  private boosted = false
  private lastAnchor = ''
  private lastVelocity = new Vector3()
  private lastNormal = new Vector3()
  private slide = 0
  private tuck = 0
  private previousRest = false
  private countedFall = false
  constructor(readonly wave: ShakePattern) {
    this.bag.stock = [...this.rules.stock]
  }
  get rules() {
    return difficulties[this.difficulty]
  }
  get crisis() {
    return this.risk === 'SLIPPING' || this.oneHand
  }
  get oneHand() {
    return this.risk === 'ONE_HAND_HANG' || this.risk === 'CRITICAL_HANG'
  }
  get blocked() {
    return this.crisis || this.risk === 'RECOVERING' || this.bag.remaining > 0
  }
  get speed() {
    return (
      (1 + this.stats.climb / 100) *
      this.environmentSpeed *
      this.combatSpeed *
      (this.resistance.held ? 0.36 : 1) *
      (this.grip.low ? 0.7 : 1) *
      (this.risk === 'UNSTABLE' ? 0.78 : 1)
    )
  }
  get fatigueRatio() {
    return this.fatigue / s.fatigue
  }
  reset() {
    const fresh = new SurvivalSystem(this.wave)
    fresh.difficulty = this.difficulty
    fresh.bag.stock = [...this.rules.stock]
    Object.assign(this, { ...fresh, events: this.events })
  }
  private exert(n: number) {
    this.fatigue = MathUtils.clamp(this.fatigue + n, 0, s.fatigue)
  }
  private stabilize(n: number) {
    this.balance = MathUtils.clamp(
      this.balance +
        n *
          (n < 0 ? (1 - this.stats.shock / 100) * (this.overdrive ? 0.8 : 1) : 1 + this.stats.balance / 100),
      0,
      s.balance,
    )
  }
  adjustGrip(n: number) {
    const delta = this.grip.change(
      n * (n < 0 ? Math.max(0.4, (1 - this.stats.hold / 100) * (this.overdrive ? 0.75 : 1)) : 1),
    )
    if (delta < 0) this.score.spent -= delta
    else this.score.restored += delta
    if (!this.grip.value && !this.wasEmpty) this.events.emit('ON_GRIP_FAILURE')
    this.wasEmpty = !this.grip.value
  }
  private rate(dt: number, amount: number) {
    this.grip.rate = amount
    this.adjustGrip(dt * amount * (amount > 0 ? 1 + this.stats.regen / 100 : 1))
  }
  spendEnergy(n: number) {
    if (n <= 0 || n > this.energy) return false
    this.energy -= n
    return true
  }
  damage(amount: number, cause: Damage, ongoing = false) {
    const a = this.stats
    const resist =
      cause === 'FALL_DAMAGE'
        ? a.fall
        : cause === 'ELECTRIC_DAMAGE'
          ? a.electric
          : cause === 'IMPACT_DAMAGE' || cause === 'TITAN_SHAKE_DAMAGE'
            ? a.impact
            : cause === 'TITAN_ATTACK_DAMAGE' || cause === 'CRUSH_DAMAGE'
              ? a.armor
              : 0
    const taken = this.health.hit(amount * (1 - resist / 100), cause, ongoing, (n) => {
      if (n >= 25 && this.gear.has('iron') && this.gear.trigger('shield', 18)) n *= 0.7
      if (n >= this.health.value && a.second && amount < 999 && this.gear.trigger('second'))
        return Math.max(0, this.health.value - 4 * a.second)
      return n
    })
    if (taken) {
      this.score.damage += taken
      if (cause !== 'TITAN_ATTACK_DAMAGE' && cause !== 'CRUSH_DAMAGE') this.stabilize(-taken * 0.65)
      this.exert(2)
      this.bag.cancel()
      this.events.emit('HIT')
      if (!this.health.value) this.events.emit('ON_DEATH')
    }
  }
  impact(speed: number, ground: boolean) {
    this.lastImpact = speed
    const d = impactDamage(speed) * this.rules.damage
    this.damage(ground ? d : d * 0.43, ground ? 'FALL_DAMAGE' : 'IMPACT_DAMAGE')
    if (ground) this.events.emit('ON_GROUND_IMPACT')
  }
  private applyItem(i: number) {
    const n = items[i].amount * (1 + this.stats.heal / 100)
    if (i === 0 && this.health.value < this.stats.hp)
      this.health.value = Math.min(this.stats.hp, this.health.value + n)
    else if (i === 1 && this.grip.value < this.grip.max) this.adjustGrip(n)
    else if (i === 2) {
      this.stabilize(n)
      this.buff = s.stabilizerTime
    } else if (i === 3 && this.energy < this.stats.energy)
      this.energy = Math.min(this.stats.energy, this.energy + n)
    else return false
    this.boosted = i === 1
    this.score.used++
    this.events.emit('USE')
    return true
  }
  private resolveHold(result: Hold, c: ClimbingSystem) {
    const a = c.current ?? c.target!
    const match = a.part.name.startsWith('R ') && a.route === 'C'
    const weight =
      this.wave.index === 2 ? (match ? 1.3 : 0.22) : this.wave.index === 1 && a.route === 'D' ? 1.25 : 1
    const posture = c.resting ? 0.63 : c.limbs.count < 3 ? 1.16 : 1
    const defense = { PERFECT: 0.08, GOOD: 0.34, LATE: 0.69, FAILED: 1 }[result]
    this.shock =
      (this.wave.impulse?.force ?? this.wave.pattern.force * weight) *
      posture *
      defense *
      this.rules.shock *
      (1 - this.stats.shake / 100) *
      (this.buff > 0 ? 0.5 : 1)
    this.stabilize(-this.shock)
    if (this.wave.impulse) {
      this.wave.impulse.result = result
      this.adjustGrip(-this.wave.impulse.grip * defense * posture * this.rules.shock)
      if (this.shock > 33) c.limbs.contacts[3].planted = false
    }
    if (result !== 'FAILED') {
      this.score.holds++
      if (result === 'PERFECT') this.score.perfect++
      this.events.emit('HOLD')
    }
    if (!this.wave.combat && this.shock > 50) this.damage((this.shock - 50) * 0.17, 'TITAN_SHAKE_DAMAGE')
  }
  tick(dt: number, i: Controls, c: ClimbingSystem, air: boolean, height: number) {
    this.score.seconds += dt
    this.score.peak = Math.max(height, this.score.peak)
    this.health.tick(dt)
    this.gear.tick(dt)
    this.buff = Math.max(0, this.buff - dt)
    this.cooldown = Math.max(0, this.cooldown - dt)
    if (!this.wave.active) this.shock = 0
    this.boosted = false
    this.grip.rate = 0
    const held = c.active && i.hold && !this.oneHand
    const result = this.resistance.tick(dt, held, this.wave, () => {
      if (!this.wave.combat) this.events.emit('ROAR')
    })
    if (c.active && result) this.resolveHold(result, c)
    if (!c.active) this.resistance.display = 0
    if (!this.health.value) return
    const selected = i.item >= 0 ? i.item : this.bag.selected
    const allowed =
      !air &&
      !held &&
      !this.wave.active &&
      !this.health.flash &&
      (!c.active ||
        (selected === 1 && this.oneHand) ||
        (!c.target && (c.resting || (c.limbs.count >= 3 && this.balance > 32))))
    this.bag.tick(dt, i.item, i.use, allowed, (n) => this.applyItem(n))
    this.gearDelay = Math.max(0, this.gearDelay - dt)
    if (!this.gearDelay && !air && (!c.active || this.resting)) {
      this.energy = Math.min(
        this.stats.energy,
        this.energy + s.energyRegen * dt * (1 + this.stats.recharge / 100),
      )
    }
    if (!c.active) {
      this.previousRest = this.resting = false
      this.lastAnchor = ''
      if (!air) {
        this.rate(dt, g.recover * this.rules.recovery * (1 - 0.37 * this.fatigueRatio))
        this.balance = s.balance
        this.exert(s.fatigueRates.ground * dt)
        this.fallTime = this.fallSpeed = 0
        this.countedFall = false
      }
    }
  }
  setRisk(next: Risk) {
    if (this.risk === next) return
    this.elapsed = 0
    this.risk = next
    if (next === 'SLIPPING') {
      this.score.slips++
      this.events.emit('ON_SLIP')
      this.bag.cancel()
    }
  }
  private crisisStep(dt: number, c: ClimbingSystem, i: Controls, p: Vector3) {
    const a = c.current ?? c.target!
    const limit = this.rules.window * (1 + this.stats.save / 100)
    if (!this.grip.value && this.stats.last === 3 && this.gear.trigger('last')) {
      this.adjustGrip(14)
      this.stabilize(35)
      this.setRisk('RECOVERING')
    }
    this.elapsed += dt
    const low = this.grip.level >= 4
    const slipping =
      this.balance <= r.slip || !this.grip.value || (low && a.risk && this.balance < r.unstable)
    const unsafe = this.balance < r.unstable || low
    const backup =
      c.target?.active &&
      c.target.velocity.length() < r.recoverySpeed &&
      p.distanceTo(c.target.world) <= r.recoveryDistance
    this.canSave =
      this.crisis &&
      this.cooldown <= 0 &&
      a.active &&
      a.velocity.length() < r.recoverySpeed &&
      (p.distanceTo(a.world) <= r.recoveryDistance || !!backup) &&
      this.grip.value > g.save &&
      !this.wave.active
    if (
      this.crisis &&
      ((this.canSave && i.grab) ||
        (this.resting && this.grip.value > 0) ||
        (this.boosted && this.grip.value > g.save))
    ) {
      if (this.canSave && i.grab && !this.resting) this.adjustGrip(-g.save)
      this.stabilize(48)
      this.exert(4)
      this.cooldown = r.recoveryLockout
      this.setRisk('RECOVERING')
      this.events.emit('ON_EMERGENCY_RECOVERY')
      this.score.saves++
    } else
      switch (this.risk) {
        case 'STABLE':
          if (unsafe) this.setRisk('UNSTABLE')
          break
        case 'UNSTABLE':
          if (slipping && this.elapsed > 0.16) this.setRisk('SLIPPING')
          else if (!unsafe && this.elapsed > 0.3) this.setRisk('STABLE')
          break
        case 'SLIPPING':
          if (this.elapsed > r.slideTime * limit) this.setRisk('ONE_HAND_HANG')
          break
        case 'ONE_HAND_HANG':
          if (this.elapsed > r.oneHandTime * limit) this.setRisk('CRITICAL_HANG')
          break
        case 'CRITICAL_HANG':
          if (this.elapsed > r.criticalTime * limit) return true
          break
        case 'RECOVERING':
          if (this.elapsed > 0.45) this.setRisk('STABLE')
          break
      }
    const drop =
      this.risk === 'CRITICAL_HANG'
        ? 0.44 + 0.16 * this.elapsed
        : this.oneHand
          ? 0.42
          : this.crisis
            ? 0.24
            : this.resistance.held
              ? 0.085
              : 0
    this.slide += (drop - this.slide) * (1 - Math.exp(-dt * 9))
    p.y -= this.slide
    this.tuck += ((this.resistance.held ? 1 : 0) - this.tuck) * (1 - Math.exp(-dt * 15))
    p.addScaledVector(c.normal, -0.119 * this.tuck)
    if (this.crisis) for (let j = this.oneHand ? 1 : 2; j < 4; j++) c.limbs.contacts[j].planted = false
    return false
  }
  attached(dt: number, c: ClimbingSystem, i: Controls, p: Vector3) {
    const a = c.current ?? c.target!
    this.score.climbing += dt
    const fresh = a.id !== this.lastAnchor
    const acceleration = fresh ? 0 : Math.min(28, a.velocity.distanceTo(this.lastVelocity) / dt)
    const rotation = fresh ? 0 : Math.min(4, a.normal.distanceTo(this.lastNormal) / dt)
    this.lastAnchor = a.id
    this.lastVelocity.copy(a.velocity)
    this.lastNormal.copy(a.normal)
    const moving = !!c.target,
      hold = this.resistance.held,
      rapid = i.run && moving && !hold && this.grip.level < 4
    const motion =
      0.09 * acceleration + 2 * rotation + (a.forward || a.back?.forward ? 0.045 : 0.36) * a.velocity.length()
    const load = 1 - a.profile.stability
    this.resting = !!c.resting && !this.wave.active && motion < 5.8
    if (c.resting && !this.previousRest) this.score.rests++
    this.previousRest = !!c.resting
    if (this.resting) {
      const rate = a.route === 'C' || a.part.name.endsWith('Thigh') ? g.partial : g.rest
      this.rate(dt, rate * this.rules.recovery * (1 - 0.37 * this.fatigueRatio))
      this.exert(dt * s.fatigueRates.rest)
    } else {
      const base = this.grip.cost(moving, c.moveY, rapid, this.oneHand, a.kind === 'OVERHANG', hold)
      this.grip.multiplier =
        this.rules.drain * a.profile.cost * (1 + 0.28 * this.fatigueRatio + 0.024 * motion)
      const perfect = hold && this.resistance.result === 'PERFECT' && this.resistance.display > 0
      this.rate(
        dt,
        -Math.min(
          g.cap,
          base * (this.oneHand ? 1 - this.stats.hand / 100 : 1) * this.grip.multiplier * (perfect ? 0.62 : 1),
        ),
      )
      const f = s.fatigueRates
      this.exert(dt * (this.oneHand ? f.crisis : rapid ? f.fast : hold ? f.hold : f.normal))
    }
    const stance = c.limbs.contacts[0].point.distanceTo(c.limbs.contacts[3].point)
    const stress =
      motion +
      load * (1 - this.stats.slip / 100) * 12 +
      Math.abs(c.normal.y) * 5 +
      (moving ? 2.4 : 0) +
      (this.oneHand ? 9 : 0) +
      (this.grip.level >= 4 ? 18 : this.grip.level * 1.3) +
      (a.surface === 'joint' ? rotation * 2 : 0)
    const recover = this.resting ? 30 : hold ? 13 : c.limbs.count === 4 && !moving && stance > 0.7 ? 9 : 3
    this.deltaBalance =
      recover * (1 - 0.45 * this.fatigueRatio) - stress * (hold ? 0.25 : 1) * (this.buff > 0 ? 0.55 : 1)
    this.stabilize(dt * this.deltaBalance)
    return this.crisisStep(dt, c, i, p)
  }
  release() {
    this.setRisk('STABLE')
    this.slide = this.tuck = 0
    this.resting = this.canSave = false
    this.bag.cancel()
    this.fallTime = 0
    this.countedFall = false
    this.events.emit('ON_DETACH')
  }
  falling(dt: number, speed: number) {
    if (!this.countedFall) {
      this.countedFall = true
      this.score.falls++
      this.events.emit('ON_FALL_START')
      if (this.energy > 0) this.events.emit('GRAPPLE_AVAILABLE')
    }
    this.fallSpeed = speed
    this.fallTime += dt
    this.events.emit('ON_FALLING')
  }
}
