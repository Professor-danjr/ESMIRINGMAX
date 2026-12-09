/* Live TV — in-app IPTV player powered by iptv-org public playlists.
   Countries: GitHub contents API (same trick as 1waves) with builtin fallback.
   Channels: https://raw.githubusercontent.com/iptv-org/iptv/master/streams/<code>.m3u
   Playback: hls.js (window.Hls, already loaded globally) with native fallback.
   NOTE: stream URLs are short-lived sessions — always re-resolve from the
   playlist on each play, never store/share a resolved segment URL. */
(() => {
const viewEl = () => document.getElementById("bxView");
const esc = s => String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const LS_COUNTRY = "esm_livetv_country";
const GH_LIST = "https://api.github.com/repos/iptv-org/iptv/contents/streams";
const M3U = code => "https://raw.githubusercontent.com/iptv-org/iptv/master/streams/" + code + ".m3u";
// builtin fallback when the GitHub API is rate-limited/blocked [code, name]
const BUILTIN = [["ph","Philippines"],["us","United States"],["uk","United Kingdom"],["ca","Canada"],["au","Australia"],["jp","Japan"],["kr","South Korea"],["in","India"],["sg","Singapore"],["ae","United Arab Emirates"],["sa","Saudi Arabia"],["de","Germany"],["fr","France"],["es","Spain"],["it","Italy"],["nl","Netherlands"],["br","Brazil"],["mx","Mexico"],["id","Indonesia"],["my","Malaysia"],["th","Thailand"],["vn","Vietnam"],["hk","Hong Kong"],["tw","Taiwan"],["nz","New Zealand"]];
const NAMES = {};
BUILTIN.forEach(x => { NAMES[x[0]] = x[1]; });
function cname(code){ return NAMES[code] || String(code||"").toUpperCase(); }

// ---------- diag (same idea as movy: visible on live screenshots) ----------
window.__lvDiag = [];
function diagPush(s){ try{ window.__lvDiag.push(s); window.__lvDiag = window.__lvDiag.slice(-12); }catch(e){} }
function diagErr(where, e){
  try{
    const m = (e && (e.message || e)) ? String(e.message || e).slice(0,120) : "unknown";
    let st = "";
    if(e && e.stack){
      const lines = String(e.stack).split("\n").slice(0,4).join(" ").replace(/https?:\/\/[^\s)]+/g, m2=>{ const mt = m2.match(/:(\d+:\d+)\)?$/); return mt ? "[@" + mt[1] + "]" : ""; }).replace(/\s+/g, " ");
      st = " |" + lines.slice(0,200);
    }
    diagPush(where + ":" + m + st);
  }catch(err){}
}
window.addEventListener("error", e=>{ try{ diagPush("win:" + String((e && (e.message || (e.error && e.error.message))) || "err").slice(0,100)); }catch(err){} });
window.addEventListener("unhandledrejection", e=>{ try{ const r = e && e.reason; diagPush("promise:" + String((r && (r.message || r)) || "err").slice(0,120)); }catch(err){} });

// ---------- fetch chain: direct -> same-origin /proxy -> superFetch ----------
function fetchTO(url, ms, opts){
  const c = (typeof AbortController !== "undefined") ? new AbortController() : null;
  const t = c ? setTimeout(()=>{ try{ c.abort(); }catch(e){} }, ms) : 0;
  const pr = fetch(url, Object.assign({}, opts || {}, c ? { signal: c.signal } : {}));
  return pr.then(r => { if(t) clearTimeout(t); return r; }, e => { if(t) clearTimeout(t); throw e; });
}
function proxyUrl(u){ return "/proxy?url=" + encodeURIComponent(u); }
async function lvText(url){
  try{ const r = await fetchTO(url, 10000); if(r.ok){ diagPush("direct:ok"); return await r.text(); } diagPush("direct:" + r.status); }catch(e){ diagPush("direct:fail"); }
  try{ const r = await fetchTO(proxyUrl(url), 12000); if(r.ok){ diagPush("proxy:ok"); return await r.text(); } diagPush("proxy:" + r.status); }catch(e){ diagPush("proxy:fail"); }
  try{
    const rf = (window.root && window.root.superFetch) || window.superFetch || (typeof root !== "undefined" ? root.superFetch : null);
    if(rf){ const r = await rf(url); if(r){ diagPush("super:ok"); if(typeof r.text === "function") return await r.text(); if(typeof r === "string") return r; } }
  }catch(e){ diagPush("super:fail"); }
  throw new Error("Live TV list unreachable");
}

// ---------- m3u parse (https only: http will not play on https pages) ----------
function parseM3U(text){
  const out = [];
  const lines = String(text || "").split(/\r?\n/);
  let meta = null;
  const get = (head, k) => { const m = head.match(new RegExp(k + '="([^"]*)"')); return m ? m[1] : ""; };
  for(const raw of lines){
    const L = raw.trim();
    if(!L) continue;
    if(L.indexOf("#EXTINF") === 0){
      const comma = L.indexOf(",");
      meta = { name: comma >= 0 ? L.slice(comma + 1).trim() : "Unknown", logo: "", group: "", id: "" };
      const head = comma >= 0 ? L.slice(0, comma) : L;
      meta.logo = get(head, "tvg-logo"); meta.group = get(head, "group-title"); meta.id = get(head, "tvg-id");
      continue;
    }
    if(L.charAt(0) === "#") continue;
    if(meta){
      if(/^https:\/\//i.test(L)) out.push({ name: meta.name || "Unknown", logo: meta.logo, group: meta.group, id: meta.id, url: L });
      meta = null;
    }
  }
  return out;
}

// ---------- state ----------
let tok = 0;
let countries = [];   // [code, ...]
let channels = [];    // full list for current country
let country = "ph";
let filt = { q: "", g: "" };
try{ const c = localStorage.getItem(LS_COUNTRY); if(c) country = c; }catch(e){}
function saveCountry(){ try{ localStorage.setItem(LS_COUNTRY, country); }catch(e){} }

// ---------- player ----------
function stopLv(){
  try{ if(window._lvHls){ window._lvHls.destroy(); window._lvHls = null; } }catch(e){ window._lvHls = null; }
  try{ const v = document.getElementById("lvVid"); if(v){ v.pause(); v.removeAttribute("src"); v.load && v.load(); } }catch(e){}
}
// leaving Live TV from anywhere: stop playback (route() replaces #bxView,
// but a detached hls.js instance would keep downloading segments)
window.addEventListener("hashchange", ()=>{
  const h = location.hash || "#/";
  if(h !== "#/livetv/" && h.indexOf("#/livetv/") !== 0 && !h.startsWith("#/livetv")) stopLv();
});
function playUrl(url){
  stopLv();
  const v = document.getElementById("lvVid");
  if(!v) return;
  const hint = document.getElementById("lvHint");
  const say = t => { if(hint){ hint.textContent = t; hint.hidden = !t; } };
  const fail = () => {
    say("Hindi tumugtog \u2014 posibleng Geo-blocked sa network mo (VPN/off muna), o busy ang server. Subukan uli.");
  };
  v.muted = false;
  const go = () => { try{ const p = v.play(); if(p && p.catch) p.catch(()=>{ try{ v.muted = true; v.play().catch(()=>{}); say("Naka-mute ang autoplay \u2014 tap ang speaker icon para sa tunog."); }catch(e){} }); }catch(e){} };
  if(window.Hls && window.Hls.isSupported()){
    try{
      const h = new window.Hls({ maxBufferLength: 24, capLevelToPlayerSize: true });
      window._lvHls = h;
      h.loadSource(url); h.attachMedia(v);
      h.on(window.Hls.Events.MANIFEST_PARSED, go);
      h.on(window.Hls.Events.ERROR, function(_, data){ if(data && data.fatal){ try{ h.destroy(); }catch(e){} window._lvHls = null; fail(); } });
      return;
    }catch(e){}
  }
  try{ v.src = url; }catch(e){ fail(); return; }
  const ok = () => go();
  v.addEventListener("loadedmetadata", ok, { once: true });
  v.addEventListener("error", fail, { once: true });
}

// ---------- shared bits ----------
function lvHead(active){
  return '<div class="lv-hd"><a class="lv-brand" href="#/livetv/"><span class="lv-logo">LIVE</span><b>TV</b></a>' +
    '<nav class="lv-hnav"><a class="' + (active === "home" ? "on" : "") + '" href="#/livetv/">Channels</a></nav></div>';
}
function lvFoot(){
  return '<footer class="lv-foot"><p>Streams mula sa public iptv-org playlists \u2014 kami ay nagli-link lang, hindi nagho-host.</p><p class="lv-fsub">Kung ayaw tumugtog: Geo-blocked sa labas ng PH, o naka-VPN/adblock.</p></footer>';
}
function errHtml(msg){
  let dg = "";
  try{ dg = (window.__lvDiag || []).join(" "); }catch(e){}
  return '<div class="lv-err"><h2>Something went wrong</h2><p>' + esc(msg || "Refresh the page o subukan uli.") + '</p>' +
    (dg ? '<p class="lv-diag">diag: ' + esc(dg) + '</p>' : "") + '<p><button class="lv-btn" id="lvRetry">Retry</button></p></div>';
}
function wireRetry(fn){ const b = document.getElementById("lvRetry"); if(b) b.onclick = fn; }

// ---------- home: country + search + grid ----------
async function showHome(){
  const t = ++tok;
  stopLv();
  viewEl().innerHTML = lvHead("home") + '<div id="lvBody"><div class="lv-load"><div class="lv-spin"></div><p>Loading channels\u2026</p></div></div>' + lvFoot();
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  try{
    if(!countries.length) countries = await loadCountries();
    if(t !== tok) return;
    if(countries.indexOf(country) < 0) country = countries.indexOf("ph") >= 0 ? "ph" : countries[0];
    channels = await loadChannels(country);
    if(t !== tok) return;
    renderHome();
  }catch(e){ if(t === tok){ diagErr("home", e); const b = viewEl().querySelector("#lvBody"); if(b) b.innerHTML = errHtml("Hindi makuha ang channel list \u2014 check connection/adblock, tapos Retry."); wireRetry(showHome); } }
}
async function loadCountries(){
  try{
    const txt = await lvText(GH_LIST);
    const arr = JSON.parse(txt);
    const codes = arr.filter(x => x && x.type === "file" && /\.m3u$/i.test(x.name || "")).map(x => x.name.replace(/\.m3u$/i, "").toLowerCase()).filter(c => /^[a-z]{2,3}$/.test(c));
    codes.sort();
    if(codes.length > 10){ diagPush("countries:" + codes.length); return codes; }
  }catch(e){}
  diagPush("countries:fallback");
  return BUILTIN.map(x => x[0]);
}
async function loadChannels(code){
  const list = parseM3U(await lvText(M3U(code)));
  diagPush("channels:" + list.length);
  return list;
}
function groups(){
  const s = {}, out = [];
  channels.forEach(c => { const g = c.group || "Other"; if(!s[g]){ s[g] = 1; out.push(g); } });
  out.sort();
  return out;
}
function filtered(){
  const q = filt.q.trim().toLowerCase();
  return channels.filter(c => {
    if(filt.g && (c.group || "Other") !== filt.g) return false;
    if(q && c.name.toLowerCase().indexOf(q) < 0) return false;
    return true;
  });
}
function logoHtml(c){
  const letter = esc((c.name || "?").trim().charAt(0).toUpperCase() || "?");
  const im = c.logo ? '<img src="' + esc(c.logo) + '" alt="" loading="lazy" onerror="this.style.display=\'none\'">' : "";
  return '<span class="lv-logoBox"><span class="lv-letter">' + letter + '</span>' + im + '</span>';
}
function tagOf(name){
  const m = name.match(/\[([^\]]+)\]\s*$/);
  return m ? m[1] : "";
}
function cleanName(name){ return name.replace(/\s*\[[^\]]+\]\s*$/, "").trim() || name; }
function renderHome(){
  const gs = groups();
  const list = filtered();
  const opts = countries.map(c => '<option value="' + esc(c) + '"' + (c === country ? " selected" : "") + '>' + esc(cname(c)) + '</option>').join("");
  const gopts = '<option value="">All categories</option>' + gs.map(g => '<option value="' + esc(g) + '"' + (filt.g === g ? " selected" : "") + '>' + esc(g) + '</option>').join("");
  const cards = list.map(c => {
    const i = channels.indexOf(c);
    const tag = tagOf(c.name);
    return '<a class="lv-card" href="#/livetv/watch/' + esc(country) + '/' + i + '">' + logoHtml(c) +
      '<span class="lv-ct">' + esc(cleanName(c.name)) + '</span>' +
      (tag ? '<span class="lv-tag">' + esc(tag) + '</span>' : "") + '</a>';
  }).join("");
  const b = viewEl().querySelector("#lvBody");
  if(!b) return;
  b.innerHTML = '<div class="lv-ctl"><label>Country <select id="lvCountry">' + opts + '</select></label>' +
    '<label>Category <select id="lvGroup">' + gopts + '</select></label>' +
    '<input id="lvQ" type="search" placeholder="Search channels\u2026" value="' + esc(filt.q) + '" autocomplete="off"></div>' +
    '<p class="lv-count">' + list.length + ' channels \u00b7 ' + esc(cname(country)) + '</p>' +
    (list.length ? '<div class="lv-grid">' + cards + '</div>' : '<div class="lv-err"><p>Walang channel na tumama sa hanap.</p></div>');
  const cs = document.getElementById("lvCountry");
  if(cs) cs.onchange = () => { country = cs.value; saveCountry(); filt.g = ""; filt.q = ""; showHome(); };
  const gr = document.getElementById("lvGroup");
  if(gr) gr.onchange = () => { filt.g = gr.value; renderHome(); };
  const q = document.getElementById("lvQ");
  if(q){
    q.oninput = () => { filt.q = q.value; clearTimeout(window._lvQT); window._lvQT = setTimeout(renderHome, 250); };
  }
}

// ---------- watch ----------
async function showWatch(code, idx){
  const t = ++tok;
  stopLv();
  viewEl().innerHTML = lvHead("") + '<div id="lvBody"><div class="lv-load"><div class="lv-spin"></div><p>Loading\u2026</p></div></div>' + lvFoot();
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  try{
    country = code;
    if(!countries.length) countries = await loadCountries();
    if(t !== tok) return;
    channels = await loadChannels(code);
    if(t !== tok) return;
    const i = Math.max(0, Math.min(idx, channels.length - 1));
    if(!channels.length) throw new Error("empty channel list");
    renderWatch(i);
  }catch(e){ if(t === tok){ diagErr("watch", e); const b = viewEl().querySelector("#lvBody"); if(b) b.innerHTML = errHtml(); wireRetry(() => showWatch(code, idx)); } }
}
function renderWatch(i){
  const c = channels[i];
  if(!c) return;
  const prev = (i - 1 + channels.length) % channels.length;
  const next = (i + 1) % channels.length;
  const tag = tagOf(c.name);
  const b = viewEl().querySelector("#lvBody");
  if(!b) return;
  b.innerHTML = '<p class="lv-back"><a href="#/livetv/">\u2039 Back to channels</a></p>' +
    '<div class="lv-stage"><video id="lvVid" controls playsinline preload="auto"></video><p class="lv-hint" id="lvHint" hidden></p></div>' +
    '<div class="lv-info">' + logoHtml(c) + '<div><h1>' + esc(cleanName(c.name)) + '</h1>' +
    '<p class="lv-meta">' + esc(cname(country)) + (c.group ? ' \u00b7 ' + esc(c.group) : "") + (tag ? ' \u00b7 ' + esc(tag) : "") + '</p></div></div>' +
    '<div class="lv-prevnext"><a class="lv-btn" href="#/livetv/watch/' + esc(country) + '/' + prev + '">\u2039 Prev</a>' +
    '<a class="lv-btn" href="#/livetv/watch/' + esc(country) + '/' + next + '">Next \u203a</a></div>' +
    '<p class="lv-geo">Kung black screen o ayaw tumugtog: posibleng Geo-blocked sa network mo (patayin muna ang VPN), o pansamantalang down ang feed.</p>';
  playUrl(c.url);
}

// ---------- router entry ----------
function route(path, qs){
  window.scrollTo({ top: 0 });
  stopLv();
  if(path === "/livetv" || path === "/livetv/") return showHome(), true;
  const m = path.match(/^\/livetv\/watch\/([a-z]{2,3})\/(\d+)$/);
  if(m) return showWatch(m[1], parseInt(m[2], 10) || 0), true;
  return showHome(), true;
}
window.ESM_LiveTV = { route: route };
})();
