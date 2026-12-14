import { items } from './SurvivalConfig'
export class ConsumableSystem {
  selected = 0
  cooldown = [0, 0, 0, 0]
  stock = [0, 0, 0, 0]
  remaining = 0
  get item() {
    return items[this.selected]
  }
  cancel() {
    this.remaining = 0
  }
  tick(dt: number, selection: number, use: boolean, allowed: boolean, benefit: (i: number) => boolean) {
    for (let i = 0; i < 4; i++) this.cooldown[i] = Math.max(0, this.cooldown[i] - dt)
    if (selection >= 0 && selection < 4 && selection !== this.selected) {
      this.cancel()
      this.selected = selection
    }
    if (!allowed) {
      this.cancel()
      return
    }
    const i = this.selected
    if (use && this.stock[i] > 0 && !this.remaining && !this.cooldown[i]) this.remaining = this.item.time
    if (this.remaining) {
      this.remaining = Math.max(0, this.remaining - dt)
      if (!this.remaining && benefit(i)) {
        this.stock[i]--
        this.cooldown[i] = this.item.cooldown
      }
    }
  }
}
