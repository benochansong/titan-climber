import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3, Mesh, BoxGeometry } from 'three'
import { TitanController } from '../src/TitanController'
import { PlayerController } from '../src/PlayerController'
import { ClimbingSystem } from '../src/ClimbingSystem'
import { CollisionSystem } from '../src/CollisionSystem'
import { CameraController } from '../src/CameraController'
import { Controls } from '../src/InputManager'
import { GrappleTraining } from '../src/GrappleTraining'
import { grapple as g } from '../src/GrappleConfig'
import { ClimbAnchor } from '../src/ClimbAnchor'
import { Group } from 'three'

const titan = new TitanController()
function setup(drill = 0, fixture = false) {
  titan.reset()
  const a = new ClimbAnchor(
    'test',
    new Group(),
    new Vector3(0, 21, 0),
    new Vector3(0, 0, 1),
    'A',
    'NORMAL',
    'stable',
  )
  const collision = new CollisionSystem(fixture ? [] : titan.surfaces)
  const p = new PlayerController(new ClimbingSystem(fixture ? [a] : titan.anchors), collision, titan.wave)
  const i = new Controls(),
    h = p.hook,
    v = new CameraController(),
    s = p.survival,
    events: string[] = [],
    training = new GrappleTraining()
  v.reset(p)
  training.start(drill, p, v)
  s.events.subscribe((e) => {
    events.push(e)
    training.event(e, p)
  })
  const step = (n = 1) => {
    for (let k = 0; k < n; k++) {
      if (!fixture) titan.update(1 / 120)
      training.step(p, i.jump)
      p.update(1 / 120, i, v.yaw)
      v.update(1 / 120, p, i)
      i.consume()
    }
  }
  function aim(point: Vector3) {
    h.aim.origin.copy(p.position)
    h.aim.direction.subVectors(point, p.position).normalize()
  }
  function fire(point?: Vector3) {
    if (point) aim(point)
    i.fire = true
    step()
    for (let j = 0; j < 74 && h.firing; j++) step()
  }
  return { p, h, v, s, i, a, events, step, fire, aim, training, collision }
}
test('default angle acquires a moving point; head flies at 85m/s', () => {
  const { h, i, step, s, training } = setup(1)
  i.fire = true
  step()
  assert.ok(h.firing)
  assert.ok(Math.abs(h.head.distanceTo(h.launch) - 85 / 120) < 0.001)
  step(60)
  assert.ok(h.connected)
  assert.equal(training.passed, true)
  assert.equal(s.energy, 90)
  assert.ok(h.head.distanceTo(h.anchor!.world) < 1e-6)
})
test('ray through torso, beyond range, missing and invalidated anchors', () => {
  const { h, fire, p, step, a, collision } = setup(0, true)
  p.position.z = 49
  fire(a.world)
  assert.ok(!h.connected)
  assert.equal(h.message, 'GRAPPLE FAILED')
  step(120)
  p.position.z = 22
  const box = new Mesh(new BoxGeometry(14, 30, 1))
  box.position.set(0, 12, 10)
  box.updateMatrixWorld()
  collision.meshes.push(box)
  box.userData.perimeter = false
  const blocked = new PlayerController(new ClimbingSystem([a]), new CollisionSystem([box]))
  blocked.hook.aim.origin.copy(p.position)
  blocked.hook.aim.direction.subVectors(a.world, p.position).normalize()
  assert.equal(blocked.hook.aim.find(blocked, false, false), undefined)
  assert.equal(blocked.hook.aim.status, 'TARGET BLOCKED')
  a.active = false
  fire(a.world)
  assert.equal(h.connected, false)
})
test('reel, swing, shorten, extend, climb back onto guardian', () => {
  const { fire, h, i, step, p, s, events, training } = setup(2)
  fire()
  assert.ok(h.connected)
  const length = h.rope.length
  i.wheel = -2
  step(58)
  assert.ok(h.rope.length < length && s.energy < 90)
  i.wheel = 2
  const prev = h.rope.length
  step(40)
  assert.ok(h.rope.length > prev)
  i.wheel = -14
  for (let j = 0; j < 490 && h.connected && !p.climb.active; j++) {
    i.grab = !!h.canGrab && p.height > 5
    step()
  }
  console.log('Reel', p.height, p.state, h.anchor?.id, h.rope.length, events.slice(-12))
  assert.ok(training.passed)
  assert.ok(p.climb.active)
  assert.ok(events.includes('ON_CLIMB_REATTACH'))
  assert.ok(!h.connected)
  i.y = 1
  step(1460)
  assert.ok(p.height > 27)
})
test('moving arm lock and forced deactivation', () => {
  const { p, fire, h, step, events } = setup()
  const arm = titan.anchors.find((a) => a.id === 'CR-135')!
  p.position.x = arm.world.x
  fire(arm.world)
  assert.ok(h.anchor?.route === 'C')
  step(55)
  const a = h.anchor!
  assert.ok(a && h.head.distanceTo(a.world) < 1e-6)
  a.connectable = false
  step()
  a.connectable = true
  assert.equal(h.connected, false)
  assert.ok(events.includes('ON_ANCHOR_DESTROYED'))
})
test('slack pays out without pulling; limited length and swing acceleration', () => {
  const { p, h, fire, a, step, i } = setup(0, true)
  fire(a.world)
  assert.ok(h.connected)
  h.rope.reset(44)
  i.wheel = 5
  step(20)
  assert.ok(!h.rope.taut)
  assert.ok(h.rope.length <= g.max)
  h.rope.reset(p.position.distanceTo(a.world))
  i.x = 1
  i.wheel = -8
  let high = 0
  for (let j = 0; j < 520; j++) {
    step()
    assert.ok(p.velocity.length() <= g.maxSpeed + 0.01)
    assert.ok(h.connected)
    high = Math.max(high, p.height)
    assert.ok(p.position.distanceTo(a.world) <= h.rope.length + 0.1)
  }
  assert.ok(high > 5)
})
test('inertia on release, chain launch and boost energy/cooldown', () => {
  const { p, h, fire, a, step, i, s, events } = setup(0, true)
  fire(a.world)
  i.wheel = -5
  i.x = 1
  step(126)
  assert.ok(h.connected && p.height > 0)
  const v = p.velocity.clone()
  i.jump = true
  step()
  assert.ok(!h.connected && p.velocity.dot(v) > 0 && p.velocity.y > v.y)
  const before = s.energy
  i.boost = true
  step()
  assert.equal(s.energy, before - 15)
  i.boost = true
  step()
  assert.equal(s.energy, before - 15)
  const b = new ClimbAnchor(
    'two',
    new Group(),
    new Vector3(-4, 24, 0),
    new Vector3(0, 0, 1),
    'A',
    'NORMAL',
    'stable',
  )
  p.climb.anchors.push(b)
  fire(b.world)
  assert.ok(h.connected && events.includes('ON_CHAIN_GRAPPLE'))
})
test('fall rescue with zero grip, no automatic launch or free reattachment', () => {
  const { p, h, i, step, fire, events, training } = setup(6)
  p.grip.value = 0
  step(34)
  assert.ok(!h.firing && !h.connected && p.velocity.y < -10)
  fire()
  assert.ok(h.connected)
  assert.ok(p.velocity.y < -5)
  assert.equal(p.energy, 92)
  step(77)
  console.log('Rescue', p.height, p.velocity.y, events.slice(-10))
  assert.ok(training.passed)
  assert.ok(events.includes('ON_RESCUE_SUCCESS'))
  i.grab = true
  step()
  assert.ok(!p.climb.active)
})
test('ground hit before projectile arrival and rope reset at death', () => {
  const { p, i, step, aim, h, a } = setup(0, true)
  p.position.y = 2
  p.fsm.enter('FALLING')
  p.velocity.y = -35
  aim(a.world)
  i.fire = true
  step(10)
  assert.equal(p.state, 'DEAD')
  assert.ok(!h.firing && !h.connected)
  p.reset()
  assert.equal(h.cooldown, 0)
})
test('limited energy blocks equipment', () => {
  const { p, h, fire, a, i, s, step } = setup(0, true)
  s.energy = 1
  fire(a.world)
  assert.ok(!h.connected && !h.firing)
  p.position.y = 11
  p.fsm.enter('FALLING')
  i.boost = true
  step()
  assert.equal(h.boost, 0)
})
test('overload warns before breaking', () => {
  const { p, h, fire, a, i, step, events } = setup(0, true)
  fire(a.world)
  h.rope.forceScale = 0.025
  i.wheel = -6
  i.x = 1
  step(48)
  assert.ok(h.connected)
  step(350)
  assert.ok(events.includes('ON_ROPE_OVERLOAD'))
  assert.ok(events.includes('ON_ROPE_BREAK'))
  assert.ok(!h.connected)
  assert.ok(p.health.value > 0)
})
test('rope deterministic at equal elapsed time', () => {
  const results = [30, 60, 144].map((fps) => {
    const { p, fire, a, i, step, h } = setup(0, true)
    fire(a.world)
    i.x = 1
    i.wheel = -6
    for (let frame = 0; frame < fps * 3; frame++)
      step(Math.floor(((frame + 1) * 120) / fps) - Math.floor((frame * 120) / fps))
    return [...p.position.toArray(), h.rope.length, p.energy]
  })
  assert.deepEqual(results[0], results[1])
  assert.deepEqual(results[0], results[2])
})
test('blocked rope stops winding, warns and disconnects without a spike', () => {
  const { p, h, fire, a, i, step, events } = setup(0, true)
  fire(a.world)
  assert.ok(h.connected)
  const box = new Mesh(new BoxGeometry(30, 30, 0.4))
  box.position.set(0, 12, 8)
  box.geometry.computeBoundingBox()
  box.updateMatrixWorld()
  const local = new CollisionSystem([box])
  Object.assign(p.collision, local)
  i.wheel = -6
  step(19)
  assert.ok(h.connected && h.rope.blocked > 0.1 && h.rope.rate >= 0)
  step(96)
  assert.equal(h.connected, false)
  assert.ok(events.includes('ON_ROPE_BREAK'))
  assert.ok(p.velocity.length() < g.maxSpeed)
})
test('lateral swing, successful training and approach to the side', () => {
  const { p, h, i, step, fire, training } = setup(3)
  fire()
  i.x = 1
  i.wheel = -3
  step(138)
  assert.ok(training.passed)
  assert.ok(p.position.x > 7.45 && h.connected)
})
test('speed relative to a moving surface and fast impact against a thin wall', () => {
  const box = new Mesh(new BoxGeometry(15, 20, 0.09))
  box.position.set(1, 6, 0)
  box.updateMatrixWorld()
  const wall = new CollisionSystem([box])
  const pos = new Vector3(0, 5, 0.39),
    v = new Vector3(0, 0, -35)
  const impact = wall.sweep(pos, v, 1 / 120)
  pos.addScaledVector(v, 1 / 120)
  assert.ok(impact > 30 && pos.z > 0.1)
})
test('F toggles once; failing from high altitude can be caught again', () => {
  const { p, h, i, step, fire, events } = setup(6)
  step(24)
  fire()
  step(88)
  assert.ok(h.connected)
  i.fire = true
  step(1)
  assert.ok(!h.connected && p.fsm.airborne)
  step(20)
  assert.equal(events.filter((e) => e === 'ON_GRAPPLE_FIRE').length, 1)
  assert.equal(events.filter((e) => e === 'ON_GRAPPLE_RELEASE').length, 1)
})
test('simulated repeated launch and resets reuse the same controller', () => {
  const { p, h, i, fire, step } = setup(1)
  for (let k = 0; k < 50; k++) {
    fire(titan.anchors.find((a) => a.id === 'AR-88')!.world)
    assert.ok(h.connected)
    step(40)
    i.fire = true
    step()
    p.reset()
    titan.reset()
    assert.ok(!h.connected && !h.firing && !h.released && !h.returnTime && p.energy === 100)
  }
})

test('head fall to emergency swing, different body reattachment, climb resumes', () => {
  const { p, h, i, s, step, events, fire } = setup()
  const head = titan.anchors.find((a) => a.id === 'AR-94')!
  p.climb.attach(head, p.position.copy(head.world).addScaledVector(head.normal, 0.53))
  step(80)
  const initial = p.height
  i.jump = true
  step(87)
  console.log('off head', p.height, p.velocity.toArray(), h.aim.status, h.aim.selected?.id)
  assert.ok(initial > 27 && p.velocity.y < -12)
  fire()
  console.log('caught', p.height, h.anchor?.id, h.rope.length)
  assert.ok(h.connected)
  i.x = 1
  for (let k = 0; k < 350; k++) {
    if (k > 42) i.x = 0
    if (k === 44) i.wheel = -2
    if (k > 40 && h.canGrab && h.canGrab.part.name !== 'Head') i.grab = true
    step()
    if (p.climb.active) break
  }
  console.log(
    'aftermath',
    p.state,
    p.height,
    p.climb.target?.id,
    h.anchor?.id,
    h.canGrab?.id,
    s.health.value,
    events.slice(-10),
  )
  assert.ok(events.includes('ON_RESCUE_SUCCESS'))
  assert.ok(p.climb.active && p.height > 4)
  i.y = 1
  step(220)
  assert.ok(p.climb.current && s.health.value > 0)
})
test('04 and 08 swing, release, boost, reattach, summit challenge', () => {
  for (const lesson of [4, 8]) {
    const { p, i, h, step, fire, training } = setup(lesson)
    fire()
    i.wheel = -6
    step(111)
    assert.ok(h.connected && p.velocity.length() > 4)
    i.jump = true
    step()
    if (lesson === 4) {
      assert.ok(training.passed)
      continue
    }
    i.boost = true
    step()
    for (let k = 0; k < 250 && !p.climb.active; k++) {
      i.grab = true
      step()
    }
    console.log('training 08', p.height, p.state, p.climb.target?.id)
    assert.ok(p.climb.active)
    i.y = 1
    step(1600)
    assert.ok(training.passed)
  }
})
test('07 chain two independently moving guardian joints', () => {
  const { p, i, step, h, fire, training } = setup(7)
  fire()
  const first = h.anchor!
  i.wheel = -3
  step(100)
  i.fire = true
  step(4)
  const next = titan.anchors.find((a) => a.id === 'AR-90')!
  fire(next.world)
  console.log('training 07', first.id, next.id, h.anchor?.id, p.height)
  assert.ok(training.passed)
})
test('05 reattach from the moving rope', () => {
  const { p, i, h, step, fire, training } = setup(5)
  fire()
  i.wheel = -8
  for (let j = 0; j < 450 && !p.climb.active; j++) {
    i.grab = !!h.canGrab
    step()
  }
  assert.ok(p.climb.active && training.passed)
})
test('zero grip permits a rest platform but not an ordinary hold', () => {
  for (const rest of [true, false]) {
    const { p, i, step, h, s, a, fire } = setup(0, true)
    const goal = new ClimbAnchor(
      'catch',
      a.part,
      new Vector3(0, 12, 0),
      new Vector3(0, 0, 1),
      'A',
      rest ? 'REST' : 'NORMAL',
      rest ? 'flat' : 'stable',
    )
    p.climb.anchors.push(goal)
    fire(a.world)
    assert.ok(h.connected)
    p.position.set(0, 12, 1.4)
    p.velocity.setScalar(0)
    s.grip.value = 0
    i.grab = true
    step()
    assert.equal(p.climb.active, rest)
    if (rest) {
      step(120)
      assert.ok(p.grip.value > 0 && s.resting)
    }
  }
})
test('long slack rope does not protect against ground damage', () => {
  const { p, step, h, a, fire } = setup(0, true)
  fire(a.world)
  h.rope.reset(45)
  p.position.set(0, 2, 4)
  p.velocity.set(0, -21, 0)
  step(10)
  assert.equal(p.health.last, 'FALL_DAMAGE')
  assert.ok(p.health.value < 100 && h.connected)
})
test('thin live barrier catches projectile and cancels attachment', () => {
  const { p, i, h, a, step, collision, aim } = setup(0, true)
  aim(a.world)
  i.fire = true
  step()
  assert.ok(h.firing)
  const wall = new Mesh(new BoxGeometry(20, 35, 0.08))
  wall.position.z = 8
  wall.updateMatrixWorld()
  Object.assign(collision, new CollisionSystem([wall]))
  step(80)
  assert.equal(h.connected, false)
  assert.equal(h.message, 'GRAPPLE FAILED')
  assert.equal(p.survival.energy, 90)
})
