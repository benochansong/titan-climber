import { readFile, writeFile } from 'node:fs/promises'
const get = async (id) => JSON.parse(await readFile('.test/' + id + '/stats.json', 'utf8'))
const before = await get('before'),
  after = await get('after')
const fmt = (m) =>
  m.fps.toFixed(1) +
  ' fps　/　p95 ' +
  m.p95.toFixed(1) +
  ' ms　/　' +
  m.calls +
  ' draws　/　' +
  m.tris.toLocaleString('en') +
  ' tris'
const shot = (dir, b, key) =>
  '<img loading="lazy" alt="' + b + ' ' + dir + '" src="' + dir + '/' + key + '-' + b + '.jpg">'
const box = (dir, m) =>
  '<article><p>' +
  (dir === 'before' ? 'PHASE 12' : 'PHASE 13') +
  '　' +
  fmt(m) +
  '</p>' +
  shot(dir, m.boss, 'HIGH') +
  shot(dir, m.boss, 'play') +
  '</article>'
const html = `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>TITAN CLIMBER · 13</title>
<style>*{box-sizing:border-box}body{margin:4vw;background:#0c1118;color:#e9edf4;font:15px/1.6 system-ui,sans-serif}h1{font-size:clamp(34px,5vw,76px);line-height:1;letter-spacing:-.04em;margin-bottom:24px}h2{color:#ffcb74;letter-spacing:.06em;text-transform:uppercase;font-size:26px;margin:2em 0 0}span,p{font-size:13px;color:#93b3c7}section{display:grid;grid-template-columns:1fr 1fr;gap:16px}img{width:100%;cursor:zoom-in;border-radius:4px}dialog{border:0;padding:0;background:#0c1118;max-width:98vw}dialog img{max-height:92vh;object-fit:contain;cursor:zoom-out;display:block}dialog::backdrop{background:#040a12e8}a{color:#92e7df;display:inline-block;margin:8px 16px 0 0} @media(max-width:960px){section{grid-template-columns:1fr}}</style>
<span>FIELD ARCHIVE　 /　 08 TITANS　 /　 1280 × 760</span><h1>TITAN CLIMBER</h1>
같은 보스의 등장과 전투 진입을 HIGH로 비교합니다. 이미지를 누르면 확대됩니다.
<p>Chrome 헤드리스에서 등장 중 36프레임을 측정했습니다. 등장 카메라를 바꾼 보스는 구도가 다릅니다. 실제 장시간 전투 성능과 차이가 있습니다.</p>
<nav>${before.map((m) => '<a href="#' + m.boss + '">' + m.boss.toUpperCase() + '</a>').join('')}</nav>
${before
  .map(
    (m, i) =>
      '<h2 id="' +
      m.boss +
      '">0' +
      (i + 1) +
      '　' +
      m.boss +
      '</h2><section>' +
      box('before', m) +
      box(
        'after',
        after.find((a) => a.quality === 'HIGH' && a.boss === m.boss),
      ) +
      '</section>',
  )
  .join('')}
<h2>장비와 전장 파괴</h2><section>${['tree12', 'divine13', 'break-2', 'break-4', 'swing', 'hunt-ascend', 'storm-breach', 'abyss-breach', 'god-breach', 'god-finish', 'god-escape', 'memory', 'ending', 'after/profile'].map((m) => '<img loading="lazy" alt="' + m + '" src="' + m + '.jpg">').join('')}</section>
<dialog><img alt="확대 화면"></dialog><script>const d=document.querySelector('dialog');d.onclick=()=>d.close();for(const img of document.querySelectorAll('section img'))img.onclick=()=>{d.firstChild.src=img.src;d.showModal()}</script></html>`
await writeFile('.test/compare.html', html)
