import { config } from './GameConfig'
const g = config.grip
const limits = [0.75, 0.5, 0.25, 0.1, 0]
export class GripSystem {
  max: number = g.max
  value: number = g.max
  level = 0
  rate = 0
  multiplier = 1
  get low() {
    return this.level >= 3
  }
  get label() {
    return ['STABLE', 'TIRED', 'STRAINED', 'DANGER', 'CRITICAL', 'GRIP FAILURE'][this.level]
  }
  change(amount: number) {
    const old = this.value
    this.value = Math.max(0, Math.min(this.max, this.value + amount))
    const f = this.value / this.max
    while (this.level < limits.length && f <= limits[this.level]) this.level++
    while (this.level > 0 && f > limits[this.level - 1] + (this.level === 5 ? 0 : 0.018)) this.level--
    return this.value - old
  }
  cost(moving: boolean, y: number, fast: boolean, one: boolean, overhang: boolean, hold: boolean) {
    return one
      ? g.hand
      : hold
        ? g.brace
        : overhang
          ? g.overhang
          : !moving
            ? g.hang
            : fast
              ? g.rush
              : y < 0
                ? g.down
                : y > 0
                  ? g.move
                  : g.horizontal
  }
}
