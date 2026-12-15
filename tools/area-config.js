// おでかけナビ エリア特集の定義（build-area-pages.js と build-static-pages.js の両方が読む）
//   エリアを増やす・名前を変える時はここだけ編集する。
//   cities は「都道府県スラッグ/市区町村スラッグ」。filter は一部の施設だけに絞る時に使う。
//   comment を書くと、メニューでエリアを選んだ時の「◯◯特集」カードに表示される（書かなければ「◯◯のお出かけスポットを集めました。」）。
//   書いたら node tools/sync-area-defs.js index.html を実行する。
'use strict';
const has = (s, w) => String(s || '').includes(w);
const AREAS = [
  { pref: 'kanagawa', slug: 'hakone-odawara', name: '箱根・小田原', comment: '自然や観光、遊びを満喫できる箱根・小田原エリア。\n乗り物やミュージアム、動物とのふれあいなど、子どもと一緒に楽しめるスポットを集めました。', cities: ['kanagawa/hakone', 'kanagawa/odawara', 'kanagawa/yugawara', 'kanagawa/manazuru'] },
  { pref: 'kanagawa', slug: 'shonan', name: '湘南', comment: '海や自然を感じながら、親子でのんびり楽しめる湘南エリア。\n海辺の公園や水族館、体験スポットなど、休日のお出かけにぴったりです。', cities: ['kanagawa/fujisawa', 'kanagawa/chigasaki', 'kanagawa/kamakura', 'kanagawa/zushi', 'kanagawa/hiratsuka', 'kanagawa/oiso', 'kanagawa/ninomiya', 'kanagawa/miura'] },
  // 横浜：すでにある /kanagawa/yokohama/（build-static-pages.js が作る「区のカード」だけのページ）を、同じ住所のまま作り直す。
  //   replace: true … 既存ページと同じURLでも止めずに上書きする（sitemap にはURLを重ねて入れない）
  //   trim: '横浜市' … 区の見出しから「横浜市」を省く（「横浜市中区」→「中区」）／ unit: 一覧の見出しに使う呼び方
  { pref: 'kanagawa', slug: 'yokohama', name: '横浜', comment: '親子で楽しめるお出かけスポットが充実した横浜エリア。\n動物園や遊び場、ショッピング、体験施設など、家族で一日楽しめるスポットが揃っています。', replace: true, trim: '横浜市', unit: '区', lead: '横浜の各区',
    cities: ['kanagawa/yokohama-aoba', 'kanagawa/yokohama-asahi', 'kanagawa/yokohama-hodogaya', 'kanagawa/yokohama-isogo', 'kanagawa/yokohama-izumi', 'kanagawa/yokohama-kanagawa', 'kanagawa/yokohama-kanazawa', 'kanagawa/yokohama-kohoku', 'kanagawa/yokohama-konan', 'kanagawa/yokohama-midori', 'kanagawa/yokohama-minami', 'kanagawa/yokohama-naka', 'kanagawa/yokohama-nishi', 'kanagawa/yokohama-sakae', 'kanagawa/yokohama-seya', 'kanagawa/yokohama-totsuka', 'kanagawa/yokohama-tsurumi', 'kanagawa/yokohama-tsuzuki', 'kanagawa/yokohama'] },
  { pref: 'kanagawa', slug: 'yokosuka-miura', name: '横須賀・三浦', comment: '海や自然に囲まれた、開放感たっぷりの横須賀・三浦エリア。\n水族館や公園、海辺の遊び場など、家族でのお出かけにおすすめです。', cities: ['kanagawa/yokosuka', 'kanagawa/miura'] },
  { pref: 'tokyo', slug: 'tama-area', name: '多摩・八王子', comment: '自然の中で思いっきり遊べるスポットが充実した多摩・八王子エリア。\n大型公園や遊園地、動物とのふれあいなど、体を動かして楽しめる場所が揃っています。', cities: ['tokyo/hachioji', 'tokyo/machida', 'tokyo/tachikawa', 'tokyo/tama', 'tokyo/inagi', 'tokyo/musashino', 'tokyo/chofu', 'tokyo/koganei', 'tokyo/fuchu', 'tokyo/higashikurume', 'tokyo/hino', 'tokyo/akiruno', 'tokyo/nishitokyo', 'tokyo/okutama', 'tokyo/higashiyamato'] },
  { pref: 'tokyo', slug: 'tokyo-bay', name: 'お台場・有明', comment: '遊びも体験もショッピングも楽しめるお台場・有明エリア。\n屋内施設も充実しているので、天気を気にせず親子で一日楽しめます。', partial: true,
    cities: ['tokyo/koto', 'tokyo/minato', 'tokyo/edogawa'],
    // words … この市区だけは、住所か施設名にこの言葉を含むものに絞る（書いていない市区は全件）
    words: { 'tokyo/minato': ['お台場'], 'tokyo/edogawa': ['葛西'] },
    lead: '江東区（豊洲・有明・夢の島など）、港区のお台場、江戸川区の葛西エリア' },
  { pref: 'chiba', slug: 'urayasu-makuhari', name: '浦安・幕張・船橋', comment: 'テーマパークから大型施設まで、遊びの選択肢が豊富なエリア。\n家族で楽しめるレジャー施設や屋内遊び場など、休日のお出かけ先が見つかります。', cities: ['chiba/urayasu', 'chiba/chiba-mihama', 'chiba/funabashi', 'chiba/narashino'] },
  { pref: 'chiba', slug: 'boso', name: '房総', comment: '海や山、自然をたっぷり満喫できる房総エリア。\n動物とのふれあいや収穫体験、公園など、普段とは違う休日を楽しめるスポットを集めました。', cities: ['chiba/kisarazu', 'chiba/kimitsu', 'chiba/futtsu', 'chiba/sodegaura', 'chiba/ichihara', 'chiba/tateyama', 'chiba/minamiboso', 'chiba/kamogawa', 'chiba/kyonan'] },
  { pref: 'saitama', slug: 'kawagoe-tokorozawa-hanno', name: '川越・所沢・飯能', comment: '自然やレジャー、体験スポットが楽しめる川越・所沢・飯能エリア。\n大型公園や遊園地、自然の中で遊べる場所など、子どもとのお出かけにおすすめです。', cities: ['saitama/kawagoe', 'saitama/tokorozawa', 'saitama/hanno', 'saitama/hidaka', 'saitama/sayama'] },
  { pref: 'saitama', slug: 'chichibu-nagatoro', name: '秩父・長瀞', comment: '豊かな自然に囲まれ、季節ごとの楽しみが広がる秩父・長瀞エリア。\n川遊びや自然体験、動物とのふれあいなど、親子で思い出を作れるスポットが揃っています。', cities: ['saitama/chichibu', 'saitama/nagatoro', 'saitama/yokoze', 'saitama/higashichichibu'] },
  { pref: 'ibaraki', slug: 'tsukuba-tsuchiura', name: 'つくば・土浦', comment: '遊びながら学べる施設や自然豊かな公園が楽しめるエリア。\n科学館や体験施設、広々とした遊び場など、子どもの好奇心を刺激するお出かけ先が見つかります。', cities: ['ibaraki/tsukuba', 'ibaraki/tsuchiura', 'ibaraki/ishioka', 'ibaraki/inashiki', 'ibaraki/ushiku', 'ibaraki/toride', 'ibaraki/moriya', 'ibaraki/kasumigaura'] },
  { pref: 'ibaraki', slug: 'mito-oarai', name: '水戸・大洗・日立', comment: '海の魅力と自然、遊びが楽しめる水戸・大洗・日立エリア。\n水族館や公園、レジャー施設など、子どもと一緒に楽しめるスポットを集めました。', cities: ['ibaraki/mito', 'ibaraki/oarai', 'ibaraki/kasama', 'ibaraki/hitachinaka', 'ibaraki/hitachi', 'ibaraki/hitachiota', 'ibaraki/takahagi'] },
  { pref: 'tochigi', slug: 'nasu-shiobara', name: '那須・塩原', comment: '自然の中で動物やレジャーを満喫できる那須・塩原エリア。\n動物園や牧場、遊園地、体験施設など、家族旅行にもおすすめのスポットが充実しています。', cities: ['tochigi/nasu', 'tochigi/nasushiobara'] },
  { pref: 'tochigi', slug: 'nikko-kinugawa', name: '日光・鬼怒川', comment: '世界遺産の日光東照宮や中禅寺湖、鬼怒川温泉など、歴史と自然を満喫できる日光・鬼怒川エリア。\n日光江戸村や東武ワールドスクウェアなどのテーマパークも揃い、家族旅行にもおすすめです。', cities: ['tochigi/nikko'] },
  { pref: 'nagano', slug: 'karuizawa-saku', name: '軽井沢・佐久', comment: '自然に囲まれたリゾート気分を楽しめる軽井沢・佐久エリア。\n公園や遊び場、動物とのふれあいなど、家族でのんびり過ごせるスポットが揃っています。', cities: ['nagano/karuizawa', 'nagano/saku', 'gunma/tsumagoi', 'gunma/naganohara'] },
  { pref: 'gunma', slug: 'minakami-kusatsu', name: 'みなかみ・草津', comment: '山や川など豊かな自然を満喫できるみなかみ・草津エリア。\n自然体験や季節の遊び、温泉旅行と合わせて楽しめるスポットを集めました。', cities: ['gunma/minakami', 'gunma/kusatsu', 'gunma/shibukawa', 'gunma/kawaba', 'gunma/numata'] },
  { pref: 'yamanashi', slug: 'fuji-sanroku', name: '河口湖・御殿場', comment: '富士山の自然を感じながら、思いっきり遊べる河口湖・御殿場エリア。\n遊園地やアスレチック、動物とのふれあいなど、家族で楽しめるレジャースポットが充実しています。', cities: ['yamanashi/fujikawaguchiko', 'yamanashi/yamanakako', 'yamanashi/oshino', 'yamanashi/narusawa', 'yamanashi/fujiyoshida', 'shizuoka/gotemba', 'shizuoka/susono'] },
  { pref: 'yamanashi', slug: 'kofu-fuefuki-koshu', name: '甲府・笛吹・甲州', comment: 'ぶどうやいちごなどの果物狩りが楽しめる、甲府盆地の甲府・笛吹・甲州エリア。\n笛吹川フルーツ公園や昇仙峡、桔梗信玄餅工場など、家族で楽しめるスポットが揃っています。', cities: ['yamanashi/kofu', 'yamanashi/fuefuki', 'yamanashi/koshu', 'yamanashi/yamanashi-city', 'yamanashi/nirasaki', 'yamanashi/kai', 'yamanashi/showa'] },
  { pref: 'shizuoka', slug: 'izu', name: '伊豆・熱海', comment: '海や温泉、自然を楽しめる伊豆・熱海エリア。\n水族館や動物とのふれあい、レジャー施設など、家族旅行にもぴったりのお出かけスポットを集めました。', cities: ['shizuoka/ito', 'shizuoka/atami', 'shizuoka/kawazu', 'shizuoka/kannami', 'shizuoka/higashiizu', 'shizuoka/izu-city', 'shizuoka/izunokuni', 'shizuoka/shimoda', 'shizuoka/numazu', 'shizuoka/mishima', 'shizuoka/nagaizumi'] },
  { pref: 'shizuoka', slug: 'shizuoka-chubu', name: '静岡・清水', comment: '動物園や科学館、公園が揃う静岡・清水・焼津・島田エリア。\n日本平動物園や静岡科学館など、遊びながら学べる施設と、のんびり過ごせる公園が充実しています。', cities: ['shizuoka/shizuoka-city', 'shizuoka/shimizu', 'shizuoka/yaizu', 'shizuoka/fujieda', 'shizuoka/shimada'] },
];
const MIN_SPOTS = 6; // これ未満のエリアは作らない

// words があるエリアは filter を自動で作る（特集ページ側）。同じ words を index.html の絞り込みも使う。
AREAS.forEach(a => {
  if (a.words && !a.filter) a.filter = (spot, cityKey) => !a.words[cityKey] || a.words[cityKey].some(w => has(spot.area, w) || has(spot.name, w));
});

// index.html のハンバーガーメニュー（絞り込み）用に、関数を含まない形で書き出す
const clientAreas = () => AREAS.map(a => ({ pref: a.pref, slug: a.slug, name: a.name, cities: a.cities, ...(a.words ? { words: a.words } : {}), ...(a.comment ? { comment: a.comment } : {}) }));
module.exports = { has, AREAS, MIN_SPOTS, clientAreas };
