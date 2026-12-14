import { stone, type BossDefinition } from './BossConfig'
import type { CombatSystem } from './CombatSystem'
import type { Hit } from './PartDamage'
import { capture, evaluate, HuntRecords, Tally, type Stats } from './HuntRecords'

export type MissionState =
  | 'MAIN_MENU'
  | 'BOSS_SELECTION'
  | 'LOADOUT_SELECTION'
  | 'MISSION_BRIEFING'
  | 'LOADING'
  | 'BOSS_INTRO'
  | 'BATTLE_READY'
  | 'BATTLE_ACTIVE'
  | 'PHASE_TRANSITION'
  | 'FINAL_BATTLE'
  | 'FINAL_STRIKE'
  | 'BOSS_DEFEATED'
  | 'TITAN_COLLAPSE'
  | 'ESCAPE_SEQUENCE'
  | 'VICTORY'
  | 'RESULT_SCREEN'
  | 'REWARD_SCREEN'
  | 'GAME_OVER'
  | 'PAUSED'
  | 'RESTARTING'
type Signal =
  | 'MISSION_START'
  | 'BOSS_INTRO_START'
  | 'BOSS_INTRO_END'
  | 'BATTLE_START'
  | 'BOSS_PHASE_CHANGED'
  | 'BOSS_PHASE_ENTER'
  | 'BOSS_PHASE_EXIT'
  | 'RAGE_CHANGED'
  | 'TITAN_ENRAGED'
  | 'PRIMARY_CORE_DESTROYED'
  | 'FINAL_CORE_UNLOCKED'
  | 'FINAL_BATTLE_START'
  | 'FINAL_STRIKE'
  | 'FINAL_CORE_DESTROYED'
  | 'BOSS_DEFEATED'
  | 'TITAN_COLLAPSE_START'
  | 'TITAN_COLLAPSE_END'
  | 'ESCAPE_START'
  | 'ESCAPE_SUCCESS'
  | 'MISSION_COMPLETE'
  | 'RESULT_CALCULATED'
  | 'REWARD_GRANTED'
  | 'BOSS_UNLOCKED'
  | 'NEW_RECORD'
  | 'MISSION_FAILED'
  | 'MISSION_RESTART'
export type MissionEvent = { type: `ON_${Signal}`; id: string; phase: number; time: number }
export class BossEncounterSystem {
  state: MissionState = 'MAIN_MENU'
  private prior: MissionState = 'MAIN_MENU'
  id = ''
  phase = 0
  time = 0
  age = 0
  tainted = false
  escaped = false
  tally = new Tally()
  strike?: Hit
  stats?: Stats
  result?: ReturnType<typeof evaluate>
  receipt?: ReturnType<HuntRecords['grant']>
  private listeners = new Set<(e: MissionEvent) => void>()
  private lastMiss = 0
  private calm = 0
  private anger = 0
  constructor(
    readonly c: CombatSystem,
    readonly records = new HuntRecords(),
    public boss: BossDefinition = stone,
  ) {
    c.destruction.subscribe((e) => {
      if (!this.fighting) return
      if (e.weapon === 'TEST') this.tainted = true
      if (this.boss !== stone && e.type === 'ON_FINAL_CORE_UNLOCKED') this.emit('FINAL_CORE_UNLOCKED')
      if (e.type === 'ON_ARMOR_DESTROYED') this.rage(9)
      if (e.type === 'ON_JOINT_DISABLED') this.rage(15)
      if (e.type === 'ON_CORE_DESTROYED') this.rage(18)
    })
    c.subscribe((e, h) => {
      if (!this.fighting) return
      if (e === 'ON_COUNTER_READY') this.tally.dodges++
      if (e === 'ON_COUNTER_ATTACK') this.tally.counters++
      if (e !== 'ON_ATTACK_HIT' || !h || h.damage <= 0) return
      this.tally.damage += h.damage
      this.tally.combo = Math.max(this.tally.combo, c.combo)
      if (h.exposed) {
        this.tally.weak++
        this.rage(c.combo >= 3 ? 4 : 2)
      }
      if (h.momentum >= 1.5) {
        this.tally.momentum++
        this.rage(6)
      }
      if (h.partId === 'Final' && h.remaining <= 0 && c.p.health.value > 0) this.strike ??= h
    })
    c.p.survival.events.subscribe((e) => {
      if (this.fighting && e === 'ON_GRAPPLE_ATTACH') this.tally.hooks++
      if (this.fighting && e === 'ON_RESCUE_SUCCESS') this.tally.rescues++
    })
  }
  get snapshot() {
    return {
      id: this.id,
      boss: this.boss.id,
      name: this.boss.name,
      stage: this.boss.stage,
      phase: this.phase,
      state: this.state,
      elapsed: this.time,
      structure: this.c.destruction.snapshot(),
      rage: this.pressure.rage,
      alive: this.c.p.health.value > 0,
      started: this.phase > 0,
      completed: !!this.result,
      granted: !!this.receipt,
      combat: this.c.p.survival.score.combat,
      difficulty: this.c.ai.level,
    }
  }
  get active() {
    return !!this.id
  }
  get fighting() {
    return (
      this.state === 'BATTLE_ACTIVE' || this.state === 'PHASE_TRANSITION' || this.state === 'FINAL_BATTLE'
    )
  }
  get pressure() {
    return this.c.ai.selector.pressure
  }
  get config() {
    return this.boss.phases[this.phase - 1]
  }
  subscribe(fn: (e: MissionEvent) => void) {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }
  private emit(signal: Signal) {
    const event: MissionEvent = { type: `ON_${signal}`, id: this.id, phase: this.phase, time: this.time }
    for (const fn of this.listeners) fn(event)
  }
  private enter(state: MissionState) {
    this.state = state
    this.age = 0
  }
  close() {
    this.records.fighting = false
    this.id = ''
    this.phase = this.time = this.age = this.calm = this.anger = this.lastMiss = 0
    this.tainted = this.escaped = false
    this.stats = this.strike = this.result = this.receipt = undefined
    this.tally = new Tally()
    this.pressure.phase = undefined
    this.pressure.rage = 0
    this.c.p.health.invincible = false
    this.enter('MAIN_MENU')
  }
  begin(retry = false) {
    this.close()
    this.records.fighting = true
    this.id = globalThis.crypto?.randomUUID?.() ?? Date.now() + '-' + Math.random()
    if (retry) this.tally.retries++
    if (retry) {
      this.enter('RESTARTING')
      this.emit('MISSION_RESTART')
    }
    this.enter('LOADING')
    this.emit('MISSION_START')
    this.enter('BOSS_INTRO')
    this.emit('BOSS_INTRO_START')
  }
  pause() {
    if (!this.active || this.state === 'PAUSED') return
    this.prior = this.state
    this.state = 'PAUSED'
  }
  resume() {
    if (this.state === 'PAUSED') this.state = this.prior
  }
  rage(delta: number) {
    const p = this.pressure,
      t = p.tier,
      v = p.rage
    p.rage = Math.max(0, Math.min(100, v + delta))
    if (v !== p.rage) this.emit('RAGE_CHANGED')
    if (t < 3 && p.tier >= 3) this.emit('TITAN_ENRAGED')
  }
  private next() {
    if (this.phase) this.emit('BOSS_PHASE_EXIT')
    this.phase++
    this.pressure.phase = this.config
    if (this.phase > 1) this.emit('BOSS_PHASE_CHANGED')
    this.emit('BOSS_PHASE_ENTER')
    if (this.phase === 3) {
      if (this.boss === stone) this.emit('PRIMARY_CORE_DESTROYED')
      this.anger = 10
      this.rage(Math.max(0, 70 - this.pressure.rage))
    }
    if (this.phase === this.boss.phases.length - 1) {
      if (this.boss !== stone) this.emit('PRIMARY_CORE_DESTROYED')
      if (this.boss === stone && this.c.damage.open('Final')) this.emit('FINAL_CORE_UNLOCKED')
      this.emit('FINAL_BATTLE_START')
      this.rage(Math.max(0, 90 - this.pressure.rage))
    }
  }
  // Resolve once after every attack source and the player's movement have finished this fixed step.
  resolve(dt: number) {
    if (!this.fighting) return
    this.age += dt
    this.time += dt
    const { ai, p, damage } = this.c,
      x = ai.action
    if (x?.done && !x.hit && x.serial !== this.lastMiss) {
      this.lastMiss = x.serial
      this.rage(3)
    }
    this.anger -= dt
    if (
      this.anger <= 0 &&
      (x?.done || ai.state === 'EXHAUSTED' || ai.state === 'STAGGERED' || !ai.sense.current?.visible)
    ) {
      this.calm += dt
      if (this.calm >= 1) {
        this.rage(-2)
        this.calm--
      }
    }
    const prev = this.phase
    while (this.phase < this.boss.phases.length - 1 && this.boss.phases[this.phase].enter(damage)) this.next()
    if (
      (this.strike || this.tainted) &&
      this.boss.defeat(damage) &&
      this.phase === this.boss.phases.length - 1
    ) {
      this.stats = capture(this.c, this.tally, this.time)
      this.enter('FINAL_STRIKE')
      this.next()
      this.emit('FINAL_STRIKE')
      this.emit('FINAL_CORE_DESTROYED')
      ai.stop()
      ai.state = 'DEFEATED'
      this.c.ceaseFire()
      p.health.invincible = true
      p.health.value = Math.max(1, p.health.value)
      return
    }
    if (!p.health.value || p.state === 'DEAD') {
      this.stats = capture(this.c, this.tally, this.time)
      this.enter('GAME_OVER')
      ai.stop()
      this.c.ceaseFire()
      p.hook.reset()
      this.emit('MISSION_FAILED')
      return
    }
    if (prev !== this.phase) {
      this.enter('PHASE_TRANSITION')
      ai.next = Math.max(ai.next, ai.time + 1.8)
    } else if (this.state === 'PHASE_TRANSITION' && this.age >= 1.8)
      this.enter(this.phase === this.boss.phases.length - 1 ? 'FINAL_BATTLE' : 'BATTLE_ACTIVE')
  }
  cinema(dt: number, skip = false, safe = false) {
    if (!this.active || this.fighting || this.state === 'PAUSED') return
    this.age += dt
    switch (this.state) {
      case 'BOSS_INTRO':
        if (skip || this.age >= this.boss.intro) {
          this.emit('BOSS_INTRO_END')
          this.enter('BATTLE_READY')
        }
        break
      case 'BATTLE_READY':
        if (this.age >= 0.8) {
          this.next()
          this.enter('BATTLE_ACTIVE')
          this.emit('BATTLE_START')
        }
        break
      case 'FINAL_STRIKE':
        if (this.age >= (this.strike && this.strike.momentum >= 1.5 ? 1.25 : 0.86)) {
          this.enter('BOSS_DEFEATED')
          this.emit('BOSS_DEFEATED')
        }
        break
      case 'BOSS_DEFEATED':
        if (this.age >= 0.35) {
          this.enter('TITAN_COLLAPSE')
          this.emit('TITAN_COLLAPSE_START')
        }
        break
      case 'TITAN_COLLAPSE':
        this.enter('ESCAPE_SEQUENCE')
        this.emit('ESCAPE_START')
        break
      case 'ESCAPE_SEQUENCE':
        if (safe && !this.escaped) {
          this.escaped = true
          this.emit('ESCAPE_SUCCESS')
        }
        if (
          this.age >= this.boss.collapse ||
          (skip && this.age > 2 && (this.boss.model === 'god' || this.boss.model === 'abyss'))
        ) {
          this.emit('TITAN_COLLAPSE_END')
          this.enter('VICTORY')
          this.emit('MISSION_COMPLETE')
          const stats = this.stats!
          this.result = evaluate(stats, this.escaped)
          this.emit('RESULT_CALCULATED')
          if (!this.tainted) {
            this.receipt = this.records.grant(
              this.id,
              this.boss,
              stats,
              this.result.score,
              this.strike?.weapon,
              this.escaped,
            )
            if (this.receipt) {
              this.emit('REWARD_GRANTED')
              if (this.receipt.unlocked) this.emit('BOSS_UNLOCKED')
              if (this.receipt.record) this.emit('NEW_RECORD')
            }
          }
        }
        break
      case 'VICTORY':
        if (skip || this.age >= this.boss.victory) this.enter('RESULT_SCREEN')
    }
  }
}
