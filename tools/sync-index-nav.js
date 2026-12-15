#!/usr/bin/env node
// index.html（アプリ本体）の「年齢から探す」「条件から探す」「エリア特集」を、site-header.js・area-config.js の元データに合わせて書き換える。
//   node tools/sync-index-nav.js            … index.html をその場で書き換える
//   node tools/sync-index-nav.js --check    … 書き換えず、ずれていたら終了コード1（CI用）
//   node tools/sync-index-nav.js [index.html のパス] [--out 出力先]
// 書き換える場所は3つ:
//   1) ☰メニューの定義（ODK_NAV）… kind が age / cond / area のグループの items（age・cond は上位だけ＋「すべて見る」）
//   2) トップ下のリンク欄（seo-pref-list）… 「年齢から探す」「条件から探す」「エリア特集」の見出しの下の一覧（こちらは全項目）
//   3) アプリのエリア定義（ODK_AREAS）… area-config.js の clientAreas() と同じ内容にする（tools/sync-area-defs.js と同じ結果になる）
// エリアは、site-header.js の AREA_NAV（並び順・メニューの名前）と area-config.js の AREAS（名前・URL）が食い違っていたら、エラーで止まる。
'use strict';
const fs = require('fs');
const path = require('path');
const { AGE_HUB, AGE_NAV, COND_HUB, COND_GROUPS, COND_MENU, AREA_NAV } = require('./site-header.js');
const AC = require('./area-config.js');
const args = process.argv.slice(2);
const check = args.includes('--check');
const outIdx = args.indexOf('--out');
const outPath = outIdx >= 0 ? args[outIdx + 1] : null;
const INDEX = args.find((a, i) => a.endsWith('.html') && args[i - 1] !== '--out') || path.join(__dirname, '..', 'index.html');
const src = fs.readFileSync(INDEX, 'utf8');
let h = src;
const nav = items => '[' + items.map(([l, p]) => `["${l}", "${p}"]`).join(', ') + ']';
function must(re, what) { const m = h.match(re); if (!m) { console.error(`見つかりません: ${what}`); process.exit(2); } return m; }
// 0) エリアの元データのずれ（メニューの名前・URL と area-config.js の名前・URL）
{
  const want = new Map(AC.AREAS.map(a => [`${a.pref}/${a.slug}/`, a.name]));
  const have = new Map(AREA_NAV.map(([n, p]) => [p, n]));
  const bad = [];
  for (const [p, n] of want) { if (!have.has(p)) bad.push(`area-config.js にあるのに、site-header.js の AREA_NAV にありません: ${n}（${p}）`); else if (have.get(p) !== n) bad.push(`名前が違います: ${p} … AREA_NAV「${have.get(p)}」／ area-config.js「${n}」`); }
  for (const [p, n] of have) if (!want.has(p)) bad.push(`site-header.js の AREA_NAV にあるのに、area-config.js にありません: ${n}（${p}）`);
  if (bad.length) { bad.forEach(b => console.error(b)); process.exit(1); }
}
// 1) ODK_NAV
const ageItems = [AGE_HUB, ...AGE_NAV];
const condItems = [...COND_MENU, COND_HUB];
for (const [kind, items] of [['age', ageItems], ['cond', condItems], ['area', AREA_NAV]]) {
  const re = new RegExp(`("kind": "${kind}", "items": )\\[(?:\\[[^\\]]*\\](?:, )?)*\\]`);
  must(re, `ODK_NAV の ${kind} グループ`);
  h = h.replace(re, (_, a) => a + nav(items));
}
// 2) トップ下のリンク欄
const li = items => items.map(([l, p]) => `<li><a href="/odekake-navi/${p}">${l}</a></li>`).join('');
const seen = new Set();
const condAll = [COND_HUB, ...COND_GROUPS.flatMap(([, ls]) => ls)].filter(([, p]) => !seen.has(p) && seen.add(p));
for (const [title, items] of [['年齢から探す', ageItems], ['条件から探す', condAll], ['エリア特集', AREA_NAV]]) {
  const re = new RegExp(`(<h2 class="seo-intro-title">${title}</h2>\\s*<ul class="seo-pref-list[^"]*">)(.*?)(</ul>)`);
  must(re, `トップ下のリンク欄「${title}」`);
  h = h.replace(re, (_, a, __, c) => a + li(items) + c);
}
// 3) ODK_AREAS（アプリのエリア定義）
{
  const key = 'const ODK_AREAS=';
  const at = h.indexOf(key); if (at < 0) { console.error('見つかりません: ODK_AREAS'); process.exit(2); }
  const st = at + key.length; let depth = 0, inStr = false, esc = false, en = -1;
  for (let i = st; i < h.length; i++) { const ch = h[i]; if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; } if (ch === '"') inStr = true; else if (ch === '[') depth++; else if (ch === ']' && --depth === 0) { en = i + 1; break; } }
  if (en < 0) { console.error('ODK_AREAS の終わりが見つかりません'); process.exit(2); }
  h = h.slice(0, st) + JSON.stringify(AC.clientAreas()) + h.slice(en);
}
if (h === src) { console.log('index.html のメニューは、site-header.js と同じです。'); process.exit(0); }
if (check) { console.error('index.html のメニューが site-header.js とずれています。node tools/sync-index-nav.js で直せます。'); process.exit(1); }
fs.writeFileSync(outPath || INDEX, h);
console.log(`書き換えました: ${outPath || INDEX}`);
