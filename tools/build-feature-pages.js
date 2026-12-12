#!/usr/bin/env node
/**
 * おでかけナビ 特集ページ生成ツール
 *   /purpose/<ジャンル>/（動物園・水族館・公園など）・/purpose/（目的から探す）・/free/・/rainy-day/・/baby/ を、
 *   data/spots.json から作る。見た目・構成は、これまでのアスレチック／無料／雨の日ページと同じ。
 *
 *   node tools/build-feature-pages.js --index index.html --spots data/spots.json --out _build_feature
 *
 * 方針:
 *   ・施設ページ（sitemap に載る＝URLが確定している施設）だけをリンクする。ファイルは書き換えない（--out に作るだけ）。
 *   ・「雨の日／無料／赤ちゃん向け」の判定は、build-static-pages.js の関連リンク判定と同じ基準（雨の日=雨レベル3以上、無料=入園・入館無料、
 *     赤ちゃん=対象年齢に0-1歳を含み高学年向けでない）。基準を変える時は両方を直すこと。
 *   ・GitHub Actions が公開の直前に自動で実行する（tools/refresh-static-pages.js 経由）。
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { main } = require('./build-static-pages.js');
const { SITE_HEADER_CSS, SITE_HEADER, AGE_NAV, COND_GROUPS } = require('./site-header.js'); // 共通ヘッダー（ロゴ・☰・×）

const SITE = 'https://odekakenavi.github.io/odekake-navi/';
const argv = process.argv.slice(2);
const outI = argv.indexOf('--out');
const OUT = path.resolve(outI >= 0 && argv[outI + 1] ? argv[outI + 1] : '_build_feature');

// 都道府県の並び（スラッグ→表示名）
const PREFS = [['tokyo', '東京都'], ['kanagawa', '神奈川県'], ['saitama', '埼玉県'], ['chiba', '千葉県'], ['ibaraki', '茨城県'], ['tochigi', '栃木県'], ['gunma', '群馬県'], ['yamanashi', '山梨県'], ['shizuoka', '静岡県'], ['fukushima', '福島県'], ['nagano', '長野県']];

// 目的別ページの設定（genre は deriveCategory の結果＝GENRES の名前）。順番が「目的から探す」の並び。
const PURPOSES = [
  { slug: 'zoo', genre: '動物園', icon: '🐼', label: '動物園', noun: '動物園', feature: 'zoo' }, // feature: 特徴つきページ（FEATURES）で作る
  { slug: 'aquarium', genre: '水族館', icon: '🐠', label: '水族館', noun: '水族館', feature: 'aquarium' },
  { slug: 'indoor', genre: '室内遊び場', icon: '🧸', label: '室内遊び場', noun: '室内遊び場', feature: 'indoor' },
  { slug: 'park', genre: '公園', icon: '🌳', label: '公園', noun: '公園', feature: 'park' },
  { slug: 'museum', genre: '博物館・科学館', icon: '🔬', label: '博物館・科学館', noun: '博物館・科学館', feature: 'museum' },
  { slug: 'amusement', genre: '遊園地・テーマパーク', icon: '🎡', label: '遊園地・テーマパーク', noun: '遊園地・テーマパーク', feature: 'amusement' },
  { slug: 'fruit-picking', genre: '果物狩り・収穫体験', icon: '🍓', label: '果物狩り・収穫体験', noun: '果物狩り・収穫体験', feature: 'fruit-picking' },
  { slug: 'onsen', genre: '温泉・スパ', icon: '♨️', label: '温泉・スパ', noun: '温泉・スパ', feature: 'onsen' },
  { slug: 'ranch', genre: '牧場', icon: '🐮', label: '牧場', noun: '牧場', feature: 'ranch' },
  { slug: 'athletic', genre: 'アスレチック・アウトドア', icon: '🌲', label: 'アスレチック・アウトドア', noun: 'アスレチック', feature: 'athletic' },
  { slug: 'craft', genre: 'ものづくり体験', icon: '🎨', label: 'ものづくり体験', noun: 'ものづくり体験', feature: 'craft' },
  { slug: 'pool', genre: 'プール・海', icon: '🏊', label: 'プール・海', noun: 'プール・海', feature: 'pool' },
  { slug: 'flower', genre: '花の名所', icon: '🌼', label: '花の名所', noun: '花の名所', feature: 'flower' },
  { slug: 'factory', genre: '工場見学', icon: '🏭', label: '工場見学', noun: '工場見学', feature: 'factory' },
  { slug: 'snow', genre: '雪遊び・スケート', icon: '⛄', label: '雪遊び・スケート', noun: '雪遊びスポット・スケート場', feature: 'snow' },
  { slug: 'other', genre: 'おでかけスポット', icon: '📍', label: 'その他のおでかけスポット', noun: 'おでかけスポット', feature: 'other' },
];
// 関連ページに並べる主要ジャンル（これまでのページと同じ9つ）
const RELATED_SLUGS = ['zoo', 'aquarium', 'indoor', 'park', 'museum', 'amusement', 'fruit-picking', 'onsen', 'ranch'];

// ------------------------------------------------------------------ 判定（build-static-pages.js と同じ基準）
const INDOOR_HINTS = ['水族館', '博物館', '科学館', 'ミュージアム', 'タワー', 'プラネタリウム', '屋内', 'ドーム', '美術館', '動物園（屋内', '防災館', 'アリーナ'];
const OUTDOOR_HINTS = ['公園', '牧場', 'サファリ', 'ハイキング', '登山', '海岸', 'ビーチ', 'キャンプ', '動物園', '植物園', '古墳', '城址', '展望', '湖', '滝', '高原'];
function deriveRainLevel(spot) {
  if (spot.rainLevel) return spot.rainLevel;
  const weather = spot.weather || [];
  const both = weather.includes('晴れ') && weather.includes('雨');
  const rainOnly = weather.includes('雨') && !weather.includes('晴れ');
  const text = (spot.name || '') + (spot.desc || '');
  if (both || rainOnly) return 4;
  const indoor = INDOOR_HINTS.some(h => text.includes(h));
  const outdoor = OUTDOOR_HINTS.some(h => text.includes(h));
  if (indoor && !outdoor) return 3;
  if (outdoor) return 1;
  return 2;
}
function parsePriceYen(price) {
  if (!price) return null;
  if ((price.includes('入園無料') || price.includes('入館無料')) || (price.includes('無料') && !/[0-9]/.test(price))) return 0;
  const m = price.match(/([0-9]{1,3}(?:,[0-9]{3})+|[0-9]{3,5})\s*円/);
  if (m) return parseInt(m[1].replace(/,/g, ''), 10);
  return null;
}
const isFree = s => parsePriceYen(s.price) === 0;
const isRainy = s => deriveRainLevel(s) >= 3;
const isBaby = s => { const a = s.ages || []; return a.includes('0-1歳') && !a.includes('高学年'); };

// ------------------------------------------------------------------ HTML部品
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ld = obj => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;
const CSS = `:root{--cream:#FBF7EF;--paper:#FFFDF8;--ink:#2B2620;--ink-soft:#6b6259;--sun:#3E8FB0;--coral:#E2603A;--green:#4F7942;--line:#E7DFCF;--yellow:#F4B740}
*{box-sizing:border-box}
body{margin:0;background:var(--cream);color:var(--ink);font-family:"Noto Sans JP",sans-serif;line-height:1.7;-webkit-font-smoothing:antialiased}
a{color:var(--sun);text-decoration:none}
a:hover{text-decoration:underline}
header.site-header{padding:14px 16px;border-bottom:1px solid var(--line);background:var(--paper)}
header.site-header a{font-weight:900;font-size:15px;color:var(--ink)}
.breadcrumb{font-size:12px;color:var(--ink-soft);padding:10px 16px 0;line-height:1.8}
.breadcrumb a{color:var(--sun)}
main{max-width:760px;margin:0 auto;padding:8px 16px 40px}
h1{font-family:"Zen Maru Gothic",sans-serif;font-size:22px;line-height:1.5;margin:14px 0 6px}
.lead{font-size:13.5px;color:var(--ink-soft);line-height:1.8;margin-bottom:18px}
.count-badge{display:inline-block;font-size:12px;font-weight:700;color:var(--coral);background:#FDEDE6;border-radius:999px;padding:3px 10px;margin-bottom:10px}
.disclaimer{font-size:11px;color:#8a6a3f;background:#FBF0DC;border-radius:8px;padding:8px 12px;margin:14px 0;line-height:1.7}
.quick-links{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 22px}
.quick-links a{border:1.5px solid var(--line);background:var(--paper);border-radius:999px;padding:7px 14px;font-size:12.5px;font-weight:700;color:var(--ink)}
.quick-links a:hover{border-color:var(--coral);color:var(--coral);text-decoration:none}
.region-section{margin:26px 0}
.region-section-title{font-family:"Zen Maru Gothic",sans-serif;font-size:16px;font-weight:700;margin:0 0 4px;display:flex;align-items:baseline;gap:8px}
.region-section-title a{color:var(--ink)}
.region-section-title .cnt{font-size:11.5px;font-weight:500;color:var(--ink-soft)}
.spot-list{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:7px}
.spot-list li{border:1px solid var(--line);background:var(--paper);border-radius:10px;padding:9px 12px}
.spot-list a{font-size:13.5px;font-weight:700;color:var(--ink)}
.spot-list .area{font-size:11px;color:var(--ink-soft);margin-top:2px}
.ward-grid{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 4px}
.ward-grid a{border:1.5px solid var(--line);background:var(--paper);border-radius:999px;padding:8px 14px;font-size:13px;font-weight:700;color:var(--ink)}
.ward-grid a:hover{border-color:var(--sun);color:var(--sun);text-decoration:none}
.ward-grid .cnt{color:var(--ink-soft);font-weight:500;font-size:11.5px}
.cta-box{margin:30px 0;padding:18px;border-radius:14px;background:linear-gradient(135deg,#FFF6EF 0%,#FCE3B8 100%);border:1px solid #F0D9AE;text-align:center}
.cta-box .t{font-weight:900;font-size:15px;margin-bottom:6px}
.cta-box .d{font-size:12.5px;color:var(--ink-soft);margin-bottom:12px}
.cta-box a.btn{display:inline-block;background:var(--coral);color:#fff;font-weight:800;padding:11px 24px;border-radius:999px;font-size:14px}
.cta-box a.btn:hover{text-decoration:none;opacity:.92}
.related{margin:24px 0}
.related-title{font-size:12.5px;font-weight:700;color:var(--ink-soft);margin-bottom:8px}
footer.site-footer{text-align:center;padding:20px 16px 30px;font-size:10.5px;color:var(--ink-soft);border-top:1px solid var(--line);line-height:1.8}
footer.site-footer a{color:var(--ink-soft)}`;

function breadcrumbLd(items) {
  return ld({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map((it, i) => Object.assign({ '@type': 'ListItem', position: i + 1, name: it[0] }, it[1] ? { item: it[1] } : {})) });
}
function head({ title, description, url }) {
  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:site_name" content="おでかけナビ">
<meta property="og:locale" content="ja_JP">
<meta property="og:image" content="${SITE}og-image.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${SITE}og-image.png">
<meta name="theme-color" content="#3E8FB0">
<link rel="manifest" href="${SITE}manifest.webmanifest">
<style>
${CSS}
${SITE_HEADER_CSS}
</style>
</head>
`;
}
const quickLinks = `<nav class="quick-links">
<a href="${SITE}purpose/">🎯 目的から探す</a>
<a href="${SITE}season/summer/">🌸 季節から探す</a>
<a href="${SITE}rainy-day/">☔ 雨の日特集</a>
<a href="${SITE}free/">💰 無料スポット</a>
<a href="${SITE}baby/">👶 赤ちゃん向け</a>
</nav>`;
const footer = `<footer class="site-footer">
料金・駐車場・混雑・所要時間・営業日はすべて目安です。訪問前に必ず公式サイトをご確認ください。<br>
データ出典・運営者情報・免責事項は<a href="${SITE}">おでかけナビ トップページ</a>の「よくある質問」「運営者について」でご確認いただけます。<br>
© おでかけナビ
</footer>`;
const cta = `<div class="cta-box">
<div class="t">🎯 まだ決まらない？「今日どこ行く？」</div>
<div class="d">気分を3問答えるだけで、おでかけナビが今日のイチオシをおすすめします</div>
<a class="btn" href="${SITE}">3問でおまかせ診断へ</a>
</div>`;

function regionSections(rows) {
  const byPref = new Map();
  rows.forEach(r => { if (!byPref.has(r.prefSlug)) byPref.set(r.prefSlug, []); byPref.get(r.prefSlug).push(r); });
  return PREFS.filter(([slug]) => byPref.has(slug)).map(([slug, name]) => {
    const list = byPref.get(slug).slice().sort((a, b) => (a.spot.name < b.spot.name ? -1 : a.spot.name > b.spot.name ? 1 : 0));
    return `<section class="region-section">
<h2 class="region-section-title">
<a href="${SITE}${slug}/">${name}</a>
<span class="cnt">${list.length}件</span>
</h2>
<ul class="spot-list">
${list.map(r => `<li>
<a href="${SITE}${r.slug}/">${esc(r.spot.name)}</a>
<div class="area">${esc(r.spot.area)}</div>
</li>`).join('\n')}
</ul>
</section>`;
  }).join('\n');
}
function relatedBlock(excludeSlug) {
  const links = [`<a href="${SITE}purpose/">目的から探す トップ</a>`].concat(PURPOSES.filter(p => RELATED_SLUGS.includes(p.slug) && p.slug !== excludeSlug)
    .map(p => `<a href="${SITE}purpose/${p.slug}/">${p.icon} ${p.label}特集</a>`));
  return `<div class="related">
<div class="related-title">🎯 関連ページ</div>
<div class="quick-links">
${links.join('\n')}
</div>
</div>`;
}

// 特集ページ1枚（施設の一覧型）
function listPage({ path: pagePath, title, description, h1, lead, crumbs, rows, excludeRelated }) {
  const url = SITE + pagePath;
  const itemLd = ld({ '@context': 'https://schema.org', '@type': 'ItemList', name: h1.replace(/^\S+\s/, ''), numberOfItems: rows.length,
    itemListElement: rows.slice().sort((a, b) => (a.spot.name < b.spot.name ? -1 : 1)).map((r, i) => ({ '@type': 'ListItem', position: i + 1, name: r.spot.name, url: SITE + r.slug + '/' })) });
  const crumbHtml = crumbs.map((c, i) => (i < crumbs.length - 1 ? `<a href="${c[1]}">${esc(c[0])}</a>` : esc(c[0]))).join(' ／ ');
  return head({ title, description, url }) + `<body>
${SITE_HEADER}
<nav class="breadcrumb">
${crumbHtml}</nav>
${breadcrumbLd(crumbs.map((c, i) => [c[0], i < crumbs.length - 1 ? c[1] : undefined]))}
<main>
<span class="count-badge">登録スポット数：${rows.length}件</span>
<h1>${esc(h1)}</h1>
<p class="lead">${esc(lead)}</p>
${quickLinks}
${regionSections(rows)}
${cta}
${relatedBlock(excludeRelated)}
${itemLd}
${footer}
</main>
<script src="/odekake-navi/site-ui.js" defer></script>
</body>
</html>
`;
}

// ------------------------------------------------------------------ 検索テーマ特集（地域×悩みの5ページ）
// /purpose/<slug>/ に作る。施設データ（spots.json）にある項目だけを表示し、無い項目は出さない（推測で補わない）。
// 「車で1時間」の所要時間は、アプリ（index.html）の deriveCarMinutes をそのまま読み込んで計算する（アプリと同じ結果になる）。
const THEME_CSS = `.spot-meta{font-size:11.5px;color:var(--ink-soft);margin-top:3px;line-height:1.7}
.spot-why{font-size:12px;color:var(--ink);margin-top:4px;line-height:1.7}
.spot-tag{display:inline-block;font-size:10.5px;font-weight:700;color:var(--green);background:#EAF3E6;border-radius:999px;padding:1px 8px;margin-right:6px}
.intro h2{font-family:"Zen Maru Gothic",sans-serif;font-size:15px;margin:18px 0 6px}
.intro p{font-size:13px;line-height:1.8;margin:0 0 6px}
.group-note{font-size:12px;color:var(--ink-soft);margin:2px 0 6px}`;
const fmtMin = m => (m < 60 ? `${m}分` : (m % 60 === 0 ? `${m / 60}時間` : `${Math.floor(m / 60)}時間${m % 60}分`));
const stayText = s => { const t = s.stayTime; return (t && typeof t.minMinutes === 'number' && typeof t.maxMinutes === 'number') ? `滞在の目安 ${fmtMin(t.minMinutes)}〜${fmtMin(t.maxMinutes)}` : null; };
const parkText = s => ({ yes: '駐車場あり', no: '駐車場なし', ask: '駐車場は要問い合わせ' })[s.parking] || null;
const agesText = s => (s.ages && s.ages.length ? `対象年齢 ${s.ages.join('・')}` : null);
const priceText = s => (s.price ? `料金 ${s.price.length > 46 ? s.price.slice(0, 46) + '…' : s.price}` : null);
const accessText = s => (s.access ? `アクセス ${s.access}` : null);
const babyText = s => (s.baby ? `赤ちゃん連れ ${s.baby.length > 70 ? s.baby.slice(0, 70) + '…' : s.baby}` : null);
const hotBasis = c => (c.basis || []).filter(t => !/方針|評価外|可能性|屋外中心|足湯|温泉|寒/.test(t));
const coldBasis = c => (c.basis || []).filter(t => !/暑|日陰|日よけ|冷房|夏季|夏は|涼し/.test(t));
const nameCmp = (a, b) => (a.row.spot.name < b.row.spot.name ? -1 : a.row.spot.name > b.row.spot.name ? 1 : 0);
const isYokohamaRow = r => /^yokohama/.test(r.slug.split('/')[1] || '');

// アプリ（index.html）の「家からの所要時間」と同じ計算を取り出す。取り出せなければ null（④のページは作らない）
function loadCarMinutes() {
  try {
    const ii = argv.indexOf('--index');
    const cands = [ii >= 0 ? argv[ii + 1] : null, path.resolve(__dirname, '..', 'index.html'), path.resolve('index.html'), path.resolve('_public', 'index.html')].filter(Boolean);
    const f = cands.find(p => fs.existsSync(p));
    if (!f) return null;
    const h = fs.readFileSync(f, 'utf8');
    const a = h.indexOf('function haversineKm'), aEnd = h.indexOf('function formatDistance', a);
    const b = h.indexOf('const AQUA_KMH='), bEnd = h.indexOf('let TRANSIT_TABLE=null', b);
    if (a < 0 || aEnd < 0 || b < 0 || bEnd < 0) return null;
    const vm = require('vm');
    const ctx = { state: { homeLoc: { lat: 35.4658, lng: 139.6216 } }, Math }; // 横浜駅（アプリの出発地候補と同じ座標）
    vm.createContext(ctx);
    vm.runInContext(h.slice(a, aEnd) + '\n' + h.slice(b, bEnd) + '\nthis.__car = function (s) { return deriveCarMinutes(s, haversineKm(state.homeLoc.lat, state.homeLoc.lng, s.lat, s.lng)); };', ctx);
    return ctx.__car;
  } catch (e) { return null; }
}

// テーマ特集ページ1枚。groups: [{ id, title, note, items: [{ row, why, tag, meta: [..] }] }]
// 見た目はエリア特集ページ（build-area-pages.js）と同じ部品（area-style.js・地域ページのCSS）を使う。
const AS = require('./area-style.js');
const SB = require('./build-static-pages.js');
const THEME_EXTRA_CSS = String.raw`
  .theme-intro h2{font-size:16px; font-weight:400; border-left:4px solid #F4B740; padding-left:8px; margin:26px 0 8px;}
  .theme-intro p{font-size:13.5px; line-height:1.8; color:#4a443c; margin:0 0 8px;}
  .theme-note{font-size:12px; line-height:1.7; color:#6b6258; background:#fff; border:1px dashed #eadfca; border-radius:10px; padding:8px 12px; margin:8px 0;}
  .group-note{font-size:12.5px; color:#6b6258; margin:-4px 0 10px;}
  .facility-list a .fa-why{display:block; font-weight:400; font-size:12.5px; color:#2B2620; margin-top:6px; line-height:1.7;}
  .facility-list a .fa-meta{display:block; font-weight:400; font-size:11.5px; color:#6b6258; margin-top:4px; line-height:1.7;}
  .facility-list a .badge-tag{background:#FDEEF4; color:#A8386A;}
  .theme-related{margin:26px 0 0;}
  .theme-related .related-title{font-size:15px; font-weight:700; margin:0 0 8px;}
  .theme-related .quick-links{display:flex; flex-wrap:wrap; gap:6px;}
  .theme-related .quick-links a{display:inline-block; padding:7px 12px; border-radius:999px; border:1.5px solid #eadfca; background:#fff; color:#2B2620; font-size:12px; font-weight:600; text-decoration:none;}
`;
function themePage({ path: pagePath, title, description, h1, lead, intro, notes, crumbs, groups, relatedHtml }) {
  const { esc: E, BASE: B } = SB;
  const url = SITE + pagePath;
  const all = groups.flatMap(g => g.items);
  const total = all.length;
  const ld1 = SB.breadcrumbLd(crumbs.map((c, i) => [c[0], i < crumbs.length - 1 ? c[1] : undefined]).filter(c => c[0]).map(c => (c[1] ? [c[0], c[1]] : [c[0]])));
  const ld2 = SB.itemListLd(h1.replace(/^\S+\s/, ''), all.map(it => [it.row.spot.name, SITE + it.row.slug + '/']));
  // 条件でしぼる（ジャンル上位3つ＋駐車場あり。データにある項目だけ）
  const gc = new Map(); all.forEach(it => { const g = it.row.spot.genre; if (g) gc.set(g, (gc.get(g) || 0) + 1); });
  const topGenres = [...gc.entries()].filter(([g, c]) => g !== 'おでかけスポット' && c >= 3 && c < total).sort((a, b) => (b[1] - a[1]) || (a[0] < b[0] ? -1 : 1)).slice(0, 3);
  const chipDefs = topGenres.map(([g], i) => ({ k: 'gen' + i, chip: `${AS.genreEmoji(g)} ${g}`, test: sp => sp.genre === g }));
  const pk = all.filter(it => it.row.spot.parking === 'yes').length;
  if (pk > 0 && pk < total) chipDefs.push({ k: 'parking', chip: '🚗 駐車場あり', test: sp => sp.parking === 'yes' });
  const keysOf = sp => chipDefs.filter(f => f.test(sp)).map(f => f.k).join(' ');
  const filterHtml = chipDefs.length ? `<div class="filter-bar" id="filterBar" hidden><div class="filter-label">条件でしぼる（データに記載のある内容をもとに分けています）</div><div class="filter-chips"><button type="button" data-filter="all" aria-pressed="true">すべて</button>${chipDefs.map(f => `<button type="button" data-filter="${f.k}" aria-pressed="false">${f.chip}</button>`).join('')}</div><p class="filter-count" id="filterCount" aria-live="polite"></p><p class="filter-count" id="filterEmpty" hidden>この条件に合う施設は今のところありません。</p></div>\n` : '';
  const jump = groups.length > 1 ? `<div class="feat-jump">${groups.map((g, i) => `<a class="fc-${(i % 4) + 1}" href="#${g.id}">${E(g.title)}（${g.items.length}）</a>`).join('')}</div>\n` : '';
  const li = it => { const s = it.row.spot;
    const badges = `${s.genre ? `<span class="badge badge-genre">${AS.genreEmoji(s.genre)} ${E(s.genre)}</span>` : ''}${it.tag ? `<span class="badge badge-tag">${E(it.tag)}</span>` : ''}${(s.ages || []).length ? `<span class="badge">👶 ${E(AS.ageText(s.ages))}</span>` : ''}${s.parking === 'yes' ? '<span class="badge">🚗 駐車場あり</span>' : ''}`;
    const meta = it.meta.filter(Boolean);
    return `<li data-f="${keysOf(s)}"><a href="${B}${it.row.slug}/">${E(s.name)}<span class="fa-area">${E((it.areaPrefix || '') + s.area)}</span><span class="badges">${badges}</span>${it.why ? `<span class="fa-why">${E(it.why)}</span>` : ''}${meta.length ? `<span class="fa-meta">${meta.map(E).join('／')}</span>` : ''}</a></li>`; };
  const blocks = groups.map(g => `<div class="city-block" id="${g.id}"><h2 class="section-title">📍 ${E(g.title)}<span class="cnt">（${g.items.length}件）</span></h2>${g.note ? `<p class="group-note">${E(g.note)}</p>` : ''}<ul class="facility-list">${g.items.map(li).join('')}</ul></div>\n`).join('');
  const introHtml = `<div class="theme-intro">${intro.map(x => `<h2>${E(x.h)}</h2><p>${x.html}</p>`).join('')}</div>\n`;
  const crumbHtml = crumbs.map((c, i) => (i < crumbs.length - 1 ? `<a href="${c[1]}">${E(c[0])}</a>` : E(c[0]))).join(' ／ ');
  let h = SB.head(title, description, url, [ld1, ld2], SB.CSS_REGION + AS.AREA_CSS + THEME_EXTRA_CSS, true);
  h += `<nav class="breadcrumb">${crumbHtml}</nav>\n<h1>${E(h1)}</h1>\n<div class="count-badge">登録スポット数：${total}件</div>\n<p class="intro">${E(lead)}</p>\n`;
  h += notes.map(n => `<div class="theme-note">${E(n)}</div>\n`).join('');
  h += jump + filterHtml + blocks + introHtml;
  h += `<div class="theme-related">${relatedHtml.replace(/<div class="related">/g, '<div class="theme-related-box">')}</div>\n`;
  h += `<a class="cta" href="${B}">🧭 おでかけナビで検索・絞り込みして探す</a>\n</div>\n` + (filterHtml ? `<script>${AS.AREA_JS}</script>\n` : '') + SB.FOOTER;
  return h;
}

// ------------------------------------------------------------------ 特徴つき目的別ページ（動物園など）
// PURPOSES の feature に名前を入れたジャンルは、普通の一覧ではなく、下の FEATURES の定義でこのページを作る。
//   ・一番上に、トップページで使っているカテゴリー画像（img/cat-<catImg>.webp）を置く
//   ・色付きの強調枠（frames）… 施設データにある項目だけで判定する（推測で補わない）
//   ・地域ナビ・条件の絞り込み・地域別の一覧
// 新しいジャンルに広げるときは、PURPOSES に feature を足し、FEATURES に同じ名前の定義を足すだけ。
// 施設データ（spots.json）にある項目だけで判定する共通の条件。データにないことは推測しない。
const num = v => (typeof v === 'number' ? v : null);
const kw = (...words) => { const re = new RegExp(words.join('|')); return s => re.test((s.desc || '') + (s.tip || '')); };
const P = {
  rain: s => (s.weather || []).includes('雨'),
  age01: s => (s.ages || []).includes('0-1歳'),
  stroller: s => !!s.strollerRental,
  babystroller: s => (s.ages || []).includes('0-1歳') && !!s.strollerRental,
  strollerok: s => s.strollerOk === 'ok',
  bento: s => (s.food || {}).bento === 'ok',
  parking: s => s.parking === 'yes',
  nursing: s => (s.babyFacility || {}).nursingRoom === 'yes',
  babynursing: s => (s.ages || []).includes('0-1歳') && (s.babyFacility || {}).nursingRoom === 'yes',
  free: s => num((s.familyPrice || {}).yen) === 0,
  cheap: s => { const y = num((s.familyPrice || {}).yen); return y !== null && y <= 3000; },
  short: s => { const m = num((s.stayTime || {}).maxMinutes); return m !== null && m <= 90; },
  fullday: s => (s.duration || []).includes('1日'),
  station: s => { const w = num(s.walkMinutesEst); return w !== null && w <= 5; },
  booking: s => !!s.bookingLinks && Object.keys(s.bookingLinks).length > 0,
  ridelimits: s => Array.isArray(s.rideLimits) && s.rideLimits.length > 0,
  diaper: s => (s.babyFacility || {}).diaperChange === 'yes',
};
// 枠の定義: [キー, 絵文字, 見出し, 説明, 判定, カードのバッジ]（バッジが null なら出さない）
const FR = (k, e, t, sub, test, badge) => ({ k, jump: `${e} ${t}`, title: `${e} ${t}`, sub, test, badge: badge === undefined ? `${e} ${t}` : badge });
const PRICE_NOTE = '料金は変わることがあります。お出かけ前に公式サイトで確認してください。';
// 絞り込みボタンのラベル（キー → ラベル）。ジャンルごとの chips には、ここのキーか、枠のキーを並べる。
const CHIP_LABEL = { rain: '🌧️ 雨の日OK', age01: '👶 0〜1歳から', stroller: '🍼 ベビーカー貸出', strollerok: '🚼 ベビーカーOK', bento: '🍙 お弁当OK', parking: '🚗 駐車場あり', nursing: '🍼 授乳室あり', diaper: '🚼 おむつ替えあり', free: '🆓 家族の目安0円', cheap: '💴 家族3,000円以内', short: '⏱️ 1.5時間以内', fullday: '☀️ 1日遊べる', station: '🚉 駅から徒歩5分', booking: '🎟️ 予約リンクあり', ridelimits: '📏 身長・年齢制限あり' };
const FEATURES = {
  zoo: { catImg: 'zoo', subtitle: '子連れで行きたい関東・近県の動物園まとめ',
    frames: [
      FR('rain', '🌧️', '雨の日でも楽しめる', 'おでかけナビの天気の目安に「雨」も入っている動物園です。雨具の準備や園内の様子は、お出かけ前に公式サイトで確認してください。', P.rain, '🌧️ 雨の日OK'),
      FR('babystroller', '👶', '0〜1歳＋ベビーカー貸出', '対象年齢が0〜1歳からで、ベビーカーの貸出があると確認できた動物園です。', P.babystroller, null),
      FR('bento', '🍙', 'お弁当OK', 'お弁当を食べられると確認できた動物園です。', P.bento),
      FR('touch', '🐰', 'ふれあい・えさやり', '説明に、ふれあいやえさやりが出てくる動物園です。', kw('ふれあい', 'えさ', 'エサ', '餌'), '🐰 ふれあい'),
    ], chips: ['rain', 'age01', 'stroller', 'bento', 'touch', 'parking'] },
  aquarium: { catImg: 'aquarium', subtitle: '子連れで行きたい関東・近県の水族館まとめ',
    frames: [
      FR('show', '🐬', 'ショー・ふれあい', '説明に、ショーやふれあいが出てくる水族館です。', kw('ショー', 'ふれあい', 'タッチ', 'えさ', '餌')),
      FR('station', '🚉', '駅から徒歩5分以内', '駅からの徒歩が約5分以内（目安）の水族館です。', P.station),
      FR('babystroller', '👶', '0〜1歳＋ベビーカー貸出', '対象年齢が0〜1歳からで、ベビーカーの貸出があると確認できた水族館です。', P.babystroller, null),
      FR('bento', '🍙', 'お弁当OK', 'お弁当を食べられると確認できた水族館です。', P.bento),
    ], chips: ['rain', 'age01', 'stroller', 'bento', 'show', 'station', 'parking'] },
  indoor: { catImg: 'indoor_playground', subtitle: '子連れで行きたい関東・近県の室内遊び場まとめ',
    frames: [
      FR('babynursing', '👶', '0〜1歳＋授乳室あり', '対象年齢が0〜1歳からで、授乳室があると確認できた室内遊び場です。', P.babynursing, null),
      FR('station', '🚉', '駅から徒歩5分以内', '駅からの徒歩が約5分以内（目安）の室内遊び場です。', P.station),
      FR('ball', '🤸', 'ボール・トランポリン・ネット', '説明に、ボールプール・トランポリン・ネット遊具などが出てくる室内遊び場です。', kw('ボール', 'トランポリン', 'ネット')),
      FR('cheap', '💴', '家族3,000円以内', '家族で行く場合の目安が3,000円以内の室内遊び場です。' + PRICE_NOTE, P.cheap, null),
    ], chips: ['age01', 'nursing', 'station', 'ball', 'cheap', 'parking'] },
  park: { catImg: 'park', subtitle: '子連れで行きたい関東・近県の公園まとめ',
    frames: [
      FR('water', '💦', '水遊び・じゃぶじゃぶ池', '説明に、水遊びやじゃぶじゃぶ池が出てくる公園です（実施の有無や期間は公式サイトで確認してください）。', kw('水遊び', 'じゃぶじゃぶ'), '💦 水遊び'),
      FR('train', '🚃', '電車・SLが見られる', '説明に、電車やSLなどが出てくる公園です。', kw('電車', 'ＳＬ', 'SL', '新幹線'), '🚃 電車'),
      FR('strollerok', '🚼', 'ベビーカーで回りやすい', 'ベビーカーで回れると確認できた公園です。', P.strollerok, null),
      FR('bento', '🍙', 'お弁当OK', 'お弁当を食べられると確認できた公園です。', P.bento),
    ], chips: ['water', 'train', 'strollerok', 'age01', 'bento', 'parking'] },
  museum: { catImg: 'museum', subtitle: '子連れで行きたい関東・近県の博物館・科学館まとめ',
    frames: [
      FR('planet', '🌌', 'プラネタリウム', '説明に、プラネタリウムがあると書かれている施設です。', kw('プラネタリウム')),
      FR('exp', '🔬', '体験・ワークショップ', '説明に、体験コーナーやワークショップが出てくる施設です。', kw('ワークショップ', '体験')),
      FR('free', '🆓', '家族の目安0円', '家族で行く場合の目安が0円の施設です。' + PRICE_NOTE, P.free, null),
      FR('station', '🚉', '駅から徒歩5分以内', '駅からの徒歩が約5分以内（目安）の施設です。', P.station),
    ], chips: ['rain', 'planet', 'exp', 'free', 'station', 'nursing', 'parking'] },
  amusement: { catImg: 'amusement_park', subtitle: '子連れで行きたい関東・近県の遊園地・テーマパークまとめ',
    frames: [
      FR('rides', '🎡', '乗り物・アトラクション', '説明に、観覧車やメリーゴーランドなどの乗り物・アトラクションが出てくる施設です。', kw('アトラクション', '乗り物', '観覧車', 'メリーゴーランド', 'ジェットコースター'), '🎡 乗り物'),
      FR('ridelimits', '📏', '身長・年齢制限の情報あり', '乗り物の身長・年齢制限の情報を載せている施設です。当日の運行や制限は公式サイトで確認してください。', P.ridelimits, null),
      FR('nursing', '🍼', '授乳室・おむつ替えあり', '授乳室があると確認できた施設です。', P.nursing, null),
      FR('water', '💦', '水遊び・プール', '説明に、プールや水遊びが出てくる施設です。', kw('プール', '水遊び'), '💦 水遊び'),
    ], chips: ['rain', 'rides', 'ridelimits', 'nursing', 'fullday', 'stroller', 'parking'] },
  'fruit-picking': { catImg: 'fruit_picking', subtitle: '子連れで行きたい関東・近県の果物狩り・収穫体験まとめ',
    frames: [
      FR('strawberry', '🍓', 'いちご狩り', '説明に、いちごが出てくる施設です。', kw('いちご', 'イチゴ', '苺')),
      FR('grape', '🍇', 'ぶどう狩り', '説明に、ぶどうが出てくる施設です。', kw('ぶどう', 'ブドウ', '葡萄')),
      FR('citrus', '🍊', 'みかん・りんごなど', '説明に、みかん・りんご・かきなどが出てくる施設です。', kw('みかん', 'ミカン', 'りんご', 'リンゴ', '柿')),
      FR('berry', '🫐', 'ブルーベリー・さくらんぼ・桃', '説明に、ブルーベリー・さくらんぼ・桃が出てくる施設です。', kw('ブルーベリー', 'さくらんぼ', 'サクランボ', '桃')),
    ], chips: ['strawberry', 'grape', 'citrus', 'berry', 'booking', 'short', 'parking'] },
  onsen: { catImg: 'onsen', subtitle: '子連れで行きたい関東・近県の温泉・スパまとめ',
    frames: [
      FR('ganban', '🔥', '岩盤浴あり', '説明に、岩盤浴が出てくる施設です。', kw('岩盤浴')),
      FR('private', '🚪', '貸切・個室', '説明に、貸切風呂や個室が出てくる施設です。', kw('貸切', '個室', '家族風呂')),
      FR('fullday', '☀️', '1日のんびり', '滞在の目安が1日の施設です。', P.fullday, null),
      FR('spapool', '🏊', 'プールあり', '説明に、プールが出てくる施設です。', kw('プール'), '🏊 プール'),
    ], chips: ['ganban', 'private', 'fullday', 'spapool', 'booking', 'parking'] },
  ranch: { catImg: 'ranch', subtitle: '子連れで行きたい関東・近県の牧場まとめ',
    frames: [
      FR('touch', '🐮', 'ふれあい・乳搾り', '説明に、ふれあいや乳搾りが出てくる牧場です。', kw('ふれあい', '乳搾り', 'えさ', '餌')),
      FR('sweets', '🍦', 'ソフトクリーム・バター作り', '説明に、ソフトクリームやバター作りなどが出てくる牧場です。', kw('ソフトクリーム', 'バター', 'アイス', 'チーズ')),
      FR('free', '🆓', '家族の目安0円', '家族で行く場合の目安が0円の牧場です。体験は別料金のことがあります。' + PRICE_NOTE, P.free, null),
      FR('age01', '👶', '0〜1歳から', '対象年齢が0〜1歳からの牧場です。', P.age01, null),
    ], chips: ['touch', 'sweets', 'free', 'age01', 'bento', 'parking'] },
  athletic: { catImg: 'athletic', subtitle: '子連れで行きたい関東・近県のアスレチック・アウトドアまとめ',
    frames: [
      FR('bbq', '🍖', 'バーベキュー・キャンプ', '説明に、バーベキューやキャンプが出てくる施設です。', kw('バーベキュー', 'BBQ', 'キャンプ')),
      FR('ridelimits', '📏', '身長・年齢制限の情報あり', '遊具やコースの身長・年齢制限の情報を載せている施設です。当日の制限は公式サイトで確認してください。', P.ridelimits, null),
      FR('booking', '🎟️', '予約リンクあり', '予約ページのリンクを載せている施設です。', P.booking, null),
    ], chips: ['bbq', 'ridelimits', 'booking', 'bento', 'parking'] },
  craft: { catImg: 'experience', subtitle: '子連れで行きたい関東・近県のものづくり体験まとめ',
    frames: [
      FR('pottery', '🏺', '陶芸', '説明に、陶芸が出てくる施設です。', kw('陶芸', 'ろくろ')),
      FR('booking', '🎟️', '予約リンクあり', '予約ページのリンクを載せている施設です。', P.booking, null),
      FR('station', '🚉', '駅から徒歩5分以内', '駅からの徒歩が約5分以内（目安）の施設です。', P.station),
      FR('short', '⏱️', '1.5時間以内で楽しめる', '滞在の目安が1.5時間以内の施設です。', P.short, null),
    ], chips: ['pottery', 'booking', 'station', 'short', 'free', 'parking'] },
  pool: { catImg: 'pool', subtitle: '子連れで行きたい関東・近県のプール・海まとめ',
    frames: [
      FR('slider', '🛝', 'スライダーあり', '説明に、ウォータースライダーが出てくる施設です。', kw('スライダー')),
      FR('free', '🆓', '家族の目安0円', '家族で行く場合の目安が0円の施設です。' + PRICE_NOTE, P.free, null),
      FR('nursing', '🍼', '授乳室あり', '授乳室があると確認できた施設です。', P.nursing, null),
      FR('rain', '🌧️', '雨の日でも遊べる', 'おでかけナビの天気の目安に「雨」も入っている施設です。', P.rain, '🌧️ 雨の日OK'),
    ], chips: ['slider', 'free', 'nursing', 'rain', 'fullday', 'parking'] },
  flower: { catImg: 'nature_flower', subtitle: '子連れで行きたい関東・近県の花の名所まとめ',
    frames: [
      FR('sakura', '🌸', '桜', '説明に、桜が出てくる花の名所です。', kw('桜')),
      FR('rose', '🌹', 'バラ', '説明に、バラが出てくる花の名所です。', kw('バラ')),
      FR('flowers', '🌻', '菜の花・ひまわり・コスモスなど', '説明に、菜の花・ひまわり・コスモス・あじさいなどが出てくる花の名所です。', kw('菜の花', 'ひまわり', 'コスモス', 'あじさい', 'チューリップ', 'ネモフィラ')),
      FR('free', '🆓', '家族の目安0円', '家族で行く場合の目安が0円の花の名所です。' + PRICE_NOTE, P.free, null),
    ], chips: ['sakura', 'rose', 'flowers', 'free', 'short', 'parking'] },
  factory: { catImg: 'factory', subtitle: '子連れで行きたい関東・近県の工場見学まとめ',
    frames: [
      FR('tasting', '🍪', '試食・お土産あり', '説明に、試食やお土産が出てくる工場です。', kw('試食', 'お土産', '工場直売')),
      FR('exp', '🛠️', '体験あり', '説明に、体験が出てくる工場です。', kw('体験')),
      FR('reserve', '📅', '予約が必要・おすすめ', '説明に、予約が出てくる工場です。見学の予約方法は公式サイトで確認してください。', kw('予約'), '📅 予約'),
      FR('free', '🆓', '家族の目安0円', '家族で行く場合の目安が0円の工場です。' + PRICE_NOTE, P.free, null),
    ], chips: ['tasting', 'exp', 'reserve', 'free', 'parking'] },
  snow: { catImg: 'snow', subtitle: '子連れで行きたい関東・近県の雪遊び・スケートまとめ',
    frames: [
      FR('sled', '🛷', 'そり遊び', '説明に、そり遊びが出てくる施設です。', kw('そり', 'ソリ')),
      FR('skate', '⛸️', 'スケート', '説明に、スケートが出てくる施設です。', kw('スケート')),
      FR('ski', '⛷️', 'ゲレンデ・スキー', '説明に、ゲレンデやスキーが出てくる施設です。', kw('ゲレンデ', 'スキー', 'スノーボード')),
      FR('nursing', '🍼', '授乳室あり', '授乳室があると確認できた施設です。', P.nursing, null),
    ], chips: ['sled', 'skate', 'ski', 'nursing', 'booking', 'parking'] },
  other: { catImg: 'fallback', subtitle: '子連れで行きたい関東・近県のおでかけスポットまとめ',
    frames: [
      FR('free', '🆓', '家族の目安0円', '家族で行く場合の目安が0円のスポットです。' + PRICE_NOTE, P.free, null),
      FR('fishing', '🎣', '釣り・魚つかみ', '説明に、釣りや魚つかみが出てくるスポットです。', kw('釣り', '魚つかみ')),
      FR('train', '🚃', '電車・鉄道', '説明に、電車や鉄道が出てくるスポットです。', kw('電車', '鉄道', '新幹線', 'ＳＬ', 'SL')),
      FR('castle', '🏯', '城・歴史', '説明に、城や歴史が出てくるスポットです。', kw('城', '歴史', '古墳')),
    ], chips: ['rain', 'free', 'fishing', 'train', 'castle', 'nursing', 'parking'] },
};
// 絞り込みボタンの判定（枠と同じキーは枠の判定、そうでなければ P の同名の判定）
// ------------------------------------------------------------------ 年齢別ページ（0〜1歳／2・3歳／4〜6歳／小学生）
// 0〜1歳は、対象年齢の判定（isBaby）で自動に選ぶ。2・3歳／4〜6歳／小学生は、載せる施設を下の AGE_PICKS（施設の slug）に
// 決めてある（対象年齢の登録だけでは選べない、選んだ施設のリストのため）。施設を足す・外すときは AGE_PICKS を直す。
// 枠・絞り込み・バッジ・一言は、施設データ（spots.json）の項目から作る。一言は spots.json の oneLiner 欄（無い施設は一言なし）。
const AGE_PICKS = {
  '2-3sai': [ // 46件
   'chiba/chiba-mihama/makuhari', 'chiba/chiba-wakaba/chiba-zoo', 'chiba/funabashi/andersen',
   'chiba/futtsu/motherfarm', 'chiba/ichikawa/chiba-museum-of-science-and-industry',
   'chiba/kamogawa/kamogawa-seaworld', 'chiba/urayasu/tokyodisneyresort', 'chiba/urayasu/tokyodisneysea',
   'fukushima/iwaki/aquamarine', 'gunma/shibukawa/ikaho-green-bokujo', 'ibaraki/bando/ibaraki-nature-museum',
   'ibaraki/hitachi/kamine-zoo', 'ibaraki/ishioka/dacho', 'ibaraki/ishioka/flowerpark', 'ibaraki/mito/kairakuen',
   'ibaraki/oarai/aquaworld-oarai', 'kanagawa/ebina/romansukaamyuujiamu', 'kanagawa/ebina/ファンタジーキッズリゾート-イオン海老名店',
   'kanagawa/hiratsuka/kana-garden', 'kanagawa/kamakura/たからの窯', 'kanagawa/sagamihara-midori/sagamiko-resort',
   'kanagawa/yokohama-asahi/zoorasia', 'kanagawa/yokohama-kanazawa/seaparadise',
   'kanagawa/yokohama-totsuka/kawato-nouen', 'kanagawa/yokohama-totsuka/イチゴス横浜',
   'kanagawa/yokohama-tsurumi/mitsuike-park', 'saitama/kumagaya/kumagaya-sports-culture-park',
   'shizuoka/atami/PICA初島', 'shizuoka/fujinomiya/makaino', 'shizuoka/hamamatsu/はままつフルーツパーク時之栖',
   'shizuoka/shimada/kadode-ooigawa', 'shizuoka/shizuoka-city/駿府の工房-匠宿', 'tochigi/mibu/とちぎわんぱく公園',
   'tochigi/yaita/やいた里山いちご園', 'tokyo/adachi/galaxcity', 'tokyo/bunkyo/attraction', 'tokyo/hachioji/hachioji',
   'tokyo/itabashi/itabashi-botanical-garden', 'tokyo/minato/legolanddiscoverycenter', 'tokyo/musashino/inokashira-2',
   'tokyo/shinagawa/shinagawa-aquarium', 'tokyo/shinjuku/ichigaya-fc', 'tokyo/shinjuku/しゅみの森-東新宿店',
   'tokyo/tachikawa/showakinen-koen', 'tokyo/taito/ueno', 'yamanashi/yamanashi-city/fuefukigawafp',
  ],
  '4-6sai': [ // 65件
   'chiba/ichikawa/chiba-museum-of-science-and-industry', 'chiba/nagara/resol-no-mori-tarzania',
   'chiba/narita/yumebokujo', 'fukushima/iwaki/aquamarine', 'gunma/annaka/usui-toge-railway-culture-village',
   'gunma/kiryu/gunma-insect-forest', 'gunma/minakami/たくみの里-和紙の家', 'gunma/shibukawa/ikaho-green-bokujo',
   'ibaraki/bando/ibaraki-nature-museum', 'ibaraki/hitachi/kamine-zoo', 'ibaraki/ishioka/dacho',
   'ibaraki/kasumigaura/岡野果樹園', 'ibaraki/moriya/kidsland-us', 'ibaraki/namegata/らぽっぽ-なめがたファーマーズヴィレッジ',
   'ibaraki/oarai/aquaworld-oarai', 'ibaraki/oarai/ooarai', 'ibaraki/tsukuba/expocenter',
   'kanagawa/sagamihara-midori/sagamiko-resort', 'kanagawa/yokohama-asahi/yokohama-childrens-nature-park-oike-park',
   'kanagawa/yokohama-asahi/zoorasia', 'kanagawa/yokohama-kanagawa/yokohama-icearena',
   'kanagawa/yokohama-kanazawa/seaparadise', 'kanagawa/yokohama-naka/sankeien', 'kanagawa/yokosuka/sarushima',
   'kanagawa/yokosuka/umikaze-park', 'nagano/saku/sakumo-saku-childrens-museum', 'saitama/hanyu/saitama-suizoku',
   'saitama/kawaguchi/kawaguchi-science', 'saitama/miyashiro/tobuzoo',
   'saitama/saitama-minami/lotte-urawa-factory-tour', 'saitama/tokorozawa/seibu-leisure',
   'saitama/yorii/saitama-river-museum', 'shizuoka/hamamatsu/はままつフルーツパーク時之栖',
   'shizuoka/higashiizu/izu-animal-kingdom', 'shizuoka/ito/granpal', 'shizuoka/kannami/mentai-park',
   'shizuoka/nishiizu/crystal-park', 'shizuoka/shimada/kadode-ooigawa', 'shizuoka/shizuoka-city/駿府の工房-匠宿',
   'shizuoka/susono/yeti-resort', 'tochigi/mibu/とちぎわんぱく公園', 'tochigi/moka/igashira-park',
   'tochigi/nasu/nasudake-ropeway', 'tochigi/nasu/rindo-lake-family-ranch',
   'tochigi/utsunomiya/tochinoki-family-land', 'tochigi/utsunomiya/utsunomiya-zoo', 'tokyo/adachi/galaxcity',
   'tokyo/arakawa/yuuen', 'tokyo/bunkyo/koishikawa-korakuen', 'tokyo/bunkyo/rikugien', 'tokyo/hachioji/hachioji',
   'tokyo/hachioji/takaotozan', 'tokyo/hachioji/アトリエうかい-Cafe-&-Factory-HACHIOJI', 'tokyo/higashiyamato/iceskate',
   'tokyo/inagi/yomiuriland', 'tokyo/koto/kidzania', 'tokyo/koto/miraikan', 'tokyo/koto/sonaarea',
   'tokyo/minato/tokyo-joypolis', 'tokyo/nishitokyo/tamarokuto', 'tokyo/setagaya/hanegi-park',
   'tokyo/shinjuku/ichigaya-fc', 'tokyo/sumida/sumida-aquarium', 'tokyo/tachikawa/hp-tatikawaboudai',
   'yamanashi/koshu/ichikoen',
  ],
  'shogakusei': [ // 70件
   'chiba/ichikawa/chiba-museum-of-science-and-industry', 'chiba/nagara/resol-no-mori-tarzania',
   'chiba/narita/yumebokujo', 'chiba/shibayama/aeromuseum', 'fukushima/iwaki/aquamarine', 'fukushima/iwaki/hawaiians',
   'gunma/annaka/usui-toge-railway-culture-village', 'gunma/kiryu/gunma-insect-forest', 'gunma/minakami/たくみの里-和紙の家',
   'gunma/minakami/土合駅', 'gunma/ota-city/subarubijitaasentaa', 'gunma/shibukawa/ikaho-green-bokujo',
   'gunma/ueno-village/foret-aventure', 'ibaraki/bando/ibaraki-nature-museum', 'ibaraki/hitachi/kamine-zoo',
   'ibaraki/hitachinaka/hitachikaihin', 'ibaraki/ishioka/flowerpark', 'ibaraki/moriya/asahibeer',
   'ibaraki/namegata/らぽっぽ-なめがたファーマーズヴィレッジ', 'ibaraki/oarai/aquaworld-oarai', 'ibaraki/oarai/ooarai',
   'ibaraki/tsukuba/expocenter', 'kanagawa/atsugi/treecross-advtr', 'kanagawa/chigasaki/サザンビーチちがさき',
   'kanagawa/hakone/hakone-oam', 'kanagawa/hiratsuka/kana-garden', 'kanagawa/odawara/foret-aventure',
   'kanagawa/sagamihara-midori/sagamiko-resort', 'kanagawa/yokohama-kanagawa/yokohama-icearena',
   'kanagawa/yokohama-kanazawa/seaparadise', 'kanagawa/yokohama-naka/cupnoodles-museum',
   'kanagawa/yokohama-tsurumi/tsurumi', 'kanagawa/yokosuka/sarushima', 'kanagawa/yokosuka/umikaze-park',
   'nagano/matsumoto/国宝-松本城', 'nagano/matsumoto/松本市美術館', 'saitama/hanyu/saitama-suizoku',
   'saitama/koshigaya/shirakobato-suijo-park', 'saitama/miyashiro/tobuzoo',
   'saitama/saitama-minami/lotte-urawa-factory-tour', 'saitama/tokorozawa/seibu-leisure',
   'saitama/yorii/saitama-river-museum', 'shizuoka/hamamatsu/はままつフルーツパーク時之栖',
   'shizuoka/higashiizu/izu-animal-kingdom', 'shizuoka/ito/granpal', 'shizuoka/kannami/mentai-park',
   'shizuoka/nishiizu/crystal-park', 'shizuoka/shimada/kadode-ooigawa', 'shizuoka/shizuoka-city/駿府の工房-匠宿',
   'shizuoka/susono/yeti-resort', 'tochigi/mibu/とちぎわんぱく公園', 'tochigi/moka/igashira-park',
   'tochigi/nasu/rindo-lake-family-ranch', 'tochigi/nikko/tobuws', 'tochigi/utsunomiya/tochinoki-family-land',
   'tochigi/utsunomiya/utsunomiya-zoo', 'tokyo/akiruno/summerland', 'tokyo/arakawa/yuuen',
   'tokyo/hachioji/takaotozan', 'tokyo/hachioji/アトリエうかい-Cafe-&-Factory-HACHIOJI', 'tokyo/higashikurume/spadium-japon',
   'tokyo/higashiyamato/iceskate', 'tokyo/inagi/yomiuriland', 'tokyo/ota/jal-sky-museum',
   'tokyo/setagaya/hanegi-park', 'tokyo/shinjuku/ichigaya-fc', 'tokyo/sumida/sumida-aquarium', 'tokyo/taito/kahaku',
   'yamanashi/koshu/ichikoen', 'yamanashi/narusawa/contents',
  ],
};
// ------------------------------------------------------------------ 年齢×条件ページ（例：2歳・3歳 × 雨の日）
// 年齢ページの施設を、条件で絞ったページを自動で作る。施設データから作るので、手で直すのは下の COMBOS だけ。
// ・該当が COMBO_MIN 件に満たない／年齢ページの COMBO_MAX_RATIO を超える組み合わせは、ページを作らない（薄い・重複するページを出さない）。件数は毎回の生成で数え直す。
// ・年齢ページには、作ったページへのリンクだけが自動で並ぶ。条件を足す／外すときは COMBOS の行を足す／消す。
// ・URL は {年齢ページ}/{slug}/（例: age/2-3sai/rain/）。一度公開した組み合わせが条件から外れる（件数が増減する）と、そのURLは消える。
const COMBO_MIN = 8;
const COMBO_MAX_RATIO = 0.85; // 年齢ページの施設の85%を超える条件は、年齢ページとほぼ同じ中身になるので作らない
// 絞り込みの軸。false にすると、その軸のページは作らない（ページ数を一気に減らしたいときの切り替え）。
//   cond … 条件（雨の日・お弁当など）  pref … 都道府県（神奈川県・東京都など）
const COMBO_AXES = { cond: true, pref: true };
// 条件の軸。{ キー, URLのslug, 見出し, 判定, 対象の年齢ページ（省略は全部） }
const COMBOS = [
  { axis: 'cond', ck: 'rain', slug: 'rain', label: '雨の日でも楽しめる', test: P.rain },
  { axis: 'cond', ck: 'bento', slug: 'bento', label: 'お弁当OK', test: P.bento },
  { axis: 'cond', ck: 'free', slug: 'free', label: '無料で行ける', test: P.free },
  { axis: 'cond', ck: 'cheap', slug: 'cheap', label: '家族3,000円以下', test: P.cheap },
  { axis: 'cond', ck: 'parking', slug: 'parking', label: '駐車場あり', test: P.parking },
  { axis: 'cond', ck: 'nursing', slug: 'nursing', label: '授乳室あり', test: P.nursing, ages: ['baby', '2-3sai'] },
  { axis: 'cond', ck: 'stroller', slug: 'stroller-rental', label: 'ベビーカー貸出あり', test: P.stroller, ages: ['baby'] },
  { axis: 'cond', ck: 'strollerok', slug: 'stroller-ok', label: 'ベビーカーOK', test: P.strollerok, ages: ['baby', '2-3sai'] },
  { axis: 'cond', ck: 'fullday', slug: 'fullday', label: '1日遊べる', test: P.fullday, ages: ['4-6sai', 'shogakusei'] },
];
// 都道府県の軸。PREFS の全県が対象で、COMBO_MIN 件に満たない県は自動で作らない（URLは age/2-3sai/kanagawa/ の形）。
PREFS.forEach(([slug, name]) => COMBOS.push({ axis: 'pref', ck: 'pref-' + slug, slug, label: name, test: sp => String(sp.slug || '').split('/')[0] === slug }));
const COMBO_EMOJI = { rain: '🌧️', bento: '🍙', free: '💰', cheap: '💴', parking: '🚗', nursing: '🍼', stroller: '🛒', strollerok: '🚼', fullday: '☀️' };
const comboEmoji = c => (c.axis === 'pref' ? '📍' : COMBO_EMOJI[c.ck]);
const AXIS_LABEL = { cond: '条件でしぼったページ', pref: '都道府県でしぼったページ' };
// このページの内訳（件数）。ページごとに数字が変わるので、似たページでも中身が重ならない
function ageStats(list) {
  const n = list.length, cnt = f => list.filter(r => f(r.spot)).length;
  const known = list.filter(r => num((r.spot.familyPrice || {}).yen) !== null).length;
  const parts = [['🌧️ 雨の日OK', cnt(P.rain)], ['🍙 お弁当OK', cnt(P.bento)], ['🚗 駐車場あり', cnt(P.parking)], ['💰 無料', cnt(P.free)], ['☀️ 1日遊べる', cnt(P.fullday)]].filter(([, c]) => c > 0);
  const price = known ? `<p>家族の料金目安が確認できた${known}件のうち、無料は${cnt(P.free)}件、3,000円以下は${cnt(P.cheap)}件（無料を含む）です。料金は変わることがあります。</p>` : '';
  return `<div class="age-stats"><div class="age-stats-title">📊 このページの内訳（全${n}件）</div><p>${parts.map(([l, c]) => `${l} <b>${c}</b>件`).join('／')}</p>${price}</div>`;
}
const AGE_SHORT = { baby: '赤ちゃん', '2-3sai': '2歳・3歳', '4-6sai': '4〜6歳', shogakusei: '小学生' };
const AGE_TABS = AGE_NAV.map(([label, href]) => [href, href, label]); // 元データは site-header.js の AGE_NAV
const AGE_EMOJI = { baby: '👶', '2-3sai': '👣', '4-6sai': '🎒', shogakusei: '🎓' };
const AGE_COMMON = { catImg: null, ageNav: true, noteOneLiner: true };
const AGE_PAGES = {
  baby: { path: 'baby/', who: '0〜1歳の赤ちゃん', tabKey: 'age/baby',
    title: '赤ちゃん連れで行きやすい子連れお出かけスポット特集｜おでかけナビ', h1: '👶 赤ちゃん向けお出かけ特集', crumb: '赤ちゃん向け特集',
    subtitle: '授乳室・おむつ替え・ベビーカーの情報つき。関東・近県の赤ちゃん連れスポット',
    feat: Object.assign({}, AGE_COMMON, { subtitle: '授乳室・おむつ替え・ベビーカーの情報つき。関東・近県の赤ちゃん連れスポット',
      frames: [
        FR('nursing', '🍼', '授乳室あり', '授乳室があると確認できたスポットです。場所や使える時間は、お出かけ前に施設のページや公式サイトで確認してください。', P.nursing),
        FR('stroller', '🛒', 'ベビーカー貸出あり', 'ベビーカーの貸出があると確認できたスポットです。台数や料金は変わることがあるので、公式サイトで確認してください。', P.stroller),
        FR('rain', '🌧️', '雨の日でも楽しめる', 'おでかけナビの天気の目安に「雨」も入っているスポットです。', P.rain, '🌧️ 雨の日OK'),
        FR('bento', '🍙', 'お弁当OK', 'お弁当を食べられると確認できたスポットです。ベビーフードの扱いは施設ごとに違うので、施設のページで確認してください。', P.bento),
      ], chips: ['rain', 'stroller', 'strollerok', 'nursing', 'diaper', 'bento', 'parking'] }) },
  '2-3sai': { path: 'age/2-3sai/', who: '2歳・3歳', tabKey: 'age/2-3sai',
    title: '2歳・3歳の子連れおでかけ特集｜関東・近県のおすすめスポット｜おでかけナビ', h1: '👣 2歳・3歳と行くおでかけ特集', crumb: '2歳・3歳のおでかけ',
    feat: Object.assign({}, AGE_COMMON, { subtitle: '歩き始め〜よく歩く時期。ベビーカーや授乳室も確認できる、関東・近県の子連れスポット',
      frames: [
        FR('rain', '🌧️', '雨の日でも楽しめる', 'おでかけナビの天気の目安に「雨」も入っているスポットです。', P.rain, '🌧️ 雨の日OK'),
        FR('bento', '🍙', 'お弁当OK', 'お弁当を食べられると確認できたスポットです。持ち込める場所にはルールがあるので、公式サイトで確認してください。', P.bento),
        FR('strollerok', '🚼', 'ベビーカーOK', 'ベビーカーで回れると確認できたスポットです。疲れて歩かなくなった時の備えに。', P.strollerok),
        FR('ridelimits', '📏', '身長制限の目安あり', '乗り物などに身長の制限の目安があるスポットです。当日乗れるかは、公式サイトで確認してください。', P.ridelimits, '📏 身長制限の目安あり'),
      ], chips: ['rain', 'strollerok', 'bento', 'nursing', 'ridelimits', 'parking'] }) },
  '4-6sai': { path: 'age/4-6sai/', who: '4歳・5歳・6歳', tabKey: 'age/4-6sai',
    title: '4歳・5歳・6歳の子連れおでかけ特集｜関東・近県のおすすめスポット｜おでかけナビ', h1: '🎒 4〜6歳（幼稚園・保育園）と行くおでかけ特集', crumb: '4〜6歳のおでかけ',
    feat: Object.assign({}, AGE_COMMON, { subtitle: '体験も乗り物もぐんと広がる時期。関東・近県の子連れスポット',
      frames: [
        FR('rain', '🌧️', '雨の日でも楽しめる', 'おでかけナビの天気の目安に「雨」も入っているスポットです。', P.rain, '🌧️ 雨の日OK'),
        FR('bento', '🍙', 'お弁当OK', 'お弁当を食べられると確認できたスポットです。持ち込める場所にはルールがあるので、公式サイトで確認してください。', P.bento),
        FR('fullday', '☀️', '1日遊べる', '所要時間の目安に「1日」が入っているスポットです。', P.fullday, null),
        FR('ridelimits', '📏', '身長制限の目安あり', '乗り物などに身長の制限の目安があるスポットです。当日乗れるかは、公式サイトで確認してください。', P.ridelimits, '📏 身長制限の目安あり'),
      ], chips: ['rain', 'bento', 'fullday', 'ridelimits', 'parking'] }) },
  shogakusei: { path: 'age/shogakusei/', who: '小学生', tabKey: 'age/shogakusei',
    title: '小学生の子連れおでかけ特集｜関東・近県のおすすめスポット（低学年・高学年）｜おでかけナビ', h1: '🎓 小学生と行くおでかけ特集（低学年・高学年）', crumb: '小学生のおでかけ',
    feat: Object.assign({}, AGE_COMMON, { subtitle: '学び・体験・乗り物がもっと楽しい！関東・近県の子連れスポット',
      frames: [
        FR('rain', '🌧️', '雨の日でも楽しめる', 'おでかけナビの天気の目安に「雨」も入っているスポットです。', P.rain, '🌧️ 雨の日OK'),
        FR('bento', '🍙', 'お弁当OK', 'お弁当を食べられると確認できたスポットです。持ち込める場所にはルールがあるので、公式サイトで確認してください。', P.bento),
        FR('fullday', '☀️', '1日遊べる', '所要時間の目安に「1日」が入っているスポットです。', P.fullday, null),
        FR('ridelimits', '📏', '身長制限の目安あり', '乗り物などに身長の制限の目安があるスポットです。当日乗れるかは、公式サイトで確認してください。', P.ridelimits, '📏 身長制限の目安あり'),
      ], chips: ['rain', 'bento', 'fullday', 'ridelimits', 'parking'] }) },
};

// 年齢タブのCSS（年齢別ページだけに足す。ほかの特集ページの出力は変えない）
const AGE_NAV_CSS = `.age-nav{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 6px}
.age-nav.sub a{font-size:12.5px;font-weight:700;padding:6px 12px}
.age-nav-label{font-size:12.5px;font-weight:700;color:var(--muted);margin:12px 0 -2px}
.age-stats{background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px 14px;margin:12px 0;font-size:13px;line-height:1.8}
.age-stats-title{font-weight:800;margin-bottom:2px}
.age-stats p{margin:2px 0}
.age-nav a{border:1.5px solid var(--line);background:var(--paper);color:var(--ink);border-radius:999px;padding:8px 14px;font-size:13px;font-weight:800}
.age-nav a.current{background:var(--sun);border-color:var(--sun);color:#fff}`;
const AGE_ORDER = ['0-1歳', '2-3歳', '4-6歳', '低学年', '高学年'];
const ageLabel = s => { const a = AGE_ORDER.filter(g => (s.ages || []).includes(g)); return a.length ? (a.length === 1 ? a[0] : `${a[0]}〜${a[a.length - 1]}`) : ''; };
const FEATURE_CSS = `.cat-hero-wrap{max-width:760px;margin:0 auto;padding:12px 16px 0;text-align:center}
.cat-hero{display:block;width:auto;max-width:100%;height:auto;margin:0 auto;border-radius:16px}
.subtitle{font-size:14px;font-weight:800;color:#A34700;margin:0 0 8px}
.feat-jump{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 8px}
.feat-jump a{border:1.5px solid var(--fc);background:var(--fb);color:var(--fx);border-radius:999px;padding:8px 14px;font-size:13px;font-weight:800}
.feat-jump a:hover{text-decoration:none;opacity:.9}
.toc-title{font-size:14px;font-weight:800;margin:14px 0 6px}
.toc-grid{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 8px}
.toc-grid a{border:1px solid var(--line);background:var(--paper);border-radius:10px;padding:7px 12px;font-size:13px;font-weight:700;color:var(--ink)}
.toc-grid small{display:block;font-weight:400;font-size:11.5px;color:#A34700}
.feat-frame{border:3px solid var(--fc);border-radius:18px;background:var(--fb);padding:16px 12px 6px;margin:28px 0;box-shadow:0 4px 14px var(--fs)}
.feat-frame h2{font-family:"Zen Maru Gothic",sans-serif;font-size:18px;font-weight:800;color:var(--fx);margin:0 0 4px}
.feat-frame .feat-sub{font-size:12.5px;color:#4a443c;margin:0 0 10px;line-height:1.7}
.chip-list{list-style:none;margin:0;padding:0 0 10px;display:flex;flex-wrap:wrap;gap:8px}
.chip-list a{display:block;background:#fff;border:1.5px solid var(--fc);border-radius:10px;padding:8px 12px;font-size:13px;font-weight:700;color:var(--ink)}
.chip-list small{display:block;font-weight:400;font-size:11.5px;color:var(--ink-soft)}
.fc-1{--fc:#3B82D6;--fb:#EAF3FF;--fs:rgba(59,130,214,.25);--fx:#1F5FA8}
.fc-2{--fc:#D6568A;--fb:#FDEEF4;--fs:rgba(214,86,138,.25);--fx:#A8386A}
.fc-3{--fc:#E08A1E;--fb:#FFF4E3;--fs:rgba(224,138,30,.25);--fx:#9A5A0A}
.fc-4{--fc:#2E9A4F;--fb:#EAF7EC;--fs:rgba(46,154,79,.25);--fx:#1F7038}
.feat-more{margin:0 0 10px}
.feat-more summary{cursor:pointer;font-size:13px;font-weight:700;color:var(--fx);padding:6px 2px 10px}
.filter-bar{margin:22px 0 4px}
.filter-label{font-size:12.5px;font-weight:700;color:var(--ink-soft);margin-bottom:6px}
.filter-chips{display:flex;flex-wrap:wrap;gap:8px}
.filter-chips button{font:inherit;font-size:13px;font-weight:700;border:1.5px solid var(--line);background:var(--paper);color:var(--ink);border-radius:999px;padding:7px 14px;cursor:pointer}
.filter-chips button[aria-pressed="true"]{background:var(--sun);border-color:var(--sun);color:#fff}
.filter-count{font-size:13px;font-weight:700;color:#A34700;margin:8px 0 0}
.spot-list .badges{display:flex;flex-wrap:wrap;gap:4px 6px;margin-top:6px}
.spot-list .badge{font-size:11.5px;font-weight:700;color:#3d6b2a;background:#EAF3E0;border-radius:999px;padding:1px 10px}
.spot-list .badge.b-rain{background:#E3F0FC;color:#1F5FA8}
.spot-list .note{font-size:12.5px;color:#4a443c;margin-top:5px;line-height:1.6;font-weight:400;display:block}`;
const FEATURE_JS = `(function(){var bar=document.getElementById('filterBar');if(!bar)return;bar.hidden=false;
var items=[].slice.call(document.querySelectorAll('.region-section li[data-f]'));
var secs=[].slice.call(document.querySelectorAll('.region-section[id^="area-"]'));
var btns=[].slice.call(bar.querySelectorAll('button[data-filter]'));
var cnt=document.getElementById('filterCount'),empty=document.getElementById('filterEmpty');
function apply(key){var shown=0;items.forEach(function(li){var ok=key==='all'||(' '+li.getAttribute('data-f')+' ').indexOf(' '+key+' ')>=0;li.hidden=!ok;if(ok)shown++;});
secs.forEach(function(sc){var n=sc.querySelectorAll('li[data-f]:not([hidden])').length;sc.hidden=!n;var c=sc.querySelector('.cnt');if(c)c.textContent=n+'件';var a=document.querySelector('.toc-grid a[href="#'+sc.id+'"]');if(a){var sm=a.querySelector('small');if(sm)sm.textContent=n+'件';a.hidden=!n;}});
cnt.textContent=key==='all'?('全'+items.length+'件'):('該当 '+shown+'件（全'+items.length+'件中）');empty.hidden=shown>0;
btns.forEach(function(b){b.setAttribute('aria-pressed',b.getAttribute('data-filter')===key?'true':'false');});}
btns.forEach(function(b){b.addEventListener('click',function(){apply(b.getAttribute('data-filter'));});});apply('all');})();`;

// 強調枠にするのは、該当が3件以上で、全件ではないものだけ（全件・ほぼ0件の枠は意味がないため出さない）
function activeFrames(feat, rows) {
  return feat.frames.filter(f => { const n = rows.filter(r => f.test(r.spot)).length; return n >= 3 && n < rows.length; });
}
const FRAME_CHIP_LIMIT = 12; // 枠に最初から並べる件数。残りは「ほか○件」を開くと見える

function featurePage({ path: pagePath, title, description, h1, lead, crumbs, rows, excludeRelated, feat }) {
  const url = SITE + pagePath;
  const sorted = rows.slice().sort((a, b) => (a.spot.name < b.spot.name ? -1 : a.spot.name > b.spot.name ? 1 : 0));
  const AF = activeFrames(feat, rows);
  const testOf = c => { const f = feat.frames.find(x => x.k === c); return f ? f.test : P[c]; };
  feat.chips.forEach(c => { if (!testOf(c)) throw new Error('絞り込みボタンの判定が未定義: ' + c); });
  const chipList = feat.chips.filter(c => { const n = rows.filter(r => testOf(c)(r.spot)).length; return n > 0 && n < rows.length; });
  const chipLabel = c => CHIP_LABEL[c] || (feat.frames.find(x => x.k === c) || {}).jump || c;
  const keysOf = s => chipList.filter(c => testOf(c)(s));
  const crumbHtml = crumbs.map((c, i) => (i < crumbs.length - 1 ? `<a href="${c[1]}">${esc(c[0])}</a>` : esc(c[0]))).join(' ／ ');
  const itemLd = ld({ '@context': 'https://schema.org', '@type': 'ItemList', name: h1.replace(/^\S+\s/, ''), numberOfItems: rows.length,
    itemListElement: sorted.map((r, i) => ({ '@type': 'ListItem', position: i + 1, name: r.spot.name, url: SITE + r.slug + '/' })) });
  const jump = !AF.length ? '' : `<div class="feat-jump">\n${AF.map((f, i) => `<a class="fc-${i + 1}" href="#feat-${f.k}">${f.jump}（${rows.filter(r => f.test(r.spot)).length}）</a>`).join('\n')}\n</div>`;
  const byPref = new Map();
  rows.forEach(r => { if (!byPref.has(r.prefSlug)) byPref.set(r.prefSlug, []); byPref.get(r.prefSlug).push(r); });
  const prefs = PREFS.filter(([slug]) => byPref.has(slug));
  const toc = `<div class="toc-title">📍 地域から探す</div>\n<div class="toc-grid">\n${prefs.map(([slug, name]) => `<a href="#area-${slug}">${name}<small>${byPref.get(slug).length}件</small></a>`).join('\n')}\n</div>`;
  const chipLi = r => `<li><a href="${SITE}${r.slug}/">${esc(r.spot.name)}<small>${esc(r.spot.area)}</small></a></li>`;
  const frames = AF.map((f, i) => {
    const list = sorted.filter(r => f.test(r.spot));
    const head_ = list.slice(0, FRAME_CHIP_LIMIT), rest = list.slice(FRAME_CHIP_LIMIT);
    return `<section class="feat-frame fc-${i + 1}" id="feat-${f.k}">\n<h2>${f.title}（${list.length}件）</h2>\n<p class="feat-sub">${esc(f.sub)}</p>\n<ul class="chip-list">\n${head_.map(chipLi).join('\n')}\n</ul>\n${rest.length ? `<details class="feat-more"><summary>ほか${rest.length}件を見る</summary>\n<ul class="chip-list">\n${rest.map(chipLi).join('\n')}\n</ul></details>\n` : ''}</section>`;
  }).join('\n');
  const filterBar = `<div class="filter-bar" id="filterBar" hidden>\n<div class="filter-label">条件でしぼる（データに記載のある内容をもとに分けています）</div>\n<div class="filter-chips">\n<button type="button" data-filter="all" aria-pressed="true">すべて</button>\n${chipList.map(k => `<button type="button" data-filter="${k}" aria-pressed="false">${chipLabel(k)}</button>`).join('\n')}\n</div>\n<p class="filter-count" id="filterCount" aria-live="polite"></p>\n<p class="filter-count" id="filterEmpty" hidden>この条件に合う施設は今のところありません。</p>\n</div>`;
  const noteOf = s => (feat.noteOneLiner ? s.oneLiner : s.desc);
  const ageNav = !feat.ageNav ? '' : `<nav class="age-nav" aria-label="年齢から探す">${AGE_TABS.map(([, href, label]) => `<a href="${SITE}${href}"${href === pagePath ? ' class="current" aria-current="page"' : ''}>${label}</a>`).join('')}</nav>`;
  const badgeOf = s => {
    const b = [];
    const a = ageLabel(s); if (a) b.push(`<span class="badge">👶 ${esc(a)}</span>`);
    if (s.parking === 'yes') b.push('<span class="badge">🚗 駐車場あり</span>');
    AF.forEach(f => { if (f.badge && f.test(s)) b.push(`<span class="badge${f.k === 'rain' ? ' b-rain' : ''}">${f.badge}</span>`); });
    return b.join('');
  };
  const regions = prefs.map(([slug, name]) => {
    const list = byPref.get(slug).slice().sort((a, b) => (a.spot.name < b.spot.name ? -1 : a.spot.name > b.spot.name ? 1 : 0));
    return `<section class="region-section" id="area-${slug}">
<h2 class="region-section-title">
<a href="${SITE}${slug}/">${name}</a>
<span class="cnt">${list.length}件</span>
</h2>
<ul class="spot-list">
${list.map(r => `<li data-f="${keysOf(r.spot).join(' ')}">
<a href="${SITE}${r.slug}/">${esc(r.spot.name)}</a>
<div class="area">${esc(r.spot.area)}</div>
<div class="badges">${badgeOf(r.spot)}</div>
${noteOf(r.spot) ? `<span class="note">${esc(noteOf(r.spot))}</span>` : ''}
</li>`).join('\n')}
</ul>
</section>`;
  }).join('\n');
  const hero = !feat.catImg ? '' : `<div class="cat-hero-wrap"><img class="cat-hero" src="${SITE}img/cat-${feat.catImg}.webp" alt="${esc(h1.replace(/^\S+\s/, '').replace(/特集$/, ''))}" width="640" height="326" fetchpriority="high" onerror="this.parentNode.style.display='none'"></div>`;
  return head({ title, description, url }).replace('</style>', FEATURE_CSS + (feat.ageNav ? '\n' + AGE_NAV_CSS : '') + '\n</style>') + `<body>
${SITE_HEADER}
${hero}
<nav class="breadcrumb">
${crumbHtml}</nav>
${breadcrumbLd(crumbs.map((c, i) => [c[0], i < crumbs.length - 1 ? c[1] : undefined]))}
<main>
<span class="count-badge">登録スポット数：${rows.length}件</span>
<h1>${esc(h1)}</h1>
<p class="subtitle">${esc(feat.subtitle)}</p>
<p class="lead">${esc(lead)}</p>${feat.statsHtml ? '\n' + feat.statsHtml : ''}${ageNav ? '\n' + ageNav : ''}${feat.subNav ? '\n' + feat.subNav : ''}
${quickLinks}
${jump}
${toc}
${frames}
${filterBar}
${regions}
${cta}
${relatedBlock(excludeRelated)}
${itemLd}
${footer}
</main>
<script src="/odekake-navi/site-ui.js" defer></script>
<script>${FEATURE_JS}</script>
</body>
</html>
`;
}

// ------------------------------------------------------------------ 本体
const { rows } = main();
const files = new Map();
const TOP = ['おでかけナビ', SITE];
const PURPOSE_TOP = ['目的から探す', SITE + 'purpose/'];
const warnings = [];

const counts = [];
PURPOSES.forEach(p => {
  const list = rows.filter(r => r.genre === p.genre);
  if (!list.length) { warnings.push(`目的別ページ「${p.genre}」は、該当する施設が0件のため作りませんでした`); return; }
  counts.push([p, list.length]);
  const feat = p.feature && FEATURES[p.feature];
  const pageArgs = {
    path: `purpose/${p.slug}/`,
    title: `${p.label}特集｜子連れで行きたい${p.noun}まとめ｜おでかけナビ`,
    description: feat
      ? `関東・近県の子連れで楽しめる${p.label}${list.length}件を地域別に掲載。${activeFrames(feat, list).map(f => f.jump.replace(/^\S+\s/, '')).join('・')}など、条件で探せます。`
      : `関東・近県の子連れで楽しめる${p.label}スポットを地域ごとにまとめました。現在${list.length}件のスポットを掲載。`,
    h1: `${p.icon} ${p.label}特集`,
    lead: feat
      ? `関東・近県の子連れで楽しめる${p.label}を、地域ごとに${list.length}件まとめました。${activeFrames(feat, list).map(f => `「${f.jump.replace(/^\S+\s/, '')}」`).join('')}の切り口で探せるほか、対象年齢と駐車場の有無も載せています。お住まいの地域や、今日の条件からえらんでください。`
      : `関東・近県の子連れで楽しめる${p.label}スポットを地域ごとにまとめました。現在${list.length}件を掲載。お住まいの地域から探せます。`,
    crumbs: [TOP, PURPOSE_TOP, [`${p.label}特集`, null]],
    rows: list, excludeRelated: p.slug,
  };
  files.set(`purpose/${p.slug}/index.html`, feat ? featurePage(Object.assign(pageArgs, { feat })) : listPage(pageArgs));
});

// 目的から探す（トップ）
{
  const url = SITE + 'purpose/';
  const title = '目的から探す｜子連れお出かけスポット特集｜おでかけナビ';
  const description = `動物園・水族館・公園・室内遊び場など、行きたい場所の種類から子連れお出かけスポットを探せます。現在${rows.length}件を掲載。`;
  files.set('purpose/index.html', head({ title, description, url }) + `<body>
${SITE_HEADER}
<nav class="breadcrumb">
<a href="${SITE}">おでかけナビ</a> ／ 目的から探す</nav>
${breadcrumbLd([['おでかけナビ', SITE], ['目的から探す', null]])}
<main>
<span class="count-badge">登録スポット数：${rows.length}件</span>
<h1>🎯 目的から探す</h1>
<p class="lead">行きたい場所の種類から、子連れで楽しめるお出かけスポットを探せます。気になる特集を選んでください。</p>
<div class="ward-grid">
${counts.map(([p, n]) => `<a href="${SITE}purpose/${p.slug}/">${p.icon} ${esc(p.label)} <span class="cnt">${n}件</span></a>`).join('\n')}
</div>
<div class="related">
<div class="related-title">条件から探す</div>
<div class="quick-links">
<a href="${SITE}rainy-day/">☔ 雨の日特集</a>
<a href="${SITE}free/">💰 無料スポット</a>
<a href="${SITE}baby/">👶 赤ちゃん向け</a>
<a href="${SITE}season/summer/">🌸 季節から探す</a>
</div>
</div>
${cta}
${footer}
</main>
<script src="/odekake-navi/site-ui.js" defer></script>
</body>
</html>
`);
}

// 条件別の特集
const rain = rows.filter(r => isRainy(r.spot)), free = rows.filter(r => isFree(r.spot)), baby = rows.filter(r => isBaby(r.spot));
files.set('rainy-day/index.html', listPage({
  path: 'rainy-day/', title: '雨の日でも遊べる子連れお出かけスポット特集｜おでかけナビ',
  description: `雨の日でも安心して遊べる、屋内中心の子連れお出かけスポットを地域ごとにまとめました。現在${rain.length}件を掲載。`,
  h1: '☔ 雨の日でも遊べるお出かけ特集',
  lead: `雨の日でも安心して楽しめる、屋内中心の施設や雨天対応の設備が整ったスポットをまとめました。現在${rain.length}件を掲載。「おでかけナビ」に登録されている天候情報・施設情報をもとに選んでいます。`,
  crumbs: [TOP, ['雨の日特集', null]], rows: rain }));
files.set('free/index.html', listPage({
  path: 'free/', title: '無料で遊べる子連れお出かけスポット特集｜おでかけナビ',
  description: `入園・入館無料で楽しめる子連れお出かけスポットを地域ごとにまとめました。現在${free.length}件を掲載。`,
  h1: '💰 無料で遊べるお出かけ特集',
  lead: `入園・入館が無料の子連れお出かけスポットをまとめました。現在${free.length}件を掲載。公園や広場など、お財布を気にせず楽しめる場所を地域ごとに探せます。※施設内の一部有料設備（乗り物・体験コーナーなど）は対象外の場合があります。`,
  crumbs: [TOP, ['無料スポット特集', null]], rows: free }));
// 年齢別ページ（baby/ は対象年齢で自動に選ぶ。ほかの3ページは上の AGE_PICKS の施設）
const ageCounts = [];
// ------------------------------------------------------------------ 年齢×条件の入り口ページ（age/）
// 年齢ごとに、特集ページと、作られた絞り込みページ（件数つき）を並べる。中身は上の生成結果から自動で作る。
function hubPage(entries) {
  const url = SITE + 'age/';
  const title = '年齢から探す子連れおでかけ特集｜0歳〜小学生×雨の日・お弁当など｜おでかけナビ';
  const description = `子どもの年齢（0〜1歳・2歳・3歳・4〜6歳・小学生）と、雨の日・お弁当・無料などの条件から、関東・近県のお出かけスポットを探せます。年齢別の特集と、条件でしぼったページ${entries.reduce((n, e) => n + e.combos.length, 0)}ページをまとめました。`;
  const crumbs = [TOP, ['年齢から探す', null]];
  const crumbHtml = esc(crumbs[1][0]);
  const links = [];
  const sections = entries.map((e, i) => {
    links.push([`${e.short}の特集`, e.url]); e.combos.forEach(c => links.push([`${e.short}×${c.label}`, c.url]));
    return `<section class="feat-frame fc-${i % 4 + 1}" id="age-${e.key}"><h2>${e.emoji} ${esc(e.short)}（${e.count}件）</h2><p class="feat-sub">${esc(e.subtitle)}</p>
<ul class="chip-list"><li><a href="${e.url}"><b>${esc(e.short)}の特集をすべて見る</b><small>${e.count}件</small></a></li></ul>${['cond', 'pref'].map(ax => { const cs = e.combos.filter(c => c.axis === ax); return cs.length ? `<p class="feat-sub">${ax === 'cond' ? '条件から' : '都道府県から'}</p><ul class="chip-list">${cs.map(c => `<li><a href="${c.url}">${c.emoji} ${esc(c.label)}<small>${c.count}件</small></a></li>`).join('')}</ul>` : ''; }).join('')}</section>`;
  }).join('\n');
  const itemLd = ld({ '@context': 'https://schema.org', '@type': 'ItemList', name: '年齢から探す', numberOfItems: links.length,
    itemListElement: links.map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, url: u })) });
  const jump = `<nav class="quick-links">\n${entries.map(e => `<a href="#age-${e.key}">${e.emoji} ${esc(e.short)}</a>`).join('\n')}\n</nav>`;
  return head({ title, description, url }).replace('</style>', FEATURE_CSS + '\n' + AGE_NAV_CSS + '\n</style>') + `<body>
${SITE_HEADER}
<nav class="breadcrumb">
${crumbHtml.replace(/^/, `<a href="${TOP[1]}">${esc(TOP[0])}</a> ／ `)}</nav>
${breadcrumbLd([[TOP[0], TOP[1]], ['年齢から探す', undefined]])}
<main>
<h1>👶 年齢から探すおでかけ特集</h1>
<p class="lead">子どもの年齢を選んで、特集ページか、雨の日・お弁当・無料などでしぼったページへ進めます。条件のページは、該当するスポットが十分あるものだけを並べています。</p>
${jump}
${sections}
<div class="disclaimer">対象年齢・料金・設備は変更になることがあります。お出かけ前に必ず公式サイトで最新情報をご確認ください。</div>
${cta}
${itemLd}
${footer}
</main>
<script src="/odekake-navi/site-ui.js" defer></script>
</body>
</html>
`;
}

// ------------------------------------------------------------------ 条件の入り口ページ（cond/）
// site-header.js の COND_GROUPS（見出しごとの全項目）を、そのまま一覧にする。項目の追加は COND_GROUPS に足すだけ。
function condHubPage() {
  const url = SITE + 'cond/';
  const total = COND_GROUPS.reduce((n, [, ls]) => n + ls.length, 0);
  const title = '条件から探す子連れおでかけ特集｜無料・雨の日・車で行ける・兄弟連れ｜おでかけナビ';
  const description = `無料・雨の日・暑い日や寒い日・車で行ける・赤ちゃん連れ・兄弟連れなど、子連れのお出かけを条件から探せる特集${total}ページをまとめました。`;
  const sections = COND_GROUPS.map(([t, ls], i) => `<section class="feat-frame fc-${i % 4 + 1}" id="cond-${i + 1}"><h2>${esc(t)}</h2>
<ul class="chip-list">${ls.map(([l, p]) => `<li><a href="${SITE}${p}">${esc(l)}</a></li>`).join('')}</ul></section>`).join('\n');
  const jump = `<nav class="quick-links">\n${COND_GROUPS.map(([t], i) => `<a href="#cond-${i + 1}">${esc(t)}</a>`).join('\n')}\n</nav>`;
  const itemLd = ld({ '@context': 'https://schema.org', '@type': 'ItemList', name: '条件から探す', numberOfItems: total,
    itemListElement: COND_GROUPS.flatMap(([, ls]) => ls).map(([l, p], i) => ({ '@type': 'ListItem', position: i + 1, name: l.replace(/^\S+\s/, ''), url: SITE + p })) });
  return head({ title, description, url }).replace('</style>', FEATURE_CSS + '\n</style>') + `<body>
${SITE_HEADER}
<nav class="breadcrumb">
<a href="${TOP[1]}">${esc(TOP[0])}</a> ／ 条件から探す</nav>
${breadcrumbLd([[TOP[0], TOP[1]], ['条件から探す', undefined]])}
<main>
<h1>🔖 条件から探すおでかけ特集</h1>
<p class="lead">お金・天気・移動・家族の人数や年齢など、今日の条件に合わせて子連れのお出かけ先を探せます。年齢から探したいときは<a href="${SITE}age/">年齢から探す</a>へどうぞ。</p>
${jump}
${sections}
<div class="disclaimer">料金・営業時間・設備は変更になることがあります。お出かけ前に必ず公式サイトで最新情報をご確認ください。</div>
${cta}
${itemLd}
${footer}
</main>
<script src="/odekake-navi/site-ui.js" defer></script>
</body>
</html>
`;
}

const hubEntries = [];
const ageLists = {};
Object.entries(AGE_PAGES).forEach(([key, a]) => {
  let list;
  if (key === 'baby') list = baby;
  else {
    const slugs = AGE_PICKS[key] || [];
    const bySlug = new Map(rows.map(r => [r.slug, r]));
    list = slugs.filter(sl => bySlug.has(sl)).map(sl => bySlug.get(sl));
    slugs.filter(sl => !bySlug.has(sl)).forEach(sl => warnings.push(`AGE_PICKS の「${key}」にある施設が見つからないため外しました（URL未確定・削除・slug変更？）: ${sl}`));
  }
  if (!list.length) { warnings.push(`年齢別ページ「${key}」は、該当する施設が0件のため作りませんでした`); return; }
  ageLists[key] = list;
});
const comboTable = [];
Object.entries(AGE_PAGES).forEach(([key, a]) => {
  const list = ageLists[key]; if (!list) return;
  ageCounts.push([key, list.length]);
  const short = AGE_SHORT[key];
  const hubEntry = { key, short, emoji: AGE_EMOJI[key], count: list.length, url: SITE + a.path, subtitle: a.feat.subtitle, combos: [] };
  hubEntries.push(hubEntry);
  // 年齢×（条件／都道府県）ページ。COMBO_MIN 件以上で、年齢ページの COMBO_MAX_RATIO 以下のものだけ作る
  const combos = COMBOS.filter(c => COMBO_AXES[c.axis] && (!c.ages || c.ages.includes(key))).map(c => Object.assign({}, c, { rowsC: list.filter(r => c.test(r.spot)) }))
    .filter(c => { const ok = c.rowsC.length >= COMBO_MIN && c.rowsC.length <= list.length * COMBO_MAX_RATIO; comboTable.push(`${key}×${c.ck}=${c.rowsC.length}${ok ? '' : '（作らない）'}`); return ok; });
  const comboChip = c => `<a href="${SITE}${a.path}${c.slug}/">${comboEmoji(c)} ${c.label}（${c.rowsC.length}）</a>`;
  const subNav = Object.keys(AXIS_LABEL).map(ax => { const cs = combos.filter(c => c.axis === ax); return cs.length ? `<div class="age-nav-label">${AXIS_LABEL[ax]}</div><nav class="age-nav sub" aria-label="${AXIS_LABEL[ax]}">${cs.map(comboChip).join('')}</nav>` : ''; }).join('');
  const af = activeFrames(a.feat, list).map(f => f.jump.replace(/^\S+\s/, ''));
  const whoLabel = key === 'baby' ? '0〜1歳の赤ちゃん連れ' : `${a.who}の子ども`;
  files.set(`${a.path}index.html`, featurePage({
    path: a.path, title: a.title,
    description: `${whoLabel}と行きやすい関東・近県のお出かけスポットを${list.length}件、地域別に掲載。${af.join('・')}など、条件で探せます。`,
    h1: a.h1,
    lead: `${whoLabel}と出かけやすいスポットを、地域ごとに${list.length}件まとめました。${af.map(t => `「${t}」`).join('')}の切り口で探せるほか、対象年齢と駐車場の有無も載せています。` + (key === 'baby' ? '授乳室・おむつ替え・ベビーカーの情報は、各施設のページでも確認できます。' : '対象年齢は施設ごとの目安なので、お子さんの様子に合わせて選んでください。'),
    crumbs: [TOP, ['年齢から探す', SITE + 'age/'], [a.crumb, null]], rows: list, feat: Object.assign({}, a.feat, { subNav, statsHtml: ageStats(list) }) }));
  combos.forEach(c => {
    const pth = `${a.path}${c.slug}/`;
    const isPref = c.axis === 'pref';
    const others = ['rain', 'bento', 'parking', 'free'].filter(k => k !== c.ck);
    const sib = [`<a href="${SITE}${a.path}">← ${short}の特集（全${list.length}件）</a>`, ...combos.filter(x => x !== c && x.axis === c.axis).map(comboChip)].join('');
    const place = isPref ? `${c.label}のお出かけスポット` : `${c.label}の関東・近県のお出かけスポット`;
    files.set(`${pth}index.html`, featurePage({
      path: pth, title: isPref ? `${short}の子連れおでかけ｜${c.label}｜おすすめスポット｜おでかけナビ` : `${short}の子連れおでかけ｜${c.label}｜関東・近県のおすすめスポット｜おでかけナビ`,
      description: `${short}と行きやすい、${place}を${c.rowsC.length}件、地域別に掲載。対象年齢と駐車場の有無も載せています。`,
      h1: `${comboEmoji(c)} ${short}と行く、${c.label}${isPref ? 'の' : ''}おでかけ`,
      lead: `${short}の特集に載せているスポットのうち、${c.label}${isPref ? 'にある' : 'と確認できた'}${c.rowsC.length}件を、${isPref ? '一覧' : '地域ごと'}にまとめました。対象年齢は施設ごとの目安なので、お子さんの様子に合わせて選んでください。`,
      crumbs: [TOP, ['年齢から探す', SITE + 'age/'], [a.crumb, SITE + a.path], [c.label, null]], rows: c.rowsC,
      feat: Object.assign({}, a.feat, { subtitle: `${short}の特集から、${c.label}${isPref ? 'の' : ''}スポットだけを集めました`, frames: [], chips: others, statsHtml: ageStats(c.rowsC), subNav: `<nav class="age-nav sub" aria-label="関連ページ">${sib}</nav>` }) }));
    ageCounts.push([`${key}/${c.slug}`, c.rowsC.length]);
    hubEntry.combos.push({ axis: c.axis, label: c.label, emoji: comboEmoji(c), count: c.rowsC.length, url: SITE + pth });
  });
});
console.log('年齢×条件:', comboTable.join(' / '));
// 入り口ページ（age/）。年齢ページのタブ（site-header.js の AGE_NAV）と、年齢ページの定義（AGE_PAGES）がずれていたら知らせる
files.set('age/index.html', hubPage(hubEntries));
files.set('cond/index.html', condHubPage());
AGE_NAV.forEach(([label, href]) => { if (!Object.values(AGE_PAGES).some(a => a.path === href)) warnings.push(`site-header.js の AGE_NAV にある ${href} が、AGE_PAGES にありません（リンク切れ）`); });
Object.values(AGE_PAGES).forEach(a => { if (!AGE_NAV.some(([, href]) => href === a.path)) warnings.push(`AGE_PAGES の ${a.path} が、site-header.js の AGE_NAV にありません（☰メニューとタブに出ません）`); });


// ------------------------------------------------------------------ 検索テーマ特集の生成（9ページ）
const T = { rainy: 'purpose/kanagawa-rainy-day/', indoor: 'purpose/kanagawa-indoor-play/', cold: 'purpose/kanagawa-cold-day/', drive: 'purpose/yokohama-drive-1h/', sib: 'purpose/kanagawa-siblings/',
  hot: 'purpose/kanagawa-hot-day/', baby: 'purpose/kanagawa-baby/', free: 'purpose/kanagawa-free/', short: 'purpose/kanagawa-short-trip/' };
const T_LABEL = { rainy: '☔ 横浜・神奈川の雨の日', indoor: '🧸 横浜・神奈川の室内遊び場', cold: '🧣 神奈川の寒い日のお出かけ', drive: '🚗 横浜から車で1時間以内', sib: '👧👦 兄弟・年齢差のあるお出かけ',
  hot: '☀️ 神奈川の暑い日のお出かけ', baby: '👶 横浜・神奈川の赤ちゃん連れ', free: '🆓 横浜・神奈川の無料スポット', short: '⏱️ 神奈川の2時間以内で楽しめるお出かけ' };
const themeDefs = [];
const kRows = rows.filter(r => r.prefSlug === 'kanagawa');
const has = (s, a) => (s.ages || []).includes(a);
const PREF_NAME = new Map(PREFS);
function orderedGroups(items, keyFn, order, noteFn, fallbackTitle) {
  const m = new Map();
  items.forEach(it => { const k = keyFn(it); if (!m.has(k)) m.set(k, []); m.get(k).push(it); });
  const keys = [...m.keys()].sort((a, b) => { const ia = order.indexOf(a), ib = order.indexOf(b); return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || (m.get(b).length - m.get(a).length); });
  return keys.map((k, i) => ({ id: 'g' + (i + 1), title: k || fallbackTitle, note: noteFn ? noteFn(k) : '', items: m.get(k).sort(nameCmp) }));
}

// ① 雨の日
{
  const list = kRows.filter(r => (r.spot.weather || []).includes('雨'));
  if (!list.length) warnings.push('テーマ特集「神奈川の雨の日」は、該当する施設が0件のため作りませんでした');
  else {
    const items = list.map(r => { const rainOnly = !(r.spot.weather || []).includes('晴れ'); return { row: r, tag: isYokohamaRow(r) ? '横浜市内' : '', why: rainOnly ? '雨の日向けの施設として登録されています。' : '', meta: [parkText(r.spot), accessText(r.spot), stayText(r.spot), priceText(r.spot)] }; });
    const yk = items.filter(it => isYokohamaRow(it.row)).sort(nameCmp), ot = items.filter(it => !isYokohamaRow(it.row)).sort(nameCmp);
    themeDefs.push({ key: 'rainy', path: T.rainy, n: items.length,
      title: `横浜・神奈川の雨の日お出かけ｜雨でも楽しめる子連れスポット${items.length}選｜おでかけナビ`,
      description: `雨でも予定を変えずに出かけられる神奈川県の子連れスポットを${items.length}件掲載。横浜市内とそれ以外に分けて、駐車場・アクセス・滞在の目安・料金を比べられます。`,
      h1: '☔ 横浜・神奈川の雨の日の子連れお出かけ',
      lead: `雨でも予定を変えずに出かけたい日のために、神奈川県の子連れ向けスポットを${items.length}件まとめました。おでかけナビの天候情報で「雨の日でも楽しめる」とされている施設を、横浜市内とそれ以外に分けて並べています。`,
      intro: [
        { h: '雨の日は「着いてからの動き」で選ぶ', html: '雨の日は、駐車場から入口までの距離や、最寄駅からの道のりが負担になりがちです。各施設に、駐車場の有無・最寄駅までのアクセス・滞在の目安・料金を載せているので、出かける前に当日の動きを思い描けます。' },
        { h: '屋内の施設は混む日があります', html: '雨の日は屋内の施設に人が集まりやすくなります。混雑の目安は各施設のページで見られるので、近いところで2〜3か所を比べておくと、当日に行き先を変えやすくなります。' },
        { h: '遊び方で選びたいときは', html: `遊具・展示・ものづくりなど、遊び方と対象年齢を中心に選びたいときは<a href="${SITE}${T.indoor}">横浜・神奈川の室内遊び場</a>のページが向いています。関東・近県の雨の日向け施設は<a href="${SITE}rainy-day/">雨の日特集</a>にあります。` },
      ],
      notes: ['雨の日に向くかどうかは、おでかけナビに登録された天候情報にもとづきます。営業状況や雨天時の対応は、訪問前に公式サイトでご確認ください。'],
      crumbs: [TOP, PURPOSE_TOP, ['横浜・神奈川の雨の日', null]],
      groups: [{ id: 'g1', title: '横浜市内', note: '横浜市の各区にある施設です。', items: yk }, { id: 'g2', title: '横浜市以外の神奈川県', note: '川崎・相模原・湘南・県西・三浦半島などの施設です。', items: ot }].filter(g => g.items.length) });
  }
}

// ② 室内遊び場
{
  const IND = ['室内遊び場', '博物館・科学館', 'ものづくり体験'];
  const list = kRows.filter(r => IND.includes(r.genre));
  if (!list.length) warnings.push('テーマ特集「神奈川の室内遊び場」は、該当する施設が0件のため作りませんでした');
  else {
    const items = list.map(r => ({ row: r, tag: isYokohamaRow(r) ? '横浜市内' : '', why: '', meta: [agesText(r.spot), stayText(r.spot), priceText(r.spot), babyText(r.spot)] }));
    themeDefs.push({ key: 'indoor', path: T.indoor, n: items.length,
      title: `横浜・神奈川の室内遊び場｜子連れで遊べる屋内施設${items.length}選｜おでかけナビ`,
      description: `体を動かす室内遊び場、学べる科学館・博物館、作れるものづくり体験。神奈川県の屋内で遊べる施設${items.length}件を、対象年齢・滞在の目安・料金・赤ちゃん連れの設備つきで掲載。`,
      h1: '🧸 横浜・神奈川の室内遊び場',
      lead: `体を動かして遊ぶ室内遊び場、展示から学べる科学館・博物館、作って持ち帰れるものづくり体験。屋内で過ごせる神奈川県の施設${items.length}件を、遊び方のタイプ別に並べました。`,
      intro: [
        { h: '3つのタイプから選ぶ', html: '室内遊び場は遊具で思いきり動きたい日、科学館・博物館は展示や体験で興味を広げたい日、ものづくり体験は完成品が手元に残る体験をしたい日に向いています。' },
        { h: '年齢と設備を先に確認', html: '遊べる年齢や滞在の目安は、施設によって大きく違います。各施設に、対象年齢・滞在の目安・料金と、登録されている赤ちゃん連れ向けの設備（おむつ替え・授乳室など）を載せました。' },
        { h: '天気で迷っているときは', html: `雨の日の動きやすさ（駐車場・アクセス）から選ぶなら<a href="${SITE}${T.rainy}">雨の日のページ</a>、寒さを避けたいなら<a href="${SITE}${T.cold}">寒い日のページ</a>が参考になります。` },
      ],
      notes: ['対象年齢・料金・滞在の目安は、おでかけナビに登録された情報です。最新の内容は公式サイトでご確認ください。'],
      crumbs: [TOP, PURPOSE_TOP, ['横浜・神奈川の室内遊び場', null]],
      groups: orderedGroups(items, it => it.row.genre, IND, g => ({ '室内遊び場': '遊具・アスレチック・ボール遊びなどで体を動かせる施設', '博物館・科学館': '展示・体験・プラネタリウムなどで学べる施設', 'ものづくり体験': '工作・料理・クラフトなどの体験ができる施設' })[g] || '') });
  }
}

// ③ 寒い日（comfort は推定値。source/confidence を見て、信頼度が「低」のものは載せない）
{
  const ORDER = ['温泉・スパ', '水族館', '工場見学', '果物狩り・収穫体験', '室内遊び場', '博物館・科学館', 'ものづくり体験'];
  const list = kRows.filter(r => r.spot.comfort && typeof r.spot.comfort.cold === 'number' && r.spot.comfort.cold >= 4 && r.spot.comfort.confidence !== '低');
  if (!list.length) warnings.push('テーマ特集「神奈川の寒い日」は、comfort（寒さの目安）のある施設が0件のため作りませんでした（data/spots.json に comfort が必要です）');
  else {
    const items = list.map(r => { const c = r.spot.comfort; return { row: r, tag: isYokohamaRow(r) ? '横浜市内' : '', why: `寒い日の過ごしやすさ：${c.cold >= 5 ? 'とても高い' : '高い'}（目安）。${coldBasis(c).length ? '根拠：' + coldBasis(c).join('・') : ''}`, meta: [priceText(r.spot), stayText(r.spot), parkText(r.spot), accessText(r.spot)], _c: c.cold }; });
    const groups = orderedGroups(items, it => ORDER.includes(it.row.genre) ? it.row.genre : 'その他の施設', ORDER, g => ({ '温泉・スパ': '体を温めながら過ごせる施設です。湯冷めに気をつけて、上着と着替えを多めに。', '水族館': '館内で長く過ごしやすい施設です。', '工場見学': '屋内の見学が中心の施設です。', '果物狩り・収穫体験': 'ハウスなど屋内で楽しめる体験が中心の施設です。', '室内遊び場': '屋内で体を動かせる施設です。', '博物館・科学館': '館内で展示や体験を楽しめる施設です。', 'ものづくり体験': '屋内で作る体験ができる施設です。' })[g] || '');
    groups.forEach(g => g.items.sort((a, b) => (b._c - a._c) || nameCmp(a, b)));
    themeDefs.push({ key: 'cold', path: T.cold, n: items.length,
      title: `神奈川の寒い日お出かけ｜冬でも子連れで過ごしやすいスポット${items.length}選｜おでかけナビ`,
      description: `冬や寒い日でも子連れで過ごしやすい神奈川県の施設を${items.length}件掲載。温泉・水族館・工場見学・室内遊び場などを、寒い日の過ごしやすさの目安つきで紹介します。`,
      h1: '🧣 神奈川の寒い日でも楽しめる子連れお出かけスポット',
      lead: `冷たい風の日や冬休みでも、親子で長く過ごしやすい神奈川県の施設を${items.length}件選びました。屋内中心の施設に加え、温泉や水族館、工場見学など、冬ならではの選び方ができる施設から順に並べています。`,
      intro: [
        { h: '寒い日は「外にいる時間」が短いほど楽', html: '外遊びが中心の施設は、寒い日には滞在が短くなりがちです。ここでは、屋内エリアがある・全面屋根・温水プールや足湯があるといった登録情報から、寒い日でも長く過ごせそうな施設を選んでいます。' },
        { h: '体を温められる場所と着替え', html: '温泉・スパや足湯、温水プールのある施設は、体を温めながら過ごせます。汗冷えや湯冷めを防ぐため、上着と着替えは多めに持っていくと安心です。' },
        { h: '室内遊び場の一覧との違い', html: `遊び方や対象年齢から選ぶなら<a href="${SITE}${T.indoor}">室内遊び場のページ</a>です。このページは寒い日の過ごしやすさで選んでいるので、温泉・水族館・工場見学・果物狩りなども含めています。` },
      ],
      notes: ['「過ごしやすさ」は、施設のジャンル・屋内エリア・屋根の有無などの登録情報から出した推定の目安です。館内の暖房や実際の寒さを保証するものではありません。今後、精度を上げていきます。', '営業状況や休業日は、訪問前に公式サイトでご確認ください。'],
      crumbs: [TOP, PURPOSE_TOP, ['神奈川の寒い日のお出かけ', null]], groups });
  }
}

// ④ 横浜から車で1時間以内（アプリの deriveCarMinutes と同じ計算。出発地＝横浜駅）
{
  const car = loadCarMinutes();
  if (!car) warnings.push('テーマ特集「横浜から車で1時間以内」は、アプリ（index.html）の所要時間の計算を読み込めなかったため作りませんでした');
  else {
    const items = [];
    rows.forEach(r => { const s = r.spot; if (typeof s.lat !== 'number' || typeof s.lng !== 'number') return; const m = car(s); if (typeof m === 'number' && m <= 60) items.push({ row: r, m, areaPrefix: (PREF_NAME.get(r.prefSlug) || '') + '・', why: m <= 3 ? '横浜駅のごく近くです（おでかけナビの推定）' : `横浜駅から車で約${m}分（おでかけナビの推定）`, meta: [parkText(s), priceText(s), stayText(s), accessText(s)] }); });
    if (!items.length) warnings.push('テーマ特集「横浜から車で1時間以内」は、該当する施設が0件のため作りませんでした');
    else {
      const band = it => (it.m <= 30 ? '車で30分以内' : it.m <= 45 ? '車で31〜45分' : '車で46〜60分');
      const groups = orderedGroups(items, band, ['車で30分以内', '車で31〜45分', '車で46〜60分'], () => '横浜駅から出発した場合の推定です。').map(g => { g.items.sort((a, b) => (a.m - b.m) || nameCmp(a, b)); return g; });
      themeDefs.push({ key: 'drive', path: T.drive, n: items.length,
        title: `横浜から車で1時間以内の子連れお出かけスポット${items.length}件｜日帰りドライブ｜おでかけナビ`,
        description: `横浜駅から車でおおむね1時間以内（推定）の子連れスポットを${items.length}件掲載。車で30分以内・45分以内・60分以内に分けて、駐車場の有無や料金・滞在の目安も比べられます。`,
        h1: '🚗 横浜から車で1時間以内の子連れお出かけスポット',
        lead: `横浜駅を出発地にして、車でおおむね1時間以内に行ける施設を${items.length}件まとめました。所要時間は、おでかけナビのアプリで出発地を決めたときと同じ推定方法で計算した目安です。日帰りのドライブ先選びにどうぞ。`,
        intro: [
          { h: '所要時間の目安の出し方', html: '施設までの直線距離から道路の距離を推定し、距離に応じた平均速度で時間を計算しています。東京湾の対岸（千葉方面）は、アクアラインを通る場合の時間も考慮しています。' },
          { h: '駐車場の有無も確認を', html: '各施設に駐車場の有無を載せました。「駐車場なし」の施設は、近くのコインパーキングや電車での移動も検討してください。' },
          { h: '出発地を変えて探したいとき', html: `横浜駅以外から出かけるなら、おでかけナビで出発地を設定すると、お住まいの場所からの所要時間で絞り込めます。神奈川県の施設をエリアで見るなら<a href="${SITE}kanagawa/">神奈川県の一覧</a>が便利です。` },
        ],
        notes: ['所要時間は直線距離から推定した目安で、実際の道路・渋滞・時間帯・高速道路の利用によって変わります。実際には1時間を超える場合があるので、出発前に地図アプリなどでご確認ください。', '位置情報（座標）が未登録の施設は所要時間を計算できないため、このページには含まれていません。'],
        crumbs: [TOP, PURPOSE_TOP, ['横浜から車で1時間以内', null]], groups });
    }
  }
}

// ⑤ 兄弟・年齢差（対象年齢に「2-3歳」と「高学年」の両方が登録されている施設）
{
  const list = kRows.filter(r => has(r.spot, '2-3歳') && has(r.spot, '高学年'));
  if (!list.length) warnings.push('テーマ特集「兄弟・年齢差」は、該当する施設が0件のため作りませんでした');
  else {
    const items = list.map(r => { const lim = Array.isArray(r.spot.rideLimits) && r.spot.rideLimits.length; return { row: r, tag: isYokohamaRow(r) ? '横浜市内' : '', why: lim ? '年齢・身長などの制限がある設備があります。内容は施設のページで確認できます。' : '', meta: [agesText(r.spot), stayText(r.spot), priceText(r.spot), parkText(r.spot)] }; });
    const ORDER = ['公園', '果物狩り・収穫体験', '博物館・科学館', 'おでかけスポット', '花の名所', 'プール・海', '室内遊び場', 'ものづくり体験'];
    themeDefs.push({ key: 'sib', path: T.sib, n: items.length,
      title: `兄弟・年齢差のあるお出かけ｜幼児と小学生が一緒に楽しめる神奈川${items.length}選｜おでかけナビ`,
      description: `3歳くらいの下の子と小学校高学年の上の子が一緒に行ける神奈川県の施設を${items.length}件掲載。対象年齢に2〜3歳と高学年の両方がある施設を、料金・滞在の目安つきで紹介します。`,
      h1: '👧👦 兄弟・年齢差のある子どもと行く神奈川のお出かけスポット',
      lead: `3歳くらいの下の子と、小学校高学年の上の子。年齢の離れた兄弟が一緒に出かけられる神奈川県の施設を${items.length}件まとめました。対象年齢に「2-3歳」と「高学年」の両方が登録されている施設だけを載せています。`,
      intro: [
        { h: '年齢差のある兄弟のお出かけで困ること', html: '年齢が離れていると、下の子の体力や待ち時間に合わせると上の子が物足りず、上の子に合わせると下の子が疲れてしまうことがあります。ここでは、登録データで両方の年齢が対象に入っている施設だけを選びました。' },
        { h: '年齢・身長の制限に注意', html: '乗り物や遊具に年齢・身長の制限がある施設は、その旨を示しています。制限の内容は各施設のページで確認できます。' },
        { h: '天気が悪い日・寒い日は', html: `<a href="${SITE}${T.indoor}">室内遊び場のページ</a>や<a href="${SITE}${T.rainy}">雨の日のページ</a>から、屋内で過ごせる施設も探せます。` },
      ],
      notes: ['対象年齢はおでかけナビに登録された情報です。実際に遊べる範囲や制限は、訪問前に公式サイトでご確認ください。'],
      crumbs: [TOP, PURPOSE_TOP, ['兄弟・年齢差のあるお出かけ', null]],
      groups: orderedGroups(items, it => it.row.genre, ORDER, () => '') });
  }
}

// ⑥ 暑い日（comfort は推定値。信頼度が「低」のものは載せない。寒い日と同じ作り方）
{
  const ORDER = ['室内遊び場', '博物館・科学館', 'ものづくり体験', 'プール・海', '水族館', '工場見学'];
  const list = kRows.filter(r => r.spot.comfort && typeof r.spot.comfort.hot === 'number' && r.spot.comfort.hot >= 4 && r.spot.comfort.confidence !== '低');
  if (!list.length) warnings.push('テーマ特集「神奈川の暑い日」は、comfort（暑さの目安）のある施設が0件のため作りませんでした');
  else {
    const items = list.map(r => { const c = r.spot.comfort; return { row: r, tag: isYokohamaRow(r) ? '横浜市内' : '', _c: c.hot,
      why: `暑い日の過ごしやすさ：${c.hot >= 5 ? 'とても高い' : '高い'}（目安）。${hotBasis(c).length ? '根拠：' + hotBasis(c).join('・') : ''}`,
      meta: [priceText(r.spot), stayText(r.spot), parkText(r.spot), accessText(r.spot)] }; });
    const groups = orderedGroups(items, it => ORDER.includes(it.row.genre) ? it.row.genre : 'その他の施設', ORDER, g => ({ '室内遊び場': '屋内で体を動かせる施設です。', '博物館・科学館': '館内で過ごせる展示・体験の施設です。', 'ものづくり体験': '屋内で作る体験が中心の施設です。', 'プール・海': '水遊びで涼める施設です。営業期間は公式サイトで確認してください。', '水族館': '館内で長く過ごしやすい施設です。', '工場見学': '屋内の見学が中心の施設です。' })[g] || '');
    groups.forEach(g => g.items.sort((a, b) => (b._c - a._c) || nameCmp(a, b)));
    themeDefs.push({ key: 'hot', path: T.hot, n: items.length,
      title: `神奈川の暑い日お出かけ｜夏でも子連れで過ごしやすいスポット${items.length}選｜おでかけナビ`,
      description: `真夏や暑い日でも子連れで過ごしやすい神奈川県の施設を${items.length}件掲載。屋内の遊び場・科学館・ものづくり体験・水遊びなどを、暑い日の過ごしやすさの目安つきで紹介します。`,
      h1: '☀️ 神奈川の暑い日でも楽しめる子連れお出かけスポット',
      lead: `真夏の日差しや猛暑の日でも、親子で長く過ごしやすい神奈川県の施設を${items.length}件選びました。屋内で過ごせる施設に加え、水遊びで涼める施設も含め、過ごしやすさの目安が高いものから順に並べています。`,
      intro: [
        { h: '暑い日は「日向にいる時間」が短いほど楽', html: '炎天下の外遊びは、子どもの体力を急に奪います。ここでは、屋内エリアがある・空調の記載がある・水遊びができるといった登録情報から、暑い日でも長く過ごせそうな施設を選んでいます。' },
        { h: '水遊びの施設は営業期間に注意', html: 'プールや海などの水遊び施設は、夏季だけの営業のものがあります。営業期間と、水着・着替えなどの持ち物は、お出かけ前に公式サイトで確認してください。' },
        { h: '寒い日・雨の日のページとの違い', html: `冬の過ごしやすさで選ぶなら<a href="${SITE}${T.cold}">寒い日のページ</a>、雨の日の動きやすさで選ぶなら<a href="${SITE}${T.rainy}">雨の日のページ</a>が参考になります。` },
      ],
      notes: ['「過ごしやすさ」は、施設のジャンル・屋内エリア・空調や屋根の有無などの登録情報から出した推定の目安です。館内の冷房の効き具合や実際の暑さを保証するものではありません。', '営業状況や休業日は、訪問前に公式サイトでご確認ください。'],
      crumbs: [TOP, PURPOSE_TOP, ['神奈川の暑い日のお出かけ', null]], groups });
  }
}

// ⑦ 赤ちゃん連れ（0〜1歳。全国の「赤ちゃん向け特集」と同じ判定（isBaby）で、神奈川県の施設に絞る）
{
  const list = kRows.filter(r => isBaby(r.spot));
  if (!list.length) warnings.push('テーマ特集「神奈川の赤ちゃん連れ」は、該当する施設が0件のため作りませんでした');
  else {
    const nurseText = s => ((s.babyFacility || {}).nursingRoom === 'yes' ? '授乳室あり' : null);
    const strollerText = s => (s.strollerRental ? 'ベビーカー貸出あり' : null);
    const items = list.map(r => ({ row: r, tag: isYokohamaRow(r) ? '横浜市内' : '', why: '', meta: [agesText(r.spot), nurseText(r.spot), strollerText(r.spot), parkText(r.spot), stayText(r.spot), priceText(r.spot), babyText(r.spot)] }));
    const yk = items.filter(it => isYokohamaRow(it.row)).sort(nameCmp), ot = items.filter(it => !isYokohamaRow(it.row)).sort(nameCmp);
    themeDefs.push({ key: 'baby', path: T.baby, n: items.length,
      title: `横浜・神奈川の赤ちゃん連れお出かけ｜0〜1歳と行けるスポット${items.length}選｜おでかけナビ`,
      description: `0〜1歳の赤ちゃんと行ける神奈川県の施設を${items.length}件掲載。横浜市内とそれ以外に分けて、授乳室・ベビーカー貸出・駐車場などの情報つきで紹介します。`,
      h1: '👶 横浜・神奈川の赤ちゃん連れお出かけスポット',
      lead: `0〜1歳の赤ちゃんと行ける神奈川県の施設を${items.length}件まとめました。対象年齢に「0〜1歳」が登録されている施設を、横浜市内とそれ以外に分けて並べています。授乳室やベビーカー貸出など、登録されている設備の情報も載せました。`,
      intro: [
        { h: '赤ちゃん連れは「設備」を先に確認', html: '授乳室やおむつ替えの場所、ベビーカーで回れるかどうかで、お出かけの負担は大きく変わります。各施設に、登録されている授乳室・ベビーカー貸出の情報を載せています。設備の詳しい場所や使える時間は、施設のページや公式サイトで確認してください。' },
        { h: '行く時間帯と移動手段', html: '駐車場の有無と滞在の目安も載せているので、お昼寝の時間や移動手段に合わせて選べます。' },
        { h: '関東・近県から探すとき', html: `神奈川県以外も含めて探すなら<a href="${SITE}baby/">赤ちゃん向け特集</a>が便利です。雨の日の動きやすさで選ぶなら<a href="${SITE}${T.rainy}">雨の日のページ</a>もどうぞ。` },
      ],
      notes: ['対象年齢・設備の情報は、おでかけナビに登録された内容です。最新の内容は公式サイトでご確認ください。'],
      crumbs: [TOP, PURPOSE_TOP, ['横浜・神奈川の赤ちゃん連れ', null]],
      groups: [{ id: 'g1', title: '横浜市内', note: '横浜市の各区にある施設です。', items: yk }, { id: 'g2', title: '横浜市以外の神奈川県', note: '川崎・相模原・湘南・県西・三浦半島などの施設です。', items: ot }].filter(g => g.items.length) });
  }
}

// ⑧ 無料（神奈川県の「入園・入館が無料」の施設。全国の「無料スポット特集」と同じ判定（isFree））
{
  const ORDER = ['公園', '室内遊び場', '花の名所', '博物館・科学館', 'プール・海', '工場見学', 'おでかけスポット'];
  const list = kRows.filter(r => isFree(r.spot));
  if (!list.length) warnings.push('テーマ特集「神奈川の無料スポット」は、該当する施設が0件のため作りませんでした');
  else {
    const items = list.map(r => ({ row: r, tag: isYokohamaRow(r) ? '横浜市内' : '', why: '', meta: [agesText(r.spot), parkText(r.spot), accessText(r.spot), stayText(r.spot), priceText(r.spot)] }));
    themeDefs.push({ key: 'free', path: T.free, n: items.length,
      title: `横浜・神奈川の無料で遊べる子連れスポット${items.length}選｜おでかけナビ`,
      description: `入園・入館が無料の神奈川県の子連れスポットを${items.length}件掲載。公園・室内遊び場・花の名所などを、駐車場・アクセス・滞在の目安つきで紹介します。`,
      h1: '🆓 横浜・神奈川の無料で遊べる子連れスポット',
      lead: `入園・入館が無料の神奈川県のスポットを${items.length}件まとめました。公園や広場、室内の遊び場など、お財布を気にせず出かけられる場所を、種類別に並べています。`,
      intro: [
        { h: '「無料」の意味', html: 'ここでの無料は、おでかけナビに登録された料金情報で、入園・入館が無料とされている施設です。園内の乗り物・体験・駐車場などが有料の場合があります。' },
        { h: '無料でも確認したいこと', html: '無料の施設は、休日に混み合うことがあります。駐車場の有無とアクセスを載せているので、行き方の参考にしてください。' },
        { h: '関東・近県から探すとき', html: `神奈川県以外も含めて探すなら<a href="${SITE}free/">無料スポット特集</a>が便利です。` },
      ],
      notes: ['料金は変わることがあります。お出かけ前に公式サイトで確認してください。'],
      crumbs: [TOP, PURPOSE_TOP, ['横浜・神奈川の無料スポット', null]],
      groups: orderedGroups(items, it => it.row.genre, ORDER, () => '') });
  }
}

// ⑨ 2時間以内（神奈川県で、滞在の目安が2時間以内の施設）
{
  const mx = s => (s.stayTime && typeof s.stayTime.maxMinutes === 'number' ? s.stayTime.maxMinutes : null);
  const list = kRows.filter(r => mx(r.spot) !== null && mx(r.spot) <= 120);
  if (!list.length) warnings.push('テーマ特集「神奈川の2時間以内」は、滞在の目安が登録された施設が0件のため作りませんでした');
  else {
    const items = list.map(r => ({ row: r, tag: isYokohamaRow(r) ? '横浜市内' : '', m: mx(r.spot), why: '', meta: [agesText(r.spot), stayText(r.spot), priceText(r.spot), parkText(r.spot), accessText(r.spot)] }));
    const band = it => (it.m <= 60 ? '1時間以内' : it.m <= 90 ? '1.5時間以内' : '2時間以内');
    const groups = orderedGroups(items, band, ['1時間以内', '1.5時間以内', '2時間以内'], g => ({ '1時間以内': '滞在の目安が最大1時間の施設です。', '1.5時間以内': '滞在の目安が最大1時間半の施設です。', '2時間以内': '滞在の目安が最大2時間の施設です。' })[g] || '');
    groups.forEach(g => g.items.sort(nameCmp));
    themeDefs.push({ key: 'short', path: T.short, n: items.length,
      title: `神奈川の2時間以内で楽しめる子連れお出かけ｜短時間スポット${items.length}選｜おでかけナビ`,
      description: `滞在の目安が2時間以内の神奈川県の子連れスポットを${items.length}件掲載。半日のお出かけやお昼寝前後、習い事の前後にも使える施設を、滞在時間別に紹介します。`,
      h1: '⏱️ 神奈川の2時間以内で楽しめる子連れお出かけスポット',
      lead: `滞在の目安が2時間以内の神奈川県の施設を${items.length}件まとめました。午前だけ・午後だけのお出かけや、お昼寝の前後、ほかの予定との合間にも使えます。滞在の目安の短い順に並べています。`,
      intro: [
        { h: '短時間のお出かけが向くとき', html: '赤ちゃんや小さな子どもは、長い時間は疲れてしまうことがあります。滞在の目安が短い施設を選ぶと、お昼寝の時間や、ほかの予定との合間にも組み込みやすくなります。' },
        { h: '滞在の目安について', html: '滞在の目安は、おでかけナビに登録された時間です。混雑や、お子さんの興味によって長くも短くもなります。' },
        { h: '1日遊びたいときは', html: `1日たっぷり遊べる施設は、<a href="${SITE}kanagawa/">神奈川県の一覧</a>から探せます。` },
      ],
      notes: ['滞在の目安・料金は、おでかけナビに登録された情報です。最新の内容は公式サイトでご確認ください。'],
      crumbs: [TOP, PURPOSE_TOP, ['神奈川の2時間以内で楽しめるお出かけ', null]], groups });
  }
}

// 関連リンク（作ったテーマ同士・エリア・既存の特集）を付けて出力
{
  const built = new Set(themeDefs.map(d => d.key));
  const EXTRA = { rainy: [['rainy-day/', '☔ 雨の日特集'], ['purpose/indoor/', '🧸 室内遊び場特集']], indoor: [['purpose/indoor/', '🧸 室内遊び場特集'], ['purpose/museum/', '🔬 博物館・科学館特集'], ['purpose/craft/', '🎨 ものづくり体験特集']], cold: [['purpose/onsen/', '♨️ 温泉・スパ特集'], ['purpose/aquarium/', '🐠 水族館特集'], ['purpose/factory/', '🏭 工場見学特集']], drive: [['tokyo/', '東京都の施設一覧'], ['purpose/park/', '🌳 公園特集']], sib: [['purpose/park/', '🌳 公園特集'], ['purpose/fruit-picking/', '🍓 果物狩り・収穫体験特集']] };
  themeDefs.forEach(d => {
    const others = Object.keys(T).filter(k => k !== d.key && built.has(k)).map(k => `<a href="${SITE}${T[k]}">${T_LABEL[k]}</a>`);
    const extra = (EXTRA[d.key] || []).filter(([p]) => !/^purpose\/(.+)\/$/.test(p) || counts.some(([pp]) => `purpose/${pp.slug}/` === p) || !p.startsWith('purpose/')).map(([p, l]) => `<a href="${SITE}${p}">${l}</a>`);
    const relatedHtml = `<div class="related">
<div class="related-title">🧭 あわせて見たいテーマ別ページ</div>
<div class="quick-links">
${others.join('\n')}
</div>
</div>
<div class="related">
<div class="related-title">📍 エリア・目的から探す</div>
<div class="quick-links">
<a href="${SITE}kanagawa/">神奈川県の施設一覧</a>
<a href="${SITE}purpose/">🎯 目的から探す</a>
${extra.join('\n')}
</div>
</div>`;
    files.set(`${d.path}index.html`, themePage(Object.assign({}, d, { relatedHtml })));
  });
  // 既存の「目的から探す」「雨の日」から、新しい5ページへ内部リンクを張る
  if (themeDefs.length) {
    const block = `<div class="related">\n<div class="related-title">📍 地域×お悩みから探す（横浜・神奈川）</div>\n<div class="quick-links">\n${themeDefs.map(d => `<a href="${SITE}${d.path}">${T_LABEL[d.key]}</a>`).join('\n')}\n</div>\n</div>\n`;
    const pi = files.get('purpose/index.html'), mark = '<div class="related">\n<div class="related-title">条件から探す</div>';
    if (pi && pi.includes(mark)) files.set('purpose/index.html', pi.replace(mark, block + mark)); else warnings.push('「目的から探す」ページに新しい特集へのリンクを入れられませんでした（ひな形が変わった？）');
    const ri = files.get('rainy-day/index.html'), rd = themeDefs.find(d => d.key === 'rainy');
    if (rd && ri && ri.includes('<div class="cta-box">')) files.set('rainy-day/index.html', ri.replace('<div class="cta-box">', `<nav class="quick-links">\n<a href="${SITE}${rd.path}">${T_LABEL.rainy}（神奈川に絞った特集）</a>\n</nav>\n<div class="cta-box">`));
  }
}

// 入り口ページのリンク先が、この生成で作られていなければ知らせる（リンク切れ・書き間違いの検出）
COND_GROUPS.forEach(([, ls]) => ls.forEach(([l, p]) => { if (!files.has(p + 'index.html')) warnings.push(`site-header.js の COND_GROUPS にある ${p}（${l}）が、このツールでは作られていません（他のツールで作っていれば問題なし）`); }));
fs.rmSync(OUT, { recursive: true, force: true });
for (const [rel, body] of files) { const p = path.join(OUT, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, body); }
warnings.forEach(w => console.error('注意: ' + w));
console.log(`${files.size} ファイルを ${path.relative(process.cwd(), OUT) || OUT}/ に生成しました（目的別 ${counts.length}／雨の日 ${rain.length}件／無料 ${free.length}件／赤ちゃん ${baby.length}件／年齢別 ${ageCounts.map(([k, n]) => `${k} ${n}件`).join('・')}／テーマ特集 ${themeDefs.length}ページ）`);
