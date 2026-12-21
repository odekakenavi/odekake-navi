#!/usr/bin/env node
// おでかけナビ イベント特集まとめ（代表）ページ生成ツール（/event/ だけを作る）
//   node tools/build-event-hub.js --out _build   … _build/event/index.html を生成
//   オプション：--site-dir <dir>（公開用フォルダ。既定は site/ があれば site/）／--og-image <site からの画像パス>（既定 ogp.png）
//               --add-sitemap（sitemap.xml に /event/ が無ければ1行足す）／--strict（確認の警告が1件でもあればエラー終了）
// 方針：
//   ・各特集ページ（/event/<slug>/）の上に置く、入口のページ。今の時期のおすすめを上、ほかの特集を下に並べる。
//   ・並べ替えはブラウザ側で、表示した日の日付から決める（再生成しなくても毎日入れ替わる）。
//     JSが動かない場合は、下の「イベント特集一覧」がそのまま見える。
//   ・特集の一覧と順番は site-header.js の EVENT_NAV から取る。EVENT_NAV にあるのに下の ITEMS に無い特集があると、エラーで止まる
//     （特集を増やしたときに、このページへの追加を忘れないため）。
//   ・時期（EV の s / e）は、index.html の promoActiveKeys と同じ区切り。変えるときはそろえる。
//   ・他のページには触らない。sitemap.xml は --add-sitemap を付けたときだけ /event/ を1行足す（すでにあれば何もしない）。
//   ・公開用フォルダを見て、次を警告する（--strict で警告があればエラー終了）：
//       特集ページの実在／各特集ページとトップからこのページへのリンク／sitemap.xml への登録／OGP画像の実在
//   ・特集ページが /event/<slug>/ 以外にある場合は、ITEMS の該当行に path: 'season/xxx/' を足す。
'use strict';
const fs = require('fs');
const path = require('path');

const SITE = 'https://odekakenavi.github.io/odekake-navi/';
const BASE = '/odekake-navi/';
const { SITE_HEADER_CSS, SITE_HEADER, EVENT_NAV } = require('./site-header.js'); // 共通ヘッダー（ロゴ・☰・×）
const argv = process.argv.slice(2);
const arg = (name, def) => { const i = argv.indexOf('--' + name); return i >= 0 && argv[i + 1] ? argv[i + 1] : def; };
const OUT_DIR = arg('out', '_build');
const has = name => argv.includes('--' + name);
const SITE_DIR = arg('site-dir', fs.existsSync('site') ? 'site' : '');
const OG_IMAGE_PATH = arg('og-image', 'ogp.png');
const ADD_SITEMAP = has('add-sitemap');
const STRICT = has('strict');
const warns = [];
const exists = rel => !!SITE_DIR && fs.existsSync(path.join(SITE_DIR, rel));
let ogImageOk = true;

// slug → 表示内容。s / e は例年の時期（月, 日）。e < s なら年をまたぐ。
// 特集ページが /event/<slug>/ 以外にある場合だけ、path: 'season/xxx/' のように足す（site/ からの場所、末尾スラッシュ付き）。
const ITEMS = {
  'ichigo-gari':         { emoji: '🍓', name: 'いちご狩り',             desc: '食べ放題で親子に人気。予約の要否や受付時間は農園ごとに確認しましょう。', meta: '見頃：1月〜4月ごろ',            s: [1, 4],   e: [4, 28] },
  'ohanami':             { emoji: '🌸', name: 'お花見（河津桜・桜）',   desc: '河津桜から桜まで、レジャーシートで過ごせる親子向けの名所。',           meta: '見頃：2月下旬〜4月上旬ごろ',    s: [2, 20],  e: [4, 10] },
  'gw':                  { emoji: '🎏', name: 'GW・こどもの日',         desc: '連休やこどもの日の体験企画・イベントがあるおでかけ先。混雑にも注意。', meta: '時期：4月中旬〜5月5日ごろ',     s: [4, 11],  e: [5, 5] },
  'mizuasobi':           { emoji: '💦', name: '水遊びスポット',         desc: 'じゃぶじゃぶ池・プール・噴水など、夏に子どもが水遊びできる場所。',     meta: '時期：4月末〜8月ごろ',          s: [4, 29],  e: [8, 31] },
  'natsumatsuri-hanabi': { emoji: '🎆', name: '夏祭り・花火',           desc: '夏の夜のお祭りや花火大会。開催日は年によって変わります。',             meta: '時期：7月〜8月ごろ',            s: [7, 1],   e: [8, 31] },
  'momiji':              { emoji: '🍁', name: '紅葉・いちょう',         desc: '紅葉狩りやいちょう並木を親子で楽しめる名所。見頃は年や場所で変わります。', meta: '見頃：10月〜11月ごろ',       s: [10, 1],  e: [11, 30] },
  'halloween':           { emoji: '🎃', name: 'ハロウィンイベント',     desc: '仮装やお菓子、限定ショーなどを楽しめる親子向けイベント。',             meta: '時期：9月〜10月ごろ',           s: [9, 1],   e: [10, 31] },
  'christmas':           { emoji: '🎄', name: 'クリスマスイベント',     desc: 'サンタとの出会いやパレード、ツリー点灯など子どもが喜ぶイベント。',     meta: '時期：11月中旬〜12月25日ごろ',  s: [11, 15], e: [12, 25] },
  'illumination':        { emoji: '✨', name: 'イルミネーション',       desc: '冬の夜の光の演出。点灯期間・時間は施設ごとに確認しましょう。',         meta: '時期：11月〜1月中旬ごろ',       s: [11, 1],  e: [1, 15] },
  'fuyuyasumi':          { emoji: '🎍', name: '年末年始・冬休み',       desc: '年末年始の営業・休館をチェックして、冬休みのおでかけ先を探せます。',   meta: '時期：12月26日〜1月3日ごろ（冬休み）', s: [12, 26], e: [1, 3] },
};

// 「今いちばん押す2つ」。index.html の promoActiveKeys と同じ表（slug で書いている）
const PRIME = [
  ['09-01', '09-30', ['halloween']],
  ['10-01', '10-31', ['halloween', 'momiji']],
  ['11-01', '11-14', ['momiji', 'illumination']],
  ['11-15', '11-30', ['momiji', 'christmas']],
  ['12-01', '12-25', ['christmas', 'illumination']],
  ['12-26', '01-03', ['fuyuyasumi', 'illumination']],
  ['01-04', '01-15', ['illumination', 'ichigo-gari']],
  ['01-16', '02-19', ['ichigo-gari']],
  ['02-20', '04-10', ['ichigo-gari', 'ohanami']],
  ['04-11', '04-28', ['gw', 'ichigo-gari']],
  ['04-29', '05-05', ['gw', 'mizuasobi']],
  ['05-06', '06-30', ['mizuasobi']],
  ['07-01', '08-31', ['mizuasobi', 'natsumatsuri-hanabi']],
];

// EVENT_NAV と ITEMS がずれていたら止める
const navSlugs = EVENT_NAV.map(([slug]) => slug);
const missing = navSlugs.filter(s => !ITEMS[s]);
const extra = Object.keys(ITEMS).filter(s => !navSlugs.includes(s));
if (missing.length || extra.length) {
  console.error('✗ site-header.js の EVENT_NAV と build-event-hub.js の ITEMS がずれています'
    + (missing.length ? `\n  ITEMS に無い特集: ${missing.join(', ')}` : '')
    + (extra.length ? `\n  EVENT_NAV に無い特集: ${extra.join(', ')}` : ''));
  process.exit(1);
}

const itemPath = slug => ITEMS[slug].path || ('event/' + slug + '/');

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pyJson = v => JSON.stringify(v).replace(/":/g, '": ').replace(/,"/g, ', "');

const TITLE = '関東の子供・子連れイベント特集まとめ｜おでかけナビ';
const DESC = '関東で子供と楽しめるイベント特集をまとめました。いちご狩り・お花見・水遊び・夏祭り・紅葉・ハロウィン・クリスマス・イルミネーション・年末年始まで。今の時期のおすすめを上に表示します。';
const URL = SITE + 'event/';

const ld1 = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
  { '@type': 'ListItem', position: 1, name: 'おでかけナビ', item: SITE },
  { '@type': 'ListItem', position: 2, name: 'イベント特集' }] };
const ld2 = { '@context': 'https://schema.org', '@type': 'ItemList', name: '関東の子供・子連れイベント特集', numberOfItems: navSlugs.length,
  itemListElement: navSlugs.map((slug, k) => ({ '@type': 'ListItem', position: k + 1, name: ITEMS[slug].name, url: SITE + itemPath(slug) })) };

const card = slug => {
  const it = ITEMS[slug];
  return `<li data-slug="${slug}"><a class="ev-card" href="${BASE}${itemPath(slug)}"><span class="ev-emoji" aria-hidden="true">${it.emoji}</span><span class="ev-body"><p class="ev-name">${esc(it.name)}</p><p class="ev-desc">${esc(it.desc)}</p><p class="ev-meta">${esc(it.meta)}</p></span><span class="ev-go" aria-hidden="true">›</span></a></li>`;
};

const CSS = `
  body{font-family:"Noto Sans JP",sans-serif; background:#FBF7EF; color:#2B2620; margin:0; padding:0; line-height:1.7;}
  [hidden]{display:none !important;}
  .wrap{max-width:640px; margin:0 auto; padding:20px 18px 60px;}
  nav.breadcrumb{font-size:13px; color:#6b6258; margin:16px 0 10px;}
  nav.breadcrumb a{color:#3E8FB0; text-decoration:none;}
  h1{font-size:22px; margin:6px 0 6px;}
  .lead{font-size:14px; color:#4a443c; margin:6px 0 6px;}
  section{margin:24px 0 0;}
  h2{font-size:17px; margin:0 0 4px;}
  .sub{font-size:12px; color:#6b6258; margin:0 0 10px;}
  .ev-list{list-style:none; margin:0; padding:0; display:grid; gap:10px;}
  .ev-card{display:flex; gap:12px; align-items:flex-start; text-decoration:none; color:#2B2620; background:#FFFDF8; border:1.5px solid #E7DFCF; border-radius:14px; padding:12px 14px; min-height:64px;}
  .ev-card:active{background:#fff3ea;}
  .ev-emoji{font-size:28px; line-height:1.2; flex:none;}
  .ev-body{min-width:0; flex:1;}
  .ev-name{font-size:15px; font-weight:800; line-height:1.4; margin:0;}
  .ev-desc{font-size:12.5px; color:#6b6258; margin:2px 0 0; line-height:1.6;}
  .ev-meta{font-size:11.5px; color:#6b6258; margin:4px 0 0;}
  .ev-badge{display:inline-block; font-size:11px; font-weight:800; border-radius:999px; padding:1px 9px; margin-left:6px; vertical-align:1px; background:#E7DFCF; color:#6b6258; white-space:nowrap;}
  .ev-badge.now{background:#E2603A; color:#fff;}
  .ev-badge.soon{background:#F4B740; color:#2B2620;}
  .ev-go{flex:none; align-self:center; color:#E2603A; font-weight:800;}
  .big .ev-card{border-color:#E2603A; padding:16px 14px;}
  .big .ev-emoji{font-size:36px;}
  .big .ev-name{font-size:17px;}
  .more{margin:24px 0 0; display:flex; flex-wrap:wrap; gap:8px;}
  .more a{display:inline-block; padding:8px 14px; border:1.5px solid #E7DFCF; border-radius:999px; background:#FFFDF8; font-size:13px; font-weight:700; text-decoration:none; color:#2B2620;}
  .notice{font-size:12px; color:#6b6258; line-height:1.8; margin:26px 0 0;}
`;

// ブラウザ側の並べ替え。時期は ITEMS から、いちおしは PRIME から入れる
const CLIENT_JS = `
(function(){
  "use strict";
  var EV = ${JSON.stringify(Object.fromEntries(Object.entries(ITEMS).map(([k, v]) => [k, { s: v.s, e: v.e }])))};
  var PRIME = ${JSON.stringify(PRIME)};
  function jstToday(){ return new Date(Date.now() + 324e5).toISOString().slice(0,10); }
  function doy(m,d){ return Math.round((Date.UTC(2001,m-1,d) - Date.UTC(2001,0,1)) / 864e5); }
  function primeKeys(md){
    for (var i = 0; i < PRIME.length; i++){
      var r = PRIME[i];
      var hit = r[0] <= r[1] ? (md >= r[0] && md <= r[1]) : (md >= r[0] || md <= r[1]);
      if (hit) return r[2];
    }
    return [];
  }
  function classify(todayIso){
    var t = doy(+todayIso.slice(5,7), +todayIso.slice(8,10));
    var prime = primeKeys(todayIso.slice(5));
    var active = [], upcoming = [];
    Object.keys(EV).forEach(function(slug){
      var w = EV[slug], s = doy(w.s[0], w.s[1]), e = doy(w.e[0], w.e[1]);
      var inWin = s <= e ? (t >= s && t <= e) : (t >= s || t <= e);
      var toStart = (s - t + 365) % 365;
      if (inWin) active.push({slug:slug, prime:prime.indexOf(slug)});
      else upcoming.push({slug:slug, toStart:toStart});
    });
    active.sort(function(a,b){ return (a.prime < 0 ? 99 : a.prime) - (b.prime < 0 ? 99 : b.prime); });
    upcoming.sort(function(a,b){ return a.toStart - b.toStart; });
    return {active:active, upcoming:upcoming};
  }
  window.__odkEventHubClassify = classify;
  function init(){
    var today = jstToday(), res = classify(today);
    var all = document.getElementById("listAll"), items = {};
    [].forEach.call(all.querySelectorAll("li[data-slug]"), function(li){ items[li.getAttribute("data-slug")] = li; });
    function addBadge(li, text, cls){
      var name = li.querySelector(".ev-name"); if (!name) return;
      var b = document.createElement("span"); b.className = "ev-badge " + cls; b.textContent = text; name.appendChild(b);
    }
    var listNow = document.getElementById("listNow"), listNext = document.getElementById("listNext"), nowShown = 0;
    res.active.forEach(function(a){ var li = items[a.slug]; if (!li) return; addBadge(li, "今が時期", "now"); listNow.appendChild(li); nowShown++; });
    var upc = res.upcoming;
    if (nowShown === 0){
      document.getElementById("nowTitle").textContent = "📅 もうすぐ始まる特集";
      upc.slice(0,2).forEach(function(u){ var li = items[u.slug]; if (!li) return; addBadge(li, "もうすぐ", "soon"); listNow.appendChild(li); nowShown++; });
      upc = upc.slice(2);
    }
    upc.forEach(function(u){
      var li = items[u.slug]; if (!li) return;
      if (u.toStart <= 30) addBadge(li, "もうすぐ", "soon");
      listNext.appendChild(li);
    });
    document.getElementById("nowSub").textContent = nowShown > 0 ? "今の時期に出かけやすい特集です。" : "";
    document.getElementById("secNow").hidden = nowShown === 0;
    document.getElementById("secNext").hidden = listNext.children.length === 0;
    document.getElementById("secAll").hidden = true;
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
`;

// ---- 公開用フォルダの確認（警告のみ。--strict で止める） ----
const todayJst = new Date(Date.now() + 324e5).toISOString().slice(0, 10);
const readSafe = p => { try { return fs.readFileSync(p, 'utf8'); } catch (e) { return null; } };
const LINK_TO_HUB = /href="(?:[^"]*\/)?event\/"/;
if (!SITE_DIR) {
  warns.push('公開用フォルダ（site/）が見つからないため、リンク先・sitemap・OGP画像の確認は行っていません（--site-dir で指定できます）');
} else {
  navSlugs.filter(s => !exists(itemPath(s) + 'index.html'))
    .forEach(s => warns.push(`特集ページが見つかりません: ${itemPath(s)}（別の場所にあるなら ITEMS の ${s} に path を足す）`));
  const evDir = path.join(SITE_DIR, 'event');
  if (fs.existsSync(evDir)) {
    const noLink = fs.readdirSync(evDir, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name)
      .filter(n => { const h = readSafe(path.join(evDir, n, 'index.html')); return h !== null && !LINK_TO_HUB.test(h); });
    if (noLink.length) warns.push(`このページ（/event/）へのリンクが無い特集ページ: ${noLink.join(', ')}（パンくずなどに入れる。build-event-pages.js 側の修正）`);
  }
  const top = readSafe(path.join(SITE_DIR, 'index.html'));
  if (top !== null && !LINK_TO_HUB.test(top)) warns.push('トップページ（index.html）から /event/ へのリンクが見つかりません');
  const smPath = path.join(SITE_DIR, 'sitemap.xml');
  const sm = readSafe(smPath);
  if (sm === null) warns.push('sitemap.xml が見つかりません');
  else if (!sm.includes('<loc>' + URL + '</loc>')) {
    if (ADD_SITEMAP && sm.includes('</urlset>')) {
      fs.writeFileSync(smPath, sm.replace('</urlset>', `  <url>\n    <loc>${URL}</loc>\n    <lastmod>${todayJst}</lastmod>\n  </url>\n</urlset>`));
      console.log('sitemap.xml に /event/ を追加しました');
    } else warns.push('sitemap.xml に /event/ がありません（--add-sitemap を付けると1行追加します）');
  }
  if (!exists(OG_IMAGE_PATH)) {
    ogImageOk = false;
    warns.push(`OGP画像が見つかりません: ${OG_IMAGE_PATH}（--og-image で site/ からの場所を指定。見つからない間は og:image を出しません）`);
  }
}
const OG_IMAGE_URL = SITE + OG_IMAGE_PATH;
const OG_TAGS = ogImageOk ? `<meta property="og:image" content="${OG_IMAGE_URL}">\n<meta name="twitter:image" content="${OG_IMAGE_URL}">` : '';

const html = `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>${esc(TITLE)}</title>
<meta name="description" content="${esc(DESC)}">
<link rel="canonical" href="${URL}">
<meta property="og:type" content="website">
<meta property="og:title" content="関東の子供・子連れイベント特集まとめ｜おでかけナビ">
<meta property="og:description" content="関東で子供と楽しめる、今の時期におすすめのイベント特集と、これから始まる特集をまとめて見られます。">
<meta property="og:url" content="${URL}">
<meta name="twitter:card" content="summary">
${OG_TAGS}
<meta name="twitter:title" content="関東の子供・子連れイベント特集まとめ｜おでかけナビ">
<meta name="twitter:description" content="関東で子供と楽しめる、今の時期におすすめのイベント特集と、これから始まる特集をまとめて見られます。">
<script type="application/ld+json">${pyJson(ld1)}</script>
<script type="application/ld+json">${pyJson(ld2)}</script>

<style>${CSS}${SITE_HEADER_CSS}</style>
</head>
<body>
${SITE_HEADER}
<div class="wrap">
<nav class="breadcrumb"><a href="${SITE}">おでかけナビ</a> ／ イベント特集</nav>
<h1>🗓 関東の子供・子連れイベント特集まとめ</h1>
<p class="lead">関東で子供と行ける、季節のイベントごとのおでかけ先をまとめた特集です。今の時期のおすすめを上に、これから始まる特集をその下に並べています。</p>

<section id="secNow" hidden>
<h2 id="nowTitle">🔥 今のおすすめ</h2>
<p class="sub" id="nowSub"></p>
<ul class="ev-list big" id="listNow"></ul>
</section>
<section id="secNext" hidden>
<h2>📅 これから・ほかの特集</h2>
<p class="sub">始まる時期が近い順に並べています。</p>
<ul class="ev-list" id="listNext"></ul>
</section>

<section id="secAll">
<h2>イベント特集一覧</h2>
<ul class="ev-list" id="listAll">
${navSlugs.map(card).join('\n')}
</ul>
</section>

<div class="more">
<a href="${BASE}season/spring/">🌸 春のお出かけ</a>
<a href="${BASE}season/summer/">☀️ 夏のお出かけ</a>
<a href="${BASE}season/autumn/">🍁 秋のお出かけ</a>
<a href="${BASE}season/winter/">❄️ 冬のお出かけ</a>
<a href="${BASE}rainy-day/">☔ 雨の日特集</a>
</div>

<p class="notice">イベントの開催期間・時間・料金・予約の要否は年や施設によって変わります。お出かけ前に、必ず各施設の公式サイトで最新の情報をご確認ください。「時期」は例年の目安です。</p>
</div>
<script>${CLIENT_JS}</script>
</body>
</html>`;

const out = path.join(OUT_DIR, 'event', 'index.html');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log(`イベント特集まとめページを生成しました: ${out}（${navSlugs.length}特集）`);
if (warns.length) {
  console.warn(`\n⚠ 確認してください（${warns.length}件）\n` + warns.map(w => '  ・' + w).join('\n'));
  if (STRICT) process.exit(1);
}
