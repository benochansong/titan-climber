import { Guide } from './Guide'
import { VisualDirector } from './VisualDirector'
import { prepare } from './Preparation'
import { Creature } from './Creature'
import { Battlefield } from './Battlefield'
import { BossField } from './BossField'
import { BossRig } from './BossRig'
import { stone } from './BossConfig'
import { BossEncounterSystem } from './BossEncounter'
import { HuntStage } from './HuntStage'
import { HuntUI } from './HuntUI'
import { FractureFX } from './FractureFX'
import { IntegrityHUD } from './IntegrityHUD'
import { CombatSystem } from './CombatSystem'
import { CombatEffects } from './CombatEffects'
import { CombatHUD } from './CombatHUD'
import { CombatTraining } from './CombatTraining'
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
  combat = new CombatSystem(this.ai)
  combatFX = new CombatEffects(this.combat, this.world)
  practice = new CombatTraining(this.combat)
  combatHUD = new CombatHUD(this.combat, () => this.armory(false))
  view = new CameraController()
  hud = new HUDManager()
  rope = new RopeRenderer(this.world.scene, this.player)
  hookHUD = new GrappleHUD()
  drills = new GrappleTraining()
  sound = new Soundscape(this)
  fractureFX = new FractureFX(this.combat.destruction, this.world, this.view, this.sound)
  integrity = new IntegrityHUD(this.combat, this.view)
  mode: Mode = 'title'
  canvas = el('world') as HTMLCanvasElement
  renderer = new WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' })
  input: InputManager = new InputManager(
    this.canvas,
    () => this.mode === 'play',
    () =>
      this.combat.menu && document.hasFocus() && !document.hidden ? this.armory(false) : this.change('pause'),
    (k) => {
      if (this.combat.menu) {
        if (k === 'Tab') this.armory(false)
        else if (this.input.equip >= 0) {
          this.combat.equip(this.input.equip)
          this.armory(false)
        }
        return
      }
      if (this.hunt.fighting && k === 'Enter') this.mission.nextLesson()
      if (this.hunt.active && this.hunt.fighting && k === 'Digit5') {
        this.field?.use()
        this.beast?.hazards.heat()
        if (this.beast?.ocean) this.beast.end?.field.capsule()
      }
      if (this.hunt.active) {
        if (k === 'F3' && this.debug) this.hunt.tainted = true
        if (!this.hunt.fighting) return
      }
      if (k === 'Tab') {
        this.armory(!this.combat.menu)
        return
      }
      if (
        this.practice.lesson &&
        this.practice.lesson <= 10 &&
        ((k === 'KeyT' && !this.debug?.visible) || (k === 'Enter' && this.practice.passed))
      ) {
        if (k === 'Enter')
          (el('training') as HTMLSelectElement).selectedIndex = 9 + (this.practice.lesson % 10)
        this.change('play', true)
        return
      }
      if (k === 'KeyT' && !this.debug?.visible) {
        this.combat.destruction.scan()
        return
      }
      if (
        !this.debug?.visible &&
        this.practice.lesson > 10 &&
        (k === 'KeyY' || (k === 'Enter' && this.practice.passed))
      ) {
        if (k === 'Enter')
          (el('training') as HTMLSelectElement).selectedIndex = 19 + (this.practice.lesson % 10)
        this.change('play', true)
        return
      }
      if (this.drills.active && (k === 'KeyQ' || (k === 'Enter' && this.drills.passed))) {
        if (k === 'Enter') (el('training') as HTMLSelectElement).selectedIndex = (this.drills.lesson % 8) + 1
        this.change('play', true)
      }
      this.debug?.key(k)
      if (k === 'F3' && this.debug && !this.debug.visible) this.input.lock(this.canvas)
    },
    () => !!this.debug?.visible || this.combat.menu,
  )
  debug: DebugManager | null = import.meta.env.DEV
    ? new DebugManager(this.world.scene, this.player, this.view, this.input, this.ai, this.combat)
    : null
  beast?: Creature
  rig?: BossRig
  arena?: Battlefield
  field?: BossField
  hunt = new BossEncounterSystem(this.combat)
  stage = new HuntStage(this)
  mission = new HuntUI(this)
  guide = new Guide(this)
  private activeTime = 0
  private flushTime = () => {
    if (this.activeTime && !this.hunt.tainted && !this.hunt.records.lab)
      this.hunt.records.playtime(this.activeTime)
    this.activeTime = 0
  }
  private last = 0
  private accumulator = 0
  private step = 1 / config.fixedHz
  private armory(open: boolean) {
    if (open) this.combat.cancelCharge()
    this.combat.menu = open
    el('arsenal').hidden = !open
    document.body.classList.toggle('selecting', open)
    this.input.reset()
    if (open) this.sound.pause()
    else this.sound.play()
    if (open) document.exitPointerLock?.()
    else if (!this.debug?.visible) this.input.lock(this.canvas)
  }
  visual: VisualDirector
  constructor() {
    window.addEventListener('pagehide', this.flushTime)
    this.integrity.bindings = this.input.bindings
    this.combat.subscribe((e, h) => {
      this.sound.combat(e, this.combat.weapon, h)
      if (h && e === 'ON_ATTACK_HIT') this.view.shake = Math.min(0.24, 0.05 + h.damage * 0.0018)
    })
    this.ai.onEvent = (e, _serial, x) => {
      const pos = x?.struck
        ? x.center
        : (this.beast?.body.motion.position ?? this.titan.chest.motion.position)
      const distance = pos.distanceTo(this.player.position)
      this.sound.titan(
        e,
        x?.a.cue ?? '',
        this.beast && e === 'ON_ATTACK_IMPACT'
          ? this.beast.hazards.center
          : x?.struck
            ? pos
            : (this.titan.parts.find((part) => part.name === x?.choice.joint)?.motion.position ?? pos),
      )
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
    this.player.climb.limbs.onLand = (p) => {
      this.world.burst(p, false)
      this.sound.contact(p)
    }
    this.terrain.root.visible = false
    this.world.scene.add(
      this.combat.destruction.debris.root,
      this.terrain.root,
      this.titan.root,
      this.player.model.root,
    )
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = PCFShadowMap
    const resize = () => {
      this.visual?.apply()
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
    el('again').onclick = () => this.change('play', true, this.hunt.active, this.hunt.active)
    this.titan.showcase(true)
    this.visual = new VisualDirector(this)
    document.querySelector('dialog')!.addEventListener('close', () => {
      this.visual.apply()
      this.mission.persist()
    })
    this.player.model.root.visible = false
    this.view.intro()
    this.renderer.setAnimationLoop(this.frame)
  }
  change(mode: Mode, restart = false, mission = false, retry = false) {
    if (this.mode === 'play') this.flushTime()
    const retainTheme = this.mode === 'title' && mode === 'title' && this.sound.music?.key === 'menu'
    const loaded = performance.now()
    document.body.removeAttribute('data-cover')
    if (this.mode === 'title') this.guide.clearPreview()
    if (mode !== 'pause' && (restart || mode !== 'play')) this.guide.reset()
    this.mission.hide()
    if (mode === 'pause') this.hunt.pause()
    if (mode === 'play' && !restart) this.hunt.resume()
    if (mode === 'title' || restart) {
      this.visual.clear(!mission || this.mission.selected === stone)
      this.stage.reset()
      this.beast?.dispose()
      this.beast = undefined
      this.field?.dispose()
      this.field = undefined
      this.arena?.dispose()
      this.arena = undefined
      this.rig?.dispose()
      this.rig = undefined
      this.player.climb.detach()
      this.hunt.close()
      this.hunt.records.fighting = false
      this.hunt.boss = this.combat.damage.boss = mission ? this.mission.selected : stone
      this.sound.theme = this.hunt.boss.model
      el('bossName').textContent = this.hunt.boss.name
      this.view.threat = 0
    }
    if (mode === 'play') this.mission.persist()
    this.debug?.close()
    this.combat.menu = false
    document.body.classList.remove('selecting')
    el('arsenal').hidden = true
    if (mode === 'pause') this.combat.cancelCharge()
    this.mode = mode
    this.input.reset()
    this.accumulator = 0
    if (mode === 'title' || mode === 'dead' || restart) {
      if (restart)
        this.player.survival.difficulty = (el('difficulty') as HTMLSelectElement).value as Difficulty
      if (mode !== 'dead') this.combat.reset()
      this.combatFX.reset()
      this.fractureFX.update(0)
      this.ai.stop()
      this.effects.update(this.ai)
      if (!retainTheme) this.sound.reset()
    }
    if (mode === 'title') {
      this.mission.lesson = 0
      this.terrain.root.visible = false
      this.player.hook.reset()
      this.rope.update(0)
      this.titan.reset()
      this.titan.showcase(true)
      this.player.model.root.visible = false
      this.view.intro()
    }
    if (restart) {
      if (this.player.survival.difficulty === 'NOVICE') (el('assist') as HTMLInputElement).checked = true
      this.titan.showcase(false)
      this.world.reset()
      if (mission) {
        if (this.hunt.boss.body !== 'HUMANOID') {
          this.beast = new Creature(this.hunt, this.world.scene)
          this.beast.contact = this.footstep
        } else if (this.hunt.boss !== stone) {
          this.rig = new BossRig(this.combat.damage)
          this.field = new BossField(this.hunt, this.world.scene)
        }
        if (!this.beast) this.arena = new Battlefield(this)
      }
      this.titan.reset()
      this.player.reset()
      this.player.position.x *= this.titan.root.scale.x
      this.player.model.root.visible = true
      this.view.reset(this.player)
      const lesson = (el('training') as HTMLSelectElement).selectedIndex
      this.drills.start(lesson <= 8 ? lesson : 0, this.player, this.view)
      this.terrain.root.visible = !this.drills.active
      if (this.drills.active) for (const o of this.terrain.objects) o.mesh.layers.disable(0)
      else this.ai.reset()
      if (this.beast) {
        this.beast.spawn()
        this.player.model.root.position.copy(this.player.position)
        this.terrain.root.visible = false
        this.view.reset(this.player)
      }
      this.practice.start(Math.max(0, lesson - 8), this.view)
      if (mission) {
        prepare(this)
        this.combat.equip(this.mission.weapon)
        this.hunt.begin(retry)
        if (this.mission.lesson) this.mission.train()
      }
      this.combatHUD.update()
      this.rope.update(0)
    }
    this.view.reduced = (el('reduce') as HTMLInputElement).checked
    this.visual.apply()
    if (mode === 'title' || restart) {
      this.visual.mount()
      this.visual.load = performance.now() - loaded
    }
    this.combatFX.reduced = this.rope.reduced = this.view.reduced
    this.ai.automatic = !this.practice.lesson && !(this.hunt.active && this.mission.lesson)
    this.player.hook.allowSlow = (el('slow') as HTMLInputElement).checked && !this.view.reduced
    this.view.dynamic = Number((el('dynamic') as HTMLInputElement).value)
    this.sound.apply()
    if (mode === 'play') {
      if (this.drills.active) el('lesson').textContent = this.drills.label
      this.sound.play()
      this.input.lock(this.canvas)
    } else {
      document.exitPointerLock?.()
      if (mode === 'pause') this.sound.pause()
      else if (mode === 'title') this.sound.play()
      else this.sound.result(!!this.hunt.result)
    }
    this.hud.menu(mode, this.player)
    el('hunt').hidden = mode !== 'title'
    el('basecamp').hidden = mode !== 'title'
    if (mode === 'title') this.mission.workshop.home()
  }
  private footstep = (p: import('three').Vector3) => {
    this.world.burst(p)
    const distance = p.distanceTo(this.player.position)
    this.view.shake = 0.13 / (1 + distance * 0.05)
    this.sound.step(p, this.ai.pace * 3)
  }
  advance(dt: number) {
    if (this.mode !== 'play' || this.combat.menu) return
    if (this.practice.ready) {
      if (!this.input.jump) {
        this.input.consume()
        return
      }
      this.practice.ready = false
      this.input.jump = false
    }
    this.accumulator += dt
    while (this.accumulator + 1e-9 >= this.step) {
      this.accumulator -= this.step
      if (this.hunt.active && !this.hunt.fighting) {
        this.stage.step(this.step)
        if (this.hunt.state === 'RESULT_SCREEN') {
          this.mission.finish()
          break
        }
        continue
      }
      const clock = this.step * (this.debug?.speed ?? 1)
      if (this.drills.active) this.titan.update(clock, this.footstep)
      else {
        const at = performance.now()
        this.ai.step(clock, this.footstep)
        this.visual.ai += performance.now() - at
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
      this.practice.step(this.step)
      if (this.field) {
        this.field.step(this.step)
        this.player.hook.jammed = !!this.field.jam
        if (this.field.jam && !this.player.hook.connected) this.input.fire = false
        if (this.field.warning.includes('WARNING') || this.field.warning.includes('HEATING'))
          this.sound.alarm()
      }
      if (this.beast && this.player.hook.connected && this.input.reaching) this.input.grab = true
      const landing = this.beast?.hazards.impact
      this.beast?.step(this.step, this.input)
      if (this.beast?.ocean && this.player.field && this.player.field.oxygen < 25) this.sound.alarm()
      if (landing) {
        this.world.burst(this.ai.position)
        this.view.shake = 0.3
        this.sound.step(this.ai.position, 5)
      }
      this.combat.before(this.step, this.input)
      if (!this.mission.lesson && !this.practice.lesson && !this.drills.active && !this.debug?.visible)
        this.activeTime += this.step
      this.player.update(this.step, this.input, this.view.yaw)
      this.combat.after(this.step)
      this.visual.land?.step(this.step)
      this.combatFX.update(this.step)
      this.fractureFX.update(this.step)
      if (this.combat.action?.strike.technique === 'THUNDER_DIVE') this.view.threat = 10
      if (this.combat.recoil) this.view.shake = Math.max(0.035, this.view.shake)
      this.view.update(this.step, this.player, this.input)
      this.input.consume()
      this.world.update(this.step)
      if (this.hunt.active) {
        if (this.field) {
          const f = this.field
          this.hunt.tally.mastery = f.avoided * 0.4 + (f.cooled > 2 ? 0.5 : 0) + (f.exposed < 3 ? 0.7 : 0)
        }
        this.hunt.resolve(this.step)
        if (this.hunt.phase === this.hunt.boss.phases.length) this.field?.stop()
        if (this.mission.lesson) this.mission.check()
        if (this.hunt.state === 'GAME_OVER') {
          this.mission.finish()
          break
        }
        if (this.hunt.fighting) this.stage.battle()
      } else if (this.player.state === 'DEAD') {
        this.rope.update(0)
        if (this.drills.active) this.change('play', true)
        else this.change('dead')
        break
      }
    }
  }
  private frame = (time: number) => {
    const start = performance.now()
    this.visual.ai = 0
    const ms = time - this.last
    this.last = time
    const dt = Math.min(0.1, ms * 0.001)
    if (this.mode === 'title') {
      if (!document.body.hasAttribute('data-cover') && !el('menu').hidden) this.guide.preview()
      this.world.update(dt)
      this.titan.update(dt * 0.24)
      this.view.intro()
    } else if (this.mode === 'play' && !this.combat.menu) {
      const delta =
        dt *
        (this.hunt.active && !this.hunt.fighting
          ? 1
          : this.player.hook.slow > 0
            ? grapple.slow
            : !this.view.reduced && this.combat.destruction.slow > 0
              ? 0.48
              : 1)
      const stop = this.view.reduced ? 0 : Math.min(this.combat.freeze, delta)
      this.combat.freeze = Math.max(0, this.combat.freeze - delta)
      this.advance(delta - stop)
      this.rope.update(delta)
      if (this.mode === 'play') {
        this.hud.update(this.player, this.ai)
        this.integrity.update()
        this.hookHUD.update(this.player, this.view)
        this.combatHUD.update()
        const label = this.practice.label || this.drills.label
        if (el('lesson').dataset.raw !== label) {
          el('lesson').dataset.raw = label
          el('lesson').textContent = label
        }
        this.sound.tick()
        this.guide.tick()
        this.rig?.detail(this.view.camera)
        this.field?.draw()
        this.beast?.arena?.draw(this.view.camera, (el('quality') as HTMLSelectElement).value)
        this.arena?.update(
          this.hunt.fighting ? this.hunt.time : this.hunt.age,
          this.hunt.state === 'BOSS_INTRO' ? Math.min(1, this.hunt.age / 6) : 1 - this.titan.fall,
        )
        this.mission.update(dt)
      }
      this.debug?.update(ms)
    }
    this.visual.physics = performance.now() - start
    this.visual.draw(dt)
    this.renderer.render(this.world.scene, this.view.camera)
  }
}
