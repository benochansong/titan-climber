import type { ShakePattern } from './ShakePattern'
import { survival } from './SurvivalConfig'
const timing = survival.timing
export type Hold = 'PERFECT' | 'GOOD' | 'LATE' | 'FAILED'
export class ResistanceSystem {
  private last = -1
  private wasHeld = false
  private lead = Infinity
  private lock = 0
  private notified = -1
  result: Hold | '' = ''
  display = 0
  held = false
  tick(dt: number, held: boolean, wave: ShakePattern, alert: () => void): Hold | undefined {
    this.display = Math.max(0, this.display - dt)
    this.lock -= dt
    this.held = held
    if (wave.warning && this.notified !== wave.id) {
      this.notified = wave.id
      alert()
    }
    if (held && !this.wasHeld) {
      this.lead = this.lock <= 0 ? wave.until : Infinity
      this.lock = timing.lockout
    }
    this.wasHeld = held
    if (this.last === wave.id || !wave.active || (!held && wave.until > -timing.late)) return
    this.last = wave.id
    this.display = 1.25
    this.result = !held
      ? 'FAILED'
      : this.lead < 0
        ? 'LATE'
        : this.lead <= timing.perfect * wave.precision
          ? 'PERFECT'
          : 'GOOD'
    return this.result
  }
}
