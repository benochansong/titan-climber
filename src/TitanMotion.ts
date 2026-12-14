import { Vector3, Quaternion, MathUtils } from 'three'
import type { TitanAIController } from './TitanAIController'
import type { TitanBodyPart as Part } from './TitanBodyPart'
import type { AttackId } from './TitanAIConfig'
import { lower, upper, up } from './TitanPerception'

const goalScale = new Vector3()
const down = new Vector3(0, -1, 0)
const q = new Quaternion(),
  target = new Vector3(),
  elbow = new Vector3(),
  pole = new Vector3()
const desired = new Quaternion()
const smooth = MathUtils.smoothstep
// Solve in shoulder space with a fixed reach. Forearm length includes the palm.
function reach(arm: Part, fore: Part, goal: Vector3, s: number, mix: number) {
  const parent = arm.parent!
  parent.updateWorldMatrix(true, false)
  target
    .copy(goal)
    .sub(parent.getWorldPosition(pole))
    .applyQuaternion(parent.getWorldQuaternion(q).invert())
    .divideScalar(parent.getWorldScale(goalScale).x)
    .sub(arm.position)
  const a = 4.55,
    b = 6.43,
    d = MathUtils.clamp(target.length(), 2.1, a + b - 0.02)
  target.normalize()
  const along = (a * a - b * b + d * d) / (2 * d)
  pole.set(s, -0.35, 1.15)
  pole.addScaledVector(target, -pole.dot(target)).normalize()
  elbow
    .copy(target)
    .multiplyScalar(along)
    .addScaledVector(pole, Math.sqrt(Math.max(0, a * a - along * along)))
  target.multiplyScalar(d).sub(elbow).normalize()
  desired.setFromUnitVectors(down, elbow.normalize())
  arm.quaternion.slerp(desired, mix)
  target.applyQuaternion(desired.invert())
  fore.quaternion.slerp(q.setFromUnitVectors(down, target), mix)
}
const goal = new Vector3()
export function pose(ai: TitanAIController) {
  const t = ai.titan,
    x = ai.action,
    id = x?.a.motion
  const w = x?.windup ?? 0,
    u = x?.progress ?? 0,
    v = x?.activeTime ?? -1,
    r = x?.recover ?? 0
  const s = x?.choice.side ?? 1,
    blend = w * (1 - r),
    swing = Math.sin(Math.PI * u),
    snap = blend * (1 - smooth(v, 0, x?.a.impact ?? 1))
  const tremor = Math.sin(u * Math.PI * 6) * swing,
    breaker = id === 'GRAPPLE_BREAKER',
    joint = x?.choice.joint ?? ''
  const { torso, pelvis, head, neck, root } = t
  const size = t.root.scale.y
  root.position.copy(ai.position)
  root.rotation.y = ai.yaw
  torso.rotation.z += ai.recoil
  head.rotation.y -= ai.recoil * 1.8
  const gaze = ai.sense.current?.local
  if (gaze && ai.sense.current?.visible)
    head.rotation.y += MathUtils.clamp(Math.atan2(gaze.x, gaze.z), -0.46, 0.46) * (1 - blend)
  const charge = id === 'RAMPAGE_CHARGE'
  const deep = id === 'EARTH_SHATTER',
    foot = deep || id === 'STONE_STOMP'
  const spin = id === 'TITAN_SPIN',
    fist = id === 'TITAN_FIST',
    sweep = id === 'SWEEPING_HAND' || id === 'LAST_GUARDIAN',
    whip = id === 'ARM_WHIP'
  const whole = id === 'BODY_SHAKE' || id === 'DESPERATE_SHAKE',
    kneel = id === 'KNEEL_AND_RISE'
  const terrain = !!x?.choice.plan
  const turns = spin ? s * (Math.PI * 2 * smooth(u, 0, 1) - 0.52 * snap) : 0
  root.rotation.y += turns
  const rest =
    ai.state === 'EXHAUSTED'
      ? 0.08 * Math.sin(Math.PI * Math.min(1, (ai.until - ai.time) / (2.15 * ai.rules.rest)))
      : 0
  const actionCrouch = fist
    ? 1.05 * (blend - 0.68 * snap)
    : kneel
      ? 0.82 * snap + 0.26 * blend * smooth(u, 0.4, 1)
      : deep
        ? 0.47 * (blend - 0.7 * snap)
        : charge
          ? 0.32 * blend
          : terrain
            ? 0.27 * blend
            : rest
  const body = ai.body,
    crouch = Math.max(actionCrouch, 1.05 * body.bend)
  const walk = Math.sin(ai.stride) * ai.pace * (1 - body.bend)
  pelvis.position.x = 0.27 * walk - (foot ? s * 0.65 * snap : 0)
  pelvis.position.y = 13.2 - 11.2 * (1 - Math.cos(crouch)) - 0.08 * walk * walk
  pelvis.rotation.y = 0.052 * walk + (whole ? 0.105 * tremor : spin ? 0.22 * s * swing : 0)
  torso.rotation.x += fist
    ? 1.21 * (blend - snap) - 0.16 * snap
    : charge
      ? 0.39 * blend
      : kneel
        ? 0.42 * snap
        : deep
          ? 0.38 * (blend - snap)
          : rest
  if (terrain) {
    torso.rotation.y += s * 0.26 * (snap - 0.25 * swing)
    const n = goal.copy(x!.choice.plan!.wall.normal).applyAxisAngle(up, -ai.yaw)
    torso.rotation.x += n.z * 0.082 * (blend - snap)
    torso.rotation.z -= n.x * 0.052 * (blend - snap)
  }
  if (id === 'CORE_SURGE') head.rotation.x -= 0.34 * snap
  if (id === 'COLLAPSING_TITAN') torso.rotation.x += 0.19 * swing
  if (id === 'DESPERATE_SHAKE') head.rotation.z += 0.36 * tremor
  if (whole) {
    torso.rotation.z += 0.116 * tremor
    torso.rotation.y += 0.16 * Math.sin(4 * Math.PI * u) * swing
  }
  if (spin) torso.rotation.y += s * 0.35 * swing
  if (id === 'TITAN_ROAR' || id === 'FINAL_ROAR') {
    neck.rotation.x -= 0.39 * blend
    torso.rotation.x += 0.19 * snap - 0.14 * blend + 0.023 * Math.sin(40 * u) * swing
  }
  if (id === 'HEAD_THRASH' || (breaker && /Head|Neck/.test(joint))) {
    head.rotation.y += 0.84 * tremor - s * 0.18 * snap
    neck.rotation.z = 0.27 * Math.sin(4 * Math.PI * u) * swing
  }
  if (breaker) {
    torso.rotation.y += s * 0.52 * Math.sin(u * 2 * Math.PI) * swing
    torso.rotation.z += s * (0.09 * snap - 0.31 * swing)
  }
  torso.rotation.y *= body.shake
  torso.rotation.z *= body.shake
  torso.rotation.x += 0.15 * body.bend + (body.chest ? 0.06 : 0)
  if (body.knees === 1) {
    pelvis.position.x += body.side * body.bend * 0.65
    torso.rotation.z -= body.side * body.bend * 0.095
  }
  if (body.head) neck.rotation.x += 0.17
  for (const b of t.sides) {
    const limb = body.limb(b.s)
    const { arm, fore, hand, thigh, knee, foot: ankle, shin } = b
    const chosen = b.s === s
    const gait = walk * b.s * (1 - limb.leg * 0.74)
    const high = foot && chosen ? snap * (deep ? 1.18 : 0.93) : 0
    const kick = chosen && (id === 'LEG_SHAKE' || (breaker && lower.test(joint))) ? 1 : 0
    const lift = Math.max(gait, 0) * 0.29 + kick * (0.31 * blend + 0.17 * tremor)
    const bend = crouch + lift + high
    const stride =
      (charge ? 0.39 : 0.14) * Math.cos(ai.stride) * b.s * ai.pace * (1 - 0.73 * limb.leg) * (1 - body.bend)
    thigh.rotation.x = stride - bend + (whole ? 0.1 * tremor : 0)
    thigh.rotation.z = kick * s * (0.21 * blend + 0.24 * tremor)
    knee.rotation.x = 1.91 * bend
    if (limb.knee) {
      thigh.rotation.x += 0.64 * body.bend
      knee.rotation.x -= 1.2 * body.bend
    }
    shin.rotation.x = 0
    if (limb.knee && body.bend > 0) {
      const angle = thigh.rotation.x + knee.rotation.x
      const rise = pelvis.position.y - 0.8 - 5.1 * Math.cos(thigh.rotation.x) - Math.cos(angle) - 1.15
      shin.rotation.x = (Math.acos(MathUtils.clamp(rise / 5.1, -1, 1)) - angle) * Math.min(1, body.bend * 4)
    }
    ankle.rotation.x = -thigh.rotation.x - knee.rotation.x - shin.rotation.x
    ankle.position.y = -5.1 + 0.08 * walk * walk
    const attackArm = chosen && (sweep || whip || fist)
    const limit =
      attackArm ||
      terrain ||
      charge ||
      kneel ||
      spin ||
      whole ||
      deep ||
      breaker ||
      id === 'TITAN_ROAR' ||
      id === 'FINAL_ROAR'
        ? blend
        : 0
    arm.scale.y = MathUtils.lerp(arm.scale.y, 1, limit)
    hand.scale.y = 1 / arm.scale.y
    arm.rotation.z +=
      b.s *
      (spin
        ? 1.05 * blend
        : whole
          ? 0.28 * blend + 0.18 * tremor
          : deep
            ? 0.48 * snap
            : charge
              ? 0.22 * blend
              : 0)
    if (terrain) arm.rotation.x += 0.45 * blend
    if (charge) arm.rotation.x += 0.56 * gait
    if (breaker && chosen && upper.test(joint)) {
      arm.rotation.z += s * (0.24 * snap + 1.08 * swing)
      fore.rotation.x -= 0.6 * tremor
    }
    if (attackArm && x && blend > 0) {
      if (fist) {
        goal
          .set(s * 6.7, 24, 6)
          .applyAxisAngle(up, x.yaw)
          .add(x.origin)
        target.copy(x.aim).setY(2)
        goal.lerp(target, smooth(v, 0, x.a.impact))
      } else if (whip) {
        const angle = s * (1.55 - 2.56 * smooth(u, 0, 1))
        goal.set(
          s * 6 + 10 * Math.sin(angle),
          MathUtils.clamp(x.aim.y, 13, 25) + 3 - 6 * u,
          10 * Math.cos(angle),
        )
        goal.applyAxisAngle(up, x.yaw).add(x.origin)
      } else {
        goal.copy(x.aim).sub(x.origin).applyAxisAngle(up, -x.yaw)
        goal.y =
          MathUtils.clamp(goal.y, 14 * size, (id === 'LAST_GUARDIAN' ? 31 : 26) * size) +
          3.8 -
          8 * smooth(u, 0, 1)
        goal.x += s * (1.7 - 4 * u)
        goal.z = Math.max(4.8, goal.z + 1)
        goal.applyAxisAngle(up, x.yaw).add(x.origin)
      }
      goal.x += limb.hand * s * 1.7
      reach(arm, fore, goal, s, blend * (1 - limb.drop * 0.42))
      hand.rotation.z *= 1 - blend
    }
    const drop = limb.drop
    if (drop > 0) {
      arm.scale.y = MathUtils.lerp(arm.scale.y, 1, drop)
      hand.scale.y = 1 / arm.scale.y
      arm.rotation.z = MathUtils.lerp(arm.rotation.z, b.s * 0.09, drop)
      arm.rotation.x = MathUtils.lerp(arm.rotation.x, 0.09 * Math.sin(ai.time * 1.4), drop)
      fore.rotation.x = MathUtils.lerp(fore.rotation.x, -0.13, drop)
    }
  }
  if (spin && x?.done) root.rotation.y = ai.yaw
  if (t.variant !== 'stone' && x) {
    const energy = x.a.effect
    if (['pulse', 'beam', 'salvo', 'fireball', 'breath'].includes(energy)) {
      head.rotation.x += 0.32 * snap
      torso.rotation.x += 0.15 * swing
    }
    if (energy === 'vent' || energy === 'eruption' || energy === 'inferno') torso.rotation.x += 0.3 * blend
    if (energy === 'spark' || energy === 'hot') neck.rotation.z += 0.16 * tremor
    if (energy === 'pull' || energy === 'push') pelvis.rotation.y += 0.25 * blend
  }
  for (const core of t.weakPoints)
    core.scale.multiplyScalar((1 + snap * 1.44 + swing * 0.32) * (body.power ? 1 : 0.45))
}

export class BodyMotion {
  position = new Vector3()
  rotation = new Quaternion()
  velocity = new Vector3()
  acceleration = new Vector3()
  angularVelocity = new Vector3()
  angularAcceleration = new Vector3()
  impact = 0
  stability = 1
  displacement = 0
  attack?: AttackId
  sample(part: Part, dt: number, id?: AttackId) {
    target.setFromMatrixPosition(part.matrixWorld)
    part.matrixWorld.decompose(goal, q, pole)
    const k = dt > 0 ? 1 / dt : 0
    this.acceleration.copy(this.velocity).negate()
    this.velocity.subVectors(target, this.position).multiplyScalar(k)
    this.acceleration.add(this.velocity).multiplyScalar(k)
    this.angularAcceleration.copy(this.angularVelocity).negate()
    desired.copy(q).multiply(this.rotation.invert())
    const sin = Math.hypot(desired.x, desired.y, desired.z)
    const angle = 2 * Math.atan2(sin, Math.abs(desired.w))
    this.angularVelocity
      .set(desired.x, desired.y, desired.z)
      .multiplyScalar(sin > 1e-7 ? (angle * k * Math.sign(desired.w)) / sin : 0)
    this.angularAcceleration.add(this.angularVelocity).multiplyScalar(k)
    this.rotation.copy(q)
    this.position.copy(target)
    this.attack = id
    this.displacement = 2 * Math.acos(Math.min(1, Math.abs(part.quaternion.w)))
    this.impact = Math.min(1, (this.acceleration.length() + this.angularAcceleration.length() * 2) / 135)
    this.stability = 1 - 0.58 * this.impact
  }
}
