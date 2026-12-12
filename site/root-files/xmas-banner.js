/* おでかけナビ：サンタからのクリスマスプレゼント（2026/12/18〜12/26 JST）
   使い方（トップ index.html のみ）: <div id="xmasBanner"></div> と <script src="xmas-banner.js" defer></script>
   確認用: ?date=2026-12-24 を付けるとその日として表示（GA4にはイベントを送らず、consoleに出力）
   終了後の撤去: index.html の #xmasBanner / script タグ / window.odkXmasHook の3か所（無害なので残してもOK）を消すだけ */
(function(){
  'use strict';
  var CAMP='christmas2026',START=20261218,END=20261226;
  var Q=new URLSearchParams(location.search);
  function today(){var o=Q.get('date');if(o&&/^\d{4}-\d{2}-\d{2}$/.test(o)){var p=o.split('-');return{y:+p[0],m:+p[1],d:+p[2],t:1}}
    var s=new Date().toLocaleString('sv-SE',{timeZone:'Asia/Tokyo'});return{y:+s.slice(0,4),m:+s.slice(5,7),d:+s.slice(8,10),t:0}}
  var T=today(),N=T.y*10000+T.m*100+T.d;
  if(N<START||N>END)return;                                  /* 期間外は何もしない（フックも登録しない） */

  var phase=N>=20261224&&N<=20261225?'xmas':N===END?'last_day':'early';
  var MSG={early:'🎅 サンタからプレゼントが届いたよ！',xmas:'🎄 メリークリスマス！サンタのプレゼントを受け取ろう！',last_day:'🎁 今日が最終日！まだ間に合うよ！'};

  function ga(name,p){
    p=p||{};p.campaign=CAMP;p.phase=phase;
    if(T.t){try{console.log('[xmas test]',name,p)}catch(e){}return}
    try{if(typeof window.gtag==='function')window.gtag('event',name,p);else if(window.dataLayer){p.event=name;window.dataLayer.push(p)}}catch(e){}
  }

  var css=document.createElement('style');
  css.textContent=
   '.xm{position:relative;overflow:hidden;margin:10px 16px 4px;padding:10px 14px 12px;border-radius:16px;border:2px solid #F4B740;background:linear-gradient(135deg,#C0392B 0%,#A8322A 58%,#2F6B3F 100%);color:#fff;text-align:center;font-family:"Zen Maru Gothic","Noto Sans JP",sans-serif;line-height:1.5;box-shadow:0 3px 10px rgba(168,50,42,.25)}'+
   '.xm::before{content:"";position:absolute;inset:0;pointer-events:none;opacity:.55;background-image:radial-gradient(circle,#fff 1.3px,transparent 1.8px),radial-gradient(circle,#fff 1px,transparent 1.5px);background-size:46px 46px,31px 31px;background-position:0 0,13px 9px;animation:xmSnow 14s linear infinite}'+
   '@keyframes xmSnow{to{background-position:0 46px,13px 40px}}'+
   '.xm>*{position:relative}.xm-tag{display:inline-block;padding:1px 10px;border-radius:99px;background:rgba(0,0,0,.22);color:#FFE9A8;font-size:10.5px;font-weight:700}'+
   '.xm-t{margin:4px 0 1px;font-size:16px;font-weight:900;text-wrap:balance}.xm-l{margin:0;font-size:13.5px;font-weight:700;color:#FFE9A8;text-wrap:balance}'+
   '.xm-s{margin:2px 0 0;font-size:11.5px;opacity:.95;text-wrap:balance}'+
   '.xm-b{display:block;width:100%;max-width:340px;min-height:46px;margin:8px auto 0;padding:9px 16px;border:0;border-radius:99px;background:#FFF7E0;color:#B5342B;font-family:inherit;font-size:15px;font-weight:900;cursor:pointer;box-shadow:0 3px 0 #7D1F16}'+
   '.xm-b:active{transform:translateY(2px);box-shadow:0 1px 0 #7D1F16}'+
   '.xm-chip{position:relative;overflow:hidden;display:flex;align-items:center;gap:10px;margin:0 0 12px;padding:8px 12px 8px 8px;border-radius:16px;border:2px solid #F4B740;background:linear-gradient(135deg,#C0392B 0%,#A8322A 58%,#2F6B3F 100%);color:#fff;line-height:1.5}'+
   '.xm-chip::before{content:"";position:absolute;inset:0;pointer-events:none;opacity:.5;background-image:radial-gradient(circle,#fff 1.3px,transparent 1.8px),radial-gradient(circle,#fff 1px,transparent 1.5px);background-size:46px 46px,31px 31px;background-position:0 0,13px 9px;animation:xmSnow 14s linear infinite}'+
   '.xm-santa{position:relative;flex:0 0 auto;display:grid;place-items:center;width:52px;height:52px;border-radius:50%;background:#FFF7E0;font-size:34px;line-height:1;transform-origin:50% 80%;animation:xmBob 2.6s ease-in-out infinite}'+
   '@keyframes xmBob{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(6deg)}}'+
   '.xm-say{position:relative;flex:1;min-width:0;font-size:14px;font-weight:900;text-wrap:balance;font-family:"Zen Maru Gothic","Noto Sans JP",sans-serif}'+
   '.xm-diag-ov{background:rgba(24,64,40,.5)}'+
   '.xm-diag{background:repeating-linear-gradient(45deg,#C0392B 0 10px,#fff 10px 20px) top/100% 7px no-repeat,var(--paper)}'+
   '.xm-diag .diag-step-dot.active{background:#C0392B}.xm-diag .diag-step-dot.done{background:#2F6B3F}'+
   '.xm-diag .diag-title{color:#8A2B1F}'+
   '.xm-diag .diag-option-card{border-color:#E0B04A;border-width:2px}.xm-diag .diag-option-card:active{background:#FFF1D6;border-color:#C0392B}'+
   '.xm-diag .diag-option-card.selected{background:#FDECEA;border-color:#C0392B;box-shadow:inset 0 0 0 1.5px #C0392B}.xm-diag .diag-opt-check{color:#C0392B}'+
   '.xm-diag .diag-loading{color:#2F6B3F;font-weight:700}'+
   '.xm-diag .diag-hero{border-color:#C0392B;background:linear-gradient(180deg,#FFF0EC 0%,var(--paper) 62%);box-shadow:0 4px 14px rgba(192,57,43,.2)}'+
   '.xm-diag .diag-hero-label{color:#C0392B}.xm-diag .diag-hero-catch{color:#2F6B3F}'+
   '.xm-diag .diag-result-card{border-color:#BFD9C6}'+
   '.xm-diag .diag-context-chip{background:#E3F0DD;color:#2F5D24}'+
   '.xm-diag .diag-tweak-chip{border-color:#BFD9C6}.xm-diag .diag-tweak-chip.on{background:#FDECEA;border-color:#C0392B;color:#C0392B}.xm-diag .diag-tweak-chip.reroll{background:#E3F0DD}'+
   '.xm-diag .diag-more-btn{border-color:#2F6B3F;color:#2F6B3F}'+
   '.xm-diag .diag-result-detail-link{color:#C0392B}'+
   'html[data-theme="dark"] .xm-chip{background:linear-gradient(135deg,#6A2018 0%,#5A1F1A 58%,#1F4A2B 100%);border-color:#8A6A1C}'+
   'html[data-theme="dark"] .xm-santa{background:#F3E6C4}'+
   'html[data-theme="dark"] .xm-diag-ov{background:rgba(10,30,18,.65)}'+
   'html[data-theme="dark"] .xm-diag .diag-title{color:#FFD98A}'+
   'html[data-theme="dark"] .xm-diag .diag-option-card{border-color:#8A6A1C}html[data-theme="dark"] .xm-diag .diag-option-card.selected,html[data-theme="dark"] .xm-diag .diag-tweak-chip.on{background:#3A1F1A;border-color:#E0705F;color:#FFB4A8}'+
   'html[data-theme="dark"] .xm-diag .diag-loading,html[data-theme="dark"] .xm-diag .diag-hero-catch{color:#9AD3A8}'+
   'html[data-theme="dark"] .xm-diag .diag-hero{background:linear-gradient(180deg,#3A1F1A 0%,var(--paper) 62%);border-color:#E0705F}'+
   'html[data-theme="dark"] .xm-diag .diag-hero-label,html[data-theme="dark"] .xm-diag .diag-result-detail-link{color:#FFB4A8}'+
   'html[data-theme="dark"] .xm-diag .diag-context-chip,html[data-theme="dark"] .xm-diag .diag-tweak-chip.reroll{background:#1F3326;color:#BFE0C8}'+
   'html[data-theme="dark"] .xm-diag .diag-more-btn{border-color:#5E9A70;color:#9AD3A8}'+
   '@media (prefers-reduced-motion:reduce){.xm::before,.xm-chip::before,.xm-santa{animation:none}.xm-b:active{transform:none}}';
  document.head.appendChild(css);

  function ready(f){if(document.readyState!=='loading')f();else document.addEventListener('DOMContentLoaded',f)}

  /* 診断のフラグ：pending=バナーから開こうとしている／active=この診断はクリスマス経由 */
  var pending=false,active=false,busy=false;

  function toast(m){try{if(window.odkToast)window.odkToast(m,2600)}catch(e){}}
  function startDiagnosis(){
    if(busy)return;busy=true;pending=true;
    var tries=0;
    (function go(){
      var b=document.getElementById('diagnosisOpenBtn');
      if(b&&typeof b.onclick==='function'){busy=false;b.click();pending=false;return}   /* 既存の開始ボタンをそのまま使う */
      if(tries===0)toast('読み込み中です。まもなく始まります…');
      if(++tries>40){busy=false;pending=false;toast('読み込みに時間がかかっています。もう一度お試しください');return}
      setTimeout(go,300);
    })();
  }

  ready(function(){
    var slot=document.getElementById('xmasBanner');if(!slot)return;
    var b=document.createElement('div');b.className='xm';b.setAttribute('role','region');b.setAttribute('aria-label','サンタからのクリスマスプレゼント');
    b.innerHTML='<span class="xm-tag">🎅 サンタからのクリスマスプレゼント！</span>'+
      '<div class="xm-t">'+MSG[phase]+'</div>'+
      '<p class="xm-l">冬休みのおでかけ先、サンタさんに選んでもらおう！</p>'+
      '<p class="xm-s">3つの質問に答えるだけで、家族におすすめのおでかけスポットが見つかるよ！</p>'+
      '<button type="button" class="xm-b" id="xmasBtn">🎁 サンタに選んでもらう！</button>';
    slot.appendChild(b);
    b.querySelector('#xmasBtn').onclick=function(){ga('christmas_banner_click',{source:'top_banner'});startDiagnosis()};

    /* 表示計測：画面に入ったとき、1セッション1回 */
    var k='xmasViewed2026',seen=false;try{seen=sessionStorage.getItem(k)==='1'}catch(e){}
    function view(){if(seen)return;seen=true;try{sessionStorage.setItem(k,'1')}catch(e){}ga('christmas_banner_view',{source:'top_banner'})}
    if('IntersectionObserver' in window){var io=new IntersectionObserver(function(es){if(es.some(function(e){return e.isIntersecting})){io.disconnect();view()}},{threshold:.5});io.observe(b)}
    else view();

    /* 診断シートに「サンタ経由」の演出を足す（質問・ローディング・結果のどれに再描画されても対応） */
    var sheet=document.getElementById('diagnosisSheet');
    var QSAY=['ほっほっほ！まずは、今日の気分を教えてね🎄','つぎは、どのくらいのおでかけにする？🎁','さいごの質問！何を大事にしたいかな？⭐'];
    function santa(text){
      var c=document.createElement('div');c.className='xm-chip';c.setAttribute('role','status');
      c.innerHTML='<span class="xm-santa" aria-hidden="true">🎅</span><span class="xm-say"></span>';
      c.lastChild.textContent=text;
      var cb=sheet.querySelector('#diagnosisCloseBtn');
      if(cb&&cb.parentNode===sheet)sheet.insertBefore(c,cb.nextSibling);else sheet.insertBefore(c,sheet.firstChild);
    }
    function setText(el,t){if(el)el.textContent=t}
    if(sheet&&'MutationObserver' in window){
      new MutationObserver(function(){
        if(!active||sheet.querySelector('.xm-chip'))return;
        var ld=sheet.querySelector('.diag-loading');
        if(ld){setText(ld.querySelector('.diag-loading-spinner'),'🎁');setText(ld.lastElementChild,'サンタさんが、天気や距離を見てプレゼントを選んでいるよ…');return}
        if(sheet.querySelector('.diag-hero')){
          santa('サンタさんが選んだ、冬休みのおすすめスポットはこちら！');
          setText(sheet.querySelector('.diag-hero-label'),'🎁 サンタのイチオシ');
          setText(sheet.querySelector('.diag-hero-catch'),'サンタさんからのプレゼント！');
        }else if(sheet.querySelector('.diag-steps')){
          var dots=[].slice.call(sheet.querySelectorAll('.diag-step-dot')),i=0;
          dots.forEach(function(d,n){if(d.classList.contains('active'))i=n});
          santa(QSAY[i]||QSAY[0]);
        }else if(sheet.querySelector('.diag-context')){
          santa('ごめんね、ぴったりが見つからなかったよ。条件を見直してみてね');
        }
      }).observe(sheet,{childList:true});
    }
  });

  function theme(on){var sh=document.getElementById('diagnosisSheet'),ov=document.getElementById('diagnosisOverlay');if(sh)sh.classList.toggle('xm-diag',on);if(ov)ov.classList.toggle('xm-diag-ov',on)}

  /* index.html 内の既存コードから呼ばれる3つのフック（失敗しても本体は動く） */
  window.odkXmasHook=function(kind,d){
    d=d||{};
    if(kind==='start'){active=pending;pending=false;theme(active);if(active)ga('christmas_diagnosis_start',{source:'top_banner'})}
    else if(!active)return;
    else if(kind==='complete')ga('christmas_diagnosis_complete',{result_count:d.count,top_spot:d.top,mood:d.mood,scale:d.scale,priority:d.priority})
    else if(kind==='click')ga('christmas_spot_detail_click',{facility_name:d.facility_name,rank:d.rank})
  };
})();
