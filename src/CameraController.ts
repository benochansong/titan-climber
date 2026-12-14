import { MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { Controls } from './InputManager'
import { config } from './GameConfig'
import { PlayerController } from './PlayerController'
const c = config.camera
export class CameraController {
  rollScale = 1
  camera = new PerspectiveCamera(62, 1, c.near, c.far)
  private aim = new Vector3()
  private dest = new Vector3()
  private pitch = 0.24
  yaw = 0
  reduced = false
  dynamic = 1
  focus(p: PlayerController, height: number) {
    this.pitch = Math.atan2(height - p.position.y - 1.5, Math.max(1, p.position.z - 3))
    this.update(1, p, new Controls())
  }
  threat = 0
  shake = 0
  shakeScale = 1
  zoom = 1
  private manual = 0
  private range: number = c.ground
  private autoPitch = 0
  reset(p: PlayerController) {
    this.manual = this.autoPitch = 0
    this.range = c.ground
    this.aim.copy(p.position)
    this.pitch = 0.24
    this.yaw = this.shake = 0
    this.update(1, p, new Controls())
  }
  track(p: PlayerController, point: Vector3) {
    const v = this.dest.subVectors(point, p.position)
    this.yaw = Math.atan2(-v.x, -v.z)
    this.pitch = Math.atan2(v.y - (p.climb.active ? 0.32 : 1.5), Math.hypot(v.x, v.z))
    this.update(1, p, new Controls())
  }
  intro() {
    const cam = this.camera
    cam.position.set(-7, 2.25, 29)
    cam.fov = 58
    cam.lookAt(-7.8, 14.4, 0)
    cam.updateProjectionMatrix()
  }
  update(dt: number, p: PlayerController, input: Controls) {
    const h = p.hook
    const speed = p.velocity.length()
    const flight = h.connected || h.released
    const sensitivity = c.sensitivity * (input.aim ? 0.52 : 1)
    if (!h.connected && input.wheel) this.zoom = MathUtils.clamp(this.zoom + input.wheel * 0.065, 0.78, 1.5)
    this.yaw -= input.dx * sensitivity
    this.pitch = MathUtils.clamp(this.pitch - input.dy * sensitivity, -1.26, 1.38)
    const climbing = p.climb.active
    this.manual = input.dx || input.dy ? 1.45 : Math.max(0, this.manual - dt)
    const n = p.climb.normal
    if (climbing && p.field?.b.h.state !== 'ESCAPE_SEQUENCE' && !this.manual && !input.aim && !h.firing) {
      const angle = Math.atan2(n.x, n.z) - this.yaw
      this.yaw += Math.atan2(Math.sin(angle), Math.cos(angle)) * (1 - Math.exp(-dt * 5))
      this.pitch +=
        ((n.y > 0.66 ? -0.74 : p.climb.resting ? -0.36 : p.height > 18 ? -0.14 : 0.09) - this.pitch) *
        (1 - Math.exp(-dt * 2.3))
    }
    // A descending attachment (especially the collapsing crown) is not a free fall.
    this.autoPitch +=
      ((!climbing && p.velocity.y < -6 && !input.aim && !h.rescue && !flight ? -0.35 : 0) - this.autoPitch) *
      (1 - Math.exp(-dt * 4))
    const pitch = MathUtils.clamp(this.pitch + this.autoPitch, -1.33, 1.38)
    this.range +=
      ((climbing
        ? p.climb.resting
          ? 5.65
          : c.climbing
        : flight
          ? c.ground + Math.min(3, speed * 0.13)
          : c.ground) *
        this.zoom -
        this.range) *
      (1 - Math.exp(-dt * 5))
    const distance = this.range
    this.dest.copy(p.position)
    this.dest.y += climbing ? 0.32 : flight ? 0.76 : 1.5
    // Keep the crosshair aligned with the requested elevation at the ground plane.
    const shoulder = MathUtils.smoothstep(pitch, 0.29, 0.86) * (climbing ? 0.48 : 0.88)
    this.dest.x += Math.cos(this.yaw) * shoulder
    this.dest.z -= Math.sin(this.yaw) * shoulder
    if (flight && !input.aim) this.dest.addScaledVector(p.velocity, 0.058)
    this.aim.lerp(this.dest, 1 - Math.exp(-dt * 16))
    // Do not let the smoothed pivot lag behind a fast-moving attachment plane.
    if (climbing) {
      const delta = this.dest.sub(this.aim).dot(n)
      if (delta > 0.2) this.aim.addScaledVector(n, delta - 0.2)
    }
    const d = Math.min(
      distance * Math.cos(pitch),
      pitch > 0.01 ? Math.max(0.25, (this.aim.y - 0.38) / Math.tan(pitch)) : Infinity,
    )
    this.dest.set(d * Math.sin(this.yaw), -distance * Math.sin(pitch), d * Math.cos(this.yaw)).add(this.aim)
    this.dest.y = Math.max(0.38, this.dest.y)
    const allowed = p.collision.distance(this.aim, this.dest)
    this.dest.sub(this.aim).setLength(allowed)
    this.camera.position.copy(this.aim).add(this.dest)
    this.shake *= Math.exp(-dt * 7)
    this.camera.position.y += (Math.random() - 0.5) * this.shake * this.shakeScale * (this.reduced ? 0 : 1)
    // The elevated look-at pivot and the climber can be on opposite sides of a ledge.
    const eye = this.camera.position
    if (climbing && allowed < 1.2) {
      const sign = Math.sin(this.yaw - Math.atan2(n.x, n.z)) >= 0 ? 1 : -1
      this.dest
        .set(n.z * sign, 0.2, -n.x * sign)
        .addScaledVector(n, 1.35)
        .setLength(this.range)
        .add(this.aim)
      const fallback = p.collision.distance(this.aim, this.dest)
      if (fallback > allowed) {
        const t = MathUtils.smoothstep(1.2 - allowed, 0, 0.9)
        this.dest.sub(this.aim).setLength(fallback).add(this.aim)
        eye.lerp(this.dest, t)
      }
    }
    const clear = p.collision.distance(p.position, eye)
    if (clear < eye.distanceTo(p.position)) eye.sub(p.position).setLength(clear).add(p.position)
    this.camera.lookAt(this.aim)
    if (p.field && !this.reduced) this.camera.rotateZ(p.field.gravity.roll * this.rollScale)
    this.camera.fov +=
      ((input.aim ? 44 : 62 + (this.reduced ? 0 : this.threat * this.dynamic)) +
        (this.reduced || input.aim
          ? 0
          : flight
            ? Math.min(17, speed * 0.58)
            : p.climb.leap
              ? 7
              : Math.max(0, -p.velocity.y * 0.43)) *
          this.dynamic -
        this.camera.fov) *
      (1 - Math.exp(-dt * 6))
    if (flight && !this.reduced && !input.aim)
      this.camera.rotateZ(
        MathUtils.clamp(-p.velocity.x * 0.002, -0.045, 0.045) * this.dynamic * this.rollScale,
      )
    this.camera.updateProjectionMatrix()
    h.aim.origin.copy(this.camera.position)
    this.camera.getWorldDirection(h.aim.direction)
  }
}
