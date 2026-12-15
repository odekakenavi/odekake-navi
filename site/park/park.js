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
      name: "かおパーツ",
      desc: "パーツを番号で選んでいくと、最後に顔がわかる！ ハズレが出るとおもしろ顔に。"
    }
    // 次のゲームはここに追加:
    // { id: "bingo", path: "bingo/", icon: "🎱", name: "ビンゴ大会", desc: "..." }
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
        '<span class="ah-ic" aria-hidden="true">' + esc(g.icon) + "</span>" +
        '<span class="ah-tx"><b>' + esc(g.name) + "</b><span>" + esc(g.desc) + "</span></span>" +
        '<span class="ah-go">あそぶ ▶</span></a>';
    }).join("");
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
  fillDrawer();
})();
