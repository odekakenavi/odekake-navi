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
const { SITE_HEADER_CSS, SITE_HEADER } = require('./site-header.js'); // 共通ヘッダー（ロゴ・☰・×）

const SITE = 'https://odekakenavi.github.io/odekake-navi/';
const argv = process.argv.slice(2);
const outI = argv.indexOf('--out');
const OUT = path.resolve(outI >= 0 && argv[outI + 1] ? argv[outI + 1] : '_build_feature');

// 都道府県の並び（スラッグ→表示名）
const PREFS = [['tokyo', '東京都'], ['kanagawa', '神奈川県'], ['saitama', '埼玉県'], ['chiba', '千葉県'], ['ibaraki', '茨城県'], ['tochigi', '栃木県'], ['gunma', '群馬県'], ['yamanashi', '山梨県'], ['shizuoka', '静岡県'], ['fukushima', '福島県'], ['nagano', '長野県']];

// 目的別ページの設定（genre は deriveCategory の結果＝GENRES の名前）。順番が「目的から探す」の並び。
const PURPOSES = [
  { slug: 'zoo', genre: '動物園', icon: '🐼', label: '動物園', noun: '動物園', feature: 'zoo' }, // feature: 特徴つきページ（FEATURES）で作る
  { slug: 'aquarium', genre: '水族館', icon: '🐠', label: '水族館', noun: '水族館' },
  { slug: 'indoor', genre: '室内遊び場', icon: '🧸', label: '室内遊び場', noun: '室内遊び場' },
  { slug: 'park', genre: '公園', icon: '🌳', label: '公園', noun: '公園' },
  { slug: 'museum', genre: '博物館・科学館', icon: '🔬', label: '博物館・科学館', noun: '博物館・科学館' },
  { slug: 'amusement', genre: '遊園地・テーマパーク', icon: '🎡', label: '遊園地・テーマパーク', noun: '遊園地・テーマパーク' },
  { slug: 'fruit-picking', genre: '果物狩り・収穫体験', icon: '🍓', label: '果物狩り・収穫体験', noun: '果物狩り・収穫体験' },
  { slug: 'onsen', genre: '温泉・スパ', icon: '♨️', label: '温泉・スパ', noun: '温泉・スパ' },
  { slug: 'ranch', genre: '牧場', icon: '🐮', label: '牧場', noun: '牧場' },
  { slug: 'athletic', genre: 'アスレチック・アウトドア', icon: '🌲', label: 'アスレチック・アウトドア', noun: 'アスレチック' },
  { slug: 'craft', genre: 'ものづくり体験', icon: '🎨', label: 'ものづくり体験', noun: 'ものづくり体験' },
  { slug: 'pool', genre: 'プール・海', icon: '🏊', label: 'プール・海', noun: 'プール・海' },
  { slug: 'flower', genre: '花の名所', icon: '🌼', label: '花の名所', noun: '花の名所' },
  { slug: 'factory', genre: '工場見学', icon: '🏭', label: '工場見学', noun: '工場見学' },
  { slug: 'snow', genre: '雪遊び・スケート', icon: '⛄', label: '雪遊び・スケート', noun: '雪遊びスポット・スケート場' },
  { slug: 'other', genre: 'おでかけスポット', icon: '📍', label: 'その他のおでかけスポット', noun: 'おでかけスポット' },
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
function themePage({ path: pagePath, title, description, h1, lead, intro, notes, crumbs, groups, relatedHtml }) {
  const url = SITE + pagePath;
  const all = groups.flatMap(g => g.items);
  const itemLd = ld({ '@context': 'https://schema.org', '@type': 'ItemList', name: h1.replace(/^\S+\s/, ''), numberOfItems: all.length,
    itemListElement: all.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.row.spot.name, url: SITE + it.row.slug + '/' })) });
  const crumbHtml = crumbs.map((c, i) => (i < crumbs.length - 1 ? `<a href="${c[1]}">${esc(c[0])}</a>` : esc(c[0]))).join(' ／ ');
  const chips = groups.length > 1 ? `<nav class="quick-links">\n${groups.map(g => `<a href="#${g.id}">${esc(g.title)}（${g.items.length}）</a>`).join('\n')}\n</nav>` : '';
  const sections = groups.map(g => `<section class="region-section" id="${g.id}">
<h2 class="region-section-title">${esc(g.title)}<span class="cnt">${g.items.length}件</span></h2>
${g.note ? `<p class="group-note">${esc(g.note)}</p>` : ''}
<ul class="spot-list">
${g.items.map(it => `<li>
<a href="${SITE}${it.row.slug}/">${esc(it.row.spot.name)}</a>
<div class="area">${esc((it.areaPrefix || '') + it.row.spot.area)}${it.row.genre ? `｜${esc(it.row.genre)}` : ''}</div>
${(it.why || it.tag) ? `<div class="spot-why">${it.tag ? `<span class="spot-tag">${esc(it.tag)}</span>` : ''}${esc(it.why || '')}</div>` : ''}
<div class="spot-meta">${it.meta.filter(Boolean).map(esc).join('／')}</div>
</li>`).join('\n')}
</ul>
</section>`).join('\n');
  const introHtml = `<div class="intro">\n${intro.map(x => `<h2>${esc(x.h)}</h2>\n<p>${x.html}</p>`).join('\n')}\n</div>`;
  const searchCta = `<div class="cta-box">
<div class="t">🔎 条件を絞って探したいとき</div>
<div class="d">出発地・子どもの年齢・天気・所要時間などで、おでかけナビの検索から絞り込めます</div>
<a class="btn" href="${SITE}">おでかけナビで検索する</a>
</div>`;
  return head({ title, description, url }).replace('</style>', THEME_CSS + '\n</style>') + `<body>
${SITE_HEADER}
<nav class="breadcrumb">
${crumbHtml}</nav>
${breadcrumbLd(crumbs.map((c, i) => [c[0], i < crumbs.length - 1 ? c[1] : undefined]))}
<main>
<span class="count-badge">掲載スポット数：${all.length}件</span>
<h1>${esc(h1)}</h1>
<p class="lead">${esc(lead)}</p>
${introHtml}
${notes.map(n => `<div class="disclaimer">${esc(n)}</div>`).join('\n')}
${chips}
${sections}
${searchCta}
${cta}
${relatedHtml}
${itemLd}
${footer}
</main>
<script src="/odekake-navi/site-ui.js" defer></script>
</body>
</html>
`;
}

// ------------------------------------------------------------------ 特徴つき目的別ページ（動物園など）
// PURPOSES の feature に名前を入れたジャンルは、普通の一覧ではなく、下の FEATURES の定義でこのページを作る。
//   ・一番上に、トップページで使っているカテゴリー画像（img/cat-<catImg>.webp）を置く
//   ・色付きの強調枠（frames）… 施設データにある項目だけで判定する（推測で補わない）
//   ・地域ナビ・条件の絞り込み・地域別の一覧
// 新しいジャンルに広げるときは、PURPOSES に feature を足し、FEATURES に同じ名前の定義を足すだけ。
const FEATURES = {
  zoo: {
    catImg: 'zoo', // img/cat-zoo.webp
    subtitle: '子連れで行きたい関東・近県の動物園まとめ',
    frames: [
      { k: 'rain', cls: 'rain', jump: '🌧️ 雨の日でも楽しめる', title: '🌧️ 雨の日でも楽しめる', sub: 'おでかけナビの天気の目安に「雨」も入っている動物園です。雨具の準備や園内の様子は、お出かけ前に公式サイトで確認してください。', test: s => (s.weather || []).includes('雨'), badge: '🌧️ 雨の日OK' },
      { k: 'babystroller', cls: 'baby', jump: '👶 0〜1歳＋ベビーカー貸出', title: '👶 0〜1歳から＋ベビーカー貸出', sub: '対象年齢が0〜1歳からで、ベビーカーの貸出があると確認できた動物園です。', test: s => (s.ages || []).includes('0-1歳') && !!s.strollerRental, badge: null },
      { k: 'bento', cls: 'bento', jump: '🍙 お弁当OK', title: '🍙 お弁当OK', sub: 'お弁当を食べられると確認できた動物園です。', test: s => (s.food || {}).bento === 'ok', badge: '🍙 お弁当OK' },
      { k: 'touch', cls: 'touch', jump: '🐰 ふれあい・えさやり', title: '🐰 ふれあい・えさやり', sub: '説明に、ふれあいやえさやりの体験があると書かれている動物園です。', test: s => /ふれあい|えさ|エサ|餌/.test((s.desc || '') + (s.tip || '')), badge: '🐰 ふれあい' },
    ],
    // 絞り込みボタン（frames の k と同じものは、その枠と同じ判定）
    chips: [['rain', '🌧️ 雨の日OK'], ['age01', '👶 0〜1歳から'], ['stroller', '🍼 ベビーカー貸出'], ['bento', '🍙 お弁当OK'], ['touch', '🐰 ふれあい'], ['parking', '🚗 駐車場あり']],
  },
};
const EXTRA_TESTS = { age01: s => (s.ages || []).includes('0-1歳'), stroller: s => !!s.strollerRental, parking: s => s.parking === 'yes' };
const AGE_ORDER = ['0-1歳', '2-3歳', '4-6歳', '低学年', '高学年'];
const ageLabel = s => { const a = AGE_ORDER.filter(g => (s.ages || []).includes(g)); return a.length ? (a.length === 1 ? a[0] : `${a[0]}〜${a[a.length - 1]}`) : ''; };
const FEATURE_CSS = `.cat-hero{display:block;width:100%;max-width:760px;margin:0 auto;aspect-ratio:16/9;object-fit:cover;background:#EAF3E0}
.cat-hero-wrap{max-width:760px;margin:0 auto;padding:12px 16px 0}
.cat-hero-wrap .cat-hero{border-radius:16px}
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
.fc-rain{--fc:#3B82D6;--fb:#EAF3FF;--fs:rgba(59,130,214,.25);--fx:#1F5FA8}
.fc-baby{--fc:#D6568A;--fb:#FDEEF4;--fs:rgba(214,86,138,.25);--fx:#A8386A}
.fc-bento{--fc:#E08A1E;--fb:#FFF4E3;--fs:rgba(224,138,30,.25);--fx:#9A5A0A}
.fc-touch{--fc:#2E9A4F;--fb:#EAF7EC;--fs:rgba(46,154,79,.25);--fx:#1F7038}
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

function featurePage({ path: pagePath, title, description, h1, lead, crumbs, rows, excludeRelated, feat }) {
  const url = SITE + pagePath;
  const sorted = rows.slice().sort((a, b) => (a.spot.name < b.spot.name ? -1 : a.spot.name > b.spot.name ? 1 : 0));
  const keysOf = s => {
    const k = [];
    feat.frames.forEach(f => { if (f.test(s)) k.push(f.k); });
    Object.keys(EXTRA_TESTS).forEach(e => { if (EXTRA_TESTS[e](s)) k.push(e); });
    feat.chips.forEach(([c]) => { if (!feat.frames.some(f => f.k === c) && !EXTRA_TESTS[c]) throw new Error('絞り込みボタンの判定が未定義: ' + c); });
    return k;
  };
  // ボタン「雨の日OK」などは、枠と同じキー（rain/bento/touch）。ベビーカー枠は babystroller。
  const crumbHtml = crumbs.map((c, i) => (i < crumbs.length - 1 ? `<a href="${c[1]}">${esc(c[0])}</a>` : esc(c[0]))).join(' ／ ');
  const itemLd = ld({ '@context': 'https://schema.org', '@type': 'ItemList', name: h1.replace(/^\S+\s/, ''), numberOfItems: rows.length,
    itemListElement: sorted.map((r, i) => ({ '@type': 'ListItem', position: i + 1, name: r.spot.name, url: SITE + r.slug + '/' })) });
  const jump = `<div class="feat-jump">\n${feat.frames.map(f => `<a class="fc-${f.cls}" href="#feat-${f.k}">${f.jump}（${rows.filter(r => f.test(r.spot)).length}）</a>`).join('\n')}\n</div>`;
  const byPref = new Map();
  rows.forEach(r => { if (!byPref.has(r.prefSlug)) byPref.set(r.prefSlug, []); byPref.get(r.prefSlug).push(r); });
  const prefs = PREFS.filter(([slug]) => byPref.has(slug));
  const toc = `<div class="toc-title">📍 地域から探す</div>\n<div class="toc-grid">\n${prefs.map(([slug, name]) => `<a href="#area-${slug}">${name}<small>${byPref.get(slug).length}件</small></a>`).join('\n')}\n</div>`;
  const frames = feat.frames.map(f => {
    const list = sorted.filter(r => f.test(r.spot));
    if (!list.length) return '';
    return `<section class="feat-frame fc-${f.cls}" id="feat-${f.k}">\n<h2>${f.title}（${list.length}件）</h2>\n<p class="feat-sub">${esc(f.sub)}</p>\n<ul class="chip-list">\n${list.map(r => `<li><a href="${SITE}${r.slug}/">${esc(r.spot.name)}<small>${esc(r.spot.area)}</small></a></li>`).join('\n')}\n</ul>\n</section>`;
  }).join('\n');
  const filterBar = `<div class="filter-bar" id="filterBar" hidden>\n<div class="filter-label">条件でしぼる（データに記載のある内容をもとに分けています）</div>\n<div class="filter-chips">\n<button type="button" data-filter="all" aria-pressed="true">すべて</button>\n${feat.chips.map(([k, l]) => `<button type="button" data-filter="${k}" aria-pressed="false">${l}</button>`).join('\n')}\n</div>\n<p class="filter-count" id="filterCount" aria-live="polite"></p>\n<p class="filter-count" id="filterEmpty" hidden>この条件に合う施設は今のところありません。</p>\n</div>`;
  const badgeOf = s => {
    const b = [];
    const a = ageLabel(s); if (a) b.push(`<span class="badge">👶 ${esc(a)}</span>`);
    if (s.parking === 'yes') b.push('<span class="badge">🚗 駐車場あり</span>');
    feat.frames.forEach(f => { if (f.badge && f.test(s)) b.push(`<span class="badge${f.k === 'rain' ? ' b-rain' : ''}">${f.badge}</span>`); });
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
${r.spot.desc ? `<span class="note">${esc(r.spot.desc)}</span>` : ''}
</li>`).join('\n')}
</ul>
</section>`;
  }).join('\n');
  const hero = `<div class="cat-hero-wrap"><img class="cat-hero" src="${SITE}img/cat-${feat.catImg}.webp" alt="${esc(h1.replace(/^\S+\s/, '').replace(/特集$/, ''))}" width="1280" height="720" fetchpriority="high" onerror="this.parentNode.style.display='none'"></div>`;
  return head({ title, description, url }).replace('</style>', FEATURE_CSS + '\n</style>') + `<body>
${SITE_HEADER}
${hero}
<nav class="breadcrumb">
${crumbHtml}</nav>
${breadcrumbLd(crumbs.map((c, i) => [c[0], i < crumbs.length - 1 ? c[1] : undefined]))}
<main>
<span class="count-badge">登録スポット数：${rows.length}件</span>
<h1>${esc(h1)}</h1>
<p class="subtitle">${esc(feat.subtitle)}</p>
<p class="lead">${esc(lead)}</p>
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
      ? `関東・近県の子連れで楽しめる${p.label}${list.length}件を地域別に掲載。${feat.frames.map(f => f.jump.replace(/^\S+\s/, '')).join('・')}など、条件で探せます。`
      : `関東・近県の子連れで楽しめる${p.label}スポットを地域ごとにまとめました。現在${list.length}件のスポットを掲載。`,
    h1: `${p.icon} ${p.label}特集`,
    lead: feat
      ? `関東・近県の子連れで楽しめる${p.label}を、地域ごとに${list.length}件まとめました。${feat.frames.map(f => `「${f.jump.replace(/^\S+\s/, '')}」`).join('')}の切り口で探せるほか、対象年齢と駐車場の有無も載せています。お住まいの地域や、今日の条件からえらんでください。`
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
files.set('baby/index.html', listPage({
  path: 'baby/', title: '赤ちゃん連れで行きやすい子連れお出かけスポット特集｜おでかけナビ',
  description: `0〜1歳の赤ちゃん連れでも出かけやすい子連れお出かけスポットを地域ごとにまとめました。現在${baby.length}件を掲載。`,
  h1: '👶 赤ちゃん向けお出かけ特集',
  lead: `対象年齢に0〜1歳が含まれ、小さな赤ちゃん連れでも出かけやすいスポットをまとめました。現在${baby.length}件を掲載。授乳室・おむつ替え・ベビーカーの情報は、各施設のページでご確認ください。`,
  crumbs: [TOP, ['赤ちゃん向け特集', null]], rows: baby }));


// ------------------------------------------------------------------ 検索テーマ特集の生成（5ページ）
const T = { rainy: 'purpose/kanagawa-rainy-day/', indoor: 'purpose/kanagawa-indoor-play/', cold: 'purpose/kanagawa-cold-day/', drive: 'purpose/yokohama-drive-1h/', sib: 'purpose/kanagawa-siblings/' };
const T_LABEL = { rainy: '☔ 横浜・神奈川の雨の日', indoor: '🧸 横浜・神奈川の室内遊び場', cold: '🧣 神奈川の寒い日のお出かけ', drive: '🚗 横浜から車で1時間以内', sib: '👧👦 兄弟・年齢差のあるお出かけ' };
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

fs.rmSync(OUT, { recursive: true, force: true });
for (const [rel, body] of files) { const p = path.join(OUT, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, body); }
warnings.forEach(w => console.error('注意: ' + w));
console.log(`${files.size} ファイルを ${path.relative(process.cwd(), OUT) || OUT}/ に生成しました（目的別 ${counts.length}／雨の日 ${rain.length}件／無料 ${free.length}件／赤ちゃん ${baby.length}件／テーマ特集 ${themeDefs.length}ページ）`);
