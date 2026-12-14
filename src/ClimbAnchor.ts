import { Object3D, Vector3 } from 'three'

export class ClimbAnchor {
  readonly neighbors = new Set<ClimbAnchor>()
  readonly world = new Vector3()
  readonly normal = new Vector3()
  constructor(readonly part:Object3D, readonly local:Vector3, readonly localNormal:Vector3, readonly rest=false) {
    this.refresh()
  }
  refresh() {
    this.world.copy(this.local).applyMatrix4(this.part.matrixWorld)
    this.normal.copy(this.localNormal).transformDirection(this.part.matrixWorld)
  }
  connect(other:ClimbAnchor) {
    this.neighbors.add(other)
    other.neighbors.add(this)
  }
}
