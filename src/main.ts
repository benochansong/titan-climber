import './style.css'
import { GameEngine } from './GameEngine'
const game = new GameEngine()
if (import.meta.env.DEV) Object.assign(window, { game })
