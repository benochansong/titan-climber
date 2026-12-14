import test from 'node:test'
import assert from 'node:assert/strict'
import { Controls } from '../src/InputManager'
import { CameraController } from '../src/CameraController'
import { Vector3 } from 'three'
import { TitanController } from '../src/TitanController'
import { TitanAIController } from '../src/TitanAIController'
import { PlayerController } from '../src/PlayerController'
import { ClimbingSystem } from '../src/ClimbingSystem'
import { CollisionSystem } from '../src/CollisionSystem'
import { CombatSystem } from '../src/CombatSystem'
import { weapons, bomb, type Strike } from '../src/CombatConfig'
import { tuning } from '../src/Structure'
import type { Difficulty } from '../src/SurvivalConfig'

function setup(level: Difficulty = 'NORMAL') {
  const t = new TitanController(),
    p = new PlayerController(new ClimbingSystem(t.anchors), new CollisionSystem(t.surfaces), t.wave),
    ai = new TitanAIController(t, p)
  p.survival.difficulty = level
  ai.reset()
  ai.automatic = false
  const c = new CombatSystem(ai),
    d = c.damage,
    s = c.destruction,
    get = (id: string) => d.get(id)
  function step(sec: number) {
    for (let j = 0; j < Math.round(sec * 120); j++) {
      ai.step(1 / 120)
      s.step(1 / 120)
    }
  }
  const strike: Strike = {
    base: 20,
    aim: false,
    charged: false,
    combo: 1,
    scale: 1,
    stage: 1,
    serial: 1,
    boost: false,
    counter: 1,
    penetration: 1,
    weapon: 'BLADE',
    technique: 'CLIMB_ATTACK',
  }
  function ray(id: string) {
    const z = get(id),
      dir = new Vector3(0, 0, -Math.sign(z.center.z)).transformDirection(z.part.matrixWorld)
    const pos = z.center.clone().applyMatrix4(z.part.matrixWorld).addScaledVector(dir, -4)
    const hit = d.cast(pos, dir, 9)!
    assert.ok(hit)
    return { hit, dir }
  }
  const hit = (id: string, opts: Partial<Strike> = {}) => {
    const r = ray(id)
    return d.resolve({ ...strike, ...opts }, r.hit, r.dir, new Vector3(), 1 / 120, false)
  }
  return { p, t, c, d, s, ai, step, ray, hit, get }
}
test('invalid multipliers and overflow cannot damage a part or consume a valid contact', () => {
  const { hit, get } = setup()
  const z = get('Chest')
  for (const options of [
    { base: Infinity },
    { base: Number.MAX_VALUE, scale: 8, penetration: 0.1 },
    { scale: NaN },
    { penetration: -1 },
    { counter: Infinity },
  ]) {
    assert.equal(hit('Chest', options), undefined)
    assert.equal(z.fraction, 1)
  }
  assert.ok(hit('Chest'))
  assert.equal(hit('Chest'), undefined)
})
test('five plates share 600 capacity, separate left/right, first visible surface, six penetration factors exactly once', () => {
  const { d, hit, get } = setup()
  assert.equal(
    [...d.zones.values()].filter((z) => z.id.startsWith('Chest')).reduce((v, z) => v + z.max, 0),
    600,
  )
  for (const [i, w] of [...weapons, { id: 'BOMB' as const, breakScale: bomb.breakScale }].entries()) {
    const before = get('Chest').durability
    const h = hit('Chest', { weapon: w.id, penetration: w.breakScale, serial: i })!
    assert.equal(h.partId, 'Chest')
    assert.equal(h.impulse, h.damage * [1, 1.8, 0.7, 0.45, 1.4, 2][i])
    assert.ok(Math.abs(before - h.remaining - h.impulse) < 1e-5)
    assert.equal(hit('Chest', { serial: i }), undefined)
  }
  hit('R Knee', { serial: 200 })
  assert.equal(get('L Knee').fraction, 1)
  assert.ok(get('R Knee').fraction < 1)
})
test('stages crossed by a single impact pay only once, physical cover persists until separation', () => {
  const { get, d, hit, step, ray, s } = setup()
  const z = get('Chest')
  const front = ray('Chest').hit
  assert.equal(front.panel, 'Chest')
  hit('Chest', { base: 4000 })
  assert.equal(z.durability, 0)
  assert.equal(s.score, 200)
  assert.equal(hit('Chest', { serial: 2 }), undefined)
  assert.ok(z.plate!.visible && !s.ready)
  assert.deepEqual(
    s.log
      .filter((e) =>
        ['ON_PART_CRACKED', 'ON_PART_DAMAGED', 'ON_PART_CRITICAL', 'ON_PART_DESTROYED'].includes(e.type),
      )
      .map((e) => e.stage),
    ['CRACKED', 'DAMAGED', 'CRITICAL', 'DESTROYED'],
  )
  step(1.7)
  assert.equal(z.plate!.layers.mask, 0)
  assert.ok(!z.plate!.visible && ray('Chest').hit.distance > front.distance)
  assert.equal(s.status('Primary'), 'PARTIALLY_EXPOSED')
  assert.equal(d.zone(front), z)
  assert.equal(hit('Primary', { serial: 3 }), undefined)
  assert.equal(get('Primary').fraction, 1)
  assert.equal(new Set(s.log.map((e) => e.id)).size, s.log.length)
})
test('scanner range, cost, timeout and cooldown cannot open a hidden core', () => {
  const { p, d, s, step } = setup()
  p.position.set(0, 1, 80)
  assert.ok(s.scan() && !s.scan())
  step(0.2)
  assert.equal(s.status('Primary'), 'HIDDEN')
  p.position.set(0, 15, 10)
  step(0.1)
  assert.equal(p.survival.energy, 95)
  assert.equal(s.status('Primary'), 'DETECTED')
  assert.ok(!d.open('Primary'))
  step(5)
  assert.equal(s.scanTime, 0)
  assert.ok(!s.scan())
  step(7)
  assert.ok(s.scan())
})
for (const mode of Object.keys(tuning) as Difficulty[])
  test(
    mode + ' actual panel and core casts, optional joints intact, head-first cannot win, state and reset',
    () => {
      const { d, hit, get, ai, step, c, s, t } = setup(mode)
      let serial = 0
      const smash = (id: string) => assert.equal(hit(id, { base: 8000, serial: ++serial })?.partId, id)
      assert.equal(get('Head').max, Math.round(450 * tuning[mode].hp))
      smash('Head')
      step(3)
      assert.equal(s.status('Final'), 'SHIELDED')
      assert.equal(hit('Final', { serial: ++serial }), undefined)
      smash('Chest Lower')
      smash('Chest')
      assert.equal(get('Primary').fraction, 1)
      step(3)
      assert.equal(hit('Primary', { technique: 'GROUND', weapon: 'RIFLE', serial: ++serial }), undefined)
      assert.equal(
        hit('Primary', { technique: 'AERIAL_SHOT', weapon: 'RIFLE', serial: ++serial })?.partId,
        'Primary',
      )
      smash('Primary')
      assert.equal(s.phase, 4)
      assert.ok(!ai.body.power && !ai.body.allowed('GRAPPLE_BREAKER', 1))
      smash('Final')
      assert.ok(s.ready && s.snapshot().integrity > 0.5)
      assert.ok(s.complete.has('D') && s.complete.has('E'))
      assert.equal(s.log.filter((e) => e.type === 'ON_BOSS_DEFEAT_READY').length, 1)
      c.reset()
      assert.ok(!s.ready && s.score === 0 && s.log.length === 0)
      assert.equal(t.anchors.filter((a) => a.active && a.connectable).length, 156)
      assert.ok(
        [...d.zones.values()].every(
          (z) =>
            z.fraction === 1 && !z.detached && (!z.plate || (z.plate.visible && z.plate.layers.mask === 1)),
        ),
      )
    },
  )

test('ankle and knee alter travel, stagger real action, temporary kneel then bilateral loss of walking', () => {
  const { s, ai, step, t } = setup()
  const start = t.chest.motion.position.y
  s.reduce('R Ankle')
  assert.ok(ai.body.turn < 1 && ai.body.travel < 1)
  assert.ok(ai.force('RAMPAGE_CHARGE'))
  assert.ok(ai.action!.end.distanceTo(ai.action!.origin) < ai.action!.a.travel!)
  s.reduce('R Knee')
  assert.ok(!ai.action && !ai.body.allowed('STONE_STOMP', 1) && ai.body.allowed('STONE_STOMP', -1))
  step(1.8)
  assert.ok(t.chest.motion.position.y < start - 3 && ai.body.bend > 0.8)
  assert.ok(s.complete.has('AR'))
  step(8)
  assert.ok(ai.body.bend < 0.2)
  s.reduce('L Knee')
  step(2)
  assert.equal(ai.body.walk, 0)
  assert.ok(!ai.force('RAMPAGE_CHARGE') && ai.force('BODY_SHAKE'))
})
test('shoulder panel and joint, elbow interrupt, no disabled arm even forced, back core weakens rotation', () => {
  const { s, ai, step, hit } = setup()
  s.reduce('R Shoulder')
  s.reduce('Back')
  step(2)
  assert.ok(ai.body.limb(1).arm > 0)
  assert.equal(hit('R Joint', { base: 1000 })?.partId, 'R Joint')
  assert.ok(ai.force('SWEEPING_HAND'))
  assert.equal(ai.action!.choice.side, -1)
  s.reduce('L Elbow')
  assert.ok(!ai.action && !ai.force('ARM_WHIP') && !ai.force('TITAN_FIST'))
  assert.ok(ai.force('TITAN_SPIN'))
  assert.equal(hit('Secondary', { serial: 2, base: 1000 })?.partId, 'Secondary')
  assert.ok(!ai.action && !ai.force('TITAN_SPIN'))
  assert.ok(s.complete.has('BR') && s.complete.has('C'))
  assert.ok(ai.body.shake < 0.6 && ai.body.turn < 1 && ai.body.recovery > 1)
})
test('rope endpoint destruction inherits momentum and reconnects only to the new active route', () => {
  const { s, p, get } = setup()
  const z = get('Chest'),
    a = z.anchors[0],
    b = z.replacements[0],
    limit = a.maxTension
  p.hook.latch(a)
  p.velocity.set(3, -4, 7)
  s.reduce('Chest', 0.43)
  assert.ok(a.maxTension < limit && p.hook.connected && !b.active)
  s.reduce('Chest')
  assert.ok(a.active)
  s.step(1.7)
  assert.ok(!p.hook.connected && !a.connectable && !a.active && b.active && b.connectable)
  assert.deepEqual(p.velocity.toArray(), [3, -4, 7])
  p.hook.latch(a)
  assert.ok(!p.hook.connected)
  p.hook.latch(b)
  assert.equal(p.hook.anchor, b)
  assert.ok([...b.neighbors].some((n) => b.reachable(n)))
  assert.equal(s.log.filter((e) => e.type === 'ON_GRAPPLE_ANCHOR_DESTROYED').length, 1)
})
for (const count of [0, 1, 2])
  test('lost support with ' + count + ' surviving hands on adjacent plate of same bone', () => {
    const { s, p, t } = setup()
    const a = t.anchors.find((a) => a.id === 'AR-88')!,
      b = t.anchors.find((a) => a.id === 'AR-89')!
    p.climb.current = a
    p.climb.target = b
    p.position.copy(a.world)
    for (const [j, k] of p.climb.limbs.contacts.entries()) {
      k.anchor = j < count ? b : a
      k.part = a.part
      k.planted = true
    }
    s.reduce('Chest')
    s.step(1.7)
    assert.equal(p.climb.active, count > 0)
    assert.equal(p.survival.oneHand, count === 1)
    assert.equal(p.climb.limbs.count, count)
    if (count) assert.equal(p.climb.target, b)
    else assert.ok(p.velocity.length() > 0 && p.health.value === 100)
  })
test('debris inherits angular and linear velocity, damage requires panel contact, lands, obstacle expires', () => {
  const { p, s, t } = setup()
  const f = s.debris.pool.get('Chest')!
  t.chest.motion.velocity.set(4, 0, 0)
  t.chest.motion.angularVelocity.set(0, 1, 0)
  s.reduce('Chest')
  s.step(1.7)
  assert.ok(f.active && f.v.x > 6 && f.spin.length() > 0.5)
  p.position.copy(f.mesh.position)
  p.position.x -= 3
  s.step(0.16)
  assert.equal(p.health.value, 100)
  p.position.copy(f.mesh.position)
  s.step(0.01)
  assert.ok(f.hit && p.health.value < 100)
  const health = p.health.value
  for (let j = 0; j < 300; j++) s.step(1 / 120)
  assert.ok(f.landed && f.mesh.layers.mask === 1)
  assert.equal(p.health.value, health)
  s.step(7)
  assert.ok(!f.active && !f.mesh.visible && !f.mesh.layers.mask)
  assert.ok(s.debris.pool.size <= 20)
})
test('fully stripped front routes retain a traversable path from both feet to the crown', () => {
  const { s, t, d, step } = setup()
  for (const z of d.zones.values()) if (z.plate) s.reduce(z.id)
  step(2)
  for (const a of t.anchors.filter((a) => a.active && a.part.name.endsWith('Ankle') && a.route === 'A')) {
    const found = new Set([a])
    for (const x of found)
      for (const b of x.neighbors) if (x.reachable(b) || x.reachable(b, true)) found.add(b)
    assert.ok([...found].some((b) => b.part.name === 'Head' && b.rest))
  }
})
test('NORMAL finite grip, full integrity, no teleport from knee to both cores with automatic enemy attacks off', () => {
  const { t, p, ai, c, s, get } = setup(),
    i = new Controls(),
    view = new CameraController()
  const a = t.anchors.find((a) => a.id === 'AR-81')!
  p.climb.attach(a, p.position.copy(a.world).addScaledVector(a.normal, 0.53))
  view.reset(p)
  function tick(seconds: number) {
    const dt = 1 / 120
    for (let j = 0; j < Math.round(seconds * 120); j++) {
      ai.step(dt)
      c.before(dt, i)
      p.update(dt, i, view.yaw)
      c.after(dt)
      view.update(dt, p, i)
      i.consume()
    }
  }
  function climb(steps = 1) {
    for (let j = 0; j < steps; j++) {
      i.y = 1
      tick(0.04)
      i.y = 0
      tick(1.1)
    }
  }
  function cut(id: string) {
    for (let j = 0; j < 25 && get(id).durability > 0; j++) {
      i.attack = true
      tick(0.485)
      assert.equal(c.last?.partId, id)
    }
    assert.equal(get(id).durability, 0)
  }
  tick(0.65)
  cut('R Knee')
  climb(6)
  cut('Chest Lower')
  climb()
  cut('Chest')
  climb()
  tick(0.55)
  i.x = i.y = -1
  tick(0.04)
  i.x = i.y = 0
  tick(1.3)
  cut('Primary')
  tick(9)
  climb(5)
  cut('Head')
  i.run = true
  i.y = -1
  tick(0.34)
  i.run = false
  i.y = 0
  tick(1.32)
  assert.equal(p.climb.current?.id, 'AR-92')
  climb()
  cut('Final')
  assert.ok(s.ready && p.health.value > 0 && p.grip.value > 0)
  assert.equal(s.score, 4900)
})
test('planted charge cannot bypass intact cover and remains attached to a falling plate', () => {
  const { c, t, s, p, get, ai } = setup(),
    i = new Controls(),
    dt = 1 / 120
  const a = t.anchors.find((a) => a.id === 'AR-88')!
  p.climb.attach(a, p.position.copy(a.world).addScaledVector(a.normal, 0.53))
  function tick(n: number) {
    for (let j = 0; j < n; j++) {
      ai.step(dt)
      c.before(dt, i)
      p.update(dt, i, 0)
      c.after(dt)
      i.consume()
    }
  }
  tick(85)
  i.bomb = true
  tick(108)
  assert.equal(c.bombs.length, 1)
  s.reduce('Chest')
  tick(230)
  const f = s.debris.pool.get('Chest')!
  assert.ok(f.active)
  assert.ok(c.bombs[0].hit.point.distanceTo(f.mesh.position) < 2.6)
  tick(130)
  assert.equal(c.bombs.length, 0)
  assert.equal(get('Primary').fraction, 1)
})
