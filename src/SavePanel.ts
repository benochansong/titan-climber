import type { GameEngine } from './GameEngine'
import { levelOf } from './Progression'

export function addSavePanel(game: GameEngine, pane: HTMLElement) {
  const db = game.hunt.records
  if (db.lab) return
  const area = document.createElement('section')
  area.id = 'saveTools'
  area.innerHTML =
    '<button id="saveExport">진행 기록 내보내기</button><button id="saveRestore">백업에서 복원</button><p role="status"></p>'
  const output = area.querySelector('p')!
  const choose = document.createElement('input')
  choose.type = 'file'
  choose.accept = '.json,application/json'
  choose.hidden = true
  area.append(choose)
  pane.append(area)
  const save = area.querySelector<HTMLButtonElement>('#saveExport')!
  const restore = area.querySelector<HTMLButtonElement>('#saveRestore')!
  const ready = () => {
    if (game.mode !== 'title') {
      output.textContent = '메인 메뉴에서만 기록을 관리할 수 있습니다.'
      return false
    }
    return true
  }
  save.onclick = () => {
    if (!ready()) return
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([db.backup()], { type: 'application/json' }))
    link.download = 'Titan-Climber-' + new Date().toISOString().slice(0, 10) + '.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 30000)
    output.textContent = '현재 세션의 진행 기록을 내보냈습니다.'
  }
  restore.onclick = () => {
    if (ready()) {
      choose.value = ''
      choose.click()
    }
  }
  choose.onchange = async () => {
    const file = choose.files?.[0]
    if (!file) return
    try {
      if (file.size > 5_000_000) throw Error()
      const text = await file.text()
      if (!ready()) return
      const ok = db.importBackup(text, (data) =>
        confirm(
          (document.documentElement.lang === 'en'
            ? 'Replace local progress and settings with this backup? The game will reload.'
            : '현재 진행 기록과 설정을 이 백업으로 덮어쓰고 게임을 다시 불러올까요?') +
            '\nLV ' +
            levelOf(data.wallet[3]).level +
            '  ·  ' +
            data.first.length +
            ' / 8  ·  ' +
            data.wallet[0] +
            ' CR',
        ),
      )
      if (ok) location.reload()
      else output.textContent = '복원을 취소했습니다.'
    } catch {
      output.textContent = '복원 실패 · 파일 형식, 저장 공간과 다른 창의 변경 사항을 확인하세요.'
    }
  }
}
