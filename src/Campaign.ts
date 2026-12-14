import { clock, levels, type HuntRecords } from './HuntRecords'
import { roster } from './BossConfig'

const credits = [
  'TITAN CLIMBER PROJECT',
  'Design · Code · Procedural Art & Audio',
  'Three.js · MIT　/　Anton & Barlow Condensed · OFL',
]
// Compact, original silhouettes for the eight memories. No old encounter has to stay resident.
export const shapes = [
  'M8 80L3 47 14 35 30 30 33 12 62 8 68 29 93 37 98 78 74 72 65 48 68 91 32 91 33 49 20 74Z',
  'M6 84V32H23V18H31V32H39V9H62V32H72V17H82V32H94V84H76V53H69V92H31V53H24V84Z',
  'M5 76L8 42 29 29 19 5 41 22 49 6 61 22 83 3 72 29 96 47 91 79 71 57 64 94H32L24 57Z',
  'M50 93L43 58 33 45 5 70 14 36 1 11 36 23 46 39 44 7 51 15 58 7 55 39 66 22 99 11 87 36 95 70 65 45 56 58Z',
  'M12 88V49L4 19 18 36 27 25 29 4 43 24 50 1 61 24 78 7 76 30 90 42 99 73 80 58 78 90 63 90 62 61 32 61 30 89Z',
  'M4 47L14 22 15 37 31 48 30 59 42 54 53 27 51 12 33 10 25 17 42 4 63 12 68 31 58 54 69 59 70 48 85 37 87 22 97 47 72 66 94 88 64 73 72 97 51 76 29 97 37 73 4 88 27 66Z',
  'M48 4Q79 10 69 44Q82 65 99 41Q95 79 63 60Q76 85 92 78Q72 95 56 65L64 99 48 69 31 99 40 65Q22 92 6 82Q28 74 31 57Q0 74 2 41Q21 65 29 44Q22 9 48 4Z',
  'M50 0L56 17 69 7 62 29 73 35 98 10 90 56 77 46 87 86 67 70 59 94 42 94 32 70 13 86 23 46 10 56 2 10 27 35 38 29 31 7 44 17Z',
]
export function ending(age: number) {
  const j = Math.min(7, Math.max(0, Math.floor(age - 14)))
  const emblem =
    '<svg width="132" height="132" viewBox="0 0 100 100" aria-hidden="true"><path fill="#161529" stroke="#ffcf70" d="' +
    shapes[j] +
    '"/><path stroke="#fff9dc" stroke-width="3" d="M42 37l6 2m4 0 6-2"/></svg>'
  return age < 3
    ? ['01　／　FALL OF GOD', '신의 몰락', '최후의 왕관이 빛을 잃는다.']
    : age < 7
      ? ['02　／　RESTORATION', '세계의 회복', '떠 있던 바위들이 땅으로 돌아온다.']
      : age < 10
        ? ['03　／　SILENCE', '', '바람만 남았다.']
        : age < 14
          ? ['04　／　THE CLIMBER', '정복자', '등반을 시작했던 곳에 다시 두 발을 딛는다.']
          : age < 22
            ? ['05　／　MEMORY　0' + (j + 1), emblem + '<br>' + roster[j].name, roster[j].subtitle]
            : age < 25
              ? ['06　／　A NEW WORLD', '새로운 세계', '첫 아침이 밝아 온다.']
              : age < 30
                ? [
                    'ALL TITANS CONQUERED',
                    'TITAN CLIMBER',
                    'LEGEND OF THE TITAN CONQUEROR　 ·　MISSION COMPLETE',
                  ]
                : ['08　／　CREDITS', credits[0], credits.slice(1).join('<br>')]
}
export function master(data: HuntRecords['data']) {
  const c = data.campaign,
    totals = Object.values(data.totals)
  const sum = (key: 'parts' | 'rescues') => totals.reduce((n, t) => n + t[key], 0)
  const max = (key: 'combo' | 'peak') => Math.max(0, ...totals.map((t) => t[key]))
  const values = [
    ['총 처치', Object.values(data.records).reduce((n, r) => n + r.count, 0)],
    ['최초 클리어 UTC', c.date || '—'],
    ['누적 전투 시간', clock(c.time)],
    ['PLAY TIME · P14', c.played ? clock(c.played) : '—'],
    ['전투 점수', c.score],
    ['파괴', sum('parts')],
    ['약점 타격', c.weak],
    ['등반 거리', Math.round(c.distance) + ' m'],
    ['최대 고도', max('peak').toFixed(1) + ' m'],
    ['갈고리', c.hooks],
    ['긴급 구조', sum('rescues')],
    ['최대 콤보', max('combo')],
    ['추락', c.falls],
    ['재도전', c.retries],
    ['최종 무기', c.weapon || '—'],
    ['탈출', c.escape ? '성공' : '—'],
  ]
  return (
    '<h3>TITAN MASTER RECORD　／　' +
    (c.date ? '◆ TITAN CONQUEROR · 전체 클리어 · 상위 장비 자격' : '진행 중') +
    '</h3><p>누적 승리 기록　·　신규 통계는 Phase 11부터 집계</p><div class="facts">' +
    values.map(([k, v]) => '<div><span>' + k + '</span><b>' + v + '</b></div>').join('') +
    '</div><p>RANK CHALLENGE　·　TIME ATTACK　·　NIGHTMARE CHALLENGE</p>' +
    roster
      .map(
        (b) =>
          '<div class="facts"><b>' +
          b.name +
          '</b>' +
          levels
            .map((l) => {
              const r = data.records[b.id + '-' + l]
              return (
                '<div><span>' +
                l +
                '</span><b>' +
                (r ? r.grade + ' · ' + r.best + ' / ' + clock(r.fastest) + ' ×' + r.count : '—') +
                '</b></div>'
              )
            })
            .join('') +
          '</div>',
      )
      .join('')
  )
}
