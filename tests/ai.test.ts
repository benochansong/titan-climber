import test from 'node:test'
import assert from 'node:assert/strict'
import { TitanController } from '../src/TitanController'
import { TitanAIController } from '../src/TitanAIController'
import { perceive } from '../src/TitanPerception'
import { PlayerController } from '../src/PlayerController'
import { CollisionSystem } from '../src/CollisionSystem'
import { ClimbingSystem } from '../src/ClimbingSystem'
import { Controls } from '../src/InputManager'
function setup() {
  const t = new TitanController(),
    p = new PlayerController(new ClimbingSystem(t.anchors), new CollisionSystem(t.surfaces), t.wave)
  const ai = new TitanAIController(t, p),
    events: string[] = [],
    i = new Controls()
  ai.onEvent = (name, id) => events.push(name + '#' + id)
  ai.reset()
  function advance(n: number, play = false) {
    for (let k = 0; k < Math.round(n * 120); k++) {
      ai.step(1 / 120)
      if (play) p.update(1 / 120, i, 0)
    }
  }
  const attach = (name: string, route = 'A') => {
    const a = t.anchors.find((a) => a.part.name === name && a.route === route)!
    p.position.copy(a.world).addScaledVector(a.normal, 0.53)
    p.climb.attach(a, p.position)
    return a
  }
  return { ai, p, t, events, i, advance, attach }
}
test('delayed detection, telegraph target lock and single attack lifecycle', () => {
  const { ai, advance, events, p } = setup()
  advance(0.25)
  assert.equal(events.length, 0)
  advance(2.6)
  assert.equal(ai.state, 'TELEGRAPH')
  const x = ai.action!,
    target = x.aim.clone()
  p.position.x = -10
  assert.equal(ai.force('BODY_SHAKE'), false)
  advance(x.warning)
  assert.equal(x.started, true)
  assert.ok(x.aim.equals(target))
  advance(x.a.duration)
  assert.equal(ai.state, 'RECOVERY')
  assert.ok(ai.combat.exposed)
  assert.deepEqual(
    events.filter((s) => /ON_ATTACK_(START|END|TELEGRAPH)/.test(s)),
    ['ON_ATTACK_TELEGRAPH#1', 'ON_ATTACK_START#1', 'ON_ATTACK_END#1'],
  )
  advance(x.recovery + 2)
  assert.notEqual(ai.action?.a.id, x.a.id)
})
test('anatomy, flight and rope change available utility decisions', () => {
  const { ai, p, t, attach } = setup()
  const choose = () => {
    ai.sense.current = perceive(t, p, ai.terrain)
    return ai.selector.select(1, 'NORMAL', ai.sense, t, 0)?.a.id
  }
  assert.equal(choose(), 'RAMPAGE_CHARGE')
  attach('R Calf')
  assert.equal(choose(), 'LEG_SHAKE')
  attach('Chest')
  assert.equal(choose(), 'SWEEPING_HAND')
  attach('Chest', 'B')
  assert.equal(choose(), 'BACK_SLAM')
  const a = attach('Head')
  assert.equal(choose(), 'HEAD_THRASH')
  p.climb.detach()
  p.fsm.enter('FALLING')
  p.position.set(7, 16, 10)
  assert.equal(choose(), 'ARM_WHIP')
  p.hook.anchor = a
  assert.equal(choose(), 'GRAPPLE_BREAKER')
})
test('environment and pressure gate heavy actions', () => {
  const { ai, p, t, attach } = setup()
  attach('Chest', 'B')
  for (const o of ai.terrain.objects) o.usable = false
  assert.equal(ai.force('BACK_SLAM'), false)
  ai.sense.current = perceive(t, p, ai.terrain)
  ai.selector.select(1, 'NORMAL', ai.sense, t, 95)
  assert.ok(ai.selector.scores.every((c) => !c.a.heavy))
})

import { ids, behavior } from '../src/TitanAIConfig'
test('all 15 timelines progress once with distinct motion and recover', () => {
  const { ai, advance, events, t, p } = setup(),
    poses = new Set()
  for (const id of ids) {
    t.reset()
    p.reset()
    ai.reset()
    events.length = 0
    p.position.set(6, 0.9, 10)
    if (id === 'WALL_CRUSH') p.position.set(9, 20, 1)
    if (id === 'BACK_SLAM') p.position.set(2, 20, -4)
    assert.ok(ai.force(id), id)
    const x = ai.action!
    advance(x.warning - 0.03)
    assert.equal(p.health.value, 100, id)
    assert.equal(ai.hitboxes.count, 0)
    assert.equal(
      events.some((e) => e.startsWith('ON_ATTACK_IMPACT')),
      false,
    )
    advance(0.03 + x.a.duration * 0.4)
    assert.ok(x.active)
    poses.add(t.parts.map((j) => j.motion.position.toArray().map((n) => n.toFixed(2))).join(','))
    advance(x.a.duration * 0.6 + 0.02)
    assert.equal(ai.state, 'RECOVERY', id)
    assert.equal(events.filter((e) => e.startsWith('ON_ATTACK_IMPACT')).length, 1, id)
    assert.equal(ai.hitboxes.count, 0)
    assert.ok(t.anchors.every((a) => Number.isFinite(a.velocity.length())))
  }
  assert.equal(poses.size, 15)
})
test('fist, sweep, whip and charge only damage on physical overlaps', () => {
  const { ai, p, t, advance, attach } = setup()
  for (const id of ['TITAN_FIST', 'SWEEPING_HAND', 'ARM_WHIP', 'RAMPAGE_CHARGE'] as const) {
    t.reset()
    p.reset()
    ai.reset()
    if (id === 'SWEEPING_HAND') attach('Chest')
    else
      p.position.set(
        id === 'RAMPAGE_CHARGE' ? 2.5 : 6,
        id === 'ARM_WHIP' ? 17 : 0.9,
        id === 'ARM_WHIP' ? 10 : 9,
      )
    ai.force(id)
    const x = ai.action!
    advance(x.warning + x.a.duration + 0.02, id === 'SWEEPING_HAND')
    assert.equal(p.health.value, 100 - x.a.damage, id + ' ' + p.position.toArray())
    t.reset()
    p.reset()
    ai.reset()
    ai.force(id)
    p.position.set(-30, 0.9, 1)
    advance(x.warning + x.a.duration + 0.02)
    assert.equal(p.health.value, 100)
  }
})
test('rings arrive at speed, jump clears, single hit per instance', () => {
  const { ai, p, advance, t } = setup()
  for (const id of ['STONE_STOMP', 'EARTH_SHATTER'] as const)
    for (const jump of [true, false]) {
      t.reset()
      p.reset()
      ai.reset()
      ai.force(id)
      const x = ai.action!
      advance(x.warning + x.a.impact + 0.02)
      p.position.copy(ai.hitboxes.ground)
      p.position.x += 9
      p.position.y = jump ? 2 : 0.9
      advance(6 / x.a.speed!)
      assert.equal(p.health.value, 100)
      advance(3.8 / x.a.speed!)
      assert.equal(p.health.value, jump ? 100 : 100 - x.a.damage)
      advance(0.8)
      assert.equal(p.health.value, jump ? 100 : 100 - x.a.damage)
    }
})
test('a targeted leg impulse respects side, timing and contact', () => {
  const { ai, p, advance, t, attach, i } = setup()
  const run = (hold: boolean, swap: boolean) => {
    t.reset()
    p.reset()
    ai.reset()
    i.hold = false
    let a = attach('R Calf')
    ai.force('LEG_SHAKE')
    advance(1.1, true)
    if (swap) a = attach('L Calf')
    i.hold = hold
    advance(0.48, true)
    assert.ok(a.world.distanceTo(p.position) < 1.1)
    assert.equal(p.survival.resistance.result, hold ? 'PERFECT' : 'FAILED')
    return [p.survival.shock, p.grip.value, p.survival.balance]
  }
  const hit = run(false, false),
    block = run(true, false),
    away = run(false, true)
  assert.ok(hit[0] > 25 && block[0] < 5 && away[0] < 7)
  assert.ok(hit[2] < block[2] && hit[1] < block[1])
})
test('terrain requires actual contact, lateral retreat evades', () => {
  const { ai, p, advance, t, attach } = setup()
  for (const evade of [false, true]) {
    t.reset()
    p.reset()
    ai.reset()
    attach('Chest', 'B')
    assert.ok(ai.force('BACK_SLAM'))
    const x = ai.action!
    advance(2, true)
    if (evade) attach('Chest', 'A')
    advance(2, true)
    assert.equal(x.choice.plan!.wall.stage, 1)
    assert.equal(p.health.value, evade ? 100 : 60, p.position.toArray().join())
  }
})
test('rope counter changes load without forced disconnect', () => {
  const { ai, p, advance, t } = setup()
  const a = t.anchors.find((a) => a.id === 'AR-88')!
  p.position.copy(a.world)
  p.position.z += 9
  p.hook.anchor = a
  p.hook.rope.reset(9)
  ai.force('GRAPPLE_BREAKER')
  let max = 0,
    min = Infinity
  for (let j = 0; j < 325; j++) {
    advance(1 / 120, true)
    if (ai.action?.active) {
      max = Math.max(max, p.hook.rope.load)
      min = Math.min(min, p.hook.rope.load)
    }
  }
  assert.ok(max - min > 0.05)
  assert.equal(p.hook.anchor?.id, a.id)
})
test('difficulty controls warning, gaps, learning and recovery', () => {
  const rules = Object.values(behavior)
  for (let i = 1; i < rules.length; i++) {
    const a = rules[i - 1],
      b = rules[i]
    assert.ok(
      a.warning > b.warning && a.rest > b.rest && a.gap > b.gap && a.learn < b.learn && b.warning > 0.75,
    )
  }
})

test('front surface and lateral shoulder use reachable wall poses, inner thigh excluded', () => {
  const { ai, p, t, advance } = setup()
  for (const id of ['AR-88', 'AR-106', 'CR-155', 'DR-150']) {
    t.reset()
    p.reset()
    ai.reset()
    ai.automatic = false
    const a = t.anchors.find((a) => a.id === id)!
    p.position.copy(a.world).addScaledVector(a.normal, 0.53)
    p.climb.attach(a, p.position)
    advance(0.7, true)
    const def = ai.selector.library.find((d) => d.id === 'WALL_CRUSH')!
    const c = ai.selector.evaluate(def, ai.sense.current!, t)
    if (id === 'DR-150') {
      assert.equal(c, undefined)
      continue
    }
    assert.ok(c)
    assert.ok(ai.force('WALL_CRUSH'))
    advance(4, true)
    assert.equal(p.health.value, 55, id)
  }
})
test('movement caps, breakable pillar, disabled knee and clean cancellation', () => {
  const { ai, t, p, advance, events } = setup()
  ai.sense.current = perceive(t, p, ai.terrain)
  ai.selector.disabled.set('R Knee', 1)
  ai.selector.select(0, 'NORMAL', ai.sense, t, 0)
  assert.ok(!ai.selector.scores.some((c) => c.a.id === 'RAMPAGE_CHARGE'))
  ai.force('RAMPAGE_CHARGE')
  advance(3.1)
  assert.ok(ai.terrain.objects.some((o) => o.destructible && !o.group.visible))
  ai.stagger()
  assert.ok(events.includes('ON_ATTACK_CANCELLED#1'))
  assert.equal(ai.hitboxes.count, 0)
  assert.equal(ai.force('RAMPAGE_CHARGE'), false)
  assert.ok(ai.position.length() <= 25)
  ai.reset()
  assert.ok(ai.terrain.objects.every((o) => o.group.visible && o.stage === 0))
  assert.equal(ai.pressure, 0)
  assert.equal(ai.selector.cooldown.size, 0)
})
test('wall occlusion loses target and rediscovery takes time', () => {
  const { ai, p, advance, events } = setup()
  advance(0.9)
  p.position.set(0, 0.9, -25)
  advance(0.9)
  assert.ok(events.some((e) => e.startsWith('ON_PLAYER_LOST')))
  p.position.set(2, 0.9, 10)
  advance(0.1)
  assert.equal(events.filter((e) => e.startsWith('ON_PLAYER_DETECTED')).length, 1)
  advance(0.8)
  assert.equal(events.filter((e) => e.startsWith('ON_PLAYER_DETECTED')).length, 2)
})
test('adaptation is bounded, cooldown and range still gate repeated grapple attempts', () => {
  const { ai, t, p, advance } = setup()
  ai.automatic = false
  p.position.set(5, 16, 10)
  const hook = t.anchors.find((a) => a.id === 'AR-88')!
  for (let j = 0; j < 9; j++) {
    p.hook.anchor = hook
    advance(0.32)
    p.hook.anchor = undefined
    advance(0.32)
  }
  p.hook.anchor = hook
  advance(0.95)
  const a = ai.selector.library.find((a) => a.id === 'GRAPPLE_BREAKER')!
  const bias = ai.sense.bias(a, ai.sense.current!)
  assert.ok(bias > 0 && bias <= 18)
  ai.selector.cooldown.set(a.id, ai.time + 1)
  assert.notEqual(ai.selector.select(ai.time, 'NIGHTMARE', ai.sense, t, 0)?.a.id, a.id)
  p.position.z = 52
  advance(0.8)
  assert.equal(ai.selector.evaluate(a, ai.sense.current!, t), undefined)
})
test('slow stepping into a real shockwave permits a timed ground jump', () => {
  const { ai, t, p, i, advance } = setup()
  for (const jump of [false, true]) {
    t.reset()
    p.reset()
    ai.reset()
    p.position.set(2.45, 0.9, 10)
    ai.force('STONE_STOMP')
    advance(1.98, true)
    i.jump = jump
    advance(1 / 120, true)
    i.jump = false
    advance(0.75, true)
    assert.equal(p.health.value, jump ? 100 : 80)
  }
})
test('failed hold at low balance progresses to slip, one hand, then falling', () => {
  const { ai, i, p, advance, attach } = setup()
  attach('Chest')
  advance(0.5, true)
  p.survival.balance = 26
  ai.force('BODY_SHAKE')
  const risks = new Set<string>()
  for (let j = 0; j < 700 && p.climb.active; j++) {
    i.y = 0
    advance(1 / 120, true)
    risks.add(p.survival.risk)
  }
  assert.ok(
    risks.has('SLIPPING') && risks.has('ONE_HAND_HANG') && risks.has('CRITICAL_HANG'),
    [...risks].join(),
  )
  assert.equal(p.climb.active, false)
})
import { CameraController } from '../src/CameraController'
test('AI shake into real fall can be rescued with a single grapple', () => {
  const { ai, p, i, t } = setup()
  const a = t.anchors.find((a) => a.id === 'AR-88')!
  p.position.copy(a.world).addScaledVector(a.normal, 0.53)
  p.climb.attach(a, p.position)
  const cam = new CameraController()
  cam.reset(p)
  let fired = false,
    rescued = false
  p.survival.events.subscribe((e) => {
    if (e === 'ON_RESCUE_SUCCESS') rescued = true
  })
  for (let j = 0; j < 850 && !rescued; j++) {
    if (j === 60) {
      p.survival.balance = 26
      ai.force('BODY_SHAKE')
    }
    if (!fired && p.hook.rescue && p.hook.aim.selected) {
      i.fire = true
      fired = true
    }
    ai.step(1 / 120)
    p.update(1 / 120, i, cam.yaw)
    cam.update(1 / 120, p, i)
    i.fire = false
  }
  assert.ok(fired && rescued && p.height > 1)
})
