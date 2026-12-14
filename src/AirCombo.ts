import type { SurvivalScore } from './SurvivalScore'
const names = [
  'GRAPPLE MASTER',
  'AIR WALKER',
  'TITAN SWINGER',
  'PERFECT LANDING',
  'DEATH ESCAPE',
  'SKY HUNTER',
  'CHAIN MASTER',
  'LEGENDARY CLIMBER',
]
export class AirCombo {
  private credited = new Set<string>()
  time = 0
  points = 0
  count = 0
  label = ''
  award(index: number, id: string) {
    const key = index + '-' + id
    if (this.credited.has(key)) return
    this.credited.add(key)
    this.time = 4
    this.count++
    this.points += (index + 1) * 10 * Math.min(this.count, 6)
    this.label = names[index]
  }
  tick(dt: number, score: SurvivalScore, stable: boolean) {
    if (!this.count) return
    this.time -= dt
    if (stable || this.time <= 0) {
      score.air += this.points
      this.time = this.points = this.count = 0
      this.label = ''
    }
  }
  reset() {
    this.time = this.points = this.count = 0
    this.label = ''
    this.credited.clear()
  }
}
