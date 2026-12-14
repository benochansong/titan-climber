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
import { levels, validate } from '../src/HuntRecords'
import { Creature } from '../src/Creature'
import { storm, frost, desert } from '../src/BossConfig'
const dt = 1 / 120
function arena(boss: typeof storm, level: (typeof levels)[number] = 'NORMAL') {
  const t = new TitanController(),
    p = new PlayerController(new ClimbingSystem(t.anchors), new CollisionSystem(t.surfaces), t.wave),
    ai = new TitanAIController(t, p),
    c = new CombatSystem(ai),
    i = new Controls(),
    view = new CameraController(),
    h = new BossEncounterSystem(c)
  p.survival.difficulty = level
  c.damage.boss = h.boss = boss
  c.reset()
  const field = new Creature(h)
  t.reset()
  p.reset()
  p.position.x *= t.root.scale.x
  ai.reset()
  field.spawn()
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
    field.step(dt, i)
    c.before(dt, i)
    p.update(dt, i, view.yaw)
    c.after(dt)
    view.update(dt, p, i)
    i.consume()
    h.resolve(dt)
  }
  const g = { beast: field, field, titan: t, ai, combat: c, view, hunt: h, player: p, input: i, advance }

  function run(seconds: number) {
    for (let k = 0; k < Math.round(seconds / dt); k++) advance(dt)
  }
  function mount(name: string) {
    const a = t.anchors.find((a) => a.active && a.owner === name)!
    p.climb.attach(a, p.position.copy(a.world).addScaledVector(a.normal, 0.53))
    run(0.12)
    return a
  }
  return { g, t, p, i, ai, h, c, events, advance, b: field, run, mount, s: c.destruction }
}
for (const boss of [storm, frost, desert]) {
  test(boss.id + ' routes, moving attachments, damage and four difficulty levels', () => {
    for (const level of levels) {
      const { t, p, c, mount, b, run, ai } = arena(boss, level)
      ai.automatic = false
      assert.equal(new Set(t.parts.map((p) => p.name)).size, t.parts.length)
      assert.equal(new Set(t.anchors.map((a) => a.route)).size, 4)
      for (const a of t.anchors)
        if (a.active && a.forward) assert.ok(a.reachable(a.forward), a.id + ' → ' + a.forward.id)
      for (const z of c.damage.zones.values()) assert.ok(z.max > 0 && Number.isFinite(z.max))
      for (const route of ['A', 'B', 'C', 'D']) {
        const a = t.anchors.find((a) => a.route === route && a.forward)!
        p.climb.attach(a, p.position.copy(a.world).addScaledVector(a.normal, 0.53))
        run(0.22)
        assert.equal(p.climb.current?.id, a.id)
      }
      const a = mount(b.dragon ? 'Tail5' : b.ice ? 'Leg1' : 'Leg4')
      run(0.72)
      assert.ok(Math.abs(a.world.distanceTo(p.position) - 0.53) < 0.02)
      assert.ok(!c.damage.open('Primary'))
      b.dispose()
      assert.equal(t.variant, 'stone')
      assert.ok(c.damage.get('Chest Lower'))
    }
  })
  const all = [...boss.phases[0].attacks, ...boss.phases[3].attacks]
  assert.equal(new Set(all).size, 20)
  for (const [n, id] of all.entries())
    test(boss.id + ' telegraph, active, recovery / ' + id, () => {
      const { ai, p, b, run, t } = arena(boss)
      ai.automatic = false
      p.health.invincible = true
      ai.selector.pressure.phase = boss.phases[n >= 15 ? 3 : 0]
      assert.ok(ai.force(id))
      const x = ai.action!
      assert.ok(x.warning >= 0.9)
      run(x.warning - 0.2)
      assert.ok(!x.started && !x.hit)
      run(0.6)
      assert.ok(x.active && b.shape)
      assert.ok(t.parts.every((p) => p.motion.attack === id && Number.isFinite(p.motion.velocity.length())))
      run(2.6)
      assert.ok(x.done)
      run(5)
      assert.equal(ai.action, undefined)
    })
  test(boss.id + ' 30 and 60Hz frame batches keep the same joint trajectory', () => {
    function sample(fps: number) {
      const { p, t, ai, advance, mount, b } = arena(boss)
      ai.automatic = false
      const a = mount(b.dragon ? 'Wing-1:0' : b.ice ? 'Spine' : 'Tail3')
      for (let j = 0; j < fps * 4; j++) for (let k = 0; k < 120 / fps; k++) advance(dt)
      return [p.position.toArray(), a.world.toArray(), t.anchors.length, p.grip.value]
    }
    assert.deepEqual(sample(30), sample(60))
  })
}
test('airframe degradation and one way landing', () => {
  const { ai, b, s, run, p, c, mount, i } = arena(storm)
  ai.automatic = false
  mount('WingArmor0')
  run(4.3)
  assert.ok(b.speed > 12)
  s.reduce('Port')
  assert.equal(b.lost, 0)
  s.reduce('WingArmor0')
  s.reduce('Port')
  run(0.25)
  assert.ok(!b.landed && b.speed < 12 && !b.allowed('SKY_DIVE'))
  s.reduce('WingArmor1')
  s.reduce('Starboard')
  assert.ok(!c.damage.open('Chest'))
  i.hold = true
  run(5.5)
  assert.ok(c.damage.open('Chest') && b.landed && b.lost === 2 && p.health.value > 0)
  assert.ok(!b.allowed('WING_SHAKE'))
})
test('wind changes the airborne trajectory and lightning has a local warning', () => {
  const { ai, b, p, run } = arena(storm)
  ai.automatic = false
  p.position.set(10, 16, 8)
  p.fsm.enter('FALLING')
  b.hazards.forced = 3
  run(0.25)
  assert.ok(p.velocity.x > 1)
  p.reset()
  assert.ok(ai.force('LIGHTNING_STRIKE'))
  run(1)
  assert.equal(p.health.value, 100)
  run(1.6)
  assert.equal(p.health.value, 80)
})
test('ice, freeze recovery, heater cooldown, broken shell and fresh holds', () => {
  const { ai, b, run, mount, s, p } = arena(frost)
  ai.automatic = false
  const a = mount('Leg1')
  const z = b.hazards
  z.frost = 100
  run(0.1)
  assert.ok(z.frozen > 0)
  z.heat()
  assert.equal(z.frozen, 0)
  assert.equal(z.heater, 1)
  z.heat()
  assert.equal(z.heater, 1)
  run(1)
  assert.ok(z.frost > 60 && !p.fsm.airborne)
  mount('Port')
  run(1.1)
  assert.ok(z.frost < 60)
  s.reduce('Back')
  assert.ok(b.t.anchors.some((a) => a.terrain === 'EXPOSED ROCK'))
  assert.ok(a.active)
  s.reduce('Port')
  assert.ok(!b.open('Chest'))
  s.reduce('Starboard')
  assert.ok(b.open('Chest'))
})
test('burrow releases attachments, then individual leg, claw and tail failures gate attacks', () => {
  const { ai, b, run, s, mount, p } = arena(desert)
  ai.automatic = false
  mount('Tail5')
  assert.ok(ai.force('SAND_BURROW'))
  run(4.4)
  assert.ok(!p.climb.active && p.position.y >= 0.89 && !b.t.anchors.some((a) => a.active))
  run(3)
  assert.ok(b.t.anchors.some((a) => a.active))
  s.reduce('Leg1')
  assert.equal(b.legsLost, 1)
  for (let j = 2; j <= 8; j++) s.reduce('Leg' + j)
  assert.equal(b.mobility, 0)
  assert.ok(!b.allowed('DESERT_CHARGE') && !b.allowed('SAND_BURROW'))
  s.reduce('L Pincer')
  assert.ok(!b.allowed('DOUBLE_CRUSH') && b.allowed('STEEL_PINCER'))
  s.reduce('R Pincer')
  s.reduce('Stinger')
  assert.ok(!b.allowed('LAST_PINCER') && !b.allowed('TERMINAL_STINGER') && b.allowed('FINAL_REAPER_FIELD'))
})
test('legacy magma archive keeps its wallet and opens the new hunt', () => {
  const data = validate({
    version: 2,
    wallet: [67, 2, 8, 30],
    records: { 'magma-NORMAL': { best: 88, count: 3, fastest: 90 } },
    materials: { magma: 3 },
  })
  assert.deepEqual(data.wallet, [67, 2, 8, 30])
  assert.ok(data.unlocked.includes('storm'))
  assert.equal(data.materials.magma, 3)
})
test('a predicted avalanche deals local damage, a distant climber remains safe', () => {
  for (const dodge of [false, true]) {
    const { p, ai, run } = arena(frost)
    ai.automatic = false
    p.position.x = 16
    assert.ok(ai.force('ICE_AVALANCHE'))
    run(0.75)
    assert.equal(p.health.value, 100)
    if (dodge) p.position.x = -16
    run(3.6)
    assert.equal(p.health.value === 100, dodge)
  }
})
test('animated jaws can hit an occupied pincer, distant ground is safe', () => {
  for (const near of [true, false]) {
    const { p, ai, run, mount, b } = arena(desert)
    ai.automatic = false
    if (near) mount('L Pincer')
    assert.ok(ai.force('DOUBLE_CRUSH'))
    run(0.9)
    assert.equal(p.health.value, 100)
    run(4.15)
    assert.equal(p.health.value < 100, near)
    assert.equal(b.claws.length, 2)
  }
})
test('breakage unlocks a physical underside route and falling ice', () => {
  for (const boss of [storm, frost, desert]) {
    const { b, s, run, ai } = arena(boss)
    ai.automatic = false
    assert.ok(b.rail.every((a) => !a.active))
    if (b.mech) for (const id of ['Leg2', 'Leg3', 'Leg4']) s.reduce(id)
    else s.reduce('Back')
    run(0.2)
    assert.ok(b.rail.every((a) => a.active && a.connectable))
    if (b.ice) assert.ok(b.hazards.shards.some((s) => s.life > 0))
  }
})
test('beast flight and tail rope track real moving anchors before release', () => {
  for (const boss of [storm, desert]) {
    const { b, ai, p, run } = arena(boss)
    ai.automatic = false
    const anchor = b.t.anchors.find((a) => a.owner === 'Tail4')!
    p.position.copy(anchor.world).addScaledVector(anchor.normal, 4)
    p.hook.latch(anchor)
    run(0.22)
    assert.ok(p.hook.connected)
    assert.ok(p.hook.head.distanceTo(anchor.world) < 0.01)
    assert.ok(Number.isFinite(p.hook.rope.load))
    p.hook.release(false, true)
    assert.ok(!p.hook.connected)
  }
})
test('three archive entries, repeat rewards, idempotence and next unlocks', () => {
  const { h, c } = arena(storm)
  const data = h.records.data
  data.unlocked.push('storm')
  const sample = {
    ...h.tally,
    ...c.p.survival.score,
    level: 'NORMAL' as const,
    broken: ['Final'],
    exposed: true,
    time: 123,
  }
  for (const boss of [storm, frost, desert]) {
    const first = h.records.grant(boss.id, boss, sample as import('../src/HuntRecords').Stats, 48)
    assert.ok(first?.first && first.unlocked)
    assert.deepEqual(first.reward, boss.reward)
    assert.equal(h.records.grant(boss.id, boss, sample as import('../src/HuntRecords').Stats, 48), undefined)
    const repeat = h.records.grant(boss.id + '-2', boss, sample as import('../src/HuntRecords').Stats, 48)
    assert.equal(repeat?.reward[1], boss === storm ? 1 : 2)
    assert.equal(h.records.data.materials[boss.id], 2)
  }
  assert.ok(h.records.data.unlocked.includes('abyss'))
})
