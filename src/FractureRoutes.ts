import { ClimbAnchor } from './ClimbAnchor'
import type { PartDamage } from './PartDamage'
import { anchorOwner, type Zone } from './Structure'
import type { PlayerController } from './PlayerController'
import { Sculpt } from './art'

export class FractureRoutes {
  constructor(d: PartDamage) {
    const list = d.titan.anchors,
      inner = new Map<ClimbAnchor, ClimbAnchor>()
    for (const a of list.slice()) {
      const z = d.get(anchorOwner(a))
      if (!z) continue
      if (!z.plate && z.type !== 'Elbow') {
        z.supports.push(a)
        continue
      }
      a.owner = z.id
      z.anchors.push(a)
      const p = a.local.clone(),
        n = a.localNormal
      if (Math.abs(n.z) > 0.9) {
        p.z -= n.z * 0.11
        if (z.id === 'Chest') {
          p.x = Math.sign(p.x) * 1.08
          p.z = 3.63
        }
        if (z.id === 'Head' && p.z > 0 && p.y > 1.5) {
          p.x = Math.sign(p.x) * 0.53
          p.z = 2.79
        }
        if (z.type === 'Shoulder') p.x *= 0.86
        if (z.id === 'Back') p.x *= 0.76
      }
      const b = new ClimbAnchor(
        'I-' + a.id,
        a.part,
        p,
        n,
        a.route,
        a.rest || z.id === 'Chest' || (z.id === 'Head' && p.y > 2) ? 'REST' : 'HANDHOLD',
        'stable',
      )
      b.active = b.connectable = false
      inner.set(a, b)
      list.push(b)
      z.replacements.push(b)
    }
    for (const [a, b] of inner) {
      for (const other of a.neighbors) {
        b.connect(other, a.jumps.has(other))
        if (inner.has(other)) b.connect(inner.get(other)!, a.jumps.has(other))
      }
      // A short jump can skip a damaged outside hold on the new route.
      for (const c of list)
        if (
          c !== b &&
          Math.abs(c.world.y - b.world.y) > 2.7 &&
          b.world.distanceToSquared(c.world) < 4.75 ** 2 &&
          c.normal.dot(b.normal) > 0.65 &&
          !b.neighbors.has(c)
        )
          b.connect(c, true)
    }
    for (const z of d.zones.values())
      if (z.replacements.length) {
        const art = new Sculpt()
        const built = new Set<string>()
        for (const b of z.replacements) {
          // Neighbouring lanes can converge at a single interior ledge.
          const key = b.local
            .toArray()
            .map((v) => v.toFixed(2))
            .join(',')
          if (built.has(key)) continue
          built.add(key)
          const p = b.local,
            n = b.localNormal,
            yaw = Math.atan2(n.x, n.z)
          art.box(0x344a53, [p.x - 0.48 * n.x, p.y - 0.1, p.z - 0.48 * n.z], [1.16, 0.36, 1.38], [0, yaw, 0])
          art.box(
            0x49ffde,
            [p.x + 0.23 * n.x, p.y, p.z + 0.23 * n.z],
            [0.89, 0.085, 0.065],
            [0, yaw, 0],
            true,
          )
          if (b.rest) {
            const high = z.id === 'Head' && p.y > 3.5
            art.box(
              0x467274,
              [p.x, p.y - 1, p.z - (high ? 0.33 : 0)],
              [1.37, 0.22, high ? 1.18 : 2.12],
              [0, yaw, 0],
            )
          }
        }
        const i = z.part.children.length
        art.bake(z.part)
        for (const m of z.part.children.slice(i)) {
          m.userData.inside = z.id
          m.visible = false
        }
      }
  }
  refresh(z: Zone) {
    for (const a of z.supports) a.damage = Math.min(3, z.level)
    for (const a of z.anchors) {
      a.damage = z.level
      a.active = !z.detached
      a.connectable = a.active && !(z.level >= 3 && a.route === 'D')
      a.canJump = z.level < 3
    }
    for (const b of z.replacements) b.active = b.connectable = z.detached
    for (const m of z.part.children) {
      if (m.userData.owner === z.id) {
        m.visible = !z.detached
        m.userData.disabled = z.detached
      }
      if (m.userData.inside === z.id) m.visible = z.detached
    }
  }
  collapse(z: Zone, p: PlayerController) {
    this.refresh(z)
    const c = p.climb,
      h = p.hook,
      s = p.survival
    if (h.aim.selected && !h.aim.selected.active) h.aim.reset()
    if (h.anchor && !h.anchor.active) {
      s.events.emit('ON_ANCHOR_DESTROYED')
      h.release(false, true)
      return 'ROPE'
    }
    const lost = [c.current, c.target].find((a) => a && !a.active)
    if (!lost) return ''
    const valid = c.limbs.contacts.filter((k) => k.planted && k.anchor?.active)
    const hands = valid.filter((k) => c.limbs.contacts.indexOf(k) < 2)
    const hold = hands[0]?.anchor ?? valid[0]?.anchor
    if (hold && (hands.length || valid.length >= 2)) {
      c.attach(hold, p.position, true)
      if (hands.length === 1 && valid.length < 3) {
        s.setRisk('ONE_HAND_HANG')
        p.fsm.enter('ONE_HAND_HANG')
        return 'HAND'
      }
      return 'SAFE'
    }
    p.velocity.copy(lost.velocity).clampLength(0, 16).addScaledVector(lost.normal, 1.9)
    s.release()
    c.detach()
    p.fsm.enter('DETACHING')
    return 'FALL'
  }
}
