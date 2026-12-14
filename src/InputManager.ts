import { Bindings } from './Bindings'
export class Controls {
  attack = false
  attacking = false
  released = false
  equip = -1
  bomb = false
  special = false
  fire = false
  boost = false
  aim = false
  wheel = 0
  retry = false
  hold = false
  item = -1
  use = false
  x = 0
  y = 0
  run = false
  jump = false
  rise = false
  grab = false
  dx = 0
  dy = 0
  consume() {
    this.attack = this.released = this.bomb = this.special = false
    this.equip = -1
    this.fire = this.boost = this.retry = false
    this.wheel = 0
    this.item = -1
    this.use = false
    this.grab = this.jump = false
    this.dx = this.dy = 0
  }
}
export class InputManager extends Controls {
  turned = false
  bindings = new Bindings()
  private held = new Set<string>()
  get reaching() {
    return this.held.has('KeyE')
  }
  constructor(
    canvas: HTMLCanvasElement,
    active: () => boolean,
    pause: () => void,
    debug: (key: string) => void,
    free: () => boolean,
  ) {
    super()
    const read = () => {
      const pressed = (key: string) => Number(this.held.has(key))
      this.x = pressed('KeyD') - pressed('KeyA')
      this.y = pressed('KeyW') - pressed('KeyS')
      this.hold = this.held.has('ControlLeft') || this.held.has('ControlRight')
      this.rise = this.held.has('Space')
      this.run = this.held.has('ShiftLeft') || this.held.has('ShiftRight')
    }
    window.addEventListener('keydown', (e) => {
      if (!active()) return
      const code = this.bindings.action(e.code)
      if (!code) return
      if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
      if (e.ctrlKey || code === 'F3' || code === 'Tab') e.preventDefault()
      if (e.repeat) return
      if (/^Digit[1-4]$/.test(code)) this.item = Number(code.at(-1)) - 1
      if (code === 'KeyF') this.fire = true
      if (code === 'KeyQ') this.retry = this.special = true
      if (code === 'KeyG' && !free()) this.bomb = true
      if (/^Key[ZXCVB]$/.test(code)) this.equip = 'ZXCVB'.indexOf(code[3])
      if (code === 'ShiftLeft' || code === 'ShiftRight') this.boost = true
      if (code === 'KeyR') this.use = true
      if (code === 'Escape') {
        pause()
        return
      }
      if (code === 'Space') {
        this.jump = true
        e.preventDefault()
      }
      if (code === 'KeyE') this.grab = true
      this.held.add(code)
      read()
      debug(code)
    })
    window.addEventListener('keyup', (e) => {
      this.held.delete(this.bindings.action(e.code))
      read()
    })
    canvas.addEventListener('contextmenu', (e) => e.preventDefault())
    document.addEventListener('mousedown', (e) => {
      if (!active() || e.target !== canvas) return
      if (e.button === 0) this.attacking = this.attack = true
      if (e.button === 2) this.aim = true
    })
    document.addEventListener('mouseup', (e) => {
      if (e.button === 0 && this.attacking) {
        this.attacking = false
        this.released = true
      }
      if (e.button === 2) this.aim = false
    })
    canvas.addEventListener(
      'wheel',
      (e) => {
        if (!active()) return
        e.preventDefault()
        this.wheel += Math.sign(e.deltaY) * Math.min(3, Math.max(0.25, Math.abs(e.deltaY) / 100))
      },
      { passive: false },
    )
    document.addEventListener('mousemove', (e) => {
      if (active() && (document.pointerLockElement === canvas || e.buttons !== 0)) {
        const b = this.bindings,
          scale = b.mouse * (this.aim ? b.aim : b.camera)
        if (e.movementX || e.movementY) this.turned = true
        this.dx += e.movementX * scale
        this.dy += e.movementY * scale * (b.invert ? -1 : 1)
      }
    })
    document.addEventListener('pointerlockchange', () => {
      if (!document.pointerLockElement && active() && !free()) pause()
    })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && active()) pause()
    })
    window.addEventListener('blur', () => {
      if (active()) pause()
    })
    canvas.addEventListener('click', () => {
      if (active() && !free()) this.lock(canvas)
    })
  }
  lock(canvas: HTMLCanvasElement) {
    canvas.requestPointerLock?.()?.catch(() => {
      /* drag remains available when embedded */
    })
  }
  reset() {
    this.held.clear()
    this.x = this.y = 0
    this.rise = this.run = this.hold = this.aim = this.attacking = false
    this.consume()
  }
}
