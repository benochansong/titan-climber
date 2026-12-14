export const bindings: Record<string, string> = {
  KeyW: 'Forward',
  KeyA: 'Left',
  KeyS: 'Back',
  KeyD: 'Right',
  KeyE: 'Grab',
  KeyF: 'Grapple',
  Space: 'Jump',
  ShiftLeft: 'Sprint',
  ControlLeft: 'Brace',
  KeyQ: 'Overdrive',
  KeyT: 'Scanner',
  KeyZ: 'Blade',
  KeyX: 'Hammer',
  KeyC: 'Rifle',
  KeyV: 'Pistol',
  KeyB: 'Spear',
  KeyG: 'Bomb',
  Digit1: 'ItemOne',
  Digit2: 'ItemTwo',
  Digit3: 'ItemThree',
  Digit4: 'ItemFour',
  Digit5: 'Supply',
  KeyR: 'Use',
  Tab: 'Arsenal',
}
export const codes = Object.keys(bindings)
export const normalize = (k: string) =>
  k === 'ShiftRight' ? 'ShiftLeft' : k === 'ControlRight' ? 'ControlLeft' : k
export const valid = (s: string) =>
  /^(Key[A-XZ]|Digit[0-9]|ShiftLeft|ControlLeft|Space|Tab|Arrow(Up|Down|Left|Right)|Bracket(Left|Right)|Comma|Period|Slash)$/.test(
    s,
  )
export const keyName = (k: string) =>
  k
    .replace(/^(Key|Digit)/, '')
    .replace('ShiftLeft', 'Shift')
    .replace('ControlLeft', 'Ctrl')
export class Bindings {
  map = new Map<string, string>()
  mouse = 1
  aim = 1
  camera = 1
  invert = false
  get(code: string) {
    return this.map.get(code) ?? code
  }
  action(key: string) {
    const code = normalize(key)
    return codes.find((k) => this.get(k) === code) ?? (bindings[code] ? '' : code)
  }
  restore(settings: Record<string, string>) {
    this.map.clear()
    const saved = codes.map((k) => settings['bind' + bindings[k].toLowerCase()] ?? k)
    if (saved.every(valid) && new Set(saved).size === codes.length)
      codes.forEach((k, i) => this.map.set(k, saved[i]))
  }
}
