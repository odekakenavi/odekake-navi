/* おでかけパーク オフライン対応（park/sw.js に置く）
   ネットがあれば最新を取得し、つながらない時は保存した分を使います。 */
"use strict";
var PREFIX = "odk-park-";
var CACHE = PREFIX + "v1";

// HTMLやCSSに書かれていないファイル（JSから読み込む画像・音など）はここに足す
var EXTRA = [];

self.addEventListener("install", function () { self.skipWaiting(); });

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) {
      return k.indexOf(PREFIX) === 0 && k !== CACHE;
    }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

// ページ内で読み込んでいるファイルを拾う
function findAssets(text, base, type) {
  var out = [], m;
  function add(u) {
    if (!u || /^(data:|blob:|#)/.test(u)) return;
    var url = new URL(u, base);
    url.hash = "";
    if (url.origin === self.location.origin) out.push(url.href);
  }
  if (type.indexOf("html") >= 0) {
    var tag = /<(script|img|audio|video|source|link)\b[^>]*>/gi;
    while ((m = tag.exec(text))) {
      var isLink = m[1].toLowerCase() === "link";
      if (isLink && !/rel=["'](stylesheet|icon|apple-touch-icon|manifest|preload)["']/i.test(m[0])) continue;
      var a = m[0].match(isLink ? /\shref=["']([^"']+)["']/i : /\ssrc=["']([^"']+)["']/i);
      if (a) add(a[1]);
    }
  }
  if (type.indexOf("html") >= 0 || type.indexOf("css") >= 0) {
    var css = /url\(\s*["']?([^"')]+)["']?\s*\)/g;
    while ((m = css.exec(text))) add(m[1]);
  }
  return out;
}

function precache(pages) {
  var seen = {}, failed = [];
  return caches.open(CACHE).then(function (cache) {
    function save(url) {
      if (seen[url]) return Promise.resolve();
      seen[url] = true;
      return fetch(url, { cache: "no-cache" }).then(function (res) {
        if (!res.ok) throw new Error(res.status);
        var type = res.headers.get("content-type") || "";
        var copy = res.clone();
        return cache.put(url, res).then(function () {
          if (!/html|css/.test(type)) return;
          return copy.text().then(function (t) {
            return Promise.all(findAssets(t, url, type).map(save));
          });
        });
      }).catch(function () { failed.push(url); });
    }
    var list = pages.concat(EXTRA.map(function (u) { return new URL(u, self.location.href).href; }));
    return Promise.all(list.map(save)).then(function () { return failed; });
  });
}

self.addEventListener("message", function (e) {
  if (!e.data || e.data.type !== "precache") return;
  var port = e.ports[0];
  e.waitUntil(precache(e.data.pages).then(function (failed) {
    if (port) port.postMessage({ failed: failed });
  }));
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET" || req.headers.has("range")) return;
  if (new URL(req.url).origin !== self.location.origin) return;

  var net = fetch(req).then(function (res) {
    if (res.status !== 200) return res;
    var copy = res.clone();
    return caches.open(CACHE).then(function (c) { return c.put(req, copy); })
      .catch(function () {}).then(function () { return res; });
  });
  e.waitUntil(net.catch(function () {}));

  function saved() {
    return caches.open(CACHE).then(function (c) {
      return c.match(req, { ignoreSearch: true });
    });
  }
  // 電波が弱い時は3秒で保存分に切りかえる
  var slow = new Promise(function (resolve) { setTimeout(resolve, 3000); })
    .then(saved).then(function (hit) { return hit || net; });
  e.respondWith(Promise.race([net, slow]).catch(function () {
    return saved().then(function (hit) { return hit || Response.error(); });
  }));
});
