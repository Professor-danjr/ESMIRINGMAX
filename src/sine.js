/* SineCenter \u2014 in-app Cineby-style cinema (movies + series, Azute default).
   Data: https://moviepire.co (TMDB ids). Embeds: third-party servers, Azute first. */
(() => {
const MP = "https://moviepire.co";
const viewEl = () => document.getElementById("bxView");
const esc = s => String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const yearOf = d => (d||"").slice(0,4);
const LS_SERVER = "esm_sine_server", LS_VIEWED = "esm_sine_viewed", LS_CW = "esm_sine_cw";

// server list cloned from Cineby (Azute = default, as requested)
const SERVERS = [
 ["Brelix","https://vidsrc.party"],["Vidsrc HD","https://braflix.dev/embed"],
 ["Vidads","https://vidstuck.cc/embed"],["Braflix","https://api.cineby.homes/embed"],
 ["Bolt","https://vidbolt.xyz"],["Azute","https://vidrock.to"],
 ["Vid","https://embed.wplay.me/embed"],["Mist","https://play.xpass.top/e"],
 ["Peach","https://peachify.net/embed"],["Nest","https://vidnest.fun"],
 ["Pass","https://vidcore.net"],["Mistify","https://vaplayer.ru/embed"],
 ["Simplify","https://zxcstream.cc/player"],["Cine","https://cinesrc.st/embed"],
 ["Vidmux","https://vidlux.site/embed"],["Diablo","https://vsembed.ru/embed"],
 ["Italian","https://vixsrc.to"],["Vidind","https://player.vidify.top/embed"],
 ["Main","https://player.vidzee.wtf/embed"],["Vidlink","https://vidlink.pro"],
 ["Nero","https://vidfast.pro"],["Flixify","https://vidflix.club"],
 ["Astra","https://vidsrc.su/embed"],["Vidplay","https://vidsrc.cc/v2/embed"],
 ["Hindi","https://www.viduki.net/1"],["Vidsrc","https://vidsrc2.ru/embed"],
 ["2embed","https://www.2embed.stream/embed"],["PrimeWire","https://primesrc.me/embed"],
 ["French","https://frembed.pics/api"],["French No Ads","https://zenix.mom/embed"],
 ["Club","https://moviesapi.to"],["Sage","https://111movies.com"],
 ["Aura","https://player.autoembed.app/embed"],["Portuguese","https://superflixapi.beer"]
];
const JM_PRIME = "&third_party_fallback=true&server_order=PrimeVid,Voe,Dood";
// fallback order: Azute first, Vidsrc HD second, then the rest (user request)
const NEXT_ORDER = ["Azute","Vidsrc HD"].concat(SERVERS.map(x=>x[0]).filter(n=>n!=="Azute"&&n!=="Vidsrc HD"));
// per-video bad-server memory: servers the user skipped are remembered and auto-skipped next visit
const LS_BAD = "esm_sine_bad";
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
function getServer(){ try{ const s = localStorage.getItem(LS_SERVER); if(s && SERVERS.some(x=>x[0]===s)) return s; }catch(e){} return "Azute"; }
function setServer(n){ try{ localStorage.setItem(LS_SERVER,n); }catch(e){} }
function serverUrl(name){ const f = SERVERS.find(x=>x[0]===name); return f ? f[1] : SERVERS[5][1]; }

// embed builders (Cineby Q0/V0 logic)
function embMovie(srv, base, id, poster){
  switch(srv){
    case "Simplify": return base+"/movie/"+id+"?autoplay=true&color=addc35&back=false&domainAd=braflix.win";
    case "Hindi": return base+"/movie/?id="+id+"&s=undefined&e=undefined&poster="+encodeURIComponent(poster||"")+"&color=ffffff";
    case "PrimeWire": return base+"/movie?tmdb="+id+JM_PRIME;
    case "French": return base+"/film.php?id="+id;
    case "Italian": return base+"/movie/"+id+"?autoplay=true&lang=it";
    case "Portuguese": return base+"/filme/"+id;
    default: return base+"/movie/"+id;
  }
}
function embTV(srv, base, id, s, e, poster, type){
  let p;
  switch(srv){
    case "Simplify": p = base+"/tv/"+id+"/"+s+"/"+e+"?autoplay=true&color=addc35&back=false&domainAd=braflix.win"; break;
    case "Hindi": p = base+"/tv/?id="+id+"&s="+s+"&e="+e+"&next-ep="+(e+1)+"&poster="+encodeURIComponent(poster||"")+"&color=ffffff"; break;
    case "PrimeWire": p = base+"/tv?tmdb="+id+"&season="+s+"&episode="+e+JM_PRIME; break;
    case "French": p = base+"/serie.php?id="+id+"&sa="+s+"&epi="+e; break;
    case "Club": p = base+"/tv/"+id+"-"+s+"-"+e; break;
    case "Italian": p = base+"/tv/"+id+"/"+s+"/"+e+"?autoplay=true&lang=it"; break;
    case "Portuguese": p = base+"/serie/"+id+"/"+s+"/"+e; break;
    case "Vidlink": p = base+"/tv/"+id+"/"+s+"/"+e+"?primaryColor=63b8bc&secondaryColor=a2a2a2&iconColor=eefdec&icons=default&player=default&title=true&poster=true&autoplay=true&nextbutton=true"; break;
    default: p = base+"/tv/"+id+"/"+s+"/"+e; break;
  }
  if(srv==="Braflix" && type==="series") p += (p.includes("?") ? "&autonext=1&ds_lang=en" : "?autonext=1&ds_lang=en");
  return p;
}

// ---------- tiny API layer (direct; moviepire.co allows CORS) ----------
async function mpJson(path){
  const url = MP + path;
  try{ const r = await fetch(url, {credentials:"omit"}); if(r.ok) return await r.json(); }catch(e){}
  try{ const pr = await fetch("/proxy?url="+encodeURIComponent(url), {credentials:"omit"}); if(pr.ok) return await pr.json(); }catch(e){}
  throw new Error("SineCenter load failed");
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
function cardHtml(it){
  const w = "#/sine/watch/"+it.type+"/"+it.id;
  const yr = yearOf(it.date);
  return '<a class="mcard" href="'+esc(w)+'"><span class="mp"><img src="'+esc(it.poster||"")+'" alt="'+esc(it.title)+'" loading="lazy">'+
    (yr?'<span class="b-yr">'+esc(yr)+'</span>':"")+'</span><span class="mt">'+esc(it.title)+'</span>'+
    '<span class="mm">'+esc(it.type==="series"?"TV Series":"Movie")+(yr?" \u2022 "+esc(yr):"")+'</span></a>';
}
function railHtml(title, items, moreHref){
  if(!items || !items.length) return "";
  return '<section class="row"><div class="rh"><h2>'+esc(title)+'</h2>'+(moreHref?'<a href="'+esc(moreHref)+'">More \u203a</a>':"")+'</div>'+
    '<div class="mgrid mrail">'+items.map(cardHtml).join("")+'</div></section>';
}
function tabsHtml(active){
  const t = (id,label,href)=>'<a class="bx-fpill'+(id===active?" on":"")+'" href="'+href+'">'+label+'</a>';
  return '<div class="bx-pills sn-tabs">'+t("home","Home","#/sine/")+t("movies","Movies","#/sine/movies")+t("series","TV Series","#/sine/series")+'</div>';
}
function searchBarHtml(q){
  return '<form class="sn-search" id="snSearch"><input id="snQ" type="search" placeholder="Search movies & TV shows\u2026" autocomplete="off" value="'+esc(q||"")+'"><button type="submit">\u2315</button></form>';
}
function heroHtml(h){
  if(!h) return "";
  const logo = (h.images&&h.images.logo) ? '<img class="sn-hero-logo" src="'+esc(h.images.logo)+'" alt="">' : '<h1>'+esc(h.title)+'</h1>';
  const bd = h.images&&h.images.backdrop ? "background-image:url('"+esc(h.images.backdrop)+"')" : "";
  return '<section class="sn-hero" style="'+bd+'"><div class="sn-hero-sh"></div><div class="sn-hero-tx">'+
    '<span class="sn-kicker">'+esc(h.type==="series"?"TV Series":"Movie")+(h.date?" \u2022 "+esc(yearOf(h.date)):"")+'</span>'+logo+
    (h.description?'<p>'+esc(h.description.slice(0,220))+'</p>':"")+
    '<div class="sn-hero-btns"><a class="sn-watch" href="#/sine/watch/'+h.type+'/'+h.id+'">\u25b6 Watch now</a>'+
    '<a class="sn-info" href="#/sine/watch/'+h.type+'/'+h.id+'">Details</a></div></div></section>';
}
function errHtml(msg){
  return '<div class="bx-err"><h2>Failed to load</h2><p>'+esc(msg||"Please check your connection and try again.")+'</p><p class="mut"><button class="src-btn" id="snRetry">Retry</button></p></div>';
}

// ---------- views ----------
let tok = 0;
async function showHome(kind){
  const t = ++tok;
  viewEl().innerHTML = adsTop()+(window.ESM_cinemaBar?window.ESM_cinemaBar("sine"):"")+'<nav class="bc"><a href="#/">Home</a><b>/</b><span>SineCenter</span></nav>'+
    tabsHtml(kind||"home")+searchBarHtml("")+'<div id="snBody"><div class="bx-load"><div class="bx-spin"></div><p>Loading SineCenter\u2026</p></div></div>';
  activateAds(); wireSearch("");
  try{
    const ep = kind==="movies" ? "/movie" : kind==="series" ? "/series" : "/browse";
    const j = await mpJson(ep);
    if(t!==tok) return;
    if(!j.success) throw new Error("bad api");
    const d = j.data;
    const recent = viewedRead();
    viewEl().querySelector("#snBody").innerHTML =
      heroHtml(d.hero) +
      (recent.length && !kind ? railHtml("Recently Viewed", recent) : "") +
      (d.collections||[]).map(c=>railHtml(c.title, c.items)).join("");
  }catch(e){ if(t===tok) viewEl().querySelector("#snBody").innerHTML = errHtml(); wireRetry(()=>showHome(kind)); }
}
function wireRetry(fn){ const b = document.getElementById("snRetry"); if(b) b.onclick = fn; }
function wireSearch(initial){
  const f = document.getElementById("snSearch"); if(!f) return;
  const inp = document.getElementById("snQ");
  let tm = 0;
  f.addEventListener("submit", e=>{ e.preventDefault(); goSearch(inp.value.trim()); });
  inp.addEventListener("input", ()=>{ clearTimeout(tm); tm = setTimeout(()=>{ if(inp.value.trim().length>1) goSearch(inp.value.trim()); }, 600); });
}
function goSearch(q){ if(q) location.hash = "#/sine/search?q="+encodeURIComponent(q); }
async function showSearch(q){
  const t = ++tok;
  viewEl().innerHTML = adsTop()+(window.ESM_cinemaBar?window.ESM_cinemaBar("sine"):"")+'<nav class="bc"><a href="#/">Home</a><b>/</b><a href="#/sine/">SineCenter</a><b>/</b><span>Search</span></nav>'+
    tabsHtml("")+searchBarHtml(q)+'<div id="snBody"><div class="bx-load"><div class="bx-spin"></div><p>Searching \u201c'+esc(q)+'\u201d\u2026</p></div></div>';
  activateAds(); wireSearch(q);
  try{
    const j = await mpJson("/search?q="+encodeURIComponent(q));
    if(t!==tok) return;
    const items = (j.success && j.data) || [];
    viewEl().querySelector("#snBody").innerHTML = items.length
      ? '<section class="row"><div class="rh"><h2>Results for \u201c'+esc(q)+'\u201d ('+items.length+')</h2></div><div class="mgrid">'+items.map(cardHtml).join("")+'</div></section>'
      : '<div class="bx-err"><h2>No results</h2><p>Try another title.</p></div>';
  }catch(e){ if(t===tok) viewEl().querySelector("#snBody").innerHTML = errHtml(); wireRetry(()=>showSearch(q)); }
}
async function showGenre(type, gid){
  const t = ++tok;
  viewEl().innerHTML = adsTop()+(window.ESM_cinemaBar?window.ESM_cinemaBar("sine"):"")+'<nav class="bc"><a href="#/">Home</a><b>/</b><a href="#/sine/">SineCenter</a><b>/</b><span>Genre</span></nav>'+
    tabsHtml(type==="series"?"series":"movies")+'<div id="snBody"><div class="bx-load"><div class="bx-spin"></div><p>Loading\u2026</p></div></div>';
  activateAds();
  try{
    const j = await mpJson("/genre/"+type+"/"+gid);
    if(t!==tok) return;
    if(!j.success) throw new Error("bad api");
    viewEl().querySelector("#snBody").innerHTML =
      '<section class="row"><div class="rh"><h2>'+esc(j.data.title)+'</h2></div><div class="mgrid">'+(j.data.items||[]).map(cardHtml).join("")+'</div></section>';
  }catch(e){ if(t===tok) viewEl().querySelector("#snBody").innerHTML = errHtml(); wireRetry(()=>showGenre(type,gid)); }
}

// ---------- watch ----------
function qsParse(qs){
  const o = {};
  (qs||"").replace(/^\?/,"").split("&").forEach(p=>{ const i = p.indexOf("="); if(i>0) o[decodeURIComponent(p.slice(0,i))] = decodeURIComponent(p.slice(i+1)); });
  return o;
}
async function showWatch(type, id, qs){
  const t = ++tok;
  const qp = qsParse(qs);
  viewEl().innerHTML = adsTop()+(window.ESM_cinemaBar?window.ESM_cinemaBar("sine"):"")+'<nav class="bc"><a href="#/">Home</a><b>/</b><a href="#/sine/">SineCenter</a><b>/</b><span>Loading\u2026</span></nav>'+
    '<div class="bx-load"><div class="bx-spin"></div><p>Loading\u2026</p></div>';
  activateAds();
  try{
    const j = await mpJson("/"+type+"/"+id);
    if(t!==tok) return;
    if(!j.success) throw new Error("bad api");
    const d = j.data;
    viewedPush({id:Number(id), title:d.title, poster:(d.images&&d.images.poster)||"", type:type});
    renderWatch(d, type, id, qp, t);
  }catch(e){ if(t===tok){ viewEl().innerHTML = adsTop()+(window.ESM_cinemaBar?window.ESM_cinemaBar("sine"):"")+errHtml(); activateAds(); wireRetry(()=>showWatch(type,id,qs)); } }
}
async function renderWatch(d, type, id, qp, t){
  const isSeries = type === "series";
  const poster = (d.images&&d.images.poster)||"";
  const backdrop = (d.images&&d.images.backdrop)||poster;
  const rating = d.rating!=null ? (Math.round(d.rating/10*10)/10).toFixed(1) : "";
  let seasons = d.seasons||0, eps = [], s = 0, e = 0;
  if(isSeries){
    const cw = cwGet(type,id);
    s = parseInt(qp.s||(cw&&cw.s)||"1",10)||1; e = parseInt(qp.e||(cw&&cw.e)||"1",10)||1;
    if(seasons<1) seasons = 1;
    try{
      const ej = await mpJson("/episodes/"+id+"?s="+s);
      if(t!==tok) return;
      if(ej.success) eps = ej.data||[];
    }catch(err){}
    if(s>seasons) s = seasons;
    if(eps.length && e>eps.length) e = eps.length;
  }
  const genres = (d.genres||[]).map(g=>'<a class="bx-fpill" href="#/sine/genre/'+type+'/'+g.id+'">'+esc(g.name)+'</a>').join("");
  const metaBits = [d.date?yearOf(d.date):"", rating?("\u2605 "+rating):"", d.runtime?(Math.floor(d.runtime/60)+"h "+(d.runtime%60)+"m"):"", isSeries?(seasons+" Season"+(seasons>1?"s":"")):""].filter(Boolean);
  const server = pickStart(type, id, getServer());
  const src = isSeries ? embTV(server, serverUrl(server), id, s, e, poster, type) : embMovie(server, serverUrl(server), id, poster);
  const dlUrl = "https://mediatv.trendingpie.com" + (isSeries ? "?id="+id+"&s="+s+"&e="+e : "?id="+id);
  if(isSeries) cwSet(type,id,s,e);

  const seasonPills = isSeries ? '<div class="bx-pills sn-seasons">'+Array.from({length:seasons},(_,i)=>{
    return '<button class="bx-fpill'+((i+1)===s?" on":"")+'" data-sn-season="'+(i+1)+'">S'+(i+1)+'</button>';
  }).join("")+'</div>' : "";
  const epGrid = isSeries ? '<div class="ep-grid" id="snEps">'+eps.map(ep=>{
    return '<a class="mcard'+(ep.number===e?" sn-cur":"")+'" href="#/sine/watch/'+type+'/'+id+'?s='+s+'&e='+ep.number+'">'+
      '<span class="ep-thumb">'+(ep.image?'<img src="'+esc(ep.image)+'" alt="" loading="lazy">':"")+
      '<span class="b-se">E'+ep.number+'</span></span><span class="mt">'+esc(ep.number+". "+(ep.title||"Episode "+ep.number))+'</span></a>';
  }).join("")+'</div>' : "";
  const epNav = (isSeries && eps.length) ?
    '<div class="sn-epnav"><a class="tv-epbtn" href="#/sine/watch/'+type+'/'+id+'?s='+s+'&e='+Math.max(1,e-1)+'">\u2039 Prev</a>'+
    '<span class="mut">S'+s+' E'+e+'</span>'+
    '<a class="tv-epbtn tv-epnext" href="#/sine/watch/'+type+'/'+id+'?s='+s+'&e='+(e+1)+'">Next \u203a</a></div>' : "";

  viewEl().innerHTML = adsTop()+(window.ESM_cinemaBar?window.ESM_cinemaBar("sine"):"")+
    '<nav class="bc"><a href="#/">Home</a><b>/</b><a href="#/sine/">SineCenter</a><b>/</b><a href="#/sine/'+(isSeries?"series":"movies")+'">'+(isSeries?"TV Series":"Movies")+'</a><b>/</b><span>'+esc(d.title)+'</span></nav>'+
    '<section class="mplay"><div class="bx-theater"><div class="bx-theater-main">'+
    '<div class="player" id="snStage"><iframe src="'+esc(src)+'" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen referrerpolicy="no-referrer-when-downgrade" title="'+esc(d.title)+'"></iframe></div>'+
    '<div class="sn-bar"><button class="src-btn" id="snPrev" title="Previous server">\u2039</button>'+
    '<select class="sn-select" id="snServer" aria-label="Server">'+SERVERS.map(x=>'<option value="'+esc(x[0])+'"'+(x[0]===server?" selected":"")+'>'+esc(x[0])+'</option>').join("")+'</select>'+
    '<button class="src-btn" id="snNext" title="Next server">\u203a</button>'+
    '<button class="src-btn" id="snAuto" title="Auto-find a working server">AUTO</button>'+
    '<a class="src-btn" href="'+esc(dlUrl)+'" target="_blank" rel="noopener" title="Download">\u2b73</a></div>'+
    '<div id="snAutoBox" hidden></div>'+
    '<div class="bx-note"><p class="mut">Server <b id="snSrvName">'+esc(server)+'</b> \u2022 Azute is the default. Tap AUTO to auto-test servers until one plays, or \u203a for the next one.</p></div>'+
    '</div></div></section>'+
    adsPlayer()+
    '<section class="sn-head" style="background-image:url(\''+esc(backdrop)+'\')"><div class="sn-head-sh"></div>'+
    '<div class="sn-head-in"><img class="sn-poster" src="'+esc(poster)+'" alt="">'+
    '<div><h1>'+esc(d.title)+'</h1><p class="mut">'+esc(metaBits.join(" \u2022 "))+'</p>'+
    (d.tagline?'<p class="sn-tag">\u201c'+esc(d.tagline)+'\u201d</p>':"")+'</div></div></section>'+
    (d.description?'<section class="bx-about"><div class="bx-about-main"><p class="synopsis">'+esc(d.description)+'</p>'+(genres?'<div class="bx-pills sn-genres">'+genres+'</div>':"")+'</div></section>':"")+
    seasonPills + epGrid + epNav +
    '<div id="snSug"></div>';
  activateAds();

  const nIdx = () => { const v = document.getElementById("snServer").value; const i = NEXT_ORDER.indexOf(v); return i<0?0:i; };
  function stepTo(dir){ // manual step: departed server = failed here, remember it
    autoEnd();
    const cur = document.getElementById("snServer").value;
    badMark(type, id, cur);
    const n = NEXT_ORDER[(nIdx()+dir+NEXT_ORDER.length)%NEXT_ORDER.length];
    applySrv(n); document.getElementById("snServer").value = getServer();
  }
  document.getElementById("snServer").onchange = ev => { autoEnd(); badUnmark(type,id,ev.target.value); applySrv(ev.target.value); };
  document.getElementById("snPrev").onclick = ()=>stepTo(-1);
  document.getElementById("snNext").onclick = ()=>stepTo(1);
  const applySrv = name => {
    setServer(name);
    document.getElementById("snSrvName").textContent = name;
    const base = serverUrl(name);
    document.querySelector("#snStage iframe").src = isSeries ? embTV(name,base,id,s,e,poster,type) : embMovie(name,base,id,poster);
  };
  // AUTO-test: cycle servers until the user confirms one plays
  let autoTimer = 0, autoOrder = [];
  const autoPos = { i: 0 };
  const autoBox = document.getElementById("snAutoBox"), autoBtn = document.getElementById("snAuto");
  function autoEnd(msg){
    clearTimeout(autoTimer); autoTimer = 0; autoOrder = []; autoPos.i = 0;
    autoBtn.textContent = "AUTO"; autoBtn.classList.remove("on");
    if(msg){ autoBox.innerHTML = '<p class="mut">'+esc(msg)+'</p>'; autoBox.hidden = false; }
    else autoBox.hidden = true;
  }
  function autoShow(){
    const name = autoOrder[autoPos.i];
    document.getElementById("snServer").value = name;
    document.getElementById("snSrvName").textContent = name;
    const base = serverUrl(name);
    document.querySelector("#snStage iframe").src = isSeries ? embTV(name,base,id,s,e,poster,type) : embMovie(name,base,id,poster);
    autoBox.innerHTML = '<div class="sn-auto"><p class="mut">AUTO-TESTING <b>'+esc(name)+'</b> ('+(autoPos.i+1)+'/'+autoOrder.length+'): if the video plays here, tap STOP. Otherwise wait or tap SKIP.</p>'+
      '<div class="sn-auto-btns"><button class="src-btn" id="snAutoStop">STOP \u2013 keep this one</button><button class="src-btn" id="snAutoSkip">SKIP \u203a</button></div></div>';
    autoBox.hidden = false;
    document.getElementById("snAutoStop").onclick = ()=>{
      const keep = autoOrder[autoPos.i]; autoEnd();
      badUnmark(type, id, keep);
      setServer(keep);
      document.getElementById("snSrvName").textContent = keep;
      autoBox.innerHTML = '<p class="mut">Locked to server <b>'+esc(keep)+'</b>. Enjoy watching!</p>'; autoBox.hidden = false;
    };
    document.getElementById("snAutoSkip").onclick = ()=>{ clearTimeout(autoTimer); autoStep(); };
    clearTimeout(autoTimer);
    autoTimer = setTimeout(autoStep, 12000);
  }
  function autoStep(){
    badMark(type, id, autoOrder[autoPos.i]); // left without STOP = not confirmed here
    autoPos.i++;
    if(autoPos.i >= autoOrder.length){ autoEnd("Tried every server \u2014 none confirmed. Pick one manually with \u2039 \u203a."); return; }
    autoShow();
  }
  autoBtn.onclick = ()=>{
    if(autoOrder.length){ autoEnd(); return; } // tap AUTO again = cancel
    const cur = nIdx();
    autoOrder = []; for(let k=0;k<NEXT_ORDER.length;k++) autoOrder.push(NEXT_ORDER[(cur+k)%NEXT_ORDER.length]);
    autoPos.i = 0; autoBtn.textContent = "STOP AUTO"; autoBtn.classList.add("on");
    autoShow();
  };
  viewEl().querySelectorAll("[data-sn-season]").forEach(b=>{ b.onclick = ()=>{ location.hash = "#/sine/watch/"+type+"/"+id+"?s="+b.getAttribute("data-sn-season")+"&e=1"; }; });

  // suggested
  if(d.suggested && d.suggested.length){
    document.getElementById("snSug").innerHTML = railHtml("You may also like", d.suggested);
  }
}

// ---------- router entry (called from app.js) ----------
function route(path, qs){
  window.scrollTo({top:0});
  if(path==="/sine" || path==="/sine/") return showHome(), true;
  if(path==="/sine/movies") return showHome("movies"), true;
  if(path==="/sine/series") return showHome("series"), true;
  if(path==="/sine/search") return showSearch(qsParse(qs).q||""), true;
  let m = path.match(/^\/sine\/watch\/(movie|series)\/(\d+)$/);
  if(m) return showWatch(m[1], m[2], qs), true;
  m = path.match(/^\/sine\/genre\/(movie|series)\/(\d+)$/);
  if(m) return showGenre(m[1], m[2]), true;
  return showHome(), true;
}
// bottom-nav Search: focus the SineCenter search box (go home first if needed)
document.addEventListener("click", e=>{
  const b = e.target && e.target.closest ? e.target.closest("#snNavSearch") : null;
  if(!b) return;
  e.preventDefault();
  const focusQ = ()=>{
    const q = document.getElementById("snQ");
    if(q){ try{ q.scrollIntoView({block:"center"}); q.focus({preventScroll:true}); }catch(err){ q.focus(); } return true; }
    return false;
  };
  if(focusQ()) return;
  location.hash = "#/sine/";
  let n = 0;
  const tm = setInterval(()=>{ if(focusQ() || ++n > 20) clearInterval(tm); }, 300);
});
window.ESM_Sine = { route:route };
})();
