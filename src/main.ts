import './style.css'
import './hunt.css'
import './interface.css'
import { GameEngine } from './GameEngine'
const status = document.getElementById('boot')!
const donationUrl = import.meta.env.VITE_ITCH_DONATE_URL?.trim()
if (donationUrl && /^https:\/\/[a-z0-9-]+\.itch\.io\/[a-z0-9-]+\/donate\/?$/i.test(donationUrl)) {
  const support = document.querySelector<HTMLAnchorElement>('#support')!
  support.href = donationUrl
  support.hidden = false
}
function unavailable() {
  status.hidden = false
  document.getElementById('bootText')!.textContent =
    '3D 화면을 시작할 수 없습니다. WebGL 2와 그래픽 가속을 확인하세요. · Check WebGL 2 and hardware acceleration.'
}
try {
  const game = new GameEngine()
  status.hidden = true
  game.canvas.addEventListener('webglcontextlost', () => {
    if (game.mode === 'play') game.change('pause')
    unavailable()
  })
  game.canvas.addEventListener('webglcontextrestored', () => {
    status.hidden = true
  })
  if (import.meta.env.DEV) {
    Object.assign(window, { game })
    if (game.hunt.records.lab) import('./GrowthLab').then((m) => m.installLab(game))
  }
} catch (error) {
  unavailable()
  console.error(error)
}
