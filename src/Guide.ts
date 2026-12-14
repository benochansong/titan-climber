import { el } from './HUDManager'
import type { GameEngine } from './GameEngine'
import { equipped, levelOf } from './Progression'
import { trim } from './EquipmentVisuals'
import { registry } from './BossConfig'
import { input } from './Settings'

const lessons = [
  ['WASD 이동 · 마우스로 시점 회전', 'WASD Move · Turn with mouse'],
  ['거인에게 다가가 E 붙잡기', 'Approach the titan · E Grab'],
  ['W 등반 · 악력 소모 후 쉬기', 'Climb with W · Rest to regain grip'],
  ['몸부림 직전 Ctrl 저항', 'Ctrl before a shake'],
  ['F 연결 · 휠 ↑ 로프 회수', 'F Grapple · Wheel ↑ Reel'],
  ['스윙 후 이탈 · 추락 중 F 구조', 'Swing, release, F rescue in free fall'],
  ['T 탐지 · 약점 공격', 'T Scan · Hit a weak point'],
  ['장갑 파괴 후 새 경로 등반', 'Break armor and climb a new route'],
  ['임무 보상으로 장비 강화 · 스킬 습득', 'Use mission rewards to upgrade gear and learn a skill'],
]
export class Guide {
  private current = 0
  private until = 0
  private last = ''
  private stamp = 0
  private started = false
  private flags = new Set<string>()
  private untrim?: () => void
  private shown?: object
  private first = ''
  private prior = ''
  constructor(private g: GameEngine) {
    const data = g.hunt.records.data
    const last = registry.find((b) => b.id === data.settings.lastboss && data.unlocked.includes(b.id))
    const saved = !!last || !!data.first.length
    input('continue').disabled = !saved
    el('nosave').hidden = saved
    el('enter').onclick = () => {
      document.body.removeAttribute('data-cover')
      this.preview()
    }
    el('continue').onclick = () => {
      el('enter').click()
      g.mission.quick(last)
    }
    el('deploy').onclick = () => g.mission.quick()
    el('credits').onclick = () => g.mission.workshop.open(8)
    this.current = Math.min(9, Math.max(0, parseInt(data.settings.lesson) || 0))
    this.started = this.current < 9 && data.settings.tutor === 'on'
    if (this.current === 8)
      for (const flag of (data.settings.lessontrade ?? '').split(' ')) this.flags.add(flag)
    this.button()
    el('teach').onclick = () => {
      if (this.started) {
        this.started = false
        this.save()
        return
      }
      if (this.current === 9) this.current = 0
      this.started = true
      this.save()
      if (this.current === 8) return g.mission.workshop.open(0)
      ;(el('training') as HTMLSelectElement).selectedIndex = 0
      g.change('play', true)
    }
    g.player.survival.events.subscribe((e) => {
      if (e === 'ON_RESCUE_SUCCESS') {
        this.notice('구조 성공', 3)
        if (this.flags.has('swing')) this.pass(5)
      }
      if (e === 'HOLD') this.pass(3)
    })
    g.combat.subscribe((e) => {
      if (e === 'ON_WEAKPOINT_HIT') {
        this.notice('◆ 약점 타격', 1)
        this.pass(6)
      }
      if (e === 'ON_COUNTER_ATTACK') this.notice('반격 성공', 2)
      if (e === 'ON_OVERDRIVE_START') this.notice('TITAN OVERDRIVE', 2)
    })
    g.combat.destruction.subscribe((e) => {
      if (e.type === 'ON_ARMOR_DETACHED') {
        this.notice('장갑 파괴', 2)
        this.flags.add('armor')
      }
      if (e.type === 'ON_JOINT_DISABLED') this.notice('관절 파괴', 2)
      if (e.type === 'ON_WEAKPOINT_EXPOSED') this.notice('핵심 약점 노출', 3)
    })
  }
  private button() {
    el('teach').textContent = this.started
      ? '훈련 건너뛰기'
      : 'TUTORIAL　/　' + (this.current === 9 ? '✓' : '0' + (this.current + 1) + ' — 09')
  }
  private save() {
    const r = this.g.hunt.records
    r.settings({
      ...r.data.settings,
      lesson: String(this.current),
      tutor: this.started ? 'on' : 'off',
      lessontrade:
        this.current === 8 ? [...this.flags].filter((a) => a === 'learn' || a === 'upgrade').join(' ') : '',
    })
    this.button()
  }
  private pass(n: number) {
    if (
      !this.started ||
      this.current !== n ||
      this.g.debug?.visible ||
      (this.g.hunt.tainted && this.g.hunt.active)
    )
      return
    this.current++
    this.flags.clear()
    if (this.current === 9) this.started = false
    this.notice('TUTORIAL 0' + (n + 1) + ' · 완료', 3)
    this.save()
  }
  trade(action: string) {
    if (this.current !== 8 || !this.started) return
    this.flags.add(action)
    if (this.flags.has('learn') && this.flags.has('upgrade')) this.pass(8)
    else if (action === 'learn' || action === 'upgrade') this.save()
  }
  preview() {
    const g = this.g,
      m = g.player.model,
      r = g.hunt.records.data.growth
    if (this.shown === r) return
    this.clearPreview()
    this.shown = r
    this.untrim = trim(g, true)
    m.root.visible = true
    m.root.rotation.set(0, 2.75, 0)
    m.root.position.set(-6.94, 2.87, 24.81)
    m.torso.rotation.set(0, 0, 0)
    m.limbs.forEach((l, i) => {
      l.rotation.set(i === 1 ? 0.38 : 0, 0, (i % 2 ? 1 : -1) * 0.18)
      l.children[0].rotation.set(i === 1 ? 0.25 : 0, 0, 0)
    })
    g.combatFX.arms.forEach((arm, i) => {
      arm.visible = i === r.kit.main
      arm.rotation.set(0.46, -0.34, 0)
    })
  }
  clearPreview() {
    this.untrim?.()
    this.untrim = undefined
    this.shown = undefined
    this.g.player.model.root.visible = false
    for (const arm of this.g.combatFX.arms) arm.visible = false
  }
  reset() {
    this.g.input.turned = false
    this.gravity = 'NORMAL'
    this.prior = this.last = this.first = ''
    this.until = this.stamp = 0
    if (this.current !== 8) this.flags.clear()
    el('radio').textContent = ''
    el('tutorial').hidden = true
  }
  notice(text: string, priority: number) {
    const t = performance.now()
    if (t < this.until && (this.stamp > priority || text === this.last)) return
    this.stamp = priority
    this.until = t + (priority >= 3 ? 2350 : 1550)
    this.last = text
    const node = el('radio')
    node.textContent = text
    node.dataset.alert = priority >= 4 ? 'yes' : 'no'
    if (priority >= 3)
      this.g.sound.fx(
        'VOICE',
        'radio',
        [
          [890, 0.12, 0.19, 'triangle'],
          [1170, 0.13, 0.17, 'triangle', 0.07],
        ],
        undefined,
        1,
      )
  }
  tick() {
    const g = this.g,
      p = g.player,
      s = p.survival,
      h = g.hunt,
      z = g.beast?.hazards
    const scene = h.active ? h.state + h.phase : 'free'
    if (this.prior !== scene) {
      this.prior = scene
      if (h.state === 'BOSS_INTRO') {
        this.first = h.boss.id
        this.notice('거인 발견 · ' + h.boss.name, 3)
      } else if (h.state === 'ESCAPE_SEQUENCE') this.notice('긴급 탈출', 5)
      else if (h.state === 'FINAL_STRIKE') this.notice('거인 처치', 4)
      else if (h.fighting && this.first) {
        this.first = ''
        const key = 'seen' + h.boss.model
        if (!h.tainted && !h.records.data.settings[key] && input('guide').checked) {
          this.notice(h.boss.briefing.split('<br>')[0], 3)
          h.records.data.settings[key] = 'yes'
          g.mission.persist()
        } else this.notice('임무 시작', 3)
      }
    }
    if (performance.now() > this.until && this.last) {
      this.last = ''
      el('radio').textContent = ''
    }
    const tutorial = el('tutorial')
    tutorial.hidden =
      !this.started ||
      !!g.mission.lesson ||
      !!g.practice.lesson ||
      g.drills.active ||
      (h.active && !h.fighting)
    if (h.active && !h.fighting) return
    if (!tutorial.hidden) {
      if (g.input.turned) this.flags.add('turn')
      if (this.flags.has('turn') && (g.input.x || g.input.y) && Math.hypot(p.velocity.x, p.velocity.z) > 1)
        this.pass(0)
      if (p.climb.current) this.pass(1)
      if (s.score.distance > 1 && p.grip.value < s.stats.grip) this.flags.add('climbed')
      if (this.flags.has('climbed') && s.resting) this.pass(2)
      if (p.hook.connected && p.hook.rope.rate < -0.1) this.pass(4)
      if (p.hook.connected && p.velocity.length() > 4) this.flags.add('swing')
      if (
        this.flags.has('armor') &&
        p.climb.current &&
        p.climb.current.active &&
        p.climb.current.id.startsWith('I-')
      )
        this.pass(7)
      const text =
        '0' +
        (this.current + 1) +
        ' / 09　' +
        lessons[this.current]?.[document.documentElement.lang === 'en' ? 1 : 0]
      if (tutorial.dataset.raw !== text) {
        tutorial.dataset.raw = text
        tutorial.textContent = text
      }
    }
    const emergency =
      (p.field?.oxygen ?? 100) < 25
        ? '산소 부족 · Space'
        : s.crisis || p.grip.low
          ? '악력 부족 · 2 + R'
          : p.hook.rescue
            ? '긴급 갈고리 · F'
            : s.wave.warning
              ? '몸부림 예고 · Ctrl'
              : (g.field?.heat ?? 0) > 75
                ? '과열 · 5'
                : (z?.frost ?? 0) > 75
                  ? '결빙 위험 · 5'
                  : ''
    if (emergency) this.notice(emergency, 5)
    else if (g.ai.state === 'TELEGRAPH') this.notice('공격 예고', 4)
    if (p.field && this.gravity !== p.field.gravity.mode) {
      this.gravity = p.field.gravity.mode
      this.notice('중력 전환 · ' + this.gravity, 4)
    }
    const d = h.records.data,
      l = h.active && !h.records.standard && !g.mission.lesson ? levelOf(d.wallet[3]).level : 1
    const label =
      'LV ' +
      String(l).padStart(2, '0') +
      '　/　' +
      (h.active && !h.records.standard ? 'OPEN BUILD' : 'STANDARD')
    if (el('level').textContent !== label) el('level').textContent = label
    const plus =
      h.active && !h.records.standard && !g.mission.lesson ? equipped(d.growth, g.combat.weapon)?.plus : 0
    if (el('equipment').dataset.plus !== '+' + (plus ?? 0)) el('equipment').dataset.plus = '+' + (plus ?? 0)
    const mods = [...s.gear.timers]
      .map(([k, t]) => k.toUpperCase() + ' ' + (Number.isFinite(t) ? Math.ceil(t) + 's' : 'USED'))
      .join(' · ')
    if (el('module').textContent !== mods) el('module').textContent = mods
  }
  private gravity = 'NORMAL'
}
