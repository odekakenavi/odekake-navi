#!/usr/bin/env node
// index.html（アプリ本体）の「年齢から探す」「条件から探す」「エリア特集」を、site-header.js・area-config.js の元データに合わせる。
//   node tools/sync-index-nav.js            … ずれている場所だけ書き換える（どこを書き換えたか表示する）
//   node tools/sync-index-nav.js --check    … 書き換えず、ずれている場所を表示して、あれば終了コード1（CI用）
//   node tools/sync-index-nav.js [index.html のパス] [--out 出力先]
// 見る場所は3つ。いずれも「中身」で比べるので、空白や改行の書き方の違いだけでは、ずれとは見なさない。
//   1) ☰メニューの定義（ODK_NAV）… kind が age / cond / area のグループの items（age・cond は上位だけ＋「すべて見る」）
//   2) トップ下のリンク欄（seo-pref-list）… 「年齢から探す」「条件から探す」「エリア特集」の見出しの下の一覧（こちらは全項目）
//   3) アプリのエリア定義（ODK_AREAS）… area-config.js の clientAreas() と同じ内容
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
const diffs = [];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function must(re, what) { const m = h.match(re); if (!m) { console.error(`見つかりません: ${what}`); process.exit(2); } return m; }
// 文字列を考慮して、JSON配列の終わりを探す
function arrayEnd(text, start) {
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') inStr = true; else if (ch === '[') depth++; else if (ch === ']' && --depth === 0) return i + 1;
  }
  return -1;
}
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
const nav = items => '[' + items.map(([l, p]) => `["${l}", "${p}"]`).join(', ') + ']';
for (const [kind, items, label] of [['age', ageItems, '年齢'], ['cond', condItems, '条件'], ['area', AREA_NAV, 'エリア']]) {
  const re = new RegExp(`("kind": "${kind}", "items": )(\\[(?:\\[[^\\]]*\\](?:, )?)*\\])`);
  const m = must(re, `ODK_NAV の ${kind} グループ`);
  let cur = null; try { cur = JSON.parse(m[2]); } catch (e) { /* 読めなければ書き換える */ }
  if (!same(cur, items)) { diffs.push(`☰メニュー（${label}）`); h = h.replace(re, (_, a) => a + nav(items)); }
}
// 2) トップ下のリンク欄
const li = items => items.map(([l, p]) => `<li><a href="/odekake-navi/${p}">${l}</a></li>`).join('');
const seen = new Set();
const condAll = [COND_HUB, ...COND_GROUPS.flatMap(([, ls]) => ls)].filter(([, p]) => !seen.has(p) && seen.add(p));
for (const [title, items] of [['年齢から探す', ageItems], ['条件から探す', condAll], ['エリア特集', AREA_NAV]]) {
  const re = new RegExp(`(<h2 class="seo-intro-title">${title}</h2>\\s*<ul class="seo-pref-list[^"]*">)(.*?)(</ul>)`);
  const m = must(re, `トップ下のリンク欄「${title}」`);
  const cur = [...m[2].matchAll(/<a href="\/odekake-navi\/([^"]*)">([^<]*)<\/a>/g)].map(x => [x[2], x[1]]);
  if (!same(cur, items)) { diffs.push(`トップ下のリンク欄「${title}」`); h = h.replace(re, (_, a, __, c) => a + li(items) + c); }
}
// 3) ODK_AREAS（アプリのエリア定義）
{
  const key = 'const ODK_AREAS=';
  const at = h.indexOf(key); if (at < 0) { console.error('見つかりません: ODK_AREAS'); process.exit(2); }
  const st = at + key.length, en = arrayEnd(h, st);
  if (en < 0) { console.error('ODK_AREAS の終わりが見つかりません'); process.exit(2); }
  let cur = null; try { cur = JSON.parse(h.slice(st, en)); } catch (e) { /* 読めなければ書き換える */ }
  const want = AC.clientAreas();
  if (!same(cur, JSON.parse(JSON.stringify(want)))) {
    const names = new Map((cur || []).map(a => [a.slug, a]));
    const why = want.filter(a => !same(names.get(a.slug), a)).map(a => a.slug);
    const gone = [...names.keys()].filter(s => !want.some(a => a.slug === s));
    diffs.push(`エリア定義（ODK_AREAS）… 違うエリア: ${[...why, ...gone.map(g => g + '（index にだけある）')].join('、') || '並び順'}`);
    h = h.slice(0, st) + JSON.stringify(want) + h.slice(en);
  }
}
if (!diffs.length) { console.log('index.html のメニューは、site-header.js・area-config.js と同じです。'); process.exit(0); }
if (check) {
  console.error('index.html が元データ（site-header.js・area-config.js）とずれています。ずれている場所:');
  diffs.forEach(d => console.error('  - ' + d));
  console.error('直し方: node tools/sync-index-nav.js を実行して、index.html をコミットしてください。');
  process.exit(1);
}
fs.writeFileSync(outPath || INDEX, h);
console.log(`書き換えました: ${outPath || INDEX}`);
diffs.forEach(d => console.log('  - ' + d));
