/* おでかけパーク 共通スクリプト
   ゲームを増やすときは、下の GAMES に1件足して、park/<id>/index.html を置くだけ。
   （パークのトップと、各ゲームのメニューに自動で反映されます） */
(function () {
  "use strict";

  var GAMES = [
    {
      id: "kao",
      path: "kao/",
      icon: "🙂",
      tint: "#FFE3A8",
      name: "へんがおメーカー",
      desc: "ばんごうを おすだけ！ さいごに かおが わかるよ。ハズレが でると おもしろがおに！",
      blurb: "番号を押していくと、最後に顔が完成するゲーム。ハズレが出るとおもしろい顔に！",
      seoTitle: "へんがおメーカー｜子どもと遊べる無料の顔あそびゲーム【おでかけパーク】",
      seoDesc: "番号を押していくと、最後に顔が完成する子ども向けの無料ゲーム。ハズレが出るとおもしろい顔に！顔パーツの組み合わせを親子で楽しめます。"
    },
    {
      id: "thirty",
      path: "thirty/",
      icon: "🔢",
      tint: "#CFEAFB",
      name: "30いったらまけ",
      desc: "30を いったら まけ！ ひとりでも ふたりでも",
      blurb: "30を言ったら負け。ひとりでも、ふたりでも遊べます。",
      seoTitle: "30いったらまけ｜ひとりでもふたりでも遊べる無料ゲーム【おでかけパーク】",
      seoDesc: "30を言ったら負けになる数字のゲーム。ひとりでも、ふたりでも遊べて、待ち時間や移動中の親子の暇つぶしにぴったりです。"
    },
    {
      id: "maru",
      path: "maru/",
      icon: "⭕",
      tint: "#FFD9CC",
      name: "みっつならべて！",
      desc: "3つ ならべたら かち！ ひとりでも ふたりでも",
      blurb: "3つ並べたら勝ち。ひとりでも、ふたりでも遊べます。",
      seoTitle: "みっつならべて！｜ひとりでもふたりでも遊べる無料ゲーム【おでかけパーク】",
      seoDesc: "3つ並べたら勝ちのミニゲーム。ひとりでも、ふたりでも遊べて、お出かけ先の待ち時間に親子で楽しめます。"
    },
    {
      id: "pitari",
      path: "pitari/",
      icon: "⏱️",
      tint: "#FBE7A6",
      name: "ぴったりとめて！",
      desc: "3〜30びょうを ねらって ストップ！ だれが ちかいかな？",
      blurb: "3〜30秒をねらってストップ。だれが近いか競えます。",
      seoTitle: "ぴったりとめて！｜3〜30秒をねらうストップゲーム【おでかけパーク】",
      seoDesc: "3〜30秒をねらってストップ！だれがいちばん近いかを競って、親子で盛り上がれる無料のミニゲームです。"
    }
    // 次のゲームはここに追加:
    // { id: "bingo", path: "bingo/", icon: "🎱", name: "ビンゴ大会", desc: "（子ども向けのひらがな説明）",
    //   blurb: "（親向けの説明1文。パーク下部の紹介リストに出ます）",
    //   seoTitle: "（ゲーム名｜検索で見つけてほしい特徴【おでかけパーク】）",
    //   seoDesc: "（ゲームページの meta description 用。実際の仕様と合う内容だけ）" }
    // ※ blurb は事実に合う内容だけ。seoTitle / seoDesc は park/<id>/index.html の <head> に貼る元ネタ（詳細は SEO-GUIDE.md）
  ];
  window.ODK_PARK = { games: GAMES };

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // このスクリプトが置かれているフォルダ（= パークのトップ）を基準にURLを作る。
  // 本番（/odekake-navi/）でもテスト用サイトでも、相対位置だけで動く。
  var cs = document.currentScript;
  var ROOT = new URL(".", cs && cs.src ? cs.src : location.href).href; // .../park/
  var APP = new URL("../", ROOT).href;                                 // .../ (おでかけナビ)
  function gameUrl(g) { return new URL(g.path, ROOT).href; }

  function renderHub() {
    var box = document.getElementById("games");
    if (!box) return;
    box.innerHTML = GAMES.map(function (g) {
      return '<a class="ah-card" href="' + esc(gameUrl(g)) + '">' +
        '<span class="ah-ic" aria-hidden="true" style="background:' + esc(g.tint || "#FBE7A6") + '">' + esc(g.icon) + "</span>" +
        '<span class="ah-tx"><b>' + esc(g.name) + "</b><span>" + esc(g.desc) + "</span></span>" +
        '<span class="ah-go">あそぶ ▶</span></a>';
    }).join("") +
      '<div class="ah-card ah-soon"><span class="ah-ic" aria-hidden="true">❓</span>' +
      '<span class="ah-tx"><b>つぎのゲーム じゅんびちゅう</b><span>ゲームはこれからも増えるよ。おたのしみに！</span></span></div>';
  }

  // ページ下部の「あそべるゲーム」紹介（SEO用）。GAMES から作るので、ゲームを足すと自動で増える。
  // 失敗してもゲーム一覧や他の機能には影響しないよう、独立して実行する。
  function renderSeoGames() {
    var ul = document.getElementById("parkSeoGames");
    if (!ul) return;
    ul.innerHTML = GAMES.map(function (g) {
      return '<li><a href="' + esc(gameUrl(g)) + '">' + esc(g.name) + "</a><span>" + esc(g.blurb || g.desc) + "</span></li>";
    }).join("");
  }

  function shareUrl() {
    var b = document.getElementById("sdShare");
    if (!b) return;
    b.onclick = function () {
      var u = location.href;
      if (navigator.share) { navigator.share({ url: u }).catch(function () {}); }
      else if (navigator.clipboard) { navigator.clipboard.writeText(u).then(function () { alert("URLをコピーしました"); }, function () {}); }
    };
  }

  function fillDrawer() {
    var d = document.getElementById("drawer");
    if (!d) return;
    var cur = document.body.getAttribute("data-game") || "";
    var others = GAMES.filter(function (g) { return g.id !== cur; });
    var h = "<h2>🎡 おでかけパーク</h2>" +
      '<a class="park-home" href="' + esc(APP) + '"><span class="em">🧭</span>おでかけナビにもどる</a>' +
      '<a href="' + esc(ROOT) + '"><span class="em">🎡</span>パークのトップ</a>';
    if (others.length) {
      h += '<div class="park-dh">ほかのゲーム</div>';
      others.forEach(function (g) {
        h += '<a href="' + esc(gameUrl(g)) + '"><span class="em">' + esc(g.icon) + "</span>" + esc(g.name) + "</a>";
      });
    } else {
      h += '<p class="park-dn">ゲームはこれから増えていくよ！</p>';
    }
    d.innerHTML = h;
  }

  renderHub();
  try { renderSeoGames(); } catch (e) {}
  fillDrawer();
  shareUrl();
})();
