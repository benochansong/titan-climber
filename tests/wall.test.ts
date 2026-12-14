import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Mesh, Raycaster, Vector3 } from 'three'
import { SceneManager } from '../src/SceneManager'
import { CollisionSystem } from '../src/CollisionSystem'

test('ruins keep exact ray hits for every tower, including rubble, gaps and near clipping', () => {
  const wall = new SceneManager().ruins
  const reference = new Mesh(wall.geometry, wall.material)
  wall.parent!.add(reference)
  const ray = new Raycaster()
  const a = new CollisionSystem([wall]),
    b = new CollisionSystem([reference])
  const sample = (mesh: Mesh) =>
    ray.intersectObject(mesh, false).map((h) => {
      assert.equal(h.object, mesh)
      return [h.distance, h.faceIndex, h.point.toArray(), h.face?.normal.toArray()]
    })
  let contacts = 0
  for (let i = 0; i < 40; i++) {
    const angle = (i * Math.PI) / 20
    const outward = new Vector3(Math.sin(angle), 0, Math.cos(angle))
    for (const [height, range, offset] of [
      [0.25, 10, 0],
      [2, 12, 0],
      [2, 2, 0],
      [5, 17, 3.2],
      [0.9, 8, 1.7],
    ]) {
      const from = outward.clone().multiplyScalar(35).setY(height)
      const to = from
        .clone()
        .addScaledVector(outward, range)
        .add(new Vector3(offset * outward.z, 0, -offset * outward.x))
      ray.set(from, to.clone().sub(from).normalize())
      ray.near = offset ? 1 : 0
      ray.far = from.distanceTo(to)
      const expected = sample(reference)
      contacts += expected.length
      assert.deepEqual(sample(wall), expected)
      if (height === 2 && range === 12) {
        assert.equal(a.distance(from, to), b.distance(from, to))
        assert.equal(a.obstruction(from, to)?.distance, b.obstruction(from, to)?.distance)
        const v = outward.clone().multiplyScalar(27),
          w = v.clone()
        assert.equal(a.sweep(from, v, 0.25), b.sweep(from, w, 0.25))
        assert.deepEqual(v, w)
      }
    }
  }
  assert.ok(contacts >= 40)
  wall.layers.disable(0)
  ray.set(new Vector3(0, 2, 35), new Vector3(0, 0, 1))
  assert.deepEqual(sample(wall), [])
})
