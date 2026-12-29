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
      desc: "ばんごうを おすだけ！ さいごに かおが わかるよ。ハズレが でると おもしろがおに！"
    },
    {
      id: "camera",
      path: "camera/",
      icon: "🤳",
      tint: "#E3D8F5",
      name: "へんがおカメラ",
      desc: "カメラで ミラーや へんがおに へんしん！"
    },
    {
      id: "oekaki",
      path: "oekaki/",
      icon: "🖍️",
      tint: "#FFE0F0",
      name: "おえかき",
      desc: "じゆうがき・ぬりえ・なぞりがき。かいた え は のこせるよ！"
    },
    {
      id: "meiro",
      path: "meiro/",
      icon: "🐥",
      tint: "#CDEFE2",
      name: "はこべ！ふしぎなボール",
      desc: "ゆびで かぜを おくって ボールを ゴールへ！"
    },
    {
      id: "guragura",
      path: "guragura/",
      icon: "🏝️",
      tint: "#D5F0FF",
      name: "ぐらぐら島！",
      desc: "どうぶつを 島に つんでいこう！ どこまで つめるかな？"
    },
    {
      id: "maru",
      path: "maru/",
      icon: "⭕",
      tint: "#FFD9CC",
      name: "みっつならべて！",
      desc: "3つ ならべたら かち！ ひとりでも ふたりでも"
    },
    {
      id: "pitari",
      path: "pitari/",
      icon: "⏱️",
      tint: "#FBE7A6",
      name: "ぴったりとめて！",
      desc: "3〜30びょうを ねらって ストップ！ だれが ちかいかな？"
    },
    {
      id: "thirty",
      path: "thirty/",
      icon: "🔢",
      tint: "#CFEAFB",
      name: "30いったらまけ",
      desc: "30を いったら まけ！ ひとりでも ふたりでも"
    }
    // 次のゲームはここに追加:
    // { id: "bingo", path: "bingo/", icon: "🎱", name: "ビンゴ大会", desc: "ばんごうを おすだけ！ さいごに かおが わかるよ。ハズレが でると おもしろがおに！" }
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

  /* ゲームの がめんでは ピンチ・ダブルタップの ズームを とめる（トップ画面は そのまま）。
     data-game が ついている ページ だけが たいしょう。 */
  function noZoom() {
    if (!document.body || !document.body.hasAttribute("data-game")) return;
    var m = document.querySelector('meta[name="viewport"]');
    if (m) m.setAttribute("content", "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover");
    var st = document.createElement("style");
    // 「パン（うごかす）だけ」ゆるす＝ ピンチと ダブルタップの ズームは なし。キャンバスなどの touch-action:none は そのまま ゆうせん
    st.textContent = "*{touch-action:pan-x pan-y}";
    document.head.appendChild(st);
    ["gesturestart", "gesturechange", "gestureend"].forEach(function (t) {      // iPhone の ピンチ
      document.addEventListener(t, function (e) { e.preventDefault(); }, { passive: false });
    });
    document.addEventListener("touchmove", function (e) {                       // ゆび2ほん いじょう
      if (e.touches && e.touches.length > 1) e.preventDefault();
    }, { passive: false });
  }

  /* オフライン対応：パークのどのページを開いても、全ゲームを まとめて保存する */
  function offline() {
    if (!("serviceWorker" in navigator)) return;
    var note = null, lead = document.querySelector(".ah-lead");
    if (lead) {
      note = document.createElement("p");
      note.setAttribute("role", "status");
      note.style.fontSize = "13px";
      lead.parentNode.appendChild(note);
    }
    function say(t) { if (note) note.textContent = t; }

    navigator.serviceWorker.register(new URL("sw.js", ROOT).href).then(function () {
      return navigator.serviceWorker.ready;
    }).then(function (reg) {
      if (!navigator.onLine) { say("📴 オフラインで あそんでいます"); return; }
      say("⏳ オフライン用に ほぞん中…");
      var ch = new MessageChannel();
      ch.port1.onmessage = function (e) {
        say(e.data.failed.length ? "⚠️ 一部を ほぞんできませんでした" : "✅ オフラインでも あそべます");
      };
      reg.active.postMessage({ type: "precache", pages: [ROOT].concat(GAMES.map(gameUrl)) }, [ch.port2]);
    }).catch(function () {});
  }

  noZoom();
  renderHub();
  fillDrawer();
  shareUrl();
  offline();
})();
