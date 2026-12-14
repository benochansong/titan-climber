import { BodyMotion } from './TitanMotion'
import { Group, Mesh } from 'three'
import { Sculpt, type XYZ } from './art'

export class TitanBodyPart extends Group {
  readonly motion = new BodyMotion()
  readonly art: Sculpt
  surface!: Mesh
  constructor(parent: Group, name: string, p: XYZ, random: () => number) {
    super()
    this.name = name
    this.position.set(...p)
    this.art = new Sculpt(random)
    parent.add(this)
  }
  finish() {
    this.surface = this.art.bake(this)
  }
}
