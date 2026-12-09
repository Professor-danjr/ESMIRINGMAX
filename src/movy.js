/* Movy — in-app movy.sx clone (movies + series + anime, Miami default).
   Catalog: https://db.wecollege.net (keyless TMDB-compatible JSON, CORS-open).
   Playback: movy city servers (seed + encrypted sources, ported client) first,
   then sine-proven Azute / Vidsrc HD embeds. Movie ids are TMDB ids. */
(() => {
const DB = "https://db.wecollege.net/3";
const IMG = "https://image.tmdb.org/t/p/";
const SRC = "https://api.wecollege.net";
const viewEl = () => document.getElementById("bxView");
const esc = s => String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const yearOf = d => (d||"").slice(0,4);
const LS_SERVER = "esm_movy_server", LS_VIEWED = "esm_movy_viewed", LS_CW = "esm_movy_cw", LS_BAD = "esm_movy_bad";
const img = (p, size) => p ? IMG + (size||"w342") + p : "";

// ---------- movy servers (english, movy.sx order) + proven fallbacks ----------
const CITIES = ["Miami","Boise","Nashville","Chicago","Vegas","Reno","Oakland","Seattle","Phoenix","Atlanta","Portland","Austin","Dallas"];
const SERVERS = CITIES.map(c => [c, "movy:"+c.toLowerCase()]).concat([
  ["Azute","https://vidrock.to"],
  ["Vidsrc HD","https://braflix.dev/embed"]
]);
const NEXT_ORDER = SERVERS.map(x => x[0]);
function badRead(){ try{ return JSON.parse(localStorage.getItem(LS_BAD)||"{}"); }catch(e){ return {}; } }
function badList(type,id){ return badRead()[type+":"+id]||[]; }
function badMark(type,id,name){ try{ const b=badRead(); const k=type+":"+id; const l=b[k]||[]; if(l.indexOf(name)<0) l.push(name); b[k]=l.slice(-10); localStorage.setItem(LS_BAD,JSON.stringify(b)); }catch(e){} }
function badUnmark(type,id,name){ try{ const b=badRead(); const k=type+":"+id; if(!b[k]) return; b[k]=b[k].filter(x=>x!==name); localStorage.setItem(LS_BAD,JSON.stringify(b)); }catch(e){} }
function pickStart(type,id,preferred){
  const bad = badList(type,id);
  if(bad.indexOf(preferred)<0) return preferred;
  for(let i=0;i<NEXT_ORDER.length;i++){ if(bad.indexOf(NEXT_ORDER[i])<0) return NEXT_ORDER[i]; }
  return preferred;
}
function getServer(){ try{ const s = localStorage.getItem(LS_SERVER); if(s && SERVERS.some(x=>x[0]===s)) return s; }catch(e){} return "Miami"; }
function setServer(n){ try{ localStorage.setItem(LS_SERVER,n); }catch(e){} }
function isMovyCity(name){ return CITIES.indexOf(name) >= 0; }
function embDirect(srv, id, s, e){
  if(srv === "Azute") return s == null ? "https://vidrock.to/movie/"+id : "https://vidrock.to/tv/"+id+"/"+s+"/"+e;
  return s == null ? "https://braflix.dev/embed/movie/"+id : "https://braflix.dev/embed/tv/"+id+"/"+s+"/"+e;
}

// ---------- movy sources crypto (ported from movy.sx player) ----------
const MV_SHA = [0x428a2f98,0x71374491,0xb5c0bfcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174];
const MV_MAGIC = [109,118,109,49]; // "mvm1"
const tri = n => (((n*(n+1))&1) === 0);
function mvOx(e){ e>>>=0; e^=e>>>16; e=Math.imul(e,0x85ebca6b)>>>0; e^=e>>>13; e=Math.imul(e,0xc2b2ae35)>>>0; e^=e>>>16; return e>>>0; }
function mvRot(e,a){ e>>>=0; if((a&=31)===0) return e>>>0; return ((e<<a)|(e>>>(32-a)))>>>0; }
function mvKsa(str){ const a=[]; for(let e=0;e<256;e++) a[e]=e; let t=0; for(let s=0;s<256;s++){ t=((t+a[s]+str.charCodeAt(s%str.length))&255); const n=a[s]; a[s]=a[t]; a[t]=n; } return a; }
function mvAccf(str){ let a=0x67452301; for(let t=0;t<str.length;t++){ a=mvRot(((a^Math.imul(str.charCodeAt(t),MV_SHA[15&t])))>>>0,5); } return mvOx(a); }
function mvFnv(str){ let a=0x811c9dc5; for(let t=0;t<str.length;t++){ a=Math.imul(a^str.charCodeAt(t),0x1000193)>>>0; } return mvOx(a); }
function mvBuild(seedStr, mediaId){
  if(tri(seedStr.length)) return { S: mvKsa(seedStr), acc: mvAccf(seedStr) };
  const s = new Array(61);
  let n = mvOx(mvFnv(seedStr)^mvOx((mediaId>>>0)^0x9e3779b9))>>>0;
  for(let e=0;e<8;e++){
    if(tri(e)){ const a=n%61; n=mvRot((n+0x9e3779b9)>>>0,7+(7&e))>>>0; s[a]=(n^mvOx(n))>>>0; n=mvOx((n+a)>>>0)>>>0; }
    else s[e]=MV_SHA[15&e];
  }
  return { S:s, acc: mvOx(0xa5a5a5a5^n)>>>0 };
}
function mvStreamWord(st, ctr){
  const n=st.S; let l=st.acc;
  const d=l%61, i=0-Number(d in n), r=n[d]>>>0, c=Math.imul(0x9e3779b9,ctr+1)>>>0;
  const t1=l, s1=(r^c)>>>0;
  let b=(((t1^s1)>>>0)|((t1&s1&i)>>>0))>>>0;
  l=mvOx(((b=(mvRot(((b+l)>>>0),31&d)^mvRot(l,31&Math.imul(d,7))))>>>0+0x9e3779b9)>>>0);
  n[d]=l>>>0; st.acc=l; return l>>>0;
}
function mvB64(u){
  let a=String(u).replace(/-/g,"+").replace(/_/g,"/");
  const need=(4-a.length%4)%4; for(let k=0;k<need;k++) a+="=";
  if(typeof atob==="function"){ const s=atob(a); const t=new Uint8Array(s.length); for(let i=0;i<s.length;i++) t[i]=s.charCodeAt(i); return t; }
  return new Uint8Array(Buffer.from(a,"base64"));
}
function mvDecrypt(enc, seed, mediaId){
  const n=mvB64(enc), st=mvBuild(String(seed), Number(mediaId));
  const l=new Uint8Array(n.length); let c=0;
  for(let e=0;e<n.length;){ const a=mvStreamWord(st,c++); l[e++]=255&a; if(e<n.length) l[e++]=(a>>>8)&255; if(e<n.length) l[e++]=(a>>>16)&255; if(e<n.length) l[e++]=(a>>>24)&255; }
  for(let e=0;e<n.length;e++) n[e]^=l[e];
  for(let e=0;e<MV_MAGIC.length;e++){ if(n[e]!==MV_MAGIC[e]) throw new Error("movy decrypt failed"); }
  const s=n.subarray(MV_MAGIC.length);
  if(typeof TextDecoder!=="undefined") return new TextDecoder("utf-8").decode(s);
  return Buffer.from(s).toString("utf8");
}
const mvSeedCache = new Map();
async function mvSeed(mediaId){
  const k=SRC+"|"+mediaId, now=Date.now(), r=mvSeedCache.get(k);
  if(r && r.expiresAt-5000>now) return r.seed;
  const resp=await mvFetch(SRC+"/seed?mediaId="+encodeURIComponent(mediaId)+"&_cb="+Date.now(),10000);
  if(!resp.ok){ const e=new Error("seed HTTP "+resp.status); e.status=resp.status; throw e; }
  const o=await resp.json();
  mvSeedCache.set(k,{ seed:o.seed, expiresAt: now+(o.ttlMs||30000) });
  return o.seed;
}
async function mvCitySources(city, p){
  const seed=await mvSeed(p.tmdbId);
  const q=new URLSearchParams(Object.assign({},p,{seed:seed})).toString();
  const url=SRC+"/"+city.toLowerCase()+"/sources?"+q;
  let resp=await mvFetch(url,12000);
  if(resp.status===401){ mvSeedCache.delete(SRC+"|"+p.tmdbId); return mvCitySources(city,p); }
  if(!resp.ok){ const e=new Error("sources HTTP "+resp.status); e.status=resp.status; throw e; }
  return JSON.parse(mvDecrypt(await resp.text(), seed, p.tmdbId));
}
function fetchTO(url, ms, opts){
  const c = (typeof AbortController!=="undefined") ? new AbortController() : null;
  const t = c ? setTimeout(()=>{ try{c.abort();}catch(e){} }, ms) : 0;
  const pr = fetch(url, Object.assign({}, opts||{}, c ? {signal:c.signal} : {}));
  return pr.then(r=>{ if(t) clearTimeout(t); return r; }, e=>{ if(t) clearTimeout(t); throw e; });
}
// movy api fetch: direct first, same-origin /proxy on network fail or 403 (CF/phone block), then public CORS proxies
async function mvFetch(url, ms, opts){
  try{
    const r = await fetchTO(url, ms, opts);
    if(r.ok || (r.status !== 403 && r.status !== 0)) return r;
    diagPush("mv-direct:"+r.status);
  }catch(e){ diagPush("mv-direct:fail"); }
  try{
    const r = await fetchTO(proxyUrl(url), ms, opts);
    if(r.ok || (r.status !== 403 && r.status !== 0 && r.status !== 502)) return r;
    diagPush("mv-proxy:"+r.status);
  }catch(e){ diagPush("mv-proxy:fail"); }
  const cs = corsUrls(url);
  for(let i=0;i<cs.length;i++){
    try{
      const r = await fetchTO(cs[i], ms, opts);
      if(r.ok || (r.status !== 403 && r.status !== 0 && r.status !== 502)) return r;
      diagPush("mv-cors"+(i+1)+":"+r.status);
    }catch(e){ diagPush("mv-cors"+(i+1)+":fail"); }
  }
  return fetchTO(url, ms, opts);
}
// normalize unknown source shapes -> {url,q}
function normSrc(x){
  if(typeof x==="string") return x ? {url:x,q:""} : null;
  if(x && typeof x==="object"){
    const u=x.url||x.file||x.src||x.link||"";
    if(!u) return null;
    return { url:u, q:String(x.quality||x.label||x.name||x.resolution||"") };
  }
  return null;
}
function srcKind(url){
  if(/\.(m3u8)(\?|#|$)/i.test(url)) return "hls";
  if(/\.(mp4|webm|m4v|mov)(\?|#|$)/i.test(url)) return "file";
  return "embed";
}

// ---------- tiny API layer (direct; db.wecollege.net allows CORS) ----------
// fallback order: direct -> same-origin /proxy (beats phone DNS/adblock) -> public CORS proxies -> superFetch plugin
function proxyUrl(u){ return "/proxy?url="+encodeURIComponent(u); }
function corsUrls(u){
  const e = encodeURIComponent(u);
  return ["https://corsproxy.io/?url="+e, "https://api.allorigins.win/raw?url="+e];
}
window.__mvDiag = [];
function diagPush(s){ try{ window.__mvDiag.push(s); window.__mvDiag = window.__mvDiag.slice(-12); }catch(e){} }
function diagErr(where, e){
  try{
    const m = (e && (e.message || e)) ? String(e.message || e).slice(0,120) : "unknown";
    let st = "";
    if(e && e.stack){
      // keep file:line:col so live screenshots pinpoint the throw; strip only the URL origin
      const lines = String(e.stack).split("\n").slice(0,4).join(" ").replace(/https?:\/\/[^\s)]+/g, m=>{ const mt = m.match(/:(\d+:\d+)\)?$/); return mt ? "[@" + mt[1] + "]" : ""; }).replace(/\s+/g, " ");
      st = " |" + lines.slice(0,200);
    }
    diagPush(where + ":" + m + st);
  }catch(err){}
}
// capture async errors too (added once)
if(!window.__mvErrHook){
  window.__mvErrHook = true;
  window.addEventListener("error", e=>{ try{ diagPush("win:"+String((e&&(e.message||e.error&&e.error.message))||"err").slice(0,100)); }catch(err){} });
  window.addEventListener("unhandledrejection", e=>{ try{ const r = e && e.reason; diagPush("promise:"+String((r&&(r.message||r))||"err").slice(0,120)); }catch(err){} });
}
async function tryJson(name, u, ms){
  try{
    const r = await fetchTO(u, ms||9000);
    if(r.ok){ diagPush(name+":ok"); return await r.json(); }
    diagPush(name+":"+r.status); return null;
  }catch(e){ diagPush(name+":fail"); return null; }
}
async function dbJson(path){
  const url = DB + path;
  let j = await tryJson("direct", url);
  if(j) return j;
  j = await tryJson("proxy", proxyUrl(url));
  if(j) return j;
  const cs = corsUrls(url);
  for(let i=0;i<cs.length;i++){ j = await tryJson("cors"+(i+1), cs[i]); if(j) return j; }
  try{ const s = await root.superFetch(url); j = JSON.parse(await s.text()); diagPush("super:ok"); return j; }catch(e){ diagPush("super:fail"); }
  throw new Error("Movy load failed");
}

// ---------- storage: recently viewed + continue ----------
function viewedRead(){ try{ const a = JSON.parse(localStorage.getItem(LS_VIEWED)||"[]"); return Array.isArray(a)?a:[]; }catch(e){ return []; } }
function viewedPush(it){ try{ let l = viewedRead().filter(x=>!(x.id===it.id&&x.type===it.type)); l.unshift(it); localStorage.setItem(LS_VIEWED, JSON.stringify(l.slice(0,15))); }catch(e){} }
function cwReadAll(){ try{ return JSON.parse(localStorage.getItem(LS_CW)||"{}"); }catch(e){ return {}; } }
function cwGet(type,id){ return cwReadAll()[type+":"+id]; }
function cwSet(type,id,s,e){ try{ const a = cwReadAll(); a[type+":"+id] = {s:s,e:e}; localStorage.setItem(LS_CW, JSON.stringify(a)); }catch(e){} }

// ---------- shared bits ----------
function adsTop(){ return (window.ESM_Ads?ESM_Ads.slot("top"):""); }
function adsPlayer(){ return (window.ESM_Ads?ESM_Ads.slot("player"):""); }
function activateAds(){ try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){} }
function normItem(m, type){
  return { type:type, id:m.id, title:m.title||m.name||"Untitled",
    poster: img(m.poster_path,"w342"), backdrop: img(m.backdrop_path,"w780"), backdropLg: img(m.backdrop_path,"w1280"),
    date: m.release_date||m.first_air_date||"", rating: m.vote_average||0,
    overview: m.overview||"", gids: m.genre_ids||[] };
}
const M_LOGO = '<svg viewBox="0 0 100 100" class="mv-mlogo" aria-hidden="true"><defs><clipPath id="mvarch"><path d="M0 0h100v100Q50 91.5 0 100Z"></path></clipPath><linearGradient id="mvdl" x1="11" y1="0" x2="50" y2="100" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#eb0d18"></stop><stop offset="1" stop-color="#d50914"></stop></linearGradient><linearGradient id="mvdr" x1="89" y1="0" x2="50" y2="100" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#b1060f"></stop><stop offset="0.6" stop-color="#8e050d"></stop><stop offset="1" stop-color="#650307"></stop></linearGradient></defs><g clip-path="url(#mvarch)"><path fill="#b1060f" d="M0 0h22v100H0z"></path><path fill="#e50914" d="M78 0h22v100H78z"></path><path fill="url(#mvdr)" d="M78 0h22L61 100H39z"></path><path fill="url(#mvdl)" d="M0 0h22l39 100H39z"></path></g></svg>';
function mvHead(active, showSearch){
  const t = (id,label,href)=>'<a class="'+(id===active?"mv-hnavon":"")+'" href="'+href+'">'+label+'</a>';
  return '<div class="mv-hd"><a class="mv-brand" href="#/movy/" aria-label="Movy">'+M_LOGO+'<b>Movy</b></a>'+
    '<nav class="mv-hnav">'+t("home","Home","#/movy/")+t("movies","Movies","#/movy/movies")+t("shows","TV Shows","#/movy/series")+t("anime","Anime","#/movy/anime")+'</nav>'+
    (showSearch?'<a class="mv-hsearch" href="#/movy/search" aria-label="Search"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg></a>':"")+'</div>';
}
function mvFoot(){
  return '<footer class="mv-foot"><div class="mv-flinks"><a href="#/movy/">Get help</a><a href="#/movy/">Terms</a><a href="#/movy/">Privacy</a><a href="#/movy/">DMCA</a><a href="#/movy/">API</a></div>'+
    '<div class="mv-flinks"><a href="#/movy/movies">Movies</a><a href="#/movy/series">TV Shows</a><a href="#/movy/anime">Anime</a><a href="#/movy/list">Watchlist</a></div>'+
    '<p>Movy does not host, upload, or store any files. Titles shown here are indexed automatically from public sources and third-party services. The media stays on those platforms \u2014 we only provide links.</p>'+
    '<p class="mv-fcopy">\u00a9 2026 Movy</p></footer>';
}
function cardHtml(it, badge){
  const w = "#/movy/watch/"+it.type+"/"+it.id;
  const yr = yearOf(it.date);
  const rt = Number(it.rating||0) ? '\u2605 '+Number(it.rating).toFixed(1)+' \u00b7 ' : "";
  return '<a class="mv-card" href="'+esc(w)+'"><span class="mv-post"><img src="'+esc(it.poster||"")+'" alt="'+esc(it.title)+'" loading="lazy">'+(badge?'<span class="mv-prog">'+esc(badge)+'</span>':"")+'</span>'+
    '<span class="mv-ct">'+esc(it.title)+'</span>'+
    '<span class="mv-cm">'+esc(rt+(yr?yr+" \u00b7 ":"")+(it.type==="series"?"Show":"Movie"))+'</span></a>';
}
function railHtml(title, items, sub){
  if(!items || !items.length) return "";
  return '<section class="mv-sec"><div class="mv-sechd"><h2>'+esc(title)+'</h2>'+(sub?'<span class="mv-secsub">'+esc(sub)+'</span>':"")+'</div>'+
    '<div class="mv-railwrap"><button class="mv-arrow" data-mv-prev aria-label="Scroll back">\u2039</button>'+
    '<div class="mv-rail">'+items.map(cardHtml).join("")+'</div>'+
    '<button class="mv-arrow" data-mv-next aria-label="Scroll forward">\u203a</button></div></section>';
}
function top10Html(items){
  if(!items || !items.length) return "";
  const cards = items.slice(0,10).map((it,i)=>
    '<a class="mv-top" href="#/movy/watch/'+it.type+'/'+it.id+'"><span class="mv-topbd"><img src="'+esc(it.backdrop||it.poster||"")+'" alt="'+esc(it.title)+'" loading="lazy"></span>'+
    '<span class="mv-topbadge">TOP<em>'+(i+1)+'</em></span>'+
    '<span class="mv-topgrad"></span>'+
    '<span class="mv-toptx"><span class="mv-topt">'+esc(it.title)+'</span>'+(it.cast?'<span class="mv-topcast">'+esc(it.cast)+'</span>':"")+'</span></a>').join("");
  return '<section class="mv-sec"><div class="mv-sechd"><h2>TOP 10 on Movy</h2></div>'+
    '<div class="mv-railwrap"><button class="mv-arrow" data-mv-prev aria-label="Scroll back">\u2039</button>'+
    '<div class="mv-rail">'+cards+'</div>'+
    '<button class="mv-arrow" data-mv-next aria-label="Scroll forward">\u203a</button></div></section>';
}
function genreRowHtml(movieGenres){
  if(!movieGenres || !movieGenres.length) return "";
  return '<section class="mv-sec"><div class="mv-sechd"><h2>Popular Genres</h2><span class="mv-secsub">Find something by mood</span></div>'+
    '<div class="mv-genres">'+movieGenres.slice(0,12).map(g=>'<a class="mv-genre" href="#/movy/genre/movie/'+g.id+'?n='+encodeURIComponent(g.name)+'">'+esc(g.name)+'</a>').join("")+'</div></section>';
}
function errHtml(msg){
  let dg = "";
  try{ dg = (window.__mvDiag||[]).join(" "); }catch(e){}
  return '<div class="mv-err"><h2>Something went wrong</h2><p>'+esc(msg||"Refresh the page or try another server.")+'</p><p class="mv-secsub">Catalog unreachable \u2014 check connection/adblock, then tap Retry.</p>'+
  (dg?'<p class="mv-diag">diag: '+esc(dg)+'</p>':"")+'<p><button class="mv-btn mv-btnred" id="mvRetry">Retry</button></p></div>';
}

// ---------- hero billboard carousel ----------
let heroTimer = 0;
function heroStop(){ if(heroTimer){ clearInterval(heroTimer); heroTimer = 0; } }
function heroHtml(slides){
  if(!slides.length) return "";
  const one = (s,i)=>'<div class="mv-slide'+(i===0?" on":"")+'" data-mv-slide="'+i+'">'+
    (s.backdropLg?'<img class="mv-bd" src="'+esc(s.backdropLg)+'" alt="">':"")+
    '<div class="mv-vig"></div><div class="mv-seam"></div>'+
    '<div class="mv-heroin">'+(s.logo?'<img class="mv-titlelogo" src="'+esc(s.logo)+'" alt="'+esc(s.title)+'">':'<h1>'+esc(s.title)+'</h1>')+
    '<div class="mv-top10line"><span class="mv-top10badge">TOP 10</span><b>#'+(i+1)+' in '+(s.type==="series"?"shows":"movies")+'</b></div>'+
    '<div class="mv-facts"><span>'+esc([yearOf(s.date), s.type==="series"?"Show":"Movie"].concat(s.genreNames||[]).filter(Boolean).join(" \u00b7 "))+'</span></div>'+
    (s.overview?'<p class="mv-ov">'+esc(s.overview.slice(0,200))+'</p>':"")+
    '<div class="mv-cta"><a class="mv-btn mv-btnred" href="#/movy/watch/'+s.type+'/'+s.id+'"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M7 4.87v14.26c0 .8.87 1.28 1.54.85l11.2-7.13a1 1 0 0 0 0-1.7L8.54 4.02C7.87 3.6 7 4.07 7 4.87Z"></path></svg><span>Play</span></a>'+
    '<a class="mv-btn mv-btndim" href="#/movy/watch/'+s.type+'/'+s.id+'"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg><span>More info</span></a></div></div></div>';
  return '<section class="mv-hero" id="mvHero">'+slides.map(one).join("")+
    '<div class="mv-markers" role="tablist" aria-label="Featured titles">'+slides.map((s,i)=>'<button role="tab" aria-selected="'+(i===0)+'" aria-label="'+esc(s.title)+'" data-mv-mark="'+i+'" class="'+(i===0?"on":"")+'"></button>').join("")+
    '<button class="mv-pause" id="mvPause" aria-label="Pause">\u275a\u275a</button></div></section>';
}
function wireHero(t){
  heroStop();
  const root = document.getElementById("mvHero"); if(!root) return;
  const slides = [...root.querySelectorAll("[data-mv-slide]")];
  const marks = [...root.querySelectorAll("[data-mv-mark]")];
  if(slides.length < 2) return;
  let cur = 0, n = slides.length;
  const show = i => {
    cur = (i+n)%n;
    slides.forEach((s,k)=>s.classList.toggle("on",k===cur));
    marks.forEach((m,k)=>{ m.classList.toggle("on",k===cur); m.setAttribute("aria-selected", k===cur); });
  };
  marks.forEach(m=>{ m.onclick = ()=>{ show(Number(m.getAttribute("data-mv-mark"))); }; });
  const pause = document.getElementById("mvPause");
  const tick = ()=>{ if(t!==tok) { heroStop(); return; } show(cur+1); };
  heroTimer = setInterval(tick, 7000);
  if(pause) pause.onclick = ()=>{
    if(heroTimer){ heroStop(); pause.innerHTML = "&#9654;"; pause.setAttribute("aria-label","Play"); }
    else { heroTimer = setInterval(tick, 7000); pause.innerHTML = "&#10074;&#10074;"; pause.setAttribute("aria-label","Pause"); }
  };
}
function wireArrows(scope){
  (scope||document).querySelectorAll(".mv-railwrap").forEach(w=>{
    const rail = w.querySelector(".mv-rail"); if(!rail) return;
    const pv = w.querySelector("[data-mv-prev]"), nx = w.querySelector("[data-mv-next]");
    if(pv) pv.onclick = ()=>{ rail.scrollBy({left:-rail.clientWidth*0.8, behavior:"smooth"}); };
    if(nx) nx.onclick = ()=>{ rail.scrollBy({left:rail.clientWidth*0.8, behavior:"smooth"}); };
  });
}

// ---------- views ----------
let tok = 0;
function killMedia(){
  heroStop();
  try{ if(window._mvHls){ window._mvHls.destroy(); window._mvHls = null; } }catch(e){ window._mvHls = null; }
  try{ const v = document.getElementById("mvVid"); if(v){ v.pause(); v.removeAttribute("src"); } }catch(e){}
}
function shellOpen(active){
  return '<div class="mv">'+adsTop()+(window.ESM_cinemaBar?window.ESM_cinemaBar("movy"):"")+mvHead(active, true);
}
function shellClose(){
  return mvFoot()+'</div>';
}
function cwRailHtml(){
  const all = cwReadAll(), keys = Object.keys(all);
  const items = [];
  if(!keys.length) return { pending:items };
  for(const k of keys.slice(0,10)){
    const parts = k.split(":"), v = all[k];
    items.push({ type:parts[0], id:Number(parts[1]), title:"", poster:"", date:"",
      badge:"S"+(v.s||1)+" E"+(v.e||1) });
  }
  return { pending:items };
}
async function showHome(kind){
  const t = ++tok;
  killMedia();
  viewEl().innerHTML = shellOpen(kind==="movies"?"movies":kind==="series"?"shows":kind==="anime"?"anime":"home")+
    '<div id="mvBody"><div class="mv-load"><div class="mv-spin"></div><p>Loading\u2026</p></div></div>'+shellClose();
  activateAds();
  try{
    if(kind === "movies" || kind === "series"){
      const k = kind === "movies" ? "movie" : "tv";
      const label = kind === "movies" ? "Movies" : "TV Shows";
      mvHeadActive(kind === "movies" ? "movies" : "shows");
      const [pop, top, now, up] = await Promise.all([
        dbJson("/"+k+"/popular?language=en&region=US&page=1"),
        dbJson("/"+k+"/top_rated?language=en&region=US&page=1"),
        dbJson(kind==="movies" ? "/movie/now_playing?language=en&region=US&page=1" : "/tv/airing_today?language=en&page=1"),
        dbJson(kind==="movies" ? "/movie/upcoming?language=en&region=US&page=1" : "/tv/on_the_air?language=en&page=1")
      ]);
      if(t!==tok) return;
      const ty = kind === "movies" ? "movie" : "series";
      const grid = (title, arr)=>'<section class="mv-sec"><div class="mv-sechd"><h2>'+title+'</h2></div><div class="mv-grid">'+(arr||[]).map(m=>cardHtml(normItem(m,ty))).join("")+'</div></section>';
      viewEl().querySelector("#mvBody").innerHTML =
        '<div class="mv-pageh"><h1>'+label+'</h1></div>'+
        grid("Popular "+label, (pop.results||[]).slice(0,18))+
        grid(kind==="movies"?"New releases":"Airing today", (now.results||[]).slice(0,18))+
        grid("Top rated", (top.results||[]).slice(0,18))+
        grid(kind==="movies"?"Coming soon":"Currently airing", (up.results||[]).slice(0,18));
      wireArrows(viewEl());
      return;
    }
    if(kind === "anime"){
      mvHeadActive("anime");
      const [pop, top, air] = await Promise.all([
        dbJson("/discover/tv?with_genres=16&with_original_language=ja&sort_by=popularity.desc&language=en&page=1"),
        dbJson("/discover/tv?with_genres=16&sort_by=vote_average.desc&vote_count.gte=50&language=en&page=1"),
        dbJson("/discover/tv?with_genres=16&with_original_language=ja&air_date.lte="+(new Date().toISOString().slice(0,10))+"&sort_by=popularity.desc&language=en&page=1")
      ]);
      if(t!==tok) return;
      const grid = (title, arr)=>'<section class="mv-sec"><div class="mv-sechd"><h2>'+title+'</h2></div><div class="mv-grid">'+(arr||[]).map(m=>cardHtml(normItem(m,"series"))).join("")+'</div></section>';
      viewEl().querySelector("#mvBody").innerHTML =
        '<div class="mv-pageh"><h1>Anime</h1><span class="mv-secsub">Discover the latest and trending anime</span></div>'+
        grid("Top airing", (air.results||[]).slice(0,18))+
        grid("Popular anime", (pop.results||[]).slice(0,18))+
        grid("Top rated anime", (top.results||[]).slice(0,18));
      wireArrows(viewEl());
      return;
    }
    // ---- main home ----
    const [tm, gg, gt] = await Promise.all([
      dbJson("/trending/movie/day?language=en&region=US"),
      dbJson("/genre/movie/list?language=en"),
      dbJson("/genre/tv/list?language=en")
    ]);
    if(t!==tok) return;
    const gmap = {};
    (gg.genres||[]).concat(gt.genres||[]).forEach(g=>{ gmap[g.id] = g.name; });
    // hero slides: top trending movies, enriched with logos + genres
    const heroBase = (tm.results||[]).filter(m=>m.backdrop_path).slice(0,5).map(m=>normItem(m,"movie"));
    const heroDet = await Promise.all(heroBase.map(h=>dbJson("/movie/"+h.id+"?language=en&append_to_response=images&include_image_language=en,null").catch(()=>null)));
    if(t!==tok) return;
    const slides = heroBase.map((h,i)=>{
      const d = heroDet[i]||{};
      let logo = "";
      try{
        const logos = ((d.images||{}).logos||[]).filter(l=>l.iso_639_1==="en"||l.iso_639_1==null);
        logos.sort((a,b)=>(b.vote_average||0)-(a.vote_average||0));
        if(logos.length) logo = img(logos[0].file_path,"w500");
      }catch(e){}
      return Object.assign({}, h, {
        logo: logo,
        genreNames: ((d.genres||[]).map(g=>g.name).filter(Boolean).slice(0,2))
      });
    });
    // TOP 10 cast lines
    const topBase = (tm.results||[]).slice(0,10).map(m=>normItem(m,"movie"));
    const topCredits = await Promise.all(topBase.map(h=>dbJson("/movie/"+h.id+"/credits?language=en").catch(()=>null)));
    if(t!==tok) return;
    const topItems = topBase.map((h,i)=>{
      const c = topCredits[i]||{};
      const names = ((c.cast||[]).slice(0,4).map(x=>x.name)||[]).join(", ");
      return Object.assign({}, h, { cast: names });
    });
    const cw = cwRailHtml() || {};
    let cwHtml = "";
    if(cw.pending && cw.pending.length){
      const det = await Promise.all(cw.pending.map(c=>dbJson("/"+(c.type==="series"?"tv":"movie")+"/"+c.id+"?language=en").catch(()=>null)));
      if(t!==tok) return;
      const items = [];
      det.forEach((d,i)=>{
        if(!d) return;
        const c = cw.pending[i];
        const it = normItem(d, c.type);
        it.badge = c.badge;
        items.push(it);
      });
      if(items.length) cwHtml = '<section class="mv-sec"><div class="mv-sechd"><h2>Continue watching</h2></div>'+
        '<div class="mv-railwrap"><button class="mv-arrow" data-mv-prev aria-label="Scroll back">\u2039</button><div class="mv-rail">'+
        items.map(it=>'<a class="mv-card" href="#/movy/watch/'+it.type+'/'+it.id+'"><span class="mv-post"><img src="'+esc(it.poster||"")+'" alt="" loading="lazy"><span class="mv-prog">'+esc(it.badge||"")+'</span></span><span class="mv-ct">'+esc(it.title)+'</span></a>').join("")+
        '</div><button class="mv-arrow" data-mv-next aria-label="Scroll forward">\u203a</button></div></section>';
    }
    const [tr] = await Promise.all([
      dbJson("/tv/top_rated?language=en&region=US&page=1")
    ]);
    if(t!==tok) return;
    viewEl().querySelector("#mvBody").innerHTML =
      heroHtml(slides) +
      '<div class="mv-rows">' +
      cwHtml +
      top10Html(topItems) +
      '<section class="mv-sec"><div class="mv-sechd"><h2 id="mvProvT">Only on Netflix</h2></div>'+
      '<div class="mv-provs">'+PROVS.map((p,i)=>provTile(p[0],p[1],p[2],i===0)).join("")+'</div>'+
      '<div class="mv-grid" id="mvProvGrid"></div></section>'+
      '<section class="mv-sec"><div class="mv-sechd"><h2>Top rated</h2></div><div class="mv-grid">'+
      (tr.results||[]).slice(0,6).map(m=>cardHtml(normItem(m,"series"))).join("")+'</div></section>'+
      genreRowHtml((gg.genres||[])) +
      '</div>';
    wireHero(t);
    wireArrows(viewEl());
    wireProvs(t);
    provGrid(8, t);
  }catch(e){ if(t===tok){ diagErr("home", e); const b = viewEl().querySelector("#mvBody"); if(b) b.innerHTML = errHtml(); wireRetry(()=>showHome(kind)); } }
}
// ---------- providers (Only on ...) ----------
const PROVS = [
  ["Netflix", 8, "nf"], ["Prime Video", 9, "pv"], ["HBO Max", 384, "hb"],
  ["Disney+", 337, "di"], ["Apple TV+", 350, "ap"], ["Paramount+", 531, "pa"], ["Hulu", 15, "hu"]
];
function provTile(name, id, code, on){
  return '<button class="mv-prov'+(on?" on":"")+'" data-mv-prov="'+id+'" data-mv-provname="'+esc(name)+'" aria-label="'+esc(name)+'"><span class="mv-plogo mv-pl-'+code+'">'+provLogo(code, name)+'</span></button>';
}
function provLogo(code, name){
  if(code==="nf") return '<b>N</b>';
  if(code==="pv") return '<i>prime video</i><u></u>';
  if(code==="hb") return '<b>HBO</b><small>max</small>';
  if(code==="di") return '<b>Disney+</b>';
  if(code==="ap") return '<b> tv</b>';
  if(code==="pa") return '<b>P+</b>';
  return '<b>'+esc(name)+'</b>';
}
async function provGrid(pid, t){
  const box = document.getElementById("mvProvGrid"); if(!box) return;
  box.innerHTML = '<div class="mv-load"><div class="mv-spin"></div></div>';
  try{
    const [mj, tj] = await Promise.all([
      dbJson("/discover/movie?with_watch_providers="+pid+"&watch_region=US&sort_by=popularity.desc&language=en&page=1"),
      dbJson("/discover/tv?with_watch_providers="+pid+"&watch_region=US&sort_by=popularity.desc&language=en&page=1")
    ]);
    if(t!==tok) return;
    const items = (mj.results||[]).map(m=>normItem(m,"movie")).concat((tj.results||[]).map(m=>normItem(m,"series")))
      .sort((a,b)=>(b.rating||0)-(a.rating||0)).slice(0,6);
    // "New season / episode" badges for fresh series
    const tvs = items.filter(x=>x.type==="series");
    const det = await Promise.all(tvs.map(x=>dbJson("/tv/"+x.id+"?language=en").catch(()=>null)));
    if(t!==tok) return;
    const now = Date.now();
    const badgeFor = d => {
      if(!d) return "";
      const lastEp = d.last_episode_to_air && d.last_episode_to_air.air_date;
      if(lastEp && (now - new Date(lastEp+"T00:00:00Z").getTime()) < 21*864e5) return "New episode";
      if(d.last_air_date && (d.number_of_seasons||0) > 1 && (now - new Date(d.last_air_date+"T00:00:00Z").getTime()) < 180*864e5) return "New season";
      return "";
    };
    const badges = {};
    det.forEach((d,i)=>{ if(d){ const b = badgeFor(d); if(b) badges[tvs[i].id] = b; } });
    box.innerHTML = items.map(it=>cardHtml(it, badges[it.id]||"")).join("");
  }catch(e){ if(t===tok) box.innerHTML = '<p class="mv-secsub">Could not load titles.</p>'; }
}
function wireProvs(t){
  viewEl().querySelectorAll("[data-mv-prov]").forEach(b=>{
    b.onclick = ()=>{
      viewEl().querySelectorAll("[data-mv-prov]").forEach(x=>x.classList.toggle("on", x===b));
      document.getElementById("mvProvT").textContent = "Only on "+b.getAttribute("data-mv-provname");
      provGrid(b.getAttribute("data-mv-prov"), t);
    };
  });
}
// ---------- watchlist (starred / recently viewed) ----------
async function showList(){
  const t = ++tok;
  killMedia();
  viewEl().innerHTML = shellOpen("")+
    '<div id="mvBody"><div class="mv-pageh"><h1>Watchlist</h1><span class="mv-secsub">Saved for later</span></div><div class="mv-grid" id="mvListGrid"><div class="mv-load"><div class="mv-spin"></div></div></div></div>'+shellClose();
  activateAds();
  const keys = Object.keys(cwReadAll()).slice(0,24);
  if(!keys.length){ document.getElementById("mvListGrid").innerHTML = '<p class="mv-secsub">You have not saved any titles yet.</p>'; return; }
  try{
    const det = await Promise.all(keys.map(k=>{ const p=k.split(":"); return dbJson("/"+(p[0]==="series"?"tv":"movie")+"/"+p[1]+"?language=en").then(d=>({d:d,ty:p[0]})).catch(()=>null); }));
    if(t!==tok) return;
    const items = det.filter(Boolean).map(x=>normItem(x.d, x.ty));
    document.getElementById("mvListGrid").innerHTML = items.length ? items.map(it=>cardHtml(it)).join("") : '<p class="mv-secsub">You have not saved any titles yet.</p>';
  }catch(e){ if(t===tok) document.getElementById("mvListGrid").innerHTML = '<p class="mv-secsub">Could not load.</p>'; }
}
function mvHeadActive(id){
  viewEl().querySelectorAll(".mv-hnav a").forEach(a=>{
    a.classList.toggle("mv-hnavon", a.getAttribute("href")==="#/movy/"+(id==="home"?"":id==="shows"?"series":id));
  });
}
function wireRetry(fn){ const b = document.getElementById("mvRetry"); if(b) b.onclick = fn; }
async function showSearch(q){
  const t = ++tok;
  killMedia();
  viewEl().innerHTML = shellOpen("")+
    '<div id="mvBody"><div class="mv-searchpg"><div class="mv-sbox"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg>'+
    '<input id="mvQ" type="search" placeholder="Search movies & TV shows\u2026" autocomplete="off" value="'+esc(q||"")+'"></div>'+
    '<div id="mvRes"></div></div></div>'+shellClose();
  activateAds();
  const inp = document.getElementById("mvQ");
  let tm = 0;
  inp.addEventListener("input", ()=>{ clearTimeout(tm); tm = setTimeout(()=>{ const v = inp.value.trim(); if(v.length>1){ history.replaceState(null,"","#/movy/search?q="+encodeURIComponent(v)); runSearch(v, t); } }, 500); });
  inp.addEventListener("keydown", e=>{ if(e.key==="Enter"){ e.preventDefault(); const v = inp.value.trim(); if(v) runSearch(v, t); } });
  if(q) runSearch(q, t);
  else document.getElementById("mvRes").innerHTML = '<p class="mv-secsub" style="text-align:center">Type to search titles.</p>';
}
async function runSearch(q, t){
  const box = document.getElementById("mvRes"); if(!box) return;
  box.innerHTML = '<div class="mv-load"><div class="mv-spin"></div><p>Searching\u2026</p></div>';
  try{
    const [mj, tj] = await Promise.all([
      dbJson("/search/movie?query="+encodeURIComponent(q)+"&language=en&include_adult=false&page=1"),
      dbJson("/search/tv?query="+encodeURIComponent(q)+"&language=en&include_adult=false&page=1")
    ]);
    if(t!==tok) return;
    const items = (mj.results||[]).map(m=>normItem(m,"movie")).concat((tj.results||[]).map(m=>normItem(m,"series")));
    box.innerHTML = items.length
      ? '<section class="mv-sec"><div class="mv-sechd"><h2>Results for \u201c'+esc(q)+'\u201d</h2></div><div class="mv-grid">'+items.map(cardHtml).join("")+'</div></section>'
      : '<div class="mv-err"><h2>No results</h2><p>Try another title.</p></div>';
  }catch(e){ if(t===tok){ diagErr("search", e); box.innerHTML = errHtml(); } }
}
async function showGenre(type, gid, gname){
  const t = ++tok;
  killMedia();
  viewEl().innerHTML = shellOpen(type==="series"?"shows":"movies")+
    '<div id="mvBody"><div class="mv-load"><div class="mv-spin"></div><p>Loading\u2026</p></div></div>'+shellClose();
  activateAds();
  try{
    const k = type==="series" ? "tv" : "movie";
    const j = await dbJson("/discover/"+k+"?with_genres="+encodeURIComponent(gid)+"&sort_by=popularity.desc&language=en&page=1");
    if(t!==tok) return;
    const items = (j.results||[]).map(m=>normItem(m,type));
    viewEl().querySelector("#mvBody").innerHTML =
      '<div class="mv-pageh"><h1>'+esc(gname||"Genre")+'</h1></div>'+
      '<div class="mv-grid">'+items.map(cardHtml).join("")+'</div>';
  }catch(e){ if(t===tok){ diagErr("genre", e); const b = viewEl().querySelector("#mvBody"); if(b) b.innerHTML = errHtml(); wireRetry(()=>showGenre(type,gid,gname)); } }
}
function qsParse(qs){
  const o = {};
  (qs||"").replace(/^\?/,"").split("&").forEach(p=>{ const i = p.indexOf("="); if(i>0) o[decodeURIComponent(p.slice(0,i))] = decodeURIComponent(p.slice(i+1)); });
  return o;
}

// ---------- watch ----------
async function showWatch(type, id, qs){
  const t = ++tok;
  killMedia();
  viewEl().innerHTML = shellOpen(type==="series"?"shows":"movies")+
    '<div id="mvBody"><div class="mv-load"><div class="mv-spin"></div><p>Loading\u2026</p></div></div>'+shellClose();
  activateAds();
  try{
    const k = type==="series" ? "tv" : "movie";
    const app = type==="series"
      ? "credits,external_ids,videos,recommendations,content_ratings,images"
      : "credits,external_ids,videos,recommendations,release_dates,images";
    const d = await dbJson("/"+k+"/"+id+"?language=en&append_to_response="+app+"&include_image_language=en,null");
    if(t!==tok) return;
    if(d.success === false) throw new Error("not found");
    renderWatch(d, type, id, qs, t);
  }catch(e){ if(t===tok){ diagErr("watch", e); const b = viewEl().querySelector("#mvBody"); if(b) b.innerHTML = errHtml(); activateAds(); wireRetry(()=>showWatch(type,id,qs)); } }
}
function ageBadge(d, isSeries){
  try{
    if(isSeries){
      const r = ((d.content_ratings||{}).results||[]).filter(x=>x.iso_3166_1==="US")[0];
      return r ? r.rating : "";
    }
    const us = ((d.release_dates||{}).results||[]).filter(x=>x.iso_3166_1==="US")[0];
    const rel = us && (us.release_dates||[]).filter(x=>x.certification)[0];
    return rel ? rel.certification : "";
  }catch(e){ return ""; }
}
function logoImg(d){
  try{
    const logos = ((d.images||{}).logos||[]).filter(l=>l.iso_639_1==="en"||l.iso_639_1==null);
    if(logos.length){ logos.sort((a,b)=>(b.vote_average||0)-(a.vote_average||0)); return img(logos[0].file_path,"w500"); }
  }catch(e){}
  return "";
}
async function renderWatch(d, type, id, qs, t){
  const isSeries = type === "series";
  const qp = qsParse(qs);
  const title = d.title || d.name || "Untitled";
  const poster = img(d.poster_path,"w342"), backdrop = img(d.backdrop_path,"w1280") || poster;
  const rating = d.vote_average!=null ? d.vote_average.toFixed(1) : "";
  const runtime = d.runtime || ((d.episode_run_time||[])[0]||0);
  const rt = runtime ? (Math.floor(runtime/60)+"h "+(runtime%60)+"m") : "";
  const year = yearOf(d.release_date||d.first_air_date||"");
  const imdbId = (d.external_ids&&d.external_ids.imdb_id)||"";
  const cert = ageBadge(d, isSeries);
  const logo = logoImg(d);
  viewedPush({ id:Number(id), title:title, poster:poster, type:type, date:(d.release_date||d.first_air_date||"") });
  let seasons = [], s = 1, e = 1, eps = [];
  if(isSeries){
    seasons = (d.seasons||[]).filter(x=>x && x.season_number>0);
    const cw = cwGet(type,id);
    s = parseInt(qp.s||(cw&&cw.s)||"1",10)||1; e = parseInt(qp.e||(cw&&cw.e)||"1",10)||1;
    if(seasons.length && s>seasons.length) s = seasons.length;
    try{
      const sj = await dbJson("/tv/"+id+"/season/"+s+"?language=en");
      if(t!==tok) return;
      eps = sj.episodes||[];
    }catch(err){}
    if(eps.length && e>eps.length) e = eps.length;
    cwSet(type,id,s,e);
  }
  const genres = (d.genres||[]).map(g=>'<a class="mv-genre" href="#/movy/genre/'+type+'/'+g.id+'?n='+encodeURIComponent(g.name)+'">'+esc(g.name)+'</a>').join("");
  const cast = ((d.credits&&d.credits.cast)||[]).slice(0,15);
  const castHtml = cast.length ? '<section class="mv-sec"><div class="mv-sechd"><h2>Cast</h2></div><div class="mv-railwrap"><button class="mv-arrow" data-mv-prev aria-label="Scroll back">\u2039</button><div class="mv-rail">'+cast.map(c=>
    '<span class="mv-actor"><span class="mv-face">'+(c.profile_path?'<img src="'+esc(img(c.profile_path,"w185"))+'" alt="" loading="lazy">':"")+'</span><span class="mv-ct">'+esc(c.name||"")+'</span><span class="mv-cm">'+esc(c.character||"")+'</span></span>'
  ).join("")+'</div><button class="mv-arrow" data-mv-next aria-label="Scroll forward">\u203a</button></div></section>' : "";
  const server = pickStart(type, id, getServer());
  const epLabel = isSeries ? ("S"+s+" E"+e) : "";
  viewEl().querySelector("#mvBody").innerHTML =
    // detail billboard (static)
    '<section class="mv-hero mv-static">'+
      (backdrop?'<img class="mv-bd" src="'+esc(backdrop)+'" alt="">':"")+
      '<div class="mv-vig"></div><div class="mv-seam"></div>'+
      '<div class="mv-heroin">'+(logo?'<img class="mv-titlelogo" src="'+esc(logo)+'" alt="'+esc(title)+'">':'<h1>'+esc(title)+'</h1>')+
      '<div class="mv-facts">'+
        (rating?'<span class="mv-score">\u2605 '+esc(rating)+'</span>':"")+
        (year?'<span>'+esc(year)+'</span>':"")+
        (rt?'<span>'+esc(rt)+'</span>':"")+
        (cert?'<span class="mv-cert">'+esc(cert)+'</span>':"")+
        (isSeries?'<span>'+seasons.length+' Season'+(seasons.length>1?"s":"")+'</span>':"")+'</div>'+
      (genres?'<p class="mv-genline">'+genres+'</p>':"")+
      (d.overview?'<p class="mv-ov">'+esc(d.overview.slice(0,280))+'</p>':"")+'</div></section>'+
    '<div class="mv-rows">'+
    // player
    '<section class="mv-sec"><div class="mv-playerhd"><h2>'+(isSeries?("You are watching <b>"+esc(epLabel)+"</b>"):("You are watching <b>"+esc(title)+"</b>"))+'</h2></div>'+
      '<div class="mv-stage" id="mvStage"><div class="mv-load"><div class="mv-spin"></div><p id="mvStat">Finding the best server for you\u2026</p></div></div>'+
      '<div class="mv-srvhd"><h2>Servers</h2><span class="mv-secsub">Which server do you want to use?</span></div>'+
      '<div class="mv-srvs" id="mvSrvs">'+SERVERS.map(x=>'<button class="mv-srv'+(x[0]===server?" on":"")+'" data-mv-srv="'+esc(x[0])+'">'+esc(x[0])+'</button>').join("")+'<a class="mv-srv" id="mvDl" hidden target="_blank" rel="noopener">Download</a></div></section>'+
    adsPlayer()+
    (isSeries ?
      '<section class="mv-sec"><div class="mv-srvhd"><h2>Seasons</h2></div><div class="mv-seasons">'+seasons.map((sn,i)=>
        '<button class="mv-srv'+((i+1)===s?" on":"")+'" data-mv-season="'+(i+1)+'">Season '+(i+1)+'</button>').join("")+'</div></section>'+
      '<section class="mv-sec"><div class="mv-srvhd"><h2>Episodes</h2><span class="mv-secsub">Pick an episode</span></div><div class="mv-eps">'+eps.map(ep=>
        '<a class="mv-ep'+(ep.episode_number===e?" on":"")+'" href="#/movy/watch/'+type+'/'+id+'?s='+s+'&e='+ep.episode_number+'">'+
        '<span class="mv-epth">'+(ep.still_path?'<img src="'+esc(img(ep.still_path,"w185"))+'" alt="" loading="lazy">':"")+'<span class="mv-epnum">E'+ep.episode_number+'</span></span>'+
        '<span class="mv-ct">'+esc(ep.episode_number+". "+(ep.name||"Episode "+ep.episode_number))+'</span>'+
        '<span class="mv-cm">'+esc(ep.air_date||"")+'</span></a>'
      ).join("")+'</div></section>' : "")+
    castHtml+
    '<div id="mvSug"></div>'+
    '</div>';
  activateAds();
  wireArrows(viewEl());

  const ctx = { d:d, type:type, id:id, s:s, e:e, title:title, poster:poster,
    imdbId:imdbId, year:year, seasonsCount: seasons.length };
  async function applySrv(name){
    setServer(name);
    document.querySelectorAll("#mvSrvs button.mv-srv").forEach(b=>b.classList.toggle("on", b.getAttribute("data-mv-srv")===name));
    await autoChain(name, ctx);
  }
  viewEl().querySelectorAll("#mvSrvs button.mv-srv").forEach(b=>{ b.onclick = ()=>{ const n=b.getAttribute("data-mv-srv"); if(b.classList.contains("on")) applySrv(n); else { badUnmark(type,id,n); applySrv(n); } }; });
  viewEl().querySelectorAll("[data-mv-season]").forEach(b=>{ b.onclick = ()=>{ location.hash = "#/movy/watch/"+type+"/"+id+"?s="+b.getAttribute("data-mv-season")+"&e=1"; }; });

  // suggested
  const recs = ((d.recommendations&&d.recommendations.results)||[]).slice(0,20).map(m=>normItem(m,type));
  if(recs.length) document.getElementById("mvSug").innerHTML = railHtml("More like this", recs);

  // autoplay: preferred first, auto-advance on failure
  await applySrv(server);
}
function statMsg(t){ const el = document.getElementById("mvStat"); if(el) el.textContent = t; }
function setDl(url){
  const a = document.getElementById("mvDl"); if(!a) return;
  if(url){ a.hidden = false; a.href = url; } else { a.hidden = true; a.removeAttribute("href"); }
}
function playNative(stage, url, subs){
  stopStage();
  const v = document.createElement("video");
  v.id = "mvVid"; v.controls = true; v.playsInline = true; v.preload = "auto";
  v.style.cssText = "width:100%;height:100%;background:#000";
  (subs||[]).forEach(s=>{
    if(!s.url) return;
    const tr = document.createElement("track");
    tr.kind = "subtitles"; tr.src = s.url; tr.label = s.label||s.lang||"sub"; tr.srclang = (s.lang||"en").slice(0,2);
    v.appendChild(tr);
  });
  stage.innerHTML = ""; stage.appendChild(v);
  if(srcKind(url) === "hls" && window.Hls && window.Hls.isSupported()){
    try{
      const h = new window.Hls({ maxBufferLength: 24, capLevelToPlayerSize: true });
      window._mvHls = h;
      h.loadSource(url); h.attachMedia(v);
      h.on(window.Hls.Events.ERROR, function(_, data){ if(data && data.fatal){ try{h.destroy();}catch(e){} window._mvHls=null; v.src=url; } });
      return;
    }catch(e){}
  }
  v.src = url;
}
function playEmbed(stage, url, title){
  stopStage();
  const f = document.createElement("iframe");
  f.src = url; f.title = title||"player";
  f.setAttribute("allow","autoplay; fullscreen; encrypted-media; picture-in-picture");
  f.allowFullscreen = true;
  f.style.cssText = "width:100%;height:100%;border:0";
  stage.innerHTML = ""; stage.appendChild(f);
}
function stopStage(){
  try{ if(window._mvHls){ window._mvHls.destroy(); window._mvHls = null; } }catch(e){ window._mvHls = null; }
  try{ const v = document.getElementById("mvVid"); if(v){ v.pause(); v.removeAttribute("src"); } }catch(e){}
}
function subNorm(x){
  if(typeof x === "string") return x ? {url:x,label:"",lang:""} : null;
  if(x && typeof x==="object"){
    const u = x.url||x.file||x.src||"";
    if(!u) return null;
    return { url:u, label:String(x.label||x.name||x.lang||""), lang:String(x.lang||x.language||"en") };
  }
  return null;
}
async function playServer(name, ctx){
  const stage = document.getElementById("mvStage");
  const { d, type, id, s, e, title, poster, imdbId, year, seasonsCount } = ctx;
  setDl(null);
  if(!isMovyCity(name)){
    statMsg("Loading "+name+"\u2026");
    playEmbed(stage, embDirect(name, id, type==="series"?s:null, type==="series"?e:null), title);
    return true;
  }
  statMsg("Contacting "+name+"\u2026");
  try{
    const p = { title: encodeURIComponent(title), mediaType: type==="series"?"tv":"movie",
      year: year||"", tmdbId: String(id), imdbId: imdbId||"" };
    if(type === "series"){ p.seasonId = s; p.episodeId = e; p.totalSeasons = seasonsCount||s; }
    else { p.seasonId = 1; p.episodeId = 1; }
    const j = await mvCitySources(name, p);
    const list = ((j&&j.sources)||[]).map(normSrc).filter(Boolean);
    const subs = ((j&&j.subtitles)||[]).map(subNorm).filter(Boolean);
    const pick = list.filter(x=>srcKind(x.url)!=="embed").concat(list.filter(x=>srcKind(x.url)==="embed"))[0];
    if(!pick) throw new Error("no playable source");
    const kind = srcKind(pick.url);
    if(kind === "embed") playEmbed(stage, pick.url, title);
    else { playNative(stage, pick.url, subs); if(kind === "file" && /\.mp4(\?|#|$)/i.test(pick.url)) setDl(pick.url); }
    return true;
  }catch(err){
    return false;
  }
}
// autoplay chain with auto-advance
async function autoChain(startName, ctx){
  const { type, id } = ctx;
  const order = NEXT_ORDER.slice();
  const si = order.indexOf(startName);
  const seq = si>=0 ? order.slice(si).concat(order.slice(0,si)) : order;
  for(const name of seq){
    document.querySelectorAll("#mvSrvs button.mv-srv").forEach(b=>b.classList.toggle("on", b.getAttribute("data-mv-srv")===name));
    setServer(name);
    statMsg("Finding the best server for you\u2026 ("+name+")");
    const ok = await playServer(name, ctx);
    if(ok){
      if(name !== startName && isMovyCity(startName)) badMark(type, id, startName);
      return;
    }
    badMark(type, id, name);
  }
  statMsg("Something went wrong \u2014 Refresh the page or try another server.");
}

// ---------- router entry ----------
function route(path, qs){
  window.scrollTo({top:0});
  if(path==="/movy"||path==="/movy/") return showHome(), true;
  if(path==="/movy/movies") return showHome("movies"), true;
  if(path==="/movy/series") return showHome("series"), true;
  if(path==="/movy/anime") return showHome("anime"), true;
  if(path==="/movy/list") return showList(), true;
  if(path==="/movy/search") return showSearch(qsParse(qs).q||""), true;
  let m = path.match(/^\/movy\/watch\/(movie|series)\/(\d+)$/);
  if(m) return showWatch(m[1]==="movie"?"movie":"series", m[2], qs), true;
  m = path.match(/^\/movy\/genre\/(movie|series)\/(\d+)$/);
  if(m){ const qp = qsParse(qs); return showGenre(m[1]==="movie"?"movie":"series", m[2], qp.n||""), true; }
  return showHome(), true;
}
// bottom-nav Search: focus the Movy search box
document.addEventListener("click", e=>{
  const b = e.target && e.target.closest ? e.target.closest("#mvNavSearch") : null;
  if(!b) return;
  e.preventDefault();
  if(location.hash === "#/movy/search" || location.hash.startsWith("#/movy/search?")){
    const q = document.getElementById("mvQ"); if(q){ q.focus(); } return;
  }
  location.hash = "#/movy/search";
});
window.ESM_Movy = { route:route };
})();
