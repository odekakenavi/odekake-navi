/* おでかけナビ：新春おみくじの告知（年末の挨拶バナー／年始のポップアップ＆バナー）
   使い方
   ・トップ(index.html)  : <script src="omikuji/banner.js" data-popup defer></script>   → 年始だけポップアップ＋メニュー項目
   ・特集ページ          : <script src="/odekake-navi/omikuji/banner.js" defer></script> → ページ最上部にバナー
   確認用: ?date=2026-12-28 / ?date=2027-01-01 を付けると、その日として表示（本番の記録とは別に保存）*/
(function(){
  var BASE='/odekake-navi/';
  if(/\/omikuji\/(index\.html)?$/.test(location.pathname))return;
  var me=document.currentScript,POPUP=!!(me&&me.hasAttribute('data-popup'));
  var Q=new URLSearchParams(location.search);
  function today(){var o=Q.get('date');if(o&&/^\d{4}-\d{2}-\d{2}$/.test(o)){var p=o.split('-');return{y:+p[0],m:+p[1],d:+p[2],t:1}}
    var s=new Date().toLocaleString('sv-SE',{timeZone:'Asia/Tokyo'});return{y:+s.slice(0,4),m:+s.slice(5,7),d:+s.slice(8,10),t:0}}
  var T=today(),PFX='omikuji:'+(T.t?'test:':'');
  function seijin(y){var w=new Date(Date.UTC(y,0,1)).getUTCDay();return((1-w+7)%7)+1+7}
  var SJ=seijin(T.y),phase=(T.m===12&&T.d>=27)?'pre':(T.m===1&&T.d<=SJ)?'open':'off';
  /* ?summary → 「おでかけまとめ」、?kids → 「うちの子設定」を自動で開く（トップ用） */
  var act=Q.has('summary')?'s':Q.has('kids')?'k':'';
  if(POPUP&&act){var tr=0,iv=setInterval(function(){tr++;var kb=document.getElementById('kidsSuggestOpenBtn'),okS=typeof window.openSummarySheet==='function',okK=!!(kb&&typeof kb.onclick==='function');
    if(act==='s'?okS:okK){clearInterval(iv);setTimeout(function(){try{if(act==='s')window.openSummarySheet(null,'year_end_banner');else kb.click();history.replaceState(null,'',location.pathname+(Q.get('date')?'?date='+Q.get('date'):''))}catch(e){}},400)}
    else if(tr>50)clearInterval(iv)},300)}
  if(phase==='off')return;

  /* ハンバーガーメニューに「おみくじ」を追加（12/27〜成人の日だけ。トップのみ） */
  function leftNow(){var ids=['family'];try{var ks=JSON.parse(localStorage.getItem('odekakeNaviChildrenV1')||'[]');if(Array.isArray(ks))ids=ids.concat(ks.filter(function(c){return c&&typeof c.id==='string'&&c.id}).slice(0,10).map(function(c){return c.id}))}catch(e){}
    return ids.filter(function(id){return!get(T.y+(id==='family'?'':':'+id))}).length}
  /* ハンバーガーメニューに「おみくじ」を出す：「みんなのおでかけ」の直下（保存・記録の6個には入れない）。12/27〜成人の日だけ。トップのみ */
  if(POPUP){ready(function(){try{
    var mw=document.querySelector('.drawer-minna-wrap');if(!mw||document.getElementById('drawerOmikujiBtn'))return;
    var nw=leftNow(),bd=phase==='pre'?'1/1〜':(nw>0?'NEW':''),sub=phase==='pre'?'1月1日から引けます':(nw>0?'1月'+SJ+'日まで引けます':'引いた結果を見る');
    var w=document.createElement('div');w.className='drawer-omikuji-wrap';
    w.innerHTML='<button type="button" class="drawer-omikuji-btn" id="drawerOmikujiBtn"><span class="dmi-icon">🎍</span><span class="dmi-label">新春おでかけおみくじ<small>'+sub+'</small></span>'+(bd?'<span class="dmi-bd">'+bd+'</span>':'')+'<span class="dmi-arrow">›</span></button>';
    mw.parentNode.insertBefore(w,mw.nextSibling);
    w.firstChild.onclick=function(){var c=document.getElementById('drawerCloseBtn');if(c)c.click();location.href=URL_O}
  }catch(e){}})}
  function get(k){try{return localStorage.getItem(PFX+k)}catch(e){return null}}
  function set(k,v){try{localStorage.setItem(PFX+k,v)}catch(e){}}
  /* うちの子設定のお子さまごとに1回ずつ（未設定なら1回） */
  var ids=['family'],nk=0;try{var ks=JSON.parse(localStorage.getItem('odekakeNaviChildrenV1')||'[]');if(Array.isArray(ks)){var q=ks.filter(function(c){return c&&typeof c.id==='string'&&c.id}).slice(0,10).map(function(c){return c.id});ids=ids.concat(q);nk=q.length}}catch(e){}
  function dk0(id){return T.y+(id==='family'?'':':'+id)}
  var total=ids.length,left=ids.filter(function(id){return!get(dk0(id))}).length,rec=null;
  if(total===1){try{rec=JSON.parse(get(dk0(ids[0])))}catch(e){}}
  var once=nk?'みんなで1回＋お子さまごとに1回ずつ':'1回だけ';
  var URL_O=BASE+'omikuji/';
  function visitsThisYear(){try{var o=JSON.parse(localStorage.getItem('odekakeNaviV2')||'{}');return(o.visits||[]).filter(function(v){return v&&typeof v.date==='string'&&v.date.indexOf(T.y+'-')===0}).length}catch(e){return 0}}
  function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}

  var css=document.createElement('style');
  css.textContent='.okb{max-width:760px;margin:12px auto;padding:14px 16px;border-radius:16px;background:linear-gradient(135deg,#b5342b,#d9472b);border:2px solid #f4b740;color:#fff;text-align:center;font-family:"Zen Maru Gothic","Noto Sans JP",sans-serif;line-height:1.6}'+
   '.okb-t{font-size:17px;font-weight:900}.okb .okb-n{font-size:11px;opacity:.85}.okb p{margin:4px 0;font-size:13px}.okb-s{font-weight:700;color:#ffe9a8}'+
   '.okb-a,.okp-b{display:inline-block;margin:6px 4px 0;padding:10px 18px;border-radius:99px;background:#d9472b;color:#fff!important;font-weight:900;font-size:15px;text-decoration:none;border:0;cursor:pointer;font-family:inherit;box-shadow:0 3px 0 #9c2f1a}'+
   '.okb .okb-a{background:#fff7e0;color:#b5342b!important;box-shadow:0 3px 0 #7d1f16}.okb .okb-a.l{background:#fff;color:#1f5670!important;box-shadow:0 3px 0 #7d1f16}.top-feature .okb{max-width:none;margin:0 16px 12px}'+
   '.okb-a.l{background:#3E8FB0;box-shadow:0 3px 0 #1f5670}.okp-b.g{background:transparent;color:#6b6259!important;box-shadow:none;font-weight:700;font-size:13px}'+
   '.okp{position:fixed;inset:0;z-index:2000;background:rgba(30,20,10,.55);display:grid;place-items:center;padding:20px;animation:okf .25s}'+
   '.okp>div{max-width:340px;width:100%;background:#fffdf8;border-radius:22px;padding:24px 20px 16px;text-align:center;color:#2B2620;font-family:"Zen Maru Gothic","Noto Sans JP",sans-serif;box-shadow:0 12px 40px rgba(0,0,0,.35);animation:okp .4s cubic-bezier(.3,1.5,.5,1)}'+
   '.okp h2{margin:4px 0 8px;font-size:20px}.okp .e{font-size:54px}.okp p{margin:0 0 10px;font-size:14px;line-height:1.7}'+
   '@keyframes okf{from{opacity:0}}@keyframes okp{from{transform:scale(.7);opacity:0}}'+
   'html[data-theme="dark"] .okb{background:linear-gradient(135deg,#5a1f1a,#7a2a1c);color:#f3ecdc;border-color:#8a6a1c}html[data-theme="dark"] .okb-s{color:#ffd98a}'+
   'html[data-theme="dark"] .okp>div{background:#2a241c;color:#f3ecdc}'+
   '.drawer-omikuji-wrap{margin:8px 12px 4px}.drawer-omikuji-btn{display:flex;align-items:center;gap:8px;box-sizing:border-box;width:100%;min-height:52px;padding:8px 14px;border:1px solid #F4B740;border-radius:14px;background:linear-gradient(135deg,#FFF6D8 0%,#FFE3C9 100%);color:#B5342B;font:inherit;font-size:14.5px;font-weight:900;text-align:left;cursor:pointer}'+
   '.drawer-omikuji-btn .dmi-icon{font-size:20px}.drawer-omikuji-btn .dmi-label{flex:1}.drawer-omikuji-btn small{display:block;font-size:11px;font-weight:700;color:#6b6259}.drawer-omikuji-btn .dmi-bd{background:#d9472b;color:#fff;border-radius:99px;padding:2px 8px;font-size:11px;font-weight:900}.drawer-omikuji-btn .dmi-arrow{font-size:16px}'+
   'html[data-theme="dark"] .drawer-omikuji-btn{border-color:#8a6a1c;background:linear-gradient(135deg,#3a2a14 0%,#4a2a1c 100%);color:#ffd98a}html[data-theme="dark"] .drawer-omikuji-btn small{color:#cdbfa8}'+
   '@media (prefers-reduced-motion:reduce){.okp,.okp>div{animation:none}}';
  document.head.appendChild(css);

  function ready(f){if(document.readyState!=='loading')f();else document.addEventListener('DOMContentLoaded',f)}

  if(POPUP){
  (function(){
    if(phase!=='open'||left===0||act)return;                       /* 年始だけ・まだ引いていない人にだけ */
    var dk='popup:'+T.y+'-'+T.m+'-'+T.d;if(get(dk))return; /* 「あとで」を押した日は出さない */
    ready(function(){setTimeout(function(){
      var prev=document.activeElement,o=document.createElement('div');o.className='okp';
      o.innerHTML='<div role="dialog" aria-modal="true" aria-labelledby="okpT"><div class="e">🎍</div><h2 id="okpT">あけましておめでとうございます</h2>'+
        '<p>新春おでかけおみくじを引いてみませんか？<br>1月'+SJ+'日まで、'+once+'引けます。</p>'+
        '<a class="okp-b" href="'+URL_O+'" id="okpGo">おみくじを引く</a><br>'+(nk?'':'<button type="button" class="okp-b g" id="okpKids">👶 お子さまの分も引きたい方は、うちの子を登録</button><br>')+'<button type="button" class="okp-b g" id="okpLater">あとで</button></div>';
      function close(){set(dk,'1');o.remove();document.removeEventListener('keydown',key);if(prev&&prev.focus)prev.focus()}
      function key(e){if(e.key==='Escape')close()}
      o.addEventListener('click',function(e){if(e.target===o)close()});
      o.querySelector('#okpLater').onclick=close;
      var ok=o.querySelector('#okpKids');if(ok)ok.onclick=function(){close();var kb=document.getElementById('kidsSuggestOpenBtn');if(kb)kb.click()};document.addEventListener('keydown',key);
      document.body.appendChild(o);o.querySelector('#okpGo').focus();
    },700)});
    return;
  })();
  /* トップは、#omikujiBanner（特集の並びの先頭）がある時だけバナーも出す */
  if(!document.getElementById('omikujiBanner'))return;
  }

  /* 特集ページ最上部のバナー */
  var h;
  if(phase==='pre'){
    var vn=visitsThisYear(),days=Math.round((Date.UTC(T.y+1,0,1)-Date.UTC(T.y,11,T.d))/864e5);
    h='<div class="okb-t">🎍 今年もおでかけナビをありがとうございました</div><p>来年もよろしくお願いします。</p>'+
      '<a class="okb-a l" href="'+BASE+'?summary=1">🏅 '+(vn>0?'今年は'+vn+'回おでかけ！ ':'')+'おでかけまとめを見る ›</a><p class="okb-n">※「行った記録」から作る、この端末だけのまとめです</p>'+
      '<p class="okb-s">'+(T.y+1)+'年1月1日から「新春おでかけおみくじ」をやります！'+(total>1?'お子さまごとに1回ずつ引けます。':'')+(days>0?'（あと'+days+'日）':'')+'</p>';
  }else if(left===0){
    h='<div class="okb-t">🎍 あけましておめでとうございます</div><p>'+T.y+'年のおみくじ：'+(rec?'<b>'+esc(rec.f||'')+'</b>':'みんな引きました')+'</p><a class="okb-a l" href="'+URL_O+'">結果を見る ›</a>';
  }else{
    h='<div class="okb-t">🎍 あけましておめでとうございます</div><p>新春おでかけおみくじを、1月'+SJ+'日まで'+once+'引けます。'+(left<total?'（あと'+left+'人）':'')+'</p><a class="okb-a" href="'+URL_O+'">おみくじを引く ›</a>';
  }
  ready(function(){
    var b=document.createElement('div');b.className='okb';b.setAttribute('role','region');b.setAttribute('aria-label','おでかけナビからのお知らせ');b.innerHTML=h;
    var slot=document.getElementById('omikujiBanner');
    if(slot){slot.appendChild(b);return}
    var m=document.querySelector('main')||document.getElementById('main');
    if(m)m.insertBefore(b,m.firstChild);
    else{var hd=document.querySelector('header');document.body.insertBefore(b,hd?hd.nextSibling:document.body.firstChild)}
  });
})();
