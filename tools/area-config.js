// おでかけナビ エリア特集の定義（build-area-pages.js と build-static-pages.js の両方が読む）
//   エリアを増やす・名前を変える時はここだけ編集する。
//   cities は「都道府県スラッグ/市区町村スラッグ」。filter は一部の施設だけに絞る時に使う。
'use strict';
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
  { pref: 'tokyo', slug: 'tokyo-bay', name: 'お台場・有明', partial: true,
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
const MIN_SPOTS = 6; // これ未満のエリアは作らない
module.exports = { has, AREAS, MIN_SPOTS };
