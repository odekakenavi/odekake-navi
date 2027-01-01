#!/usr/bin/env node
// おでかけナビ イベント特集ページ生成ツール（/event/halloween/ と /event/christmas/ だけを作る）
//   node tools/build-event-pages.js --out _build     … _build/event/{halloween,christmas}/index.html を生成
//   node tools/build-event-pages.js --only christmas … 1つだけ生成
//   node tools/build-event-pages.js --drafts          … 下書き枠（draft: true）も生成（公開前の確認用）
//   node tools/build-event-pages.js --include-held    … 手作業のページを置いている特集（hold）も生成する。--only halloween のように名指しした時も生成する
//   （--index index.html / --spots data/spots.json で入力の場所を変えられる）
//   ・external: true の特集（イルミネーション）は生成しない。どうしても作る時だけ --include-external を付ける。
// 方針：
//   ・施設データ(data/spots.json)の events / eventInfo[イベント名] だけから作る。施設は追加しない。
//   ・施設ページのURLは spots.json の slug 項目を使う（無ければ index.html の SLUG_OVERRIDES）。どちらにも無い施設はエラーで止める。
//   ・sitemap.xml や他のページには一切触らない。
//   ・別のイベント（例：お花見）を足す時は、下の EVENTS に1つ書き足す。
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const SITE = 'https://odekakenavi.github.io/odekake-navi/';
const BASE = '/odekake-navi/';
const { SITE_HEADER_CSS, SITE_HEADER, EVENT_NAV } = require('./site-header.js'); // 共通ヘッダー（ロゴ・☰・×）
const argv = process.argv.slice(2);
const arg = (name, def) => { const i = argv.indexOf('--' + name); return i >= 0 && argv[i + 1] ? argv[i + 1] : def; };
const OUT_DIR = arg('out', '_build');
const INDEX_PATH = arg('index', 'index.html');
const SPOTS_PATH = arg('spots', 'data/spots.json');
const ONLY = arg('only', null);
const DRAFTS = argv.includes('--drafts');

const PREF_ORDER = ['東京', '神奈川', '埼玉', '千葉', '茨城', '栃木', '群馬', '山梨', '静岡', '長野', '福島'];
const NEARBY = ['山梨', '静岡', '長野', '福島'];
const AGE_ORDER = ['0-1歳', '2-3歳', '4-6歳', '低学年', '高学年'];

// ------------------------------------------------------------------ イベントごとの設定
const EVENTS = {
  halloween: {
    // hold … 年版（2027年版／2026年版）の手作業ページを site/event/halloween/ に置いているので、公開のたびの自動生成では上書きしない。
    //        自動生成に戻すときは、この行を消す（年版の切り替えに対応するまでは消さない）。
    hold: '2027年版・2026年版の手作業ページを site/event/halloween/ に置いているため',
    key: 'ハロウィン', slug: 'halloween', emoji: '🎃', navLabel: '🎃 ハロウィン',
    h1: '🎃 子どもと楽しむハロウィン特集',
    subtitle: '仮装してどこ行く？親子で楽しめるハロウィンスポット',
    breadcrumb: 'ハロウィン特集', ldName: '2026年 子どもと楽しむハロウィン特集',
    title: p => `子どもと楽しむハロウィン特集【2026】${p}の子連れスポット｜おでかけナビ`,
    ogTitle: '🎃 子どもと楽しむハロウィン特集｜仮装してどこ行く？',
    desc: (p, n) => `仮装してどこ行く？2026年のハロウィンを親子で楽しめる${p}のおでかけ先を${n}件掲載。開催期間・仮装ルール・対象年齢・駐車場の有無つき。`,
    intro: (p, list) => `「おでかけナビ」に登録されているスポットの中から、2026年のハロウィンを子どもと楽しめる${p}のおでかけ先（${list}）をまとめました。仮装やショー、フォトスポットに加えて、対象年齢と駐車場の有無も載せているので、子連れでも行きやすいかどうか選ぶ目安にしてください。`,
    notice: '開催期間・仮装のルール・料金は変更になることがあります。お出かけ前に必ず公式サイトで最新情報をご確認ください。',
    seasonLink: ['🍁 秋のお出かけ', 'season/autumn/'],
    groups: [
      { id: 'group-1', title: '🎃 ハロウィンイベント', sub: '仮装・ショー・お菓子など、期間中に開催されるイベントです', match: t => t !== 'photo' },
      { id: 'group-2', title: '📸 装飾・フォトスポット', sub: 'ハロウィン装飾やライトアップ、映像ショーを楽しめる場所です', match: t => t === 'photo' },
    ],
    groupChips: [{ g: 1, label: '📸 フォトスポット' }],
    order: ['サンリオピューロランド', 'アンパンマンこどもミュージアム＆モール横浜', '東京ディズニーシー', '東京ディズニーランド', 'よみうりランド', '花やしき', 'むさしの村', 'アクアワールド茨城県大洗水族館', 'ハリー・ポッター スタジオツアー東京', '富士急ハイランド', 'リトルプラネット ダイバーシティ東京 プラザ', 'リトルプラネット イオンモール川口', '東京タワー', '横浜イングリッシュガーデン', '夢の島公園・熱帯植物館'],
    ctaText: '🧭 おでかけナビでハロウィン施設を絞り込んで探す', ctaParam: 'halloween',
  },
  momiji: {
    key: '紅葉', slug: 'momiji', periodOverride: '2026年10月〜12月', tentativeLabel: '例年の目安あり・今年の見頃や日程は発表待ち', emoji: '🍁', navLabel: '🍁 紅葉・いちょう',
    h1: '🍁 子どもと楽しむ紅葉・いちょう特集',
    subtitle: '紅葉狩りはどこ行く？親子で行きやすい紅葉・いちょう並木の名所',
    breadcrumb: '紅葉・いちょう特集', ldName: '2026年 子どもと楽しむ紅葉・いちょう特集',
    title: p => `子どもと楽しむ紅葉・いちょう特集【2026】${p}の子連れスポット｜おでかけナビ`,
    ogTitle: '🍁 子どもと楽しむ紅葉・いちょう特集｜紅葉狩りはどこ行く？',
    desc: (p, n) => `紅葉狩りはどこ行く？2026年の秋に親子で楽しめる${p}の紅葉・いちょう並木の名所を${n}件掲載。見頃の予想や紅葉まつりの期間・対象年齢・駐車場の有無つき。`,
    intro: (p, list) => `「おでかけナビ」に登録されているスポットの中から、2026年の秋に子どもと紅葉やいちょう並木を楽しめる${p}のおでかけ先（${list}）をまとめました。見頃の予想や紅葉まつりの期間が分かるスポットから順に載せています。`,
    notice: '見頃・ライトアップ・イベントの有無は、年や天候によって変わります。お出かけ前に必ず公式サイトで最新情報をご確認ください。',
    seasonLink: ['🍁 秋のお出かけ', 'season/autumn/'],
    groups: [
      { id: 'group-1', title: '🍁 紅葉まつり・ライトアップ', sub: '期間中に開催される紅葉まつりやライトアップのあるスポットです', match: t => t === 'event' },
      { id: 'group-2', title: '🍂 紅葉・いちょう並木の名所', sub: '見頃の予想や例年の時期が分かる、紅葉・いちょう・コキアの名所です', match: t => t === 'spot' },
    ],
    groupChips: [{ g: 0, label: '🍁 紅葉まつり' }, { g: 1, label: '🍂 名所' }],
    order: ['国営ひたち海浜公園', '竜神大吊橋', '修善寺 虹の郷', '那須岳ロープウェイ', '谷川岳ロープウェイ', '高尾山', '明治神宮外苑いちょう並木'],
    ctaText: '🧭 おでかけナビで紅葉・自然スポットを探す', ctaParam: 'momiji',
  },
  christmas: {
    key: 'クリスマス', slug: 'christmas', emoji: '🎄', navLabel: '🎄 クリスマス',
    h1: '🎄 子どもと楽しむクリスマス特集',
    subtitle: '家族で楽しむクリスマスのおでかけ♪ イルミネーション・マーケット・サンタに会える',
    breadcrumb: 'クリスマス特集', ldName: '2026年 子どもと楽しむクリスマス特集',
    title: p => `子どもと楽しむクリスマス特集【2026】${p}の子連れスポット・イルミネーション｜おでかけナビ`,
    ogTitle: '🎄 子どもと楽しむクリスマス特集｜サンタとイルミネーション',
    desc: (p, n) => `サンタやイルミネーションに会いに行こう！2026年のクリスマスシーズンを親子で楽しめる${p}のおでかけ先を${n}件掲載。開催期間・対象年齢・駐車場の有無つき。`,
    intro: (p, list) => `「おでかけナビ」に登録されているスポットの中から、2026年のクリスマスシーズンを子どもと楽しめる${p}のおでかけ先（${list}）をまとめました。「イルミネーション」「クリスマスマーケット」「サンタに会える」の3つの切り口で探せるほか、対象年齢と駐車場の有無も載せているので、子連れでも行きやすいかどうか選ぶ目安にしてください。12/25までの開催情報をまとめています。クリスマスの企画は秋から冬にかけて順次発表されるため、開催が確認できた施設から順に掲載しています。イルミネーションをもっと探したいときは「イルミネーション特集」もどうぞ。`,
    notice: '開催期間・点灯時間・料金は変更になることがあります。お出かけ前に必ず公式サイトで最新情報をご確認ください。',
    seasonLink: ['❄️ 冬のお出かけ', 'season/winter/'],
    groups: [
      { id: 'group-1', title: '🎄 クリスマスイベントのスポット一覧', sub: 'パレードやサンタとの出会い、クリスマス限定の企画など、掲載しているスポットすべてです', match: t => true },
    ],
    groupChips: [],
    order: ['東京ディズニーランド', '東京ディズニーシー', 'ムーミンバレーパーク'],
    ctaText: '🧭 おでかけナビでクリスマス施設を絞り込んで探す', ctaParam: 'christmas',
    byArea: true, cuts: true, // 地域別の一覧・「条件でざっくり切り分け」・色付きの強調枠・見どころ絞り込み
    // 一覧より先に出す「見どころ別」セクション。掲載する施設は、この特集の施設（クリスマスの eventInfo がある施設）の中から、データの記載で振り分ける。
    featured: [
      { id: 'feat-santa', cls: 'santa', jumpWith: ['feat-santa2'], jump: '🎅 サンタ', title: '🎅 サンタに会えるスポット', sub: 'サンタに会える企画が書かれている場所です（開催日・時間は下記のとおり）',
        infoKey: 'クリスマス', sentence: /サンタ/, names: ['西武園ゆうえんち', '那須ガーデンアウトレット'] },
      { id: 'feat-santa2', cls: 'santa', title: '🎅 サンタ気分で楽しめる企画', sub: 'サンタのお手伝いや、サンタ衣装のキャラクターに会える企画です。サンタ本人に会えるかは公式サイトで確認してください',
        infoKey: 'クリスマス', sentence: /サンタ/, names: ['サンリオピューロランド', 'ソレイユの丘', 'アンパンマンこどもミュージアム＆モール横浜'] },
      { id: 'feat-market', cls: 'market', jump: '🎪 マーケット', title: '🎪 クリスマスマーケットがあるスポット', sub: 'ヒュッテが並ぶマーケットやマルシェを開く場所です',
        infoKey: 'クリスマス', sentence: /マーケット|マルシェ|Market|ヒュッテ/i,
        find: (sp, i) => /マーケット|マルシェ|Market|ヒュッテ/i.test(i.note || '') },
      { id: 'feat-illumi', cls: 'illumi', jump: '✨ イルミネーション', title: '✨ イルミネーションがあるスポット', sub: '点灯期間が分かる、光の演出を楽しめる場所です',
        infoKey: 'イルミネーション', short: 110,
        find: (sp, i) => (sp.events || []).includes('イルミネーション') && i && !i.tentative },
    ],
    until: '2026-12-25', // この特集は12/25までの情報だけを載せる（それ以降も続く開催は「以降も開催」と表示）
  },
  illumination: {
    key: 'イルミネーション', slug: 'illumination', periodOverride: '2026年10月〜2027年5月', tentativeLabel: '例年開催・今年の日程は発表待ち', emoji: '✨', navLabel: '✨ イルミネーション',
    h1: '✨ 子どもと楽しむイルミネーション特集',
    subtitle: '冬の夜はキラキラの光へ！親子で行きやすいイルミネーションスポット',
    breadcrumb: 'イルミネーション特集', ldName: '2026-2027年 子どもと楽しむイルミネーション特集',
    title: p => `子どもと楽しむイルミネーション特集【2026-2027】${p}の子連れスポット｜おでかけナビ`,
    ogTitle: '✨ 子どもと楽しむイルミネーション特集｜冬の夜は光のおでかけ',
    desc: (p, n) => `冬の夜はキラキラの光へ！2026-2027年の冬に親子で楽しめる${p}のイルミネーションを${n}件掲載。点灯期間・対象年齢・駐車場の有無つき。`,
    intro: (p, list) => `「おでかけナビ」に登録されているスポットの中から、2026年の秋から2027年の春まで子どもとイルミネーションを楽しめる${p}のおでかけ先（${list}）をまとめました。点灯期間が分かるスポットから順に載せています。クリスマスを過ぎても続くイルミネーションが多いので、年明けのおでかけにも使えます。`,
    notice: '点灯期間・点灯時間・料金は変更になることがあります。お出かけ前に必ず公式サイトで最新情報をご確認ください。',
    seasonLink: ['❄️ 冬のお出かけ', 'season/winter/'],
    groups: [
      { id: 'group-1', title: '✨ イルミネーション', sub: '光の演出やライトアップを楽しめる場所です', match: t => true },
    ],
    groupChips: [],
    order: ['東京ドイツ村', 'よみうりランド', 'さがみ湖MORI MORI', 'あしかがフラワーパーク', '東京ドームシティアトラクションズ'],
    ctaText: '🧭 おでかけナビでイルミネーション施設を絞り込んで探す', ctaParam: 'illumination',
    external: true, // 「関東の子連れイルミネーション40選！」版（別ツールで作成）を公開しているため、このスクリプトでは生成しない。ナビのリンクだけ使う。
  },
  strawberry: {
    key: 'いちご狩り', slug: 'ichigo-gari', periodOverride: '2026年12月〜2027年5月ごろ', tentativeLabel: '例年の時期あり・今年の営業は各園で確認', emoji: '🍓', navLabel: '🍓 いちご狩り',
    h1: '🍓 子どもと楽しむいちご狩り特集',
    subtitle: '冬から春は食べ放題！親子で行きやすいいちご狩り農園',
    breadcrumb: 'いちご狩り特集', ldName: '2027年 子どもと楽しむいちご狩り特集',
    title: p => `子どもと楽しむいちご狩り特集【2027】${p}の子連れ農園｜おでかけナビ`,
    ogTitle: '🍓 子どもと楽しむいちご狩り特集｜冬から春のおでかけ',
    desc: (p, n) => `冬から春は食べ放題！2027年のいちご狩りを親子で楽しめる${p}の農園を${n}件掲載。営業時期の目安・対象年齢・駐車場の有無つき。`,
    intro: (p, list) => `「おでかけナビ」に登録されているスポットの中から、冬から春にかけて子どもといちご狩りを楽しめる${p}のおでかけ先（${list}）をまとめました。営業時期や予約の要否は農園ごとに違うので、お出かけ前に公式サイトで今年の営業状況を確認してください。`,
    notice: '営業期間・予約の要否・料金は農園ごと、年ごとに変わります。お出かけ前に必ず公式サイトで最新情報をご確認ください。',
    seasonLink: ['❄️ 冬のお出かけ', 'season/winter/'],
    groups: [
      { id: 'group-1', title: '🍓 いちご狩りができる農園・施設', sub: '食べ放題の農園や、いちご狩りを体験できる施設です', match: t => true },
    ],
    groupChips: [],
    order: [],
    ctaText: '🧭 おでかけナビでいちご狩りスポットを探す', ctaParam: 'ichigo-gari',
    farmInfo: true, // 園ごとの料金・予約などの欄と、いちご狩り用の絞り込み
    top5: true, // 子連れTOP5（spots.json の ichigoRecommend.rank を持つ施設から作る）
  },
  // ------------------------------------------------------------ 来年用の例年枠（日程は未発表）。下書きに戻す時は draft: true を付ける。
  ohanami: {
    key: 'お花見', slug: 'ohanami', tentativeLabel: '例年の見頃・2027年の開花時期は発表待ち', emoji: '🌸', navLabel: '🌸 お花見', year: 2027,
    h1: '🌸 子どもと楽しむお花見特集（河津桜・桜）',
    subtitle: 'レジャーシートを持って出かけよう！親子で楽しめる河津桜・桜の名所',
    breadcrumb: 'お花見特集', ldName: '2027年 子どもと楽しむお花見特集',
    title: p => `子どもと楽しむお花見特集【2027】${p}の河津桜・桜スポット｜おでかけナビ`,
    ogTitle: '🌸 子どもと楽しむお花見特集｜河津桜・桜の名所',
    desc: (p, n) => `レジャーシートを持って出かけよう！2027年のお花見を親子で楽しめる${p}の河津桜・桜の名所を${n}件掲載。対象年齢・駐車場の有無つき。`,
    intro: (p, list) => `「おでかけナビ」に登録されているスポットの中から、2027年のお花見を子どもと楽しめる${p}の河津桜・桜の名所（${list}）をまとめました。遊具や広場がある公園を中心に選んでいます。見頃や開花の時期は年や場所によって変わるため、開花情報が出るまでは「日程は発表待ち」と表示しています。`,
    notice: '見頃・開花状況・イベントの有無は年によって変わります。お出かけ前に必ず公式サイトで最新情報をご確認ください。',
    seasonLink: ['🌸 春のお出かけ', 'season/spring/'],
    groups: [
      { id: 'group-1', title: '🌸 河津桜（早咲き）', sub: '例年、冬の終わりから早春にかけて見頃を迎える早咲きの桜です', match: t => t === 'kawazu' },
      { id: 'group-2', title: '🌳 桜の名所・公園', sub: '遊具や広場があり、子連れでお花見しやすい公園です', match: t => t === 'sakura' },
    ],
    groupChips: [{ g: 0, label: '🌸 河津桜' }, { g: 1, label: '🌳 桜の公園' }],
    order: [], ctaText: '🧭 おでかけナビで桜・お花見スポットを探す', ctaParam: 'ohanami',
  },
  gw: {
    key: 'GW', slug: 'gw', tentativeLabel: '例年連休に人気・2027年の企画は発表待ち', emoji: '🎏', navLabel: '🎏 GW・こどもの日', year: 2027,
    h1: '🎏 子どもと楽しむGW・こどもの日特集',
    subtitle: '連休はどこ行く？親子で楽しめるGW・こどもの日のおでかけスポット',
    breadcrumb: 'GW・こどもの日特集', ldName: '2027年 子どもと楽しむGW・こどもの日特集',
    title: p => `子どもと楽しむGW・こどもの日特集【2027】${p}の子連れおでかけスポット｜おでかけナビ`,
    ogTitle: '🎏 子どもと楽しむGW・こどもの日特集｜連休のおでかけ',
    desc: (p, n) => `連休はどこ行く？2027年のGW・こどもの日を親子で楽しめる${p}のおでかけ先を${n}件掲載。遊び・体験スポットと、春の花が楽しめる公園・庭園を対象年齢・駐車場の有無つきで紹介。`,
    intro: (p, list) => `「おでかけナビ」に登録されているスポットの中から、2027年のGW・こどもの日を子どもと楽しめる${p}のおでかけ先（${list}）をまとめました。遊びや体験を楽しめるスポットと、春の花を楽しめる公園・庭園に分けています。連休は混雑しやすいため、企画や日程が発表されるまでは「日程は発表待ち」と表示しています。`,
    notice: '連休中は混雑や営業時間の変更、イベントの有無が変わることがあります。お出かけ前に必ず公式サイトで最新情報をご確認ください。花の見頃は年によって変わります。',
    seasonLink: ['🌸 春のお出かけ', 'season/spring/'],
    groups: [
      { id: 'group-1', title: '🎏 遊び・体験のおでかけ', sub: '連休に家族で遊べる遊園地・牧場・体験スポットです', match: t => t === 'play' },
      { id: 'group-2', title: '🌷 春の花を楽しめる公園・庭園', sub: 'チューリップ・ネモフィラ・藤・芝桜など、春の花が楽しめる場所です', match: t => t === 'flower' },
    ],
    groupChips: [{ g: 0, label: '🎏 遊び・体験' }, { g: 1, label: '🌷 花の名所' }],
    order: [], ctaText: '🧭 おでかけナビで連休のおでかけ先を探す', ctaParam: 'gw',
  },
  mizuasobi: {
    key: '水遊び', slug: 'mizuasobi', tentativeLabel: '例年夏に営業・2027年の期間は発表待ち', emoji: '💦', navLabel: '💦 水遊び', year: 2027,
    h1: '💦 子どもと楽しむ水遊び特集',
    subtitle: 'プールもじゃぶじゃぶ池も！親子で楽しめる夏の水遊びスポット',
    breadcrumb: '水遊び特集', ldName: '2027年 子どもと楽しむ水遊び特集',
    title: p => `子どもと楽しむ水遊び特集【2027】${p}のプール・じゃぶじゃぶ池｜おでかけナビ`,
    ogTitle: '💦 子どもと楽しむ水遊び特集｜プール・じゃぶじゃぶ池',
    desc: (p, n) => `プールもじゃぶじゃぶ池も！2027年の夏を親子で楽しめる${p}の水遊びスポットを${n}件掲載。プール・水遊び場のある公園・遊園地の夏の企画を、対象年齢・駐車場の有無つきで紹介。`,
    intro: (p, list) => `「おでかけナビ」に登録されているスポットの中から、2027年の夏に子どもと水遊びを楽しめる${p}のおでかけ先（${list}）をまとめました。プール、じゃぶじゃぶ池や噴水のある公園、遊園地・水族館などの夏の水遊び企画に分けています。営業期間や企画は年によって変わるため、発表されるまでは「日程は発表待ち」と表示しています。`,
    notice: '営業期間・利用条件（身長制限・おむつの扱いなど）・料金は変更になることがあります。お出かけ前に必ず公式サイトで最新情報をご確認ください。',
    seasonLink: ['☀️ 夏のお出かけ', 'season/summer/'],
    groups: [
      { id: 'group-1', title: '🏊 プール', sub: '屋外・屋内のプールです', match: t => t === 'pool' },
      { id: 'group-2', title: '🌊 じゃぶじゃぶ池・水遊び場のある公園', sub: '小さな子でも遊びやすい、浅い水遊び場や噴水のある公園です', match: t => t === 'park' },
      { id: 'group-3', title: '🎡 遊園地・水族館などの夏の水遊び企画', sub: '夏の期間に水遊びやプールが楽しめる施設です', match: t => t === 'themepark' },
    ],
    groupChips: [{ g: 0, label: '🏊 プール' }, { g: 1, label: '🌊 公園の水遊び場' }, { g: 2, label: '🎡 遊園地・水族館' }],
    order: [], ctaText: '🧭 おでかけナビで水遊びスポットを探す', ctaParam: 'mizuasobi',
  },
  natsumatsuri: {
    key: '夏祭り・花火', slug: 'natsumatsuri-hanabi', tentativeLabel: '例年夏に開催・2027年の日程は発表待ち', emoji: '🎆', navLabel: '🎆 夏祭り・花火', year: 2027,
    h1: '🎆 子どもと楽しむ夏祭り・花火特集',
    subtitle: '夜のおでかけも楽しい！親子で楽しめる夏祭り・花火のあるスポット',
    breadcrumb: '夏祭り・花火特集', ldName: '2027年 子どもと楽しむ夏祭り・花火特集',
    title: p => `子どもと楽しむ夏祭り・花火特集【2027】${p}の子連れスポット｜おでかけナビ`,
    ogTitle: '🎆 子どもと楽しむ夏祭り・花火特集',
    desc: (p, n) => `夜のおでかけも楽しい！2027年の夏祭り・花火を親子で楽しめる${p}のおでかけ先を${n}件掲載。夜間営業や花火のある遊園地・牧場・公園を、対象年齢・駐車場の有無つきで紹介。`,
    intro: (p, list) => `「おでかけナビ」に登録されているスポットの中から、夏祭りや花火を子どもと楽しめる${p}のおでかけ先（${list}）をまとめました。夜まで営業する遊園地や牧場の花火、公園の花火大会など、施設として行ける場所を中心に載せています。内容や日程は年によって変わるため、発表されるまでは「日程は発表待ち」と表示しています。`,
    notice: '花火や夜間営業は天候により中止・変更になることがあります。開催日・観覧料金・チケットの要否は、お出かけ前に必ず公式サイトでご確認ください。',
    seasonLink: ['☀️ 夏のお出かけ', 'season/summer/'],
    groups: [
      { id: 'group-1', title: '🎆 夏祭り・花火のあるおでかけ先', sub: '夜間営業や打ち上げ花火、夏のお祭りを楽しめる場所です', match: t => t === 'event' },
    ],
    groupChips: [],
    order: [], ctaText: '🧭 おでかけナビで夏祭り・花火スポットを探す', ctaParam: 'natsumatsuri-hanabi',
  },

};

// ------------------------------------------------------------------ 共通ヘルパー
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const ymd = iso => iso.split('-').map(Number);
const md = iso => { const [, m, d] = ymd(iso); return `${m}/${d}`; };
function periodText(starts, ends) {
  const s = starts[0], e = ends[ends.length - 1];
  return ymd(s)[0] === ymd(e)[0] ? `${md(s)}〜${md(e)}` : `${md(s)}〜${ymd(e)[0]}/${md(e)}`;
}
function ageLabel(spot) {
  const a = AGE_ORDER.filter(x => (spot.ages || []).includes(x));
  if (!a.length) return '';
  if (a.length === AGE_ORDER.length) return '幅広い年齢';
  return a.length <= 2 ? a.join('・') : a[0] + '〜' + a[a.length - 1];
}
// 「子ども連れ不可」を含む一文を注意書きとして取り出す（データ自体は変更しない）
function splitWarning(note) {
  const m = note.match(/[^。]*子ども連れ不可[^。]*。?/);
  if (!m) return { note, warn: '' };
  return { note: note.replace(m[0], '').trim(), warn: m[0].trim() };
}
// 施設データの説明文（desc）から短い紹介文を作る（新しい情報は足さない。先頭の施設名は除く）
function descNote(spot) {
  let t = String(spot.desc || '').trim();
  if (t.startsWith(spot.name)) t = t.slice(spot.name.length).trim();
  const sentences = t.split('。').filter(Boolean);
  let out = '';
  for (const s of sentences) { if ((out + s).length > 110 && out) break; out += s + '。'; }
  return out.length > 130 ? out.slice(0, 128) + '…' : out;
}
// いちご狩り：園ごとの情報。データに無い項目は推測せず「公式サイトで確認」にする
function farmInfo(s) {
  const z = s.ichigoSeason || {}, cur = z['2027'] || {}, old = z['2026'] || {};
  // 今季の値を優先。昨季の値を使うときは「昨季」と明記する
  const pick = k => cur[k] ? cur[k] : old[k] ? `【昨季の情報】${old[k]}` : '';
  const text = JSON.stringify([cur.style || old.style, cur.booking || old.booking, (s.ichigoRecommend || {}).meta, s.price]);
  const need = /要予約|予約制|予約のみ|予約必須/.test(text), free = /予約不要|予約なしで/.test(text);
  const booking = need && !free ? '必要' : free && !need ? '不要' : (need && free ? '条件により異なる' : /予約優先/.test(text) ? '予約優先' : '');
  const price = cur.prices || (/^要確認/.test(s.price || '') ? pick('prices') : s.price);
  const stroller = { ok: 'OK', partial: '一部OK' }[s.strollerOk] || '';
  const rows = [['時期', pick('period')], ['料金', price], ['予約', booking && !cur.booking && old.booking ? `${booking}（今季は要確認）` : booking], ['受付', pick('hours')], ['ベビーカー', stroller]];
  return { noreserve: booking === '不要', stroller: s.strollerOk === 'ok', rain: (s.weather || []).includes('雨'), current: !!z['2027'],
    html: `<span class="farm">${rows.map(([k, v]) => `<span><b>${k}</b><span>${esc(v || '公式サイトで確認')}</span></span>`).join('')}</span>` };
}
// index.html から SLUG_OVERRIDES（施設名→URL）を取り出す（整形版・圧縮版どちらでも読める）
function loadSlugOverrides(indexPath) {
  const html = fs.readFileSync(indexPath, 'utf8');
  const m = /const SLUG_OVERRIDES\s*=\s*\{/.exec(html);
  if (!m) throw new Error('index.html に SLUG_OVERRIDES が見つかりません');
  const start = m.index + m[0].length - 1;
  let depth = 0, inStr = null, i = start;
  for (; i < html.length; i++) {
    const c = html[i];
    if (inStr) { if (c === '\\') i++; else if (c === inStr) inStr = null; continue; }
    if (c === '"' || c === "'" || c === '`') { inStr = c; continue; }
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) break; }
  }
  return vm.runInNewContext('(' + html.slice(start, i + 1) + ')');
}

const CSS = `
  .farm{display:block; margin:8px 0; font-size:12.5px; line-height:1.6; font-weight:400;}
  .farm>span{display:flex; gap:8px; border-top:1px dashed #E7DFCF; padding:3px 0;}
  .farm b{flex:0 0 5.8em;}
  .farm>span>span{min-width:0; overflow-wrap:anywhere;}
  body{font-family:"Noto Sans JP",sans-serif; background:#FBF7EF; color:#2B2620; margin:0; padding:0; line-height:1.7;}
  [hidden]{display:none !important;}
  .wrap{max-width:640px; margin:0 auto; padding:20px 18px 60px;}
  header.site{padding:14px 18px; background:#3E8FB0;}
  header.site a{color:#fff; text-decoration:none; font-weight:700;}
  nav.breadcrumb{font-size:13px; color:#6b6258; margin:16px 0 10px;}
  nav.breadcrumb a{color:#3E8FB0; text-decoration:none;}
  h1{font-size:22px; margin:6px 0 2px;}
  .subtitle{font-size:14px; font-weight:700; color:#A34700; margin:0 0 12px;}
  .period-badge{display:inline-block; background:#F4B740; color:#2B2620; border-radius:20px; padding:3px 14px; font-size:13px; margin-bottom:6px; font-weight:700;}
  .count-badge{display:inline-block; background:#E2603A; color:#fff; border-radius:20px; padding:3px 12px; font-size:13px; margin-bottom:14px; margin-left:6px;}
  .intro{margin:10px 0 16px; font-size:14px; color:#4a443c;}
  .season-nav{display:flex; gap:8px; margin:10px 0 18px; flex-wrap:wrap;}
  .season-nav a{flex:1; min-width:70px; text-align:center; background:#fff; border:1px solid #eadfca; border-radius:10px; padding:8px 4px; text-decoration:none; color:#2B2620; font-size:13px; font-weight:700;}
  .season-nav a.current{border-color:#E2603A; background:#FFF1E6;}
  .nav-title{font-size:15px; margin:28px 0 8px;}
  .filter-label{font-size:12px; color:#928a7c; margin:0 0 6px;}
  .filter-chips{display:flex; gap:8px; flex-wrap:wrap; margin:0 0 18px;}
  .filter-chips button{font-family:inherit; font-size:13px; font-weight:700; padding:8px 12px; min-height:40px; border-radius:20px; border:1px solid #eadfca; background:#fff; color:#2B2620; cursor:pointer;}
  .filter-chips button[aria-pressed="true"]{border-color:#E2603A; background:#FFF1E6; color:#A34700;}
  .filter-empty{font-size:13px; color:#6b6258; margin:0 0 18px;}
  .region-block{margin:26px 0;}
  .region-title{font-size:16px; font-weight:400; border-left:4px solid #F4B740; padding-left:8px; margin:0 0 2px;}
  .region-title a{color:#2B2620; text-decoration:none;}
  .region-sub{font-size:12px; color:#928a7c; margin:0 0 10px 12px;}
  .facility-list{list-style:none; margin:0; padding:0;}
  .facility-list li{margin-bottom:10px;}
  .facility-list a{display:block; background:#fff; border:1px solid #eadfca; border-radius:10px; padding:12px 14px; text-decoration:none; color:#2B2620; font-size:14px; font-weight:600;}
  .facility-list a .fa-area{display:block; font-weight:400; font-size:12px; color:#928a7c; margin-top:2px;}
  .facility-list a .ev-period{display:inline-block; background:#FFE7CC; color:#A34700; border-radius:20px; padding:1px 10px; font-size:12px; font-weight:700; margin-top:6px;}
  .facility-list a .ev-period.ev-tentative{background:#F1EEE8; color:#6b6258;}
  .facility-list a .badges{display:block; margin-top:6px;}
  .facility-list a .badge{display:inline-block; background:#EAF3E0; color:#3d6b2a; border-radius:20px; padding:1px 10px; font-size:12px; font-weight:700; margin:0 6px 4px 0;}
  .facility-list a .badge-off{background:#F1EEE8; color:#6b6258;}
  .facility-list a .ev-note{display:block; font-weight:400; font-size:12.5px; color:#4a443c; margin-top:4px; line-height:1.6;}
  .facility-list a .ev-warn{display:block; font-weight:700; font-size:12.5px; color:#8A2E12; background:#FDECE6; border:1px solid #F0B9A6; border-radius:8px; padding:6px 10px; margin-top:8px; line-height:1.6;}
  .notice{background:#FFF6EA; border:1px solid #F3C89B; border-radius:10px; padding:10px 12px; font-size:12.5px; color:#4a443c; margin:0 0 18px;}
  .cta{display:block; text-align:center; background:#3E8FB0; color:#fff !important; text-decoration:none; font-weight:700; padding:14px; border-radius:12px; margin:26px 0 10px;}
  .top5{background:#fff; border:2px solid #E2603A; border-radius:14px; padding:14px 12px; margin:0 0 22px;}
  .top5 h2{font-size:18px; margin:0 0 4px; color:#C2410C;}
  .top5 .t5-basis{font-size:12px; color:#6b6258; margin:0 0 10px; line-height:1.7;}
  .top5 .t5-pick{display:flex; flex-wrap:wrap; gap:6px; margin:0 0 12px;}
  .top5 .t5-pick a{font-size:12px; font-weight:700; color:#2B2620; text-decoration:none; background:#FBF7EF; border:1px solid #eadfca; border-radius:20px; padding:5px 11px;}
  .top5 .t5-pick b{color:#C2410C;}
  .top5 .t5-item{background:#FBF7EF; border:1px solid #eadfca; border-radius:12px; padding:13px 12px; margin:0 0 10px; scroll-margin-top:70px;}
  .top5 .t5-hd{display:flex; gap:10px; align-items:center; margin:0 0 6px;}
  .top5 .t5-no{flex:0 0 auto; width:34px; height:34px; border-radius:50%; background:#E2603A; color:#fff; font-size:16px; font-weight:900; display:flex; align-items:center; justify-content:center;}
  .top5 .t5-hd h3{margin:0; font-size:16px; line-height:1.35;}
  .top5 .t5-hd h3 a{color:#2B2620; text-decoration:none;}
  .top5 .t5-area{display:block; font-size:11.5px; font-weight:400; color:#928a7c; margin-top:1px;}
  .top5 .t5-catch{margin:0 0 4px; font-size:14px; font-weight:800; line-height:1.5; color:#C2410C;}
  .top5 .t5-body{margin:0 0 8px; font-size:13px; line-height:1.75; color:#2B2620;}
  .top5 .t5-badges{display:flex; flex-wrap:wrap; gap:5px; margin:0 0 9px;}
  .top5 .t5-badges span{font-size:11px; font-weight:700; background:#EAF3E0; color:#3d6b2a; border-radius:20px; padding:2px 9px;}
  .top5 .t5-price{margin:0 0 6px; padding:8px 10px; border-radius:10px; background:#fff; border:1px solid #eadfca; font-size:12.5px;}
  .top5 .t5-price div{display:flex; gap:8px; padding:1px 0;}
  .top5 .t5-price .lb{flex:0 0 7.2em; color:#6b6258; font-weight:700;}
  .top5 .t5-price .yr{display:block; margin-top:3px; font-size:10.5px; color:#6b6258;}
  .top5 .t5-meta{margin:0 0 6px; font-size:12px; color:#6b6258; line-height:1.65;}
  .top5 .t5-warn{margin:0 0 6px; font-size:12px; line-height:1.6; font-weight:700; color:#8A2E12; background:#FDECE6; border:1px solid #F0B9A6; border-radius:8px; padding:6px 10px;}
  .top5 .t5-go{display:inline-block; font-size:12.5px; font-weight:800; color:#E2603A; text-decoration:none;}
  .top5 .t5-foot{margin:4px 0 0; font-size:10.5px; color:#6b6258; line-height:1.6;}
  .feat-jump{display:flex; flex-wrap:wrap; gap:6px; margin:0 0 18px;}
  .feat-jump a{font-size:13px; font-weight:700; color:#2B2620; text-decoration:none; background:#fff; border:1px solid #E2603A; border-radius:20px; padding:7px 13px;}
  .feat-block{scroll-margin-top:70px;}
  .facility-list a .badge-santa{background:#FDECE6; color:#8A2E12;}
  .facility-list a .badge-hint{background:#F1EEE8; color:#6b6258;}
  .feat-block.feat-frame{position:relative; border:3px solid var(--fc); border-radius:18px; background:var(--fb); padding:18px 12px 6px; margin:30px 0; box-shadow:0 4px 14px var(--fs);}
  .feat-frame .region-title{font-size:18px; font-weight:800; color:var(--fc); border-left:0; padding-left:0; margin:0 0 4px;}
  .feat-frame .region-sub{margin-left:0; color:#4a443c;}
  .feat-frame .facility-list a{border:1.5px solid var(--fc);}
  .feat-frame .facility-list a .ev-period{background:var(--fc); color:#fff;}
  .feat-frame.fc-santa{--fc:#3B82D6; --fb:#EAF3FF; --fs:rgba(59,130,214,.25);}
  .feat-frame.fc-market{--fc:#2E9A4F; --fb:#EAF7EC; --fs:rgba(46,154,79,.25);}
  .feat-frame.fc-illumi{--fc:#E2503A; --fb:#FFF0EC; --fs:rgba(226,80,58,.25);}
  .feat-jump a.fj-santa{border-color:#3B82D6; background:#EAF3FF; color:#1F5FA8;}
  .feat-jump a.fj-market{border-color:#2E9A4F; background:#EAF7EC; color:#1F7038;}
  .feat-jump a.fj-illumi{border-color:#E2503A; background:#FFF0EC; color:#B5321F;}
  .cuts{margin:0 0 18px;}
  .cuts-title{font-size:13px; font-weight:700; color:#6b6258; margin:0 0 6px;}
  details.cut{background:#fff; border:1px solid #eadfca; border-radius:10px; margin:0 0 6px;}
  details.cut summary{cursor:pointer; padding:10px 12px; font-size:14px; font-weight:700; min-height:24px;}
  details.cut[open] summary{border-bottom:1px solid #eadfca;}
  details.cut .sec-lead{margin:8px 12px; font-size:12.5px; color:#4a443c;}
  .cut-list{list-style:none; margin:0; padding:0 12px 12px; display:flex; flex-wrap:wrap; gap:8px;}
  .cut-list a{display:block; background:#FBF7EF; border:1px solid #eadfca; border-radius:10px; padding:8px 12px; text-decoration:none; color:#2B2620; font-size:13px; font-weight:700;}
  .cut-list a small{display:block; font-weight:400; font-size:11.5px; color:#A34700; margin-top:1px;}
  .toc{margin:0 0 18px;}
  .toc .sec-title{font-size:15px; margin:0 0 8px;}
  .toc ul{list-style:none; margin:0; padding:0; display:flex; flex-wrap:wrap; gap:8px;}
  .toc a{display:block; background:#fff; border:1px solid #eadfca; border-radius:10px; padding:8px 12px; text-decoration:none; color:#2B2620; font-size:13px; font-weight:700;}
  .toc a small{display:block; font-weight:400; font-size:11.5px; color:#A34700;}
  .filter-pref{display:block; font-size:13px; font-weight:700; margin:0 0 10px;}
  .filter-pref select{font-family:inherit; font-size:16px; min-height:40px; margin-left:8px; padding:4px 10px; border-radius:10px; border:1px solid #eadfca; background:#fff; color:#2B2620;}
  .filter-count{font-size:13px; font-weight:700; color:#A34700; margin:0 0 10px;}
  footer{font-size:12px; color:#928a7c; text-align:center; padding:24px 18px 40px;}
  footer a{color:#3E8FB0;}
`;
const JS = `(function(){
  var chips=document.querySelectorAll('.filter-chips button');
  var items=document.querySelectorAll('.region-block:not(.feat-block) .facility-list li');
  var blocks=document.querySelectorAll('.region-block:not(.feat-block)');
  var empty=document.getElementById('filterEmpty');
  var bar=document.getElementById('filterBar');
  if(!chips.length||!bar)return;
  bar.hidden=false;
  var multi=bar.getAttribute('data-multi')==='1',pref=document.getElementById('filterPref'),on={};
  function match(li,key){return key==='all'||(/^g\\d+$/.test(key)?li.getAttribute('data-g')===key.slice(1):li.getAttribute('data-'+key)==='1');}
  function apply(key){
    if(multi){if(key==='all'){on={};if(pref)pref.value='';}else if(key)on[key]=!on[key];}
    var keys=Object.keys(on).filter(function(k){return on[k];}),p=pref?pref.value:'';
    var all=multi?!keys.length&&!p:key==='all';
    var shown=0;
    items.forEach(function(li){var ok=multi?(!p||li.getAttribute('data-pref')===p)&&keys.every(function(k){return match(li,k);}):match(li,key);li.hidden=!ok;if(ok)shown++;});
    blocks.forEach(function(b){
      var n=b.querySelectorAll('li:not([hidden])').length;
      b.hidden=!n;
      var a=b.id?document.querySelector('.toc a[href="#'+b.id+'"]'):null;
      if(a){var sm=a.querySelector('small');if(sm)sm.textContent=n+'件';a.parentNode.hidden=!n;}
      var t=b.querySelector('.region-title');
      if(t&&document.querySelector('.toc')){if(!t.getAttribute('data-base')){t.setAttribute('data-base',t.textContent.replace(/（\d+件）\s*$/,''));}t.textContent=t.getAttribute('data-base')+'（'+n+'件）';}
    });
    var ce=document.getElementById('filterCount');
    if(ce)ce.textContent=all?('全'+items.length+'件'):('該当 '+shown+'件（全'+items.length+'件中）');
    empty.hidden=shown>0;
    chips.forEach(function(c){var f=c.getAttribute('data-filter');c.setAttribute('aria-pressed',(multi?(f==='all'?all:!!on[f]):f===key)?'true':'false');});
  }
  chips.forEach(function(c){c.addEventListener('click',function(){apply(c.getAttribute('data-filter'));});});
  if(pref){pref.addEventListener('change',function(){apply('');});apply('');}
})();`;

// ------------------------------------------------------------------ 1イベント分のページを作る
// 子連れTOP5（cfg.top5 のとき）。spots.json の ichigoRecommend.rank を持つ施設を、順位順に並べる。
// 表示内容は ichigoRecommend の catch / body / badges / prices / priceNote / meta / caution / pick から作る（足りない項目は出さない）。
function top5Html(cfg, items) {
  if (!cfg.top5) return '';
  const rows = items.filter(r => r.spot.ichigoRecommend && r.spot.ichigoRecommend.rank)
    .sort((a, b) => a.spot.ichigoRecommend.rank - b.spot.ichigoRecommend.rank).slice(0, 5);
  if (!rows.length) return '';
  const CIRCLED = ['①', '②', '③', '④', '⑤'];
  const picks = new Map();
  rows.forEach((r, k) => (r.spot.ichigoRecommend.pick || []).forEach(label => { if (!picks.has(label)) picks.set(label, []); picks.get(label).push(k); }));
  const pickHtml = picks.size ? `<div class="t5-pick">${[...picks].map(([label, ks]) => `<a href="#t5-${ks[0] + 1}"><b>${esc(label)}</b> → ${ks.map(k => CIRCLED[k]).join('')}</a>`).join('')}</div>` : '';
  const item = (r, k) => {
    const rc = r.spot.ichigoRecommend, url = `${BASE}${r.slug}/`;
    const badges = (rc.badges || []).length ? `<div class="t5-badges">${rc.badges.map(b => `<span>${esc(b)}</span>`).join('')}</div>` : '';
    const price = (rc.prices || []).length ? `<div class="t5-price">${rc.prices.map(([l, t]) => `<div><span class="lb">${esc(l)}</span><span>${esc(t)}</span></div>`).join('')}${rc.priceNote ? `<span class="yr">${esc(rc.priceNote)}</span>` : ''}</div>` : '';
    return `<article class="t5-item" id="t5-${k + 1}"><div class="t5-hd"><span class="t5-no">${k + 1}</span><h3><a href="${url}">${esc(r.spot.name)}</a><span class="t5-area">📍 ${esc(r.spot.area)}</span></h3></div>`
      + (rc.catch ? `<p class="t5-catch">${esc(rc.catch)}</p>` : '') + (rc.body ? `<p class="t5-body">${esc(rc.body)}</p>` : '') + badges + price
      + (rc.meta ? `<p class="t5-meta">⏰ ${esc(rc.meta)}</p>` : '') + (rc.caution ? `<p class="t5-warn">⚠️ ${esc(rc.caution)}</p>` : '')
      + `<a class="t5-go" href="${url}">おでかけナビで詳しく見る →</a></article>`;
  };
  return `<section class="top5" aria-labelledby="top5-title"><h2 id="top5-title">🍓 子連れで行きたい！いちご狩りTOP5</h2>`
    + `<p class="t5-basis">選んだ基準は、ベビーカーで入れるか／小さい子の料金／設備／行きやすさ。口コミの順位ではなく、掲載データをもとにした目安です。</p>`
    + pickHtml + rows.map(item).join('')
    + `<p class="t5-foot">料金・日程は年や時期で変わります。2027年の最新情報は、お出かけ前に公式サイトでご確認ください。</p></section>`;
}

function buildPage(cfg, spots, SLUGS) {
  let items = spots
    .filter(s => (s.events || []).includes(cfg.key) && s.eventInfo && s.eventInfo[cfg.key])
    .map(s => {
      // URLは spots.json の slug 項目を優先し、無ければ index.html の SLUG_OVERRIDES（旧方式）を使う
      const slug = s.slug || SLUGS[s.name];
      if (!slug) throw new Error('URLが確定していない施設です（slug が無い）: ' + s.name);
      return { spot: s, slug };
    });
  // 日程が確定している施設を先に、「日程は発表待ち」（tentative）の施設は後ろに並べる
  const tent = r => r.spot.eventInfo[cfg.key].tentative ? 1 : 0;
  items.sort((a, b) => {
    if (tent(a) !== tent(b)) return tent(a) - tent(b);
    const ia = cfg.order.indexOf(a.spot.name), ib = cfg.order.indexOf(b.spot.name);
    if (cfg.farmInfo) {
      const cur = r => (r.spot.ichigoSeason || {})['2027'] ? 0 : 1;
      if (cur(a) !== cur(b)) return cur(a) - cur(b);
    }
    return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
  });
  if (!items.length) throw new Error(`${cfg.key} の施設が見つかりません`);
  const infoOf = r => r.spot.eventInfo[cfg.key];
  const AREA_ID = { '東京': 'tokyo', '神奈川': 'kanagawa', '埼玉': 'saitama', '千葉': 'chiba', '茨城': 'ibaraki', '栃木': 'tochigi', '群馬': 'gunma', '山梨': 'yamanashi', '静岡': 'shizuoka', '長野': 'nagano', '福島': 'fukushima' };
  const prefName = p => (p === '東京' ? '東京都' : p === '北海道' ? p : p + '県');
  const areaPrefs = PREF_ORDER.filter(p => items.some(r => r.spot.region === p));
  const groupIdx = cfg.byArea ? (r => areaPrefs.indexOf(r.spot.region)) : (r => cfg.groups.findIndex(g => g.match(infoOf(r).type)));
  items.forEach(r => { if (groupIdx(r) < 0) throw new Error(`${cfg.key}: グループに入らない施設があります: ${r.spot.name}（type=${infoOf(r).type}）`); });
  const groups = cfg.byArea
    ? areaPrefs.map((p, gi) => ({ id: 'area-' + AREA_ID[p], title: `${cfg.emoji} ${prefName(p)}の${cfg.key}スポット`, sub: 'サンタ・マーケット・イルミネーションのバッジで見分けられます', list: items.filter(r => groupIdx(r) === gi) }))
    : cfg.groups.map((g, gi) => Object.assign({ list: items.filter(r => groupIdx(r) === gi) }, g)).filter(g => g.list.length);

  const dated = items.filter(r => !infoOf(r).tentative);
  const hasTentative = dated.length < items.length;
  const starts = dated.map(r => infoOf(r).start).filter(Boolean).sort();
  const cap = e => (cfg.until && e > cfg.until) ? cfg.until : e;
  const ends = dated.map(r => cap(infoOf(r).end)).filter(Boolean).sort();
  const period = cfg.periodOverride || (starts.length ? periodText(starts, ends) : '');
  const n = items.length;
  const prefs = PREF_ORDER.filter(p => items.some(r => r.spot.region === p));
  const prefList = prefs.join('・');
  const prefText = prefs.length > 3 ? (prefs.some(p => NEARBY.includes(p)) ? '関東・近県' : '関東') : prefList;
  const URL = `${SITE}event/${cfg.slug}/`;
  const title = cfg.title(prefText), desc = cfg.desc(prefText, n);

  const card = r => {
    const s = r.spot, i = infoOf(r);
    const { note, warn } = splitWarning((i.note || descNote(s)).replace(cfg.farmInfo ? /\s*営業期間・予約の要否・料金は園ごとに異なるため、今年の営業は公式サイトで確認を。/ : /$^/, ''));
    const badges = [];
    const al = ageLabel(s);
    if (al) badges.push(`<span class="badge">👶 ${esc(al)}</span>`);
    badges.push(s.parking === 'yes' ? '<span class="badge">🚗 駐車場あり</span>' : '<span class="badge badge-off">🚗 駐車場なし</span>');
    const baby = (s.ages || []).includes('0-1歳') ? '1' : '0';
    const parking = s.parking === 'yes' ? '1' : '0';
    let fa = '';
    const farm = cfg.farmInfo ? farmInfo(s) : null;
    if (farm) fa = ` data-noreserve="${+farm.noreserve}" data-stroller="${+farm.stroller}" data-rain="${+farm.rain}"`;
    if (cfg.cuts) {
      const f = k => (FS[k].has(r.slug) ? '1' : '0');
      fa = ` data-santa="${f('santa')}" data-market="${f('market')}" data-illumi="${f('illumi')}"`;
      if (f('santa') === '1') badges.push('<span class="badge badge-santa">🎅 サンタ</span>');
      if (f('market') === '1') badges.push('<span class="badge">🎪 マーケット</span>');
      if (f('illumi') === '1') badges.push('<span class="badge">✨ イルミ</span>');
    }
    return `<li data-g="${groupIdx(r)}" data-parking="${parking}" data-baby="${baby}"${cfg.farmInfo ? ` data-pref="${esc(s.region)}"` : ''}${fa}><a href="${BASE}${r.slug}/">${esc(s.name)}<span class="fa-area">${esc(s.area)}</span><span class="ev-period${i.tentative ? ' ev-tentative' : ''}">${cfg.emoji} ${i.tentative ? (cfg.tentativeLabel || '例年開催・今年の日程は発表待ち') : esc((cfg.until && i.end > cfg.until && i.start) ? `${md(i.start)}〜${md(cfg.until)}（以降も開催）` : (i.periodLabel || ''))}</span><span class="badges">${badges.join('')}</span>${farm ? farm.html : ''}<span class="ev-note">${esc(note)}</span>${warn ? `<span class="ev-warn">⚠️ ${esc(warn)}</span>` : ''}</a></li>`;
  };

  // ---- 見どころ別セクション（一覧より先に出す）
  const sentencesOf = (text, re) => String(text || '').split('。').map(x => x.trim()).filter(x => x && re.test(x)).map(x => x + '。').join('');
  const shortOf = (text, max) => { let out = ''; for (const x of String(text || '').split('。').filter(Boolean)) { if (out && (out + x).length > max) break; out += x + '。'; } return out; };
  const featSections = (cfg.featured || []).map(sec => {
    let rows = items.map(r => ({ r, i: r.spot.eventInfo[sec.infoKey] || (sec.infoKey === 'クリスマス' ? infoOf(r) : null) }))
      .filter(x => x.i && (sec.names ? sec.names.includes(x.r.spot.name) : sec.find(x.r.spot, x.i)));
    if (sec.names) rows.sort((a, b) => sec.names.indexOf(a.r.spot.name) - sec.names.indexOf(b.r.spot.name));
    return { sec, rows };
  }).filter(x => x.rows.length);
  const featCard = (x, sec) => {
    const s = x.r.spot, i = x.i;
    const text = sec.sentence ? sentencesOf(i.note, sec.sentence) : shortOf(i.note, sec.short || 110);
    const per = i.tentative ? (cfg.tentativeLabel || '日程は発表待ち')
      : ((cfg.until && i.end > cfg.until && i.start) ? `${md(i.start)}〜${md(cfg.until)}（以降も開催）` : (i.periodLabel || ''));
    const al = ageLabel(s), b = [];
    const tg = sec.tag ? sec.tag(s.name) : null;
    if (tg) b.push(`<span class="badge ${tg[1] ? 'badge-santa' : 'badge-hint'}">${esc(tg[0])}</span>`);
    if (al) b.push(`<span class="badge">👶 ${esc(al)}</span>`);
    b.push(s.parking === 'yes' ? '<span class="badge">🚗 駐車場あり</span>' : '<span class="badge badge-off">🚗 駐車場なし</span>');
    return `<li><a href="${BASE}${x.r.slug}/">${esc(s.name)}<span class="fa-area">${esc(s.area)}</span><span class="ev-period">${cfg.emoji} ${esc(per)}</span><span class="badges">${b.join('')}</span><span class="ev-note">${esc(text)}</span></a></li>`;
  };
  const FSK = { santa: ['feat-santa', 'feat-santa2'], market: ['feat-market'], illumi: ['feat-illumi'] };
  const FS = {};
  Object.keys(FSK).forEach(k => { FS[k] = new Set(featSections.filter(x => FSK[k].includes(x.sec.id)).flatMap(x => x.rows.map(y => y.r.slug))); });
  const groupHtml = groups.map(g => `<div class="region-block" id="${g.id}"><h2 class="region-title">${g.title}（${g.list.length}件）</h2><div class="region-sub">${g.sub}</div><ul class="facility-list">${g.list.map(card).join('')}</ul></div>`).join('');
  const cntOf = x => x.rows.length + (x.sec.jumpWith || []).reduce((a, id) => a + ((featSections.find(y => y.sec.id === id) || { rows: [] }).rows.length), 0);
  const featJump = featSections.length ? `<div class="feat-jump">${featSections.filter(x => x.sec.jump).map(x => `<a${cfg.cuts ? ` class="fj-${x.sec.cls}"` : ''} href="#${x.sec.id}">${x.sec.jump}（${cfg.cuts ? cntOf(x) : x.rows.length}）</a>`).join('')}</div>` : '';
  const featBlocks = featSections.map(x => `<div class="region-block feat-block${cfg.cuts ? ' feat-frame fc-' + x.sec.cls : ''}" id="${x.sec.id}"><h2 class="region-title">${x.sec.title}（${x.rows.length}件）</h2><div class="region-sub">${x.sec.sub}</div><ul class="facility-list">${x.rows.map(r => featCard(r, x.sec)).join('')}</ul></div>`).join('');
  const featHtml = featJump + featBlocks;

  // ---- 条件でざっくり切り分け・地域ナビ（cfg.cuts のとき）
  const perOf = r => { const i = infoOf(r); return i.tentative ? (cfg.tentativeLabel || '日程は発表待ち') : ((cfg.until && i.end > cfg.until && i.start) ? `${md(i.start)}〜${md(cfg.until)}（以降も開催）` : (i.periodLabel || '')); };
  const cutHtml = (id, title, lead, rs) => rs.length ? `<details class="cut" id="${id}"><summary>${title}（${rs.length}件）</summary><p class="sec-lead">${lead}</p><ul class="cut-list">${rs.map(r => `<li><a href="${BASE}${r.slug}/">${esc(r.spot.name)}<small>${esc(perOf(r))}</small></a></li>`).join('')}</ul></details>` : '';
  const cutsHtml = cfg.cuts ? `<div class="cuts"><div class="cuts-title">🔎 条件でざっくり切り分け</div>`
    + cutHtml('cut-santa', '🎅 サンタに会える・サンタ気分', 'サンタに会える企画や、サンタのお手伝いができる企画があるところです。', items.filter(r => FS.santa.has(r.slug)))
    + cutHtml('cut-market', '🎪 クリスマスマーケット', 'ヒュッテが並ぶマーケットやマルシェを開くところです。', items.filter(r => FS.market.has(r.slug)))
    + cutHtml('cut-illumi', '✨ イルミネーション', '点灯期間が分かる、光の演出を楽しめるところです。', items.filter(r => FS.illumi.has(r.slug)))
    + cutHtml('cut-baby', '👶 0〜1歳から行きやすい', '説明に、0〜1歳から行きやすいとあるところです。', items.filter(r => (r.spot.ages || []).includes('0-1歳')))
    + `</div>` : '';
  const tocHtml = cfg.byArea ? `<nav class="toc" aria-label="地域から探す"><h2 class="sec-title">📍 地域から探す</h2><ul>${groups.map(g => `<li><a href="#${g.id}">${g.title.replace(/^\S+\s/, '').replace(/の.*$/, '')}<small>${g.list.length}件</small></a></li>`).join('')}</ul></nav>` : '';
  const ld1 = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'おでかけナビ', item: SITE }, { '@type': 'ListItem', position: 2, name: 'イベント特集', item: SITE + 'event/' }, { '@type': 'ListItem', position: 3, name: cfg.breadcrumb }] };
  const ld2 = { '@context': 'https://schema.org', '@type': 'ItemList', name: cfg.ldName, numberOfItems: n, itemListElement: items.map((r, k) => ({ '@type': 'ListItem', position: k + 1, name: r.spot.name, url: SITE + r.slug + '/' })) };
  const pyJson = v => JSON.stringify(v).replace(/":/g, '": ').replace(/,"/g, ', "');

  const bySlug = Object.fromEntries(Object.values(EVENTS).map(e => [e.slug, e]));
  // 並び順はアプリのメニューと同じ（1月のイベントから）。下書き（draft）の特集は、そのページ自身のとき以外は出さない
  const nav = EVENT_NAV.filter(([slug]) => !bySlug[slug] || !bySlug[slug].draft || bySlug[slug] === cfg)
    .map(([slug, label]) => `<a class="season-nav-item${bySlug[slug] === cfg ? ' current' : ''}" href="${BASE}event/${slug}/">${label}</a>`).join('') + `<a class="season-nav-item" href="${BASE}${cfg.seasonLink[1]}">${cfg.seasonLink[0]}</a>`;
  const chips = [['all', 'すべて'], ...cfg.groupChips.map(c => ['g' + c.g, c.label]), ...(cfg.cuts ? [['santa', '🎅 サンタ'], ['market', '🎪 マーケット'], ['illumi', '✨ イルミネーション']] : []), ['parking', '🚗 駐車場あり'], ...(cfg.farmInfo ? [['noreserve', '📅 予約不要'], ['stroller', '🍼 ベビーカーOK'], ['rain', '☔ 雨でもOK']] : [['baby', '👶 0〜1歳から']])]
    .map(([k, l]) => `<button type="button" data-filter="${k}" aria-pressed="${k === 'all' ? 'true' : 'false'}">${l}</button>`).join('');

  const filterBarHtml = `<div id="filterBar"${cfg.farmInfo ? ' data-multi="1"' : ''} hidden>
<div class="filter-label">${cfg.farmInfo ? '条件でしぼる（組み合わせできます）' : '条件でしぼる'}</div>
${cfg.farmInfo ? `<label class="filter-pref">都県<select id="filterPref"><option value="">すべて</option>${prefs.map(p => `<option value="${p}">${prefName(p)}（${items.filter(r => r.spot.region === p).length}件）</option>`).join('')}</select></label>` : ''}
<div class="filter-chips">${chips}</div>
${cfg.cuts || cfg.farmInfo ? '<p class="filter-count" id="filterCount" aria-live="polite"></p>' : ''}<p class="filter-empty" id="filterEmpty" hidden>この条件に合う施設は今のところありません。</p>
</div>`;
  const html = `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${URL}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="おでかけナビ">
<meta property="og:title" content="${esc(cfg.ogTitle)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${URL}">
<meta property="og:locale" content="ja_JP">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${esc(cfg.ogTitle)}">
<meta name="twitter:description" content="${esc(desc)}">
<script type="application/ld+json">${pyJson(ld1)}</script>
<script type="application/ld+json">${pyJson(ld2)}</script>

<style>${CSS}${SITE_HEADER_CSS}</style>
</head>
<body>
${SITE_HEADER}
<div class="wrap">
<nav class="breadcrumb"><a href="${SITE}">おでかけナビ</a> ／ <a href="${SITE}event/">イベント特集</a> ／ ${esc(cfg.breadcrumb)}</nav>
${period ? `<div class="period-badge">${period}</div>` : ''}
<div class="count-badge">${n}件掲載</div>
<h1>${cfg.h1}</h1>
<p class="subtitle">${cfg.subtitle}</p>
<p class="intro">${esc(cfg.intro(prefText, prefList))}</p>
${cfg.cuts ? featJump + cutsHtml + tocHtml : filterBarHtml}
<div class="notice">${esc(cfg.notice)}${hasTentative ? '「日程は発表待ち」の施設は、発表され次第、更新します。' : ''}</div>
${cfg.cuts ? featBlocks + filterBarHtml : featHtml}
${top5Html(cfg, items)}
${groupHtml}
<a class="cta" href="${BASE}${cfg.ctaParam ? `?event=${cfg.ctaParam}` : ''}">${cfg.ctaText}</a>
<h2 class="nav-title">🗓️ ほかの季節イベントも見る</h2>
<div class="season-nav">${nav}</div>
</div>
<footer>
  データ出典・運営者情報・免責事項は<a href="${BASE}">おでかけナビ トップページ</a>の「よくある質問」「運営者について」でご確認いただけます。<br>
  © おでかけナビ
</footer>
<script>${JS}</script>
</body>
</html>`;
  return { html, n, period, groups: groups.map(g => `${g.title}${g.list.length}`) };
}

const SLUGS = loadSlugOverrides(INDEX_PATH);
const spots = JSON.parse(fs.readFileSync(SPOTS_PATH, 'utf8'));
const HELD = argv.includes('--include-held');
Object.values(EVENTS).filter(e => e.hold && !HELD && ONLY !== e.slug && (DRAFTS || !e.draft)).forEach(e => console.log(`${e.key}特集ページは生成しません（${e.hold}）。生成するときは --include-held か --only ${e.slug}`));
Object.values(EVENTS).filter(e => (ONLY ? e.slug === ONLY : (DRAFTS || !e.draft)) && (!e.hold || HELD || ONLY === e.slug) && (!e.external || argv.includes('--include-external'))).forEach(cfg => {
  const r = buildPage(cfg, spots, SLUGS);
  const out = path.join(OUT_DIR, 'event', cfg.slug, 'index.html');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, r.html);
  console.log(`${cfg.key}特集ページを生成しました: ${out}（${r.n}件・${r.period}）`);
});
