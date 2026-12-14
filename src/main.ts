import './style.css'
import './hunt.css'
import './interface.css'
import { GameEngine } from './GameEngine'
const game = new GameEngine()
if (import.meta.env.DEV) {
  Object.assign(window, { game })
  if (game.hunt.records.lab) import('./GrowthLab').then((m) => m.installLab(game))
}
