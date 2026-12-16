#!/usr/bin/env node
// おでかけナビ 静的ページ共通：ダークモード＋翻訳ボタンを、生成済みHTMLに後付けする
//
// 使い方1（ビルドツールから）:
//   const { applySiteTheme } = require('./site-theme.js');
//   html = applySiteTheme(html);            // 書き出す直前に1回通す
// 使い方2（出力フォルダ一括）:
//   node tools/site-theme.js _build_area     // フォルダ内の *.html すべてに適用（何度流しても同じ結果）
//
// 何をするか
//   ・<head> に、アプリと同じ保存値（localStorage の odekakeThemeV1）を読んで data-theme="dark" を付ける小さなJSを入れる
//   ・ページ自身の <style> を読み、明るい色（背景・文字・枠線）に対応する暗い色のCSSを自動で作って入れる
//     → ページごとにクラス名が違っても、色の固定値が漏れない
//   ・ヘッダーに 🌐 翻訳ボタンを足す（Google翻訳。選んだ言語はアプリと共有：odekakeLangV1）
//   ・アプリ本体（index.html。id="odk-dark-theme" がある）には何もしない
'use strict';
const fs = require('fs'), path = require('path');

const MARK = 'odk-site-theme';

// ---------------------------------------------------------------- 色の計算
function parseColor(s) {
  s = String(s).trim().toLowerCase();
  if (s === 'white') return [255, 255, 255];
  let m = /^#([0-9a-f]{3})$/.exec(s); if (m) return m[1].split('').map(c => parseInt(c + c, 16));
  m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/.exec(s); if (m) return [0, 2, 4].map(i => parseInt(m[1].substr(i, 2), 16));
  return null;
}
function toHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0, s = 0;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  return [h, s, l];
}
function fromHsl(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return '#' + [r, g, b].map(v => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const hex6 = rgb => '#' + rgb.map(v => v.toString(16).padStart(2, '0')).join('');

// 明るい背景 → 暗い背景（アプリのダーク配色に合わせる）
function mapBg(rgb) {
  const h = hex6(rgb);
  if (h === '#ffffff' || h === '#fffdf8') return '#252019';   // カード（アプリの --paper）
  if (h === '#fbf7ef') return '#1B1612';                      // ページ地（アプリの --cream）
  if (h === '#f1eada') return '#39311e';                      // 薄いボタン地
  const [hh, s, l] = toHsl(rgb);
  return fromHsl(hh, clamp(s * 0.55, 0, 0.6), 0.12 + (l - 0.85) * 0.3);
}
// 暗い文字 → 明るい文字
function mapText(rgb) {
  const h = hex6(rgb);
  if (h === '#2b2620') return '#EDE6DA';                      // アプリの --ink
  if (h === '#6b6258' || h === '#6b6259') return '#B3A99B';   // アプリの --ink-soft
  const [hh, s, l] = toHsl(rgb);
  if (l >= 0.8) return null;                                  // もともと明るい文字（白など）はそのまま
  return fromHsl(hh, clamp(s * 0.8, 0, 0.9), clamp(0.93 - l * 0.75, 0.64, 0.9));
}
// 明るい枠線 → 暗い枠線
function mapBorder(rgb) {
  const h = hex6(rgb);
  if (h === '#eadfca' || h === '#e7dfcf') return '#3B3329';   // アプリの --line
  const [hh, s, l] = toHsl(rgb);
  if (l < 0.7) return null;                                   // 色つきの枠はそのまま
  return fromHsl(hh, clamp(s * 0.5, 0, 0.5), 0.1 + (1 - l) * 0.9);
}

// ---------------------------------------------------------------- CSSの読み取り
const COLOR_RE = /#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b|\bwhite\b/g;

function parseCss(css) {
  const out = []; let i = 0;
  while (i < css.length) {
    const o = css.indexOf('{', i); if (o < 0) break;
    const head = css.slice(i, o).trim();
    let d = 1, j = o + 1;
    while (j < css.length && d > 0) { const c = css[j]; if (c === '{') d++; else if (c === '}') d--; j++; }
    const inner = css.slice(o + 1, j - 1);
    out.push(head.startsWith('@') ? { at: head, inner } : { sel: head, body: inner });
    i = j;
  }
  return out;
}
function splitDecls(body) {
  const res = []; let cur = '', depth = 0, q = '';
  for (const ch of body) {
    if (q) { cur += ch; if (ch === q) q = ''; continue; }
    if (ch === '"' || ch === "'") { q = ch; cur += ch; continue; }
    if (ch === '(') depth++; else if (ch === ')') depth--;
    if (ch === ';' && depth === 0) { res.push(cur); cur = ''; } else cur += ch;
  }
  if (cur.trim()) res.push(cur);
  return res.map(d => { const k = d.indexOf(':'); return k < 0 ? null : { prop: d.slice(0, k).trim().toLowerCase(), val: d.slice(k + 1).trim() }; }).filter(Boolean);
}
const prefixSel = s => {
  s = s.trim();
  if (s === 'html' || s === ':root') return 'html[data-theme="dark"]';
  if (/^(html|:root)\s/.test(s)) return 'html[data-theme="dark"] ' + s.replace(/^(html|:root)\s+/, '');
  return 'html[data-theme="dark"] ' + s;
};

function darkRule(sel, body) {
  const decls = splitDecls(body), outs = [];
  const skipBg = /sd-header|sd-banner/.test(sel);
  let keepColor = false;
  const remapVal = (val, fn) => { let changed = false, kept = false; const nv = val.replace(COLOR_RE, m => { const c = parseColor(m); if (!c) return m; const r = fn(c); if (r) { changed = true; return r; } kept = true; return m; }); return { nv, changed, kept }; };
  // 1) 背景
  for (const d of decls) {
    if (!/^background(-color|-image)?$/.test(d.prop) && d.prop !== '--fb') continue;
    if (skipBg) { keepColor = true; continue; }
    const r = remapVal(d.val, c => (toHsl(c)[2] >= 0.85 ? mapBg(c) : null));
    if (r.changed) outs.push(`${d.prop}:${r.nv}`);
    if (r.kept) keepColor = true;           // 色つきの背景（ボタン・バッジ）の上の文字は触らない
  }
  // 2) 枠線
  for (const d of decls) {
    if (!/^(border|outline)(-(top|right|bottom|left))?(-color)?$/.test(d.prop)) continue;
    const r = remapVal(d.val, mapBorder);
    if (r.changed) outs.push(`${d.prop}:${r.nv}`);
  }
  // 3) 文字
  for (const d of decls) {
    if (d.prop !== 'color' && d.prop !== '--fx') continue;
    if (keepColor && d.prop === 'color') continue;
    const r = remapVal(d.val, mapText);
    if (r.changed) outs.push(`${d.prop}:${r.nv}`);
  }
  if (!outs.length) return '';
  return sel.split(',').map(prefixSel).join(',') + '{' + outs.join(';') + '}';
}

function darkCss(css) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  let out = '';
  for (const it of parseCss(css)) {
    if (it.at) { if (/^@(media|supports)/.test(it.at)) { const inner = darkCss(it.inner); if (inner) out += it.at + '{' + inner + '}\n'; } continue; }
    const r = darkRule(it.sel, it.body); if (r) out += r + '\n';
  }
  return out;
}

// ---------------------------------------------------------------- 固定のCSS・JS
const EARLY_JS = `(function(){try{if(localStorage.getItem("odekakeThemeV1")==="dark"){document.documentElement.setAttribute("data-theme","dark");var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content","#1B1612")}}catch(e){}})();`;

const FIXED_CSS = String.raw`
html[data-theme="dark"]{color-scheme:dark}
html[data-theme="dark"] header.site.sd-header{filter:brightness(.82)}
html[data-theme="dark"] img{filter:brightness(.9)}
html[data-theme="dark"] .sd-overlay{background:rgba(0,0,0,.6)}
.odk-lang-btn{font-size:15px}
#sdLang{right:82px}
.odk-lang-float{position:fixed;right:10px;bottom:calc(14px + env(safe-area-inset-bottom));z-index:350;width:40px;height:40px;border:1px solid #eadfca;border-radius:50%;background:#fff;color:#2B2620;font-size:18px;cursor:pointer;box-shadow:0 2px 8px rgba(43,38,32,.22);display:flex;align-items:center;justify-content:center;padding:0}
.odk-lang-menu{position:fixed;top:calc(62px + env(safe-area-inset-top));right:6px;z-index:400;display:none;min-width:176px;max-height:70vh;overflow:auto;padding:6px;background:#fff;border:1px solid #eadfca;border-radius:12px;box-shadow:0 6px 20px rgba(43,38,32,.22)}
.odk-lang-menu.open{display:block}
.odk-lang-menu.float{top:auto;bottom:calc(62px + env(safe-area-inset-bottom))}
.odk-lang-item{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-height:40px;padding:0 12px;border:0;border-radius:8px;background:transparent;color:#2B2620;font:inherit;font-size:14px;font-weight:600;text-align:left;cursor:pointer}
.odk-lang-item.active{background:#EAF4F9;font-weight:800}
.odk-lang-hint{padding:8px 12px 6px;font-size:11px;line-height:1.5;color:#6b6258}
.odk-lang-toast{position:fixed;left:50%;bottom:calc(20px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:500;max-width:min(92vw,420px);padding:10px 16px;border-radius:12px;background:rgba(43,38,32,.94);color:#fff;font-size:13px;line-height:1.6}
html[data-theme="dark"] .odk-lang-float,html[data-theme="dark"] .odk-lang-menu{background:#252019;border-color:#3B3329;color:#EDE6DA}
html[data-theme="dark"] .odk-lang-item{color:#EDE6DA}
html[data-theme="dark"] .odk-lang-item.active{background:#1d3238}
html[data-theme="dark"] .odk-lang-hint{color:#B3A99B}
body{top:0!important}
.skiptranslate>iframe,.goog-te-banner-frame,#goog-gt-tt,.goog-tooltip{display:none!important}
.goog-text-highlight{background:none!important;box-shadow:none!important}
`;

// 翻訳ボタン（Google翻訳ウィジェット）。選んだ言語はアプリと同じ odekakeLangV1 に保存する
const TRANSLATE_JS = String.raw`(function(){"use strict";
var LANGS=[["ja","日本語"],["en","English"],["ko","한국어"],["zh-CN","简体中文"],["zh-TW","繁體中文"],["vi","Tiếng Việt"],["tl","Filipino"],["ne","नेपाली"],["id","Bahasa Indonesia"],["pt","Português"],["es","Español"],["th","ไทย"]];
var KEY="odekakeLangV1",cur="ja",busy=false,btn,menu;
function ls(k,v){try{if(v===undefined)return localStorage.getItem(k);if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch(e){return null}}
function isTr(){return/translated-(ltr|rtl)/.test(document.documentElement.className||"")}
function fire(el){var ev;try{ev=new Event("change",{bubbles:true})}catch(e){ev=document.createEvent("HTMLEvents");ev.initEvent("change",true,true)}el.dispatchEvent(ev)}
function clearCookie(){try{var h=location.hostname,p=h.split("."),x="; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";document.cookie="googtrans="+x;document.cookie="googtrans="+x+"; domain="+h;if(p.length>1)document.cookie="googtrans="+x+"; domain=."+p.slice(-2).join(".")}catch(e){}}
function toast(msg){try{var t=document.createElement("div");t.className="odk-lang-toast";t.textContent=msg;document.body.appendChild(t);setTimeout(function(){if(t.parentNode)t.parentNode.removeChild(t)},6000)}catch(e){}}
var loading=null;
function loadWidget(){if(loading)return loading;loading=new Promise(function(res,rej){
 if(window.google&&window.google.translate&&document.querySelector("select.goog-te-combo")){res();return}
 var holder=document.createElement("div");holder.id="google_translate_element";holder.className="notranslate";holder.setAttribute("translate","no");holder.style.cssText="position:absolute;left:-9999px;top:0;width:1px;height:1px;overflow:hidden";document.body.appendChild(holder);
 window.__odkTrInit=function(){try{new window.google.translate.TranslateElement({pageLanguage:"ja",includedLanguages:"en,ko,zh-CN,zh-TW,vi,tl,ne,id,pt,es,th",autoDisplay:false},"google_translate_element")}catch(e){rej(new Error("init"))}};
 var s=document.createElement("script");s.async=true;s.src="https://translate.google.com/translate_a/element.js?cb=__odkTrInit";s.onerror=function(){rej(new Error("load"))};document.head.appendChild(s);
 var t0=Date.now(),iv=setInterval(function(){if(document.querySelector("select.goog-te-combo")){clearInterval(iv);res()}else if(Date.now()-t0>9000){clearInterval(iv);rej(new Error("timeout"))}},200)});
 loading.catch(function(){loading=null});return loading}
function waitOpt(code){return new Promise(function(res,rej){var t0=Date.now(),iv=setInterval(function(){var c=document.querySelector("select.goog-te-combo");if(c)for(var i=0;i<c.options.length;i++)if(c.options[i].value===code){clearInterval(iv);res(c);return}if(Date.now()-t0>7000){clearInterval(iv);rej(new Error("no-option"))}},200)})}
function pick(code){var c=document.querySelector("select.goog-te-combo");if(!c)return;c.value=code;fire(c)}
function waitTr(code){return new Promise(function(res,rej){var t0=Date.now(),last=t0,iv=setInterval(function(){if(isTr()){clearInterval(iv);res();return}var n=Date.now();if(n-t0>12000){clearInterval(iv);rej(new Error("no-effect"));return}if(n-last>=3000){last=n;try{pick(code)}catch(e){}}},250)})}
function translateTo(code){return loadWidget().then(function(){return waitOpt(code)}).then(function(){pick(code);return waitTr(code)})}
var wTimer=null,quiet=false,watching=false;
function hasJa(t){return/[\u3040-\u30ff\u4e00-\u9fff]/.test(t||"")}
function retranslate(){if(cur==="ja"||busy)return;var c=document.querySelector("select.goog-te-combo");if(!c)return;quiet=true;try{c.value="";fire(c)}catch(e){}setTimeout(function(){try{pick(cur)}catch(e){}setTimeout(function(){quiet=false},2500)},300)}
function watch(){if(watching||!window.MutationObserver)return;watching=true;
 new MutationObserver(function(ms){if(quiet||busy||cur==="ja")return;var hit=false;
  for(var i=0;i<ms.length&&!hit;i++){var m=ms[i];
   if(m.type==="characterData"){var n=m.target;if(n.parentNode&&n.parentNode.nodeName!=="FONT"&&hasJa(n.nodeValue))hit=true}
   else for(var j=0;j<m.addedNodes.length;j++){var a=m.addedNodes[j];if(a.nodeType===3&&a.parentNode&&a.parentNode.nodeName!=="FONT"&&hasJa(a.nodeValue)){hit=true;break}}}
  if(hit){clearTimeout(wTimer);wTimer=setTimeout(retranslate,400)}
 }).observe(document.body,{childList:true,characterData:true,subtree:true})}
function refresh(){if(!btn)return;btn.textContent=busy?"…":"🌐";var it=menu.querySelectorAll(".odk-lang-item");for(var i=0;i<it.length;i++){var on=it[i].getAttribute("data-lang")===cur;it[i].className="odk-lang-item notranslate"+(on?" active":"");it[i].lastChild.textContent=on?"✓":""}}
function setMenu(o){menu.className=menu.className.replace(/\s*open/g,"")+(o?" open":"");btn.setAttribute("aria-expanded",o?"true":"false")}
function select(code){setMenu(false);if(busy||code===cur)return;
 if(code==="ja"){cur="ja";ls(KEY,null);refresh();clearCookie();try{var c=document.querySelector("select.goog-te-combo");if(c){c.value="";fire(c)}}catch(e){}setTimeout(function(){try{if(isTr())location.reload()}catch(e){}},800);return}
 var prev=cur;busy=true;refresh();
 translateTo(code).then(function(){cur=code;ls(KEY,code);watch()}).catch(function(){cur=prev;toast("この環境では翻訳できませんでした。ブラウザ標準の翻訳機能もご利用ください。")}).then(function(){busy=false;refresh()})}
function build(){
 var head=document.querySelector("header.sd-header"),float=!head;
 btn=document.createElement("button");btn.type="button";btn.id="sdLang";btn.className=(float?"odk-lang-float":"sd-btn odk-lang-btn")+" notranslate";btn.setAttribute("translate","no");btn.setAttribute("aria-label","言語を選ぶ（翻訳）");btn.setAttribute("aria-haspopup","true");btn.setAttribute("aria-expanded","false");
 (head||document.body).appendChild(btn);
 menu=document.createElement("div");menu.className="odk-lang-menu notranslate"+(float?" float":"");menu.setAttribute("translate","no");
 var h="";for(var i=0;i<LANGS.length;i++)h+='<button type="button" class="odk-lang-item notranslate" data-lang="'+LANGS[i][0]+'"><span>'+LANGS[i][1]+'</span><span></span></button>';
 h+='<div class="odk-lang-hint" translate="yes">うまく翻訳されない場合は、ブラウザ標準の翻訳機能もご利用ください。</div>';menu.innerHTML=h;document.body.appendChild(menu);
 btn.addEventListener("click",function(e){e.stopPropagation();setMenu(!/\bopen\b/.test(menu.className))});
 menu.addEventListener("click",function(e){e.stopPropagation();var t=e.target;while(t&&t!==menu&&!(t.getAttribute&&t.getAttribute("data-lang")))t=t.parentNode;if(t&&t!==menu)select(t.getAttribute("data-lang"))});
 document.addEventListener("click",function(){setMenu(false)});
 document.addEventListener("keydown",function(e){if(e.key==="Escape")setMenu(false)});
 refresh();
 var saved="";try{saved=new URLSearchParams(location.search).get("tl")||""}catch(e){}if(!saved)saved=ls(KEY)||"";
 var ok=false;if(saved&&saved!=="ja")for(var q=0;q<LANGS.length;q++)if(LANGS[q][0]===saved)ok=true;
 if(ok){var go=function(){setTimeout(function(){if(busy)return;busy=true;refresh();translateTo(saved).then(function(){cur=saved;ls(KEY,saved);watch()}).catch(function(){ls(KEY,null)}).then(function(){busy=false;refresh()})},300)};
  if(document.readyState==="complete")go();else window.addEventListener("load",go,{once:true})}}
try{if(document.body)build();else document.addEventListener("DOMContentLoaded",build)}catch(e){}
})();`;

// ---------------------------------------------------------------- 本体
function applySiteTheme(html) {
  if (html.indexOf('id="odk-dark-theme"') !== -1) return html;   // アプリ本体は対象外
  if (html.indexOf('id="' + MARK + '"') !== -1) return html;     // 適用済み
  if (html.indexOf('</head>') === -1 || html.indexOf('</body>') === -1) return html;
  const styles = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m => m[1]).join('\n');
  const css = darkCss(styles) + FIXED_CSS;
  const headPart = `<script id="${MARK}-early">${EARLY_JS}</script>\n<style id="${MARK}">\n${css}</style>\n`;
  const bodyPart = `<script id="${MARK}-translate">${TRANSLATE_JS}</script>\n`;
  return html.replace('</head>', () => headPart + '</head>').replace(/<\/body>(?![\s\S]*<\/body>)/, () => bodyPart + '</body>');
}

module.exports = { applySiteTheme, darkCss };

if (require.main === module) {
  const root = process.argv[2];
  if (!root) { console.error('使い方: node tools/site-theme.js <フォルダ>'); process.exit(1); }
  let n = 0, skip = 0;
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (e.name !== 'node_modules' && e.name !== '.git') walk(p); continue; }
      if (!/\.html$/.test(e.name)) continue;
      const a = fs.readFileSync(p, 'utf8'), b = applySiteTheme(a);
      if (a === b) { skip++; continue; }
      fs.writeFileSync(p, b); n++;
    }
  })(root);
  console.log(`${n} ファイルに適用（${skip} ファイルは対象外または適用済み）`);
}
