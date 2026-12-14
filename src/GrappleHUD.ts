import { setCaption } from './HUDManager'
import { Vector3 } from 'three'
import type { PlayerController } from './PlayerController'
import type { CameraController } from './CameraController'
import { grapple as g } from './GrappleConfig'

export class GrappleHUD {
  private reticle = document.getElementById('reticle')!
  private marker = document.getElementById('lock')!
  private info = document.getElementById('grappler')!
  private banner = document.getElementById('air')!
  private vector = new Vector3()
  update(p: PlayerController, view: CameraController) {
    const h = p.hook,
      r = h.rope,
      a = h.anchor ?? h.projectile ?? h.aim.selected
    const status = h.connected ? 'GRAPPLE ATTACHED' : h.firing ? 'FIRING' : h.blocked || h.aim.status
    const valid = h.connected || (!h.blocked && !h.firing && !!h.aim.selected)
    const style =
      (valid ? 'valid ' : '') +
      (status === 'LOW ENERGY'
        ? 'empty '
        : valid && (h.rescue || h.emergency)
          ? 'rescue '
          : h.connected
            ? 'linked '
            : status === 'TARGET BLOCKED'
              ? 'blocked '
              : status === 'OUT OF RANGE'
                ? 'distant '
                : '') +
      (h.precision ? 'fine' : '')
    if (this.reticle.className !== style) this.reticle.className = style
    if (!a || !valid) {
      if (!this.marker.hidden) this.marker.hidden = true
    }
    if (a && valid) {
      view.camera.updateMatrixWorld()
      const v = this.vector.copy(a.world).project(view.camera)
      const outside = v.z > 1 || v.z < -1
      if (this.marker.hidden !== outside) this.marker.hidden = outside
      this.marker.style.left = (v.x * 0.5 + 0.5) * 100 + '%'
      this.marker.style.top = (0.5 - v.y * 0.5) * 100 + '%'
    }
    const d = a ? p.position.distanceTo(a.world) : h.aim.distance
    const cd = (n: number) => (n > 0 ? n.toFixed(1) + 's' : 'READY')
    const msg = h.connected
      ? r.blocked
        ? 'TARGET BLOCKED'
        : r.level !== 'NORMAL'
          ? r.level
          : r.rate < -0.1
            ? 'REELING IN'
            : r.rate > 0.1
              ? 'ROPE EXTENDING'
              : status
      : status
    const speed = p.velocity.length()
    setCaption(
      this.info,
      'F  /  ' +
        msg +
        '\n' +
        (d ? d.toFixed(1) + ' M  ·  ' : '') +
        'RANGE ' +
        h.aim.range +
        ' M' +
        (h.anchor
          ? '\nROPE ' + r.length.toFixed(1) + ' / ' + r.maximum + ' M   ·   ' + Math.round(r.load * 100) + '%'
          : '') +
        '\nF  ' +
        cd(h.cooldown) +
        '     SHIFT  ' +
        cd(h.boostCD) +
        (speed > 1 ? '    ' + speed.toFixed(1) + ' M/S' : ''),
    )
    this.info.classList.toggle('limit', h.connected && (r.load >= 0.59 || !!r.blocked))
    const action = h.canGrab
      ? 'REATTACH AVAILABLE   /   E'
      : h.messageTime
        ? h.message
        : h.rescue && valid
          ? 'EMERGENCY GRAPPLE   /   F'
          : p.energy < g.rescue * h.tuning.cost
            ? 'LOW ENERGY'
            : ''
    setCaption(
      this.banner,
      action + (h.combo.count ? '\n' + h.combo.label + '  ×' + h.combo.count + '   +' + h.combo.points : ''),
    )
  }
}
