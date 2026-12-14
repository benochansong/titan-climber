import { english } from './Language'
import { codes, keyName, type Bindings } from './Bindings'
const pattern = new RegExp(
  Object.keys(english)
    .sort((a, b) => b.length - a.length)
    .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|'),
  'g',
)
export function translate(s: string, lang = document.documentElement.lang) {
  return lang === 'en' && /[가-힣]/.test(s) ? s.replace(pattern, (k) => english[k]) : s
}
const original = new WeakMap<Text, string>()
const tags = new WeakMap<Element, string>()
export function localize(bind: Bindings) {
  const key = (k: string) => {
    const code = codes.find((c) => keyName(c).toUpperCase() === k.toUpperCase())
    return code && bind.get(code) !== code ? keyName(bind.get(code)) : k
  }
  const apply = (node: Text) => {
    const el = node.parentElement
    if (!el || el.closest('#tools,#debug,#remap [data-key],#lang')) return
    const raw = original.get(node) ?? node.data
    if (!raw.trim() || !/[가-힣a-zA-Z1-5]/.test(raw)) return
    let v = translate(raw)
    if (
      el.closest(
        '#quick,#keys,#item,#grappler,#lesson,#air,#attack,#arsenal,#equipment,#integrity,#powerText,#actionInfo,#loadout,#cinema,#hint,#fieldHud,#radio,#tutorial,.brief,.gearList,.lessons',
      )
    ) {
      v = v.replace(/\b(WASD|Space|Ctrl|Shift|Tab|[WASDEFQTZXCVBGR])\b/gi, (k) =>
        k.toUpperCase() === 'WASD' ? Array.from(k, key).join('') : key(k),
      )
      v = v.replace(
        /(^|\s)([1-5])(?= (?:키|보온|산소|냉각|for|Heater|Coolant|Hold)|　악력| \+ R|   [A-Z])/g,
        (_, pre, n) => pre + keyName(bind.get('Digit' + n)),
      )
      if (el.tagName === 'KBD' && v.includes('1 – 4'))
        v = v.replace('1 – 4', [1, 2, 3, 4].map((n) => keyName(bind.get('Digit' + n))).join(' '))
    }
    if (node.data !== v) {
      original.set(node, raw)
      node.data = v
    }
  }
  const walk = (n: Node) => {
    if (n.nodeType === 3) {
      apply(n as Text)
      return
    }
    if (!(n instanceof HTMLElement)) return
    const it = document.createTreeWalker(n, NodeFilter.SHOW_TEXT)
    for (let node = it.nextNode(); node; node = it.nextNode()) apply(node as Text)
    for (const e of n.querySelectorAll('optgroup,[placeholder],[aria-label]')) {
      const attr =
        e.tagName === 'OPTGROUP' ? 'label' : e.hasAttribute('placeholder') ? 'placeholder' : 'aria-label'
      const raw = tags.get(e) ?? e.getAttribute(attr)!
      tags.set(e, raw)
      e.setAttribute(attr, translate(raw))
    }
  }
  const refresh = () => walk(document.body)
  refresh()
  new MutationObserver((changes) => {
    for (const change of changes) for (const n of change.addedNodes) if (n.isConnected) walk(n)
  }).observe(document.body, { subtree: true, childList: true })
  return refresh
}
