import { PlayerController } from './PlayerController'
import { config } from './GameConfig'
import { survival } from './SurvivalConfig'
export const el = (id: string) => document.getElementById(id)!
export type Mode = 'title' | 'play' | 'pause' | 'dead'
const directions = [
  [0, 1, '↑'],
  [0, -1, '↓'],
  [-1, 0, '←'],
  [1, 0, '→'],
] as const
const text = (id: string, value: string) => setCaption(el(id), value)
export function setCaption(node: HTMLElement, value: string) {
  if (node.dataset.raw !== value) {
    node.dataset.raw = value
    node.textContent = value
  }
}
export class HUDManager {
  private bars = [
    ['✚　체력', '#ed674f', config.health.max],
    ['◆　악력', '#ffca66', config.grip.max],
    ['ϟ　에너지', '#70dfed', config.player.energy],
    ['◎　안정도', '#9dd9b8', survival.balance],
  ].map(([name, color, max]) => {
    const row = document.createElement('div')
    row.innerHTML =
      name + '<span></span><progress style="--color:' + color + '" max="' + max + '"></progress>'
    el('stats').append(row)
    return { bar: row.querySelector('progress')!, text: row.querySelector('span')! }
  })
  constructor() {
    const dialog = document.querySelector('dialog')!
    el('keys').innerHTML = [
      ['W A S D', '이동 · 등반'],
      ['MOUSE', '시점 회전'],
      ['좌클릭', '공격 · 유지 후 떼면 충전 공격'],
      ['Z X C V B / TAB', '무기 전환 / 장비 선택'],
      ['G / Q', '코어 폭탄 설치 / 오버드라이브'],
      ['F / 우클릭', '갈고리 발사·해제 / 정밀 조준'],
      ['휠 ↑ ↓', '로프 단축·연장 / 시점 거리'],
      ['SHIFT', '달리기 · 고속 등반 · 공중 부스터'],
      ['SPACE', '점프 · 등반 중 이탈'],
      ['E', '붙잡기 · 긴급 재부착'],
      ['방향 + SPACE', '도약 후 E로 붙잡기'],
      ['CTRL', '몸부림 직전 저항'],
      ['1 – 4 / R', '아이템 선택 / 사용'],
      ['T', '타이탄 스캐너 · 전투 훈련 중 재시도'],
      ['Y', '파괴 훈련 재시도'],
      ['ESC', '일시 정지 · 기록'],
    ]
      .map(([k, v]) => '<div><kbd>' + k + '</kbd>' + v + '</div>')
      .join('')
    el('help').onclick = () => dialog.showModal()
    el('close').onclick = () => dialog.close()
  }
  menu(mode: Mode, p: PlayerController) {
    const dead = mode === 'dead',
      paused = mode === 'pause'
    document.body.className = mode === 'play' ? 'play' : mode === 'title' ? '' : 'stopped'
    el('menu').hidden = mode === 'play'
    el('hud').hidden = mode !== 'play'
    el('again').hidden = !paused
    el('home').hidden = el('record').hidden = !(dead || paused)
    el('help').hidden = dead
    el('training').hidden = mode !== 'title'
    el('difficulty').hidden = mode !== 'title'
    text('status', paused ? '일시 정지' : dead ? 'GAME OVER' : '')
    const cause = p.health.last
    const reason =
      cause === 'FALL_DAMAGE'
        ? '추락'
        : cause === 'IMPACT_DAMAGE'
          ? '충돌'
          : cause?.startsWith('TITAN')
            ? '거인의 충격'
            : '환경 피해'
    text('record', (dead ? '사망 원인 · ' + reason + '\n' : '') + p.survival.score.summary())
    el('start').querySelector('span')!.textContent = paused
      ? '계속하기'
      : dead
        ? '재도전'
        : '자유 등반 · 훈련'
  }
  update(p: PlayerController, ai?: import('./TitanAIController').TitanAIController) {
    const s = p.survival,
      w = s.wave,
      c = p.climb,
      a = c.current,
      bag = s.bag
    const values = [p.health.value, p.grip.value, p.energy, s.balance]
    this.bars.forEach(({ bar, text }, i) => {
      const max = Math.ceil([s.stats.hp, s.stats.grip, s.stats.energy, 100][i])
      if (bar.max !== max) bar.max = max
      const v = Math.ceil(values[i])
      if (bar.value !== v || !text.textContent) {
        bar.value = v
        text.textContent = String(v)
      }
    })
    const assist = (el('assist') as HTMLInputElement).checked
    const reduced = (el('reduce') as HTMLInputElement).checked
    document.body.classList.toggle('danger', p.grip.low || s.crisis || !!s.health.flash)
    document.body.classList.toggle(
      'wind',
      !reduced && (p.velocity.length() > 17 || !!p.hook.boost || p.velocity.y < -12 || !!c.leap),
    )
    document.body.classList.toggle('reduce', reduced)
    text('height', p.height.toFixed(1) + ' M')
    text(
      'best',
      'MAX ' +
        s.score.peak.toFixed(1) +
        ' M   /   ' +
        (a?.rest && a.part.name === 'Head' && a.local.y > 2
          ? 100
          : Math.min(100, Math.round((p.height / (28.35 * (ai?.titan.root.scale.y ?? 1))) * 100))) +
        '%',
    )
    text('state', p.state.replaceAll('_', ' '))
    text('fatigue', p.grip.label + '    ·    피로 ' + Math.floor(s.fatigue) + '%')
    const route = el('route')
    if (route.hidden === !!a) route.hidden = !a
    if (a) {
      const next = assist
        ? directions
            .map(([x, y, l]) => (c.choose(a, x, y) ? l : c.choose(a, x, y, true) ? l + ' JUMP' : ''))
            .join(' ')
        : ''
      text(
        'route',
        a.route +
          ' / ' +
          a.part.name +
          ' · ' +
          a.surface.toUpperCase() +
          '\n' +
          (s.resting
            ? 'REST POINT'
            : a.risk
              ? 'UNSTABLE SURFACE'
              : a.kind === 'JOINT'
                ? 'JOINT MOVING'
                : '') +
          '\n' +
          next,
      )
    }
    const action = bag.remaining
      ? '사용 중 ' + bag.remaining.toFixed(1) + 's'
      : bag.cooldown[bag.selected]
        ? bag.cooldown[bag.selected].toFixed(1) + 's'
        : 'R 사용'
    text(
      'item',
      bag.selected + 1 + '   ' + bag.item.name + '   × ' + bag.stock[bag.selected] + '　·　' + action,
    )
    const result = s.resistance.display ? s.resistance.result + ' HOLD' : ''
    const warning = s.crisis
      ? s.risk === 'ONE_HAND_HANG'
        ? 'ONE HAND LEFT'
        : s.risk.replaceAll('_', ' ')
      : w.warning
        ? 'HOLD ON   /   ' + w.pattern.name + '   ' + w.until.toFixed(1) + 's'
        : result ||
          (w.active
            ? 'TITAN SHAKING'
            : s.risk === 'RECOVERING'
              ? 'RECOVERED'
              : p.velocity.y < -10
                ? 'FALLING'
                : p.grip.low
                  ? 'LOW GRIP'
                  : s.balance < 36
                    ? 'UNSTABLE POSITION'
                    : s.fatigue > 80
                      ? 'EXTREME FATIGUE'
                      : '')
    const x = ai?.action,
      recovering = x?.done,
      overload = p.hook.connected && p.hook.rope.load > 0.79
    const alert = ai?.state === 'ALERT',
      brace = c.active && x?.a.shock && x.a.kind !== 'contact'
    const show = !!(x || overload || alert) && !s.crisis
    text(
      'threat',
      ai?.state === 'DORMANT'
        ? '암석의 수호자'
        : recovering
          ? '회복 중'
          : alert
            ? 'TITAN ALERT'
            : x?.a.heavy
              ? '위험 · 높음'
              : x
                ? '위험 · 주의'
                : '경계 중',
    )
    if (el('attack').hidden === show) el('attack').hidden = !show
    if (show) {
      const side = x?.choice.joint.startsWith('L ')
        ? '◀ 좌측'
        : x?.choice.joint.startsWith('R ')
          ? '우측 ▶'
          : x?.choice.plan
            ? '◆ 암벽'
            : '◆ 전신'
      const cue = x?.choice.plan
        ? '◆ 암벽'
        : x?.a.id === 'RAMPAGE_CHARGE'
          ? '▲ 정면'
          : x?.a.kind === 'quake'
            ? '충격파'
            : x?.a.id === 'GRAPPLE_BREAKER'
              ? '갈고리 위험'
              : side
      const wait = x?.a.kind === 'contact' && !c.active ? 0 : (x?.a.impact ?? 0)
      const remaining = x ? wait - x.activeTime : 0
      const clock = remaining > 0 ? '　' + remaining.toFixed(1) + 's' : ''
      const defense = brace && x && !x.struck ? 'CTRL  버티기' : x?.a.hint
      text(
        'attackTitle',
        overload
          ? '⚠  GRAPPLE AT RISK'
          : recovering
            ? '◇  OPENING AVAILABLE'
            : x
              ? cue + '　·　' + x.a.name + clock
              : '◆  TITAN ALERT',
      )
      text(
        'response',
        overload
          ? '휠 ↓ 연장 · F 해제'
          : result ||
              (recovering
                ? '회복 중 · 지금 등반하세요'
                : x
                  ? x.choice.plan
                    ? x.a.hint
                    : defense!
                  : '거인이 당신을 발견했습니다'),
      )
      el('attack').classList.toggle('safe', !!recovering && !overload)
      const bar = el('countdown') as HTMLProgressElement
      bar.value = overload
        ? 1
        : x
          ? recovering
            ? 1 - x.recover
            : remaining > 0
              ? 1 - remaining / (x.warning + wait)
              : 1 - x.progress
          : 1
    }
    text('warning', show ? '' : w.combat && !s.crisis && !result && (w.warning || w.active) ? '' : warning)
    text(
      'hint',
      s.crisis
        ? s.canSave
          ? 'E　긴급 재부착'
          : bag.stock[1]
            ? '2 + R　악력 회복제'
            : ''
        : c.leap
          ? 'E　공중 붙잡기'
          : w.warning && c.active && !show
            ? 'CTRL　버티기'
            : a?.kind === 'JUMP' && assist
              ? 'W + SPACE　도약 후 E'
              : s.resting
                ? 'REST POINT　악력 회복 중'
                : !p.hook.connected && !c.active && c.nearest(p.position)
                  ? 'E　붙잡기'
                  : assist && p.grip.level >= 2
                    ? '민트색 발판에서 휴식'
                    : '',
    )
  }
}
