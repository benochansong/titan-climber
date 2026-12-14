import { TitanEffects } from './TitanEffects'
import { TitanAIController } from './TitanAIController'
import { TitanEnvironment } from './TitanEnvironment'
import { RopeRenderer } from './RopeRenderer'
import { GrappleHUD } from './GrappleHUD'
import { GrappleTraining } from './GrappleTraining'
import { grapple } from './GrappleConfig'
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
  effects = new TitanEffects(this.world)
  titan = new TitanController()
  terrain = new TitanEnvironment()
  player = new PlayerController(
    new ClimbingSystem(this.titan.anchors),
    new CollisionSystem([...this.titan.surfaces, this.world.ruins, ...this.terrain.meshes]),
    this.titan.wave,
  )
  ai = new TitanAIController(this.titan, this.player, this.terrain)
  view = new CameraController()
  hud = new HUDManager()
  rope = new RopeRenderer(this.world.scene, this.player)
  hookHUD = new GrappleHUD()
  drills = new GrappleTraining()
  sound = new Soundscape()
  mode: Mode = 'title'
  canvas = el('world') as HTMLCanvasElement
  renderer = new WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' })
  input: InputManager = new InputManager(
    this.canvas,
    () => this.mode === 'play',
    () => this.change('pause'),
    (k) => {
      if (this.drills.active && (k === 'KeyQ' || (k === 'Enter' && this.drills.passed))) {
        if (k === 'Enter') (el('training') as HTMLSelectElement).selectedIndex = (this.drills.lesson % 8) + 1
        this.change('play', true)
      }
      this.debug?.key(k)
      if (k === 'F3' && this.debug && !this.debug.visible) this.input.lock(this.canvas)
    },
    () => !!this.debug?.visible,
  )
  debug: DebugManager | null = import.meta.env.DEV
    ? new DebugManager(this.world.scene, this.player, this.view, this.input, this.ai)
    : null
  private last = 0
  private accumulator = 0
  private step = 1 / config.fixedHz
  constructor() {
    this.ai.onEvent = (e, _serial, x) => {
      const pos = x?.struck ? x.center : this.titan.chest.motion.position
      const distance = pos.distanceTo(this.player.position)
      this.sound.titan(e, x?.a.cue ?? '', distance)
      if (e === 'ON_ATTACK_IMPACT' || e === 'ON_ENVIRONMENT_IMPACT') {
        this.view.shake = Math.min(0.38, (x?.a.heavy ? 0.48 : 0.23) / (1 + distance * 0.035))
        if (e === 'ON_ENVIRONMENT_IMPACT' || !x?.choice.plan)
          this.world.burst(x?.a.kind === 'quake' ? this.ai.hitboxes.ground : pos)
      }
    }
    this.player.survival.events.subscribe(this.sound.event)
    this.player.survival.events.subscribe((e) => {
      this.drills.event(e, this.player)
      if (e === 'ON_GRAPPLE_HIT') this.world.burst(this.player.hook.head, false)
      if (e === 'ON_GRAPPLE_FIRE' || e === 'ROPE_TAUT' || e === 'ON_GRAPPLE_ATTACH') this.view.shake = 0.115
      if (e === 'ON_SLIP' || e === 'HIT') this.world.burst(this.player.position, false)
      if (e === 'ROAR' || e === 'HIT') this.view.shake = 0.13
    })
    this.player.climb.limbs.onLand = (p) => this.world.burst(p, false)
    this.terrain.root.visible = false
    this.world.scene.add(this.terrain.root, this.titan.root, this.player.model.root)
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
    if (mode === 'title' || mode === 'dead' || restart) {
      this.ai.stop()
      this.effects.update(this.ai)
      this.sound.reset()
    }
    if (mode === 'title') {
      this.terrain.root.visible = false
      this.player.hook.reset()
      this.rope.update(0)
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
      this.drills.start((el('training') as HTMLSelectElement).selectedIndex, this.player, this.view)
      this.terrain.root.visible = !this.drills.active
      if (this.drills.active) for (const o of this.terrain.objects) o.mesh.layers.disable(0)
      else this.ai.reset()
      this.rope.update(0)
    }
    this.view.reduced = (el('reduce') as HTMLInputElement).checked
    this.player.hook.allowSlow = (el('slow') as HTMLInputElement).checked && !this.view.reduced
    this.view.dynamic = Number((el('dynamic') as HTMLInputElement).value)
    this.sound.enabled = (el('audio') as HTMLInputElement).checked
    if (mode === 'play') {
      if (this.drills.active) el('lesson').textContent = this.drills.label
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
    const distance = p.distanceTo(this.player.position)
    this.view.shake = 0.13 / (1 + distance * 0.05)
    this.sound.step(distance)
  }
  advance(dt: number) {
    if (this.mode !== 'play') return
    this.accumulator += dt
    while (this.accumulator + 1e-9 >= this.step) {
      this.accumulator -= this.step
      const clock = this.step * (this.debug?.speed ?? 1)
      if (this.drills.active) this.titan.update(clock, this.footstep)
      else {
        this.ai.step(clock, this.footstep)
        this.effects.update(this.ai)
      }
      this.view.threat =
        this.ai.state === 'ALERT'
          ? 5
          : this.ai.action?.active && this.ai.action.a.id === 'RAMPAGE_CHARGE'
            ? 8
            : 0
      if (this.debug?.infiniteEnergy) this.player.survival.energy = config.player.energy
      if (this.debug?.infinite) this.player.grip.value = 100
      this.drills.step(this.player, this.input.jump)
      this.player.update(this.step, this.input, this.view.yaw)
      this.view.update(this.step, this.player, this.input)
      this.input.consume()
      this.world.update(this.step)
      if (this.player.state === 'DEAD') {
        this.rope.update(0)
        if (this.drills.active) this.change('play', true)
        else this.change('dead')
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
      const delta = dt * (this.player.hook.slow > 0 ? grapple.slow : 1)
      this.advance(delta)
      this.rope.update(delta)
      if (this.mode === 'play') {
        this.hud.update(this.player, this.ai)
        this.hookHUD.update(this.player, this.view)
        el('lesson').textContent = this.drills.label
        this.sound.tick(dt, this.player)
      }
      this.debug?.update(ms)
    }
    this.renderer.render(this.world.scene, this.view.camera)
  }
}
