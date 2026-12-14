import assert from 'node:assert/strict'
import test from 'node:test'
import { TitanController } from '../src/TitanController'
import { ClimbingSystem } from '../src/ClimbingSystem'
import { CollisionSystem } from '../src/CollisionSystem'
import { PlayerController } from '../src/PlayerController'
import { Controls } from '../src/InputManager'
import { GripSystem } from '../src/GripSystem'
import { HealthSystem, impactDamage } from '../src/HealthSystem'
import { ResistanceSystem } from '../src/ResistanceSystem'
import { ShakePattern } from '../src/ShakePattern'
import { difficulties, items, type Difficulty } from '../src/SurvivalConfig'
import { config } from '../src/GameConfig'

const titan = new TitanController()
function rig(id = 'AR-88', difficulty: Difficulty = 'NORMAL') {
  titan.reset()
  const c = new ClimbingSystem(titan.anchors),
    p = new PlayerController(c, new CollisionSystem(titan.surfaces), titan.wave)
  const i = new Controls(),
    s = p.survival
  s.difficulty = difficulty
  p.reset()
  const step = (frames = 1) => {
    for (let k = 0; k < frames; k++) {
      titan.update(1 / 120)
      p.update(1 / 120, i, 0)
      i.consume()
    }
  }
  if (id) {
    const a = titan.anchors.find((a) => a.id === id)!
    p.position.copy(a.world).addScaledVector(a.normal, 0.53)
    c.attach(a, p.position)
    step(80)
  }
  return { c, p, i, s, step }
}
test('grip costs, thresholds, hysteresis, exhaustion and caps', () => {
  const g = new GripSystem()
  assert.equal(g.cost(false, 0, false, false, false, false), 0.6)
  assert.deepEqual(
    [1, 0, -1].map((d) => g.cost(true, d, false, false, false, false)),
    [1.2, 0.9, 0.5],
  )
  assert.equal(g.cost(true, 1, true, false, false, false), 2.8)
  assert.equal(g.cost(false, 0, false, true, false, false), 3.5)
  assert.equal(g.cost(true, 1, false, false, true, false), 3)
  assert.equal(g.cost(false, 0, false, false, false, true), 4)
  for (const [value, level] of [
    [75, 1],
    [50, 2],
    [25, 3],
    [25.2, 3],
    [10, 4],
    [0, 5],
    [-20, 5],
    [160, 0],
  ]) {
    g.change(value - g.value)
    assert.equal(g.level, level)
    assert.ok(g.value >= 0 && g.value <= 100)
  }
})
test('actual rush and overhang spend faster than normal and hanging', () => {
  const spent = (id: string, move: boolean, run = false) => {
    const { i, s, step } = rig(id)
    i.y = move ? 1 : 0
    i.run = run
    const before = s.grip.value
    step(26)
    return before - s.grip.value
  }
  assert.ok(spent('AR-88', true, true) > spent('AR-88', true))
  assert.ok(spent('AR-88', true) > spent('AR-88', false))
  assert.ok(spent('DR-144', false) > spent('AR-88', false) * 3)
})
for (const [lead, expected] of [
  [0.15, 'PERFECT'],
  [0.6, 'GOOD'],
  [-0.12, 'LATE'],
  [-1, 'FAILED'],
] as const) {
  test('one impact per pattern / ' + expected, () => {
    const w = new ShakePattern(),
      r = new ResistanceSystem()
    w.trigger(3)
    const results = []
    let alerts = 0
    for (let i = 0; i < 310; i++) {
      w.tick(1 / 120)
      const result = r.tick(1 / 120, w.until <= lead, w, () => alerts++)
      if (result) results.push(result)
    }
    assert.deepEqual(results, [expected])
    assert.equal(alerts, 1)
  })
}
test('hold consumes grip and protects against a full shock', () => {
  const run = (held: boolean) => {
    const { i, s, step } = rig()
    titan.wave.trigger(3)
    for (let k = 0; k < 220; k++) {
      i.hold = held && titan.wave.until < 0.2
      step()
    }
    return [s.balance, s.grip.value, s.score.perfect]
  }
  const safe = run(true),
    exposed = run(false)
  assert.ok(safe[0] > exposed[0] + 30)
  assert.ok(safe[1] < exposed[1])
  assert.equal(safe[2], 1)
})
test('balance, weak surface, fatigue and recovery on foot and at rest', () => {
  const stable = rig()
  stable.s.balance = 50
  stable.step(120)
  assert.ok(stable.s.balance > 50)
  const danger = rig('DR-144')
  danger.s.balance = 50
  danger.step(120)
  assert.ok(danger.s.balance < 50)
  for (const [id, rate] of [
    ['', 15],
    ['AR-82', 4],
    ['AR-85', 10],
  ] as const) {
    const { s, step } = rig(id)
    s.grip.value = 20
    step(120)
    assert.ok(Math.abs(s.grip.value - 20 - rate) < 0.1)
    s.fatigue = 90
    const before = s.grip.value
    step(120)
    assert.ok(s.fatigue < 90 && s.grip.value - before < rate)
  }
})
test('one hand to emergency recovery, contacts restored and charge applied once', () => {
  const { c, s, i, step } = rig()
  s.balance = 0
  step(96)
  assert.equal(s.risk, 'ONE_HAND_HANG')
  assert.equal(c.limbs.count, 1)
  const before = s.grip.value
  i.grab = true
  step()
  assert.equal(s.risk, 'RECOVERING')
  assert.ok(before - s.grip.value >= 12)
  step(65)
  assert.equal(c.limbs.count, 4)
  assert.equal(s.score.saves, 1)
})
test('zero grip rejects E, ordered crisis stages, gravity, death, event reset', () => {
  const { p, s, i, step } = rig('AR-93')
  const events: string[] = []
  s.events.subscribe((e) => events.push(e))
  s.adjustGrip(-100)
  const states = new Set()
  for (let k = 0; k < 900; k++) {
    i.grab = true
    step()
    states.add(p.state)
  }
  assert.deepEqual([...states].slice(0, 4), ['UNSTABLE', 'SLIPPING', 'ONE_HAND_HANG', 'CRITICAL_HANG'])
  assert.equal(s.score.saves, 0)
  assert.equal(p.state, 'DEAD')
  for (const e of ['ON_GRIP_FAILURE', 'ON_DETACH', 'ON_FALL_START', 'ON_GROUND_IMPACT', 'ON_DEATH'])
    assert.equal(events.filter((n) => n === e).length, 1, e)
  p.reset()
  assert.deepEqual(
    [p.state, p.grip.value, s.balance, s.fatigue, s.score.falls, p.climb.limbs.count],
    ['IDLE', 100, 100, 0, 0, 0],
  )
})
test('fall curve and independent damage intervals', () => {
  const h = new HealthSystem()
  for (const [height, d] of [
    [2, 0],
    [5, 12],
    [12, 35],
    [20, 70],
    [28, 114.58],
  ])
    assert.ok(Math.abs(impactDamage(Math.sqrt(2 * config.player.gravity * height)) - d) < 1)
  assert.equal(h.hit(18, 'IMPACT_DAMAGE'), 18)
  assert.equal(h.hit(18, 'IMPACT_DAMAGE'), 0)
  assert.equal(h.hit(5, 'HEAT_DAMAGE', true), 5)
  assert.equal(h.hit(5, 'HEAT_DAMAGE', true), 0)
  h.tick(0.6)
  assert.equal(h.hit(12, 'FALL_DAMAGE'), 12)
})
for (const [index, item] of items.entries())
  test('limited ' + item.name + ' use and cooldown', () => {
    const { i, s, step } = rig()
    s.health.value = 40
    s.grip.value = 42
    s.balance = 48
    s.energy = 37
    const values = () => [s.health.value, s.grip.value, s.balance, s.energy]
    const prev = values()[index],
      n = s.bag.stock[index]
    i.item = index
    i.use = true
    step(5)
    assert.equal(s.bag.stock[index], n)
    step(Math.ceil(120 * item.time))
    assert.ok(values()[index] >= prev + item.amount - 1)
    i.use = true
    step(10)
    assert.equal(s.bag.stock[index], n - 1)
    assert.equal(s.score.used, 1)
  })
test('interrupted kit and airborne activation are not consumed', () => {
  const { i, s, p, step } = rig()
  s.health.value = 30
  i.use = true
  step(50)
  s.damage(4, 'IMPACT_DAMAGE')
  step(170)
  assert.equal(s.bag.stock[0], 2)
  assert.equal(s.health.value, 26)
  i.jump = true
  step(5)
  i.use = true
  step()
  assert.equal(s.bag.remaining, 0)
  assert.ok(p.fsm.airborne)
})
test('30/60/144 simulation cadence using real frame accumulator', () => {
  const results = [30, 60, 144].map((fps) => {
    const { s, i, step, p } = rig('AR-78')
    let accumulator = 0
    i.y = 1
    for (let k = 0; k < 6 * fps; k++) {
      accumulator += 1 / fps
      while (accumulator + 1e-9 >= 1 / 120) {
        accumulator -= 1 / 120
        step()
      }
    }
    return [s.grip.value, p.height, s.balance]
  })
  assert.deepEqual(results[0], results[1])
  assert.deepEqual(results[0], results[2])
})
for (const d of Object.keys(difficulties) as Difficulty[])
  test(d + ' summit without consumables', () => {
    const { s, i, step, p } = rig('AR-78', d)
    i.y = 1
    for (let k = 0; k < 2400 && p.height < 27.95; k++) {
      i.hold = titan.wave.until <= 0.22 && titan.wave.until > -0.45
      step()
    }
    assert.ok(p.height > 27.9 && s.grip.value > 0)
    assert.equal(s.score.used, 0)
    assert.equal(s.bag.stock[0], difficulties[d].stock[0])
  })
test('booster is available even in a zero grip emergency', () => {
  const { s, i, step, p } = rig('AR-93')
  s.adjustGrip(-100)
  step(100)
  assert.equal(p.state, 'ONE_HAND_HANG')
  i.item = 1
  i.use = true
  step(101)
  assert.equal(s.score.used, 1)
  assert.equal(s.score.saves, 1)
  assert.ok(s.grip.value > 25)
  assert.equal(s.risk, 'RECOVERING')
})
test('jump detach, emergency air catch, second attempt locked out', () => {
  const { i, step, s, c } = rig()
  i.jump = true
  step(4)
  assert.equal(c.active, false)
  i.grab = true
  step()
  assert.equal(c.active, true)
  assert.equal(s.score.saves, 1)
  step(40)
  i.jump = true
  step(3)
  i.grab = true
  step()
  assert.equal(c.active, false)
})
test('energy reserve is finite; grounded regeneration and fatigue reset', () => {
  const { p, s, step } = rig('')
  assert.ok(!s.spendEnergy(101))
  assert.ok(s.spendEnergy(60))
  s.fatigue = 20
  step(120)
  assert.ok(p.energy > 43 && p.energy < 45)
  assert.equal(s.balance, 100)
  assert.ok(s.fatigue < 20)
  assert.ok(p.grapple.nearest)
})
