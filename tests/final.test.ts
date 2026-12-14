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
import { abyss, god } from '../src/BossConfig'
const dt = 1 / 120
function arena(boss: typeof abyss, level: (typeof levels)[number] = 'NORMAL') {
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
  view.track(p, field.entry()!.world)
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

import { GravityFields, modes, waterLevel } from '../src/MotionField'
import { Vector3 } from 'three'
import { capture } from '../src/HuntRecords'

for (const boss of [abyss, god]) {
  const all = [...new Set(boss.phases.flatMap((v) => v.attacks))]
  assert.equal(all.length, boss === abyss ? 20 : 28)
  for (const id of all)
    test(boss.id + ' warning / active / recovery ' + id, () => {
      const { b, p, ai, run, t } = arena(boss)
      ai.automatic = false
      p.health.invincible = true
      ai.selector.pressure.phase = boss.phases.find((p) => p.attacks.includes(id))!
      assert.ok(ai.force(id))
      const x = ai.action!
      run(0.15)
      assert.ok(!x.started && b.hazards.radius > 0)
      run(x.warning)
      assert.ok(x.active && t.parts.every((p) => Number.isFinite(p.motion.velocity.length())))
      run(x.a.duration)
      assert.ok(x.done)
      run(x.recovery + 0.1)
      assert.equal(ai.action, undefined)
      b.dispose()
    })
  test(boss.id + ' routes, frame batches and disposal', () => {
    function sample(fps: number) {
      const { t, b, p, advance, ai } = arena(boss)
      ai.automatic = false
      const a = b.entry()!
      p.climb.attach(a, p.position.copy(a.world).addScaledVector(a.normal, 0.53))
      for (let j = 0; j < fps * 2; j++) for (let k = 0; k < 120 / fps; k++) advance(dt)
      assert.equal(a, p.climb.current)
      assert.ok(Math.abs(a.world.distanceTo(p.position) - 0.53) < 0.02)
      assert.equal(
        new Set(t.anchors.filter((a) => a.titanId !== 'field').map((a) => a.route)).size,
        b.ocean ? 4 : 5,
      )
      const result = [p.position.toArray(), p.grip.value, p.field!.oxygen]
      b.dispose()
      assert.equal(p.field, undefined)
      assert.equal(t.variant, 'stone')
      return result
    }
    assert.deepEqual(sample(30), sample(60))
  })
  test(boss.id + ' dependencies at all difficulties, no bypass or debug rewards', () => {
    for (const level of levels) {
      const { b, h, s, ai } = arena(boss, level)
      ai.automatic = false
      s.reduce('Final')
      assert.ok(!b.dead('Final'))
      for (let n = 2; n <= boss.phases.length; n++) {
        b.end!.reach(n)
        assert.equal(h.phase, n)
        if (n < boss.phases.length) assert.ok(!b.open('Final'))
      }
      assert.equal(h.state, 'FINAL_STRIKE')
      for (let j = 0; j < 6; j++) h.cinema(42)
      assert.equal(h.state, 'RESULT_SCREEN')
      assert.ok(!h.receipt)
      assert.equal(h.records.data.paid.length, 0)
      b.dispose()
    }
  })
}
test('independent nine-link tentacles retain local attachments, severing organs disables attacks', () => {
  const { b, p, ai, s, run } = arena(abyss)
  ai.automatic = false
  p.health.invincible = true
  assert.equal(b.tendrils.length, 8)
  for (const [j, l] of b.tendrils.entries()) {
    assert.equal(l.length, 9)
    const a = l[4].userData.rig.holds[0]
    p.climb.attach(a, p.position.copy(a.world).addScaledVector(a.normal, 0.53))
    run(0.58)
    assert.ok(Math.abs(p.position.distanceTo(a.world) - 0.53) < 0.02)
    s.reduce('Joint' + j)
    assert.ok(!b.dead('Joint' + j))
    s.reduce('TentacleArmor' + j)
    s.reduce('Joint' + j)
    s.reduce('Organ' + j)
    assert.ok(b.dead('Joint' + j))
  }
  assert.equal(b.end!.live, 0)
  assert.ok(!b.allowed('TENTACLE_SLAM') && !b.allowed('ABYSS_SWEEP'))
  assert.ok(b.allowed('BLACK_WATER'))
})
test('oxygen drains once, recovers at air pockets and surface, preserves rescue window', () => {
  const { p, b, ai, i, run } = arena(abyss)
  ai.automatic = false
  const f = b.end!.field
  p.position.set(0, 77, 44)
  f.support = undefined
  run(1)
  assert.ok(Math.abs(f.oxygen - 98.8) < 0.001)
  i.run = true
  run(1)
  assert.ok(Math.abs(f.oxygen - 96.4) < 0.001)
  f.oxygen = 0
  run(2.1)
  assert.equal(p.health.value, 80)
  p.position.copy(f.decks[5].group.position).y += 1
  run(0.5)
  assert.ok(f.oxygen > 7)
  f.capsule()
  f.capsule()
  assert.equal(f.capsules, 2)
  p.position.y = waterLevel(f.b.end!.clock, p.position.x, p.position.z) + 0.1
  run(0.5)
  assert.ok(f.oxygen > 56)
})
test('sinking removes collision and grapple, protected supply remains', () => {
  const { b, run, ai } = arena(abyss)
  ai.automatic = false
  const f = b.end!.field
  f.sink(0)
  f.sink(1)
  run(3.25)
  assert.equal(f.decks[0].state, 'STABLE')
  assert.equal(f.decks[1].anchor.active, false)
  assert.equal(f.decks[1].mesh.layers.mask, 0)
})
test('gravity priorities, linked generators, expiry, interpolation and bounded acceleration', () => {
  const f = new GravityFields(),
    point = new Vector3()
  f.fields.push(
    { id: 'a', mode: 'HIGH', point, priority: 1, expires: 7, radius: 20 },
    { id: 'b', mode: 'REVERSE', point, priority: 2, expires: 7, radius: 20, source: 'Port' },
  )
  f.update(dt, point, 0, 'NORMAL', () => false)
  assert.equal(f.mode, 'REVERSE')
  assert.ok(f.vector.y < 0)
  f.update(1, point, 1, 'NORMAL', () => true)
  assert.equal(f.mode, 'HIGH')
  f.update(1, point, 8, 'NORMAL', () => false)
  assert.equal(f.mode, 'NORMAL')
  const { b, p, run, ai, g } = arena(god)
  ai.automatic = false
  p.health.invincible = true
  for (const mode of modes) {
    b.end!.field.gravity.override = mode
    run(1.45)
    assert.ok(p.velocity.length() < 37)
    assert.ok(Math.abs(g.view.camera.quaternion.length() - 1) < 0.01)
  }
})
test('landing and carry on a moving plate, rope during gravity changes', () => {
  const { b, p, run, ai } = arena(god)
  ai.automatic = false
  const f = b.end!.field,
    d = f.decks[2]
  p.position.copy(d.group.position).y += 1.1
  run(0.9)
  assert.equal(f.support?.id, d.id)
  assert.ok(d.group.position.distanceTo(p.position) < 1.3)
  p.position.copy(d.anchor.world).y += 4
  p.hook.latch(d.anchor)
  f.gravity.override = 'SIDE'
  run(0.42)
  assert.ok(p.hook.connected && Number.isFinite(p.hook.rope.load))
})
test('transformation preserves socket progress, ascended bridge and emergency stations', () => {
  const { b, s, ai, run, p, mount } = arena(god)
  ai.automatic = false
  const e = b.end!
  e.reach(4)
  mount('Legacy')
  run(3.6)
  assert.equal(e.form, 1)
  assert.ok(b.dead('Port') && b.dead('Node'))
  assert.ok(!b.nodes.get('Bridge0')!.visible)
  s.reduce('Legacy')
  mount('Chest')
  e.reach(6)
  run(4)
  assert.equal(e.form, 2)
  assert.equal(p.climb.current?.owner, 'Chest')
  assert.ok(b.nodes.get('Bridge0')!.visible && e.field.decks[20].anchor.active)
  assert.equal(e.stage, 4)
  assert.ok(!b.allowed('INFERNO_FIELD'))
})
test('old desert clear -> last two rewards and exactly one campaign bonus after reload', () => {
  const { h, c } = arena(god)
  h.records.data = validate({
    version: 2,
    records: { 'desert-NORMAL': { count: 1, best: 82, fastest: 900 } },
    wallet: [123, 2, 4, 8],
  })
  const sample = { ...capture(c, h.tally, 112), broken: ['Final'], exposed: true }
  const ocean = h.records.grant('1', abyss, sample, 48)
  assert.deepEqual(ocean?.reward, abyss.reward)
  const first = h.records.grant('2', god, sample, 49, 'BLADE', true)
  assert.deepEqual(first?.reward, [25000, 15, 120, 10000])
  h.records.data = validate(JSON.parse(JSON.stringify(h.records.data)))
  assert.equal(h.records.grant('2', god, sample, 49), undefined)
  assert.ok(h.records.data.campaign.date && h.records.data.campaign.escape)
  assert.equal(h.records.data.campaign.weapon, 'BLADE')
  assert.equal(h.records.grant('3', god, sample, 49, 'HAMMER')?.reward[0], 15000)
  assert.equal(h.records.data.wallet[0], 47623)
  assert.ok(!h.records.data.unlocked.includes(''))
})

test('both moving D routes retain the transfer to the crown during rotation', () => {
  const { b, ai } = arena(god)
  ai.automatic = false
  b.end!.reach(6)
  let links = 0
  for (let j = 0; j < 240; j++) {
    b.end!.field.gravity.roll = Math.sin(j * 0.21) * 0.5
    b.pose(0.1)
    for (const a of b.t.anchors)
      if (a.route === 'D' && a.active && a.forward?.active) {
        assert.ok(a.reachable(a.forward), a.id + ' to ' + a.forward.id)
        links++
      }
  }
  assert.ok(links > 240)
  b.dispose()
})
