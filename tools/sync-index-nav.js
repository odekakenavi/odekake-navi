#!/usr/bin/env node
// index.html（アプリ本体）の「年齢から探す」「条件から探す」を、site-header.js の元データに合わせて書き換える。
//   node tools/sync-index-nav.js            … index.html をその場で書き換える
//   node tools/sync-index-nav.js --check    … 書き換えず、ずれていたら終了コード1（CI用）
//   node tools/sync-index-nav.js [index.html のパス] [--out 出力先]
// 書き換える場所は2つ:
//   1) ☰メニューの定義（ODK_NAV）… kind が age / cond のグループの items（メニューには上位だけ＋「すべて見る」）
//   2) トップ下のリンク欄（seo-pref-list）… 「年齢から探す」「条件から探す」の見出しの下の一覧（こちらは全項目）
'use strict';
const fs = require('fs');
const path = require('path');
const { AGE_HUB, AGE_NAV, COND_HUB, COND_GROUPS, COND_MENU } = require('./site-header.js');
const args = process.argv.slice(2);
const check = args.includes('--check');
const outIdx = args.indexOf('--out');
const outPath = outIdx >= 0 ? args[outIdx + 1] : null;
const INDEX = args.find((a, i) => a.endsWith('.html') && args[i - 1] !== '--out') || path.join(__dirname, '..', 'index.html');
const src = fs.readFileSync(INDEX, 'utf8');
let h = src;
const nav = items => '[' + items.map(([l, p]) => `["${l}", "${p}"]`).join(', ') + ']';
function must(re, what) { const m = h.match(re); if (!m) { console.error(`見つかりません: ${what}`); process.exit(2); } return m; }
// 1) ODK_NAV
const ageItems = [AGE_HUB, ...AGE_NAV];
const condItems = [...COND_MENU, COND_HUB];
for (const [kind, items] of [['age', ageItems], ['cond', condItems]]) {
  const re = new RegExp(`("kind": "${kind}", "items": )\\[(?:\\[[^\\]]*\\](?:, )?)*\\]`);
  must(re, `ODK_NAV の ${kind} グループ`);
  h = h.replace(re, (_, a) => a + nav(items));
}
// 2) トップ下のリンク欄
const li = items => items.map(([l, p]) => `<li><a href="/odekake-navi/${p}">${l}</a></li>`).join('');
const seen = new Set();
const condAll = [COND_HUB, ...COND_GROUPS.flatMap(([, ls]) => ls)].filter(([, p]) => !seen.has(p) && seen.add(p));
for (const [title, items] of [['年齢から探す', ageItems], ['条件から探す', condAll]]) {
  const re = new RegExp(`(<h2 class="seo-intro-title">${title}</h2>\\s*<ul class="seo-pref-list">)(.*?)(</ul>)`);
  must(re, `トップ下のリンク欄「${title}」`);
  h = h.replace(re, (_, a, __, c) => a + li(items) + c);
}
if (h === src) { console.log('index.html のメニューは、site-header.js と同じです。'); process.exit(0); }
if (check) { console.error('index.html のメニューが site-header.js とずれています。node tools/sync-index-nav.js で直せます。'); process.exit(1); }
fs.writeFileSync(outPath || INDEX, h);
console.log(`書き換えました: ${outPath || INDEX}`);
