import { el, setCaption } from './HUDManager'
import { weapons, bomb } from './CombatConfig'
import type { CombatSystem } from './CombatSystem'
const icons = [
  'M5 21 19 7 21 3 17 5 3 19 M5 13 11 19',
  'M5 21 16 10 M9 5 12 2 22 12 19 15 Z',
  'M2 11 5 8 H16 V9 H22 V12 H14 L11 16 H7 L8 12 H2 Z',
  'M3 7 H20 V11 H11 L9 18 H5 L6 11 H3 Z',
  'M3 21 19 5 M13 6 22 2 18 11 16 8 Z M7 12 12 17',
]
const icon = (j: number) =>
  '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.7"><path d="' +
  icons[j] +
  '"/></svg>'
const put = (id: string, v: string) => setCaption(el(id), v)
export class CombatHUD {
  private prev = -1
  constructor(
    private c: CombatSystem,
    close: () => void,
  ) {
    el('arsenal').innerHTML =
      '<strong>장비 선택</strong><small> TAB　닫기 </small>' +
      weapons
        .map(
          (w, j) =>
            '<button><kbd>' +
            w.key +
            '</kbd>' +
            icon(j) +
            '<b>' +
            w.name +
            '</b><span>ATK ' +
            w.base +
            '　' +
            w.condition +
            '</span></button>',
        )
        .join('')
    el('arsenal')
      .querySelectorAll('button')
      .forEach((b, j) => {
        b.onclick = () => {
          c.equip(j)
          close()
        }
      })
  }
  update() {
    const c = this.c,
      w = c.w,
      a = c.action,
      h = c.last
    if (this.prev !== c.weapon) {
      this.prev = c.weapon
      el('equipment').innerHTML = icon(c.weapon) + '<b>' + w.name + '</b>　' + w.key
      el('equipment').style.color = '#' + w.color.toString(16).padStart(6, '0')
    }
    const cd = c.cooldown[c.weapon]
    const status = c.install
      ? '설치 중'
      : c.charging
        ? c.progress >= 1
          ? 'FULL CHARGE'
          : 'CHARGING'
        : c.switchTime
          ? '장착 중'
          : a
            ? 'HIT ' + a.strike.stage
            : cd
              ? cd.toFixed(1) + 's'
              : c.ready || 'READY'
    put(
      'loadout',
      'ATK ' +
        Math.round(w.base * (1 + c.p.survival.stats.attack / 100)) +
        '　 G × ' +
        c.stock +
        '　 ' +
        status,
    )
    const power = el('power') as HTMLProgressElement
    const fill = c.install
      ? 1 - c.install / bomb.install
      : c.charging
        ? c.progress
        : c.drive
          ? c.drive / 8
          : c.gauge / 100
    if (power.value !== fill) power.value = fill
    put(
      'powerText',
      c.install
        ? 'CORE BOMB'
        : c.charging
          ? 'CHARGE ' + Math.floor(100 * c.progress) + '%'
          : c.drive
            ? 'OVERDRIVE　' + c.drive.toFixed(1) + 's'
            : c.gauge >= 100
              ? 'Q　OVERDRIVE READY'
              : 'Q　OVERDRIVE　' + Math.floor(c.gauge) + '%',
    )
    el('gear').classList.toggle('full', !!c.drive || c.gauge >= 100)
    const detail =
      c.hitTime > 0 && h
        ? h.partId +
          '　 −' +
          h.damage +
          (h.momentum > 1 ? '　관성 ×' + h.momentum.toFixed(2) : '') +
          (h.exposed ? '　◆ 약점' : '')
        : c.target
    el('reticle').classList.toggle('targeted', !!c.target && c.p.hook.precision)
    el('reticle').classList.toggle(
      'weak',
      !!c.target &&
        c.p.hook.precision &&
        ['Primary', 'Final', 'Secondary'].includes(c.target) &&
        c.damage.open(c.target),
    )
    put('impact', c.hitTime > 0 ? c.label + '\n' + detail : c.p.hook.precision ? detail : '')
    put('mastery', c.combo ? '×' + c.combo + '　' + c.p.survival.score.combat + ' PT' : '')
    put(
      'actionInfo',
      c.bombs.length
        ? '◆ CORE BOMB　' + c.bombs[0].clock.toFixed(1) + 's · 이탈하세요'
        : c.counter
          ? (c.bonus === 2 ? 'PERFECT ' : '') + 'COUNTER　' + c.counter.toFixed(1) + 's'
          : c.noticeTime > 0
            ? c.notice
            : '',
    )
  }
}
