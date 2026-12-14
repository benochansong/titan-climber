import { TitanHitboxes } from './TitanHitboxes'
import { MathUtils, Vector3 } from 'three'
import { behavior, combos, type AttackId, type TitanEvent, type TitanState } from './TitanAIConfig'
import { BehaviorSelector, Perception, perceive, up, type Choice, type Reading } from './TitanPerception'
import type { TitanController } from './TitanController'
import type { PlayerController } from './PlayerController'
import { TitanEnvironment } from './TitanEnvironment'

export class Action {
  elapsed = 0
  started = false
  struck = false
  hit = false
  done = false
  center = new Vector3()
  origin = new Vector3()
  yaw = 0
  aim = new Vector3()
  end = new Vector3()
  constructor(
    readonly serial: number,
    readonly choice: Choice,
    readonly warning: number,
    readonly recovery: number,
    t: TitanController,
    r: Reading,
  ) {
    this.origin.copy(t.root.position)
    this.aim.copy(r.pos)
    this.yaw = t.root.rotation.y
    this.end.copy(this.origin)
    if (choice.plan) this.end.copy(choice.plan.end)
    else if (this.a.travel)
      this.end.addScaledVector(new Vector3(0, 0, 1).applyAxisAngle(up, this.yaw), this.a.travel)
  }
  get a() {
    return this.choice.a
  }
  get activeTime() {
    return this.elapsed - this.warning
  }
  get remaining() {
    return this.a.impact - this.activeTime
  }
  get active() {
    return this.started && !this.done
  }
  get progress() {
    return MathUtils.clamp(this.activeTime / this.a.duration, 0, 1)
  }
  get windup() {
    return MathUtils.smoothstep(this.elapsed, 0, this.warning)
  }
  get recover() {
    return MathUtils.smoothstep(this.activeTime - this.a.duration, 0, this.recovery)
  }
}
export class TitanAIController {
  readonly hitboxes = new TitanHitboxes()
  state: TitanState = 'DORMANT'
  time = 0
  fatigue = 0
  pressure = 0
  heavyCount = 0
  recentImpact = 0
  next = 0
  until = 0
  action?: Action
  automatic = true
  strength = 1
  speed = 1
  warningScale = 1
  sense = new Perception()
  selector: BehaviorSelector
  private serial = 0
  recoil = 0
  attention = 0
  focus = ''
  private staggerCD = 0
  private shock = 0
  react(hit: import('./PartDamage').Hit) {
    this.recoil = Math.min(0.1, hit.impulse * 0.0006) * (hit.point.x < this.position.x ? -1 : 1)
    this.attention = this.focus === hit.partId ? Math.min(6, this.attention + 1) : 1
    this.focus = hit.partId
    if (hit.exposed || hit.technique === 'THUNDER_DIVE') this.attention += 2
    if (hit.impulse >= 48) this.shock += hit.impulse
    if (this.shock >= 220 && this.time > this.staggerCD && !this.action && this.state === 'TRACKING') {
      this.stagger(1.35)
      this.shock = 0
      this.staggerCD = this.time + 10
    }
  }
  private seen = false
  private poll = 0
  private chain: AttackId[] = []
  private transitions = 0
  private alertUntil = 0
  readonly position = new Vector3()
  yaw = 0
  stride = 0
  pace = 0
  private direction = new Vector3()
  onEvent?: (event: TitanEvent, id: number, action?: Action) => void
  constructor(
    readonly titan: TitanController,
    readonly player: PlayerController,
    readonly terrain = new TitanEnvironment(),
  ) {
    this.selector = new BehaviorSelector(terrain)
  }
  get body() {
    return this.selector.body
  }
  get power() {
    return this.strength * (this.action ? this.body.force(this.action.a.motion, this.action.choice.side) : 1)
  }
  get level() {
    return this.player.survival.difficulty
  }
  get rules() {
    return behavior[this.level]
  }
  get canAttack() {
    return (
      !this.action &&
      this.time >= this.next &&
      !['DORMANT', 'DEFEATED', 'STAGGERED', 'EXHAUSTED'].includes(this.state)
    )
  }
  get combat() {
    const a = this.action
    return {
      state: this.state,
      id: a?.a.id,
      instance: a?.serial,
      progress: a?.progress,
      joint: a?.choice.joint,
      available: this.canAttack,
      balance: 100 - this.fatigue,
      recovery: a?.recover,
      exposed: !!a?.done || this.state === 'STAGGERED',
      cancellable: !!a && !a.started,
      damage: this.selector.disabled,
      parts: this.titan.parts,
    }
  }
  emit(event: TitanEvent) {
    this.onEvent?.(event, this.action?.serial ?? 0, this.action)
  }
  reset() {
    this.stop()
    this.time = this.poll = this.until = this.alertUntil = 0
    this.pressure = this.fatigue = this.heavyCount = this.recentImpact = 0
    this.transitions = 0
    this.recoil = this.attention = this.shock = this.staggerCD = 0
    this.focus = ''
    this.position.setScalar(0)
    this.yaw = this.stride = this.pace = 0
    this.next = 2.65
    this.seen = false
    this.sense = new Perception()
    this.selector = new BehaviorSelector(this.terrain, this.selector.library)
    this.terrain.reset()
    this.state = 'IDLE'
  }
  stop() {
    if (this.action && !this.action.done) this.emit('ON_ATTACK_CANCELLED')
    this.action = undefined
    this.chain = []
    this.state = 'DORMANT'
    this.hitboxes.reset()
    this.player.hook.rope.transfer = 0
    this.titan.wave.reset()
  }
  stagger(seconds = 2) {
    this.stop()
    this.state = 'STAGGERED'
    this.until = this.time + seconds
    this.emit('ON_TITAN_STAGGER')
  }
  private start(c: Choice, r: Reading) {
    const a = c.a,
      rule = a.difficulty[this.level]
    this.state = 'ATTACK_SELECT'
    this.action = new Action(
      ++this.serial,
      c,
      Math.max(
        this.selector.pressure.phase ? 0.9 : 0.55,
        a.warning *
          (this.selector.pressure.phase?.warning ?? 1) *
          rule.warning *
          this.warningScale *
          (1 + this.body.limb(c.side).arm * (a.kind === 'contact' ? 0.23 : 0)),
      ),
      a.recovery * rule.rest * (this.selector.pressure.phase?.recovery ?? 1) * this.body.recovery,
      this.titan,
      r,
    )
    if (a.motion === 'RAMPAGE_CHARGE') this.action.end.lerp(this.action.origin, 1 - this.body.travel)
    this.emit('ON_ATTACK_SELECTED')
    this.state = 'TELEGRAPH'
    this.emit('ON_ATTACK_TELEGRAPH')
    this.selector.recent.unshift(a.id)
    this.selector.recent.length = Math.min(this.selector.recent.length, 5)
    this.selector.cooldown.set(a.id, this.time + a.cooldown)
    if (this.chain[0] === a.id) this.chain.shift()
    else {
      this.chain = []
      const options = combos.filter((set) => set[0] === a.id)
      if (
        options.length &&
        a.chain &&
        this.pressure < 48 &&
        ++this.transitions % 4 < this.rules.chain + (this.rules.chain && this.selector.pressure.tier * 0.43)
      ) {
        this.chain = options[this.transitions % options.length].slice(1)
      }
    }
  }
  force(id: AttackId) {
    if (this.titan.creature && !this.titan.creature.allowed(id)) return false
    if (this.action || this.state === 'DORMANT' || this.state === 'DEFEATED') return false
    const a = this.selector.pool.find((a) => a.id === id)
    const r = perceive(this.titan, this.player, this.terrain)
    const c = a && this.selector.evaluate(a, r, this.titan, true)
    if (c) this.start(c, r)
    return !!c
  }
  private decide() {
    const r = this.sense.current
    if (!r) return
    if (this.seen !== r.visible) {
      this.seen = r.visible
      this.emit(r.visible ? 'ON_PLAYER_DETECTED' : 'ON_PLAYER_LOST')
      if (this.seen) {
        this.alertUntil = this.time + 0.82
        this.emit('ON_TITAN_ALERT')
      }
    }
    if (this.action || !this.automatic || this.time < this.until) return
    if (!this.seen) {
      this.state = this.time < 1 ? 'IDLE' : this.time % 10 < 5 ? 'SEARCHING' : 'PATROL'
      return
    }
    this.state =
      this.time < this.alertUntil ? 'ALERT' : r.zone === 'GROUND' && r.range > 14 ? 'APPROACHING' : 'TRACKING'
    if (this.state === 'ALERT' || !this.canAttack) return
    if (r.fragile || this.pressure > 65) this.chain = []
    const c = this.selector.select(
      this.time,
      this.level,
      this.sense,
      this.titan,
      this.pressure,
      this.chain[0],
      this.attention,
    )
    if (c) this.start(c, r)
  }
  private advanceAction(dt: number, x: Action) {
    x.elapsed += dt
    const a = x.a
    if (!x.started && x.activeTime >= 0) {
      x.started = true
      this.state =
        a.kind === 'terrain'
          ? 'ENVIRONMENT_ATTACK'
          : a.kind === 'shake'
            ? 'SHAKING'
            : a.kind === 'counter'
              ? 'GRAPPLE_COUNTER'
              : a.kind === 'defense'
                ? 'DEFENDING'
                : 'ATTACKING'
      this.emit('ON_ATTACK_START')
      if (a.kind === 'shake') this.emit('ON_SHAKE_START')
      if (a.kind === 'counter') this.emit('ON_GRAPPLE_COUNTER')
    }
    if (!x.done && x.activeTime >= a.duration) {
      x.done = true
      if (a.kind === 'shake') this.emit('ON_SHAKE_END')
      this.emit('ON_ATTACK_END')
      this.pressure = Math.min(100, this.pressure + (a.heavy ? 41 : 20))
      this.fatigue = Math.min(100, this.fatigue + (a.heavy ? 40 : 18))
      this.heavyCount = a.heavy ? this.heavyCount + 1 : Math.max(0, this.heavyCount - 1)
      this.state = 'RECOVERY'
      this.emit('ON_TITAN_RECOVERY')
    }
    if (x.recover >= 1) {
      if (this.fatigue > 74 || this.heavyCount >= 2) {
        this.state = 'EXHAUSTED'
        this.until = this.time + 2.15 * this.rules.rest
        this.heavyCount = 0
        this.chain = []
        this.emit('ON_TITAN_EXHAUSTED')
      } else this.state = 'TRACKING'
      this.next = Math.max(
        this.next,
        this.until,
        this.time + (this.rules.gap / this.selector.pressure.frequency) * (this.chain.length ? 0.6 : 1),
        this.recentImpact + 2.4,
      )
      this.action = undefined
    }
  }
  private move(dt: number) {
    const x = this.action,
      r = this.sense.current
    const px = this.position.x,
      pz = this.position.z,
      oldYaw = this.yaw
    if (x) {
      const u = MathUtils.smoothstep(x.activeTime, 0, x.a.impact)
      if (x.choice.plan) {
        const plan = x.choice.plan
        this.yaw = x.yaw + plan.delta * x.windup
        this.position.lerpVectors(x.origin, x.end, 0.63 * x.windup + 0.37 * u - 0.19 * x.recover)
      } else if (x.a.travel) this.position.lerpVectors(x.origin, x.end, u)
    } else if (this.automatic && r && this.time >= this.until) {
      const search = this.state === 'PATROL' || this.state === 'SEARCHING'
      const angle = search ? 0.36 : MathUtils.clamp(Math.atan2(r.local.x, r.local.z), -0.42, 0.42)
      if (search || r.zone === 'GROUND') this.yaw += angle * dt * this.body.turn
      const speed =
        this.state === 'APPROACHING'
          ? 1.85
          : this.state === 'PATROL'
            ? 0.85
            : this.state === 'TRACKING' && r.zone === 'GROUND' && r.range < 4
              ? -0.75
              : 0
      const dest = this.direction
        .set(
          0,
          0,
          speed * dt * this.body.walk * (this.selector.pressure.phase?.move ?? 1) * (1 - this.body.bend),
        )
        .applyAxisAngle(up, this.yaw)
        .add(this.position)
      if (this.terrain.clear(dest)) this.position.copy(dest)
    }
    const travel = Math.hypot(this.position.x - px, this.position.z - pz) + 2.5 * Math.abs(oldYaw - this.yaw)
    this.stride += travel * 0.78
    this.pace += (Math.min(1, (travel / dt) * 0.55) - this.pace) * (1 - Math.exp(-dt * 10))
  }
  step(dt: number, onStep?: (p: Vector3) => void) {
    if (this.state === 'DORMANT' || this.state === 'DEFEATED' || dt <= 0) return
    dt *= this.speed
    this.time += dt
    this.body.step(dt, this.time)
    this.recoil *= Math.exp(-dt * 7)
    this.shock = Math.max(0, this.shock - dt * 9)
    this.attention = Math.max(0, this.attention - dt * 0.28)
    this.pressure = Math.max(0, this.pressure - 3.6 * dt)
    this.fatigue = Math.max(
      0,
      this.fatigue - dt * (this.state === 'EXHAUSTED' ? 22 : this.action?.done ? 3 : 1.1),
    )
    const beast = this.titan.creature
    if (beast) {
      if (this.action && !beast.allowed(this.action.a.id)) this.stagger(0.6)
      if (this.time >= this.poll) {
        this.poll = this.time + 0.15
        this.sense.sample(this.time, this.titan, this.player, this.terrain)
        if (!this.action && this.time >= this.until) {
          this.state = 'TRACKING'
          if (this.automatic && this.canAttack) beast.choose()
        }
      }
      if (this.action) this.advanceAction(dt, this.action)
      this.titan.update(dt, onStep, this)
      return
    }
    if (this.time >= this.poll) {
      this.poll =
        this.time + (this.titan.variant === 'iron' ? 0.12 : this.titan.variant === 'magma' ? 0.17 : 0.15)
      this.sense.sample(this.time, this.titan, this.player, this.terrain)
      this.decide()
    }
    if (this.action) this.advanceAction(dt, this.action)
    const stride = this.stride
    this.move(dt)
    this.titan.update(dt, onStep, this)
    this.hitboxes.step(this, dt)
    if (Math.floor(stride / Math.PI) !== Math.floor(this.stride / Math.PI))
      onStep?.(this.titan.sides[Math.sin(this.stride) > 0 ? 0 : 1].foot.motion.position)
  }
}
