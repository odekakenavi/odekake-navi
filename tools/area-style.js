// エリア特集ページの見た目の部品（build-area-pages.js と build-feature-pages.js のテーマ特集ページが共通で使う）
//   見た目を変える時はここだけ直す。
'use strict';
const GENRE_EMOJI = [['動物', '🐼'], ['水族', '🐠'], ['遊園地', '🎡'], ['公園', '🌳'], ['室内', '🧸'], ['博物', '🔬'], ['果物', '🍓'], ['温泉', '♨️'], ['牧場', '🐮'], ['アスレチック', '🧗'], ['ものづくり', '🎨'], ['プール', '🏖️'], ['花', '🌸'], ['工場', '🏭'], ['雪', '⛄'], ['鉄道', '🚃'], ['城', '🏯']];
const genreEmoji = g => (GENRE_EMOJI.find(([k]) => String(g).includes(k)) || [0, '📍'])[1];
const AGE_ORDER = ['0-1歳', '2-3歳', '4-6歳', '低学年', '高学年'];
const ageText = ages => { const a = AGE_ORDER.filter(x => ages.includes(x)); return !a.length ? '' : a.length === 1 ? a[0] : `${a[0]}〜${a[a.length - 1]}`; };
const AREA_CSS = String.raw`
  .feat-jump{display:flex; flex-wrap:wrap; gap:8px; margin:0 0 14px;}
  .feat-jump a{border:1.5px solid var(--fc); background:var(--fb); color:var(--fx); border-radius:999px; padding:8px 14px; font-size:13px; font-weight:800; text-decoration:none;}
  .feat-frame{border:3px solid var(--fc); border-radius:18px; background:var(--fb); padding:16px 12px 6px; margin:26px 0; box-shadow:0 4px 14px var(--fs);}
  .feat-frame h2{font-size:17px; font-weight:800; color:var(--fx); margin:0 0 4px;}
  .feat-frame .feat-sub{font-size:12.5px; color:#4a443c; margin:0 0 10px; line-height:1.7;}
  .chip-list{list-style:none; margin:0; padding:0 0 10px; display:flex; flex-wrap:wrap; gap:8px;}
  .chip-list a{display:block; background:#fff; border:1.5px solid var(--fc); border-radius:10px; padding:8px 12px; text-decoration:none; color:#2B2620; font-size:13px; font-weight:700;}
  .chip-list small{display:block; font-weight:400; font-size:11.5px; color:#6b6258;}
  .feat-more{margin:0 0 10px;}
  .feat-more summary{cursor:pointer; font-size:13px; font-weight:700; color:var(--fx); padding:6px 2px 10px;}
  .fc-1{--fc:#3B82D6; --fb:#EAF3FF; --fs:rgba(59,130,214,.25); --fx:#1F5FA8;}
  .fc-2{--fc:#D6568A; --fb:#FDEEF4; --fs:rgba(214,86,138,.25); --fx:#A8386A;}
  .fc-3{--fc:#E08A1E; --fb:#FFF4E3; --fs:rgba(224,138,30,.25); --fx:#9A5A0A;}
  .fc-4{--fc:#2E9A4F; --fb:#EAF7EC; --fs:rgba(46,154,79,.25); --fx:#1F7038;}
  [hidden]{display:none !important;}
  .filter-bar{margin:22px 0 4px;}
  .filter-label{font-size:12.5px; font-weight:700; color:#6b6258; margin-bottom:6px;}
  .filter-chips{display:flex; flex-wrap:wrap; gap:8px;}
  .filter-chips button{font:inherit; font-size:13px; font-weight:700; border:1.5px solid #eadfca; background:#fff; color:#2B2620; border-radius:999px; padding:7px 14px; cursor:pointer;}
  .filter-chips button[aria-pressed="true"]{background:#3E8FB0; border-color:#3E8FB0; color:#fff;}
  .filter-count{font-size:13px; font-weight:700; color:#A34700; margin:8px 0 0;}
  .facility-list a .badges{display:flex; flex-wrap:wrap; gap:4px 6px; margin-top:6px;}
  .facility-list a .badge{font-size:11.5px; font-weight:700; color:#3d6b2a; background:#EAF3E0; border-radius:999px; padding:1px 10px;}
  .facility-list a .badge-genre{background:#E3F0FC; color:#1F5FA8;}
`;
const AREA_JS = `(function(){var bar=document.getElementById('filterBar');if(!bar)return;bar.hidden=false;
var items=[].slice.call(document.querySelectorAll('.city-block li[data-f]'));
var blocks=[].slice.call(document.querySelectorAll('.city-block'));
var btns=[].slice.call(bar.querySelectorAll('button[data-filter]'));
var cnt=document.getElementById('filterCount'),empty=document.getElementById('filterEmpty');
function apply(key){var shown=0;items.forEach(function(li){var ok=key==='all'||(' '+li.getAttribute('data-f')+' ').indexOf(' '+key+' ')>=0;li.hidden=!ok;if(ok)shown++;});
blocks.forEach(function(b){var n=b.querySelectorAll('li[data-f]:not([hidden])').length;b.hidden=!n;var c=b.querySelector('.cnt');if(c)c.textContent='（'+n+'件）';});
cnt.textContent=key==='all'?('全'+items.length+'件'):('該当 '+shown+'件（全'+items.length+'件中）');empty.hidden=shown>0;
btns.forEach(function(b){b.setAttribute('aria-pressed',b.getAttribute('data-filter')===key?'true':'false');});}
btns.forEach(function(b){b.addEventListener('click',function(){apply(b.getAttribute('data-filter'));});});apply('all');})();`;
const FRAME_CHIP_LIMIT = 12; // 枠に最初から並べる件数（残りは「ほか○件」を開くと見える）
module.exports = { genreEmoji, ageText, AREA_CSS, AREA_JS, FRAME_CHIP_LIMIT };
