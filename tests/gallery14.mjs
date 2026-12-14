import { existsSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'

const samples = JSON.parse(await readFile('.test/audio14/metrics.json', 'utf8'))
const has = (path) => existsSync('.test/' + path)
function shot(name, title) {
  const path = name + '.jpg'
  if (!has(path)) return ''
  return `<figure><figcaption>${title}</figcaption><a href="${path}"><img loading="lazy" src="${path}" alt="${title}"></a></figure>`
}
function player(id) {
  const path = 'audio14/' + id + '.wav'
  return has(path) ? '<audio controls preload="none" src="' + path + '"></audio>' : ''
}
const page = `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>TITAN CLIMBER · 음향과 화면</title>
<style>
*{box-sizing:border-box}body{margin:5vw auto;padding:0 4vw;max-width:1680px;background:#08131a;color:#f0f6f4;font:16px/1.6 system-ui,sans-serif}
h1{font-size:clamp(38px,7vw,105px);letter-spacing:-.05em;margin:0;line-height:1.12}h2{margin:2em 0 .6em;border-top:1px solid #30505b;padding-top:1em}
small,figcaption{font-weight:bold;color:#ffce83;letter-spacing:.08em}p{color:#b6ccce}
section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,450px),1fr));gap:20px}
figure{margin:0}img,audio{width:100%;display:block;margin-top:10px}img{cursor:zoom-in}audio{max-width:510px}article{padding-bottom:1em}
b{color:#8df5dc}summary{cursor:pointer;font-size:21px;margin:2em 0}
</style>
<small>FIELD ARCHIVE　 /　 PHASE 14</small><h1>TITAN CLIMBER</h1>
<p>타이틀 테마와 전투 중 믹서 출력을 Chrome에서 짧게 녹음했습니다. 이미지를 누르면 원본이 열립니다.</p>
${player('menu')}
<h2>첫 화면과 전투 정보</h2>
<section>${shot('stone/title', '13　/　타이틀')}${shot('ui14/title', '14　/　타이틀')}</section>
<section>${shot('stone/play-guardian', '13　/　등반')}${shot('after14/play-guardian', '14　/　등반')}</section>
<h2>임무 준비</h2><section>
${shot('ui14/hub', '사냥꾼 본부')}${shot('ui14/cards', '보스 선택')}${shot('ui14/prep', '출발 장비')}${shot('audio14/mixer', '오디오 믹서')}${shot('ui14/tab0', '강화')}${shot('ui14/tab1', '인벤토리')}${shot('ui14/tab2', '상점')}${shot('ui14/tab3', '제작소')}${shot('ui14/tab4', '스킬')}${shot('ui14/english-hud', '영어 HUD')}${shot('ui14/failed', '패배')}
</section>
<h2>전장 녹음</h2><p>포효와 후반 페이즈 전환을 테스트에서 유도했습니다. 수치는 녹음 구간의 정규화된 신호 크기입니다.</p>
<section>${samples.map(({ id, signal }, i) => `<article>${shot('audio14/' + id, '0' + (i + 1) + '　/　' + id.toUpperCase())}${player(id)}<p>PEAK <b>${signal.peak.toFixed(3)}</b>　 RMS <b>${signal.rms.toFixed(3)}</b></p></article>`).join('')}</section>
<details><summary>최종 결과와 엔딩 보기</summary><section>${shot('god-result', '최종 결과')}${shot('ending', '엔딩')}${shot('credits', '제작진')}</section></details>
<script>document.addEventListener('play',event=>{for(const player of document.querySelectorAll('audio'))if(player!==event.target)player.pause()},true)</script></html>`
await writeFile('.test/phase14.html', page)
