import type { PlayerController } from './PlayerController'
import type { SurvivalEvent } from './SurvivalEvents'
import type { CameraController } from './CameraController'
export const drills = [
  '중앙 조준점을 거인에 맞추고 F로 연결하세요',
  '높은 곳을 조준해 연결한 뒤 휠을 올려 5m 이상 상승하세요',
  '어깨에 연결하고 A 또는 D로 옆으로 5m 이동하세요',
  '스윙 속도가 4 m/s 이상일 때 Space로 도약하세요',
  '상체에 연결해 접근한 뒤 E로 다시 등반하세요',
  '추락 중 F로 위쪽 지점에 연결해 추락을 멈추세요',
  'F로 연결·해제 후 다른 부위에 3.5초 안에 다시 연결하세요',
  '스윙 → Space 도약 → Shift 부스터 → E 재부착 후 머리까지 오르세요',
]
export class GrappleTraining {
  lesson = 0
  passed = false
  private flags = 0
  private jumped = false
  private startX = 0
  get active() {
    return this.lesson > 0
  }
  get label() {
    return this.active
      ? 'TRAINING 0' +
          this.lesson +
          '　' +
          (this.passed ? '성공　Enter 다음 과정' : drills[this.lesson - 1] + '　Q 재시도')
      : ''
  }
  start(lesson: number, p: PlayerController, view: CameraController) {
    this.lesson = lesson
    this.passed = this.jumped = false
    this.flags = 0
    if (!lesson) return
    p.position.set(2.45, lesson === 6 ? 20 : 0.9, lesson === 6 ? 11 : 18)
    if (lesson === 6) {
      p.velocity.y = -5
      p.fsm.enter('FALLING')
    }
    this.startX = p.position.x
    p.model.pose(1, p)
    view.reset(p)
    view.focus(p, lesson === 1 ? 7 : lesson === 6 ? 26 : 21)
  }
  event(e: SurvivalEvent, p: PlayerController) {
    if (!this.active || this.passed) return
    if (
      (e === 'ON_GRAPPLE_ATTACH' && this.lesson === 1) ||
      (e === 'ON_CLIMB_REATTACH' && this.lesson === 5) ||
      (e === 'ON_RESCUE_SUCCESS' && this.lesson === 6) ||
      (e === 'ON_CHAIN_GRAPPLE' && this.lesson === 7)
    )
      this.passed = true
    if (e === 'ON_GRAPPLE_RELEASE' && this.jumped) {
      if (this.lesson === 4 && p.velocity.length() >= 4) this.passed = true
      if (this.flags === 1) this.flags = 2
    }
    if (e === 'ON_AIR_BOOST' && this.flags === 2) this.flags = 3
    if (e === 'ON_CLIMB_REATTACH' && this.flags === 3) this.flags = 4
  }
  step(p: PlayerController, jump: boolean) {
    if (!this.active || this.passed) return
    this.jumped = jump && p.hook.connected
    if (p.hook.connected) {
      if (this.lesson === 2 && p.height > 5) this.passed = true
      if (this.lesson === 3 && Math.abs(p.position.x - this.startX) > 5) this.passed = true
      if (p.velocity.length() > 4 && !this.flags) this.flags = 1
    }
    if (this.lesson === 8 && this.flags === 4 && p.climb.current?.part.name === 'Head') this.passed = true
  }
}
