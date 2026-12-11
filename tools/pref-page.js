// おでかけナビ 都道府県ページ（/tokyo/ /kanagawa/ …）の見た目と構成の設定
//   build-static-pages.js の prefPage() がこのファイルを読んで、全ての都道府県ページを同じ作りで生成する。
//   東京都だけ・特定の県だけ変えたい時は perPref に書く（書かなければ全県共通）。
'use strict';
module.exports = {
  // ページ内の並び順。使わない項目は消せばページから外れる。
  //   genres … 人気カテゴリ / areas … エリア特集 / cities … 市区町村から探す / facts … おでかけの目安 / seasons … 季節から探す
  sections: ['genres', 'areas', 'cities', 'facts', 'seasons'],
  maxGenres: 3,
  // 見た目（全県共通の初期値）。色は CSS_REGION の初期値と同じ。
  theme: { accent: '#3E8FB0', badge: '#E2603A', bar: '#F4B740', border: '#eadfca', bg: '#FBF7EF', cols: 2 },
  // 県ごとの上書き。例）tokyo: { accent: '#5B6FD6', cols: 3 }
  perPref: {
    // tokyo: {},
  },
  // 「おでかけの目安」に出す項目（施設データにある項目だけで数える。0件の項目は出さない）
  facts: [
    { k: 'rain', label: '🌧️ 雨の日でも楽しめる' },
    { k: 'free', label: '🆓 入場無料' },
    { k: 'baby', label: '👶 0〜1歳から' },
    { k: 'parking', label: '🚗 駐車場あり' },
  ],
};
