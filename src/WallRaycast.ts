import { Box3, BufferGeometry, Mesh, Sphere, Vector3 } from 'three'

// The ruins are drawn as one static mesh, but each tower occupies a contiguous
// block of triangles. Share the attributes and query only nearby towers.
// These views never enter the scene or allocate GPU buffers.
export function indexWall(wall: Mesh, ends: readonly number[]) {
  const geometry = wall.geometry
  const position = geometry.getAttribute('position')
  const point = new Vector3()
  let start = 0
  const towers = ends.map((end) => {
    const section = new BufferGeometry()
    section.setAttribute('position', position)
    section.setAttribute('normal', geometry.getAttribute('normal'))
    section.setDrawRange(start, end - start)
    const bounds = (section.boundingBox = new Box3())
    for (let i = start; i < end; i++) bounds.expandByPoint(point.fromBufferAttribute(position, i))
    section.boundingSphere = bounds.getBoundingSphere(new Sphere())
    start = end
    return new Mesh(section, wall.material)
  })
  wall.raycast = function (ray, hits) {
    const base = hits.length
    for (const tower of towers) {
      tower.matrixWorld.copy(this.matrixWorld)
      tower.material = this.material
      tower.raycast(ray, hits)
    }
    // Three computes global face indices from drawRange. Preserve the identity
    // of the original collider for collision response and surface queries.
    for (let i = base; i < hits.length; i++) hits[i].object = this
  }
}
