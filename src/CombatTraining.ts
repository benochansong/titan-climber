import type { CombatSystem } from './CombatSystem'
import type { CameraController } from './CameraController'
import type { Hit } from './PartDamage'
export const lessons = [
  '블레이드로 세 번 연속 명중시키세요',
  '무릎에 붙은 채 한 손으로 베세요',
  '우클릭으로 가슴의 발광 코어를 조준해 명중시키세요',
  '어깨 발판에서 해머로 강타하세요',
  'Space로 점프 후 공중에서 베세요',
  '스윙하며 권총으로 거인을 맞히세요',
  '스윙 속도를 얻고 F 해제 후 거인을 향해 스피어 돌진',
  '다리 흔들기 직전에 Ctrl로 버틴 뒤 반격하세요',
  'G로 설치하고 Space로 이탈해 폭발 반경을 벗어나세요',
  '연속 타격으로 게이지를 채우고 Q 발동 후 두 번 명중시키세요',
]
export class CombatTraining {
  lesson = 0
  passed = false
  ready = false
  private hits = 0
  private swing = 0
  private waiting = 0
  constructor(private c: CombatSystem) {
    c.subscribe((e, h) => {
      if (!this.lesson || this.passed) return
      if (e === 'ON_ATTACK_HIT' && h) this.evaluate(h)
    })
  }
  get label() {
    return !this.lesson
      ? ''
      : '전투 ' +
          String(this.lesson).padStart(2, '0') +
          '　' +
          (this.passed
            ? '성공　Enter 다음 과정'
            : lessons[this.lesson - 1] + (this.ready ? '　Space 시작' : '　T 재시도'))
  }
  start(n: number, view: CameraController) {
    this.lesson = n
    this.ready = n === 6 || n === 7
    this.passed = false
    this.hits = this.swing = this.waiting = 0
    const c = this.c,
      p = c.p,
      t = c.ai.titan
    c.ai.automatic = !n
    if (!n) return
    c.weapon = [0, 0, 2, 1, 0, 3, 4, 0, 0, 0][n - 1]
    p.position.set(2.45, 0.9, n === 5 ? 4.7 : 5.95)
    if ([2, 4, 8, 9].includes(n)) {
      const a = t.anchors.find((a) =>
        n === 4 ? a.id === 'AR-90' : a.route === 'A' && a.part.name === 'R Knee',
      )!
      p.climb.attach(a, p.position.copy(a.world).addScaledVector(a.normal, 0.53))
    }
    if (n === 3) p.position.set(0.03, 0.9, 28)
    if (n === 6 || n === 7) {
      const a = t.anchors.find((a) => a.id === 'AR-88')!
      p.position.set(1.75, 14, 14)
      p.velocity.set(0, -7, -5)
      p.hook.latch(a)
      p.fsm.enter('GRAPPLE_SWINGING')
    }
    if (n === 10) c.gauge = 70
    p.model.pose(1, p)
    view.reset(p)
    if ([1, 5, 10].includes(n)) view.focus(p, n === 5 ? 1.5 : 1.8)
    if (n === 3) view.focus(p, 21.4)
    if (n === 6 || n === 7) view.focus(p, 18)
  }
  step(dt: number) {
    if (!this.lesson || this.passed) return
    const { ai, p } = this.c
    if (p.hook.connected) this.swing = Math.max(this.swing, p.velocity.length())
    if (this.lesson === 8 && !ai.action && (this.waiting += dt) > 0.8) {
      ai.force('LEG_SHAKE')
      this.waiting = 0
    }
  }
  private evaluate(h: Hit) {
    const p = this.c.p
    switch (this.lesson) {
      case 1:
        this.passed = h.weapon === 'BLADE' && h.stage === 3 && this.c.combo >= 3
        break
      case 2:
        this.passed = h.technique === 'CLIMB_ATTACK' && h.weapon === 'BLADE' && h.partId.endsWith('Knee')
        break
      case 3:
        this.passed = h.aim && h.weapon === 'RIFLE' && h.partId === 'Chest' && h.surface.endsWith('CORE')
        break
      case 4:
        this.passed = !!p.climb.resting && h.weapon === 'HAMMER'
        break
      case 5:
        this.passed = h.technique === 'AIR_SLASH'
        break
      case 6:
        this.passed = h.technique === 'SWING_ATTACK' && p.hook.connected && this.swing >= 4
        break
      case 7:
        this.passed = h.technique === 'THUNDER_DIVE' && h.momentum >= 1.5 && this.swing >= 6
        break
      case 8:
        this.passed = h.counter > 1
        break
      case 9:
        this.passed = h.weapon === 'BOMB' && p.position.distanceTo(h.point) > 4 && p.health.value > 0
        break
      case 10:
        if (h.boost) this.passed = ++this.hits >= 2
        break
    }
  }
}
