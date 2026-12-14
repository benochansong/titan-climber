import test from 'node:test'
import assert from 'node:assert/strict'
import { Raycaster, Vector3 } from 'three'
import { TitanController } from '../src/TitanController'
import { ClimbingSystem } from '../src/ClimbingSystem'
import { CollisionSystem } from '../src/CollisionSystem'
import { CameraController } from '../src/CameraController'
import { PlayerController } from '../src/PlayerController'
import { Controls } from '../src/InputManager'

test('camera swept around moving surfaces and behind player', () => {
  const titan = new TitanController(),
    collision = new CollisionSystem(titan.surfaces)
  const p = new PlayerController(new ClimbingSystem(titan.anchors), collision)
  const view = new CameraController(),
    i = new Controls(),
    ray = new Raycaster(),
    offset = new Vector3()
  const blocked = new Set<string>()
  for (const a of titan.anchors) {
    if (!a.id.startsWith(a.route + 'R')) continue
    p.climb.detach()
    p.climb.current = a
    p.position.copy(a.world).addScaledVector(a.normal, 0.53)
    view.reset(p)
    for (let k = 0; k < 90; k++) {
      titan.update(1 / 120)
      p.climb.update(1 / 120, i, p.position)
      i.dx = 30
      view.update(1 / 120, p, i)
      const camera = view.camera.position
      assert.ok(camera.y > 0.1)
      const len = offset.subVectors(camera, p.position).length()
      ray.set(p.position, offset.normalize())
      ray.far = len
      if (ray.intersectObjects(collision.meshes, false).length) blocked.add(a.id)
    }
  }
  assert.deepEqual([...blocked], [])
})
