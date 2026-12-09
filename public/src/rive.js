/* Rive — in-app rivestream.app-style clone (movies + TV + anime).
   Catalog: https://db.wecollege.net (keyless TMDB-compatible JSON, CORS-open).
   Playback: multi-server embeds (Azute + Vidsrc HD proven, Rive-style extras
   as fallback), per-video bad-server memory, ‹ › cycling, continue S/E.
   Download: mediatv.trendingpie.com (same as SineCenter). */
(() => {
const DB = "https://db.wecollege.net/3";
const IMG = "https://image.tmdb.org/t/p/";
const viewEl = () => document.getElementById("bxView");
const esc = s => String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const img = (p, size) => p ? IMG + (size || "w342") + p : "";
const yearOf = d => (d || "").slice(0, 4);
const LS_SRV = "esm_rive_srv", LS_LIST = "esm_rive_list", LS_BAD = "esm_rive_bad", LS_CW = "esm_rive_cw";

// ---------- Rive-style embed servers (proven first, extras as fallback) ----------
const SERVERS = [
  ["Vidsrc HD", "movie", "tv"],
  ["Azute", "movie", "tv"],
  ["VidLink", "movie", "tv"],
  ["Vidsrc CC", "movie", "tv"],
  ["Vidsrc SU", "movie", "tv"],
  ["Smashy", "movie", "tv"],
  ["VidJoy", "movie", "tv"],
  ["111Movies", "movie", "tv"]
];
function embUrl(srv, type, id, s, e){
  const M = type === "movie";
  if(srv === "Azute") return M ? "https://vidrock.to/movie/"+id : "https://vidrock.to/tv/"+id+"/"+s+"/"+e;
  if(srv === "Vidsrc HD") return M ? "https://braflix.dev/embed/movie/"+id : "https://braflix.dev/embed/tv/"+id+"/"+s+"/"+e;
  if(srv === "VidLink") return M ? "https://vidlink.pro/movie/"+id : "https://vidlink.pro/tv/"+id+"/"+s+"/"+e;
  if(srv === "Vidsrc CC") return M ? "https://vidsrc.cc/v2/embed/movie/"+id : "https://vidsrc.cc/v2/embed/tv/"+id+"/"+s+"/"+e;
  if(srv === "Vidsrc SU") return M ? "https://vidsrc.su/embed/movie/"+id : "https://vidsrc.su/embed/tv/"+id+"/"+s+"/"+e;
  if(srv === "Smashy") return M ? "https://embed.smashystream.com/playere.php?tmdb="+id : "https://embed.smashystream.com/playere.php?tmdb="+id+"&sea="+s+"&epi="+e;
  if(srv === "VidJoy") return M ? "https://vidjoy.pro/embed/movie/"+id : "https://vidjoy.pro/embed/tv/"+id+"/"+s+"/"+e;
  return M ? "https://111movies.net/movie/"+id : "https://111movies.net/tv/"+id+"/"+s+"/"+e;
}
const NEXT_ORDER = SERVERS.map(x => x[0]);
function getServer(){ try{ const s = localStorage.getItem(LS_SRV); if(s && NEXT_ORDER.indexOf(s) >= 0) return s; }catch(e){} return "Vidsrc HD"; }
function setServer(n){ try{ localStorage.setItem(LS_SRV, n); }catch(e){} }
function badRead(){ try{ return JSON.parse(localStorage.getItem(LS_BAD) || "{}"); }catch(e){ return {}; } }
function badList(type,id){ return badRead()[type+":"+id] || []; }
function badMark(type,id,name){ try{ const b = badRead(); const k = type+":"+id; const l = b[k] || []; if(l.indexOf(name) < 0) l.push(name); b[k] = l.slice(-10); localStorage.setItem(LS_BAD, JSON.stringify(b)); }catch(e){} }
function badUnmark(type,id,name){ try{ const b = badRead(); const k = type+":"+id; if(!b[k]) return; b[k] = b[k].filter(x => x !== name); localStorage.setItem(LS_BAD, JSON.stringify(b)); }catch(e){} }
function pickStart(type,id,preferred){
  const bad = badList(type, id);
  if(bad.indexOf(preferred) < 0) return preferred;
  for(let i = 0; i < NEXT_ORDER.length; i++){ if(bad.indexOf(NEXT_ORDER[i]) < 0) return NEXT_ORDER[i]; }
  return preferred;
}
// my list
function listRead(){ try{ const a = JSON.parse(localStorage.getItem(LS_LIST) || "[]"); return Array.isArray(a) ? a : []; }catch(e){ return []; } }
function listHas(type,id){ return listRead().some(x => x.type === type && String(x.id) === String(id)); }
function listToggle(it){ try{ let l = listRead(); if(l.some(x => x.type === it.type && String(x.id) === String(it.id))) l = l.filter(x => !(x.type === it.type && String(x.id) === String(it.id))); else { l.unshift(it); l = l.slice(0, 100); } localStorage.setItem(LS_LIST, JSON.stringify(l)); return true; }catch(e){ return false; } }
// continue watching (series S/E)
function cwGet(type,id){ try{ return JSON.parse(localStorage.getItem(LS_CW) || "{}")[type+":"+id]; }catch(e){ return null; } }
function cwSet(type,id,s,e){ try{ const a = JSON.parse(localStorage.getItem(LS_CW) || "{}"); a[type+":"+id] = { s:s, e:e }; localStorage.setItem(LS_CW, JSON.stringify(a)); }catch(e){} }

// ---------- diag ----------
window.__rvDiag = [];
function diagPush(s){ try{ window.__rvDiag.push(s); window.__rvDiag = window.__rvDiag.slice(-12); }catch(e){} }
function diagErr(where, e){
  try{
    const m = (e && (e.message || e)) ? String(e.message || e).slice(0, 120) : "unknown";
    let st = "";
    if(e && e.stack){
      const lines = String(e.stack).split("\n").slice(0, 4).join(" ").replace(/https?:\/\/[^\s)]+/g, m2=>{ const mt = m2.match(/:(\d+:\d+)\)?$/); return mt ? "[@" + mt[1] + "]" : ""; }).replace(/\s+/g, " ");
      st = " |" + lines.slice(0, 200);
    }
    diagPush(where + ":" + m + st);
  }catch(err){}
}
if(!window.__rvErrHook){
  window.__rvErrHook = true;
  window.addEventListener("error", e=>{ try{ diagPush("win:" + String((e && (e.message || (e.error && e.error.message))) || "err").slice(0, 100)); }catch(err){} });
  window.addEventListener("unhandledrejection", e=>{ try{ const r = e && e.reason; diagPush("promise:" + String((r && (r.message || r)) || "err").slice(0, 120)); }catch(err){} });
}

// ---------- fetch chain: direct -> same-origin /proxy -> public CORS proxies -> superFetch ----------
function fetchTO(url, ms, opts){
  const c = (typeof AbortController !== "undefined") ? new AbortController() : null;
  const t = c ? setTimeout(()=>{ try{ c.abort(); }catch(e){} }, ms) : 0;
  const pr = fetch(url, Object.assign({}, opts || {}, c ? { signal: c.signal } : {}));
  return pr.then(r=>{ if(t) clearTimeout(t); return r; }, e=>{ if(t) clearTimeout(t); throw e; });
}
function proxyUrl(u){ return "/proxy?url=" + encodeURIComponent(u); }
function corsUrls(u){
  const e = encodeURIComponent(u);
  return ["https://corsproxy.io/?url=" + e, "https://api.allorigins.win/raw?url=" + e];
}
async function tryJson(name, u, ms){
  try{
    const r = await fetchTO(u, ms || 9000);
    if(r.ok){ diagPush(name + ":ok"); return await r.json(); }
    diagPush(name + ":" + r.status); return null;
  }catch(e){ diagPush(name + ":fail"); return null; }
}
async function rvJson(path){
  const url = DB + path;
  let j = await tryJson("direct", url);
  if(j) return j;
  j = await tryJson("proxy", proxyUrl(url));
  if(j) return j;
  const cs = corsUrls(url);
  for(let i = 0; i < cs.length; i++){ j = await tryJson("cors" + (i+1), cs[i]); if(j) return j; }
  try{ const s = await root.superFetch(url); j = JSON.parse(await s.text()); diagPush("super:ok"); return j; }catch(e){ diagPush("super:fail"); }
  throw new Error("Rive load failed");
}

// ---------- shared bits ----------
function rvHead(active){
  const t = (id, label, href) => '<a class="' + (id === active ? "on" : "") + '" href="' + href + '">' + label + '</a>';
  return '<div class="rv-hd"><a class="rv-brand" href="#/rive/"><span class="rv-mark">R</span><b>Rive</b></a>' +
    '<nav class="rv-hnav">' + t("home", "Home", "#/rive/") + t("movies", "Movies", "#/rive/movies") + t("series", "TV Shows", "#/rive/series") + t("anime", "Anime", "#/rive/anime") + t("list", "My List", "#/rive/list") + '</nav>' +
    '<a class="rv-hsearch" href="#/rive/search" aria-label="Search"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg></a></div>';
}
function rvFoot(){
  return '<footer class="rv-foot"><p>Rive does not host any files. Titles are indexed from public sources \u2014 media stays on third-party platforms.</p><p class="rv-fsub">If a server fails, tap \u2039 / \u203a to try the next one.</p></footer>';
}
function errHtml(msg){
  let dg = "";
  try{ dg = (window.__rvDiag || []).join(" "); }catch(e){}
  return '<div class="rv-err"><h2>Something went wrong</h2><p>' + esc(msg || "Refresh the page or try again.") + '</p>' +
  (dg ? '<p class="rv-diag">diag: ' + esc(dg) + '</p>' : "") + '<p><button class="rv-btn" id="rvRetry">Retry</button></p></div>';
}
function wireRetry(fn){ const b = document.getElementById("rvRetry"); if(b) b.onclick = fn; }
function normItem(m, type){
  return { type: type, id: m.id, title: m.title || m.name || "Untitled",
    poster: img(m.poster_path, "w342"), backdrop: img(m.backdrop_path, "w780"), backdropLg: img(m.backdrop_path, "w1280"),
    date: m.release_date || m.first_air_date || "", rating: m.vote_average || 0,
    overview: m.overview || "", gids: m.genre_ids || [] };
}
function cardHtml(it){
  return '<a class="rv-card" href="#/rive/' + it.type + '/' + it.id + '"><span class="rv-post"><img src="' + esc(it.poster || "") + '" alt="' + esc(it.title) + '" loading="lazy"></span>' +
    '<span class="rv-ct">' + esc(it.title) + '</span>' +
    '<span class="rv-cm">' + (it.rating ? '\u2605 ' + Number(it.rating).toFixed(1) + ' \u00b7 ' : "") + esc(yearOf(it.date)) + '</span></a>';
}
function railHtml(title, items){
  if(!items || !items.length) return "";
  return '<section class="rv-sec"><div class="rv-sechd"><h2>' + esc(title) + '</h2></div>' +
    '<div class="rv-railwrap"><div class="rv-rail">' + items.map(cardHtml).join("") + '</div></div></section>';
}

// ---------- hero carousel ----------
let heroTimer = 0;
function heroStop(){ if(heroTimer){ clearInterval(heroTimer); heroTimer = 0; } }
function heroHtml(slides){
  if(!slides.length) return "";
  const one = (s, i) => '<div class="rv-slide' + (i === 0 ? " on" : "") + '" data-rv-slide="' + i + '">' +
    (s.backdropLg ? '<img class="rv-bd" src="' + esc(s.backdropLg) + '" alt="">' : "") +
    '<div class="rv-vig"></div>' +
    '<div class="rv-heroin"><h1>' + esc(s.title) + '</h1>' +
    '<div class="rv-facts"><span class="rv-match">' + (s.rating ? Math.round(Number(s.rating) * 10) + "% Match" : "New") + '</span><span>' + esc(yearOf(s.date)) + '</span><span>' + (s.type === "series" ? "TV Series" : "Movie") + '</span><span class="rv-hd">HD</span></div>' +
    (s.overview ? '<p class="rv-ov">' + esc(s.overview.slice(0, 180)) + '</p>' : "") +
    '<div class="rv-cta"><a class="rv-btn" href="#/rive/watch/' + s.type + '/' + s.id + '"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M7 4.87v14.26c0 .8.87 1.28 1.54.85l11.2-7.13a1 1 0 0 0 0-1.7L8.54 4.02C7.87 3.6 7 4.07 7 4.87Z"></path></svg><span>Play</span></a>' +
    '<a class="rv-btn rv-btndim" href="#/rive/' + s.type + '/' + s.id + '"><span>More Info</span></a></div></div></div>';
  return '<section class="rv-hero" id="rvHero">' + slides.map(one).join("") +
    '<div class="rv-dots">' + slides.map((s, i) => '<button aria-label="' + esc(s.title) + '" data-rv-dot="' + i + '" class="' + (i === 0 ? "on" : "") + '"></button>').join("") + '</div></section>';
}
function wireHero(t){
  heroStop();
  const root = document.getElementById("rvHero"); if(!root) return;
  const slides = [...root.querySelectorAll("[data-rv-slide]")];
  const dots = [...root.querySelectorAll("[data-rv-dot]")];
  if(slides.length < 2) return;
  let cur = 0;
  const show = i => {
    cur = (i + slides.length) % slides.length;
    slides.forEach((s, k) => s.classList.toggle("on", k === cur));
    dots.forEach((d, k) => d.classList.toggle("on", k === cur));
  };
  dots.forEach(d => { d.onclick = () => show(Number(d.getAttribute("data-rv-dot"))); });
  heroTimer = setInterval(()=>{ if(t !== tok){ heroStop(); return; } show(cur + 1); }, 8000);
}

// ---------- views ----------
let tok = 0;
function killHero(){ heroStop(); }
function shellOpen(active){
  return '<div class="rv">' + rvHead(active);
}

// ----- home -----
async function showHome(){
  const t = ++tok;
  killHero();
  stopWatch();
  viewEl().innerHTML = shellOpen("home") + '<div id="rvBody"><div class="rv-load"><div class="rv-spin"></div><p>Loading\u2026</p></div></div>' + rvFoot() + '</div>';
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  try{
    const [tr, tvm, topm, toptv] = await Promise.all([
      rvJson("/trending/all/day?language=en&page=1"),
      rvJson("/trending/tv/day?language=en&page=1"),
      rvJson("/movie/top_rated?language=en&region=US&page=1"),
      rvJson("/tv/top_rated?language=en&page=1")
    ]);
    if(t !== tok) return;
    const all = (tr.results || []).filter(m => m.backdrop_path);
    const hero = all.slice(0, 5).map(m => normItem(m, m.media_type === "tv" ? "series" : "movie"));
    const top10 = all.slice(0, 10).map(m => normItem(m, m.media_type === "tv" ? "series" : "movie"));
    const top10Html = top10.length ? '<section class="rv-sec"><div class="rv-sechd"><h2>Top 10 Today</h2></div><div class="rv-railwrap"><div class="rv-rail">' +
      top10.map((it, i) => '<a class="rv-top" href="#/rive/' + it.type + '/' + it.id + '"><span class="rv-rank">' + (i + 1) + '</span><span class="rv-post"><img src="' + esc(it.poster || "") + '" alt="' + esc(it.title) + '" loading="lazy"></span></a>').join("") +
      '</div></div></section>' : "";
    const b = viewEl().querySelector("#rvBody");
    if(!b) return;
    b.innerHTML = heroHtml(hero) + '<div class="rv-rows">' +
      top10Html +
      railHtml("Trending Movies", (tr.results || []).filter(m => m.media_type !== "tv").slice(0, 18).map(m => normItem(m, "movie"))) +
      railHtml("Trending TV Shows", (tvm.results || []).slice(0, 18).map(m => normItem(m, "series"))) +
      railHtml("Top Rated Movies", (topm.results || []).slice(0, 18).map(m => normItem(m, "movie"))) +
      railHtml("Top Rated TV Shows", (toptv.results || []).slice(0, 18).map(m => normItem(m, "series"))) +
      '</div>';
    wireHero(t);
  }catch(e){ if(t === tok){ diagErr("home", e); const b = viewEl().querySelector("#rvBody"); if(b) b.innerHTML = errHtml(); wireRetry(showHome); } }
}

// ----- browse (movies / series / anime) -----
async function showBrowse(kind){
  const t = ++tok;
  killHero();
  stopWatch();
  const isM = kind === "movies", isA = kind === "anime";
  const label = isM ? "Movies" : isA ? "Anime" : "TV Shows";
  const ty = isM ? "movie" : "series";
  viewEl().innerHTML = shellOpen(isM ? "movies" : isA ? "anime" : "series") + '<div class="rv-pageh"><h1>' + label + '</h1><span class="rv-secsub" id="rvBCrumb">Browse ' + label.toLowerCase() + '</span></div>' +
    '<div class="rv-genres" id="rvGenres"></div><div id="rvBody"><div class="rv-load"><div class="rv-spin"></div><p>Loading\u2026</p></div></div>' + rvFoot() + '</div>';
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  try{
    const gk = isM ? "movie" : "tv";
    const [gg, pop, top] = await Promise.all([
      rvJson("/genre/" + gk + "/list?language=en"),
      isA ? rvJson("/discover/tv?with_genres=16&with_original_language=ja&sort_by=popularity.desc&language=en&page=1")
          : rvJson("/" + (isM ? "movie" : "tv") + "/popular?language=en&region=US&page=1"),
      isA ? rvJson("/discover/tv?with_genres=16&sort_by=vote_average.desc&vote_count.gte=50&language=en&page=1")
          : rvJson("/" + (isM ? "movie" : "tv") + "/top_rated?language=en&region=US&page=1")
    ]);
    if(t !== tok) return;
    const genres = gg.genres || [];
    const gb = viewEl().querySelector("#rvGenres");
    if(gb) gb.innerHTML = '<button class="rv-chip on" data-g="">All</button>' + genres.slice(0, 14).map(g => '<button class="rv-chip" data-g="' + g.id + '">' + esc(g.name) + '</button>').join("");
    const paint = arr => {
      const b = viewEl().querySelector("#rvBody");
      if(b) b.innerHTML = '<div class="rv-grid">' + (arr || []).slice(0, 36).map(m => cardHtml(normItem(m, ty))).join("") + '</div>';
    };
    paint((pop.results || []));
    if(gb) gb.onclick = async e => {
      const c = e.target && e.target.closest ? e.target.closest("[data-g]") : null;
      if(!c) return;
      gb.querySelectorAll(".rv-chip").forEach(x => x.classList.toggle("on", x === c));
      const gid = c.getAttribute("data-g");
      const cr = viewEl().querySelector("#rvBCrumb");
      if(cr) cr.textContent = gid ? "Genre: " + c.textContent : "Browse " + label.toLowerCase();
      const b = viewEl().querySelector("#rvBody");
      if(b) b.innerHTML = '<div class="rv-load"><div class="rv-spin"></div><p>Loading\u2026</p></div>';
      try{
        const u = isA ? "/discover/tv?with_genres=16" + (gid && gid !== "16" ? "," + gid : "") + "&sort_by=popularity.desc&language=en&page=1"
          : "/discover/" + (isM ? "movie" : "tv") + "?" + (gid ? "with_genres=" + gid + "&" : "") + "sort_by=popularity.desc&language=en&region=US&page=1";
        const d = await rvJson(u);
        if(t !== tok) return;
        paint(d.results || []);
      }catch(err){ diagErr("genre", err); }
    };
    void top;
  }catch(e){ if(t === tok){ diagErr("browse", e); const b = viewEl().querySelector("#rvBody"); if(b) b.innerHTML = errHtml(); wireRetry(() => showBrowse(kind)); } }
}

// ----- search -----
async function showSearch(q){
  const t = ++tok;
  killHero();
  stopWatch();
  viewEl().innerHTML = shellOpen("") + '<div class="rv-pageh"><h1>Search</h1></div>' +
    '<div class="rv-srch"><input id="rvQ" type="search" placeholder="Movies, shows, anime\u2026" value="' + esc(q || "") + '" autocomplete="off"></div>' +
    '<div id="rvBody">' + (q ? '<div class="rv-load"><div class="rv-spin"></div><p>Searching\u2026</p></div>' : "") + '</div>' + rvFoot() + '</div>';
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  const inp = document.getElementById("rvQ");
  let deb = 0;
  if(inp) inp.oninput = () => { clearTimeout(deb); deb = setTimeout(() => run(inp.value.trim()), 400); };
  if(inp && q) inp.onfocus = () => {};
  async function run(query){
    const tt = ++tok;
    const b = viewEl().querySelector("#rvBody");
    if(!query){ if(b) b.innerHTML = ""; return; }
    if(b) b.innerHTML = '<div class="rv-load"><div class="rv-spin"></div><p>Searching\u2026</p></div>';
    try{
      const d = await rvJson("/search/multi?query=" + encodeURIComponent(query) + "&language=en&page=1&include_adult=false");
      if(tt !== tok) return;
      const items = (d.results || []).filter(m => (m.media_type === "movie" || m.media_type === "tv") && m.poster_path).slice(0, 30)
        .map(m => normItem(m, m.media_type === "tv" ? "series" : "movie"));
      if(b) b.innerHTML = items.length ? '<div class="rv-grid">' + items.map(cardHtml).join("") + '</div>' : '<div class="rv-err"><p>No results for \u201c' + esc(query) + '\u201d.</p></div>';
    }catch(e){ diagErr("search", e); }
  }
  if(q) run(q);
}

// ----- my list -----
function showList(){
  killHero();
  stopWatch();
  const l = listRead();
  viewEl().innerHTML = shellOpen("list") + '<div class="rv-pageh"><h1>My List</h1><span class="rv-secsub">' + l.length + ' saved</span></div>' +
    '<div id="rvBody">' + (l.length ? '<div class="rv-grid">' + l.map(cardHtml).join("") + '</div>' : '<div class="rv-err"><p>Nothing here yet \u2014 tap \u201c+ My List\u201d on any title.</p></div>') + '</div>' + rvFoot() + '</div>';
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
}

// ----- detail -----
async function showDetail(type, id){
  const t = ++tok;
  killHero();
  stopWatch();
  viewEl().innerHTML = shellOpen("") + '<div id="rvBody"><div class="rv-load"><div class="rv-spin"></div><p>Loading\u2026</p></div></div>' + rvFoot() + '</div>';
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  try{
    const M = type === "movie";
    const [d, cr, rec] = await Promise.all([
      rvJson("/" + (M ? "movie" : "tv") + "/" + id + "?language=en"),
      rvJson("/" + (M ? "movie" : "tv") + "/" + id + "/credits?language=en"),
      rvJson("/" + (M ? "movie" : "tv") + "/" + id + "/recommendations?language=en&page=1")
    ]);
    if(t !== tok) return;
    let seasons = null, eps = [];
    if(!M){
      seasons = (d.seasons || []).filter(s => s.season_number > 0);
      if(seasons.length){
        const s0 = await rvJson("/tv/" + id + "/season/" + seasons[0].season_number + "?language=en");
        eps = s0.episodes || [];
      }
    }
    const it = normItem(d, type);
    const cast = (cr.cast || []).slice(0, 12);
    const cw = !M && cwGet(type, id);
    const watchHref = "#/rive/watch/" + type + "/" + id + (!M && cw ? "?s=" + cw.s + "&e=" + cw.e : "");
    const inList = listHas(type, id);
    const b = viewEl().querySelector("#rvBody");
    if(!b) return;
    b.innerHTML =
      '<div class="rv-det">' + (it.backdropLg ? '<img class="rv-detbd" src="' + esc(it.backdropLg) + '" alt="">' : "") + '<div class="rv-detvig"></div>' +
      '<div class="rv-detmain"><img class="rv-detpost" src="' + esc(it.poster) + '" alt="' + esc(it.title) + '">' +
      '<div class="rv-detinfo"><h1>' + esc(it.title) + '</h1>' +
      '<p class="rv-detmeta">' + (it.rating ? '<span class="rv-match">' + Math.round(Number(it.rating) * 10) + '% Match</span>' : "") + '<span>' + esc(yearOf(it.date)) + '</span>' +
      (!M && d.number_of_seasons ? '<span>' + d.number_of_seasons + ' Season' + (d.number_of_seasons > 1 ? "s" : "") + '</span>' : "") + '<span class="rv-hd">HD</span></p>' +
      '<p class="rv-detgenres">' + esc(((d.genres || []).map(g => g.name).join(" \u00b7 ")) || (M ? "Movie" : "TV Series")) + '</p>' +
      '<div class="rv-detbtns"><a class="rv-btn" href="' + watchHref + '"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M7 4.87v14.26c0 .8.87 1.28 1.54.85l11.2-7.13a1 1 0 0 0 0-1.7L8.54 4.02C7.87 3.6 7 4.07 7 4.87Z"></path></svg><span>' + (!M && cw ? "Continue S" + cw.s + " E" + cw.e : "Watch Now") + '</span></a>' +
      '<a class="rv-btn rv-btndim" href="' + dlUrl(type, id) + '" target="_blank" rel="noopener"><span>Download</span></a>' +
      '<button class="rv-btn rv-btndim" id="rvListBtn"><span>' + (inList ? "\u2713 In My List" : "+ My List") + '</span></button></div>' +
      (it.overview ? '<p class="rv-ovfull">' + esc(it.overview) + '</p>' : "") + '</div></div></div>' +
      (!M && seasons && seasons.length ? '<section class="rv-sec"><div class="rv-sechd"><h2>Episodes</h2><span class="rv-secsub" id="rvEpCount">' + eps.length + ' episodes</span></div>' +
        '<div class="rv-seasons" id="rvSeasons">' + seasons.map((s, i) => '<button class="rv-seabtn' + (i === 0 ? " on" : "") + '" data-sea="' + s.season_number + '">' + esc(s.name || ("Season " + s.season_number)) + '</button>').join("") + '</div>' +
        '<div class="rv-eps" id="rvEps">' + eps.map(epHtml(type, id)).join("") + '</div></section>' : "") +
      (cast.length ? '<section class="rv-sec"><div class="rv-sechd"><h2>Cast</h2></div><div class="rv-railwrap"><div class="rv-rail">' +
        cast.map(c => '<span class="rv-cast">' + (c.profile_path ? '<img src="' + esc(img(c.profile_path, "w185")) + '" alt="' + esc(c.name) + '" loading="lazy">' : '<span class="rv-castno">?</span>') + '<b>' + esc(c.name) + '</b><small>' + esc(c.character || "") + '</small></span>').join("") +
        '</div></div></section>' : "") +
      railHtml("More Like This", (rec.results || []).slice(0, 12).map(m => normItem(m, type)));
    const lb = document.getElementById("rvListBtn");
    if(lb) lb.onclick = () => { listToggle(it); const inl = listHas(type, id); lb.querySelector("span").textContent = inl ? "\u2713 In My List" : "+ My List"; };
    const sea = document.getElementById("rvSeasons");
    if(sea) sea.onclick = async e => {
      const btn = e.target && e.target.closest ? e.target.closest("[data-sea]") : null;
      if(!btn) return;
      sea.querySelectorAll(".rv-seabtn").forEach(x => x.classList.toggle("on", x === btn));
      const sn = btn.getAttribute("data-sea");
      const box = document.getElementById("rvEps");
      if(box) box.innerHTML = '<div class="rv-load"><div class="rv-spin"></div><p>Loading\u2026</p></div>';
      try{
        const sd = await rvJson("/tv/" + id + "/season/" + sn + "?language=en");
        if(t !== tok) return;
        const list = sd.episodes || [];
        const ec = document.getElementById("rvEpCount");
        if(ec) ec.textContent = list.length + " episodes";
        if(box) box.innerHTML = list.map(epHtml(type, id)).join("");
      }catch(err){ diagErr("season", err); }
    };
  }catch(e){ if(t === tok){ diagErr("detail", e); const b = viewEl().querySelector("#rvBody"); if(b) b.innerHTML = errHtml(); wireRetry(() => showDetail(type, id)); } }
}
function epHtml(type, id){
  return ep => '<a class="rv-ep" href="#/rive/watch/' + type + '/' + id + '?s=' + ep.season_number + '&e=' + ep.episode_number + '">' +
    (ep.still_path ? '<img src="' + esc(img(ep.still_path, "w342")) + '" alt="" loading="lazy">' : '<span class="rv-epno">E' + ep.episode_number + '</span>') +
    '<span class="rv-eptx"><b>E' + ep.episode_number + ' \u00b7 ' + esc(ep.name || ("Episode " + ep.episode_number)) + '</b>' +
    (ep.overview ? '<small>' + esc(ep.overview.slice(0, 90)) + '</small>' : "") + '</span></a>';
}
function dlUrl(type, id){
  return "https://mediatv.trendingpie.com" + (type === "series" ? "?id=" + id + "&s=1&e=1" : "?id=" + id);
}

// ----- watch -----
function stopWatch(){
  try{ const f = document.getElementById("rvFrame"); if(f){ f.removeAttribute("src"); } }catch(e){}
}
async function showWatch(type, id, qs){
  const t = ++tok;
  killHero();
  stopWatch();
  const qp = {};
  (qs || "").replace(/^\?/, "").split("&").forEach(p => { const k = p.split("="); if(k[0]) qp[decodeURIComponent(k[0])] = decodeURIComponent(k[1] || ""); });
  const M = type === "movie";
  let s = M ? null : Math.max(1, parseInt(qp.s || "1", 10) || 1);
  let e = M ? null : Math.max(1, parseInt(qp.e || "1", 10) || 1);
  const cw = !M && cwGet(type, id);
  if(!M && !qp.s && !qp.e && cw){ s = cw.s; e = cw.e; }
  viewEl().innerHTML = shellOpen("") + '<div id="rvBody"><div class="rv-load"><div class="rv-spin"></div><p>Loading player\u2026</p></div></div>' + rvFoot() + '</div>';
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  const startName = pickStart(type, id, getServer());
  try{
    const d = await rvJson("/" + (M ? "movie" : "tv") + "/" + id + "?language=en");
    if(t !== tok) return;
    const it = normItem(d, type);
    let epList = [], seaList = [];
    if(!M){
      seaList = (d.seasons || []).filter(x => x.season_number > 0);
      if(seaList.length){
        const sn = seaList.some(x => x.season_number === s) ? s : seaList[0].season_number;
        s = sn;
        const sd = await rvJson("/tv/" + id + "/season/" + s + "?language=en");
        if(t !== tok) return;
        epList = sd.episodes || [];
        if(!epList.some(x => x.episode_number === e)) e = epList.length ? epList[0].episode_number : 1;
      }
    }
    renderWatch(it, seaList, epList, s, e, startName);
  }catch(err){ if(t === tok){ diagErr("watch", err); const b = viewEl().querySelector("#rvBody"); if(b) b.innerHTML = errHtml(); wireRetry(() => showWatch(type, id, qs)); } }

  function renderWatch(it, seaList, epList, s, e, startName){
    const b = viewEl().querySelector("#rvBody");
    if(!b) return;
    b.innerHTML = '<p class="rv-back"><a href="#/rive/' + type + '/' + id + '">\u2039 Back to details</a></p>' +
      '<div class="rv-stage"><iframe id="rvFrame" title="player" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen></iframe>' +
      '<div class="rv-stat" id="rvStat">Finding the best server\u2026</div></div>' +
      '<div class="rv-info"><img class="rv-infopost" src="' + esc(it.poster) + '" alt=""><div><h1>' + esc(it.title) + '</h1>' +
      '<p class="rv-meta">' + esc(yearOf(it.date)) + (!M ? ' \u00b7 S' + s + ' E' + e : "") + (it.rating ? ' \u00b7 \u2605 ' + Number(it.rating).toFixed(1) : "") + '</p></div></div>' +
      '<div class="rv-srvrow"><button class="rv-arrow" id="rvPrev" aria-label="Previous server">\u2039</button>' +
      '<div class="rv-srvs" id="rvSrvs">' + NEXT_ORDER.map(n => '<button class="rv-srv' + (n === startName ? " on" : "") + '" data-rv-srv="' + esc(n) + '">' + esc(n) + '</button>').join("") + '</div>' +
      '<button class="rv-arrow" id="rvNext" aria-label="Next server">\u203a</button></div>' +
      '<p class="rv-note">Server: <b id="rvSrvName">' + esc(startName) + '</b> \u00b7 If it fails, tap \u2039 / \u203a. <a href="' + dlUrl(type, id) + '" target="_blank" rel="noopener">Download</a></p>' +
      (!M && seaList.length ? '<div class="rv-seasons" id="rvWSeasons">' + seaList.map(x => '<button class="rv-seabtn' + (x.season_number === s ? " on" : "") + '" data-sea="' + x.season_number + '">' + esc(x.name || ("S" + x.season_number)) + '</button>').join("") + '</div>' +
      '<div class="rv-eps" id="rvWEps">' + epList.map(epHtmlW(type, id, e)).join("") + '</div>' +
      '<div class="rv-prevnext"><a class="rv-btn rv-btndim" id="rvPrevEp" href="#">\u2039 Prev Ep</a><a class="rv-btn rv-btndim" id="rvNextEp" href="#">Next Ep \u203a</a></div>' : "");
    let cur = startName;
    const stat = m => { const el = document.getElementById("rvStat"); if(el) el.textContent = m; };
    const frame = () => document.getElementById("rvFrame");
    function mark(on){ document.querySelectorAll("#rvSrvs .rv-srv").forEach(x => x.classList.toggle("on", x.getAttribute("data-rv-srv") === on)); const nm = document.getElementById("rvSrvName"); if(nm) nm.textContent = on; }
    async function play(name){
      cur = name; mark(name); setServer(name);
      stat("Finding the best server\u2026 (" + name + ")");
      const f = frame();
      if(f) f.src = embUrl(name, type, id, s, e);
      if(!M) cwSet(type, id, s, e);
      stat("");
      badUnmark(type, id, name);
    }
    document.getElementById("rvSrvs").onclick = ev => {
      const x = ev.target && ev.target.closest ? ev.target.closest("[data-rv-srv]") : null;
      if(x) play(x.getAttribute("data-rv-srv"));
    };
    const stepSrv = dir => {
      badMark(type, id, cur);
      let i = NEXT_ORDER.indexOf(cur);
      for(let k = 1; k <= NEXT_ORDER.length; k++){
        const n = NEXT_ORDER[(i + dir * k + NEXT_ORDER.length * 2) % NEXT_ORDER.length];
        if(badList(type, id).indexOf(n) < 0){ play(n); return; }
      }
      play(NEXT_ORDER[(i + dir + NEXT_ORDER.length) % NEXT_ORDER.length]);
    };
    document.getElementById("rvPrev").onclick = () => stepSrv(-1);
    document.getElementById("rvNext").onclick = () => stepSrv(1);
    // episode switching (stays on same watch view)
    function epGo(ns, ne){
      s = ns; e = ne;
      document.querySelectorAll("#rvWEps .rv-ep").forEach(x => x.classList.toggle("on", x.getAttribute("data-e") === s + ":" + e));
      const f = frame();
      if(f) f.src = embUrl(cur, type, id, s, e);
      cwSet(type, id, s, e);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    const wsea = document.getElementById("rvWSeasons");
    if(wsea) wsea.onclick = async ev => {
      const btn = ev.target && ev.target.closest ? ev.target.closest("[data-sea]") : null;
      if(!btn) return;
      wsea.querySelectorAll(".rv-seabtn").forEach(x => x.classList.toggle("on", x === btn));
      const sn = Number(btn.getAttribute("data-sea"));
      const box = document.getElementById("rvWEps");
      if(box) box.innerHTML = '<div class="rv-load"><div class="rv-spin"></div><p>Loading\u2026</p></div>';
      try{
        const sd = await rvJson("/tv/" + id + "/season/" + sn + "?language=en");
        if(t !== tok) return;
        epGo(sn, (sd.episodes[0] || {}).episode_number || 1);
        if(box) box.innerHTML = (sd.episodes || []).map(epHtmlW(type, id, e)).join("");
        wireEpBox();
      }catch(err){ diagErr("wseason", err); }
    };
    function wireEpBox(){
      const box = document.getElementById("rvWEps");
      if(box) box.onclick = ev => {
        const a = ev.target && ev.target.closest ? ev.target.closest("[data-e]") : null;
        if(!a) return;
        ev.preventDefault();
        const p = a.getAttribute("data-e").split(":");
        epGo(Number(p[0]), Number(p[1]));
      };
    }
    wireEpBox();
    const pe = document.getElementById("rvPrevEp"), ne = document.getElementById("rvNextEp");
    if(pe) pe.onclick = ev => { ev.preventDefault(); epGo(s, Math.max(1, e - 1)); };
    if(ne) ne.onclick = ev => { ev.preventDefault(); epGo(s, e + 1); };
    play(startName);
  }
}
function epHtmlW(type, id, curE){
  return ep => '<a class="rv-ep' + (ep.episode_number === curE ? " on" : "") + '" href="#/rive/watch/' + type + '/' + id + '?s=' + ep.season_number + '&e=' + ep.episode_number + '" data-e="' + ep.season_number + ':' + ep.episode_number + '">' +
    (ep.still_path ? '<img src="' + esc(img(ep.still_path, "w342")) + '" alt="" loading="lazy">' : '<span class="rv-epno">E' + ep.episode_number + '</span>') +
    '<span class="rv-eptx"><b>E' + ep.episode_number + ' \u00b7 ' + esc(ep.name || ("Episode " + ep.episode_number)) + '</b></span></a>';
}

// ---------- router entry ----------
function route(path, qs){
  window.scrollTo({ top: 0 });
  if(path === "/rive" || path === "/rive/") return showHome(), true;
  if(path === "/rive/movies") return showBrowse("movies"), true;
  if(path === "/rive/series") return showBrowse("series"), true;
  if(path === "/rive/anime") return showBrowse("anime"), true;
  if(path === "/rive/list") return showList(), true;
  if(path === "/rive/search") return showSearch(qsParse(qs).q || ""), true;
  let m = path.match(/^\/rive\/watch\/(movie|series)\/(\d+)$/);
  if(m) return showWatch(m[1] === "movie" ? "movie" : "series", m[2], qs), true;
  m = path.match(/^\/(rive)\/(movie|series)\/(\d+)$/);
  if(m) return showDetail(m[2] === "movie" ? "movie" : "series", m[3]), true;
  return showHome(), true;
}
function qsParse(qs){
  const o = {};
  (qs || "").replace(/^\?/, "").split("&").forEach(p => { const k = p.split("="); if(k[0]) o[decodeURIComponent(k[0])] = decodeURIComponent(k[1] || ""); });
  return o;
}
// bottom-nav Search focuses the Rive search box
document.addEventListener("click", e=>{
  const b = e.target && e.target.closest ? e.target.closest("#rvNavSearch") : null;
  if(!b) return;
  e.preventDefault();
  if(location.hash === "#/rive/search"){ const q = document.getElementById("rvQ"); if(q) q.focus(); return; }
  location.hash = "#/rive/search";
});
window.ESM_Rive = { route: route };
})();
