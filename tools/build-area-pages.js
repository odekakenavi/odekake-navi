#!/usr/bin/env node
// おでかけナビ エリア特集ページ生成ツール
//   /{都道府県}/{エリア}/index.html を作る（例: /kanagawa/hakone-odawara/）。複数の市区町村をまとめた特集ページ。
//
// 使い方（リポジトリ直下で実行）:
//   node tools/build-area-pages.js --index index.html --spots data/spots.json --sitemap sitemap.xml --out _build_area
//   → _build_area/ にページ一式と sitemap.xml（既存sitemapに新ページを追記したもの）を作る。既存ファイルには触らない。
//
// 方針:
//   ・リンクするのは「sitemap.xml に載っている＝公開済みの施設ページ」だけ。未公開の施設は載せない。
//   ・見た目・フッターは tools/build-static-pages.js の地域ページと同じものを、そのファイルから読んで使う。
//   ・エリアを増やす・変える時は、下の AREAS を編集する（cities は「都道府県スラッグ/市区町村スラッグ」）。
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf('--' + n); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const INDEX_PATH = opt('index', 'index.html');
const SPOTS_PATH = opt('spots', 'data/spots.json');
const SITEMAP_PATH = opt('sitemap', 'sitemap.xml');
const OUT_DIR = opt('out', '_build_area');
const STATIC_TOOL = opt('static-tool', path.join(__dirname, 'build-static-pages.js'));

// ------------------------------------------------------------------ 地域ページと同じ見た目の部品を build-static-pages.js から読む
function grab(lines, name) {
  const i = lines.findIndex(l => new RegExp('^(const|function)\\s+' + name + '\\b').test(l));
  if (i < 0) throw new Error('build-static-pages.js に見つかりません: ' + name);
  const first = lines[i];
  const count = (t, c) => t.split(c).length - 1;
  // 1行で完結している宣言（括弧が釣り合っていて、バッククォートが開きっぱなしでない）
  if (/[;}]\s*(\/\/.*)?$/.test(first) && count(first, '{') === count(first, '}') && count(first, '`') % 2 === 0) return first;
  const endRe = /^function\s/.test(first) ? /^\}\s*$/ : /^(`;|\];|\};)\s*$/;
  let j = i + 1;
  while (j < lines.length && !endRe.test(lines[j])) j++;
  return lines.slice(i, j + 1).join('\n');
}
const tl = fs.readFileSync(STATIC_TOOL, 'utf8').split('\n');
const helperCode = ['SITE', 'BASE', 'esc', 'pyJson', 'cmp', 'CSS_REGION', 'FOOTER', 'head', 'breadcrumbLd', 'itemListLd']
  .map(n => grab(tl, n)).join('\n') +
  '\nthis.__h = { SITE, BASE, esc, cmp, CSS_REGION, FOOTER, head, breadcrumbLd, itemListLd };';
const sh = require(path.resolve(path.dirname(STATIC_TOOL), 'site-header.js')); // 共通ヘッダー（tools/site-header.js）
const hsb = { SITE_HEADER_CSS: sh.SITE_HEADER_CSS, SITE_HEADER: sh.SITE_HEADER }; vm.createContext(hsb); vm.runInContext(helperCode, hsb);
const { SITE, BASE, esc, cmp, CSS_REGION, FOOTER, head, breadcrumbLd, itemListLd } = hsb.__h;

// ------------------------------------------------------------------ 施設のURL(slug)を、index.html（圧縮形式でも可）から取り出す
function loadSlugs() {
  const html = fs.readFileSync(INDEX_PATH, 'utf8');
  const a = html.search(/const SPOTS\s*=\s*window\.__ODEKAKE_DATA__\.spots;/);
  const m = /function spotBySlug\(slug\)\s*\{[^}]*\}/.exec(html);
  if (a < 0 || !m) throw new Error('index.html から施設URLの生成部分が見つかりません');
  const sb = { window: { __ODEKAKE_DATA__: { spots: JSON.parse(fs.readFileSync(SPOTS_PATH, 'utf8')) } },
    document: { title: '', querySelector: () => null, getElementById: () => null } };
  vm.createContext(sb);
  vm.runInContext('function deriveCategory(){}function deriveRainLevel(){}function deriveWalletLevel(){}function deriveActivityLevel(){}', sb);
  vm.runInContext(html.slice(a, m.index + m[0].length) + '\nthis.__app = { SPOTS, spotSlug, baseMunicipality };', sb);
  return sb.__app;
}

// ------------------------------------------------------------------ エリアの定義
const has = (s, w) => String(s || '').includes(w);
const AREAS = [
  { pref: 'kanagawa', slug: 'hakone-odawara', name: '箱根・小田原', cities: ['kanagawa/hakone', 'kanagawa/odawara', 'kanagawa/yugawara', 'kanagawa/manazuru'] },
  { pref: 'kanagawa', slug: 'shonan', name: '湘南', cities: ['kanagawa/fujisawa', 'kanagawa/chigasaki', 'kanagawa/kamakura', 'kanagawa/zushi', 'kanagawa/hiratsuka', 'kanagawa/oiso', 'kanagawa/ninomiya', 'kanagawa/miura'] },
  // 横浜：すでにある /kanagawa/yokohama/（build-static-pages.js が作る「区のカード」だけのページ）を、同じ住所のまま作り直す。
  //   replace: true … 既存ページと同じURLでも止めずに上書きする（sitemap にはURLを重ねて入れない）
  //   trim: '横浜市' … 区の見出しから「横浜市」を省く（「横浜市中区」→「中区」）／ unit: 一覧の見出しに使う呼び方
  { pref: 'kanagawa', slug: 'yokohama', name: '横浜', replace: true, trim: '横浜市', unit: '区', lead: '横浜の各区',
    cities: ['kanagawa/yokohama-aoba', 'kanagawa/yokohama-asahi', 'kanagawa/yokohama-hodogaya', 'kanagawa/yokohama-isogo', 'kanagawa/yokohama-izumi', 'kanagawa/yokohama-kanagawa', 'kanagawa/yokohama-kanazawa', 'kanagawa/yokohama-kohoku', 'kanagawa/yokohama-konan', 'kanagawa/yokohama-midori', 'kanagawa/yokohama-minami', 'kanagawa/yokohama-naka', 'kanagawa/yokohama-nishi', 'kanagawa/yokohama-sakae', 'kanagawa/yokohama-seya', 'kanagawa/yokohama-totsuka', 'kanagawa/yokohama-tsurumi', 'kanagawa/yokohama-tsuzuki', 'kanagawa/yokohama'] },
  { pref: 'kanagawa', slug: 'yokosuka-miura', name: '横須賀・三浦', cities: ['kanagawa/yokosuka', 'kanagawa/miura'] },
  { pref: 'tokyo', slug: 'tama-area', name: '多摩・八王子', cities: ['tokyo/hachioji', 'tokyo/machida', 'tokyo/tachikawa', 'tokyo/tama', 'tokyo/inagi', 'tokyo/musashino', 'tokyo/chofu', 'tokyo/koganei', 'tokyo/fuchu', 'tokyo/higashikurume', 'tokyo/hino', 'tokyo/akiruno', 'tokyo/nishitokyo', 'tokyo/okutama', 'tokyo/higashiyamato'] },
  { pref: 'tokyo', slug: 'tokyo-bay', name: '東京ベイ（お台場・豊洲・葛西）', partial: true,
    cities: ['tokyo/koto', 'tokyo/minato', 'tokyo/edogawa'],
    filter: (spot, cityKey) => cityKey === 'tokyo/koto' || (cityKey === 'tokyo/minato' && (has(spot.area, 'お台場') || has(spot.name, 'お台場'))) || (cityKey === 'tokyo/edogawa' && (has(spot.area, '葛西') || has(spot.name, '葛西'))),
    lead: '江東区（豊洲・有明・夢の島など）、港区のお台場、江戸川区の葛西エリア' },
  { pref: 'chiba', slug: 'urayasu-makuhari', name: '浦安・幕張・船橋', cities: ['chiba/urayasu', 'chiba/chiba-mihama', 'chiba/funabashi', 'chiba/narashino'] },
  { pref: 'chiba', slug: 'boso', name: '房総（アクアライン・南房総）', cities: ['chiba/kisarazu', 'chiba/kimitsu', 'chiba/futtsu', 'chiba/sodegaura', 'chiba/ichihara', 'chiba/tateyama', 'chiba/minamiboso', 'chiba/kamogawa', 'chiba/kyonan'] },
  { pref: 'saitama', slug: 'kawagoe-tokorozawa-hanno', name: '川越・所沢・飯能', cities: ['saitama/kawagoe', 'saitama/tokorozawa', 'saitama/hanno', 'saitama/hidaka', 'saitama/sayama'] },
  { pref: 'saitama', slug: 'chichibu-nagatoro', name: '秩父・長瀞', cities: ['saitama/chichibu', 'saitama/nagatoro', 'saitama/yokoze', 'saitama/higashichichibu'] },
  { pref: 'ibaraki', slug: 'tsukuba-tsuchiura', name: 'つくば・土浦', cities: ['ibaraki/tsukuba', 'ibaraki/tsuchiura', 'ibaraki/ishioka', 'ibaraki/inashiki', 'ibaraki/ushiku', 'ibaraki/toride', 'ibaraki/moriya', 'ibaraki/kasumigaura'] },
  { pref: 'ibaraki', slug: 'mito-oarai', name: '水戸・大洗・日立', cities: ['ibaraki/mito', 'ibaraki/oarai', 'ibaraki/kasama', 'ibaraki/hitachinaka', 'ibaraki/hitachi', 'ibaraki/hitachiota', 'ibaraki/takahagi'] },
  { pref: 'tochigi', slug: 'nasu-shiobara', name: '那須・塩原', cities: ['tochigi/nasu', 'tochigi/nasushiobara'] },
  { pref: 'nagano', slug: 'karuizawa-saku', name: '軽井沢・佐久', cities: ['nagano/karuizawa', 'nagano/saku', 'gunma/tsumagoi', 'gunma/naganohara'] },
  { pref: 'gunma', slug: 'minakami-kusatsu', name: 'みなかみ・草津・伊香保', cities: ['gunma/minakami', 'gunma/kusatsu', 'gunma/shibukawa', 'gunma/kawaba', 'gunma/numata'] },
  { pref: 'yamanashi', slug: 'fuji-sanroku', name: '富士山麓（河口湖・御殿場）', cities: ['yamanashi/fujikawaguchiko', 'yamanashi/yamanakako', 'yamanashi/oshino', 'yamanashi/narusawa', 'yamanashi/fujiyoshida', 'shizuoka/gotemba', 'shizuoka/susono'] },
  { pref: 'shizuoka', slug: 'izu', name: '伊豆・熱海', cities: ['shizuoka/ito', 'shizuoka/atami', 'shizuoka/kawazu', 'shizuoka/kannami', 'shizuoka/higashiizu', 'shizuoka/izu-city', 'shizuoka/izunokuni', 'shizuoka/shimoda', 'shizuoka/numazu', 'shizuoka/mishima', 'shizuoka/nagaizumi'] },
];
const PREF_FULL = { tokyo: '東京都', kanagawa: '神奈川県', saitama: '埼玉県', chiba: '千葉県', ibaraki: '茨城県', tochigi: '栃木県', gunma: '群馬県', yamanashi: '山梨県', shizuoka: '静岡県', nagano: '長野県', fukushima: '福島県' };
const MIN_SPOTS = 6; // これ未満のエリアは作らない

// ------------------------------------------------------------------ 強調枠・絞り込み（エリアページ用）
// 施設データ（spots.json）にある項目だけで判定する。データにないことは推測しない。
//   ・ジャンルの枠 … そのエリアで3件以上あるジャンルを、件数の多い順に最大3つ
//   ・条件の枠 … 「0〜1歳＋ベビーカー貸出」「家族の目安0円」「雨の日OK」のうち、該当が3件以上で全件ではないものを最大2つ
//   ・小さいエリアでは枠が出ないことがある（それで問題なし）。施設ごとの説明文は載せない（施設ページと同じ文章になるため）
const GENRE_EMOJI = [['動物', '🐼'], ['水族', '🐠'], ['遊園地', '🎡'], ['公園', '🌳'], ['室内', '🧸'], ['博物', '🔬'], ['果物', '🍓'], ['温泉', '♨️'], ['牧場', '🐮'], ['アスレチック', '🧗'], ['ものづくり', '🎨'], ['プール', '🏖️'], ['花', '🌸'], ['工場', '🏭'], ['雪', '⛄'], ['鉄道', '🚃'], ['城', '🏯']];
const genreEmoji = g => (GENRE_EMOJI.find(([k]) => String(g).includes(k)) || [0, '📍'])[1];
const num = v => (typeof v === 'number' ? v : null);
const COND_FRAMES = [
  { k: 'babystroller', e: '👶', t: '0〜1歳＋ベビーカー貸出', sub: '対象年齢が0〜1歳からで、ベビーカーの貸出があると確認できた施設です。', test: sp => (sp.ages || []).includes('0-1歳') && !!sp.strollerRental, chip: '👶 0〜1歳＋ベビーカー貸出' },
  { k: 'free', e: '🆓', t: '家族の目安0円', sub: '家族で行く場合の目安が0円の施設です。体験などは別料金のことがあります。料金は変わることがあるので、公式サイトで確認してください。', test: sp => num((sp.familyPrice || {}).yen) === 0, chip: '🆓 家族の目安0円' },
  { k: 'rain', e: '🌧️', t: '雨の日でも楽しめる', sub: 'おでかけナビの天気の目安に「雨」も入っている施設です。', test: sp => (sp.weather || []).includes('雨'), chip: '🌧️ 雨の日OK' },
];
const AGE_ORDER = ['0-1歳', '2-3歳', '4-6歳', '低学年', '高学年'];
const ageText = ages => { const a = AGE_ORDER.filter(x => ages.includes(x)); return !a.length ? '' : a.length === 1 ? a[0] : `${a[0]}〜${a[a.length - 1]}`; };
const FILTER_ONLY = [{ k: 'parking', test: sp => sp.parking === 'yes', chip: '🚗 駐車場あり' }];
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

// ------------------------------------------------------------------ 生成
const app = loadSlugs();
const smText = fs.readFileSync(SITEMAP_PATH, 'utf8');
const published = new Set([...smText.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x => decodeURI(x[1].replace(SITE, ''))));
const cityDisp = b => (b.indexOf('郡') !== -1 ? b.replace(/^.+?郡/, '') : b);

const rows = [];
app.SPOTS.forEach(spot => {
  const slug = app.spotSlug(spot);
  if (!published.has(slug + '/')) return; // 公開済みの施設ページだけ
  const seg = slug.split('/');
  rows.push({ spot, slug, cityKey: seg[0] + '/' + seg[1] });
});

const out = new Map();
const report = [];
const used = new Set();
AREAS.forEach(area => {
  const dest = `${area.pref}/${area.slug}`;
  if (published.has(dest + '/') && !area.replace) throw new Error('既存ページと重複します: ' + dest);
  if (used.has(dest)) throw new Error('エリアのスラッグが重複: ' + dest); used.add(dest);
  const byCity = new Map();
  area.cities.forEach(k => byCity.set(k, []));
  rows.forEach(r => {
    if (!byCity.has(r.cityKey)) return;
    if (area.filter && !area.filter(r.spot, r.cityKey)) return;
    byCity.get(r.cityKey).push(r);
  });
  const groups = [...byCity.entries()].filter(([, v]) => v.length).map(([k, v]) => ({
    key: k, rows: v.slice().sort((a, b) => cmp(a.spot.name, b.spot.name)),
    name: (n => (area.trim && n.startsWith(area.trim) && n.length > area.trim.length ? n.slice(area.trim.length) : n))(cityDisp(app.baseMunicipality((v[0].spot.area || '').split('・')[0]))),
    exists: published.has(k + '/')
  })).sort((a, b) => (b.rows.length - a.rows.length) || cmp(a.key, b.key));
  const total = groups.reduce((n, g) => n + g.rows.length, 0);
  if (total < MIN_SPOTS) { report.push(`SKIP ${dest}（${total}件）`); return; }

  const url = `${SITE}${dest}/`;
  const prefFull = PREF_FULL[area.pref];
  const title = `${area.name}の子連れお出かけスポット｜おでかけナビ`;
  const lead = area.lead || groups.map(g => g.name).join('・');
  const description = `${area.name}の子連れお出かけスポットをまとめて紹介。${lead}の${total}件を掲載。料金・駐車場・アクセスなどの詳しい情報も見られます。`;
  const crumbs = [['おでかけナビ', SITE], [prefFull, `${SITE}${area.pref}/`], [area.name]];
  const all = groups.flatMap(g => g.rows);
  const ld1 = breadcrumbLd(crumbs);
  const ld2 = itemListLd(`${area.name}の子連れお出かけスポット一覧`, all.map(r => [r.spot.name, `${SITE}${r.slug}/`]));
  const A = (href, inner) => `<a href="${href}">${inner}</a>`;
  // ---- 強調枠と絞り込み
  const sortedAll = all.slice().sort((a, b) => cmp(a.spot.name, b.spot.name));
  const genreCount = new Map();
  all.forEach(r => genreCount.set(r.spot.genre, (genreCount.get(r.spot.genre) || 0) + 1));
  const topGenres = [...genreCount.entries()].filter(([g, c]) => g && g !== 'おでかけスポット' && c >= 3 && c < total).sort((a, b) => (b[1] - a[1]) || cmp(a[0], b[0])).slice(0, 3);
  const frameDefs = topGenres.map(([g], i) => ({ k: 'gen' + i, e: genreEmoji(g), t: g, sub: `${area.name}にある${g}です。`, test: sp => sp.genre === g, chip: `${genreEmoji(g)} ${g}` }))
    .concat(COND_FRAMES.filter(f => { const c = all.filter(r => f.test(r.spot)).length; return c >= 3 && c < total; }).slice(0, 2));
  const chipDefs = frameDefs.concat(FILTER_ONLY.filter(f => { const c = all.filter(r => f.test(r.spot)).length; return c > 0 && c < total; }));
  const keysOf = sp => chipDefs.filter(f => f.test(sp)).map(f => f.k).join(' ');
  const genreOf = sp => (sp.genre ? `<span class="badge badge-genre">${genreEmoji(sp.genre)} ${esc(sp.genre)}</span>` : '');
  const li = r => `<li data-f="${keysOf(r.spot)}"><a href="${BASE}${r.slug}/">${esc(r.spot.name)}<span class="fa-area">${esc(r.spot.area)}</span><span class="badges">${genreOf(r.spot)}${(r.spot.ages || []).length ? `<span class="badge">👶 ${esc(ageText(r.spot.ages))}</span>` : ''}${r.spot.parking === 'yes' ? '<span class="badge">🚗 駐車場あり</span>' : ''}</span></a></li>`;
  const chipLi = r => `<li><a href="${BASE}${r.slug}/">${esc(r.spot.name)}<small>${esc(r.spot.area)}</small></a></li>`;
  const frameHtml = frameDefs.map((f, i) => {
    const list = sortedAll.filter(r => f.test(r.spot));
    const first = list.slice(0, FRAME_CHIP_LIMIT), rest = list.slice(FRAME_CHIP_LIMIT);
    return `<section class="feat-frame fc-${(i % 4) + 1}" id="feat-${f.k}"><h2>${f.e} ${esc(f.t)}（${list.length}件）</h2><p class="feat-sub">${esc(f.sub)}</p><ul class="chip-list">${first.map(chipLi).join('')}</ul>${rest.length ? `<details class="feat-more"><summary>ほか${rest.length}件を見る</summary><ul class="chip-list">${rest.map(chipLi).join('')}</ul></details>` : ''}</section>`;
  }).join('\n');
  const jumpHtml = frameDefs.length ? `<div class="feat-jump">${frameDefs.map((f, i) => `<a class="fc-${(i % 4) + 1}" href="#feat-${f.k}">${f.e} ${esc(f.t)}（${all.filter(r => f.test(r.spot)).length}）</a>`).join('')}</div>\n` : '';
  const filterHtml = chipDefs.length ? `<div class="filter-bar" id="filterBar" hidden><div class="filter-label">条件でしぼる（データに記載のある内容をもとに分けています）</div><div class="filter-chips"><button type="button" data-filter="all" aria-pressed="true">すべて</button>${chipDefs.map(f => `<button type="button" data-filter="${f.k}" aria-pressed="false">${f.chip}</button>`).join('')}</div><p class="filter-count" id="filterCount" aria-live="polite"></p><p class="filter-count" id="filterEmpty" hidden>この条件に合う施設は今のところありません。</p></div>\n` : '';
  let h = head(title, description, url, [ld1, ld2], CSS_REGION + AREA_CSS, true);
  h += `<nav class="breadcrumb">${A(SITE, 'おでかけナビ')} ／ ${A(`${SITE}${area.pref}/`, esc(prefFull))} ／ ${esc(area.name)}</nav>\n`;
  h += `<h1>📍${esc(area.name)}の子連れお出かけスポット</h1>\n<div class="count-badge">登録スポット数：${total}件</div>\n`;
  h += `<p class="intro">${esc(lead)}の子連れお出かけスポットを、エリアまとめて探せる特集ページです。「おでかけナビ」に登録されている${total}件を掲載しています。${frameDefs.length ? '種類や条件でしぼって探すこともできます。' : ''}</p>\n`;
  if (!area.partial) {
    const cards = groups.filter(g => g.exists);
    if (cards.length > 1) {
      h += `<h2 class="section-title">📍 ${area.unit || '市区町村'}から探す</h2><div class="link-grid">${cards.map(g => `<a class="link-card" href="${BASE}${g.key}/"><span class="lc-name">${esc(g.name)}</span><span class="lc-count">${g.rows.length}件</span></a>`).join('')}</div>\n`;
    }
  }
  h += jumpHtml + frameHtml + (frameHtml ? '\n' : '') + filterHtml;
  groups.forEach(g => { h += `<div class="city-block"><h2 class="section-title">🏞️ ${esc(g.name)}<span class="cnt">（${g.rows.length}件）</span></h2><ul class="facility-list">${g.rows.map(li).join('')}</ul></div>\n`; });
  h += `<a class="cta" href="${BASE}">🧭 おでかけナビで検索・絞り込みして探す</a>\n</div>\n` + (filterHtml ? `<script>${AREA_JS}</script>\n` : '') + FOOTER;
  out.set(`${dest}/index.html`, h);
  report.push(`OK   ${dest}  ${total}件  ${groups.length}市区町村  ${area.name}`);
});

// 既存sitemapに追記（既存の書式に合わせる）
const adds = [...out.keys()].filter(f => !published.has(f.replace(/index\.html$/, ''))).map(f => `<url><loc>${SITE}${encodeURI(f.replace(/index\.html$/, ''))}</loc></url>`);
let sm = smText.replace(/\s*<\/urlset>\s*$/, '\n' + adds.join('\n') + '\n</urlset>\n');
out.set('sitemap.xml', sm);
fs.mkdirSync(OUT_DIR, { recursive: true });
for (const [rel, body] of out) { const p = path.join(OUT_DIR, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, body); }
console.log(report.join('\n'));
console.log(`\n${adds.length} ページを ${OUT_DIR}/ に生成しました（sitemap.xml も更新済み）`);
