import { Controls } from '../src/InputManager'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ironPatterns, magmaPatterns } from '../src/BossPatterns'
import { TitanController } from '../src/TitanController'
import { TitanAIController } from '../src/TitanAIController'
import { PlayerController } from '../src/PlayerController'
import { ClimbingSystem } from '../src/ClimbingSystem'
import { CollisionSystem } from '../src/CollisionSystem'
import { CombatSystem } from '../src/CombatSystem'
import { CameraController } from '../src/CameraController'
import { BossEncounterSystem } from '../src/BossEncounter'
import { validate, levels } from '../src/HuntRecords'
import { devices } from '../src/BossConfig'

import { BossRig } from '../src/BossRig'
import { thermal, voltage, BossField } from '../src/BossField'
import { iron, magma } from '../src/BossConfig'
import { perceive } from '../src/TitanPerception'
const dt = 1 / 120
function arena(boss: typeof iron, level: (typeof levels)[number] = 'NORMAL') {
  const t = new TitanController(),
    p = new PlayerController(new ClimbingSystem(t.anchors), new CollisionSystem(t.surfaces), t.wave),
    ai = new TitanAIController(t, p),
    c = new CombatSystem(ai),
    view = new CameraController(),
    h = new BossEncounterSystem(c)
  p.survival.difficulty = level
  c.damage.boss = h.boss = boss
  c.reset()
  const rig = new BossRig(c.damage),
    field = new BossField(h)
  t.reset()
  p.reset()
  p.position.x *= t.root.scale.x
  ai.reset()
  view.reset(p)
  const events: string[] = []
  h.subscribe((e) => events.push(e.type))
  h.begin()
  h.cinema(1, true)
  t.update(0, undefined, ai)
  view.reset(p)
  h.cinema(1)

  ai.automatic = false
  const ds = c.destruction,
    d = c.damage
  function mount(id: string) {
    const a = t.anchors.find((a) => a.id === id)!
    p.position.copy(a.world).addScaledVector(a.normal, 0.55)
    p.climb.current = a
  }
  function breakPart(id: string) {
    ds.reduce(id)
    ds.step(3)
    h.resolve(dt)
  }
  return { t, p, ai, h, d, events, ds, field, rig, mount, breakPart }
}
for (const boss of [iron, magma]) {
  test(boss.id + ' frontal charge wins a clear lane, respects range, obstacles and cooldown', () => {
    const { t, ai, p, breakPart, field, rig } = arena(boss)
    breakPart(devices[0])
    const id = boss === iron ? 'STEEL_RAMPAGE' : 'VOLCANIC_CHARGE'
    const pick = (x: number, z: number) => {
      p.position.set(x, 0, z)
      ai.sense.current = perceive(t, p, ai.terrain)
      return ai.selector.select(5, 'NORMAL', ai.sense, t, 0)?.a.id
    }
    assert.equal(pick(0, 12), id)
    assert.notEqual(pick(0, 5), id)
    assert.notEqual(pick(7, 12), id)
    ai.selector.cooldown.set(id, 10)
    assert.notEqual(pick(0, 12), id)
    ai.selector.cooldown.clear()
    t.root.position.set(0, 0, -10)
    t.root.rotation.y = Math.PI
    assert.notEqual(pick(0, -22), id)
    field.dispose()
    rig.dispose()
  })
  test(boss.id + ' gates, power, arm disabling and reset', () => {
    const { t, ai, d, field, h, breakPart, events, rig } = arena(boss)
    assert.equal(t.root.scale.x, boss.height / 30)
    assert.equal(field.shield, 'FULL SHIELD')
    breakPart('Chest')
    breakPart('Primary')
    breakPart('Head')
    breakPart('Final')
    assert.equal(h.phase, 1)
    for (const id of ['Chest', 'Head', 'Primary', 'Final']) assert.equal(d.get(id).fraction, 1)
    breakPart(boss === magma ? 'L Vent' : 'L Forearm')
    const attack = boss === iron ? 'PLASMA_BURST' : 'LAVA_ERUPTION'
    assert.equal(ai.body.allowed(attack, -1), false)
    assert.ok(ai.body.allowed(attack, 1))
    breakPart('L Shoulder')
    field.forced = 'ACTIVE'
    field.step(dt)
    if (boss === iron) assert.equal(field.state('L Knee'), 'DESTROYED')
    assert.equal(h.phase, 2)
    assert.equal(field.shield, 'WEAKENED SHIELD')
    assert.ok(!d.open('Chest'))
    breakPart('R Shoulder')
    assert.equal(h.phase, 3)
    assert.equal(field.shield, 'SHIELD OFFLINE')
    assert.ok(!d.open('Primary'))
    breakPart('Chest')
    assert.ok(d.open('Primary'))
    breakPart('Primary')
    assert.equal(h.phase, 4)
    assert.ok(!ai.body.power)
    assert.ok(!d.open('Final'))
    breakPart('Head')
    assert.ok(d.open('Final'))
    breakPart('Final')
    assert.equal(h.phase, 5)
    assert.ok(h.tainted)
    assert.equal(events.filter((e) => e === 'ON_FINAL_CORE_UNLOCKED').length, 1)
    field.dispose()
    rig.dispose()
    assert.equal(t.variant, 'stone')
    assert.equal(t.root.scale.x, 1)
    assert.ok(t.anchors.length > 0 && t.anchors.every((a) => a.titanId === 'guardian'))
  })
  test(boss.id + ' two-sided A/B/C/D ledges, bypass then rear hatch', () => {
    const { t, breakPart } = arena(boss)
    const at = (s: string) => t.anchors.find((a) => a.id === s)!
    for (const side of ['R', 'L'])
      for (const [route, count] of [
        ['A', 16],
        ['B', 12],
        ['C', 8],
        ['D', 15],
      ] as const) {
        const key = route + side + '-'
        for (let i = 1; i < count; i++) {
          if (route === 'D' && i === 9) continue
          const jump = route === 'D' && i === 10,
            a = at(key + (i - (jump ? 2 : 1))),
            b = at(key + i)
          assert.ok(
            a.neighbors.has(b) && a.reachable(b, jump),
            a.id + ' → ' + b.id + ' ' + a.world.distanceTo(b.world),
          )
        }
      }
    assert.ok(!at('DR-9').active)
    breakPart('Back')
    t.update(dt)
    assert.ok(at('DR-9').active)
  })
  for (const [j, [id]] of (boss === iron ? ironPatterns : magmaPatterns).entries()) {
    test(boss.id + ' telegraph, hit window, recovery / ' + id, () => {
      const { ai, p, field, h, breakPart } = arena(boss)
      if (j >= 8) breakPart(devices[0])
      if (j >= 14) breakPart(devices[1])
      if (j >= 15) {
        breakPart('Chest')
        breakPart('Primary')
      }
      p.health.invincible = true
      assert.ok(ai.force(id), id + ' P' + h.phase)
      assert.equal(ai.state, 'TELEGRAPH')
      let active = false,
        recovery = false
      for (let k = 0; k < 200 && ai.action; k++) {
        ai.step(0.08)
        field.step(0.08)
        h.resolve(0.08)
        if (k % 7 === 0) field.draw()
        active ||= !!ai.action?.active
        recovery ||= !!ai.action?.done
      }
      assert.ok(active && recovery)
      assert.ok(!ai.action)
      assert.ok(Number.isFinite(field.heat) && field.heat <= 100)
    })
  }
  test(boss.id + ' four difficulty presets and motion tracking', () => {
    for (const level of levels) {
      const { p, t, ai, mount, d } = arena(boss, level)
      assert.equal(ai.level, level)
      assert.ok(d.get('R Shoulder').max > 0)
      mount('AR-3')
      const a = p.climb.current!,
        before = a.world.clone()
      assert.ok(ai.force(boss === iron ? 'HYDRAULIC_STOMP' : 'MAGMA_STOMP'))
      for (let j = 0; j < 80; j++) {
        ai.step(0.02)
        p.update(0.02, new Controls(), 0)
      }
      assert.ok(a.world.distanceTo(before) > 0.001)
      assert.ok(p.climb.active && p.position.distanceTo(a.world) < 1.2)
      assert.ok(t.anchors.some((a) => a.connectable && a.rest))
    }
  })
}
test('voltage boundaries, ongoing damage, grip and safe platform', () => {
  assert.deepEqual([0, 5, 5.8, 6.5].map(voltage), ['OFFLINE', 'CHARGING', 'WARNING', 'ACTIVE'])
  const { p, mount, field } = arena(iron)
  mount('AR-3')
  field.forced = 'ACTIVE'
  for (let j = 0; j < 120; j++) {
    field.step(dt)
    p.health.tick(dt)
  }
  assert.equal(p.health.value, 92)
  assert.ok(Math.abs(p.grip.value - 93.8) < 0.001)
  mount('AR-4')
  field.step(0.1)
  assert.equal(p.health.value, 92)
  assert.equal(field.warning, '')
})
test('thermal cycle, heat saturation, coolant, springs, hot device lock', () => {
  assert.deepEqual([0, 7, 8, 10, 15, 16.5].map(thermal), [
    'COOL',
    'WARM',
    'HEATING',
    'HOT',
    'ERUPTING',
    'COOLING',
  ])
  const { p, mount, field, d } = arena(magma)
  mount('AR-2')
  field.step(dt)
  assert.notEqual(field.state('L Knee'), field.state('R Knee'))
  field.forced = 'ERUPTING'
  field.step(6)
  assert.equal(field.heat, 100)
  assert.ok(d.blocked.has(devices[0]))
  assert.equal(p.health.value, 86)
  field.step(0.1)
  assert.equal(p.health.value, 86)
  field.forced = 'COOL'
  field.step(1)
  assert.equal(field.heat, 92)
  assert.ok(!d.blocked.size)
  assert.ok(field.use())
  assert.equal(field.heat, 57)
  assert.ok(!field.use())
  mount('AR-4')
  field.step(1)
  assert.equal(field.heat, 42)
  p.climb.detach()
  p.position.set(-10, 0.9, 15)
  field.step(1)
  assert.equal(field.heat, 27)
  field.step(12)
  assert.equal(field.heat, 0)
  assert.equal(field.cooldown, 0)
})
test('legacy guardian clear unlocks iron and restores a missing material once', () => {
  const old = {
    version: 1,
    wallet: [999, 5, 10, 12],
    records: { 'guardian-VETERAN': { best: 87, count: 3, fastest: 77 } },
  }
  const save = validate(old)
  assert.deepEqual(save.unlocked, ['guardian', 'iron'])
  assert.equal(save.version, 3)
  assert.equal(save.records['guardian-VETERAN'].count, 3)
  assert.deepEqual(save.wallet, old.wallet)
  assert.equal(save.materials.guardian, 1)
})

for (const [boss, id] of [
  [iron, 'ENERGY_BEAM'],
  [iron, 'PLASMA_BURST'],
  [iron, 'MISSILE_BARRAGE'],
  [magma, 'FIREBALL_BURST'],
  [magma, 'MAGMA_RAIN'],
] as const) {
  test('Telegraphed shot hits once and can be dodged / ' + id, () => {
    for (const avoid of [true, false]) {
      const { ai, field, p, h } = arena(boss)
      assert.ok(ai.force(id))
      const amount = ai.action!.a.damage * boss.attack
      for (let j = 0; j < 600; j++) {
        ai.step(dt)
        if (avoid && j === 85) p.position.x += 15
        field.step(dt)
        p.health.tick(dt)
        h.resolve(dt)
        if (j === 84) assert.equal(p.health.value, 100)
      }
      assert.equal(p.health.value, avoid ? 100 : 100 - amount)
    }
  })
}
test('surface locks both regulators only while hot, arm and vent are separate targets', () => {
  const { d, field, breakPart } = arena(magma)
  field.forced = 'HOT'
  field.step(dt)
  for (const id of devices) assert.ok(d.blocked.has(id))
  field.forced = 'COOLING'
  field.step(dt)
  assert.equal(d.blocked.size, 0)
  breakPart('R Vent')
  assert.equal(d.get('R Forearm').fraction, 1)
  assert.equal(d.get('R Shoulder').fraction, 1)
  assert.equal(d.get('L Vent').fraction, 1)
})
test('lava and steam cannot tick twice within one second. Ample recovery at springs', () => {
  const { field, p } = arena(magma)
  p.position.set(-21, 0.9, 20)
  for (let n = 0; n < 120; n++) {
    field.step(dt)
    p.health.tick(dt)
  }
  assert.equal(p.health.value, 86)
  assert.ok(Math.abs(field.heat - 35) < 0.001)
  p.position.set(11, 0.9, 12)
  field.step(3)
  assert.equal(field.heat, 0)
})
