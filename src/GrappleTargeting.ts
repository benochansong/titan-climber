import { Vector3 } from 'three'
import type { ClimbAnchor } from './ClimbAnchor'
import type { PlayerController } from './PlayerController'
import { assists, grapple as g } from './GrappleConfig'

type Lock = 'GRAPPLE READY' | 'OUT OF RANGE' | 'TARGET BLOCKED' | 'TARGET LOCKED' | 'EMERGENCY GRAPPLE'

export class GrappleTargeting {
  assist = true
  visibility = 1
  status: Lock = 'GRAPPLE READY'
  range: number = g.range
  origin = new Vector3()
  direction = new Vector3(0, 0, -1)
  selected?: ClimbAnchor
  distance = 0
  private offset = new Vector3()
  private ray = new Vector3()
  private ranks = new Float64Array(8)
  private shortlist: ClimbAnchor[] = []
  reset() {
    this.selected = undefined
    this.status = 'GRAPPLE READY'
    this.distance = 0
  }
  find(p: PlayerController, rescue: boolean, aiming: boolean) {
    const tuning = assists[p.survival.difficulty]
    const limit = Math.cos(
      rescue
        ? tuning.rescue * (1 + p.survival.stats.rescue * 0.06)
        : (this.assist ? 1 : 0.35) * this.visibility * tuning.angle * (aiming ? 0.7 : 1),
    )
    this.reset()
    this.shortlist.length = 0
    this.ranks.fill(Infinity)
    for (const a of p.climb.anchors) {
      if (!a.active || a.inactivePower || !a.connectable || (rescue && !a.emergency)) continue
      const off = this.offset.subVectors(a.world, p.position)
      const d2 = off.lengthSq()
      if (d2 < 2.1 ** 2 || d2 > (this.range * 1.85) ** 2 || (rescue && off.y < 0.8)) continue
      const alignment = this.ray.subVectors(a.world, this.origin).normalize().dot(this.direction)
      if (alignment < limit) continue
      const d = Math.sqrt(d2)
      const predictive = off.dot(p.velocity) / d
      const score =
        (1 - alignment) * (rescue ? 3 : 28) +
        d * 0.003 +
        a.velocity.length() * 0.0015 -
        predictive * 0.00065 -
        (rescue ? Math.min(1, off.y / d) * 0.54 : 0) +
        (d > this.range ? 4 : 0)
      let j = 7
      if (score >= this.ranks[j]) continue
      while (j > 0 && this.ranks[j - 1] > score) {
        this.ranks[j] = this.ranks[j - 1]
        if (Number.isFinite(this.ranks[j])) this.shortlist[j] = this.shortlist[j - 1]
        j--
      }
      this.ranks[j] = score
      this.shortlist[j] = a
    }
    for (const a of this.shortlist) {
      const d = p.position.distanceTo(a.world)
      if (!this.distance) this.distance = d
      if (d > this.range) {
        if (this.status === 'GRAPPLE READY') this.status = 'OUT OF RANGE'
        continue
      }
      if (
        this.offset.subVectors(p.position, a.world).dot(a.normal) < -0.12 ||
        p.collision.obstruction(p.position, a.world, 0.16) ||
        p.collision.obstruction(this.origin, a.world, 0.16)
      ) {
        this.status = 'TARGET BLOCKED'
        continue
      }
      this.selected = a
      this.status = rescue ? 'EMERGENCY GRAPPLE' : 'TARGET LOCKED'
      this.distance = d
      return a
    }
  }
}
