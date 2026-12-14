import test from 'node:test'
import assert from 'node:assert/strict'
import { TitanController } from '../src/TitanController'
import { ClimbingSystem } from '../src/ClimbingSystem'
import { CollisionSystem } from '../src/CollisionSystem'
import { PlayerController } from '../src/PlayerController'
import { Controls } from '../src/InputManager'
import { config } from '../src/GameConfig'
import { CameraController } from '../src/CameraController'

test('front ascent, moving attachment and fall', () => {
  const t = new TitanController(),
    c = new ClimbingSystem(t.anchors)
  const p = new PlayerController(c, new CollisionSystem(t.surfaces), t.wave),
    i = new Controls(),
    v = new CameraController()
  v.reset(p)
  const step = () => {
    t.update(1 / 120)
    p.update(1 / 120, i, 0)
    v.update(1 / 120, p, i)
    i.consume()
  }
  i.y = 1
  for (let k = 0; k < 600 && !c.nearest(p.position); k++) step()
  i.grab = true
  const last = p.position.clone()
  for (let k = 0; k < 2100; k++) {
    step()
    assert.ok(
      p.position.distanceTo(last) < 0.13,
      [k, p.state, c.current?.id, p.position.distanceTo(last)].join('/'),
    )
    last.copy(p.position)
    assert.ok(v.camera.position.y > 0)
  }
  assert.ok(p.height > 27)
  i.y = 0
  for (let k = 0; k < 160; k++) {
    step()
    assert.ok(Math.abs(c.current!.world.distanceTo(p.position) - config.climb.offset) < 1e-6)
  }
  i.y = -1
  step()
  i.y = 0
  for (let k = 0; k < 140; k++) step()
  assert.equal(c.current?.rest, false)
  p.grip.value = 0.01
  for (let k = 0; k < 800; k++) step()
  assert.equal(p.state, 'DEAD')
  p.reset()
  assert.equal(p.health.value, 100)
  assert.equal(c.active, false)
})
