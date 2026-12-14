import { patterns, survival } from './SurvivalConfig'
const { interval, warning } = survival.timing
export class ShakePattern {
  id = 0
  index = 0
  until: number = interval
  get warning() {
    return this.until > 0 && this.until <= warning
  }
  get active() {
    return this.until <= 0 && this.until > -0.94
  }
  get pulse() {
    return this.active ? Math.sin((-this.until * Math.PI) / 0.94) : 0
  }
  get pattern() {
    return patterns[this.index]
  }
  reset() {
    this.id = 0
    this.index = 0
    this.until = interval
  }
  trigger(index: number) {
    this.index = index
    this.id++
    this.until = warning
  }
  tick(dt: number) {
    this.until -= dt
    if (this.until <= -1.2) {
      this.index = (this.index + 1) % patterns.length
      this.id++
      this.until += interval
    }
  }
}
