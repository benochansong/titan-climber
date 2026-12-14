import './workshop.css'
import { sketch } from './EquipmentSketch'
import { translate } from './Localization'
import {
  catalog,
  rarities,
  slots,
  skills,
  trees,
  specials,
  perRank,
  keys,
  labels,
  flat,
  requirements,
  templates,
  costs,
  milestones,
  type Mods,
  type Def,
} from './Gear'
import {
  calculate,
  equipped,
  equip,
  levelOf,
  points,
  preset,
  shortage,
  locked,
  slotOf,
  sumCosts,
  returns,
  achievements,
  caps,
  type Piece,
  type Action,
} from './Progression'
import { weapons } from './CombatConfig'
import { safe, list } from './Preparation'
import { registry } from './BossConfig'
import { master } from './Campaign'
import { clock, type Save } from './HuntRecords'
import type { GameEngine } from './GameEngine'
const tabs = [
  'EQUIPMENT',
  'INVENTORY',
  'ARMORY',
  'TITAN FORGE',
  'SKILL TREE',
  'PRESETS',
  'COLLECTION',
  'RECORDS',
  'CREDITS',
]
const names = [
  '장비 강화',
  '인벤토리',
  '상점',
  '제작소',
  '스킬 트리',
  '프리셋',
  '수집 도감',
  '전투 기록',
  '크레딧',
]
const btn = (cmd: string, text: string, disabled = false, cls = '') =>
  '<button data-do="' +
  cmd +
  '" class="' +
  cls +
  '" ' +
  (disabled ? 'disabled' : '') +
  '>' +
  text +
  '</button>'
const cost = (c: number[]) => c[0].toLocaleString() + ' CR　' + c[1] + ' CORE　' + c[2] + ' FRAG'
const mods = (m: Mods) =>
  keys
    .filter((k) => m[k])
    .map((k) => labels[k] + ' ' + (m[k]! > 0 ? '+' : '') + m[k] + (flat.includes(k) ? '' : '%'))
    .join('　')
const icon = (d: Def) =>
  '<i class="gem r' + d.rarity + '">' + ['✦', '◉', '⬟', '✋', '⟫', '⚓', '◈', '✣', '✚'][d.slot] + '</i>'
const compare = (a: ReturnType<typeof calculate>, b: typeof a) =>
  '<div class="delta">' +
  keys
    .filter((k) => a.stats[k] !== b.stats[k])
    .map(
      (k) =>
        '<div class="' +
        (a.stats[k] < b.stats[k] ? 'up' : 'down') +
        '">' +
        labels[k] +
        '　' +
        a.stats[k] +
        ' → ' +
        b.stats[k] +
        (flat.includes(k) ? '' : '%') +
        '</div>',
    )
    .join('') +
  '</div>'
const status = (s: Save) => {
  const l = levelOf(s.wallet[3])
  return (
    '<div class="pilot"><b>LV ' +
    String(l.level).padStart(2, '0') +
    '　' +
    l.title +
    '</b><span>SP ' +
    points(s) +
    '　 /　 ' +
    s.first.length +
    ' OF 8</span><progress value="' +
    (l.level === 50 ? l.need : l.exp) +
    '" max="' +
    l.need +
    '"></progress><span>' +
    (l.level === 50 ? 'MAX' : l.exp + ' / ' + l.need) +
    ' EXP　 ·　 ' +
    safe(preset(s.growth)) +
    '</span><b>' +
    cost(s.wallet) +
    '</b></div>'
  )
}
export class Workshop {
  root = document.getElementById('workshop')!
  dock = document.getElementById('basecamp')!
  tab = 0
  selected = ''
  rarity = -1
  filter = -1
  query = ''
  sort = 0
  node = 0
  msg = ''
  last = -Infinity
  slot = 11
  private back?: () => void
  get records() {
    return this.game.hunt.records
  }
  get data() {
    return this.records.data
  }
  constructor(private game: GameEngine) {
    this.home()
    this.dock.onclick = this.root.onclick = (e) => {
      const button = (e.target as Element).closest('button')
      if (!button || button.disabled || !button.dataset.do) return
      const [action, id, arg] = button.dataset.do.split(':')
      if (action === 'close') {
        this.close()
        return
      }
      if (action === 'tab') {
        this.open(+id, this.root.hidden ? undefined : this.back)
        return
      }
      if (action === 'pick') {
        this.selected = id
        this.msg = ''
      } else if (action === 'slot') this.slot = +id
      else if (action === 'node') {
        this.node = +id
        this.msg = ''
      } else {
        if (performance.now() - this.last < 350 || e.detail > 1) return
        const g = this.data.growth,
          x = g.items.find((x) => x.uid === id),
          d = catalog[x?.id ?? id]
        const prompt =
          action === 'sell' || action === 'salvage'
            ? d.name +
              ' +' +
              x?.plus +
              ' 장비를 ' +
              (action === 'sell' ? '판매' : '분해') +
              '할까요? 장비가 사라집니다.'
            : action === 'reset'
              ? '전체 스킬을 초기화할까요? 환급 ' +
                g.ranks.reduce((a, b) => a + b, 0) +
                ' SP / ' +
                (g.resets ? '500 CR' : '무료')
              : action === 'save' && g.presets[+id]
                ? '이 프리셋을 덮어쓸까요?'
                : action === 'buy' || action === 'craft'
                  ? (g.items.some((x) => x.id === id) ? '이미 보유한 장비입니다. 추가 획득할까요? ' : '') +
                    d.name +
                    '　' +
                    cost(d.cost) +
                    (d.boss !== undefined ? ' + ' + registry[d.boss].material : '') +
                    ' 사용'
                  : null
        if (prompt && !confirm(translate(prompt))) return
        try {
          this.msg = this.records.trade(
            action as Action,
            id,
            action === 'save' ? this.root.querySelector<HTMLInputElement>('#kitName')!.value : arg,
          )
          this.game.guide?.trade(action)
          this.game.sound.trade(
            action,
            (action === 'upgrade' && x?.plus === 9) || (action === 'craft' && d.rarity >= 4),
          )
          this.last = performance.now()
          this.home()
        } catch (e) {
          this.msg = String(e)
        }
      }
      this.render()
    }
    this.root.oninput = (e) => {
      const f = e.target as HTMLInputElement
      if (f.id === 'find') {
        this.query = f.value
        this.render()
        const input = this.root.querySelector<HTMLInputElement>('#find')!
        input.focus()
        input.setSelectionRange(this.query.length, this.query.length)
      }
    }
    this.root.onchange = (e) => {
      const f = e.target as HTMLSelectElement
      if (f.id === 'kind') this.filter = +f.value - 1
      else if (f.id === 'rarity') this.rarity = +f.value - 1
      else if (f.id === 'order') this.sort = +f.value
      else return
      this.render()
    }
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Escape' && !this.root.hidden) {
          e.stopImmediatePropagation()
          this.close()
        }
      },
      true,
    )
  }
  home() {
    this.dock.innerHTML =
      status(this.data) +
      '<small id="recent">' +
      (registry.find((b) => b.id === this.data.settings.lastboss)?.name ?? '최근 기록 없음') +
      '　/　' +
      list(this.data.growth)[this.data.growth.kit.main] +
      '</small>' +
      '<div>' +
      [0, 2, 3, 4, 1, 5, 6, 7, 8].map((i) => btn('tab:' + i, names[i])).join('') +
      '</div>'
  }
  open(tab: number, back?: () => void) {
    if (this.records.fighting) return
    this.back = back
    this.tab = tab
    this.msg = this.selected = this.query = ''
    this.rarity = -1
    this.filter = -1
    this.sort = 0
    this.root.hidden = false
    this.render()
  }
  close() {
    this.root.hidden = true
    this.home()
    this.back?.()
    this.back = undefined
  }
  private detail(d: Def, x?: Piece) {
    const s = this.data,
      g = s.growth,
      l = levelOf(s.wallet[3]).level
    const copy = structuredClone(g),
      slot = d.slot === 7 ? this.slot : slotOf(d, g)
    const item = x ?? { uid: 'preview', id: d.id, plus: 0, lock: false, fav: false }
    if (!x) copy.items.push(item)
    const current = equipped(g, slot),
      owned = g.items.filter((a) => a.id === d.id).length
    const can = d.slot < 8 && !(d.slot === 7 && equipped(g, 23 - slot)?.id === d.id)
    const w = d.weapon ?? g.kit.main
    const a = calculate(g, l, w)
    if (can) equip(copy, item, slot)
    const b = calculate(copy, l, w)
    const source =
      d.boss !== undefined
        ? registry[d.boss].name +
          '　 /　 ' +
          registry[d.boss].material +
          ' × 1　보유 ' +
          (s.materials[registry[d.boss].id] ?? 0)
        : d.starter
          ? '기본 지급'
          : '상점' + (d.gate !== undefined ? '　 /　 ' + registry[d.gate].name + ' 처치' : '')
    let out =
      sketch(d, x?.plus ?? 0) +
      '<small>' +
      slots[d.slot] +
      '　 /　 ' +
      rarities[d.rarity] +
      '　 ·　 보유 ' +
      (d.slot === 8 ? g.stock[+d.id.slice(1)] : owned) +
      '</small><h3>' +
      icon(d) +
      d.name +
      (x && d.slot < 7 ? ' +' + x.plus : '') +
      '</h3><p>' +
      source +
      '</p><p>' +
      mods(d.mods) +
      '</p><b>' +
      d.trait +
      '</b>'
    if (d.rarity === 4)
      out +=
        '<p>2　체력·악력 +10　/　4　악력·갈고리 절약 및 부착 충격 저항 +10%　/　6　DIVINE OVERDRIVE · 비행·중력·구조 강화</p>'
    if (d.weapon !== undefined) {
      const base = weapons[w].base
      out +=
        '<p>기본 타격　' +
        (base * (1 + a.stats.attack / 100)).toFixed(1) +
        ' → ' +
        (base * (1 + b.stats.attack / 100)).toFixed(1) +
        '</p><p>' +
        milestones[w].map((m, j) => '+' + 3 * (j + 1) + '　' + mods(m)).join('<br>') +
        '</p>'
    }
    if (d.slot === 7)
      out += [11, 12]
        .map((j, i) => btn('slot:' + j, 'MODULE 0' + (i + 1), false, j === slot ? 'on' : ''))
        .join('')
    if (d.slot < 8)
      out +=
        '<p>비교 기준　' +
        (current
          ? catalog[current.id].name + ' +' + current.plus + ' ' + catalog[current.id].trait
          : '빈 슬롯') +
        '</p>' +
        compare(a, b)
    if (!x) {
      const missing = locked(s, d)
      if (!d.starter)
        out +=
          '<h4>' +
          cost(d.cost) +
          '</h4><p class="down">' +
          missing +
          '</p>' +
          btn(
            (d.boss === undefined ? 'buy:' : 'craft:') + d.id,
            d.boss === undefined ? '구매' : '제작 · 100%',
            !!missing,
            'prime',
          )
      else out += btn('tab:0', '강화 화면')
    } else {
      const worn = g.kit.ids.includes(x.uid),
        protectedItem = worn || x.lock || d.starter
      out +=
        '<div>' +
        btn(
          'equip:' + x.uid + ':' + slot,
          d.slot === 0 ? '주무기 지정' : '장착',
          !can || (current?.uid === x.uid && (d.slot !== 0 || g.kit.main === w)),
          'prime',
        ) +
        btn('remove:' + x.uid, '해제', !worn || (d.slot === 0 && d.starter)) +
        btn('fav:' + x.uid, x.fav ? '★ 해제' : '☆ 즐겨찾기') +
        btn('lock:' + x.uid, x.lock ? '잠금 해제' : '잠금') +
        '</div>'
      if (x.plus < 10 && d.slot < 7 && can) {
        const n = copy.items.find((y) => y.uid === x.uid)!
        n.plus++
        const next = calculate(copy, l, w)
        const missing = shortage(s, costs[x.plus])
        out +=
          '<h4>UPGRADE　 +' +
          x.plus +
          ' → +' +
          n.plus +
          '　 /　 성공 100%</h4>' +
          compare(b, next) +
          '<p>다음　' +
          cost(costs[x.plus]) +
          '<br>누적 투입　' +
          cost(sumCosts(x.plus)) +
          '</p>' +
          btn('upgrade:' + x.uid, missing ? '부족 · ' + missing : '강화하기', !!missing, 'prime')
      } else if (x.plus === 10) out += '<h4>✦ MAX UPGRADE +10　' + cost(sumCosts(10)) + '</h4>'
      const [cr, core, frag] = returns(x)
      if (!d.starter)
        out +=
          '<p>' +
          btn('sell:' + x.uid, '판매 · ' + cr + ' CR', protectedItem) +
          btn(
            'salvage:' + x.uid,
            '분해 · ' +
              core +
              ' CORE / ' +
              frag +
              ' FRAG' +
              (x.plus >= 5 && d.boss !== undefined ? ' + 고유 재료' : ''),
            protectedItem,
          ) +
          '</p>'
    }
    return out
  }
  private gear() {
    const s = this.data,
      g = s.growth
    const store = this.tab === 2,
      forge = this.tab === 3,
      book = this.tab === 6
    let rows: { d: Def; x?: Piece }[] =
      store || forge || book
        ? Object.values(catalog)
            .filter((d) => (book ? d.slot < 8 : forge ? d.boss !== undefined : d.boss === undefined))
            .map((d) => ({ d }))
        : g.items.map((x) => ({ d: catalog[x.id], x }))
    if (this.tab === 1)
      rows.push(
        ...Object.values(catalog)
          .filter((d) => d.slot === 8)
          .map((d) => ({ d })),
      )
    rows = rows.filter(
      ({ d }) =>
        (this.rarity < 0 || this.rarity === d.rarity) &&
        (this.filter < 0 || this.filter === d.slot) &&
        (d.name + ' ' + slots[d.slot] + ' ' + translate(slots[d.slot]))
          .toLowerCase()
          .includes(this.query.toLowerCase()),
    )
    const score = ({ d, x }: (typeof rows)[number]) =>
      this.sort === 1
        ? d.rarity
        : this.sort === 2
          ? (x?.plus ?? 0)
          : this.sort === 3
            ? d.weapon === undefined
              ? 0
              : weapons[d.weapon].base * (1 + ((d.mods.attack ?? 0) + (x?.plus ?? 0) * 5) / 100)
            : x?.fav
              ? 2
              : x && g.kit.ids.includes(x.uid)
                ? 1
                : 0
    rows.sort((a, b) => score(b) - score(a))
    const pick = rows.find(({ d, x }) => (x?.uid ?? d.id) === this.selected) ?? rows[0]
    const categories = ['전체', ...slots, ...(this.tab === 1 ? ['강화 · 보스 재료'] : [])]
    const select = (id: string, arr: string[], value: number) =>
      '<select id="' +
      id +
      '">' +
      arr
        .map((n, i) => '<option value="' + i + '" ' + (i === value ? 'selected' : '') + '>' + n + '</option>')
        .join('') +
      '</select>'
    const filters =
      '<div class="filters"><input aria-label="장비 검색" id="find" value="' +
      safe(this.query) +
      '" placeholder="장비 검색">' +
      select('kind', categories, this.filter + 1) +
      select('rarity', ['희귀도', ...rarities], this.rarity + 1) +
      select('order', ['기본순', '희귀도', '강화순', '공격력'], this.sort) +
      '</div>'
    const items = rows
      .map(({ d, x }) => {
        const id = x?.uid ?? d.id,
          tag = x
            ? (x.lock ? '▣ ' : '') +
              (x.fav ? '★ ' : '') +
              (g.kit.ids.includes(id) ? '장착 ' : '') +
              (d.slot < 7 ? '+' + x.plus : '')
            : book
              ? (g.seen.includes(id) ? '✓ ' : '미획득') + (g.maxed.includes(id) ? ' MAX' : '')
              : d.slot === 8
                ? '×' + g.stock[+d.id.slice(1)]
                : d.starter
                  ? '기본'
                  : g.items.some((o) => o.id === id)
                    ? '보유'
                    : d.cost[0] + ' CR'
        return btn(
          'pick:' + id,
          icon(d) +
            '<span>' +
            d.name +
            '<small>' +
            slots[d.slot] +
            '　' +
            rarities[d.rarity] +
            '</small></span><b>' +
            tag +
            '</b>',
          false,
          pick?.d === d && pick.x === x ? 'on' : '',
        )
      })
      .join('')
    let summary = ''
    if (book) {
      const all = Object.values(catalog).filter((d) => d.slot < 8)
      summary =
        '<h4>수집　' +
        g.seen.length +
        ' / ' +
        all.length +
        '　 ·　 미획득 ' +
        (all.length - g.seen.length) +
        '</h4>' +
        rarities
          .map((r, i) => {
            const t = all.filter((x) => x.rarity === i)
            return r + ' ' + t.filter((x) => g.seen.includes(x.id)).length + '/' + t.length
          })
          .join('　') +
        '<p>' +
        achievements
          .map(
            (a) =>
              '<span class="' +
              (g.awards.includes(a) ? 'up' : '') +
              '">' +
              (g.awards.includes(a) ? '✓ ' : '◇ ') +
              a +
              '</span>',
          )
          .join('　') +
        '</p>'
    }
    const mats = registry
      .map((b) => '<p>' + b.material + '　 × ' + (s.materials[b.id] ?? 0) + '</p>')
      .join('')
    return (
      summary +
      '<div class="bench"><div>' +
      filters +
      '<div class="shelf">' +
      (this.filter === 9 ? mats : items || '검색 결과 없음') +
      '</div></div><div class="spec">' +
      (pick ? this.detail(pick.d, pick.x) : cost(s.wallet) + mats) +
      '</div></div>'
    )
  }

  private tree() {
    const s = this.data,
      g = s.growth,
      l = levelOf(s.wallet[3]).level,
      i = this.node
    const state = (n: number) =>
      g.ranks[n] === 3
        ? 'MASTERED'
        : l < requirements[n % 5] || (n % 5 && !g.ranks[n - 1])
          ? 'LOCKED'
          : g.ranks[n]
            ? points(s)
              ? 'UPGRADABLE'
              : 'UNLOCKED'
            : 'AVAILABLE'
    const rows = trees
      .map(
        (tree, j) =>
          '<div><h4>' +
          tree +
          '</h4>' +
          skills
            .slice(j * 5, j * 5 + 5)
            .map((name, k) => {
              const n = j * 5 + k,
                v = state(n)
              return btn(
                'node:' + n,
                '<b>' +
                  (v === 'LOCKED' ? '▣' : v === 'MASTERED' ? '✓' : ['✦', '▲', '⚓', '✚'][j]) +
                  '　' +
                  name +
                  '</b><small>' +
                  v +
                  '　' +
                  g.ranks[n] +
                  ' / 3</small>',
                false,
                n === i ? 'on' : g.ranks[n] ? 'up' : '',
              )
            })
            .join('') +
          '</div>',
      )
      .join('')
    const copy = structuredClone(g)
    copy.ranks[i]++
    return (
      '<div class="branches">' +
      rows +
      '</div><div class="spec"><h4>' +
      skills[i] +
      '　/　 LV ' +
      requirements[i % 5] +
      '　·　 선행 ' +
      (i % 5 ? skills[i - 1] : '없음') +
      '　·　 단계당 ' +
      mods(perRank[i]) +
      '</h4>' +
      '<p>' +
      g.ranks[i] +
      ' → ' +
      Math.min(3, g.ranks[i] + 1) +
      ' / 3　' +
      (l < requirements[i % 5]
        ? '요구 레벨 ' + requirements[i % 5]
        : i % 5 && !g.ranks[i - 1]
          ? '선행 스킬 필요'
          : g.ranks[i] === 3
            ? 'MASTERED'
            : !points(s)
              ? '포인트 부족'
              : '1 SP') +
      '</p>' +
      (specials[i] ?? '') +
      (g.ranks[i] < 3 ? compare(calculate(g, l), calculate(copy, l)) : '') +
      btn('learn:' + i, '강화 · 1 SP', !points(s) || state(i) === 'LOCKED' || g.ranks[i] >= 3, 'prime') +
      btn('reset:0', '전체 초기화 · ' + (g.resets ? '500 CR' : '첫 회 무료'), !g.ranks.some(Boolean)) +
      '</div>'
    )
  }
  private kits() {
    const g = this.data.growth
    return (
      '<h4>출발 장비　 /　 ' +
      safe(preset(g)) +
      '</h4><p>' +
      list(g).join('　') +
      '</p><h4>추가 보급　 /　 출발 시 선택 품목별 최대 1개 소모 · 환경 보급은 해당 전장만</h4>' +
      g.stock
        .map((n, i) =>
          btn(
            'pack:' + i,
            (g.kit.pack[i] ? '✓ ' : '') + catalog['s' + i].name + ' ×' + n,
            false,
            g.kit.pack[i] ? 'on' : '',
          ),
        )
        .join('') +
      '<p><input id="kitName" maxlength="24" placeholder="프리셋 이름"></p><div class="kits">' +
      g.presets
        .map(
          (p, i) =>
            '<div>' +
            btn(
              'load:' + i,
              i + 1 + '　' + safe(p?.name ?? '빈 슬롯') + (p?.missing ? ' · 복구됨' : ''),
              !p,
            ) +
            btn('save:' + i, '저장') +
            '</div>',
        )
        .join('') +
      '</div><h4>추천 빌드　 /　 스킬은 유지됩니다</h4>' +
      templates
        .map(([title, subtitle, ...ids], i) => {
          const missing = ids.filter((id) => !g.items.some((x) => x.id === id))
          return (
            '<p>' +
            btn('build:' + i, title, !!missing.length) +
            '　' +
            subtitle +
            '　 ·　 ' +
            ids.map((id) => (missing.includes(id) ? '◇ ' : '✓ ') + catalog[id].name).join('　') +
            '</p>'
          )
        })
        .join('')
    )
  }
  render() {
    const s = this.data,
      g = s.growth,
      old = this.root.querySelector('.shelf')?.scrollTop ?? 0
    let body = ''
    if (this.tab === 4) body = this.tree()
    else if (this.tab === 5) body = this.kits()
    else if (this.tab === 7)
      body =
        Object.entries(g.runs)
          .map(
            ([k, r]) =>
              '<details><summary>' +
              safe(k) +
              '　' +
              safe(r.best.grade) +
              '　 ·　 ' +
              clock(r.fast.time) +
              '</summary>' +
              [r.best, r.fast]
                .map(
                  (v, i) =>
                    '<p>' +
                    (i ? '최단' : '최고') +
                    '　LV ' +
                    safe(v.level) +
                    ' ' +
                    safe(v.weapon) +
                    ' / ' +
                    safe(v.preset) +
                    '　' +
                    safe(v.grade) +
                    '　' +
                    v.score +
                    ' PTS　' +
                    clock(v.time) +
                    '<br>' +
                    safe(v.equipment.join(' · ')) +
                    '<br>' +
                    safe(
                      v.skills
                        .map((n, j) => (n ? skills[j] + ' ' + n : ''))
                        .filter(Boolean)
                        .join(' · '),
                    ) +
                    '</p>',
                )
                .join('') +
              '</details>',
          )
          .join('') +
        '<p>스킬 ' +
        g.ranks.filter(Boolean).length +
        '/20　 ·　 수집 ' +
        g.seen.length +
        '　 ·　 ' +
        registry.map((b) => b.material + ' ×' + (s.materials[b.id] ?? 0)).join(' / ') +
        '</p>' +
        master(s)
    else if (this.tab === 8)
      body =
        '<h3>TITAN CLIMBER PROJECT</h3><p>Game design · Code · Procedural Art & Audio</p><p>Three.js　MIT　 /　 Anton & Barlow Condensed　OFL</p>'
    else body = this.gear()
    const calc = calculate(g, levelOf(s.wallet[3]).level)
    const stats =
      '<details><summary>최종 능력치　 /　 ' +
      list(g)[g.kit.main] +
      '　 /　 DIVINE ' +
      calc.pieces +
      ' OF 6</summary><p>' +
      mods(calc.stats) +
      '</p><p>장비　' +
      mods(calc.kit) +
      '<br>강화　' +
      mods(calc.plus) +
      '<br>레벨　' +
      mods(calc.lvl) +
      '<br>스킬　' +
      mods(calc.learned) +
      '<br>세트　' +
      mods(calc.set) +
      '<br>보정 상한　' +
      mods(caps) +
      '</p></details>'
    this.root.innerHTML =
      '<div class="bay"><div class="mast"><div><small>TITAN CLIMBER　 /　 HUNTER HQ</small><h2>' +
      tabs[this.tab] +
      '</h2></div>' +
      status(s) +
      btn('close', '돌아가기　ESC') +
      '</div><div class="rail">' +
      names.map((n, i) => btn('tab:' + i, n, false, this.tab === i ? 'on' : '')).join('') +
      '</div><div role="status" class="' +
      (this.msg.includes('성공') ? 'flare' : '') +
      '">' +
      safe(this.msg || '장비 효과는 OPEN BUILD 임무에 적용됩니다.') +
      '</div>' +
      body +
      stats +
      '</div>'
    const shelf = this.root.querySelector('.shelf')
    if (shelf) shelf.scrollTop = old
  }
}
