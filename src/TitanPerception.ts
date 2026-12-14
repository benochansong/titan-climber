import { Pressure } from './BossConfig'
import { missionAttacks } from './TitanAIConfig'
import { TitanFunction, arms } from './TitanFunction'
import { Vector3 } from 'three'
import { attacks, behavior, type Attack, type AttackId, type Zone } from './TitanAIConfig'
import type { TitanController } from './TitanController'
import type { PlayerController } from './PlayerController'
import type { Plan, TitanEnvironment } from './TitanEnvironment'
import type { Difficulty } from './SurvivalConfig'
export const up = new Vector3(0, 1, 0)
export const lower = /Ankle|Calf|Knee|Thigh/
export const upper = /Forearm|Arm|Hand|Shoulder/
export function perceive(t: TitanController, p: PlayerController, terrain: TitanEnvironment) {
  const a = p.climb.current ?? p.climb.target,
    hook = p.hook.anchor,
    part = (hook ?? a)?.part.name ?? ''
  const zone: Zone = hook
    ? 'GRAPPLING'
    : a
      ? /Head|Neck/.test(part)
        ? 'HEAD'
        : lower.test(part)
          ? 'LOWER_BODY'
          : 'UPPER_BODY'
      : p.climb.leap || p.fsm.airborne || p.height > 0.5
        ? 'AIRBORNE'
        : 'GROUND'
  const pos = p.position.clone(),
    local = pos.clone().sub(t.root.position).applyAxisAngle(up, -t.root.rotation.y)
  const range = Math.hypot(local.x, local.z),
    facing = local.z / Math.max(0.001, range)
  const eye = t.parts
    .find((j) => j.name === 'Head')!
    .getWorldPosition(new Vector3())
    .addScaledVector(up, 1.8)
  const blocked = terrain.covered(eye, pos)
  const side = part.startsWith('L ') ? -1 : part.startsWith('R ') ? 1 : local.x < 0 ? -1 : 1
  return {
    zone,
    part,
    pos,
    local,
    normal: a?.normal.clone().applyAxisAngle(up, -t.root.rotation.y),
    range,
    facing,
    side,
    blocked,
    visible: !!hook || !!a || (!blocked && range <= 41 && (facing > -0.55 || range < 15)),
    state: p.state,
    speed: (a?.velocity ?? p.velocity).length(),
    altitude: p.height,
    anchor: hook?.id,
    rope: hook ? p.hook.rope.length : 0,
    tension: hook ? p.hook.rope.load : 0,
    rest: p.survival.resting ? a?.id : undefined,
    hold: p.survival.resistance.held,
    fragile: p.survival.crisis || p.hook.emergency || p.survival.risk === 'RECOVERING' || p.velocity.y < -9,
  }
}
export type Reading = ReturnType<typeof perceive>
export class Perception {
  current?: Reading
  private queue: { time: number; r: Reading }[] = []
  private trail: Reading[] = []
  dwell = 0
  gripTime = 0
  hooks = 0
  direction = 0
  private visits = new Map<string, number>()
  sample(time: number, t: TitanController, p: PlayerController, terrain: TitanEnvironment) {
    this.queue.push({ time: time + behavior[p.survival.difficulty].reaction, r: perceive(t, p, terrain) })
    while (this.queue.length && this.queue[0].time <= time) {
      const r = this.queue.shift()!.r,
        old = this.current
      this.current = r
      if (!r.visible) continue
      this.trail.push(r)
      if (this.trail.length > 32) this.trail.shift()
      const same = old?.part === r.part
      this.dwell = same ? this.dwell + 0.15 : 0
      this.gripTime = r.hold ? this.gripTime + 0.15 : 0
      this.hooks = Math.max(0, this.hooks - 0.024) + (r.anchor && old?.anchor !== r.anchor ? 1 : 0)
      if (old) this.direction = 0.9 * this.direction + 0.1 * Math.sign(r.local.x - old.local.x)
      for (const [key, n] of this.visits) this.visits.set(key, n * 0.993)
      for (const key of [!same && r.part, r.rest && old?.rest !== r.rest && r.rest])
        if (key) this.visits.set(key, (this.visits.get(key) ?? 0) + 1)
    }
  }
  bias(a: Attack, r: Reading) {
    let value = 0
    if (a.kind === 'counter' || a.id === 'ARM_WHIP') value += 5 * this.hooks + 4 * r.tension
    if (this.gripTime > 2 && a.damage) value += 10
    if (a.kind === 'shake' || a.id === 'SWEEPING_HAND' || a.kind === 'terrain') {
      value += this.dwell + 3 * (this.visits.get(r.part) ?? 0) + 5 * (this.visits.get(r.rest ?? '') ?? 0)
    }
    if (a.kind === 'contact' && Math.sign(this.direction) === r.side) value += Math.abs(this.direction) * 8
    return Math.min(18, value)
  }
  get travel() {
    return this.trail.length < 2 ? 0 : this.trail[0].pos.distanceTo(this.trail.at(-1)!.pos)
  }
}
export type Choice = { a: Attack; score: number; reason: string; plan?: Plan; side: number; joint: string }
export class BehaviorSelector {
  body = new TitanFunction()
  pressure = new Pressure()
  get pool() {
    const phase = this.pressure.phase
    return phase ? missionAttacks.filter((a) => phase.attacks.includes(a.id)) : this.library
  }
  recent: AttackId[] = []
  cooldown = new Map<AttackId, number>()
  disabled = new Map<string, number>()
  scores: Choice[] = []
  constructor(
    readonly terrain: TitanEnvironment,
    readonly library = attacks,
  ) {}
  joint(a: Attack, r: Reading, side = r.side) {
    if (a.joint === 'Anchor') return r.part || 'Chest'
    return /Arm|Hand|Ankle|Shoulder|Thigh|Knee/.test(a.joint) ? (side > 0 ? 'R ' : 'L ') + a.joint : a.joint
  }
  evaluate(a: Attack, r: Reading, t: TitanController, forced = false): Choice | undefined {
    let side = r.side
    if (!this.body.allowed(a.id, side)) {
      if (
        (!arms.has(a.motion) && !['salvo', 'eruption', 'pulse'].includes(a.effect)) ||
        !this.body.allowed(a.id, -side)
      )
        return
      side *= -1
    }
    const target = this.joint(a, r, side)
    if (!forced) {
      if (
        !a.targets[r.zone] ||
        r.altitude < a.min ||
        r.altitude > a.max ||
        r.facing < a.facing ||
        r.range > a.range
      )
        return
      if (a.id === 'BACK_SLAM' && r.facing > -0.38) return
      if (a.id === 'TITAN_FIST' && (r.local.z < 5 || Math.abs(Math.abs(r.local.x) - 6) > 5 || r.local.z > 14))
        return
      if (
        a.id === 'SWEEPING_HAND' &&
        ((upper.test(r.part) && !r.part.endsWith('Shoulder')) || Math.abs(r.local.x) > 8)
      )
        return
      if (a.motion === 'RAMPAGE_CHARGE' && a.effect === 'impact' && r.zone === 'GROUND' && r.range < 9) return
      if (a.id === 'ARM_WHIP' && r.zone === 'UPPER_BODY' && !upper.test(r.part)) return
      const unusable = (name: string) => (this.disabled.get(name) ?? 0) >= 1
      if (
        unusable(target) ||
        (/Ankle|Knee/.test(a.joint) && unusable(target.slice(0, 2) + 'Knee')) ||
        (/Hand|Arm/.test(a.joint) && unusable(target.slice(0, 2) + 'Arm'))
      ) {
        if (a.id !== 'ARM_WHIP' || unusable(this.joint(a, r, -side))) return
        side *= -1
      }
    }
    const plan =
      a.kind === 'terrain'
        ? this.terrain.plan(
            t.root.position,
            t.root.rotation.y,
            r.local,
            a.id === 'BACK_SLAM',
            a.travel!,
            r.normal,
          )
        : undefined
    if (a.kind === 'terrain' && !plan) return
    if (a.motion === 'RAMPAGE_CHARGE') {
      const end = t.root.position
        .clone()
        .addScaledVector(new Vector3(0, 0, 1).applyAxisAngle(up, t.root.rotation.y), a.travel!)
      if (!this.terrain.path(t.root.position, end)) return
    }
    return {
      a,
      side,
      joint: this.joint(a, r, side),
      plan,
      score: a.targets[r.zone] ?? 0,
      reason: r.zone + ' ' + r.part,
    }
  }
  select(
    time: number,
    level: Difficulty,
    sense: Perception,
    t: TitanController,
    pressure: number,
    follow?: AttackId,
    attention = 0,
  ) {
    const r = sense.current!,
      rules = behavior[level]
    this.scores = []
    for (const a of this.pool) {
      if (
        (this.cooldown.get(a.id) ?? 0) > time ||
        a.id === this.recent[0] ||
        (a.heavy && (pressure > 65 || r.fragile)) ||
        (a.kind === 'terrain' && !rules.terrain)
      )
        continue
      const c = this.evaluate(a, r, t)
      if (!c) continue
      if (
        attention > 0 &&
        (a.id === 'SWEEPING_HAND' ||
          a.id === 'ARM_WHIP' ||
          a.id === 'HEAD_THRASH' ||
          a.id === 'RAMPAGE_CHARGE' ||
          a.id === 'LEG_SHAKE')
      )
        c.score += attention * 3
      const body = this.body
      if (this.pressure.phase && a.kind === 'shake') c.score += this.pressure.tier * 3
      if (
        ((body.chest && r.zone === 'UPPER_BODY') || (body.head && r.zone === 'HEAD')) &&
        ['LAST_GUARDIAN', 'SWEEPING_HAND', 'HEAD_THRASH', 'BODY_SHAKE'].includes(a.id)
      )
        c.score += body.guard * 28 * this.pressure.guard
      if (body.knees === 2 && arms.has(a.motion)) c.score += 18
      c.score *= 0.5 + 0.5 * body.force(a.motion, c.side)
      if (this.pressure.phase && a.effect !== 'impact') {
        if (r.part.endsWith('Shoulder') && ['spark', 'hot', 'eruption'].includes(a.effect)) c.score += 20
        if (r.rest && a.effect === 'beam') c.score += 12
      }
      const learned = sense.bias(a, r) * rules.learn
      const repeat = this.recent.indexOf(a.id)
      c.score += learned + (repeat < 0 ? 0 : -36 / repeat) + (follow === a.id ? 46 : 0)
      if (a.kind === 'terrain') c.score *= rules.terrain
      if ((r.zone === 'HEAD' && a.id === 'HEAD_THRASH') || a.kind === 'counter') c.score += rules.learn * 9
      if (a.kind === 'contact') c.score -= Math.min(14, r.speed * 0.48 + sense.travel * 0.15)
      if (a.id === 'STONE_STOMP' && r.range > 12) c.score -= 30
      if (a.id === 'RAMPAGE_CHARGE') c.score -= Math.abs(r.local.x) * 2
      // Prioritize a clear, head-on charge over ranged fire only inside its actual travel corridor.
      if (
        (a.id === 'STEEL_RAMPAGE' || a.id === 'VOLCANIC_CHARGE') &&
        r.zone === 'GROUND' &&
        r.local.z > 0 &&
        r.local.z <= (a.travel ?? 0) &&
        Math.abs(r.local.x) < a.radius
      )
        c.score += 24 * (1 - Math.abs(r.local.x) / a.radius)
      if (a.heavy) c.score -= pressure * 0.19
      if (a.id === 'TITAN_ROAR' && this.recent.length >= 3) c.score += 22
      c.score -= 28 * (this.disabled.get(c.joint) ?? 0)
      c.reason +=
        ' · ' +
        Math.round(c.score) +
        ' pts · adapt +' +
        learned.toFixed(1) +
        (a.id === follow ? ' · chain' : '')
      this.scores.push(c)
    }
    this.scores.sort((a, b) => b.score - a.score)
    return this.scores[0]
  }
}
