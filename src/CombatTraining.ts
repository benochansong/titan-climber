import type { CombatSystem } from './CombatSystem'
import type { CameraController } from './CameraController'
import type { Hit } from './PartDamage'
export const lessons = [
  '블레이드로 세 번 연속 명중시키세요',
  '무릎에 붙은 채 한 손으로 베세요',
  '우클릭으로 가슴 중앙 장갑를 조준해 명중시키세요',
  '어깨 발판에서 해머로 강타하세요',
  'Space로 점프 후 공중에서 베세요',
  '스윙하며 권총으로 거인을 맞히세요',
  '스윙 속도를 얻고 F 해제 후 거인을 향해 스피어 돌진',
  '다리 흔들기 직전에 Ctrl로 버틴 뒤 반격하세요',
  'G로 설치하고 Space로 이탈해 폭발 반경을 벗어나세요',
  '연속 타격으로 게이지를 채우고 Q 발동 후 두 번 명중시키세요',
  '좌클릭으로 가슴 중앙 장갑에 균열을 내세요',
  '해머로 어깨 장갑을 제거하세요',
  '오른쪽 무릎을 부수고 자세가 낮아질 때까지 버티세요',
  'T 스캐너로 약점을 탐지하세요',
  '하부를 베고 W로 올라가 중앙 패널도 제거하세요',
  '중앙 패널을 베고 붕괴 전에 W로 탈출하세요',
  '중앙 패널을 베고 추락한 뒤 F로 구조하세요',
  '정면을 향해 좌클릭으로 돌진해 중앙 장갑을 깨세요',
  '하부와 중앙 제거 후 W로 대피하고 A+S로 돌아와 핵을 베세요',
  '무릎 → 하부 → 중앙 → 가슴 핵 → 머리 장갑 → 머리 핵',
]
export class CombatTraining {
  lesson = 0
  passed = false
  ready = false
  private order = 0
  private hits = 0
  private swing = 0
  private waiting = 0
  constructor(private c: CombatSystem) {
    c.destruction.subscribe((e) => {
      if (this.lesson < 11 || this.passed || e.weapon === 'TEST') return
      const part = e.partId
      switch (this.lesson) {
        case 11:
          this.passed = e.type === 'ON_ARMOR_CRACKED' && part === 'Chest'
          break
        case 12:
          this.passed = e.type === 'ON_ARMOR_DETACHED' && ['BLADE', 'HAMMER'].includes(e.weapon)
          break
        case 13:
          if (e.type === 'ON_TITAN_KNEEL') this.order = 1
          break
        case 14:
          this.passed = e.type === 'ON_WEAKPOINT_DETECTED'
          break
        case 15:
          this.passed = e.type === 'ON_WEAKPOINT_EXPOSED' && part === 'Primary'
          break
        case 16:
          this.passed =
            e.type === 'ON_ARMOR_DETACHED' &&
            part === 'Chest' &&
            !!c.p.climb.active &&
            c.p.climb.current?.owner !== 'Chest' &&
            !!c.p.climb.current
          break
        case 17:
          if (e.type === 'ON_ARMOR_DETACHED' && e.contact === 'FALL') this.order = 1
          if (e.type === 'ON_COLLAPSE_RESCUE' && this.order) this.passed = true
          break
        case 18:
          this.passed =
            e.type === 'ON_ARMOR_DESTROYED' && part === 'Chest' && e.weapon === 'SPEAR' && e.momentum >= 1.5
          break
        case 19:
          this.passed = e.type === 'ON_PART_HIT' && part === 'Primary'
          break
        case 20:
          if (e.type === 'ON_TITAN_KNEEL' && !this.order) this.order = 1
          if (e.type === 'ON_PRIMARY_CORE_DESTROYED' && this.order === 1) this.order = 2
          this.passed = e.type === 'ON_BOSS_DEFEAT_READY' && this.order === 2
      }
    })
    c.subscribe((e, h) => {
      if (!this.lesson || this.passed) return
      if (e === 'ON_ATTACK_HIT' && h) this.evaluate(h)
    })
  }
  get label() {
    return !this.lesson
      ? ''
      : (this.lesson > 10 ? '파괴 ' : '전투 ') +
          String(this.lesson > 10 ? this.lesson - 10 : this.lesson).padStart(2, '0') +
          '　' +
          (this.passed
            ? '성공　Enter 다음 과정'
            : lessons[this.lesson - 1] +
              (this.ready ? '　Space 시작' : this.lesson > 10 ? '　Y 재시도' : '　T 재시도'))
  }
  start(n: number, view: CameraController) {
    this.lesson = n
    this.order = 0
    this.ready = n === 6 || n === 7 || n === 18
    this.passed = false
    this.hits = this.swing = this.waiting = 0
    const c = this.c,
      p = c.p,
      t = c.ai.titan
    c.ai.automatic = !n
    if (!n) return
    if (n > 10) {
      c.weapon = n === 12 ? 1 : n === 18 ? 4 : 0
      for (const z of c.damage.zones.values()) {
        if (n === 11) {
          if (z.id === 'Chest') z.max = z.durability = 24
        } else if (n !== 14) z.max = z.durability = n === 12 ? 32 : n === 18 ? 20 : 6
      }
      if (n === 14) p.position.set(2, 0.9, 25)
      else if (n === 18) {
        p.position.set(0.2, 21.5, 10)
        p.velocity.set(0, 1, -17)
        p.hook.released = true
        p.fsm.enter('FALLING')
      } else {
        const id =
          n === 12 ? 'AR-90' : n === 13 || n === 20 ? 'AR-81' : n === 15 || n === 19 ? 'AR-87' : 'AR-88'
        const a = t.anchors.find((a) => a.id === id)!
        p.climb.attach(a, p.position.copy(a.world).addScaledVector(a.normal, 0.53))
      }
      p.model.pose(1, p)
      view.reset(p)
      if (n === 14) view.focus(p, 16)
      if (n === 18) view.focus(p, 21.4)
      return
    }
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
    if (this.lesson === 13 && this.order && ai.body.bend > 0.57) this.passed = true
    if (this.lesson > 10) {
      p.grip.value = 100
      p.survival.energy = 100
    }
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
