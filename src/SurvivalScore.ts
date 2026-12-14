export class SurvivalScore {
  destruction = 0
  combat = 0
  air = 0
  seconds = 0
  peak = 0
  distance = 0
  climbing = 0
  spent = 0
  restored = 0
  damage = 0
  holds = 0
  perfect = 0
  slips = 0
  saves = 0
  falls = 0
  used = 0
  rests = 0
  get grade() {
    const score =
      this.peak * 2.6 +
      Math.min(18, this.combat / 100) +
      Math.min(18, this.destruction / 200) +
      Math.min(22, this.air / 70) +
      this.perfect * 6 +
      this.saves * 4 +
      this.holds * 2 -
      this.damage * 0.16 -
      this.falls * 5
    return ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'][[12, 28, 46, 64, 78, 92].filter((t) => score >= t).length]
  }
  summary() {
    return (
      '최고 ' +
      this.peak.toFixed(1) +
      ' m　생존 ' +
      Math.floor(this.seconds) +
      '초　등반 ' +
      this.distance.toFixed(1) +
      ' m\n추락 ' +
      this.falls +
      '회　피해 ' +
      Math.round(this.damage) +
      '　저항 ' +
      this.holds +
      '회　평가 ' +
      this.grade +
      '\n공중 점수 ' +
      this.air +
      '　전투 점수 ' +
      this.combat +
      '　파괴 ' +
      this.destruction
    )
  }
}
