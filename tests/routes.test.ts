import assert from 'node:assert/strict'
import test from 'node:test'
import { TitanController } from '../src/TitanController'
import { ClimbingSystem } from '../src/ClimbingSystem'
import { CollisionSystem } from '../src/CollisionSystem'
import { PlayerController } from '../src/PlayerController'
import { Controls } from '../src/InputManager'

function rig() {
  const t = new TitanController(),
    c = new ClimbingSystem(t.anchors),
    p = new PlayerController(c, new CollisionSystem(t.surfaces), t.wave),
    i = new Controls()
  const step = (n = 1) => {
    for (let k = 0; k < n; k++) {
      t.update(1 / 120)
      p.update(1 / 120, i, 0)
      i.consume()
    }
  }
  return { t, c, p, i, step }
}
for (const route of ['A', 'B', 'C', 'D'])
  for (const side of ['L', 'R'])
    test('moving route ' + route + side, () => {
      const { t, c, p, i, step } = rig()
      const a = t.anchors.find((a) => a.id.startsWith(route + side))!
      for (let n = 0; n < 1800 && a.world.y > 2.55; n++) step()
      p.position.copy(a.world).addScaledVector(a.normal, 1.04)
      p.position.y = 0.9
      assert.ok(c.nearest(p.position), 'reachable from ground ' + a.world.toArray())
      i.grab = true
      i.y = 1
      const history = new Set<string>(),
        last = p.position.clone()
      let peak = 0,
        leaps = 0
      for (let k = 0; k < 3000; k++) {
        if (c.current?.kind === 'JUMP' && !c.target) {
          i.jump = true
          leaps++
        }
        if (c.leap) i.grab = true
        step()
        if (c.current) history.add(c.current.id)
        assert.ok(last.distanceTo(p.position) < 0.32, 'abrupt displacement at ' + c.current?.id)
        last.copy(p.position)
        peak = Math.max(peak, p.height)
        if (peak > 27.9) break
      }
      console.log(route + side, peak.toFixed(2), Math.round(p.grip.value), [...history].join(' '))
      assert.ok(peak > 27.9)
      assert.equal([...history][0][0], route)
      if (route === 'D') assert.ok(leaps > 0)
    })
test('jump without catch, rest, disable link and return', () => {
  const { t, c, p, i, step } = rig(),
    a = t.anchors.find((a) => a.rest)!
  p.position.copy(a.world)
  c.attach(a, p.position)
  p.grip.value = 50
  step(150)
  assert.ok(p.grip.value > 50)
  i.y = 1
  step(10)
  const b = c.target!
  b.active = false
  i.y = 0
  step(25)
  assert.equal(c.current, a)
  b.active = true
  i.jump = true
  i.y = 1
  step(110)
  assert.equal(c.active, false)
  assert.equal(p.state, 'FALLING')
})
test('tangent input around the ankle, diagonal return, arm lock', () => {
  const { t, c, p, i, step } = rig()
  const start = t.anchors.find((a) => a.id.startsWith('AR'))!
  p.position.copy(start.world)
  c.attach(start, p.position)
  step(40)
  i.x = 1
  for (let n = 0; n < 650 && c.current?.route !== 'B'; n++) step()
  assert.equal(c.current?.route, 'B')
  i.x = -1
  for (let n = 0; n < 650 && c.current !== start; n++) step()
  assert.equal(c.current, start)
  i.y = i.x = 1
  step(1)
  assert.ok(c.target!.world.x > start.world.x)
  assert.ok(c.target!.world.y > start.world.y)
  i.y = i.x = 0
  const arm = t.anchors.find((a) => a.part.name === 'R Arm')!
  p.position.copy(arm.world)
  c.attach(arm, p.position)
  step(50)
  for (let k = 0; k < 1200; k++) {
    step()
    assert.ok(Math.abs(arm.world.distanceTo(p.position) - 0.53) < 1e-6)
    assert.equal(c.limbs.count, 4)
  }
})
