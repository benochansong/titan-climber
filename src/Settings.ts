import { localize } from './Localization'
import { addSavePanel } from './SavePanel'
import { levels } from './AudioMixer'
import { bindings, codes, keyName, normalize, valid } from './Bindings'
import { el } from './HUDManager'
import type { GameEngine } from './GameEngine'
export const input = (id: string) => el(id) as HTMLInputElement
const labels = [
  '전방 이동',
  '왼쪽 이동',
  '후방 이동',
  '오른쪽 이동',
  '붙잡기',
  '갈고리',
  '점프',
  '달리기 · 부스터',
  '저항 · 잠수',
  '특수 능력',
  '약점 탐지',
  '블레이드',
  '해머',
  '라이플',
  '피스톨',
  '스피어',
  '코어 폭탄',
  '아이템 1',
  '아이템 2',
  '아이템 3',
  '아이템 4',
  '보조 보급',
  '아이템 사용',
  '무기 메뉴',
]
export class Settings {
  private dialog = document.querySelector('dialog')!
  private refresh?: () => void
  private capture = ''
  private defaults: Record<string, string> = {}
  private extra: string[] = []
  private fields: HTMLInputElement[] = []
  constructor(private g: GameEngine) {
    const d = this.dialog
    const add = (id: string, name: string, value?: number, min = 0, max = 100, step = 1) => {
      this.extra.push(id)
      const label = document.createElement('label')
      label.innerHTML =
        name +
        '<input id="' +
        id +
        '" type="' +
        (value === undefined ? 'checkbox' : 'range') +
        '" min="' +
        min +
        '" max="' +
        max +
        '" step="' +
        step +
        '" value="' +
        (value ?? '') +
        '">'
      d.append(label)
    }
    const top = d.querySelector('h3')!
    top.innerHTML =
      'SETTINGS <select id="lang" aria-label="Language"><option value="ko">한국어</option><option value="en">English</option></select>'
    const volumes = Object.entries(levels).map(([bus, v]) => {
      const id = 'vol' + bus.toLowerCase()
      add(id, bus === 'VOICE' ? 'VOICE · 음향 안내' : bus, v)
      return id
    })
    add('resolution', '렌더링 해상도', 1, 0.5, 1.25, 0.05)
    for (const [id, name] of Object.entries({
      mouse: '마우스 감도',
      aimspeed: '조준 감도',
      camera: '카메라 감도',
      uisize: 'UI 크기',
      subsize: '자막 크기',
    }))
      add(id, name, 1, id === 'uisize' ? 0.85 : 0.5, id === 'uisize' ? 1.2 : 2, 0.05)
    for (const [id, name] of Object.entries({
      invert: '상하 반전',
      aimhelp: '갈고리 조준 보조',
      autoskip: '시네마틱 자동 스킵',
      messages: '전투 메시지',
      numbers: '피해량 표시',
      captions: '자막',
      subbg: '자막 배경',
      visualcue: '경고 시각화',
      colorhelp: '색상 보조',
    })) {
      add(id, name)
      input(id).checked = !['invert', 'autoskip', 'colorhelp'].includes(id)
    }
    const keys = document.createElement('div')
    keys.id = 'remap'
    keys.innerHTML =
      '<p id="conflict" role="status"></p>' +
      codes.map((k, i) => '<label>' + labels[i] + '<button data-key="' + k + '"></button></label>').join('') +
      '<button id="resetkeys">기본 키 복구</button>'
    d.append(keys)
    const nav = document.createElement('nav')
    top.after(nav)
    const pages: Record<string, string[]> = {
      GRAPHICS: ['quality', 'resolution', 'graphics'],
      AUDIO: ['audio', ...volumes],
      CONTROLS: ['mouse', 'aimspeed', 'camera', 'invert', 'zoom', 'remap', 'keys'],
      GAMEPLAY: ['assist', 'aimhelp', 'guide', 'numbers', 'messages', 'autoskip'],
      ACCESSIBILITY: [
        'uisize',
        'captions',
        'subsize',
        'subbg',
        'visualcue',
        'colorhelp',
        'shake',
        'reduce',
        'slow',
        'dynamic',
        'flash',
        'blur',
      ],
    }
    if (document.fullscreenEnabled) {
      const screen = document.createElement('button')
      screen.id = 'fullscreen'
      screen.textContent = '화면 모드'
      screen.onclick = () => {
        const task = document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen()
        task.catch(() => {
          screen.textContent = 'F11'
        })
      }
      d.append(screen)
      pages.GRAPHICS.push('fullscreen')
    }
    const panes: HTMLElement[] = []
    Object.entries(pages).forEach(([name, ids], i) => {
      const pane = document.createElement('div'),
        tab = document.createElement('button')
      pane.hidden = i !== 0
      panes.push(pane)
      tab.setAttribute('aria-pressed', String(!i))
      tab.textContent = name
      tab.onclick = () => {
        panes.forEach((p, j) => {
          p.hidden = i !== j
          nav.children[j].setAttribute('aria-pressed', String(i === j))
        })
        this.cancel()
        d.scrollTop = 0
      }
      nav.append(tab)
      d.insertBefore(pane, el('close'))
      for (const id of ids) {
        const n = el(id)
        pane.append(n.closest('label') ?? n)
      }
    })
    this.fields = [...d.querySelectorAll<HTMLInputElement>('input,select')]
    addSavePanel(g, panes[Object.keys(pages).indexOf('GAMEPLAY')])
    this.defaults = this.read()
    const saved = g.hunt.records.data.settings
    for (const k of this.extra) {
      const f = input(k),
        v = saved[k]
      if (v !== undefined) {
        if (f.type === 'checkbox') f.checked = v === 'true'
        else if (Number.isFinite(+v)) f.value = v
      }
    }
    input('lang').value = saved.lang === 'en' ? 'en' : 'ko'
    const b = g.input.bindings
    b.restore(saved)
    this.refresh = localize(b)
    const reset = document.createElement('button')
    reset.textContent = '설정 초기화'
    reset.id = 'resetsettings'
    reset.onclick = () => {
      for (const f of this.fields)
        if (f.type === 'checkbox') f.checked = this.defaults[f.id] === 'true'
        else f.value = this.defaults[f.id]
      b.map.clear()
      this.cancel()
      this.apply()
    }
    el('close').before(reset)
    keys.onclick = (e) => {
      const t = (e.target as HTMLElement).closest('button')
      if (!t) return
      if (t.id === 'resetkeys') {
        b.map.clear()
        this.cancel()
        this.apply()
        return
      }
      this.capture = t.dataset.key ?? ''
      el('conflict').textContent = '새 키를 누르세요 · Esc 취소'
      t.textContent = '…'
    }
    d.addEventListener('keydown', (e) => {
      if (!this.capture) return
      e.preventDefault()
      e.stopPropagation()
      const k = normalize(e.code)
      if (k === 'Escape') return this.cancel()
      if (!valid(k) || codes.some((c) => c !== this.capture && b.get(c) === k)) {
        el('conflict').textContent = '이미 사용 중이거나 예약된 키입니다'
        return
      }
      b.map.set(this.capture, k)
      this.cancel()
      this.apply()
    })
    for (const f of this.fields) if (f.type === 'range') f.after(document.createElement('output'))
    d.addEventListener('input', () => this.apply())
    d.addEventListener('close', () => this.cancel())
    this.cancel()
    this.apply()
  }
  cancel() {
    this.capture = ''
    el('conflict').textContent = ''
    for (const btn of this.dialog.querySelectorAll<HTMLButtonElement>('[data-key]'))
      btn.textContent = keyName(this.g.input.bindings.get(btn.dataset.key!))
  }
  read() {
    const data: Record<string, string> = {}
    for (const f of this.fields) data[f.id] = f.type === 'checkbox' ? String(f.checked) : f.value
    for (const k of codes) data['bind' + bindings[k].toLowerCase()] = this.g.input.bindings.get(k)
    return data
  }
  apply() {
    const b = this.g.input.bindings
    b.mouse = +input('mouse').value
    b.aim = +input('aimspeed').value
    b.camera = +input('camera').value
    b.invert = input('invert').checked
    this.g.player.hook.aim.assist = input('aimhelp').checked
    this.g.view.zoom = +input('zoom').value
    this.g.view.shakeScale = +input('shake').value
    this.g.sound.apply()
    for (const f of this.fields) if (f.type === 'range') f.nextElementSibling!.textContent = f.value
    const html = document.documentElement
    html.lang = input('lang').value
    this.refresh?.()
    html.style.setProperty('--ui', input('uisize').value)
    html.style.setProperty('--sub', input('subsize').value)
    for (const id of ['captions', 'subbg', 'messages', 'numbers', 'visualcue', 'colorhelp'])
      html.classList.toggle(id, input(id).checked)
  }
}
