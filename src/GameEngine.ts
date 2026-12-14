import { config } from './GameConfig'
import { Soundscape } from './Soundscape'
import type { Difficulty } from './SurvivalConfig'
import { WebGLRenderer, PCFShadowMap } from 'three'
import { SceneManager } from './SceneManager'
import { PlayerController } from './PlayerController'
import { CameraController } from './CameraController'
import { TitanController } from './TitanController'
import { InputManager } from './InputManager'
import { HUDManager, el, type Mode } from './HUDManager'
import { ClimbingSystem } from './ClimbingSystem'
import { CollisionSystem } from './CollisionSystem'
import { DebugManager } from './DebugManager'

export class GameEngine {
  world = new SceneManager()
  titan = new TitanController()
  player = new PlayerController(
    new ClimbingSystem(this.titan.anchors),
    new CollisionSystem([...this.titan.surfaces, this.world.ruins]),
    this.titan.wave,
  )
  view = new CameraController()
  hud = new HUDManager()
  sound = new Soundscape()
  mode: Mode = 'title'
  canvas = el('world') as HTMLCanvasElement
  renderer = new WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' })
  input: InputManager = new InputManager(
    this.canvas,
    () => this.mode === 'play',
    () => this.change('pause'),
    (k) => {
      this.debug?.key(k)
      if (k === 'F3' && this.debug && !this.debug.visible) this.input.lock(this.canvas)
    },
    () => !!this.debug?.visible,
  )
  debug: DebugManager | null = import.meta.env.DEV
    ? new DebugManager(this.world.scene, this.player, this.view, this.input)
    : null
  private last = 0
  private accumulator = 0
  private step = 1 / config.fixedHz
  constructor() {
    this.player.survival.events.subscribe(this.sound.event)
    this.player.survival.events.subscribe((e) => {
      if (e === 'ON_SLIP' || e === 'HIT') this.world.burst(this.player.position, false)
      if (e === 'ROAR' || e === 'HIT') this.view.shake = 0.13
    })
    this.player.climb.limbs.onLand = (p) => this.world.burst(p, false)
    this.world.scene.add(this.titan.root, this.player.model.root)
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = PCFShadowMap
    const resize = () => {
      this.renderer.setPixelRatio(Math.min(1.5, devicePixelRatio))
      this.renderer.setSize(innerWidth, innerHeight, false)
      this.view.camera.aspect = innerWidth / innerHeight
      this.view.camera.updateProjectionMatrix()
    }
    window.addEventListener('resize', resize)
    resize()
    const settings = () => {
      this.view.zoom = Number((el('zoom') as HTMLInputElement).value)
      this.view.shakeScale = Number((el('shake') as HTMLInputElement).value)
    }
    el('zoom').oninput = el('shake').oninput = settings
    settings()
    el('home').onclick = () => this.change('title')
    el('start').onclick = () => this.change('play', this.mode !== 'pause')
    el('again').onclick = () => this.change('play', true)
    this.titan.showcase(true)
    this.player.model.root.visible = false
    this.view.intro()
    this.renderer.setAnimationLoop(this.frame)
  }
  change(mode: Mode, restart = false) {
    this.debug?.close()
    this.mode = mode
    this.input.reset()
    this.accumulator = 0
    if (mode === 'title') {
      this.titan.reset()
      this.titan.showcase(true)
      this.player.model.root.visible = false
      this.view.intro()
    }
    if (restart) {
      this.player.survival.difficulty = (el('difficulty') as HTMLSelectElement).value as Difficulty
      if (this.player.survival.difficulty === 'NOVICE') (el('assist') as HTMLInputElement).checked = true
      this.titan.showcase(false)
      this.sound.reset()
      this.world.reset()
      this.titan.reset()
      this.player.reset()
      this.player.model.root.visible = true
      this.view.reset(this.player)
    }
    this.view.reduced = (el('reduce') as HTMLInputElement).checked
    this.sound.enabled = (el('audio') as HTMLInputElement).checked
    if (mode === 'play') {
      this.sound.play()
      this.input.lock(this.canvas)
    } else {
      document.exitPointerLock?.()
      this.sound.pause()
    }
    this.hud.menu(mode, this.player)
  }
  private footstep = (p: import('three').Vector3) => {
    this.world.burst(p)
    this.view.shake = 0.086
  }
  advance(dt: number) {
    if (this.mode !== 'play') return
    this.accumulator += dt
    while (this.accumulator + 1e-9 >= this.step) {
      this.accumulator -= this.step
      this.titan.update(this.step * (this.debug?.speed ?? 1), this.footstep)
      if (this.debug?.infinite) this.player.grip.value = 100
      this.player.update(this.step, this.input, this.view.yaw)
      this.view.update(this.step, this.player, this.input)
      this.input.consume()
      this.world.update(this.step)
      if (this.player.state === 'DEAD') {
        this.change('dead')
        break
      }
    }
  }
  private frame = (time: number) => {
    const ms = time - this.last
    this.last = time
    const dt = Math.min(0.1, ms * 0.001)
    if (this.mode === 'title') {
      this.world.update(dt)
      this.titan.update(dt * 0.24)
      this.view.intro()
    } else if (this.mode === 'play') {
      this.advance(dt)
      if (this.mode === 'play') {
        this.hud.update(this.player)
        this.sound.tick(dt, this.player)
      }
      this.debug?.update(ms)
    }
    this.renderer.render(this.world.scene, this.view.camera)
  }
}
