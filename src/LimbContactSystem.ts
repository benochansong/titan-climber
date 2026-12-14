import { Matrix4, Object3D, Vector3, Quaternion, Group, MathUtils } from 'three'
import type { ClimbAnchor } from './ClimbAnchor'
import type { State } from './PlayerStateMachine'

const down = new Vector3(0, -1, 0)
class Contact {
  anchor?: ClimbAnchor
  part?: Object3D
  local = new Vector3()
  point = new Vector3()
  goal = new Vector3()
  planted = false
  fraction = 0
  index = -1
}
export class LimbContactSystem {
  readonly contacts = Array.from({ length: 4 }, () => new Contact())
  private inverseMatrix = new Matrix4()
  private dir = new Vector3()
  private pole = new Vector3()
  private joint = new Vector3()
  private target = new Vector3()
  private q = new Quaternion()
  private inverse = new Quaternion()
  busyHands = 0
  support = 4
  onLand?: (p: Vector3, hand: boolean) => void
  get count() {
    return this.contacts.filter((c) => c.planted).length
  }
  clear() {
    this.support = 4
    for (const c of this.contacts) {
      c.planted = false
      c.anchor = undefined
      c.part = undefined
      c.index = -1
    }
  }
  update(a: ClimbAnchor | undefined, b: ClimbAnchor | undefined, t: number, steps: number, state: State) {
    if (!a) {
      this.clear()
      return
    }
    const cycle = Math.floor(t * steps),
      phase = t * steps - cycle
    for (let i = 0; i < 4; i++) {
      const c = this.contacts[i],
        hand = i < 2
      const leading = (i === 0 || i === 3) !== !!(cycle % 2)
      const start = (leading ? 0 : 0.48) + (hand ? 0 : 0.16)
      const f = b ? MathUtils.smoothstep(phase, start, start + 0.34) : 0
      const moving = f > 0 && f < 1
      const next = b ?? a
      const from = b ? cycle / steps : 0,
        to = b ? (cycle + 1) / steps : 0
      this.dir.copy(a.holds[i]).applyMatrix4(a.part.matrixWorld)
      c.goal.copy(next.holds[i]).applyMatrix4(next.part.matrixWorld)
      c.point.lerpVectors(this.dir, c.goal, from + (to - from) * f)
      c.goal.lerpVectors(this.dir, c.goal, to)
      c.point.addScaledVector(a.normal, 0.074 + 0.135 * Math.sin(f * Math.PI))
      c.anchor = from + (to - from) * f < 0.5 ? a : next
      const owner = c.anchor.part
      c.part = owner
      c.local.copy(c.point)
      c.local.applyMatrix4(this.inverseMatrix.copy(owner.matrixWorld).invert())
      const planted =
        (i >= 2 || this.busyHands === 0 || (i === 0 && this.busyHands === 1)) &&
        i < this.support &&
        !moving &&
        !(state === 'RESTING' && hand) &&
        !(a.kind === 'OVERHANG' && i === 3)
      if (!c.planted && planted) this.onLand?.(c.point, hand)
      c.planted = planted
      c.fraction = f
      c.index = cycle
    }
  }
  // Two rigid links per limb, solved in the root frame with a bounded cosine rule.
  solve(root: Group, limb: Group, i: number, blend: number) {
    const c = this.contacts[i],
      arm = i < 2,
      s = i % 2 ? 1 : -1
    if (!c.part) return
    const a = Math.abs(limb.children[0].position.y),
      b = arm ? 0.345 : 0.38
    this.inverse.copy(root.quaternion).invert()
    this.target.subVectors(c.point, root.position).applyQuaternion(this.inverse).sub(limb.position)
    const len = MathUtils.clamp(this.target.length(), 0.18, a + b - 0.002)
    const dir = this.dir.copy(this.target).normalize()
    this.target.copy(dir).multiplyScalar(len)
    this.pole.set(s * (arm ? 0.88 : 0.36), arm ? -0.74 : 0.15, arm ? 0.39 : -1)
    this.pole.addScaledVector(dir, -dir.dot(this.pole)).normalize()
    const along = (len * len + a * a - b * b) / (2 * len)
    this.joint
      .copy(dir)
      .multiplyScalar(along)
      .addScaledVector(this.pole, Math.sqrt(Math.max(0, a * a - along * along)))
    this.q.setFromUnitVectors(down, dir.copy(this.joint).normalize())
    limb.quaternion.slerp(this.q, blend)
    this.inverse.copy(limb.quaternion).invert()
    this.q.setFromUnitVectors(down, this.target.sub(this.joint).normalize().applyQuaternion(this.inverse))
    limb.children[0].quaternion.slerp(this.q, blend)
  }
}
