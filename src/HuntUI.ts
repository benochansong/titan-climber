import { Settings } from './Settings'
import { Workshop } from './Workshop'
import { briefing } from './Preparation'
import { catalog } from './Gear'
import { equipped, shortage } from './Progression'
import { costs } from './Gear'
import { ending, master, shapes } from './Campaign'
import { modes } from './MotionField'
import { heatName } from './BossField'
import { rageNames, roster, registry, stone, devices } from './BossConfig'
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
const fields = [
  'autoquality',
  'shadows',
  'brightness',
  'weather',
  'motes',
  'emission',
  'flash',
  'tilt',
  'blur',
  'contrast',
  'quality',
  'difficulty',
  'audio',
  'slow',
  'reduce',
  'zoom',
  'dynamic',
  'shake',
  'assist',
  'guide',
]
const pad = (n: number) => String(n).padStart(2, '0')
export class HuntUI {
  settings: Settings
  workshop: Workshop
  weapon = 0
  selected = stone
  lesson = 0
  passed = false
  train() {
    const { ai, titan, player: p, hunt: h, field: f, view, combat } = this.g
    const b = this.g.beast
    if (!f && !b) return
    h.tainted = true
    this.passed = false
    h.cinema(1, true)
    titan.update(0, undefined, ai)
    h.cinema(1)
    if (b) {
      const n = this.lesson,
        z = b.hazards
      p.health.invincible = true
      if (b.end) return b.end.train(n, view)
      const key = b.dragon
        ? ['', 'Tail5', '', 'Wing-1:1', 'Tail3', 'WingArmor0', 'WingArmor1']
        : b.ice
          ? ['Leg1', 'Leg1', 'Leg1', 'Leg1', 'Leg1', 'Leg1', 'Port']
          : ['Leg3', 'Leg6 Knee', 'Tail4', 'L Pincer', '', '', 'Leg3']
      const a =
        b.mech && n === 2
          ? titan.anchors.filter((a) => a.owner === key[1])[3]
          : key[n - 1] &&
            titan.anchors.find(
              (a) => a.titanId === h.boss.id && a.owner === key[n - 1] && (b.ice && n <= 6 ? !a.rest : true),
            )
      if (a) p.climb.attach(a, p.position.copy(a.world).addScaledVector(a.normal, 0.53))
      if (b.dragon) {
        if (n === 3) z.forced = 3
        if (n === 5) ai.force('LIGHTNING_STRIKE')
        if (n >= 6) combat.destruction.reduce('WingArmor0')
        if (n === 7) for (const k of ['Port', 'WingArmor1', 'Starboard']) combat.destruction.reduce(k)
      } else if (b.ice) {
        z.frost = n === 4 ? 100 : 62
        if (n === 6) ai.force('ICE_AVALANCHE')
      } else {
        if (n === 4) ai.force('STEEL_PINCER')
        if (n === 5) z.forced = 3
        if (n === 6) ai.force('SAND_BURROW')
      }
      view.reset(p)
      if (!a && b.entry()) view.track(p, b.entry()!.world)
      return
    }
    if (!f) return
    const iron = h.boss.model === 'iron',
      n = this.lesson,
      ds = combat.destruction
    if (iron && n === 6) {
      for (const id of devices) ds.reduce(id)
      ds.step(3)
      ds.reduce('Chest')
      ds.step(3)
      ds.debris.reset()
      h.resolve(0.01)
    }
    const id = (
      iron
        ? ['AR-3', 'AR-2', 'BR-11', '', 'AR-4', 'AR-10']
        : ['AR-3', 'AR-4', 'AR-3', 'BR-11', 'BR-11', 'AR-6']
    )[n - 1]
    const a = titan.anchors.find((k) => k.id === id)
    if (a) p.climb.attach(a, p.position.copy(a.world).addScaledVector(a.normal, 0.53))
    view.reset(p)
    if (!iron) f.heat = 65
    if (iron && n === 2) {
      f.forced = 'WARNING'
      f.trainingSafe = 'R Calf'
    }
    if (!iron && [1, 3, 6].includes(n)) f.forced = 'HOT'
    if (n === 4) ai.force(iron ? 'ENERGY_BEAM' : 'LAVA_ERUPTION')
  }
  check() {
    const { player: p, hunt: h, field: f, combat, ai } = this.g
    const b = this.g.beast
    if (b) {
      p.grip.value = 100
      p.survival.energy = 100
      this.passed = b.hazards.lessons[this.lesson - 1]
      return
    }
    if (!f || this.passed) return
    const n = this.lesson,
      id = p.climb.current?.id,
      iron = h.boss.model === 'iron'
    if (iron && n === 2)
      f.forced = h.time < 1 ? 'WARNING' : h.time < 3 ? 'ACTIVE' : h.time < 8 ? 'OFFLINE' : ''
    const hit = combat.damage.get('R Shoulder').fraction < 1,
      avoid = h.time > 3.5 && p.health.value === 100 && !!ai.action
    this.passed = !!(
      iron
        ? [
            id === 'AR-4',
            h.time >= 3 && id === 'AR-3' && h.time < 8 && !f.exposed && p.health.value === 100,
            hit,
            avoid,
            p.hook.connected,
            h.phase === 5,
          ]
        : [
            id === 'AR-4',
            f.coolant < 2,
            id === 'AR-4' && f.heat < 50,
            avoid && id !== 'BR-11',
            hit,
            p.hook.connected,
          ]
    )[n - 1]
  }
  nextLesson() {
    if (!this.lesson || !this.passed) return
    if (this.lesson === this.selected.lessons.length) {
      this.g.change('title')
      this.page('BOSS_SELECTION')
      return
    }
    this.lesson++
    this.launch(false)
  }
  private panel = el('campaign')
  private get h() {
    return this.g.hunt
  }
  constructor(private g: GameEngine) {
    this.workshop = new Workshop(g)
    this.settings = new Settings(g)
    const saved = this.h.records.data.settings
    for (const key of fields) {
      const f = input(key),
        v = saved[key]
      if (v === undefined) continue
      if (f.type === 'checkbox') f.checked = v === 'true'
      else if (
        key === 'quality'
          ? ['LOW', 'MEDIUM', 'HIGH', 'ULTRA'].includes(v)
          : key === 'difficulty'
            ? levels.some((l) => l === v)
            : Number.isFinite(+v)
      )
        f.value = v
    }
    this.settings.apply()
    el('hunt').onclick = () => this.page('BOSS_SELECTION')
    this.panel.onclick = (e) => {
      const action = (e.target as Element).closest('button')?.dataset.action
      if (!action) return
      if (action === 'standard' || action === 'open') {
        this.h.records.standard = action === 'standard'
        this.weapon = this.h.records.standard ? 0 : this.h.records.data.growth.kit.main
        this.page('LOADOUT_SELECTION')
        return
      }
      if (action.startsWith('camp-')) {
        const state = this.h.state
        this.workshop.open(Number(action.slice(5)), () => {
          if (!this.h.records.standard) this.weapon = this.h.records.data.growth.kit.main
          this.page(state)
        })
        return
      }
      if (action === 'records') {
        const block = this.panel.querySelector('details.archive') as HTMLDetailsElement
        block.open = true
        block.scrollIntoView()
        return
      }
      if (action === 'lessons') {
        g.change('title')
        this.page('BOSS_SELECTION')
        const list = this.panel.querySelector('details')!
        list.open = true
        list.scrollIntoView()
        return
      }
      if (action === 'retry' || action === 'start') return this.launch(action === 'retry')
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
      const target = registry.find((b) => b.id === action)
      if (target && this.h.records.data.unlocked.includes(action)) {
        if (this.h.active) g.change('title')
        this.selected = target
        this.weapon = this.h.records.standard ? 0 : this.h.records.data.growth.kit.main
        this.lesson = 0
        this.page('LOADOUT_SELECTION')
      }
      if (action.startsWith('practice-')) {
        const [, id, n] = action.split('-')
        this.selected = registry.find((b) => b.id === id)!
        this.lesson = Number(n)
        this.weapon = 0
        this.launch(false)
      }
      if (action === 'loadout') this.page('LOADOUT_SELECTION')
      if (action.startsWith('gear-')) {
        this.weapon = Number(action.slice(5))
        this.page('LOADOUT_SELECTION')
      }
      if (action === 'brief') this.page('MISSION_BRIEFING')
      if (action === 'reward') this.page('REWARD_SCREEN')
      if (action === 'result') this.page('RESULT_SCREEN')
    }
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'Escape' || e.defaultPrevented || this.panel.hidden || !this.workshop.root.hidden) return
      if (this.h.state === 'MISSION_BRIEFING') this.page('LOADOUT_SELECTION')
      else if (this.h.state === 'LOADOUT_SELECTION') this.page('BOSS_SELECTION')
      else if (this.h.state === 'REWARD_SCREEN') this.page('RESULT_SCREEN')
      else this.g.change('title')
    })
    if (import.meta.env.DEV) this.tools()
  }
  quick(
    boss = registry.find(
      (b) => this.h.records.data.unlocked.includes(b.id) && !this.h.records.data.first.includes(b.id),
    ) ?? this.selected,
  ) {
    this.selected = boss
    this.lesson = 0
    this.weapon = this.h.records.standard ? 0 : this.h.records.data.growth.kit.main
    this.page('LOADOUT_SELECTION')
  }
  private launch(retry: boolean) {
    if (!this.lesson && this.h.records.data.unlocked.includes(this.selected.id))
      this.h.records.data.settings.lastboss = this.selected.id
    this.panel.hidden = true
    ;(el('training') as HTMLSelectElement).selectedIndex = 0
    this.g.change('play', true, true, retry)
    if (!this.h.records.data.unlocked.includes(this.selected.id)) this.h.tainted = true
  }
  persist() {
    this.h.records.settings({
      ...this.h.records.data.settings,
      ...this.settings.read(),
      difficulty: difficulty().value,
    })
  }
  hide() {
    document.body.classList.remove('ash')
    el('fieldHud').hidden =
      this.panel.hidden =
      el('cinema').hidden =
      el('objective').hidden =
      el('phaseLine').hidden =
        true
    document.body.classList.remove('evac')
  }
  private page(state: MissionState) {
    document.body.removeAttribute('data-cover')
    this.g.guide.clearPreview()
    el('basecamp').hidden = true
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
    const b = this.selected,
      profile = roster.find((v) => v.id === b.id)!,
      next = roster[profile.index + 1]
    const boss =
      '<p class="sub">' +
      pad(profile.index + 1) +
      '　/　' +
      b.name +
      '　 ·　' +
      l +
      '　 ·　' +
      b.stage +
      '</p>'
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
              (ready ? 'data-action="' + b.id + '"' : 'disabled') +
              ' style="--sigil:' +
              ['#ffd383', '#70e3ff', '#ff8250', '#c6a1ff', '#b8faff', '#f3b869', '#64eed0', '#f7d9ff'][
                b.index
              ] +
              '"><svg class="sigil" viewBox="0 0 100 100" aria-hidden="true"><path d="' +
              shapes[b.index] +
              '"/></svg><small>' +
              pad(b.index + 1) +
              '　/　' +
              (ready ? 'PLAY' : open ? 'UNLOCKED · 준비 중' : b.implemented ? 'LOCKED' : 'LOCKED · 준비 중') +
              '</small><b>' +
              b.name +
              '</b><span>' +
              b.subtitle +
              ' · ' +
              b.kind +
              ' · ' +
              b.size +
              '</span><span>' +
              registry[b.index].stage +
              ' · ' +
              registry[b.index].material +
              '</span><span>' +
              [
                'SHAKE / JOINTS',
                'SHIELDS / VOLTAGE',
                'HEAT / COOLANT',
                'FLIGHT / LIGHTNING',
                'FROST / ICE',
                'BURROW / SANDSTORM',
                'OXYGEN / CURRENT',
                'GRAVITY / COLLAPSE',
              ][b.index] +
              '</span><span>' +
              l +
              '　 /　' +
              (b.index ? '처치 ' + pad(b.index) : '기본 해금') +
              '</span><span>' +
              (a
                ? '완료 ×' + a.count + '　' + a.grade + ' · ' + a.best + '　' + clock(a.fastest)
                : '미완료　 등급 —　 점수 —　 시간 —') +
              '</span></button>'
            )
          })
          .join('') +
        '</div>'
      content +=
        '<details><summary>특수 훈련　 /　 TRAINING　 ·　기록 및 보상 제외</summary>' +
        registry
          .slice(1)
          .map(
            (b) =>
              '<p>' +
              b.name +
              '</p><div class="lessons">' +
              b.lessons
                .map((v, i) => option('practice-' + b.id + '-' + (i + 1), pad(i + 1) + '　' + v))
                .join('') +
              '</div>',
          )
          .join('') +
        '</details>'
      content +=
        '<details class="archive"><summary>VIEW RECORDS · 누적 기록</summary>' + master(data) + '</details>'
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
              (h.records.standard
                ? w.name
                : catalog[equipped(data.growth, i)!.id].name + ' +' + equipped(data.growth, i)!.plus) +
              '</b><span>' +
              w.key +
              '　/　 ' +
              w.condition +
              '</span></button>',
          )
          .join('') +
        '</div><p>G　코어 폭탄 ×3 기본 지급　 ·　 Tab　전투 중 장비 교체</p>'
      content +=
        '<div class="levels">' +
        option('open', (h.records.standard ? '' : '◆ ') + 'OPEN BUILD') +
        option('standard', (h.records.standard ? '◆ ' : '') + 'STANDARD') +
        '</div>' +
        '<details class="brief"><summary>상세 공략</summary><p>' +
        b.briefing +
        '</p><p>' +
        b.plan +
        '</p></details>' +
        briefing(this.g)
      nav = option('brief', 'MISSION BRIEFING') + option('select', 'BACK')
    } else if (state === 'MISSION_BRIEFING') {
      content =
        heading('03　 /　 MISSION BRIEFING', b.name) +
        boss +
        '<div class="brief"><small>LEVEL ' +
        pad(profile.index + 1) +
        '　 /　 ' +
        profile.kind +
        ' · ' +
        profile.size +
        '</small><p>' +
        b.briefing +
        '</p><small>HUNT PLAN　 /　 ' +
        weapons[this.weapon].name +
        '</small><p>WASD 이동 · E 부착 · 좌클릭 공격 · Ctrl 저항 · F 추락 구조<br>' +
        b.plan +
        '</p></div>'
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
        row('사망 원인', s.cause ?? '—') +
        row('전투 진행률', Math.round(100 * h.c.destruction.snapshot().progress) + '%') +
        row('생존 시간', clock(s.time)) +
        row('최고 고도', s.peak.toFixed(1) + ' m') +
        row('전투 점수', s.combat) +
        row('가슴 핵', s.broken.includes('Primary') ? '파괴' : '잔존') +
        row('최종 핵', s.exposed ? '노출' : '보호') +
        '</div><p>파괴 부위　' +
        (s.broken.join(' · ') || '없음') +
        '</p>'
      nav =
        retry +
        option('camp-0', 'EQUIPMENT') +
        option('difficulty', '난이도 변경') +
        option('training', '훈련 모드') +
        select +
        home
    } else if (s && r) {
      const paid = h.receipt,
        prizes = resources.map((name, i) => row(name, '+' + (paid?.reward[i] ?? 0))).join('')
      const details = [
        ...(s.special ? [row('특수 기록', s.special)] : []),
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
          'TITAN CONQUERED　 /　 MISSION COMPLETE　 /　 ' +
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
          ? next.name + '　 /　 ' + (next.implemented ? '해금 완료' : '해금 조건 달성 · 개발 예정')
          : paid
            ? '임무 보상 지급 완료'
            : '테스트 전투 · 보상 없음') +
        (paid ? '　 /　 ' + b.material + ' +1　 ·　 보유 ' + data.materials[b.id] : '') +
        '</p>'
      nav =
        (rewards ? option('result', 'RESULT') : option('reward', 'REWARDS')) +
        retry +
        (next?.implemented && data.unlocked.includes(next.id)
          ? option(next.id, 'NEXT BOSS')
          : '<button disabled>NEXT BOSS · 준비 중</button>') +
        select +
        home
    }
    if (r && b.model === 'god' && s) {
      content +=
        '<p>' +
        (h.receipt?.bonus ? '◆ TITAN CONQUEROR · 최초 클리어 10,000 크레딧 포함' : '') +
        '</p><details open class="archive"><summary>VIEW RECORDS · 전체 클리어 기록</summary>' +
        master(data) +
        '</details>'
      nav =
        select +
        option('retry', 'RETRY FINAL BOSS') +
        option('records', 'VIEW RECORDS') +
        option('lessons', 'TRAINING MODE') +
        home
    }
    if (state === 'MISSION_BRIEFING') content += briefing(this.g)
    if (state === 'RESULT_SCREEN' || state === 'REWARD_SCREEN' || state === 'GAME_OVER')
      h.records.fighting = false
    if (
      state === 'LOADOUT_SELECTION' ||
      state === 'MISSION_BRIEFING' ||
      state === 'RESULT_SCREEN' ||
      state === 'REWARD_SCREEN'
    ) {
      nav +=
        option('camp-0', 'EQUIPMENT · 강화') +
        option('camp-3', 'TITAN FORGE') +
        option('camp-4', 'SKILL TREE')
      const receipt = h.receipt
      if (receipt && r) {
        const x = equipped(data.growth, data.growth.kit.main)!
        const can = x.plus < 10 && !shortage(data, costs[x.plus])
        content +=
          '<p class="levelUp">' +
          receipt.mode +
          '　 /　 LV ' +
          receipt.from +
          ' → ' +
          receipt.to +
          '　 ·　 SP +' +
          (receipt.to - receipt.from) +
          '　 ·　 EXP +' +
          receipt.reward[3] +
          (receipt.first
            ? '　 ·　 신규 제작 ' +
              Object.values(catalog)
                .filter((d) => d.boss === profile.index)
                .map((d) => d.name)
                .join(' / ')
            : '') +
          '　' +
          receipt.added.join(' · ') +
          (can ? '　 ·　 강화 가능 ' + catalog[x.id].name : '') +
          '</p>'
      }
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
    const receipt = this.h.receipt
    if (receipt?.unlocked) this.g.sound.trade('unlock', false)
    if (receipt?.record)
      this.g.sound.fx('UI', 'record', [
        [1174, 0.44, 0.23, 'sine', 0.55],
        [1568, 0.66, 0.25, 'sine', 0.67],
      ])
    if (receipt && receipt.to > receipt.from) {
      this.g.sound.play()
      this.g.sound.fanfare(receipt.to === 50)
    }
    this.page(state)
  }
  update(_dt: number) {
    const h = this.h,
      { ai, player: p } = this.g,
      d = h.c.damage
    if (!h.active) return
    const phase = el('phaseLine'),
      goal = el('objective'),
      cine = el('cinema'),
      escape = h.state === 'ESCAPE_SEQUENCE'
    document.body.classList.toggle('evac', escape)
    el('hud').hidden = !h.fighting && !escape
    phase.hidden = goal.hidden = !h.fighting
    const field = el('fieldHud'),
      f = this.g.field
    const beast = this.g.beast
    field.hidden = !h.fighting || (!f && !beast)
    if (beast && !field.hidden) {
      const text =
        beast.hazards.hud +
        (this.lesson
          ? '<p>TRAINING ' +
            pad(this.lesson) +
            ' ' +
            (this.passed ? '완료 · Enter →' : h.boss.lessons[this.lesson - 1]) +
            '</p>'
          : '')
      if (field.dataset.text !== text) {
        field.innerHTML = text
        field.dataset.text = text
      }
      field.classList.toggle(
        'danger',
        !!beast.hazards.frozen || beast.hazards.frost > 75 || !!ai.action?.active,
      )
    }
    document.body.classList.toggle('ash', !!f?.ash && h.fighting)
    const instruction =
      f && h.phase <= 2 && devices.every((id) => !d.get(id).durability)
        ? '장치 탈락 중 · 파편 주의'
        : h.config?.goal
    if (f && !field.hidden) {
      const info = devices
        .map(
          (id, i) =>
            h.boss.labels[i] +
            ' ' +
            Math.ceil(d.get(id).durability) +
            (d.blocked.has(id) && d.get(id).durability ? ' 🔒' : ''),
        )
        .join('　')
      const text =
        '<b>' +
        info +
        '</b><br>' +
        (h.boss.model === 'iron'
          ? f.shield + '　' + Math.round(devices.reduce((v, id) => v + d.get(id).fraction, 0) * 50) + '%'
          : 'HEAT ' +
            Math.ceil(f.heat) +
            '　' +
            heatName(f.heat) +
            '<progress max="100" value="' +
            Math.round(f.heat) +
            '"></progress>5　냉각제 ×' +
            f.coolant +
            (f.cooldown ? '　' + Math.ceil(f.cooldown) + 's' : '')) +
        '<br>' +
        f.surface +
        '　' +
        (this.lesson === 2 && h.boss.model === 'iron' ? '⚡ ' + f.state('R Knee') : f.warning) +
        (this.lesson
          ? '<p>TRAINING ' +
            pad(this.lesson) +
            '　' +
            (this.passed ? '완료　Enter →' : h.boss.lessons[this.lesson - 1]) +
            '</p>'
          : '')
      if (field.dataset.text !== text) {
        field.innerHTML = text
        field.dataset.text = text
      }
      field.classList.toggle('danger', f.heat > 75 || f.warning.includes('ACTIVE'))
    }
    if (h.fighting) {
      const hp = (id: string) =>
        d.open(id)
          ? Math.ceil(d.get(id).durability) + ' HP'
          : id === 'Final' && !d.get('Primary').detached
            ? 'SHIELDED'
            : 'LOCKED'
      const phaseText =
        'PHASE　' +
        pad(h.phase) +
        ' / ' +
        pad(h.boss.phases.length) +
        '　 ·　' +
        h.config.name +
        '　 ·　 ' +
        clock(h.time)
      if (phase.textContent !== phaseText) phase.textContent = phaseText
      const text =
        '<b>RAGE　' +
        rageNames[h.pressure.tier] +
        '　' +
        Math.round(h.pressure.rage) +
        '</b><progress value="' +
        Math.round(h.pressure.rage) +
        '" max="100"></progress><p>PRIMARY　' +
        hp('Primary') +
        '<br>FINAL　' +
        hp('Final') +
        '</p>' +
        (input('guide').checked
          ? '<span>' +
            instruction +
            '</span><p>' +
            h.boss.goals.map((id, i) => (d.get(id).detached ? '✓ ' : '· ') + h.boss.labels[i]).join('　') +
            '</p>'
          : '')
      if (goal.dataset.text !== text) {
        goal.innerHTML = text
        goal.dataset.text = text
      }
    }
    let title = '',
      line = '',
      kicker = '',
      skip = false
    switch (h.state) {
      case 'BOSS_INTRO':
        skip = true
        title = h.age > 3 ? h.boss.name : h.boss.stage
        line =
          h.age > 3
            ? roster[registry.indexOf(h.boss)].subtitle
            : [
                '고대 유적',
                '붕괴된 미래 도시',
                '화산 분화구',
                '폭풍의 협곡',
                '얼어붙은 심연',
                '사막의 황무지',
                '심해의 심연',
                '세계의 종말',
              ][registry.indexOf(h.boss)]
        kicker = 'TITAN CLIMBER　—　BOSS ' + pad(registry.indexOf(h.boss) + 1)
        break
      case 'BATTLE_READY':
        title = 'HUNT BEGINS'
        break
      case 'PHASE_TRANSITION':
        title = h.config.name
        kicker = 'PHASE 0' + h.phase
        line =
          h.boss !== stone
            ? instruction
            : h.phase === 3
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
          ? 'PHASE ' + pad(h.phase) + '　/　' + h.config.name
          : (h.age < 3 ? 'EVACUATE IMMEDIATELY' : 'GRAPPLE TO SAFETY') +
            '　 /　 ' +
            Math.ceil(h.boss.collapse - h.age)
        break
      case 'VICTORY':
        skip = true
        kicker = h.boss.name + ' DEFEATED'
        title = 'TITAN CONQUERED'
        line = 'MISSION COMPLETE'
        if (beast?.divine) {
          ;[kicker, title, line] = ending(h.age)
        }
        break
    }
    if (escape && beast?.end) {
      if (!h.escaped)
        line = beast.ocean ? 'Space 수면 상승 · F 해상 기지' : 'ESCAPE NOW · F 청록 비상 발판 → 휠 ↑ → E'
      if (h.age >= 2) line += '　Ctrl+Space 스킵'
    }
    if (h.state === 'BOSS_INTRO' && beast?.divine && h.age > 3) kicker = 'THE FINAL COLOSSUS'
    cine.hidden = !title && !kicker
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
      if (this.g.beast?.end) return this.g.beast.end.reach(n)
      if (this.g.beast) {
        for (const id of ['WingArmor0', 'Port', ...(n >= 3 ? ['WingArmor1', 'Starboard'] : [])]) ds.reduce(id)
        if (n >= 3 && this.g.beast.dragon && !this.g.beast.landed) this.g.advance(5)
        if (n >= 4) {
          ds.reduce('Chest')
          ds.reduce('Primary')
        }
        if (n === 5) {
          ds.reduce('Head')
          ds.reduce('Final')
        }
        return
      }
      if (h.boss !== stone) {
        ds.reduce(devices[0])
        if (n >= 3) ds.reduce(devices[1])
        ds.step(3)
        if (n >= 4) {
          ds.reduce('Chest')
          ds.step(3)
          ds.reduce('Primary')
        }
        if (n === 5) {
          ds.reduce('Head')
          ds.step(3)
          ds.reduce('Final')
        }
        return
      }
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
    for (const n of [6, 7])
      btn('GOD P' + n, () => {
        if (this.g.beast?.divine) reach(n)
      })
    for (const mode of modes)
      btn(mode, () => {
        const e = this.g.beast?.end
        if (e?.b.divine) e.field.gravity.override = mode
      })
    for (const key of [
      '수면',
      '수심 35',
      '수심 80',
      '산소 5',
      '해류',
      '소용돌이',
      '침몰',
      '중력 세기',
      '중첩',
      '전장 붕괴',
      '봉인 해제',
      '엔딩',
    ])
      btn(key, () => {
        const e = this.g.beast?.end
        if (!e) return
        const { field: f, b } = e,
          p = b.p
        if (key.startsWith('수')) {
          p.hook.reset()
          p.climb.detach()
          f.support = undefined
          p.position.set(0, key === '수면' ? 100 : key === '수심 35' ? 65 : 20, 54)
        }
        if (key === '산소 5') f.oxygen = 5
        if (key === '해류') f.currentScale = f.currentScale === 1 ? 3 : 1
        if (key === '소용돌이') {
          b.hazards.center.copy(p.position)
          f.vortex = 8
        }
        if (key === '침몰') f.sink()
        if (key === '중력 세기') f.gravity.scale = f.gravity.scale === 1 ? 1.5 : 1
        if (key === '중첩') {
          f.gravity.override = undefined
          f.gravity.fields.push({
            id: 'test',
            mode: 'SIDE',
            point: p.position.clone(),
            radius: 22,
            expires: e.clock + 8,
            priority: 8,
          })
        }
        if (key === '전장 붕괴') e.forcedStage = 4
        if (b.divine && key === '봉인 해제') {
          reach(6)
          ds.reduce('Head')
          ds.reduce('Seal')
        }
        if (b.divine && key === '엔딩') {
          reach(7)
          if (h.state === 'FINAL_STRIKE') this.g.advance(26)
        }
      })
    for (let j = 0; j < 8; j++) {
      btn('촉수 ' + j, () => {
        const e = this.g.beast?.end
        if (e) e.forcedJoint = j
      })
      btn('기부 ' + j, () => ds.reduce('Organ' + j))
    }
    btn('격앙 +20', () => h.rage(20))
    btn('격앙 -20', () => h.rage(-20))
    btn('가슴 핵 50%', () => {
      ds.reduce('Chest')
      ds.reduce('Chest Lower')
      ds.step(3)
      ds.reduce('Primary', 0.5)
    })
    for (const b of registry)
      btn('TEST ' + b.name, () => {
        this.selected = b
        this.lesson = 0
        this.launch(false)
        h.tainted = true
      })
    for (const id of devices) btn(id, () => ds.reduce(id))
    const moves = document.createElement('select'),
      ids = [...new Set(registry.flatMap((b) => b.phases.flatMap((p) => p.attacks)))]
    for (const id of ids) moves.add(new Option(id, id))
    box.append(moves)
    btn('패턴 실행', () => ai.force(ids[moves.selectedIndex]))
    for (const id of [
      'WingArmor0',
      'Port',
      'WingArmor1',
      'Starboard',
      'Back',
      'Spine',
      'Stinger',
      'L Pincer',
      'R Pincer',
      ...Array.from({ length: 8 }, (_, i) => 'Leg' + (i + 1)),
    ])
      btn(id, () => ds.reduce(id))
    for (const side of [-1, 0, 1])
      btn(['좌측 다리', '전 다리', '우측 다리'][side + 1], () => {
        for (const l of this.g.beast?.legs ?? []) if (!side || l.side === side) ds.reduce(l.hip.name)
      })
    for (const [j, label] of [
      '고도',
      '속도',
      '날개',
      '강풍 / 폭풍',
      '냉기',
      '마찰',
      '결빙',
      '온열',
      '꼬리',
      '관절',
      '강제 착륙',
      '번개',
      '잠복',
    ].entries())
      btn(label, () => {
        const b = this.g.beast
        if (!b) return
        const z = b.hazards
        switch (j) {
          case 0:
            b.heightOverride = (b.heightOverride + 25) % 125
            break
          case 1:
            b.speedOverride = b.speedOverride >= 35 ? -1 : b.speedOverride + 9
            break
          case 2:
            b.wingScale = b.wingScale === 1 ? 1.6 : 1
            break
          case 3:
            z.forced = z.forced === 3 ? -1 : 3
            break
          case 4:
            z.frost = (z.frost + 25) % 101
            break
          case 5:
            z.friction = z.friction === 1 ? 0.4 : 1
            break
          case 6:
            z.frost = 100
            break
          case 7:
            z.cooldown = 0
            z.heater = 2
            z.heat()
            break
          case 8:
            b.tailScale = b.tailScale === 1 ? 1.5 : 1
            break
          case 9:
            b.jointScale = b.jointScale === 1 ? 1.8 : 1
            break
          case 10:
            reach(3)
            break
          case 11:
            ai.force('LIGHTNING_STRIKE')
            break
          case 12:
            ai.force('SAND_BURROW')
        }
      })
    btn('용암 분출', () => ai.force('LAVA_ERUPTION'))
    for (const v of ['WARNING', 'ACTIVE', 'HOT', 'COOL', ''])
      btn(v || 'AUTO', () => {
        if (this.g.field) this.g.field.forced = v
      })
    btn('HEAT +25', () => {
      const f = this.g.field
      if (f) f.heat = (Math.floor(f.heat / 25) * 25 + 25) % 125
    })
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
      mock.data.unlocked.push(h.boss.id)
      const s = capture(c, h.tally, 1)
      s.broken.push('Final')
      s.exposed = true
      console.table(mock.grant('preview', h.boss, s, 95))
    })
    btn('기록 초기화', () => {
      if (h.records.lab && confirm('LAB 데이터 전체 초기화')) h.records.clear()
    })
    el('tools').prepend(box)
  }
}
