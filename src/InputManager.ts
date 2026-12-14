export class Controls {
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
  grab = false
  dx = 0
  dy = 0
  consume() {
    this.fire = this.boost = this.retry = false
    this.wheel = 0
    this.item = -1
    this.use = false
    this.grab = this.jump = false
    this.dx = this.dy = 0
  }
}
export class InputManager extends Controls {
  private held = new Set<string>()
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
      this.run = this.held.has('ShiftLeft') || this.held.has('ShiftRight')
    }
    window.addEventListener('keydown', (e) => {
      if (!active()) return
      if (e.ctrlKey || e.code === 'F3') e.preventDefault()
      if (e.repeat) return
      if (/^Digit[1-4]$/.test(e.code)) this.item = Number(e.code.at(-1)) - 1
      if (e.code === 'KeyF') this.fire = true
      if (e.code === 'KeyQ') this.retry = true
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.boost = true
      if (e.code === 'KeyR') this.use = true
      if (e.code === 'Escape') {
        pause()
        return
      }
      if (e.code === 'Space') {
        this.jump = true
        e.preventDefault()
      }
      if (e.code === 'KeyE') this.grab = true
      this.held.add(e.code)
      read()
      debug(e.code)
    })
    window.addEventListener('keyup', (e) => {
      this.held.delete(e.code)
      read()
    })
    canvas.addEventListener('contextmenu', (e) => e.preventDefault())
    document.addEventListener('mousedown', (e) => {
      if (active() && e.button === 2) this.aim = true
    })
    document.addEventListener('mouseup', (e) => {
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
        this.dx += e.movementX
        this.dy += e.movementY
      }
    })
    document.addEventListener('pointerlockchange', () => {
      if (!document.pointerLockElement && active() && !free()) pause()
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
    this.run = this.hold = this.aim = false
    this.consume()
  }
}
