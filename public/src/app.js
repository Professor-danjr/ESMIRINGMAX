/* Bibamax video browser */
(() => {
const BX = "https://bibamax.ph";
const viewEl = () => document.getElementById("bxView");
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
function absUrl(u){ if(!u) return u; if(u.startsWith("http")) return u; if(u.startsWith("//")) return "https:"+u; if(u.startsWith("/")) return BX+u; return u; }
function hashPath(){ let h = location.hash||"#/"; if(h.startsWith("#")) h=h.slice(1); if(!h.startsWith("/")) h="/"+h; return h; }
function go(path){ if(!path.startsWith("/")) path="/"+path; location.hash="#"+path; }
function esc(s){ return String(s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }

// data loader: Perchance superFetch -> Cloudflare /proxy -> direct
async function bxProxyFetch(url, asJson){
  try{
    const pr = await fetch("/proxy?url=" + encodeURIComponent(url), {credentials:"omit"});
    if(pr.ok){ return asJson ? await pr.json() : await pr.text(); }
  }catch(e){}
  return null;
}
async function bxText(path){
  const url = path.startsWith("http")?path:BX+path;
  try{
    const rf = (window.root&&window.root.superFetch)||window.superFetch||(typeof root!=="undefined"?root.superFetch:null);
    if(rf){ const r = await rf(url); if(r){ if(typeof r.text==="function") return await r.text(); if(typeof r==="string") return r; } }
  }catch(e){ console.warn("load fail",e); }
  const viaProxy = await bxProxyFetch(url, false);
  if(typeof viaProxy === "string" && viaProxy.length > 200) return viaProxy;
  const r2 = await fetch(url,{credentials:"omit"}); if(!r2.ok) throw new Error("HTTP "+r2.status+" "+path); return await r2.text();
}
async function bxJson(path){
  const url = path.startsWith("http")?path:BX+path;
  try{
    const rf = (window.root&&window.root.superFetch)||window.superFetch||(typeof root!=="undefined"?root.superFetch:null);
    if(rf){ const r = await rf(url); if(r&&typeof r.json==="function") return await r.json(); if(r&&typeof r.text==="function") return JSON.parse(await r.text()); }
  }catch(e){}
  const viaProxy = await bxProxyFetch(url, true);
  if(viaProxy) return viaProxy;
  const r2 = await fetch(url); return await r2.json();
}
function fixMain(main){
  // images -> absolute
  $$("img",main).forEach(img=>{ const s=img.getAttribute("src"); if(s&&s.startsWith("/")) img.src=BX+s; img.loading="lazy"; img.referrerPolicy="no-referrer"; });
  // links: internal -> hash
  $$("a",main).forEach(a=>{ if(a.target==="_blank") return; const h=a.getAttribute("href"); if(!h) return; if(h.startsWith("/")&&!h.startsWith("//")){ a.setAttribute("href","#"+h); } else if(h.startsWith(BX)){ const p=h.slice(BX.length)||"/"; if(!p.startsWith("/")) return; a.setAttribute("href","#"+p); } });
  // remove ad scripts / promo / exo banners to keep layout clean (spare our own .esm-ad slots)
  $$("script,ins,.bx-exo-banner,.bx-exo-native,.bx-promo-card",main).forEach(n=>{ if(n.closest&&n.closest(".esm-ad")) return; n.remove(); });
  // fix backdrop style urls
  $$("[style]",main).forEach(el=>{ const st=el.getAttribute("style")||""; if(st.includes("url('/")) el.setAttribute("style",st.replaceAll("url('/","url('"+BX+"/")); });
  return main;
}
function skeleton(msg){
  viewEl().innerHTML = '<div class="bx-load"><div class="bx-spin"></div><p>'+esc(msg||"Loading Bibamax\u2026")+'</p></div>';
}
function errBox(path,e){
  viewEl().innerHTML = '<div class="bx-err"><h2>Failed to load</h2><p>Please check your connection and try again.</p><p class="mut"><button class="src-btn" id="bxRetry">Retry</button></p></div>';
  const b=document.getElementById("bxRetry"); if(b) b.onclick=()=>route();
}
// section file missing on the live upload (stale push / incomplete copy):
// say so plainly instead of misfiring a bibamax fetch for the path
function needMod(m,label,file){
  if(m) return false;
  viewEl().innerHTML = '<div class="bx-err"><h2>Update needed</h2><p>This page needs <b>'+esc(file)+'</b> but this upload does not have it. Re-copy the latest ZIP over your repo, Stage all, Commit, Push, then hard-refresh.</p><p class="mut"><button class="src-btn" id="bxRetry">Retry</button></p></div>';
  const b=document.getElementById("bxRetry"); if(b) b.onclick=()=>route();
  return true;
}

// ---------- Continue watching (same key as original) ----------
const CW_KEY="bx_cw_v1";
function cwRead(){ try{ const a=JSON.parse(localStorage.getItem(CW_KEY)||"[]"); return Array.isArray(a)?a:[]; }catch{ return []; } }
function cwWrite(a){ try{ localStorage.setItem(CW_KEY,JSON.stringify(a.slice(0,16))); }catch{} }
function cwSave(rec){ if(!rec.url) return; let l=cwRead().filter(x=>x.url!==rec.url); l.unshift({...rec,updated_at:Date.now()}); cwWrite(l); try{ if(window.ESM_Backend&&window.ESM_Backend.syncWatch) window.ESM_Backend.syncWatch(rec); }catch{} }
function cwRailHtml(){
  const l=cwRead(); if(!l.length) return "";
  return '<section class="row"><div class="rh"><h2>Continue Watching</h2><button class="cw-clr" id="bxCwClear">Clear</button></div><div class="cw-rail">'+l.map(it=>{
    const pct = it.duration_sec?Math.min(100,Math.round(it.position_sec/it.duration_sec*100)):0;
    return '<a class="cw-card" href="#'+esc(it.url)+'"><span class="cw-th"><img src="'+esc(absUrl(it.poster||"/img/assets/icon.webp"))+'" alt="" loading="lazy"><span class="cw-bar"><span class="cw-fill" style="width:'+pct+'%"></span></span><span class="cw-left">'+esc(fmtT(it.position_sec))+' left</span></span><span class="cw-t">'+esc(it.title||it.url)+'</span></a>';
  }).join("")+'</div></section>';
}
function fmtT(s){ s=Math.floor(s||0); const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60; return h?h+":"+String(m).padStart(2,"0")+":"+String(x).padStart(2,"0"):m+":"+String(x).padStart(2,"0"); }

// ---------- In-app browser (Messenger/FB/IG/TikTok) helper ----------
function inAppBrowser(){
  try{ if(localStorage.getItem("esm_inapp_test")==="1") return true; }catch(e){}
  const ua=navigator.userAgent||"";
  return /FBAN|FBAV|FB_IAB|FB_PAGES|FBAN\/EMA|Instagram|Messenger|Line\/|TwitterAndroid|Twitter for iPhone|Pinterest|Snapchat|TikTok|Musical\.ly|WhatsApp|Viber|WeChat|MicroMessenger|MiuiBrowser/i.test(ua);
}
function inAppBanner(){
  if(!inAppBrowser()) return "";
  let u="";
  try{ const x=new URL(location.href.split("#")[0]); u="intent://"+x.host+x.pathname+x.search+"#Intent;scheme=https;end"; }catch(e){}
  return '<div class="bx-warn" id="esmIab">Nasa Messenger/Facebook browser ka \u2014 kung ayaw mag-play, tap <b>&bull;&bull;&bull;</b> sa taas &rarr; <b>Open in browser</b>'+(u?' o <a href="'+esc(u)+'"><b>buksan sa Chrome/browser</b></a>':"")+'. <button type="button" id="esmIabX" aria-label="Close">&times;</button></div>';
}
function wireInAppBanner(){
  const ix=document.getElementById("esmIabX"); if(ix) ix.onclick=()=>{ const b=document.getElementById("esmIab"); if(b) b.remove(); };
}

// ---------- Player ----------
let hlsInst=null, saveTimer=0;
function destroyHls(){ if(hlsInst){ try{hlsInst.destroy();}catch{} hlsInst=null; } }
function decodeAttr(s){ const t=document.createElement("textarea"); t.innerHTML=s; return t.value; }
function extractWatch(doc,path){
  const box=doc.querySelector("[data-player-box]");
  if(!box) return null;
  let sources=[]; try{ sources=JSON.parse(decodeAttr(box.getAttribute("data-sources")||"[]")); }catch{}
  return {
    sources,
    title: box.getAttribute("data-title")||doc.title,
    poster: absUrl(box.getAttribute("data-poster")||""),
    etype: box.getAttribute("data-entity-type")||"movie",
    eid: box.getAttribute("data-entity-id")||path,
    h1: (doc.querySelector("main h1")||{}).textContent||"",
    main
  };
}
function renderWatchWatch(doc,path,watch){
  const main=doc.querySelector("main");
  const h1 = main.querySelector("h1")?main.querySelector("h1").outerHTML:"<h1>"+esc(watch.title)+"</h1>";
  const wmeta = main.querySelector(".bx-wmeta")?main.querySelector(".bx-wmeta").outerHTML:"";
  const wheadExtra = main.querySelector(".bx-about")?main.querySelector(".bx-about").outerHTML:"";
  const related = (()=>{ const secs=$$("section.row",main).map(s=>s.outerHTML).join(""); return secs; })();
  const syn = main.querySelector(".synopsis")?main.querySelector(".synopsis").textContent.slice(0,900):"";
  const isV = (watch.etype==="short"||path.includes("/shorts/")||(watch.poster&&watch.poster.includes("/shorts/")));
  const poster = watch.poster;
  viewEl().innerHTML =
    '<nav class="bc"><a href="#/">Home</a><b>/</b><span>'+esc(watch.title)+'</span></nav>'+
    inAppBanner()+
    '<section class="mplay"><div class="bx-theater"><div class="bx-theater-main">'+
    '<div class="player'+(isV?" vp":"")+'" id="bxStage"><button type="button" class="player-facade" id="bxFacade" style="background-image:url(\''+esc(poster)+'\')"><span class="play-circle"><svg width="26" height="26" viewBox="0 0 24 24" fill="#fff"><path d="M8 5v14l11-7z"/></svg></span><span class="play-pill">Watch HD \u2014 tap to play</span></button></div>'+
    '<div class="src-bar" id="bxSrcBar"><span class="src-lbl">Server:</span></div>'+
    '<div class="bx-note" id="bxNote"></div>'+
    '</div></div></section>'+
    (window.ESM_Ads?ESM_Ads.slot("player"):"")+
    '<section class="bx-whead"><div class="bx-whead-top">'+h1+'</div>'+wmeta+
    '<div class="bx-mbar"><div class="bx-mbar-l"><span class="pill-stat" id="bxViews"></span></div><div class="bx-mbar-r"><button class="pill-btn" id="bxWl">+ Watchlist</button><button class="pill-btn" id="bxShare">Share</button></div></div></section>'+
    (syn||poster?'<section class="bx-about"><div class="bx-about-post"><img src="'+esc(poster)+'" alt="" loading="lazy"></div><div class="bx-about-main"><p class="synopsis">'+esc(syn||watch.title)+'</p></div></div></section>':"")+
    (related||"");
  fixMain(viewEl());
  wireInAppBanner();
  // wire watchlist/share
  const wl=document.getElementById("bxWl"); if(wl) wl.onclick=()=>{ wl.classList.toggle("saved"); wl.textContent=wl.classList.contains("saved")?"\u2713 Saved":"+ Watchlist"; };
  const sh=document.getElementById("bxShare"); if(sh) sh.onclick=()=>{ try{ navigator.clipboard.writeText(location.href); sh.textContent="Link copied!"; setTimeout(()=>sh.textContent="Share",1500);}catch{ sh.textContent=location.href; } };
  buildTheater(watch, isV, path);
}
function buildTheater(watch,isV,path){
  const bar=document.getElementById("bxSrcBar"), stage=document.getElementById("bxStage"), note=document.getElementById("bxNote");
  const sources=((watch.sources||[]).filter(s=>s&&s.url)).slice();
  // default server priority: HLS (blue) first, then MP4, then embeds
  const PREF={hls:0,mp4:1,iframe:2};
  sources.sort((a,b)=>((PREF[a.type]!==undefined?PREF[a.type]:9)-(PREF[b.type]!==undefined?PREF[b.type]:9)));
  if(!sources.length){ note.innerHTML='<p class="bx-warn">No playable sources found.</p>'; return; }
  sources.forEach((s,i)=>{
    const b=document.createElement("button"); b.type="button"; b.className="src-btn"+(i===0?" act":""); b.textContent=(s.label||s.type||("S"+(i+1))).toUpperCase()+(s.quality?" "+s.quality:"");
    b.title=s.url; b.onclick=()=>{ $$("#bxSrcBar .src-btn").forEach(x=>x.classList.remove("act")); b.classList.add("act"); playIdx(i, true); };
    bar.appendChild(b);
  });
  let cur=-1;
  const saved = cwRead().find(x=>x.url===path);
  function playIdx(i, keepTime){
    cur=i; const s=sources[i]; destroyHls(); clearInterval(saveTimer);
    const keep = keepTime?currentTime(): (saved?saved.position_sec:0);
    stage.innerHTML="";
    if(s.type==="iframe"){
      const f=document.createElement("iframe"); f.src=s.url; f.allow="autoplay; fullscreen; encrypted-media"; f.allowFullscreen=true; f.setAttribute("referrerpolicy","no-referrer-when-downgrade"); stage.appendChild(f);
      note.innerHTML='<p class="mut">Backup server <b>'+esc(s.label||"")+'</b> via embed. If it asks to unmute/click play, allow it. HLS/MP4 servers play natively.</p>';
      cwSave({url:path,title:watch.title,poster:watch.poster,position_sec:0,duration_sec:0});
      return;
    }
    const v=document.createElement("video"); v.controls=true; v.playsInline=true; v.preload="auto"; v.poster=watch.poster||""; stage.appendChild(v);
    note.innerHTML='<p class="mut">Server <b>'+esc(s.label||s.type)+' '+esc(s.quality||"")+'</b> \u2022 <span id="bxStat">loading\u2026</span> \u2022 auto-falls-back on error. <a href="'+esc(s.url)+'" target="_blank" rel="noopener">direct file \u2197</a></p>';
    const stat=()=>document.getElementById("bxStat");
    v.addEventListener("error",()=>{ if(stat()) stat().textContent="error \u2014 trying next server\u2026"; setTimeout(()=>{ if(cur+1<sources.length) playIdx(cur+1,true); else if(stat()) stat().textContent="all servers failed \u2014 try backup STP/BYS/VST or original"; },800); });
    const startAt=(keep>15)?keep:0;
    const begin=()=>{ if(startAt>0){ try{v.currentTime=startAt;}catch{} if(stat()) stat().textContent="resumed "+fmtT(startAt); } v.play().catch(()=>{ if(stat()) stat().textContent="tap play (autoplay blocked)"; }); };
    if(s.type==="hls"){
      const nativeProbably = v.canPlayType("application/vnd.apple.mpegurl")==="probably";
      if(nativeProbably && !(window.Hls&&window.Hls.isSupported())){ v.src=s.url; v.addEventListener("loadedmetadata",begin,{once:true}); }
      else if(window.Hls&&window.Hls.isSupported()){
        const h=new window.Hls({maxBufferLength:24,capLevelToPlayerSize:true}); hlsInst=h;
        h.loadSource(s.url); h.attachMedia(v);
        h.on(window.Hls.Events.MANIFEST_PARSED,begin);
        h.on(window.Hls.Events.ERROR,(_,d)=>{ if(!d||!d.fatal) return; if(stat()) stat().textContent="HLS "+(d.details||d.type)+" \u2014 falling back\u2026"; try{h.destroy();}catch{} hlsInst=null; const mp=sources.findIndex(x=>x.type==="mp4"); if(mp>=0&&mp!==cur) playIdx(mp,true); else if(cur+1<sources.length) playIdx(cur+1,true); });
      } else { v.src=s.url; v.addEventListener("loadedmetadata",begin,{once:true}); }
    } else { v.src=s.url; v.addEventListener("loadedmetadata",begin,{once:true}); }
    v.addEventListener("playing",()=>{ if(stat()) stat().textContent="playing "+(s.label||"")+" "+(s.quality||""); });
    v.addEventListener("timeupdate",()=>{
      if(!v.duration||v.currentTime<12) return;
      clearTimeout(saveTimer); saveTimer=setTimeout(()=>cwSave({url:path,title:watch.title,poster:watch.poster,position_sec:Math.floor(v.currentTime),duration_sec:Math.floor(v.duration||0)}),1500);
    });
    v.addEventListener("ended",()=>cwSave({url:path,title:watch.title,poster:watch.poster,position_sec:0,duration_sec:Math.floor(v.duration||0)}));
  }
  function currentTime(){ const v=stage.querySelector("video"); return v&&isFinite(v.currentTime)?v.currentTime:0; }
  const fac=document.getElementById("bxFacade"); if(fac) fac.onclick=()=>playIdx(0,false); else playIdx(0,false);
}

// ---------- Cinema switcher (VMX <-> SineCenter dropdown on inner pages) ----------
function cinemaBarHtml(active){
  return '<div class="sn-switch"><label for="esmCinemaSel">Cinema:</label>'+
    '<select class="sn-cinsel" id="esmCinemaSel">'+
    '<option value="/movies/vmx/"'+(active==="vmx"?" selected":"")+'>VMX</option>'+
    '<option value="/sine/"'+(active==="sine"?" selected":"")+'>SineCenter</option>'+
    '<option value="/movy/"'+(active==="movy"?" selected":"")+'>Movy</option>'+
    '<option value="/livetv/"'+(active==="livetv"?" selected":"")+'>Live TV</option>'+
    '<option value="/rive/"'+(active==="rive"?" selected":"")+'>Rive</option>'+
    '<option value="/club/"'+(active==="club"?" selected":"")+'>PinayClub18+</option>'+
    '</select></div>';
}
window.ESM_cinemaBar = cinemaBarHtml;
function initCinemaBar(){
  document.addEventListener("change",e=>{
    const s = e.target && e.target.id === "esmCinemaSel" ? e.target : null;
    if(!s || !s.value) return;
    go(s.value);
  });
}

// ---------- Generic list/home render (reuse original main) ----------
function renderMainDoc(doc,path){
  const main=doc.querySelector("main"); if(!main) throw new Error("No <main> in "+path);
  fixMain(main);
  // Continue-watching rail on home
  let cw="";
  if(path==="/"||path==="/movies/"||!doc.querySelector("[data-player-box]")) cw=cwRailHtml();
  viewEl().innerHTML = (window.ESM_Ads?ESM_Ads.slot("top"):"") + cinemaBarHtml("vmx") + cw + main.innerHTML;
  const c=document.getElementById("bxCwClear"); if(c) c.onclick=()=>{ cwWrite([]); route(); };
  // nav active
  $$(".nav a").forEach(a=>{ const h=a.getAttribute("href")||""; a.classList.toggle("on", ("#"+path)===h||(path==="/"&&h==="#/")); });
}

// ---------- Entry gate (choose-your-cinema cards on fresh open) ----------
function renderGate(){
  destroyHls(); window.scrollTo({top:0}); setNav("/");
  const sineUrl=(((window.ESM_STACK||{}).SINE_URL)||"").trim();
  let sineCard="";
  if(sineUrl){
    const href=sineUrl.startsWith("/")?("#"+sineUrl):sineUrl;
    const ext=sineUrl.startsWith("/")?"":' target="_blank" rel="noopener"';
    sineCard='<a class="esm-gate-card" href="'+esc(href)+'"'+ext+'><img src="src/images/sinecenter.jpg" alt="SineCenter"><span>SINECENTER</span><small>Tap to enter &rsaquo;</small></a>';
  }
  viewEl().innerHTML=(window.ESM_Ads?ESM_Ads.slot("top"):"")+
    '<div class="esm-gate"><div class="esm-gate-head"><span class="bx-brand-txt">ESMIRING<b>MAX</b></span><p>Choose your cinema</p><p class="esm-gate-hint">&lsaquo; Swipe &rsaquo;</p><p class="esm-online" hidden><span class="esm-dot"></span><b data-online-count>connecting&#8230;</b></p></div><div class="esm-gate-cards" id="esmGateCards">'+
    '<a class="esm-gate-card" href="#/movies/vmx/"><img src="src/images/vmx.jpg" alt="VMX"><span>VMX</span><small>Tap to enter &rsaquo;</small></a>'+
    sineCard+
    '<a class="esm-gate-card" href="#/movy/"><img src="src/images/movy.jpg" alt="Movy"><span>MOVY</span><small>Tap to enter &rsaquo;</small></a>'+
    '<a class="esm-gate-card" href="#/livetv/"><img src="src/images/livetv.jpg" alt="Live TV"><span>LIVE TV</span><small>Tap to enter &rsaquo;</small></a>'+
    '<a class="esm-gate-card" href="#/rive/"><img src="src/images/rive.jpg" alt="Rive"><span>RIVE</span><small>Tap to enter &rsaquo;</small></a>'+
    '<a class="esm-gate-card" id="esmGateClub" href="#/club/"><img src="src/images/club.jpg" alt="PinayClub18+"><span>PINAYCLUB18+</span><small>Tap to enter &rsaquo;</small></a>'+
    '</div><div class="esm-gate-dots" id="esmGateDots"></div><p class="esm-gate-cred">Developed by Danilo Jr Esportuno<br>'+(window.ESM_BUILD||"")+'</p></div>';
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  gateCoverflow();
  // PinayClub18+ card always asks "Are you 18?" on every tap
  const gc=document.getElementById("esmGateClub");
  if(gc) gc.addEventListener("click",(e)=>{
    if(window.ESM_Club && window.ESM_Club.gateEntry){ e.preventDefault(); window.ESM_Club.gateEntry(); }
  });
}

// ---------- Gate coverflow slider: center card magnified + warped ----------
function gateCoverflow(){
  const track=document.getElementById("esmGateCards"); if(!track) return;
  const dotsBox=document.getElementById("esmGateDots");
  const cards=Array.prototype.slice.call(track.querySelectorAll(".esm-gate-card"));
  if(!cards.length) return;
  if(dotsBox){ dotsBox.innerHTML=cards.map((_,i)=>'<button type="button" aria-label="Card '+(i+1)+'" data-dot="'+i+'"></button>').join(""); }
  const dots=dotsBox?Array.prototype.slice.call(dotsBox.querySelectorAll("button")):[];
  let ticking=false;
  // fixed px card width + side padding so edge cards can reach the center
  // (percent flex-basis breaks once big padding shrinks the content box)
  function fitPad(){
    const avail=track.clientWidth||300;
    const cardW=Math.min(150,Math.floor(avail*0.46));
    const pad=Math.max(8,Math.floor((avail-cardW)/2));
    cards.forEach(c=>{ c.style.flex="0 0 "+cardW+"px"; c.style.maxWidth=cardW+"px"; });
    track.style.paddingLeft=pad+"px"; track.style.paddingRight=pad+"px";
  }
  function paint(){
    ticking=false;
    const viewCx=track.scrollLeft+track.clientWidth/2;
    let best=0,bestD=1e9;
    cards.forEach((card,i)=>{
      const w=card.offsetWidth||1;
      const cc=card.offsetLeft+w/2;
      let d=(cc-viewCx)/w; // -left … +right, 0 = center
      if(d>1.6)d=1.6; if(d<-1.6)d=-1.6;
      const ad=Math.abs(d);
      const s=1.14-(ad*0.24>0.34?0.34:ad*0.24); // center 1.14x, sides ~0.8x
      const ry=d*-16; // warp: tilt away from center
      const ty=ad*12; // sides sink down
      const dim=ad>1.15?0.45:(1-ad*0.28); // sides dim
      card.style.transform="scale("+s.toFixed(3)+") perspective(900px) rotateY("+ry.toFixed(1)+"deg) translateY("+ty.toFixed(1)+"px)";
      card.style.filter=ad<0.35?"none":"brightness("+dim.toFixed(2)+")";
      card.style.zIndex=ad<0.35?"3":"1";
      card.classList.toggle("is-center",ad<0.35);
      if(ad<bestD){bestD=ad;best=i;}
    });
    dots.forEach((b,i)=>b.classList.toggle("on",i===best));
  }
  function onScroll(){ if(!ticking){ ticking=true; requestAnimationFrame(paint); } }
  track.addEventListener("scroll",onScroll,{passive:true});
  window.addEventListener("resize",()=>{ fitPad(); onScroll(); });
  dots.forEach((b,i)=>{ b.onclick=()=>{ cards[i].scrollIntoView({behavior:"smooth",inline:"center",block:"nearest"}); }; });
  // drag-to-scroll (desktop mouse)
  let down=false,sx=0,sl=0,moved=0;
  track.addEventListener("pointerdown",e=>{ down=true;moved=0;sx=e.clientX;sl=track.scrollLeft;track.classList.add("drag"); });
  window.addEventListener("pointermove",e=>{ if(!down)return; const dx=e.clientX-sx; if(Math.abs(dx)>4){moved=1;track.scrollLeft=sl-dx;} });
  window.addEventListener("pointerup",()=>{ down=false;track.classList.remove("drag"); },{passive:true});
  track.addEventListener("click",e=>{ if(moved){ e.preventDefault();e.stopPropagation();moved=0; } },true);
  // start with middle card centered
  const mid=Math.floor(cards.length/2);
  fitPad();
  requestAnimationFrame(()=>{ cards[mid].scrollIntoView({inline:"center",block:"nearest"}); paint(); });
  setTimeout(paint,120);
}

// ---------- Router ----------
let navToken=0;
async function route(){
  const t=++navToken; const path=hashPath().split("?")[0]||"/"; const qs=hashPath().includes("?")?hashPath().slice(hashPath().indexOf("?")):"";
  // Homepage IS the card chooser: every visit to "/" (no query) shows the gate.
  if((path==="/"||path==="")&&!qs){ renderGate(); return; }
  destroyHls(); window.scrollTo({top:0});
  setNav(path);
  // SineCenter (in-app Cineby clone)
  if(path==="/sine"||path.startsWith("/sine/")){ if(needMod(window.ESM_Sine,path,"src/sine.js")) return; window.ESM_Sine.route(path,qs); return; }
  // Movy (in-app movy.sx clone)
  if(path==="/movy"||path.startsWith("/movy/")){ if(needMod(window.ESM_Movy,path,"src/movy.js")) return; window.ESM_Movy.route(path,qs); return; }
  // Live TV (in-app IPTV via iptv-org playlists)
  if(path==="/livetv"||path.startsWith("/livetv/")){ if(needMod(window.ESM_LiveTV,path,"src/livetv.js")) return; window.ESM_LiveTV.route(path,qs); return; }
  // Rive (in-app rivestream.app-style clone)
  if(path==="/rive"||path.startsWith("/rive/")){ if(needMod(window.ESM_Rive,path,"src/rive.js")) return; window.ESM_Rive.route(path,qs); return; }
  // PinayClub18+ (manual uploads)
  if(path==="/club"||path.startsWith("/club/")){ if(needMod(window.ESM_Club,path,"src/club.js")) return; window.ESM_Club.route(path); return; }
  // Hidden owner visitor-log list (unlinked #/owner/ route, not in any nav)
  if(path==="/owner"||path==="/owner/"){ if(needMod(window.ESM_Owner,path,"src/owner.js")) return; window.ESM_Owner.route(); return; }
  // search page? /?s=
  if((path==="/"&&qs.includes("s="))||path.startsWith("/search")){ return routeSearch(path+qs); }
  skeleton("Loading "+path+" \u2026");
  try{
    const html=await bxText(path+qs); if(t!==navToken) return;
    const doc=new DOMParser().parseFromString(html,"text/html");
    const box=doc.querySelector("[data-player-box]");
    if(box){
      let sources=[]; try{ sources=JSON.parse(decodeAttr(box.getAttribute("data-sources")||"[]")); }catch(e){ console.warn(e); }
      renderWatchWatch(doc,path,{sources,title:box.getAttribute("data-title")||doc.title,poster:absUrl(box.getAttribute("data-poster")||""),etype:box.getAttribute("data-entity-type")||"",eid:box.getAttribute("data-entity-id")||""});
    } else {
      renderMainDoc(doc,path);
    }
    try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  }catch(e){ if(t===navToken) errBox(path,e); }
}
async function routeSearch(full){
  skeleton("Searching\u2026");
  try{
    const html=await bxText(full); const doc=new DOMParser().parseFromString(html,"text/html");
    renderMainDoc(doc,full);
  }catch(e){ errBox(full,e); }
}
function setNav(path){
  document.body.classList.toggle("sn-mode", path==="/sine"||path.startsWith("/sine/"));
  document.body.classList.toggle("mv-mode", path==="/movy"||path.startsWith("/movy/"));
  document.body.classList.toggle("lv-mode", path==="/livetv"||path.startsWith("/livetv/"));
  document.body.classList.toggle("rv-mode", path==="/rive"||path.startsWith("/rive/"));
  $$("[data-nav]").forEach(a=>{
    const p=a.getAttribute("href").slice(1);
    const on = p==="/" ? (path==="/") : path.startsWith(p);
    a.classList.toggle("on",!!on);
  });
  $$("[data-snav]").forEach(a=>{
    const v=a.getAttribute("data-snav");
    const on = v==="home" ? (path==="/sine"||path==="/sine/") : v==="movies" ? (path==="/sine/movies"||path.startsWith("/sine/watch/movie")) : (path==="/sine/series"||path.startsWith("/sine/watch/series"));
    a.classList.toggle("on",!!on);
  });
  $$("[data-mvnav]").forEach(a=>{
    const v=a.getAttribute("data-mvnav");
    const on = v==="home" ? (path==="/movy"||path==="/movy/") : v==="movies" ? (path==="/movy/movies"||path.startsWith("/movy/watch/movie")) : v==="series" ? (path==="/movy/series"||path.startsWith("/movy/watch/series")) : v==="list" ? (path==="/movy/list") : (path==="/movy/anime");
    a.classList.toggle("on",!!on);
  });
}

// ---------- Search suggest ----------
function initSearch(){
  const wrap=document.getElementById("bxSearchWrap"), input=document.getElementById("bxSearchIn"), dd=document.getElementById("bxSearchDd");
  if(!wrap||!input||!dd) return; let tm=0,ac=null;
  function close(){ dd.classList.remove("open"); }
  input.addEventListener("input",()=>{ clearTimeout(tm); const v=input.value.trim(); if(v.length<2){close();return;} tm=setTimeout(()=>suggest(v),200); });
  document.addEventListener("click",e=>{ if(!wrap.contains(e.target)) close(); });
  input.addEventListener("keydown",e=>{ if(e.key==="Enter"){ e.preventDefault(); go("/?s="+encodeURIComponent(input.value.trim())); close(); input.blur(); } if(e.key==="Escape") close(); });
  async function suggest(q){
    if(ac) try{ac.abort();}catch{} ac=new AbortController();
    try{
      const d=await bxJson("/api/search-suggest?q="+encodeURIComponent(q));
      const grp=(label,arr)=>{ if(!arr||!arr.length) return ""; return '<div class="sf-dd-sec">'+esc(label)+'</div>'+arr.slice(0,6).map(it=>'<a class="sf-dd-item" href="#'+esc(it.url)+'"><span class="sf-dd-meta"><span class="sf-dd-t">'+esc(it.title)+'</span><span class="sf-dd-s">'+esc(it.sub||it.tag||"")+'</span></span></a>').join(""); };
      const html=grp("Movies & Shows",d.titles)+grp("Series",d.series)+grp("Shorts",d.shorts)+grp("Cast",d.cast)+grp("Scenes",d.scenes);
      dd.innerHTML=(html||'<div class="sf-dd-sec">No quick hits</div>')+'<a class="sf-dd-all" href="#/?s='+encodeURIComponent(q)+'">See all results \u2192</a>';
      dd.classList.add("open");
    }catch{ }
  }
}
function initTheme(){
  const cur=localStorage.getItem("bx_theme")||"ocean";
  const map={ocean:"",ember:"ember",light:"light"};
  const apply=t=>{ if(map[t]) document.documentElement.setAttribute("data-theme",map[t]); else document.documentElement.removeAttribute("data-theme"); localStorage.setItem("bx_theme",t); $$("[data-set-theme]").forEach(b=>b.classList.toggle("on",b.getAttribute("data-set-theme")===t)); };
  $$("[data-set-theme]").forEach(b=>b.onclick=()=>apply(b.getAttribute("data-set-theme")));
  apply(cur);
}
window.addEventListener("hashchange",route);
document.addEventListener("click",e=>{
  const m=e.target.closest&&e.target.closest("#bxMobSearchBtn"); if(m){ document.getElementById("bxMobSearch").classList.toggle("open"); }
});
if(!location.hash||location.hash==="#") history.replaceState(null,"","#/");
function interceptForms(){
  $$("#bxView form").forEach(f=>{
    if(f.dataset.bxHooked) return; f.dataset.bxHooked="1";
    f.addEventListener("submit",e=>{ e.preventDefault(); const fd=new FormData(f); const qs=new URLSearchParams(fd).toString(); const act=f.getAttribute("action")||location.hash.slice(1).split("?")[0]||"/"; go(act+(qs?"?"+qs:"")); });
    const sel=f.querySelector("select[onchange]"); if(sel){ sel.removeAttribute("onchange"); sel.addEventListener("change",()=>f.requestSubmit()); }
  });
  const origRender = renderMainDoc;
}
const _renderMainDoc = renderMainDoc;
renderMainDoc = function(doc,path){ _renderMainDoc(doc,path); $$("#bxView form").forEach(f=>{ if(f.dataset.bxHooked) return; f.dataset.bxHooked="1"; f.addEventListener("submit",e=>{ e.preventDefault(); const fd=new FormData(f); const qs=new URLSearchParams(fd).toString(); const act=f.getAttribute("action")||path||"/"; go(act+(qs?"?"+qs:"")); }); }); const mi=document.getElementById("bxMobIn"); if(mi&&!mi.dataset.hooked){ mi.dataset.hooked="1"; mi.addEventListener("keydown",e=>{ if(e.key==="Enter"){ e.preventDefault(); go("/?s="+encodeURIComponent(mi.value.trim())); } }); } };
initTheme(); initSearch(); initCinemaBar(); route();
})();
