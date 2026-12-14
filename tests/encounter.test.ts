import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Controls } from '../src/InputManager'
import { TitanController } from '../src/TitanController'
import { TitanAIController } from '../src/TitanAIController'
import { PlayerController } from '../src/PlayerController'
import { ClimbingSystem } from '../src/ClimbingSystem'
import { CollisionSystem } from '../src/CollisionSystem'
import { CombatSystem } from '../src/CombatSystem'
import { CameraController } from '../src/CameraController'
import { BossEncounterSystem } from '../src/BossEncounter'
import { HuntRecords, rank, validate, capture, evaluate } from '../src/HuntRecords'
import { stone, finale } from '../src/BossConfig'
import type { Difficulty } from '../src/SurvivalConfig'
import { pilot } from './missionPilot.mjs'

const dt = 1 / 120
function arena(level: Difficulty = 'NORMAL') {
  const t = new TitanController(),
    p = new PlayerController(new ClimbingSystem(t.anchors), new CollisionSystem(t.surfaces), t.wave),
    ai = new TitanAIController(t, p),
    c = new CombatSystem(ai),
    i = new Controls(),
    view = new CameraController(),
    h = new BossEncounterSystem(c)
  p.survival.difficulty = level
  c.reset()
  t.reset()
  p.reset()
  ai.reset()
  view.reset(p)
  const events: string[] = []
  h.subscribe((e) => events.push(e.type))
  h.begin()
  h.cinema(1, true)
  t.update(0, undefined, ai)
  view.reset(p)
  h.cinema(1)
  function advance(dt: number) {
    if (!h.fighting) return
    ai.step(dt)
    c.before(dt, i)
    p.update(dt, i, view.yaw)
    c.after(dt)
    view.update(dt, p, i)
    i.consume()
    h.resolve(dt)
  }
  const g = { titan: t, ai, combat: c, view, hunt: h, player: p, input: i, advance }
  function breach() {
    for (const id of ['Head', 'Chest', 'Chest Lower']) c.destruction.reduce(id)
    c.destruction.step(3)
    c.destruction.reduce('Primary')
    h.resolve(dt)
  }
  return { g, t, p, i, ai, h, c, events, advance, breach, s: c.destruction }
}
function finish(h: BossEncounterSystem, safe: boolean) {
  h.cinema(2)
  h.cinema(0.5)
  h.cinema(0.1)
  h.cinema(11, false, safe)
  assert.equal(h.state, 'VICTORY')
  h.cinema(7)
}
test('Direct structural conditions, ordered multi-gate transition, damaged joints, no resurrection and debug isolation', () => {
  const { h, ai, c, events, s, breach } = arena()
  assert.equal(ai.selector.pool.length, 6)
  h.rage(500)
  assert.equal(h.pressure.tier, 3)
  assert.equal(h.phase, 1)
  s.reduce('Final')
  s.reduce('Primary')
  assert.equal(c.damage.get('Final').fraction, 1)
  s.reduce('R Elbow')
  s.reduce('L Elbow')
  breach()
  assert.equal(h.phase, 4)
  assert.equal(h.pressure.tier, 4)
  assert.equal(ai.force('LAST_GUARDIAN'), false)
  assert.ok(ai.force('HEAD_THRASH'))
  assert.equal(events.filter((e) => e === 'ON_BOSS_PHASE_ENTER').length, 4)
  s.reduce('Final')
  h.resolve(dt)
  h.resolve(dt)
  assert.equal(ai.state, 'DEFEATED')
  assert.ok(!ai.action)
  finish(h, false)
  assert.ok(h.result)
  assert.equal(h.receipt, undefined)
  assert.equal(events.filter((e) => e === 'ON_MISSION_COMPLETE').length, 1)
  assert.equal(h.records.data.paid.length, 0)
})
test('Phase transition retains tether, contact, damage and movement. Failure prevents delayed kills', () => {
  const { h, ai, p, c, s, t, advance, events } = arena()
  const a = t.anchors.find((a) => a.id === 'AR-85')!
  p.climb.attach(a, p.position.copy(a.world).addScaledVector(a.normal, 0.53))
  const grip = p.grip.value
  p.hook.anchor = t.anchors.find((a) => a.id === 'AR-90')
  const hook = p.hook.anchor
  s.reduce('Chest')
  s.reduce('Chest Lower', 0.2)
  h.resolve(dt)
  assert.equal(h.phase, 2)
  assert.ok(p.climb.current === a || p.climb.target === a)
  assert.ok(p.hook.anchor === hook)
  assert.equal(p.grip.value, grip)
  h.pause()
  const frozen = h.time
  h.resolve(20)
  h.cinema(20)
  assert.equal(h.time, frozen)
  h.resume()
  c.shots[0].remaining = 10
  p.health.value = 0
  advance(dt)
  assert.equal(h.state, 'GAME_OVER')
  assert.equal(c.shots[0].remaining, 0)
  assert.equal(ai.action, undefined)
  assert.ok(!p.hook.anchor)
  h.cinema(99)
  assert.ok(events.includes('ON_MISSION_FAILED'))
  assert.ok(!h.receipt)
})
for (const id of finale)
  test('Final pattern ' + id + ' has a protected windup, impact, recovery and cancellation', () => {
    const { ai, p, t, breach, h } = arena('NIGHTMARE')
    assert.ok(!ai.force(id))
    breach()
    h.resolve(2)
    ai.automatic = false
    if (id === 'CORE_SURGE') p.position.set(0, 3.12, 2.74).applyMatrix4(t.head.matrixWorld)
    const hp = p.health.value
    assert.ok(ai.force(id))
    const x = ai.action!
    assert.ok(x.warning >= 0.9)
    for (let j = 0; j < 1500 && !x.done; j++) {
      ai.step(dt)
      if (!x.started) assert.equal(p.health.value, hp)
    }
    assert.ok(x.struck && x.done)
    assert.equal(ai.state, 'RECOVERY')
    if (id === 'CORE_SURGE' || id === 'COLLAPSING_TITAN') assert.ok(p.health.value < hp)
    ai.stop()
    assert.equal(ai.hitboxes.count, 0)
  })
test('A surge does not damage a player outside the sphere', () => {
  const { ai, p, breach } = arena()
  breach()
  ai.automatic = false
  ai.force('CORE_SURGE')
  for (let j = 0; j < 610; j++) ai.step(dt)
  assert.equal(p.health.value, 100)
})
test('Save migration, corruption, denied storage, repeated award, grade edges and difficulty records', () => {
  assert.deepEqual(
    [0, 44.99, 45, 60, 70, 80, 90, 95, 100].map((v) => rank(v).id),
    ['D', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS', 'SSS'],
  )
  assert.deepEqual(validate({ version: 0, wallet: [300, 0, -1, NaN] }).wallet, [300, 0, 0, 0])
  const { h, c, breach, s } = arena()
  breach()
  s.reduce('Final')
  const stats = capture(c, h.tally, 300)
  let raw = '{'
  const store = {
    getItem: () => raw,
    setItem: (_k: string, v: string) => {
      raw = v
    },
  }
  const r = new HuntRecords(store)
  assert.equal(r.local, false)
  assert.equal(r.grant('test', stone, { ...stats, exposed: false }, 100), undefined)
  assert.deepEqual(r.grant('1', stone, stats, 95)?.reward, [2000, 1, 10, 500])
  assert.equal(raw, '{')
  assert.equal(r.grant('1', stone, stats, 95), undefined)
  raw = JSON.stringify(r.data)
  const reload = new HuntRecords(store)
  assert.equal(reload.grant('1', stone, stats, 95), undefined)
  assert.deepEqual(reload.grant('2', stone, { ...stats, time: 250 }, 60)?.reward, [660, 0, 7, 350])
  assert.deepEqual(reload.data.records['guardian-NORMAL'], { count: 2, grade: 'SSS', best: 95, fastest: 250 })
  reload.grant('3', stone, { ...stats, level: 'VETERAN' }, 80)
  assert.equal(reload.data.records['guardian-VETERAN'].count, 1)
  assert.deepEqual(reload.data.unlocked, ['guardian', 'iron'])
  const denied = new HuntRecords({
    getItem() {
      throw Error()
    },
    setItem() {
      throw Error()
    },
  })
  denied.grant('offline', stone, stats, 70)
  assert.equal(denied.local, false)
  assert.equal(denied.grant('offline', stone, stats, 70), undefined)
  assert.equal(
    evaluate(
      {
        ...stats,
        combo: 1e8,
        combat: 1e8,
        destruction: 1e8,
        weak: 1e8,
        damage: 0,
        peak: 35,
        distance: 50,
        counters: 5,
        dealt: 5000,
      },
      true,
    ).score,
    100,
  )
})
for (const level of ['NORMAL', 'NOVICE', 'VETERAN', 'NIGHTMARE'] as const)
  test(level + ' live AI full health from spawn to final core, no optional limbs required', () => {
    const { g, h, p, events } = arena(level)
    const run = pilot(g)
    run.approach()
    run.precision()
    assert.equal(h.state, 'FINAL_STRIKE', run.trace.join('\n'))
    assert.ok(!h.tainted && p.health.value > 0)
    assert.equal(h.stats?.joints, 0)
    assert.equal(h.strike?.weapon, level === 'VETERAN' || level === 'NIGHTMARE' ? 'BLADE' : 'RIFLE')
    finish(h, true)
    assert.ok(h.receipt?.first)
    assert.equal(events.filter((e) => e === 'ON_REWARD_GRANTED').length, 1)
    console.log(level, h.time, h.result?.score, h.result?.rank.id)
    if (level === 'NOVICE') assert.equal(h.result?.rank.id, 'SSS')
  })
for (const route of ['arm', 'spine', 'air'])
  test('Route fixture through collapse / ' + route, () => {
    const { c, h, ai, p, s, breach, g, i, t, advance } = arena()
    ai.automatic = false
    if (route === 'arm') {
      s.reduce('R Shoulder')
      s.step(2)
      s.reduce('R Joint')
      assert.ok(!ai.body.allowed('SWEEPING_HAND', 1))
    } else if (route === 'spine') {
      s.reduce('Back')
      s.step(2)
      s.reduce('Spine')
      assert.ok(ai.body.shake < 0.6)
    } else {
      const a = t.anchors.find((a) => a.id === 'AR-88')!
      p.climb.attach(a, p.position.copy(a.world).addScaledVector(a.normal, 0.53))
      g.view.reset(p)
      const tick = (sec: number) => {
        for (let j = 0; j < Math.round(sec * 120); j++) advance(dt)
      }
      tick(0.8)
      i.attack = true
      tick(0.6)
      ai.force('SWEEPING_HAND')
      tick(0.98)
      i.jump = true
      tick(0.46)
      i.fire = true
      i.equip = 4
      tick(0.27)
      assert.ok(p.hook.connected)
      i.fire = true
      tick(0.03)
      i.attack = true
      tick(0.55)
      assert.equal(c.last?.technique, 'THUNDER_DIVE')
      assert.ok(c.last!.momentum > 1)
      i.fire = true
      tick(0.1)
      assert.ok(p.hook.connected)
      i.grab = true
      tick(0.7)
      assert.ok(p.climb.current)
    }
    breach()
    s.reduce('Final')
    h.resolve(dt)
    finish(h, true)
    assert.equal(h.state, 'RESULT_SCREEN')
    assert.equal(h.receipt, undefined)
  })
