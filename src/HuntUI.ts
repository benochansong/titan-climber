import { rageNames, roster } from './BossConfig'
import { levels, clock, validate, saveKey, HuntRecords, capture } from './HuntRecords'
import { weapons } from './CombatConfig'
import { el } from './HUDManager'
import type { GameEngine } from './GameEngine'
import type { MissionState } from './BossEncounter'

const option = (id: string, name: string) => '<button data-action="' + id + '">' + name + '</button>'
const home = option('home', 'MAIN MENU'),
  select = option('select', 'BOSS SELECTION'),
  retry = option('retry', 'RETRY BOSS')
const resources = ['TITAN CREDIT', 'TITAN CORE', 'TITAN FRAGMENT', 'HUNTER EXP']
const row = (label: string, value: string | number) =>
  '<div><span>' + label + '</span><b>' + value + '</b></div>'
const input = (id: string) => el(id) as HTMLInputElement
const difficulty = () => el('difficulty') as HTMLSelectElement
const fields = ['difficulty', 'audio', 'slow', 'reduce', 'zoom', 'dynamic', 'shake', 'assist', 'guide']
const pad = (n: number) => String(n).padStart(2, '0')
const labels = ['하부 장갑', '중앙 장갑', '가슴 핵', '머리 장갑', '최종 핵']
export class HuntUI {
  weapon = 0
  private panel = el('campaign')
  private get h() {
    return this.g.hunt
  }
  constructor(private g: GameEngine) {
    const saved = this.h.records.data.settings
    for (const key of fields) {
      const f = input(key),
        v = saved[key]
      if (v === undefined) continue
      if (f.type === 'checkbox') f.checked = v === 'true'
      else if (key === 'difficulty' ? levels.some((l) => l === v) : Number.isFinite(+v)) f.value = v
    }
    el('hunt').onclick = () => this.page('BOSS_SELECTION')
    this.panel.onclick = (e) => {
      const action = (e.target as Element).closest('button')?.dataset.action
      if (!action) return
      if (action === 'retry' || action === 'start') this.launch(action === 'retry')
      if (action === 'home' || action === 'training') {
        g.change('title')
        if (action === 'training') (el('training') as HTMLSelectElement).selectedIndex = 1
      }
      if (action === 'select' || action === 'difficulty') {
        if (this.h.active) g.change('title')
        this.page('BOSS_SELECTION')
      }
      if (action.startsWith('level-')) {
        difficulty().value = action.slice(6)
        this.page('BOSS_SELECTION')
      }
      if (action === 'guardian' || action === 'loadout') this.page('LOADOUT_SELECTION')
      if (action.startsWith('gear-')) {
        this.weapon = Number(action.slice(5))
        this.page('LOADOUT_SELECTION')
      }
      if (action === 'brief') this.page('MISSION_BRIEFING')
      if (action === 'reward') this.page('REWARD_SCREEN')
      if (action === 'result') this.page('RESULT_SCREEN')
    }
    if (import.meta.env.DEV) this.tools()
  }
  private launch(retry: boolean) {
    this.panel.hidden = true
    ;(el('training') as HTMLSelectElement).selectedIndex = 0
    this.g.change('play', true, true, retry)
  }
  persist() {
    this.h.records.settings(
      Object.fromEntries(
        fields.map((k) => [k, input(k).type === 'checkbox' ? String(input(k).checked) : input(k).value]),
      ),
    )
  }
  hide() {
    this.panel.hidden = el('cinema').hidden = el('objective').hidden = el('phaseLine').hidden = true
    document.body.classList.remove('evac')
  }
  private page(state: MissionState) {
    this.hide()
    el('menu').hidden = el('hud').hidden = true
    const h = this.h,
      s = h.stats,
      r = h.result,
      data = h.records.data,
      l = difficulty().value
    h.state = state
    const heading = (n: string, text: string) =>
      '<div class="folio">TITAN CLIMBER　 /　 ' + n + '</div><h2>' + text + '</h2>'
    const boss = '<p class="sub">01　/　STONE GUARDIAN　 ·　' + l + '　 ·　' + h.boss.stage + '</p>'
    let content = '',
      nav = ''
    if (state === 'BOSS_SELECTION') {
      content =
        heading('HUNT ARCHIVE　 /　 01 — 08', '보스 선택') +
        '<div class="levels">' +
        levels.map((v) => option('level-' + v, (l === v ? '◆　' : '') + v)).join('') +
        '</div><div class="cards">' +
        roster
          .map((b) => {
            const a = data.records[b.id + '-' + l],
              open = data.unlocked.includes(b.id),
              ready = b.implemented && open
            return (
              '<button ' +
              (ready ? 'data-action="guardian"' : 'disabled') +
              '><small>' +
              pad(b.index + 1) +
              '　/　' +
              (ready ? 'PLAY' : open ? 'UNLOCKED · 준비 중' : 'LOCKED · 준비 중') +
              '</small><b>' +
              b.name +
              '</b><span>' +
              b.subtitle +
              ' · ' +
              b.kind +
              ' · ' +
              b.size +
              '</span><span>' +
              l +
              '　 /　' +
              (b.index ? pad(b.index) + ' 처치' : '기본 해금') +
              '</span><span>' +
              (a
                ? '완료 ×' + a.count + '　' + a.grade + ' · ' + a.best + '　' + clock(a.fastest)
                : '미완료　 등급 —　 점수 —　 시간 —') +
              '</span></button>'
            )
          })
          .join('') +
        '</div>'
      nav = home
    } else if (state === 'LOADOUT_SELECTION') {
      content =
        heading('02　 /　 LOADOUT', '출발 장비') +
        boss +
        '<div class="gearList">' +
        weapons
          .map(
            (w, i) =>
              '<button data-action="gear-' +
              i +
              '" style="--tint:#' +
              w.color.toString(16).padStart(6, '0') +
              '"><b>' +
              (this.weapon === i ? '◆ ' : '') +
              w.name +
              '</b><span>' +
              w.key +
              '　/　 ' +
              w.condition +
              '</span></button>',
          )
          .join('') +
        '</div><p>G　코어 폭탄 ×3 기본 지급　 ·　 Tab　전투 중 장비 교체</p>'
      nav = option('brief', 'MISSION BRIEFING') + option('select', 'BACK')
    } else if (state === 'MISSION_BRIEFING') {
      content =
        heading('03　 /　 MISSION BRIEFING', 'STONE GUARDIAN') +
        boss +
        '<div class="brief"><small>LEVEL 01　 /　 고대 암석형 거인 · 30 m</small><p>발 구르기와 팔 공격을 피하고 전신 몸부림에 대비하세요.<br>장갑이 무너질 때는 균열을 벗어나세요. 최종 핵 폭주에 주의하세요.</p><small>HUNT PLAN　 /　 ' +
        weapons[this.weapon].name +
        '</small><p>WASD 이동 · E 부착 · 좌클릭 공격 · Ctrl 저항 · F 추락 구조<br>무릎을 부수면 상체가 낮아지고 팔 관절을 부수면 직접 공격이 줄어듭니다.<br>가슴 하부와 중앙 장갑을 벗겨 동력 핵을 파괴하세요. 머리 장갑 안쪽의 최종 핵이 목표입니다.</p></div>'
      nav =
        option('start', 'START MISSION') +
        option('difficulty', 'CHANGE DIFFICULTY') +
        option('loadout', 'CHECK LOADOUT') +
        option('select', 'BACK')
    } else if (s && state === 'GAME_OVER') {
      const reason =
        s.grip < 1
          ? '악력 고갈 · 민트색 휴식 지점에서 회복하세요'
          : s.cause === 'FALL_DAMAGE'
            ? '추락 · F로 위쪽 지점에 긴급 갈고리를 거세요'
            : s.cause === 'TITAN_SHAKE_DAMAGE'
              ? '몸부림 · 충격 직전에 Ctrl로 버티세요'
              : s.energy < 10
                ? '에너지 부족 · 긴급 갈고리용 에너지를 남기세요'
                : s.cause === 'CRUSH_DAMAGE' || s.cause === 'ENVIRONMENT_DAMAGE'
                  ? '장갑 붕괴 또는 환경 충격 · 균열 밖으로 이동하세요'
                  : '거인 충격 · 공격 예고를 보고 점프하거나 Ctrl로 저항하세요'
      content =
        heading('HUNT FAILED　 /　 PHASE ' + pad(h.phase), 'GAME OVER') +
        boss +
        '<p>' +
        reason +
        '</p><div class="facts">' +
        row('생존 시간', clock(s.time)) +
        row('최고 고도', s.peak.toFixed(1) + ' m') +
        row('전투 점수', s.combat) +
        row('가슴 핵', s.broken.includes('Primary') ? '파괴' : '잔존') +
        row('최종 핵', s.exposed ? '노출' : '보호') +
        '</div><p>파괴 부위　' +
        (s.broken.join(' · ') || '없음') +
        '</p>'
      nav = retry + option('difficulty', '난이도 변경') + option('training', '훈련 모드') + select + home
    } else if (s && r) {
      const paid = h.receipt,
        prizes = resources.map((name, i) => row(name, '+' + (paid?.reward[i] ?? 0))).join('')
      const details = [
        row('처치 시간', clock(s.time)),
        row('남은 체력', Math.ceil(s.hp)),
        row('최고 고도', s.peak.toFixed(1) + ' m'),
        row('등반 거리', s.distance.toFixed(1) + ' m'),
        row('장갑 파괴', s.armor),
        row('관절 파괴', s.joints),
        row('핵 파괴', s.cores),
        row('가한 피해', s.dealt),
        row('약점 타격', s.weak),
        row('관성 타격', s.momentum),
        row('최대 콤보', s.combo),
        row('PERFECT HOLD', s.perfect),
        row('긴급 구조', s.rescues),
        row('추락', s.falls),
        row('받은 피해', Math.round(s.damage)),
        row('체력 키트', s.items),
        row('긴급 탈출', h.escaped ? '성공' : '미완료'),
        row('종합 평가', r.score + ' / 100'),
        row('최종 일격', h.strike?.weapon ?? 'TEST'),
        row('전투 점수', s.combat),
      ]
      const rewards = state === 'REWARD_SCREEN'
      content =
        heading(
          'MISSION COMPLETE　 /　 ' +
            (paid?.record ? 'NEW RECORD' : h.tainted ? 'TEST · 기록 제외' : 'HUNT ARCHIVE'),
          rewards ? '전리품' : r.rank.title,
        ) +
        boss +
        '<div class="result"><div class="rank ' +
        r.rank.id +
        '">' +
        r.rank.id +
        '<small>' +
        r.score +
        ' PTS</small></div><div class="facts">' +
        (rewards
          ? resources.map((n, i) => row(n + ' 총계', data.wallet[i])).join('') +
            ['전투', '부위', '등반', '생존', '시간', '반격', '탈출']
              .map((n, i) => row(n, r.components[i].toFixed(1)))
              .join('')
          : details.join('')) +
        '</div></div><div class="prizes">' +
        prizes +
        '</div><p>' +
        (paid?.unlocked
          ? 'IRON COLOSSUS　 /　 해금 조건 달성 · 개발 예정'
          : paid
            ? '임무 보상 지급 완료'
            : '테스트 전투 · 보상 없음') +
        '</p>'
      nav =
        (rewards ? option('result', 'RESULT') : option('reward', 'REWARDS')) +
        retry +
        '<button disabled>NEXT BOSS · 준비 중</button>' +
        select +
        home
    }
    this.panel.innerHTML =
      '<div class="sheet">' +
      content +
      '<nav>' +
      nav +
      '</nav>' +
      (h.records.local ? '' : '<p>로컬 저장 불가 · 현재 세션만 유지됩니다.</p>') +
      '</div>'
    this.panel.hidden = false
    this.panel
      .querySelectorAll('.levels button,.gearList button')
      .forEach((b) => b.setAttribute('aria-pressed', String(b.textContent?.includes('◆'))))
    this.panel.scrollTop = 0
  }
  finish() {
    const state = this.h.state
    this.g.change('dead')
    this.page(state)
  }
  update(dt: number) {
    const h = this.h,
      { ai, sound, player: p } = this.g,
      d = h.c.damage
    if (!h.active) return
    const phase = el('phaseLine'),
      goal = el('objective'),
      cine = el('cinema'),
      escape = h.state === 'ESCAPE_SEQUENCE'
    document.body.classList.toggle('evac', escape)
    el('hud').hidden = !h.fighting && !escape
    phase.hidden = goal.hidden = !h.fighting
    if (h.fighting) {
      const hp = (id: string) =>
        d.open(id)
          ? Math.ceil(d.get(id).durability) + ' HP'
          : id === 'Final' && !d.get('Primary').detached
            ? 'SHIELDED'
            : 'LOCKED'
      phase.textContent = 'PHASE　' + pad(h.phase) + ' / 05　 ·　' + h.config.name + '　 ·　 ' + clock(h.time)
      const text =
        '<b>RAGE　' +
        rageNames[h.pressure.tier] +
        '　' +
        Math.round(h.pressure.rage) +
        '</b><progress value="' +
        h.pressure.rage +
        '" max="100"></progress><p>PRIMARY　' +
        hp('Primary') +
        '<br>FINAL　' +
        hp('Final') +
        '</p>' +
        (input('guide').checked
          ? '<span>' +
            h.config.goal +
            '</span><p>' +
            h.boss.goals.map((id, i) => (d.get(id).detached ? '✓ ' : '· ') + labels[i]).join('　') +
            '</p>'
          : '')
      if (goal.dataset.text !== text) {
        goal.innerHTML = text
        goal.dataset.text = text
      }
      sound.music(dt, h.config.bpm, ai.state === 'TELEGRAPH' || p.grip.low || !!p.health.flash)
    }
    let title = '',
      line = '',
      kicker = '',
      skip = false
    switch (h.state) {
      case 'BOSS_INTRO':
        skip = true
        title = h.age > 3 ? 'STONE GUARDIAN' : 'ANCIENT RUINS'
        line = h.age > 3 ? '암석의 수호자' : '고대 유적'
        kicker = 'ANCIENT COLOSSUS　—　BOSS 01'
        break
      case 'BATTLE_READY':
        title = 'HUNT BEGINS'
        break
      case 'PHASE_TRANSITION':
        title = h.config.name
        kicker = 'PHASE 0' + h.phase
        line =
          h.phase === 3
            ? 'PRIMARY CORE DESTROYED　 /　 FINAL CORE SHIELD OFFLINE'
            : h.phase === 4
              ? 'FINAL CORE EXPOSED'
              : h.config.goal
        break
      case 'FINAL_STRIKE':
        title = 'FINAL STRIKE'
        line =
          (h.strike?.weapon ?? 'TEST') +
          '　 /　 ' +
          (h.strike?.technique ?? '') +
          (h.strike?.boost ? '　 OVERDRIVE' : '') +
          ((h.strike?.momentum ?? 1) >= 1.5 ? '　 MOMENTUM' : '')
        break
      case 'BOSS_DEFEATED':
      case 'TITAN_COLLAPSE':
        title = 'TITAN DEFEATED'
        break
      case 'ESCAPE_SEQUENCE':
        title = h.escaped ? 'SAFE ZONE REACHED' : 'TITAN COLLAPSING'
        line = h.escaped ? 'TITAN DEFEATED' : 'Space 이탈　·　F 갈고리　·　Shift 부스터　·　옆으로 8m 이탈'
        kicker = h.escaped
          ? 'PHASE 05　/　TITAN FALL'
          : (h.age < 3 ? 'EVACUATE IMMEDIATELY' : 'GRAPPLE TO SAFETY') +
            '　 /　 ' +
            Math.ceil(h.boss.collapse - h.age)
        break
      case 'VICTORY':
        skip = true
        kicker = 'STONE GUARDIAN DEFEATED'
        title = 'TITAN CONQUERED'
        line = 'MISSION COMPLETE'
        break
    }
    cine.hidden = !title
    if (title) {
      const text =
        '<small>' +
        kicker +
        '</small><b>' +
        title +
        '</b><span>' +
        line +
        '</span>' +
        (skip ? '<i>SPACE　 /　 SKIP</i>' : '')
      cine.className = h.fighting || escape ? 'banner' : ''
      if (cine.dataset.text !== text) {
        cine.innerHTML = text
        cine.dataset.text = text
      }
    }
    if (import.meta.env.DEV && this.g.debug?.visible) {
      el('huntInfo').textContent = [
        h.id,
        h.state,
        'P' + h.phase + ' · ' + h.config?.goal,
        'RAGE ' + h.pressure.rage,
        ai.selector.pool
          .filter((a) => [-1, 1].some((side) => ai.body.allowed(a.id, side)))
          .map((a) => a.id)
          .join(' '),
        'CORE ' + d.get('Primary').durability + ' / ' + d.get('Final').durability,
        clock(h.time) + ' · ' + p.survival.score.combat,
        '결과 ' + !!h.result + ' · 지급 ' + !!h.receipt + ' · TEST',
      ].join(' / ')
    }
  }
  private tools() {
    const { hunt: h, ai, combat: c } = this.g,
      box = document.createElement('div'),
      ds = c.destruction
    box.innerHTML = '<div id="huntInfo"></div>'
    const btn = (text: string, action: () => void) => {
      const b = document.createElement('button')
      b.textContent = text
      b.onclick = () => {
        if (h.active) {
          h.tainted = true
          action()
        }
      }
      box.append(b)
    }
    const reach = (n: number) => {
      if (!h.fighting) return
      if (n === 2) ds.reduce('R Knee')
      if (n >= 3) {
        ds.reduce('Chest')
        ds.reduce('Chest Lower')
        ds.step(3)
        ds.reduce('Primary')
      }
      if (n >= 4) {
        ds.reduce('Head')
        ds.step(3)
      }
      if (n >= 5) ds.reduce('Final')
    }
    for (let n = 2; n <= 5; n++) btn('P' + n + ' 진입', () => reach(n))
    btn('격앙 +20', () => h.rage(20))
    btn('격앙 -20', () => h.rage(-20))
    btn('가슴 핵 50%', () => {
      ds.reduce('Chest')
      ds.reduce('Chest Lower')
      ds.step(3)
      ds.reduce('Primary', 0.5)
    })
    for (const id of h.boss.phases[3].attacks.slice(0, 5)) btn(id, () => ai.force(id))
    btn('붕괴 · 탈출', () => {
      reach(5)
      this.g.advance(1.7)
    })
    btn('결과 테스트', () => {
      reach(5)
      this.g.advance(19)
    })
    btn('난이도 변경', () => {
      difficulty().selectedIndex = (difficulty().selectedIndex + 1) % 4
      this.launch(true)
      h.tainted = true
    })
    btn('저장 검사', () => {
      try {
        console.table(validate(JSON.parse(localStorage.getItem(saveKey) ?? '{}')))
      } catch {
        console.warn('저장 손상')
      }
    })
    btn('보상 모의 지급', () => {
      const mock = new HuntRecords({ getItem: () => null, setItem: () => {} })
      const s = capture(c, h.tally, 1)
      s.broken.push('Final')
      s.exposed = true
      console.table(mock.grant('preview', h.boss, s, 95))
    })
    btn('기록 초기화', () => {
      if (confirm('보스 기록과 보상을 모두 초기화할까요?')) h.records.clear()
    })
    el('tools').prepend(box)
  }
}
