import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { TitanController } from '../src/TitanController'
import { TitanAIController } from '../src/TitanAIController'
import { PlayerController } from '../src/PlayerController'
import { ClimbingSystem } from '../src/ClimbingSystem'
import { CollisionSystem } from '../src/CollisionSystem'
import { CombatSystem } from '../src/CombatSystem'
import { Controls } from '../src/InputManager'
import { momentum, type Hit } from '../src/PartDamage'
function setup() {
  const t = new TitanController(),
    p = new PlayerController(new ClimbingSystem(t.anchors), new CollisionSystem(t.surfaces), t.wave)
  const ai = new TitanAIController(t, p),
    c = new CombatSystem(ai),
    i = new Controls(),
    hits: Hit[] = [],
    events: string[] = []
  ai.reset()
  ai.automatic = false
  c.subscribe((e, h) => {
    events.push(e)
    if (h && e === 'ON_ATTACK_HIT') hits.push(h)
  })
  const dt = 1 / 120
  function step(seconds: number) {
    for (let j = 0; j < Math.round(seconds * 120); j++) {
      ai.step(dt)
      c.before(dt, i)
      p.update(dt, i, 0)
      c.after(dt)
      i.consume()
    }
  }
  const mount = (name = 'R Knee', rest = false) => {
    const a = t.anchors.find(
      (a) => a.route === 'A' && (rest ? a.rest && a.part.name === name : a.part.name === name),
    )!
    p.position.copy(a.world).addScaledVector(a.normal, 0.53)
    p.climb.attach(a, p.position)
    step(0.65)
    return a
  }
  const target = (x = 2.45, y = 0.9, z = 6) => {
    p.position.set(x, y, z)
    p.hook.aim.direction.set(0, 0, -1)
    p.hook.aim.origin.copy(p.position)
    p.hook.aim.origin.y += 0.34
  }
  const swing = (duration = 0.5) => {
    i.attack = true
    step(duration)
  }
  return { t, p, ai, i, c, hits, step, mount, target, swing, events }
}
test('blade chain costs grip and maintains attachment and left support', () => {
  const { c, mount, step, p, swing, hits } = setup()
  const a = mount(),
    g = p.grip.value
  swing(0.15)
  assert.equal(p.climb.limbs.contacts[1].planted, false)
  assert.ok(p.climb.limbs.contacts[0].planted)
  step(0.35)
  swing()
  swing()
  assert.deepEqual(
    hits.map((h) => h.stage),
    [1, 2, 3],
  )
  assert.equal(c.action, undefined)
  assert.ok(p.grip.value < g - 11)
  assert.equal(p.climb.current, a)
  assert.ok(p.climb.limbs.contacts[1].planted)
  assert.ok(hits.every((h) => h.partId === 'R Knee'))
})
test('shared hit validation, armor and visible core, valid damage only once', () => {
  const { t, c, target, swing, hits } = setup()
  target()
  swing()
  assert.equal(hits.length, 1)
  const dir = new Vector3(0, 0, -1)
  const h = c.damage.cast(new Vector3(0, 21.3, 14), dir, 40)!
  assert.equal(h.part, t.chest)
  assert.equal(c.damage.surface(h, false), 'ARMORED_CORE')
  assert.equal(c.damage.surface(h, true), 'ARMORED_CORE')
  assert.equal(c.damage.resolve(hits[0], h, dir, new Vector3(), 1 / 120, false), undefined)
  const armor = c.damage.resolve({ ...hits[0], serial: 88 }, h, dir, new Vector3(), 1 / 120, false)!
  c.damage.get('Chest').detach()
  c.damage.get('Chest Lower').detach()
  const inner = c.damage.cast(new Vector3(0, 21.3, 14), dir, 40)!
  assert.equal(c.damage.surface(inner, true), 'EXPOSED_CORE')
  const weak = c.damage.resolve(
    { ...hits[0], technique: 'AERIAL_SHOT', serial: 89 },
    inner,
    dir,
    new Vector3(),
    1 / 120,
    true,
  )!
  assert.ok(weak.damage >= armor.damage * 3)
})
test('hammer charge caps and interruption is free', () => {
  const { p, c, i, step, hits, target } = setup()
  target()
  c.equip(1)
  step(0.25)
  i.attack = i.attacking = true
  step(2.5)
  assert.equal(c.progress, 1)
  assert.equal(p.energy, 100)
  i.attacking = false
  i.released = true
  step(0.5)
  assert.equal(hits[0]?.base, 110)
  assert.equal(p.energy, 80)
  step(1)
  i.attack = i.attacking = true
  step(0.4)
  p.survival.damage(4, 'IMPACT_DAMAGE')
  assert.equal(c.charging, false)
  assert.equal(c.spent, 20)
})
test('ranged shots take time and cannot pass through disabled targets', () => {
  for (const idx of [2, 3]) {
    const { c, step, swing, hits, target } = setup()
    target(2.45, 0.9, 23)
    c.equip(idx)
    step(0.2)
    swing(0.08)
    assert.equal(hits.length, 0)
    step(0.32)
    assert.equal(hits.length, 1)
    assert.equal(hits[0].momentum, 1)
    assert.equal(c.spent, idx === 2 ? 3 : 1.5)
    c.damage.zones.get(hits[0].partId)!.attackable = false
    swing(0.5)
    assert.equal(hits.length, 1)
  }
})
test('one hand, slip and reserve block attacks, standard blade remains free', () => {
  const { p, c, step, mount, swing } = setup()
  mount()
  p.survival.setRisk('ONE_HAND_HANG')
  for (const k of [1, 2, 4]) {
    c.weapon = k
    assert.ok(c.ready)
  }
  c.weapon = 3
  p.survival.energy = 8
  assert.ok(c.ready)
  c.weapon = 0
  assert.equal(c.ready, '')
  swing(0.1)
  assert.ok(c.action)
  p.survival.setRisk('SLIPPING')
  step(0.05)
  assert.ok(c.ready)
  assert.equal(c.action, undefined)
})
test('bomb cancel, local binding, blast and nearby player risk', () => {
  const { p, c, i, mount, step, hits } = setup()
  mount()
  i.bomb = true
  step(0.35)
  assert.ok(c.install > 0)
  i.bomb = true
  step(0.1)
  assert.equal(c.stock, 3)
  i.bomb = true
  step(0.95)
  assert.equal(c.stock, 2)
  const b = c.bombs[0]
  step(1)
  assert.ok(b.hit.local.clone().applyMatrix4(b.hit.part.matrixWorld).distanceTo(b.hit.point) < 0.001)
  step(2)
  assert.equal(c.bombs.length, 0)
  assert.ok(hits.length > 0)
  assert.ok(p.health.value < 100)
  assert.equal(new Set(hits.map((h) => h.partId)).size, hits.length)
})
test('relative velocity tiers are bounded even for corrupt speeds', () => {
  assert.deepEqual(
    [0, 5, 10, 20, 30, 40, 999, Infinity].map((v) => momentum(v, 1)),
    [1, 1.2, 1.5, 2, 2.5, 3, 3, 1],
  )
})
test('spear accelerates through free flight and an angled miss preserves fall damage', () => {
  for (const miss of [false, true]) {
    const { p, c, step, target, hits, swing } = setup()
    target(1.5, 21, 11)
    p.fsm.enter('FALLING')
    p.hook.released = true
    p.velocity.set(0, 0, -8)
    c.weapon = 4
    if (miss) p.hook.aim.direction.z = 1
    swing(0.62)
    if (miss) {
      assert.equal(hits.length, 0)
      step(1.3)
      assert.ok(p.health.value < 100)
    } else {
      assert.equal(hits.length, 1)
      assert.ok(hits[0].momentum > 1)
      assert.equal(c.spent, 20)
    }
  }
})
test('perfect resistance opens one counter and overdrive expires without refill', () => {
  const { c, ai, p, step, i, mount, hits, swing } = setup()
  mount()
  ai.force('LEG_SHAKE')
  step(1.12)
  i.hold = true
  step(0.33)
  assert.equal(c.bonus, 2)
  i.hold = false
  step(0.4)
  swing()
  assert.equal(hits[0]?.counter, 2)
  assert.equal(c.counter, 0)
  c.gauge = 100
  i.special = true
  step(0.1)
  swing()
  assert.ok(hits.at(-1)!.boost)
  assert.equal(c.gauge, 0)
  assert.ok(p.survival.overdrive)
  p.survival.damage(10, 'IMPACT_DAMAGE')
  assert.equal(p.health.value, 90)
  step(7.6)
  assert.equal(c.drive, 0)
  assert.ok(!p.survival.overdrive)
})

test('swing release and momentum weakpoint hit', () => {
  const { p, c, t, i, step, ai, hits } = setup()
  const a = t.anchors.find((a) => a.id === 'AR-88')!
  p.position.set(1.75, 14, 14)
  p.velocity.set(0, -7, -5)
  p.hook.latch(a)
  p.fsm.enter('GRAPPLE_SWINGING')
  p.hook.aim.origin.set(1.75, 13, 19)
  p.hook.aim.direction.set(0, 0.18, -1).normalize()
  c.weapon = 4
  step(40 / 120)
  i.fire = true
  step(5 / 120)
  i.attack = true
  step(54 / 120)
  assert.equal(hits[0]?.technique, 'THUNDER_DIVE')
  assert.ok(hits[0].momentum >= 1.5 && hits[0].exposed)
  assert.equal(ai.titan, t)
})
test('all difficulties have a viable free blade, switch does not bypass cooldown', () => {
  const { p, c, i, target, swing, step, hits } = setup()
  for (const level of ['NOVICE', 'NORMAL', 'VETERAN', 'NIGHTMARE'] as const) {
    p.survival.difficulty = level
    p.survival.energy = 0
    target()
    swing(0.12)
    assert.ok(c.action)
    assert.equal(c.spent, 0)
    i.equip = 2
    step(0.08)
    assert.equal(c.weapon, 0)
    step(0.35)
    assert.equal(c.weapon, 2)
    step(0.25)
    c.equip(0)
    step(0.25)
  }
  assert.equal(hits.length, 4)
})
test('only a near wave dodge earns a counter, only once', () => {
  const { ai, p, c, i, step, events } = setup()
  p.position.set(2.45, 0.9, 10)
  ai.force('STONE_STOMP')
  step(1.98)
  i.jump = true
  step(0.95)
  assert.ok(c.counter > 0)
  assert.equal(events.filter((e) => e === 'ON_COUNTER_READY').length, 1)
  step(3.2)
  p.position.set(2.45, 0.9, 29)
  ai.force('STONE_STOMP')
  step(3)
  assert.equal(c.counter, 0)
  assert.equal(events.filter((e) => e === 'ON_COUNTER_READY').length, 1)
})
test('shots, charge, score chain, bombs and active abilities reset with no duplicated events', () => {
  const { c, target, i, step, events } = setup()
  for (let n = 0; n < 20; n++) {
    target(2.4, 0.9, 22)
    c.weapon = 3
    c.gauge = 100
    i.special = i.attack = true
    step(0.06)
    assert.ok(c.shots.some((s) => s.remaining > 0))
    c.reset()
    assert.equal(c.drive + c.chain + c.bombs.length, 0)
    assert.ok(c.shots.every((s) => !s.remaining))
  }
  assert.equal(events.filter((e) => e === 'ON_WEAPON_ATTACK').length, 20)
})
test('player and target travelling together have no extra damage', () => {
  const { c, hits, target, swing, t } = setup()
  target()
  swing()
  const d = new Vector3(0, 0, -1),
    v = d.clone().multiplyScalar(34)
  const h = c.damage.cast(new Vector3(0, 21.3, 14), d, 40)!
  t.chest.surface.userData.previousWorld.copy(t.chest.matrixWorld).elements[14] += 34 / 120
  const result = c.damage.resolve({ ...hits[0], weapon: 'SPEAR', serial: 99 }, h, d, v, 1 / 120, false)!
  assert.ok(result.relative < 0.01)
  assert.equal(result.momentum, 1)
})

import { CameraController } from '../src/CameraController'
test('chest slash, evade hand, grapple swing, spear thrust, refire and resume climbing without repositioning', () => {
  const { p, t, ai, i, c, hits, events } = setup(),
    view = new CameraController(),
    dt = 1 / 120
  const a = t.anchors.find((a) => a.id === 'AR-88')!
  p.climb.attach(a, p.position.copy(a.world).addScaledVector(a.normal, 0.53))
  view.reset(p)
  const tick = (duration: number) => {
    for (let k = 0; k < Math.round(120 * duration); k++) {
      ai.step(dt)
      c.before(dt, i)
      p.update(dt, i, view.yaw)
      c.after(dt)
      view.update(dt, p, i)
      i.consume()
    }
  }
  tick(0.8)
  i.attack = true
  tick(0.6)
  assert.equal(hits[0].partId, 'Chest')
  ai.force('SWEEPING_HAND')
  const sweep = ai.action!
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
  assert.equal(hits[1].technique, 'THUNDER_DIVE')
  assert.ok(hits[1].momentum > 1)
  i.fire = true
  tick(0.1)
  assert.ok(p.hook.connected)
  i.grab = true
  tick(0.7)
  assert.ok(sweep.done && !sweep.hit)
  assert.equal(p.health.value, 100)
  assert.ok(p.climb.current)
  const here = p.climb.current
  i.y = 1
  tick(0.7)
  assert.ok(p.climb.target || here !== p.climb.current)
  assert.ok(events.includes('ON_TITAN_PART_HIT'))
})
test('hammer free fall miss neither cancels landing nor clears impact damage', () => {
  const { p, c, target, swing, step, hits } = setup()
  target(-16, 17, 16)
  p.fsm.enter('FALLING')
  c.weapon = 1
  swing(0.8)
  step(1.3)
  assert.equal(hits.length, 0)
  assert.equal(p.health.last, 'FALL_DAMAGE')
  assert.ok(p.health.value < 100 && p.height === 0)
})
test('moving aerial shots and blade swings do not cancel a connected rope', () => {
  for (const weapon of [0, 2, 3]) {
    const { p, c, t, step, swing } = setup()
    const a = t.anchors.find((a) => a.id === 'AR-88')!
    p.position.copy(a.world)
    p.position.z += 8
    p.hook.latch(a)
    p.fsm.enter('GRAPPLE_SWINGING')
    c.weapon = weapon
    step(0.1)
    swing(0.16)
    assert.equal(c.action?.strike.technique, 'SWING_ATTACK')
    assert.equal(p.hook.anchor, a)
    assert.ok(Number.isFinite(p.hook.rope.load))
  }
})
