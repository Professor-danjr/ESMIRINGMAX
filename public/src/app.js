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
// vendored section styles (livetv + rive): injected at runtime so a stale/cached
// index.html can never leave these sections unstyled — app.js is the one file that always deploys.
if(!document.getElementById("esmSecCss")){ try{ const _st=document.createElement("style"); _st.id="esmSecCss"; _st.textContent="/* live tv: hide bottom navs in lv-mode (own in-content header instead) */\nbody.lv-mode .bnav{display:none}\nbody.b7-mode .bnav{display:none}\n.b7-mark{display:inline-flex;align-items:center;justify-content:center;min-width:30px;height:30px;padding:0 7px;border-radius:9px;background:linear-gradient(135deg,#408BEA,#8e44ad);color:#fff;font-weight:800;font-size:15px;letter-spacing:.04em}\n.b7-more{color:#a1a1aa;text-decoration:none;font-size:13px;font-weight:700}\n.b7-pg{display:flex;align-items:center;justify-content:center;gap:12px;padding:18px 16px 26px}\n.b7-pg .off{opacity:.35;pointer-events:none}\n.b7-pgnum{color:#a1a1aa;font-size:13px;font-weight:700}\n.b7-chips{display:flex;gap:8px;overflow-x:auto;padding:12px 16px 4px;scrollbar-width:none}\n.b7-chips::-webkit-scrollbar{display:none}\n.b7-chip{flex:0 0 auto;color:#d4d4d8;text-decoration:none;font-size:13px;font-weight:700;padding:7px 13px;border-radius:999px;border:1px solid rgba(255,255,255,.14);background:#141419;white-space:nowrap}\n.b7-chip.on{color:#fff;background:#408BEA;border-color:#408BEA}\n.b7-ctl{display:flex;gap:8px;align-items:center;padding:10px 16px 2px;color:#d4d4d8;font-size:13px}\n.b7-ctl select{background:#18181b;color:#fff;border:1px solid rgba(255,255,255,.14);border-radius:8px;padding:8px 10px;font-size:14px;max-width:100%}\n.b7-search{display:flex;gap:8px;padding:14px 16px 4px}\n.b7-search input{flex:1;background:#18181b;color:#fff;border:1px solid rgba(255,255,255,.14);border-radius:8px;padding:10px 12px;font-size:15px;min-width:0}\n.b7-count{color:#71717a;font-size:12.5px;padding:10px 16px 0;margin:0}\n.b7-tag{display:inline-block;color:#e4e4e7;font-size:12.5px;padding:6px 11px;margin:0 7px 7px 0;border-radius:999px;border:1px solid rgba(255,255,255,.14);background:#141419}\n.b7-detmeta{color:#a1a1aa;font-size:13px;padding:6px 16px 0}\n.lv-hd{position:sticky;top:0;z-index:40;display:flex;align-items:center;gap:16px;background:rgba(10,10,15,.92);backdrop-filter:blur(10px);padding:12px 16px;border-bottom:1px solid rgba(255,255,255,.08)}\n.lv-brand{color:#fff;text-decoration:none;font-size:19px;letter-spacing:.04em;display:flex;align-items:center;gap:6px}\n.lv-logo{background:#e50914;color:#fff;font-weight:800;font-size:12px;padding:3px 7px;border-radius:6px;letter-spacing:.08em}\n.lv-brand b{font-weight:800}\n.lv-hnav{display:flex;gap:4px}\n.lv-hnav a{color:#a1a1aa;text-decoration:none;font-size:14px;font-weight:700;padding:6px 10px;border-radius:8px}\n.lv-hnav a.on{color:#fff;background:rgba(255,255,255,.12)}\n.lv-ctl{display:flex;gap:8px;flex-wrap:wrap;align-items:center;padding:14px 16px 4px;color:#d4d4d8;font-size:13px}\n.lv-ctl select,.lv-ctl input{background:#18181b;color:#fff;border:1px solid rgba(255,255,255,.14);border-radius:8px;padding:8px 10px;font-size:14px;max-width:100%}\n.lv-ctl input{flex:1;min-width:140px}\n.lv-count{color:#71717a;font-size:12.5px;padding:8px 16px 0;margin:0}\n.lv-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;padding:12px 16px 24px}\n.lv-card{background:#141419;border:1px solid rgba(255,255,255,.08);border-radius:12px;padding:10px;text-decoration:none;color:#fff;display:flex;flex-direction:column;gap:8px}\n.lv-logoBox{position:relative;display:block;aspect-ratio:16/9;background:#000;border-radius:8px;overflow:hidden}\n.lv-letter{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:30px;font-weight:800;color:#3f3f46}\n.lv-logoBox img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000}\n.lv-ct{font-size:13px;font-weight:700;line-height:1.3}\n.lv-tag{display:inline-block;align-self:flex-start;font-size:11px;color:#fbbf24;border:1px solid rgba(251,191,36,.4);border-radius:6px;padding:1px 6px}\n.lv-stage{position:relative;background:#000;border-radius:12px;overflow:hidden;margin:12px 16px 0;aspect-ratio:16/9}\n.lv-stage video{width:100%;height:100%;background:#000}\n.lv-hint{position:absolute;left:8px;right:8px;bottom:8px;margin:0;background:rgba(0,0,0,.72);color:#fff;font-size:12.5px;padding:8px 10px;border-radius:8px}\n.lv-info{display:flex;gap:12px;align-items:center;padding:14px 16px 4px;color:#fff}\n.lv-info .lv-logoBox{width:96px;flex:0 0 96px}\n.lv-info h1{font-size:17px;margin:0 0 4px}\n.lv-meta{color:#a1a1aa;font-size:13px;margin:0}\n.lv-prevnext{display:flex;gap:10px;padding:12px 16px 0}\n.lv-btn{flex:1;text-align:center;background:#e50914;color:#fff;font-weight:800;text-decoration:none;border:0;border-radius:10px;padding:11px 0;font-size:15px;cursor:pointer}\n.lv-back{padding:12px 16px 0;margin:0}\n.lv-back a{color:#a1a1aa;text-decoration:none;font-size:14px;font-weight:700}\n.lv-geo{color:#71717a;font-size:12.5px;padding:12px 16px 0;margin:0}\n.lv-foot{padding:26px 16px 40px;text-align:center;color:#71717a;font-size:12.5px}\n.lv-foot p{margin:4px 0}\n.lv-fsub{color:#52525b}\n.lv-load{text-align:center;padding:60px 0;color:#a1a1aa}\n.lv-spin{width:34px;height:34px;margin:0 auto 12px;border:3px solid rgba(255,255,255,.15);border-top-color:#e50914;border-radius:50%;animation:lvSpin 0.9s linear infinite}\n@keyframes lvSpin{to{transform:rotate(360deg)}}\n.lv-err{text-align:center;padding:50px 20px;color:#d4d4d8}\n.lv-err h2{color:#fff;margin:0 0 8px}\n.lv-diag{font-size:11.5px;color:#71717a;word-break:break-all}\n/* rive clone: dark theme, sticky icon navbar, hero carousel, rails, detail, watch */\nbody.rv-mode .bnav{display:none}\n.rv-hd{position:sticky;top:0;z-index:40;display:flex;align-items:center;gap:14px;background:rgba(12,12,14,.94);backdrop-filter:blur(10px);padding:11px 16px;border-bottom:1px solid rgba(255,255,255,.08)}\n.rv-brand{color:#fff;text-decoration:none;font-size:19px;display:flex;align-items:center;gap:8px}\n.rv-mark{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:9px;background:linear-gradient(135deg,#2dd4bf,#0ea5e9);color:#04211d;font-weight:800;font-size:19px}\n.rv-brand b{font-weight:800;letter-spacing:.02em}\n.rv-hnav{display:flex;gap:2px;overflow-x:auto;scrollbar-width:none}\n.rv-hnav::-webkit-scrollbar{display:none}\n.rv-hnav a{color:#a1a1aa;text-decoration:none;font-size:13.5px;font-weight:700;padding:7px 10px;border-radius:8px;white-space:nowrap}\n.rv-hnav a.on{color:#fff;background:rgba(45,212,191,.16)}\n.rv-hsearch{margin-left:auto;color:#d4d4d8}\n.rv-hero{position:relative;margin:0;border-radius:0;overflow:hidden}\n.rv-slide{position:relative;display:none;min-height:430px}\n.rv-slide.on{display:block}\n.rv-bd{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}\n.rv-vig{position:absolute;inset:0;background:linear-gradient(180deg,rgba(10,10,12,.25) 0%,rgba(10,10,12,0) 35%,rgba(10,10,12,.88) 82%,#0c0c0e 100%)}\n.rv-heroin{position:absolute;left:0;right:0;bottom:0;padding:20px 18px 26px;color:#fff}\n.rv-heroin h1{margin:0 0 8px;font-size:26px;line-height:1.15;text-shadow:0 2px 12px rgba(0,0,0,.7)}\n.rv-facts{display:flex;gap:10px;align-items:center;font-size:13px;color:#d4d4d8;margin-bottom:8px;flex-wrap:wrap}\n.rv-match{color:#4ade80;font-weight:800}\n.rv-hd{font-size:11px;border:1px solid rgba(255,255,255,.4);border-radius:4px;padding:1px 6px;color:#e4e4e7}\n.rv-ov{font-size:13.5px;line-height:1.5;color:#d4d4d8;margin:0 0 14px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}\n.rv-cta{display:flex;gap:10px}\n.rv-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;background:#e50914;color:#fff;font-weight:800;text-decoration:none;border:0;border-radius:10px;padding:11px 22px;font-size:15px;cursor:pointer}\n.rv-btn.rv-btndim{background:rgba(255,255,255,.16)}\n.rv-dots{position:absolute;right:16px;bottom:20px;display:flex;gap:6px}\n.rv-dots button{width:7px;height:7px;border-radius:50%;border:0;background:rgba(255,255,255,.35);padding:0;cursor:pointer}\n.rv-dots button.on{background:#2dd4bf}\n.rv-rows{padding-bottom:8px}\n.rv-sec{margin-top:18px}\n.rv-sechd{padding:0 16px 8px;display:flex;align-items:baseline;gap:10px}\n.rv-sechd h2{color:#fff;font-size:17px;margin:0}\n.rv-pageh{padding:18px 16px 4px;color:#fff}\n.rv-pageh h1{margin:0 0 2px;font-size:24px}\n.rv-secsub{color:#71717a;font-size:13px}\n.rv-genres{display:flex;gap:8px;overflow-x:auto;padding:10px 16px;scrollbar-width:none}\n.rv-genres::-webkit-scrollbar{display:none}\n.rv-chip{flex:0 0 auto;background:#18181b;color:#d4d4d8;border:1px solid rgba(255,255,255,.12);border-radius:999px;padding:8px 16px;font-size:13px;font-weight:700;cursor:pointer}\n.rv-chip.on{background:#2dd4bf;border-color:#2dd4bf;color:#04211d}\n.rv-railwrap{position:relative}\n.rv-rail{display:flex;gap:10px;overflow-x:auto;padding:2px 16px 8px;scroll-snap-type:x mandatory;scrollbar-width:none}\n.rv-rail::-webkit-scrollbar{display:none}\n.rv-card{flex:0 0 118px;scroll-snap-align:start;text-decoration:none;color:#fff}\n.rv-post{display:block;aspect-ratio:2/3;background:#1c1c20;border-radius:10px;overflow:hidden}\n.rv-post img{width:100%;height:100%;object-fit:cover;display:block;background:#000}\n.rv-ct{display:block;font-size:12.5px;font-weight:700;margin-top:6px;line-height:1.3;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}\n.rv-cm{display:block;font-size:11.5px;color:#a1a1aa;margin-top:2px}\n.rv-top{flex:0 0 auto;display:flex;align-items:flex-end;scroll-snap-align:start;text-decoration:none}\n.rv-rank{font-size:92px;line-height:.8;font-weight:800;color:#0c0c0e;-webkit-text-stroke:3px #2dd4bf;margin-right:-14px;letter-spacing:-6px}\n.rv-top .rv-post{width:112px}\n.rv-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;padding:12px 16px 30px}\n.rv-grid .rv-card{flex:none}\n.rv-srch{padding:12px 16px 0}\n.rv-srch input{width:100%;box-sizing:border-box;background:#18181b;border:1px solid rgba(255,255,255,.16);color:#fff;border-radius:10px;padding:12px 14px;font-size:15px}\n.rv-det{position:relative;color:#fff}\n.rv-detbd{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}\n.rv-detvig{position:absolute;inset:0;background:linear-gradient(180deg,rgba(12,12,14,.55) 0%,rgba(12,12,14,.92) 60%,#0c0c0e 100%)}\n.rv-detmain{position:relative;display:flex;gap:14px;padding:110px 16px 18px}\n.rv-detpost{width:110px;flex:0 0 110px;aspect-ratio:2/3;object-fit:cover;border-radius:10px;background:#000}\n.rv-detinfo h1{margin:0 0 6px;font-size:21px;line-height:1.2}\n.rv-detmeta{display:flex;gap:10px;flex-wrap:wrap;font-size:13px;color:#d4d4d8;margin:0 0 6px}\n.rv-detgenres{font-size:12.5px;color:#a1a1aa;margin:0 0 12px}\n.rv-detbtns{display:flex;gap:8px;flex-wrap:wrap}\n.rv-detbtns .rv-btn{padding:10px 16px;font-size:14px}\n.rv-ovfull{font-size:13.5px;line-height:1.55;color:#d4d4d8;margin:12px 0 0}\n.rv-seasons{display:flex;gap:8px;overflow-x:auto;padding:0 16px 10px;scrollbar-width:none}\n.rv-seasons::-webkit-scrollbar{display:none}\n.rv-seabtn{flex:0 0 auto;background:#18181b;color:#d4d4d8;border:1px solid rgba(255,255,255,.12);border-radius:9px;padding:8px 14px;font-size:13px;font-weight:700;cursor:pointer}\n.rv-seabtn.on{background:#2dd4bf;border-color:#2dd4bf;color:#04211d}\n.rv-eps{display:flex;flex-direction:column;gap:10px;padding:0 16px 6px}\n.rv-ep{display:flex;gap:12px;align-items:center;background:#141419;border:1px solid rgba(255,255,255,.08);border-radius:12px;overflow:hidden;text-decoration:none;color:#fff;padding:8px}\n.rv-ep.on{border-color:#2dd4bf}\n.rv-ep img{width:120px;flex:0 0 120px;aspect-ratio:16/9;object-fit:cover;border-radius:8px;background:#000}\n.rv-epno{width:120px;flex:0 0 120px;text-align:center;color:#52525b;font-weight:800}\n.rv-eptx b{display:block;font-size:13.5px}\n.rv-eptx small{display:block;font-size:12px;color:#a1a1aa;margin-top:3px;line-height:1.4}\n.rv-cast{flex:0 0 84px;scroll-snap-align:start;text-align:center;color:#fff}\n.rv-cast img{width:84px;height:84px;object-fit:cover;border-radius:50%;background:#1c1c20;display:block;margin:0 auto}\n.rv-castno{display:flex;align-items:center;justify-content:center;width:84px;height:84px;border-radius:50%;background:#1c1c20;color:#52525b;font-size:26px;font-weight:800;margin:0 auto}\n.rv-cast b{display:block;font-size:11.5px;margin-top:5px}\n.rv-cast small{display:block;font-size:10.5px;color:#a1a1aa;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:84px}\n.rv-back{padding:12px 16px 0;margin:0}\n.rv-back a{color:#a1a1aa;text-decoration:none;font-size:14px;font-weight:700}\n.rv-stage{position:relative;background:#000;border-radius:12px;overflow:hidden;margin:12px 16px 0;aspect-ratio:16/9}\n.rv-stage iframe{position:absolute;inset:0;width:100%;height:100%;border:0}\n.rv-stat{position:absolute;left:8px;right:8px;top:8px;margin:0;background:rgba(0,0,0,.65);color:#fff;font-size:12px;padding:6px 10px;border-radius:8px;pointer-events:none}\n.rv-stat:empty{display:none}\n.rv-info{display:flex;gap:12px;padding:14px 16px 0;color:#fff;align-items:center}\n.rv-infopost{width:56px;flex:0 0 56px;aspect-ratio:2/3;object-fit:cover;border-radius:8px;background:#000}\n.rv-info h1{font-size:17px;margin:0 0 4px}\n.rv-meta{color:#a1a1aa;font-size:13px;margin:0}\n.rv-srvrow{display:flex;gap:8px;align-items:center;padding:12px 16px 0}\n.rv-srvs{display:flex;gap:8px;overflow-x:auto;flex:1;scrollbar-width:none}\n.rv-srvs::-webkit-scrollbar{display:none}\n.rv-srv{flex:0 0 auto;background:#18181b;color:#d4d4d8;border:1px solid rgba(255,255,255,.12);border-radius:9px;padding:9px 14px;font-size:13px;font-weight:700;cursor:pointer}\n.rv-srv.on{background:#2dd4bf;border-color:#2dd4bf;color:#04211d}\n.rv-arrow{flex:0 0 auto;width:38px;height:38px;border-radius:50%;border:1px solid rgba(255,255,255,.2);background:#18181b;color:#fff;font-size:18px;cursor:pointer}\n.rv-note{color:#71717a;font-size:12.5px;padding:10px 16px 0;margin:0}\n.rv-note a{color:#2dd4bf}\n.rv-prevnext{display:flex;gap:10px;padding:12px 16px 0}\n.rv-prevnext .rv-btn{flex:1}\n.rv-foot{padding:26px 16px 40px;text-align:center;color:#71717a;font-size:12.5px}\n.rv-foot p{margin:4px 0}\n.rv-fsub{color:#52525b}\n.rv-load{text-align:center;padding:60px 0;color:#a1a1aa}\n.rv-spin{width:34px;height:34px;margin:0 auto 12px;border:3px solid rgba(255,255,255,.15);border-top-color:#2dd4bf;border-radius:50%;animation:rvSpin 0.9s linear infinite}\n@keyframes rvSpin{to{transform:rotate(360deg)}}\n.rv-err{text-align:center;padding:50px 20px;color:#d4d4d8}\n.rv-err h2{color:#fff;margin:0 0 8px}\n.rv-diag{font-size:11.5px;color:#71717a;word-break:break-all}"; document.head.appendChild(_st); }catch(e){} }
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
    '<option value="/b7/"'+(active==="b7"?" selected":"")+'>BluRay7</option>'+
    '<option value="/krx/"'+(active==="krx"?" selected":"")+'>KRX18</option>'+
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
    '<a class="esm-gate-card" href="#/livetv/"><img src="data:image/jpeg;base64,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" alt="Live TV"><span>LIVE TV</span><small>Tap to enter &rsaquo;</small></a>'+
    '<a class="esm-gate-card" href="#/rive/"><img src="data:image/jpeg;base64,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" alt="Rive"><span>RIVE</span><small>Tap to enter &rsaquo;</small></a>'+
    '<a class="esm-gate-card" href="#/b7/"><img src="src/images/b7.jpg" alt="BluRay7"><span>BLURAY7</span><small>Tap to enter &rsaquo;</small></a>'+
    '<a class="esm-gate-card esm-gate-krx" id="esmGateKrx" href="#/krx/"><img src="'+(window.ESM_KRX?window.ESM_KRX.art:"")+'" alt="KRX18"><div class="kx-cardlogo"><img src="'+(window.ESM_KRX?window.ESM_KRX.logo:"")+'" alt="KRX18 logo"></div><span>KRX18</span><small>Tap to enter &rsaquo;</small></a>'+
    '<a class="esm-gate-card" id="esmGateClub" href="#/club/"><img src="src/images/club.jpg" alt="PinayClub18+"><span>PINAYCLUB18+</span><small>Tap to enter &rsaquo;</small></a>'+
    '</div><div class="esm-gate-dots" id="esmGateDots"></div><p class="esm-gate-cred">Developed by Danilo Jr Esportuno<br>'+(window.ESM_BUILD||"")+'</p></div>';
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  gateCoverflow();
  // PinayClub18+ age gate is handled by delegated clicks inside gateCoverflow (covers loop clones)
}

// ---------- Gate coverflow slider: center card magnified + warped ----------
function gateCoverflow(){
  const track=document.getElementById("esmGateCards"); if(!track) return;
  const dotsBox=document.getElementById("esmGateDots");
  let real=Array.prototype.slice.call(track.querySelectorAll(".esm-gate-card"));
  if(!real.length) return;
  // opening order: BLURAY7 centered with VMX left + RIVE right
  try{
    const byHref=h=>real.filter(c=>(c.getAttribute("href")||"")===h)[0];
    const vmx=byHref("#/movies/vmx/"),b7c=byHref("#/b7/"),rv=byHref("#/rive/");
    if(vmx&&b7c&&rv){ track.insertBefore(b7c,vmx.nextSibling); track.insertBefore(rv,b7c.nextSibling); }
    real=Array.prototype.slice.call(track.querySelectorAll(".esm-gate-card"));
  }catch(e){}
  const NC=real.length;
  // infinite loop: sandwich the real set between two id-stripped clones.
  // a settled scroll resting in a clone zone is jumped back to the identical
  // middle-set spot instantly (same pixels, invisible) — swipe forever either way.
  if(NC>1){ const ch=track.innerHTML.replace(/ id="esmGate(Club|Krx)"/g,""); track.innerHTML=ch+track.innerHTML+ch; }
  const cards=Array.prototype.slice.call(track.querySelectorAll(".esm-gate-card"));
  if(dotsBox){ dotsBox.innerHTML=real.map((_,i)=>'<button type="button" aria-label="Card '+(i+1)+'" data-dot="'+i+'"></button>').join(""); }
  const dots=dotsBox?Array.prototype.slice.call(dotsBox.querySelectorAll("button")):[];
  let ticking=false,scrollT=0;
  // fixed px card width + side padding so edge cards can reach the center
  // (percent flex-basis breaks once big padding shrinks the content box)
  function fitPad(){
    const avail=track.clientWidth||300;
    const cardW=Math.min(150,Math.floor(avail*0.46));
    const pad=Math.max(8,Math.floor((avail-cardW)/2));
    cards.forEach(c=>{ c.style.flex="0 0 "+cardW+"px"; c.style.maxWidth=cardW+"px"; });
    track.style.paddingLeft=pad+"px"; track.style.paddingRight=pad+"px";
  }
  // settled in a clone zone? jump to the identical middle-set spot (invisible).
  // shift = whole cards (N pitches), never scrollWidth/3 — inter-set gaps skew that.
  function normalize(){
    if(NC<2||down) return;
    const n=cards.length,cw=track.clientWidth/2;
    const ctr=i=>cards[i].offsetLeft+cards[i].offsetWidth/2-cw;
    const lo=ctr(NC),hi=ctr(2*NC-1);
    const step=(cards[n-1].offsetLeft-cards[0].offsetLeft)/(n-1)*NC;
    if(!(step>0)) return;
    let nsl=track.scrollLeft,g=0;
    while(nsl<lo-0.5&&g++<8) nsl+=step;
    g=0;
    while(nsl>hi+0.5&&g++<8) nsl-=step;
    nsl=Math.round(nsl);
    if(nsl!==track.scrollLeft){ track.scrollLeft=nsl; }
    paint();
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
    dots.forEach((b,i)=>b.classList.toggle("on",i===(NC>1?best%NC:best)));
  }
  function onScroll(){ if(!ticking){ ticking=true; requestAnimationFrame(paint); } clearTimeout(scrollT); scrollT=setTimeout(normalize,160); }
  track.addEventListener("scroll",onScroll,{passive:true});
  track.addEventListener("scrollend",normalize);
  window.addEventListener("resize",()=>{ fitPad(); onScroll(); });
  dots.forEach((b,i)=>{ b.onclick=()=>{ const t=cards[NC>1?NC+i:i]; if(t) t.scrollIntoView({behavior:"smooth",inline:"center",block:"nearest"}); }; });
  // PinayClub18+ card always asks "Are you 18?" on every tap (delegated: covers loop clones)
  track.addEventListener("click",e=>{
    const a=e.target&&e.target.closest?e.target.closest('a[href="#/club/"]'):null;
    if(!a) return;
    if(window.ESM_Club&&window.ESM_Club.gateEntry){ e.preventDefault(); window.ESM_Club.gateEntry(); }
  });
  // KRX18 card: same 18+ gate on every tap (delegated: covers loop clones)
  track.addEventListener("click",e=>{
    const k=e.target&&e.target.closest?e.target.closest('a[href="#/krx/"]'):null;
    if(!k) return;
    if(window.ESM_KRX&&window.ESM_KRX.gateEntry){ e.preventDefault(); window.ESM_KRX.gateEntry(); }
  });
  // drag-to-scroll (desktop mouse)
  let down=false,sx=0,sl=0,moved=0;
  track.addEventListener("pointerdown",e=>{ down=true;moved=0;sx=e.clientX;sl=track.scrollLeft;track.classList.add("drag"); });
  window.addEventListener("pointermove",e=>{ if(!down)return; const dx=e.clientX-sx; if(Math.abs(dx)>4){moved=1;track.scrollLeft=sl-dx;} });
  window.addEventListener("pointerup",()=>{ down=false;track.classList.remove("drag"); },{passive:true});
  track.addEventListener("click",e=>{ if(moved){ e.preventDefault();e.stopPropagation();moved=0; } },true);
  // start with BLURAY7 centered (middle set), VMX left + RIVE right
  let startPos=Math.floor(NC/2);
  for(let i=0;i<NC;i++){ if(real[i].getAttribute("href")==="#/b7/"){ startPos=i; break; } }
  const mid=(NC>1?NC:0)+startPos;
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
  // B7 (in-app bluray7.com-style movies clone)
  if(path==="/b7"||path.startsWith("/b7/")){ if(needMod(window.ESM_B7,path,"src/app.js (B7 section)")) return; window.ESM_B7.route(path,qs); return; }
  // KRX18 (in-app krx18.com-style adult movies clone, no bottom nav)
  if(path==="/krx"||path.startsWith("/krx/")){ if(needMod(window.ESM_KRX,path,"src/app.js (KRX section)")) return; window.ESM_KRX.route(path,qs); return; }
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
  document.body.classList.toggle("b7-mode", path==="/b7"||path.startsWith("/b7/"));
  document.body.classList.toggle("kx-mode", path==="/krx"||path.startsWith("/krx/"));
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
initTheme(); initSearch(); initCinemaBar(); window.__ESM_boot = function(){ try{ route(); }catch(e){} }; // boot deferred: first route() runs at file end, after vendored modules register
})();

/* ===== VENDORED: livetv.js (inlined so mobile-git pushes can't drop it) ===== */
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
// default is always Philippines on entry (user req); switching country is session-only

// channel thumbnails: embedded PH map (instant) + runtime logos.csv for other countries
const LV_PH_LOGOS = {"963EasyRock.ph":"https://i.imgur.com/IMFwHbp.png","A2Z.ph":"https://i.imgur.com/1zsdloF.png","ABSCBNSportsPlusActionGlobal.ph":"https://i.imgur.com/944fbor.png","ANC.ph":"https://i.imgur.com/odwRbRk.png","ANCGlobal.ph":"https://i.imgur.com/qhldvIo.png","AbanteTV.ph":"https://upload.wikimedia.org/wikipedia/commons/d/d9/Abante_masthead.svg","AksyonTVInternational.ph":"https://i.imgur.com/oesGsK5.png","AliwChannel23.ph":"https://i.imgur.com/8q1BkZ3.png","AllTV.ph":"https://i.imgur.com/vuzKeNN.png","AngDatingDaan.ph":"https://upload.wikimedia.org/wikipedia/en/c/c4/Ang_Dating_Daan_New_Logo.png","BanderaNewsTV.ph":"https://i.imgur.com/OYZbv3Y.jpeg","BeeTV7Butuan.ph":"https://i.imgur.com/P7qInmb.png","BilyonaryoNewsChannel.ph":"https://i.imgur.com/iTH9Z0j.png","BlastSports.ph":"https://i.imgur.com/OTgENko.png","BrigadaNewsTV.ph":"https://i.imgur.com/rSGksRP.jpeg","BuKo.ph":"https://i.imgur.com/RTKu1jF.jpg","CCTN47.ph":"https://i.imgur.com/IFpAmvW.png","CLTV36.ph":"https://i.imgur.com/2fGhl7q.png","CNNPhilippines.ph":"https://i.imgur.com/PNymaxE.png","CartoonChannelPH.ph":"https://static-cdn.jtvnw.net/jtv_user_pictures/af449718-cdf7-4357-b308-30edb3ac6eff-profile_image-300x300.png","CartoonNetwork.ph":"https://upload.wikimedia.org/wikipedia/commons/thumb/8/80/Cartoon_Network_2010_logo.svg/960px-Cartoon_Network_2010_logo.svg.png","CineMo.ph":"https://i.imgur.com/rGAOD3f.png","CinemaOne.ph":"https://upload.wikimedia.org/wikipedia/en/thumb/6/6d/Cinema_One_2013_logo.svg/960px-Cinema_One_2013_logo.svg.png","CinemaOneGlobal.ph":"https://i.imgur.com/zN8mfDR.png","Colours.ph":"https://i.imgur.com/It67tnm.png","CongressTV.ph":"https://i.imgur.com/0wJdri5.png","DWAN1206.ph":"https://upload.wikimedia.org/wikipedia/en/b/b5/DWAN1206_IBCRadio.png","DWIZNewsTV.ph":"https://upload.wikimedia.org/wikipedia/commons/thumb/a/a1/Dwiznewlogo.webp/1280px-Dwiznewlogo.webp.png","DZMMTeleRadyo.ph":"https://i.imgur.com/qKyLqhd.png","DZMMTeleRadyoGlobal.ph":"https://i.imgur.com/qKyLqhd.png","DZRHNewsTV.ph":"https://i.imgur.com/qe1QqZh.png","DepEdTV.ph":"https://i.imgur.com/3BiY6mI.png","DreamstarTV.ph":"https://i.imgur.com/Y1GzH4i.png","ETC.ph":"https://i.imgur.com/Kx4dgbR.png","EUROTVNEWS.ph":"https://i.imgur.com/MxK2f5g.png","EZShop.ph":"https://i.imgur.com/CQANeT6.png","FoxLife.ph":"https://i.imgur.com/O2miSLA.png","GMALifeTV.ph":"https://i.imgur.com/SojROZW.png","GMANewsTV.ph":"https://i.imgur.com/f1LyHro.png","GMAPinoyTV.ph":"https://i.imgur.com/cWCVP3j.png","GMAPinoyTVAsiaPacific.ph":"https://i.imgur.com/A6wa6vK.png","GMAPinoyTVMiddleEast.ph":"https://i.imgur.com/UvWAqDM.png","GMAPinoyTVUSACanada.ph":"https://i.imgur.com/nWbJCc0.png","GMATV.ph":"https://i.imgur.com/cGvKkQy.png","GTV.ph":"https://i.imgur.com/rWhamwh.png","GoldenNationNetwork.ph":"https://i.imgur.com/HtPjeiu.png","GreatCommissionTV.ph":"https://i.imgur.com/8cvikOo.png","HUBCHRGD.ph":"https://kotepihib.neocities.org/mcharged.png","HUBFamily.ph":"https://kotepihib.neocities.org/mfamily.png","HUBJunior.ph":"https://kotepihib.neocities.org/mjunior.png","Hallypop.ph":"https://i.imgur.com/6s7VLY4.png","HeartofAsiaChannel.ph":"https://i.imgur.com/Ul8a3KP.png","History.ph":"https://upload.wikimedia.org/wikipedia/commons/thumb/0/01/History_%282021%29.svg/500px-History_%282021%29.svg.png","HopeChannelPhilippines.ph":"https://i.imgur.com/LB2vmMt.png","HorseRacing.ph":"https://i.imgur.com/bt139Vs.png","IBC13.ph":"https://i.imgur.com/1KaTUOo.png","IHeartMovies.ph":"https://i.imgur.com/CoM791e.png","INCRadio.ph":"https://i.imgur.com/y2Nrr68.png","INCTV.ph":"https://i.imgur.com/iC11uWK.png","Jam883.ph":"https://upload.wikimedia.org/wikipedia/commons/b/b9/Jam883.png","JeepneyTV.ph":"https://i.imgur.com/RNxfhcc.png","JelexieRadio.ph":"https://static-media.streema.com/media/cache/36/b7/36b799cb401c48376b03c7c53be5d9c3.jpg","KMoviesPinoy.ph":"https://i.imgur.com/V7na1lH.png","KapamilyaChannel.ph":"https://upload.wikimedia.org/wikipedia/en/thumb/f/f2/Kapamilya_Channel_Logo_2020.svg/960px-Kapamilya_Channel_Logo_2020.svg.png","KapatidTV5.ph":"https://i.imgur.com/xb5lkwG.png","KnowledgeChannel.ph":"https://i.imgur.com/YrmMWXD.png","KoolTV.ph":"https://yt3.googleusercontent.com/opqPJfc0Ptd9ohl4R-2hPjaquIAdWuqvRb0T_LBCmfyGznIvfGN0HOlcWZk6Lj2jk11s2Zlk=s1200-c-k-c0x00ffffff-no-rj","LifeTVAsia.ph":"https://i.imgur.com/xUr7A4V.png","LifestyleNetwork.ph":"https://i.imgur.com/RxKtsen.png","Lifetime.ph":"https://upload.wikimedia.org/wikipedia/commons/thumb/9/9c/Logo_Lifetime_2020.svg/960px-Logo_Lifetime_2020.svg.png","Liga.ph":"https://i.imgur.com/bRb0Tlv.png","LightTV.ph":"https://i.imgur.com/bsjhl6L.png","LivingAsiaChannel.ph":"https://i.imgur.com/q3UToRM.png","Magic899.ph":"https://i1.sndcdn.com/artworks-26briZyv3GjlLrIe-xkElxA-t1080x1080.jpg","MediaPilipinasTV.ph":"https://i.imgur.com/KbqpLis.png","MetroChannel.ph":"https://i.imgur.com/mRMPwfl.jpg","MindanowNetwork.ph":"https://i.imgur.com/xBlYirh.jpeg","Myx.ph":"https://i.imgur.com/pbHuUuV.png","MyxMiddleEast.ph":"https://i.imgur.com/ajLKbQv.png","NBATVPhilippines.ph":"https://i.imgur.com/X0wl61N.png","NCAANXT.ph":"https://i.imgur.com/eQ3kL2Q.png","NationalGeographic.ph":"https://upload.wikimedia.org/wikipedia/commons/thumb/f/fc/Natgeologo.svg/960px-Natgeologo.svg.png","Net25.ph":"https://i.imgur.com/dhvihdA.png","News5.ph":"https://i.imgur.com/k24LyEj.png","Nickelodeon.ph":"https://i.imgur.com/E84jnP8.png","NudgeSportsChannel.ph":"https://i.imgur.com/TW0hapZ.png","NuevaEcijaTV48.ph":"https://i.imgur.com/B0AoxFO.jpeg","OneMediaNetwork.ph":"https://i.imgur.com/fyfZkKg.png","OneNews.ph":"https://i.imgur.com/odnYpZz.png","OnePH.ph":"https://i.imgur.com/UU2VvGd.png","OneScreen.ph":"https://i.imgur.com/b6BEAO9.png","OneSports.ph":"https://i.imgur.com/ig5PBMu.png","OneSportsPlus.ph":"https://i.imgur.com/06nHy8c.png","OrasngHimala.ph":"https://i.imgur.com/UjXSgKu.png","PBARush.ph":"https://i.imgur.com/t0Xonrf.png","PBO.ph":"https://i.imgur.com/HZURi7d.png","PEPTV.ph":"https://i.imgur.com/jMavTTw.png","PIE.ph":"https://i.imgur.com/pF9xv5y.png","PRTVPrimeMedia.ph":"https://i.imgur.com/PuRlo5y.png","PRTVTacloban.ph":"https://i.imgur.com/TZADrmx.jpg","PTV.ph":"https://i.imgur.com/MMccHNd.png","PTV4.ph":"https://i.imgur.com/T3jDOEq.png","PTVSportsNetwork.ph":"https://i.imgur.com/1OuaIUS.png","ParamountNetwork.ph":"https://upload.wikimedia.org/wikipedia/commons/thumb/9/9f/Paramount_Network.svg/960px-Paramount_Network.svg.png","PilipinasHD.ph":"https://i.imgur.com/77AzXva.png","PinoyBoxOfficeGlobal.ph":"https://i.imgur.com/iNKge45.png","PinoyHits.ph":"https://i.imgur.com/UUMzjkc.jpg","PinoyXtremeChannel.ph":"https://i.imgur.com/GlSP8PX.png","PremierFootball.ph":"https://i.imgur.com/lKjXwtG.png","PremierSports.ph":"https://i.imgur.com/BURPHzI.png","PremierSports2.ph":"https://i.imgur.com/UQeXWd2.png","PremierTennis.ph":"https://i.imgur.com/NWXA4oW.png","RJDigiTV.ph":"https://i.imgur.com/i0iZQ5G.png","RNGLuzon.ph":"https://i.imgur.com/PZeBKWy.png","RPTV.ph":"https://i.imgur.com/ZgSEwq9.png","RadyoBandidoTV.ph":"https://i.imgur.com/JrNir4R.png","RadyoPilipinasRadyoPubliko.ph":"https://upload.wikimedia.org/wikipedia/commons/8/87/RP-RadyoPubliko-logo.png","RockofManilaTV.ph":"https://i.imgur.com/Pg2jrLe.png","SMNI.ph":"https://i.imgur.com/9QhVnqY.jpg","SMNINewsChannel.ph":"https://i.imgur.com/OZA4xPq.png","SariSariChannel.ph":"https://i.imgur.com/maRKxLS.png","ShopTV.ph":"https://i.imgur.com/TR6xkuy.jpg","SolarFlix.ph":"https://i.imgur.com/kdf2Rrw.png","SolarLearning.ph":"https://i.imgur.com/zx6TYaO.png","SolarSports.ph":"https://i.imgur.com/BjeAJa6.png","TAPActionFlix.ph":"https://i.imgur.com/45Y6iXq.png","TAPEdge.ph":"https://i.imgur.com/ljey69u.png","TAPMovies.ph":"https://upload.wikimedia.org/wikipedia/commons/0/06/TapMovies-ph.png","TAPSports.ph":"https://i.imgur.com/4GmuJMD.png","TAPTV.ph":"https://i.imgur.com/1Fkh0Vx.png","TV5.ph":"https://i.imgur.com/g3Q1qLK.png","TVMaria.ph":"https://i.imgur.com/yhIM9yU.png","TVShopPhilippines.ph":"https://i.imgur.com/aO5nlem.png","TVUP.ph":"https://i.imgur.com/Won8vka.png","TagalizedMovieChannel.ph":"https://i.imgur.com/jr9Qm2M.png","TeleNovelaChannel.ph":"https://i.imgur.com/5hyjR8C.png","TeleRadyoSerbisyo.ph":"https://i.imgur.com/NGmP4a4.png","TimelessTV.ph":"https://i.ytimg.com/vi/PPtu918zUo0/hqdefault.jpg","TrueTV.ph":"https://i.imgur.com/SL1I39D.png","TruthChannel.ph":"https://i.imgur.com/NRuM9Xt.png","UAAPVarsityChannel.ph":"https://i.imgur.com/5eMWH98.jpg","UNTV.ph":"https://i.imgur.com/gFcpYSJ.png","UniversalChannel.ph":"https://upload.wikimedia.org/wikipedia/commons/thumb/2/22/Universal_Channel_2013.png/960px-Universal_Channel_2013.png","Veritas846.ph":"https://i.imgur.com/7Ry02N8.jpeg","VivaCinema.ph":"https://i.imgur.com/Bwcj1Oc.png","WarnerTV.ph":"https://upload.wikimedia.org/wikipedia/commons/thumb/5/5e/Warner2018LA.png/960px-Warner2018LA.png","WilTV.ph":"https://upload.wikimedia.org/wikipedia/commons/thumb/0/0d/WILTV_logo.svg/1920px-WILTV_logo.svg.png","WordofGodNetwork.ph":"https://i.imgur.com/uITQxQ6.png"};
let lvLogoMap = null, lvLogoLoading = "";
function lvBaseId(c){ return String((c && c.id) || "").replace(/@.*$/, ""); }
function lvLogoFor(c){ if(c.logo) return c.logo; const id = lvBaseId(c); if(LV_PH_LOGOS[id]) return LV_PH_LOGOS[id]; if(lvLogoMap && lvLogoMap[id]) return lvLogoMap[id]; return ""; }
async function lvEnsureLogos(code, t){
  if(code === "ph" || lvLogoMap || lvLogoLoading) return;
  lvLogoLoading = code;
  try{
    const txt = await lvText("https://raw.githubusercontent.com/iptv-org/database/master/data/logos.csv");
    if(t !== tok || country !== code) return;
    const map = {}, suf = "." + code.toLowerCase();
    const rows = String(txt).split(/\r?\n/);
    for(let i = 1; i < rows.length; i++){
      const L = rows[i]; if(!L) continue;
      const p = L.split(","); if(p.length < 8) continue;
      const url = p.slice(7).join(",");
      if(!/^https:\/\//.test(url)) continue;
      const ch = p[0]; if(ch.length < 4 || ch.slice(-suf.length).toLowerCase() !== suf) continue;
      const sc = (p[2] === "TRUE" ? 2 : 0) + (/PNG|JPG|JPEG/i.test(p[6]) ? 1 : 0);
      if(!map[ch] || sc > map[ch].s) map[ch] = { u: url, s: sc };
    }
    lvLogoMap = {};
    for(const k in map) lvLogoMap[k] = map[k].u;
    diagPush("logos:" + Object.keys(lvLogoMap).length);
    channels.forEach(c => { if(!c.logo){ const l = lvLogoFor(c); if(l) c.logo = l; } });
    if(t === tok && viewEl().querySelector("#lvBody") && document.querySelector(".lv-grid")) renderHome();
  }catch(e){ diagPush("logos:fail"); }finally{ if(lvLogoLoading === code) lvLogoLoading = ""; }
}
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
  return (window.ESM_Ads ? ESM_Ads.slot("top") : "") + (window.ESM_cinemaBar ? window.ESM_cinemaBar("livetv") : "") +
    '<div class="lv-hd"><a class="lv-brand" href="#/livetv/"><span class="lv-logo">LIVE</span><b>TV</b></a>' +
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
    channels.forEach(c => { if(!c.logo){ const l = lvLogoFor(c); if(l) c.logo = l; } });
    renderHome();
    lvEnsureLogos(country, t);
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
  const im = c.logo ? '<img src="' + esc(c.logo) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display=\'none\'">' : "";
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
  if(cs) cs.onchange = () => { country = cs.value; filt.g = ""; filt.q = ""; showHome(); };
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
    (window.ESM_Ads ? ESM_Ads.slot("player") : "") +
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

/* ===== VENDORED: rive.js (inlined so mobile-git pushes can't drop it) ===== */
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
function rvAdsTop(){ return (window.ESM_Ads ? ESM_Ads.slot("top") : ""); }
function rvAdsPlayer(){ return (window.ESM_Ads ? ESM_Ads.slot("player") : ""); }
function shellOpen(active){
  return '<div class="rv">' + rvAdsTop() + (window.ESM_cinemaBar ? window.ESM_cinemaBar("rive") : "") + rvHead(active);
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
      rvAdsPlayer() +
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
/* ===== VENDORED: b7 (bluray7.com clone — movies catalog + player) ===== */
/* Catalog: bluray7.com wp-json (CORS-open, keyless). Movies only, latest-first.
   Art: TMDB match via db.wecollege.net (posters/backdrops/ratings).
   Playback: bluray7's server names mapped to proven embeds (VIDSRC=vidsrc.cc v2,
   VIDLINK=vidlink.pro, VIDFAST=vidfast.pro + AZUTE/VidsrcHD extras). */
(() => {
const API = "https://bluray7.com/wp-json/wp/v2";
const TDB = "https://db.wecollege.net/3";
const TIMG = "https://image.tmdb.org/t/p/";
const PER = 24;
const LS_SRV = "esm_b7_srv";
const viewEl = () => document.getElementById("bxView");
const esc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const img = (p, size) => p ? TIMG + (size || "w342") + p : "";
let tok = 0;
function qsParse(qs){ const o = {}; (qs || "").replace(/^\?/, "").split("&").forEach(p => { const k = p.split("="); if(k[0]) o[decodeURIComponent(k[0])] = decodeURIComponent(k[1] || ""); }); return o; }
function stripTags(s){ return dec(String(s || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim()); }

// ---------- api ----------
async function b7get(path){
  const r = await fetch(API + path);
  if(!r.ok) throw new Error("B7 " + r.status);
  return r.json();
}
async function b7paged(path){
  const r = await fetch(API + path);
  if(!r.ok) throw new Error("B7 " + r.status);
  const items = await r.json();
  return { items: items, pages: parseInt(r.headers.get("X-WP-TotalPages") || "1", 10) || 1 };
}
let gMap = null, gList = [], yList = [], qMap = null;
async function b7Genres(){
  if(gMap) return gMap;
  const a = await b7get("/genres?per_page=100&_fields=id,name,count");
  gMap = {}; gList = a.slice().sort((x, y) => (y.count || 0) - (x.count || 0));
  a.forEach(g => { gMap[g.id] = g.name; });
  return gMap;
}
async function b7Years(){
  if(yList.length) return yList;
  const a = await b7get("/dtyear?per_page=100&_fields=id,name,count");
  yList = a.filter(y => (y.count || 0) > 0).sort((x, y) => Number(y.name) - Number(x.name));
  return yList;
}
async function b7Quality(){
  if(qMap) return qMap;
  try{ const a = await b7get("/dtquality?per_page=50&_fields=id,name"); qMap = {}; a.forEach(q => { qMap[q.id] = q.name; }); }
  catch(e){ qMap = {}; }
  return qMap;
}
async function b7Names(ep, ids){
  if(!ids || !ids.length) return [];
  try{
    const a = await b7get("/" + ep + "?include=" + ids.slice(0, 24).join(",") + "&per_page=100&_fields=id,name");
    const m = {}; a.forEach(x => { m[x.id] = x.name; });
    return ids.map(id => m[id]).filter(Boolean);
  }catch(e){ return []; }
}

// ---------- titles + TMDB art matching ----------
// WP escapes titles (Mickey&#8217;s) — decode BEFORE display + TMDB match,
// otherwise esc() double-escapes them into visible garbage + failed matches.
let _txEl = null;
function dec(s){
  try{ _txEl = _txEl || document.createElement("textarea"); _txEl.innerHTML = String(s == null ? "" : s); return _txEl.value; }
  catch(e){ return String(s == null ? "" : s); }
}
function splitTitle(t){
  const s = dec(String(t || ""));
  const m = s.match(/^(.*?)\s*\((\d{4})\)\s*$/);
  return m ? { name: m[1].trim(), year: m[2] } : { name: s.trim() || "Untitled", year: "" };
}
function yearOfItem(it, years){
  if(it.dtyear && it.dtyear.length && years){ const y = years.find(x => x.id === it.dtyear[0]); if(y) return y.name; }
  return splitTitle(it.title && it.title.rendered).year;
}
const artCache = new Map();
async function matchArt(bid, rawTitle, yearHint){
  if(artCache.has(bid)) return artCache.get(bid);
  const sp = splitTitle(rawTitle);
  const y = yearHint || sp.year;
  let out = { tmdb: 0, poster: "", backdrop: "", rating: 0 };
  try{
    const d = await (await fetch(TDB + "/search/movie?query=" + encodeURIComponent(sp.name) + "&language=en&page=1" + (y ? "&year=" + y : ""))).json();
    const rs = d.results || [];
    const r0 = rs.filter(r => r.poster_path)[0] || rs[0];
    if(r0) out = { tmdb: r0.id, poster: img(r0.poster_path, "w342"), backdrop: img(r0.backdrop_path, "w780"), backdropLg: img(r0.backdrop_path, "w1280"), rating: r0.vote_average || 0 };
  }catch(e){}
  // cache hits only — misses retry next view (self-healing on flaky networks)
  if(out.tmdb) artCache.set(bid, out);
  return out;
}
async function enrich(items, years){
  await Promise.all(items.map(async it => {
    const yh = yearOfItem(it, years);
    it._year = yh;
    it._art = await matchArt(it.id, it.title && it.title.rendered, yh);
  }));
  return items;
}

// ---------- servers (bluray7's names, proven embeds) ----------
const SERVERS = ["VIDSRC", "VIDLINK", "VIDFAST", "AZUTE", "Vidsrc HD"];
function embUrl(srv, tmdb){
  if(srv === "VIDSRC") return "https://vidsrc.cc/v2/embed/movie/" + tmdb;
  if(srv === "VIDLINK") return "https://vidlink.pro/movie/" + tmdb;
  if(srv === "VIDFAST") return "https://vidfast.pro/movie/" + tmdb;
  if(srv === "AZUTE") return "https://vidrock.to/movie/" + tmdb;
  return "https://braflix.dev/embed/movie/" + tmdb;
}
function getServer(){ try{ const s = localStorage.getItem(LS_SRV); if(s && SERVERS.indexOf(s) >= 0) return s; }catch(e){} return "Vidsrc HD"; }
function setServer(n){ try{ localStorage.setItem(LS_SRV, n); }catch(e){} }
function pickStart(id, preferred){ return preferred; }

// ---------- shared bits ----------
function b7Head(active){
  const t = (id, label, href) => '<a class="' + (id === active ? "on" : "") + '" href="' + href + '">' + label + '</a>';
  return '<div class="rv-hd"><a class="rv-brand" href="#/b7/"><span class="b7-mark">B7</span><b>BluRay7</b></a>' +
    '<nav class="rv-hnav">' + t("home", "Home", "#/b7/") + t("movies", "Movies", "#/b7/movies") + t("search", "Search", "#/b7/search") + '</nav>' +
    '<a class="rv-hsearch" href="#/b7/search" aria-label="Search"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg></a></div>';
}
function b7Foot(){
  return '<footer class="rv-foot"><p>B7 does not host any files. Titles are indexed from public sources \u2014 media stays on third-party platforms.</p><p class="rv-fsub">If a server fails, tap \u2039 / \u203a to try the next one.</p></footer>';
}
function shellOpen(active){
  return '<div class="rv b7">' + (window.ESM_Ads ? ESM_Ads.slot("top") : "") + (window.ESM_cinemaBar ? window.ESM_cinemaBar("b7") : "") + b7Head(active);
}
function loadHtml(msg){
  return '<div class="rv-load"><div class="rv-spin"></div><p>' + esc(msg || "Loading\u2026") + '</p></div>';
}
function errHtml(msg){
  return '<div class="rv-err"><h2>Something went wrong</h2><p>' + esc(msg || "Refresh the page or try again.") + '</p><p><button class="rv-btn" id="b7Retry">Retry</button></p></div>';
}
function wireRetry(fn){ const b = document.getElementById("b7Retry"); if(b) b.onclick = fn; }
function cardHtml(it){
  const t = splitTitle(it.title && it.title.rendered);
  const a = it._art || {};
  return '<a class="rv-card" href="#/b7/movie/' + it.id + '"><span class="rv-post">' +
    (a.poster ? '<img src="' + esc(a.poster) + '" alt="' + esc(t.name) + '" loading="lazy">' : '<span class="rv-castno">?</span>') + '</span>' +
    '<span class="rv-ct">' + esc(t.name) + '</span>' +
    '<span class="rv-cm">' + (a.rating ? "\u2605 " + Number(a.rating).toFixed(1) + " \u00b7 " : "") + esc(it._year || "") + '</span></a>';
}
function gridHtml(items){
  if(!items.length) return '<p class="b7-count">No titles found.</p>';
  return '<div class="rv-railwrap"><div class="rv-grid">' + items.map(cardHtml).join("") + "</div></div>";
}
function pgHtml(base, page, pages){
  if(pages < 2) return "";
  const link = p => base + (base.indexOf("?") >= 0 ? "&" : "?") + "page=" + p;
  return '<div class="b7-pg">' +
    (page > 1 ? '<a class="rv-btn rv-btndim" href="#' + link(page - 1) + '">\u2039 Prev</a>' : '<span class="rv-btn rv-btndim off">\u2039 Prev</span>') +
    '<span class="b7-pgnum">Page ' + page + " of " + pages + "</span>" +
    (page < pages ? '<a class="rv-btn rv-btndim" href="#' + link(page + 1) + '">Next \u203a</a>' : "") + "</div>";
}

// ---------- hero ----------
let heroTimer = 0;
function heroStop(){ if(heroTimer){ clearInterval(heroTimer); heroTimer = 0; } }
function heroHtml(slides){
  if(!slides.length) return "";
  const one = (it, i) => {
    const t = splitTitle(it.title && it.title.rendered);
    const a = it._art || {};
    return '<div class="rv-slide' + (i === 0 ? " on" : "") + '" data-b7-slide="' + i + '">' +
    (a.backdropLg ? '<img class="rv-bd" src="' + esc(a.backdropLg) + '" alt="">' : "") +
    '<div class="rv-vig"></div>' +
    '<div class="rv-heroin"><h1>' + esc(t.name) + '</h1>' +
    '<div class="rv-facts"><span class="rv-match">' + (a.rating ? Math.round(Number(a.rating) * 10) + "% Match" : "New") + '</span><span>' + esc(it._year || "") + '</span><span>Movie</span><span class="rv-hd">HD</span></div>' +
    (it._ov ? '<p class="rv-ov">' + esc(it._ov.slice(0, 160)) + '</p>' : "") +
    '<div class="rv-cta"><a class="rv-btn" href="#/b7/watch/' + it.id + '"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M7 4.87v14.26c0 .8.87 1.28 1.54.85l11.2-7.13a1 1 0 0 0 0-1.7L8.54 4.02C7.87 3.6 7 4.07 7 4.87Z"></path></svg><span>Play</span></a>' +
    '<a class="rv-btn rv-btndim" href="#/b7/movie/' + it.id + '"><span>More Info</span></a></div></div></div>';
  };
  return '<section class="rv-hero" id="b7Hero">' + slides.map(one).join("") +
    '<div class="rv-dots">' + slides.map((s, i) => '<button aria-label="slide" data-b7-dot="' + i + '" class="' + (i === 0 ? "on" : "") + '"></button>').join("") + "</div></section>";
}
function wireHero(t){
  heroStop();
  const root = document.getElementById("b7Hero"); if(!root) return;
  const slides = [...root.querySelectorAll("[data-b7-slide]")];
  const dots = [...root.querySelectorAll("[data-b7-dot]")];
  if(slides.length < 2) return;
  let cur = 0;
  const show = i => {
    cur = (i + slides.length) % slides.length;
    slides.forEach((s, k) => s.classList.toggle("on", k === cur));
    dots.forEach((d, k) => d.classList.toggle("on", k === cur));
  };
  dots.forEach(d => { d.onclick = () => show(Number(d.getAttribute("data-b7-dot"))); });
  heroTimer = setInterval(() => { if(t !== tok){ heroStop(); return; } show(cur + 1); }, 8000);
}

// ----- home -----
async function showHome(page){
  const t = ++tok;
  heroStop();
  viewEl().innerHTML = shellOpen("home") + '<div id="b7Body">' + loadHtml("Loading movies\u2026") + "</div>" + b7Foot() + "</div>";
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  try{
    const [gm, yl] = await Promise.all([b7Genres(), b7Years()]);
    if(t !== tok) return;
    const res = await b7paged("/movies?per_page=" + PER + "&page=" + page + "&_fields=id,title,genres,dtyear,dtquality,date,content");
    if(t !== tok) return;
    res.items.forEach(it => { it._ov = stripTags(it.content && it.content.rendered).slice(0, 200); });
    await enrich(res.items, yl);
    if(t !== tok) return;
    const b = document.getElementById("b7Body");
    if(!b) return;
    b.innerHTML = heroHtml(res.items.slice(0, 5)) +
      '<section class="rv-sec"><div class="rv-sechd"><h2>Latest Movies</h2><a class="b7-more" href="#/b7/movies">View all \u203a</a></div>' +
      gridHtml(res.items) + "</section>" + pgHtml("/b7/", page, res.pages);
    wireHero(t);
  }catch(e){ if(t === tok){ const b = document.getElementById("b7Body"); if(b){ b.innerHTML = errHtml("Could not load the catalog."); wireRetry(() => showHome(page)); } } }
}

// ----- browse (genre + year filters) -----
async function showBrowse(qp){
  const t = ++tok;
  heroStop();
  const page = Math.max(1, parseInt(qp.page || "1", 10) || 1);
  const genre = String(qp.genre || "");
  const year = String(qp.year || "");
  viewEl().innerHTML = shellOpen("movies") + '<div id="b7Body">' + loadHtml("Loading movies\u2026") + "</div>" + b7Foot() + "</div>";
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  try{
    const [gm, yl] = await Promise.all([b7Genres(), b7Years()]);
    if(t !== tok) return;
    const base = "/b7/movies" + ((genre || year) ? "?" + (genre ? "genre=" + genre : "") + (genre && year ? "&" : "") + (year ? "year=" + year : "") : "");
    let api = "/movies?per_page=" + PER + "&page=" + page + "&_fields=id,title,genres,dtyear,dtquality,date";
    if(genre) api += "&genres=" + encodeURIComponent(genre);
    if(year) api += "&dtyear=" + encodeURIComponent(year);
    const res = await b7paged(api);
    if(t !== tok) return;
    await enrich(res.items, yl);
    if(t !== tok) return;
    const chips = ['<a class="b7-chip' + (!genre ? " on" : "") + '" href="#/b7/movies' + (year ? "?year=" + year : "") + '">All</a>'] +
      gList.filter(g => (g.count || 0) > 8).map(g =>
        '<a class="b7-chip' + (String(g.id) === genre ? " on" : "") + '" href="#/b7/movies?genre=' + g.id + (year ? "&year=" + year : "") + '">' + esc(g.name) + "</a>").join("");
    const yearsel = '<label>Year <select id="b7Year"><option value="">All years</option>' +
      yl.map(y => '<option value="' + y.id + '"' + (String(y.id) === year ? " selected" : "") + ">" + esc(y.name) + " (" + y.count + ")</option>").join("") + "</select></label>";
    const b = document.getElementById("b7Body");
    if(!b) return;
    b.innerHTML = '<section class="rv-sec"><div class="rv-sechd"><h2>Browse Movies</h2></div>' +
      '<div class="b7-chips">' + chips + '</div><div class="b7-ctl">' + yearsel + "</div>" +
      gridHtml(res.items) + "</section>" + pgHtml(base || "/b7/movies", page, res.pages);
    const ys = document.getElementById("b7Year");
    if(ys) ys.onchange = () => {
      location.hash = "#/b7/movies" + (ys.value || genre ? "?" + (genre ? "genre=" + genre : "") + (genre && ys.value ? "&" : "") + (ys.value ? "year=" + ys.value : "") : "");
    };
  }catch(e){ if(t === tok){ const b = document.getElementById("b7Body"); if(b){ b.innerHTML = errHtml("Could not load the catalog."); wireRetry(() => showBrowse(qp)); } } }
}

// ----- search -----
async function showSearch(q){
  const t = ++tok;
  heroStop();
  viewEl().innerHTML = shellOpen("search") + '<div id="b7Body">' +
    '<div class="b7-search"><input id="b7Q" type="search" placeholder="Search movies\u2026" value="' + esc(q) + '"><button class="rv-btn" id="b7Go"><span>Search</span></button></div>' +
    '<div id="b7Res">' + (q ? loadHtml("Searching\u2026") : '<p class="b7-count">Type a title above. The whole BluRay7 catalog is searchable.</p>') + "</div></div>" + b7Foot() + "</div>";
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  const qi = document.getElementById("b7Q");
  const go = () => { const v = qi ? qi.value.trim() : ""; location.hash = "#/b7/search" + (v ? "?q=" + encodeURIComponent(v) : ""); };
  const gb = document.getElementById("b7Go");
  if(gb) gb.onclick = go;
  if(qi) qi.onkeydown = e => { if(e.key === "Enter"){ e.preventDefault(); go(); } };
  if(!q) return;
  try{
    const yl = await b7Years();
    if(t !== tok) return;
    const res = await b7paged("/movies?search=" + encodeURIComponent(q) + "&per_page=" + PER + "&page=1&_fields=id,title,genres,dtyear,dtquality,date");
    if(t !== tok) return;
    await enrich(res.items, yl);
    if(t !== tok) return;
    const box = document.getElementById("b7Res");
    if(box) box.innerHTML = '<p class="b7-count">' + res.items.length + ' result' + (res.items.length === 1 ? "" : "s") + ' for \u201c' + esc(q) + "\u201d</p>" + gridHtml(res.items);
  }catch(e){ if(t === tok){ const box = document.getElementById("b7Res"); if(box){ box.innerHTML = errHtml("Search failed."); wireRetry(() => showSearch(q)); } } }
}

// ----- detail -----
async function showDetail(id){
  const t = ++tok;
  heroStop();
  viewEl().innerHTML = shellOpen("") + '<div id="b7Body">' + loadHtml() + "</div>" + b7Foot() + "</div>";
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  try{
    const [gm, yl, qm, it] = await Promise.all([b7Genres(), b7Years(), b7Quality(), b7get("/movies/" + id)]);
    if(t !== tok) return;
    const sp = splitTitle(it.title && it.title.rendered);
    const yh = yearOfItem(it, yl);
    const art = await matchArt(it.id, it.title && it.title.rendered, yh);
    if(t !== tok) return;
    let runtime = "", trating = art.rating;
    if(art.tmdb){
      try{
        const d = await (await fetch(TDB + "/movie/" + art.tmdb + "?language=en")).json();
        if(d){ if(d.runtime) runtime = d.runtime + " min"; if(d.vote_average) trating = d.vote_average; }
      }catch(e){}
    }
    if(t !== tok) return;
    const gnames = (it.genres || []).map(g => gm[g]).filter(Boolean);
    const cast = await b7Names("dtcast", it.dtcast || []);
    if(t !== tok) return;
    const dir = await b7Names("dtdirector", it.dtdirector || []);
    if(t !== tok) return;
    const qnames = (it.dtquality || []).map(q => qm[q]).filter(Boolean);
    const ov = stripTags(it.content && it.content.rendered);
    let rel = [];
    try{
      const r = await b7get("/movies?per_page=13&exclude=" + id + (it.genres && it.genres.length ? "&genres=" + it.genres[0] : "") + "&_fields=id,title,genres,dtyear,date");
      rel = r.slice(0, 12);
      await enrich(rel, yl);
    }catch(e){}
    if(t !== tok) return;
    const b = document.getElementById("b7Body");
    if(!b) return;
    b.innerHTML =
      '<div class="rv-det">' + (art.backdropLg ? '<img class="rv-detbd" src="' + esc(art.backdropLg) + '" alt="">' : "") + '<div class="rv-detvig"></div>' +
      '<div class="rv-detmain">' +
      (art.poster ? '<img class="rv-detpost" src="' + esc(art.poster) + '" alt="' + esc(sp.name) + '">' : "") +
      '<div class="rv-detinfo"><h1>' + esc(sp.name) + "</h1>" +
      '<p class="rv-detmeta">' + (trating ? '<span class="rv-match">' + Math.round(Number(trating) * 10) + "% Match</span>" : "") +
      "<span>" + esc(yh || "") + "</span>" + (runtime ? "<span>" + esc(runtime) + "</span>" : "") +
      (qnames.length ? '<span class="rv-hd">' + esc(qnames[0]) + "</span>" : "") + "</p>" +
      (gnames.length ? '<p class="rv-detgenres">' + esc(gnames.join(" \u00b7 ")) + "</p>" : "") +
      '<div class="rv-detbtns"><a class="rv-btn" href="#/b7/watch/' + it.id + '"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M7 4.87v14.26c0 .8.87 1.28 1.54.85l11.2-7.13a1 1 0 0 0 0-1.7L8.54 4.02C7.87 3.6 7 4.07 7 4.87Z"></path></svg><span>Watch Now</span></a>' +
      (art.tmdb ? '<a class="rv-btn rv-btndim" href="https://mediatv.trendingpie.com?id=' + art.tmdb + '" target="_blank" rel="noopener"><span>Download</span></a>' : "") + "</div>" +
      (ov ? '<p class="rv-ovfull">' + esc(ov) + "</p>" : "") +
      (dir.length ? '<p class="b7-detmeta">Director: ' + esc(dir.join(", ")) + "</p>" : "") +
      "</div></div></div>" +
      (cast.length ? '<section class="rv-sec"><div class="rv-sechd"><h2>Cast</h2></div><div style="padding:0 16px">' +
        cast.slice(0, 18).map(c => '<span class="b7-tag">' + esc(c) + "</span>").join("") + "</div></section>" : "") +
      (rel.length ? '<section class="rv-sec"><div class="rv-sechd"><h2>More Like This</h2></div>' + gridHtml(rel) + "</section>" : "");
  }catch(e){ if(t === tok){ const b = document.getElementById("b7Body"); if(b){ b.innerHTML = errHtml("Title not found."); wireRetry(() => showDetail(id)); } } }
}

// ----- watch -----
async function showWatch(id, qs){
  const t = ++tok;
  heroStop();
  const qp = qsParse(qs);
  viewEl().innerHTML = shellOpen("") + '<div id="b7Body">' + loadHtml("Loading player\u2026") + "</div>" + b7Foot() + "</div>";
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  try{
    const [yl, it] = await Promise.all([b7Years(), b7get("/movies/" + id + "?_fields=id,title,dtyear")]);
    if(t !== tok) return;
    const sp = splitTitle(it.title && it.title.rendered);
    const art = await matchArt(it.id, it.title && it.title.rendered, yearOfItem(it, yl));
    if(t !== tok) return;
    if(!art.tmdb){
      const b = document.getElementById("b7Body");
      if(b) b.innerHTML = errHtml("No playable source matched this title.");
      wireRetry(() => showWatch(id, qs));
      return;
    }
    const b = document.getElementById("b7Body");
    if(!b) return;
    const startName = pickStart(it.id, qp.server && SERVERS.indexOf(qp.server) >= 0 ? qp.server : getServer());
    b.innerHTML = '<p class="rv-back"><a href="#/b7/movie/' + it.id + '">\u2039 Back to details</a></p>' +
      '<div class="rv-stage"><iframe id="b7Frame" title="player" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen></iframe>' +
      '<div class="rv-stat" id="b7Stat">Finding the best server\u2026</div></div>' +
      (window.ESM_Ads ? ESM_Ads.slot("player") : "") +
      '<div class="rv-info">' + (art.poster ? '<img class="rv-infopost" src="' + esc(art.poster) + '" alt="">' : "") +
      "<div><h1>" + esc(sp.name) + "</h1>" +
      '<p class="rv-meta">' + esc(sp.year || "") + (art.rating ? " \u00b7 \u2605 " + Number(art.rating).toFixed(1) : "") + "</p></div></div>" +
      '<div class="rv-srvrow"><button class="rv-arrow" id="b7Prev" aria-label="Previous server">\u2039</button>' +
      '<div class="rv-srvs" id="b7Srvs">' + SERVERS.map(n => '<button class="rv-srv' + (n === startName ? " on" : "") + '" data-b7-srv="' + esc(n) + '">' + esc(n) + "</button>").join("") + "</div>" +
      '<button class="rv-arrow" id="b7Next" aria-label="Next server">\u203a</button></div>' +
      '<p class="rv-note">Server: <b id="b7SrvName">' + esc(startName) + '</b> \u00b7 If it fails, tap \u2039 / \u203a.</p>';
    let cur = startName;
    const stat = m => { const el = document.getElementById("b7Stat"); if(el) el.textContent = m; };
    const frame = () => document.getElementById("b7Frame");
    function mark(on){
      document.querySelectorAll("#b7Srvs .rv-srv").forEach(x => x.classList.toggle("on", x.getAttribute("data-b7-srv") === on));
      const nm = document.getElementById("b7SrvName"); if(nm) nm.textContent = on;
    }
    function play(name){
      cur = name; mark(name); setServer(name);
      stat("Loading " + name + "\u2026");
      const f = frame();
      if(f) f.src = embUrl(name, art.tmdb);
    }
    const prev = document.getElementById("b7Prev");
    const next = document.getElementById("b7Next");
    if(prev) prev.onclick = () => play(SERVERS[(SERVERS.indexOf(cur) + SERVERS.length - 1) % SERVERS.length]);
    if(next) next.onclick = () => play(SERVERS[(SERVERS.indexOf(cur) + 1) % SERVERS.length]);
    const box = document.getElementById("b7Srvs");
    if(box) box.onclick = ev => {
      const x = ev.target && ev.target.closest ? ev.target.closest("[data-b7-srv]") : null;
      if(x) play(x.getAttribute("data-b7-srv"));
    };
    const fr0 = frame();
    if(fr0){
      fr0.onload = () => { if(t === tok) stat("Playing via " + cur); };
      fr0.onerror = () => { if(t === tok) stat(cur + " failed \u2014 tap \u203a for the next server."); };
    }
    play(startName);
  }catch(e){ if(t === tok){ const b = document.getElementById("b7Body"); if(b){ b.innerHTML = errHtml("Could not load this title."); wireRetry(() => showWatch(id, qs)); } } }
}

// ---------- route ----------
function route(path, qs){
  heroStop();
  const sub = path.replace(/^\/b7\/?/, "/");
  const qp = qsParse(qs);
  if(sub === "/" || sub === "") return showHome(Math.max(1, parseInt(qp.page || "1", 10) || 1));
  if(sub === "/movies") return showBrowse(qp);
  if(sub === "/search") return showSearch(qp.q || "");
  let m = sub.match(/^\/movie\/(\d+)\/?$/);
  if(m) return showDetail(m[1]);
  m = sub.match(/^\/watch\/(\d+)\/?$/);
  if(m) return showWatch(m[1], qs);
  return showHome(1);
}
window.ESM_B7 = { route: route };
})();


/* ---------- KRX18 (krx18.com-style adult movies clone, movies only, NO bottom nav) ----------
   STUDY (2026-12-09): krx18.com = WordPress dooplay 2.5.22, movies-only erotic catalog.
   - Their WP REST hides the movies post type (only post/page/attachment in /wp/v2/types),
     and /wp-json/dooplay/search needs a logged-in cookie (403 for guests) — so the catalog
     is read by scraping their HTML through superFetch (CORS-proof) + DOMParser.
   - Player API IS open + keyless: GET /wp-json/dooplayer/v2/{postID}/movie/{1,2} returns
     {"embed_url","type":"iframe"} — Server 1 = playkrx18.site, Server 2 = mov18plus.cloud.
   - Posters/backdrops on cdnupload.com load fine in <img> (no hotlink block).
   - Pagination: /movies/page/N/ (300+ pages), /genre/<slug>/page/N/; search via /?s=<q>.
   - 18+: reuses the PinayClub18+ verified flag (esm_age_ok, same device memory).
   Vendored here (single tracked file) per the MGit lesson — same as LiveTV/Rive/B7. */
(() => {
const KX = "https://krx18.com";
const LS_SRV = "esm_krx_srv2"; // v50: new key drops the old sticky Server 1 choice (Server 1 blocks foreign domains)
const ART = "data:image/jpeg;base64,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";
const LOGO = "data:image/jpeg;base64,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";
const viewEl = () => document.getElementById("bxView");
const esc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
let tok = 0;
function qsParse(qs){ const o = {}; (qs || "").replace(/^\?/, "").split("&").forEach(p => { const k = p.split("="); if(k[0]) o[decodeURIComponent(k[0])] = decodeURIComponent(k[1] || ""); }); return o; }
let _tx = null;
function dec(s){ try{ _tx = _tx || document.createElement("textarea"); _tx.innerHTML = String(s == null ? "" : s); return _tx.value; }catch(e){ return String(s == null ? "" : s); } }
function stripTags(s){ return dec(String(s || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim()); }
function pretty(s){ try{ return dec(decodeURIComponent(String(s || "").replace(/\+/g, " "))).replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim().replace(/\b\w/g, c => c.toUpperCase()); }catch(e){ return String(s || ""); } }

// runtime style: hide bottom nav in kx-mode (user req: no nav bar for KRX18) + KX badge
if(!document.getElementById("esmKxCss")){ try{ const st = document.createElement("style"); st.id = "esmKxCss"; st.textContent = "body.kx-mode .bnav{display:none}\n.kx-mark{display:inline-flex;align-items:center;justify-content:center;min-width:30px;height:30px;padding:0 7px;border-radius:9px;background:linear-gradient(135deg,#e11d48,#7f1d1d);color:#fff;font-weight:800;font-size:15px;letter-spacing:.04em}\n.esm-gate-krx{position:relative}\n.kx-cardlogo{position:absolute;top:0;left:0;width:100%;aspect-ratio:3/4;display:flex;align-items:center;justify-content:center;pointer-events:none}\n.kx-cardlogo img{width:86%!important;aspect-ratio:auto!important;object-fit:contain!important;background:none!important}\n"; document.head.appendChild(st); }catch(e){} }

const GENRES = ["xxx", "eng-sub", "korea", "philippines", "japan", "usa", "thailand", "taiwan", "china", "france", "germany", "italy", "spain", "uk", "canada", "australia", "india", "indonesia", "russia", "singapore", "poland", "netherlands", "belgium", "denmark", "switzerland"];

// ---------- 18+ gate (shares the PinayClub18+ verified flag) ----------
function kxAgeOk(){ try{ if(localStorage.getItem("esm_age_ok") === "1") return true; }catch(e){} try{ if(sessionStorage.getItem("esm_age_ok") === "1") return true; }catch(e){} return false; }
function kxRemember(){ try{ localStorage.setItem("esm_age_ok", "1"); }catch(e){} try{ sessionStorage.setItem("esm_age_ok", "1"); }catch(e){} }
let curPath = "/krx/", curQs = "";
function kxGate(after){
  const old = document.getElementById("esmAgeKx");
  if(old) old.remove();
  const bg = document.createElement("div");
  bg.id = "esmAgeKx";
  bg.className = "esm-cred-bg";
  bg.setAttribute("role", "dialog");
  bg.setAttribute("aria-modal", "true");
  bg.innerHTML = '<div class="esm-cred"><h3>Are you 18?</h3>'
    + '<p>You must be 18 years old or above to enter KRX18.</p>'
    + '<button type="button" id="esmAgeKxYes">Yes, I am 18+</button>'
    + '<button type="button" id="esmAgeKxNo">No, take me back</button></div>';
  document.body.appendChild(bg);
  document.getElementById("esmAgeKxYes").onclick = () => { bg.remove(); kxRemember(); if(after){ try{ after(); }catch(e){} } else { route(curPath, curQs); } };
  document.getElementById("esmAgeKxNo").onclick = () => { bg.remove(); location.hash = "#/"; };
}
function gateEntry(){ kxGate(() => { location.hash = "#/krx/"; }); }

// ---------- catalog scraping ----------
// data loader: Perchance superFetch -> Cloudflare /proxy -> direct
// (superFetch alone fails on the deployed worker domain — same lesson as LiveTV)
async function kxText(url){
  try{
    const rf = (window.root && window.root.superFetch) || window.superFetch || (typeof root !== "undefined" ? root.superFetch : null);
    if(rf){ const r = await rf(url); if(r && r.ok){ const t = await r.text(); if(t && t.length > 200) return t; } }
  }catch(e){}
  try{
    const pr = await fetch("/proxy?url=" + encodeURIComponent(url), { credentials: "omit" });
    if(pr.ok){ const t = await pr.text(); if(t && t.length > 200) return t; }
  }catch(e){}
  const r2 = await fetch(url, { credentials: "omit" });
  if(!r2.ok) throw new Error("KRX " + r2.status);
  return r2.text();
}
const seen = new Map();
function parseArts(html, featOnly){
  const out = [];
  let doc = null;
  try{ doc = new DOMParser().parseFromString(html, "text/html"); }catch(e){ return out; }
  doc.querySelectorAll("article.item, article.w_item_b").forEach(a => {
    if(a.classList && a.classList.contains("dp-ad-item")) return; // injected ad card, not a title
    const aid = a.id || "";
    if(featOnly && aid.indexOf("post-featured-") !== 0) return;
    const mId = (aid.match(/(\d+)\s*$/) || [])[1] || "";
    const link = a.querySelector("a[href*='/movies/']");
    const href = link ? (link.getAttribute("href") || "") : "";
    if(href.indexOf("?movies=") >= 0) return; // ad link, not a title
    const mSl = (href.match(/\/movies\/([^\/?#]+)/) || [])[1] || "";
    if(!mSl) return;
    const slug = decodeURIComponent(mSl).replace(/\/$/, "");
    const h3a = a.querySelector("h3 a");
    const h3 = a.querySelector("h3");
    const im0 = a.querySelector("img");
    const sp = a.querySelector(".data span, span.year");
    const rt = a.querySelector(".rating, .wextra b");
    const im = a.querySelector(".poster img, .image img") || im0;
    const it = { id: mId, slug: slug, title: dec(h3a ? h3a.textContent.trim() : (h3 ? h3.textContent.trim() : (im0 && im0.getAttribute("alt")) || pretty(slug))), year: sp ? sp.textContent.trim() : "", rating: rt ? rt.textContent.trim() : "", poster: im ? (im.getAttribute("src") || "") : "" };
    if(it.poster && it.poster.indexOf("http") !== 0) it.poster = KX + it.poster;
    if(!seen.has(slug)) seen.set(slug, it);
    out.push(it);
  });
  const u = [], have = {};
  out.forEach(it => { if(!have[it.slug]){ have[it.slug] = 1; u.push(it); } });
  return u;
}
function pagMax(html, base){
  let mx = 1;
  const eB = base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(eB + "page/(\\d+)/", "g");
  let m;
  while((m = re.exec(html))) mx = Math.max(mx, parseInt(m[1], 10));
  return mx;
}
const detCache = new Map();
async function kxDetail(slug){
  if(detCache.has(slug)) return detCache.get(slug);
  const html = await kxText(KX + "/movies/" + slug + "/");
  let doc = null;
  try{ doc = new DOMParser().parseFromString(html, "text/html"); }catch(e){}
  const ogm = doc ? doc.querySelector("meta[property='og:image']") : null;
  const og = ogm ? (ogm.getAttribute("content") || "") : "";
  const post = (html.match(/data-post='(\d+)'/) || [])[1] || "";
  let desc = "";
  if(doc){ const d = doc.querySelector("[itemprop='description']"); if(d) desc = stripTags(d.textContent).slice(0, 600); }
  const year = (html.match(/"datePublished":\s*"(\d{4})/) || [])[1] || "";
  const cast = [], genres = [];
  if(doc){
    doc.querySelectorAll("a[href*='/cast/']").forEach(a => { const s = ((a.getAttribute("href") || "").match(/\/cast\/([^\/?#]+)/) || [])[1] || ""; if(s && cast.indexOf(s) < 0 && cast.length < 24) cast.push(s); });
    doc.querySelectorAll("a[href*='/genre/']").forEach(a => { const t = (a.textContent || "").trim(); if(t && genres.indexOf(t) < 0 && genres.length < 12) genres.push(t); });
  }
  const rel = parseArts(html).filter(x => x.slug !== slug).slice(0, 12);
  if(rel.length < 4){ try{ const lh = await kxText(KX + "/movies/"); parseArts(lh).filter(x => x.slug !== slug && !rel.some(r => r.slug === x.slug)).slice(0, 12 - rel.length).forEach(x => rel.push(x)); }catch(e){} }
  const base = seen.get(slug) || { slug: slug, title: pretty(slug), year: year, rating: "", poster: "" };
  const d = { slug: slug, post: post, title: base.title, year: year || base.year, rating: base.rating, poster: base.poster, backdrop: og, desc: desc, cast: cast, genres: genres, rel: rel };
  detCache.set(slug, d);
  return d;
}

// ---------- servers (krx18's own names, resolved via their open player API) ----------
// Server 2 (mov18plus) first + default: Server 1 (playkrx18) refuses playback on
// foreign domains ("The domain does not allow playback!"). v50: iframe reverted
// to the proven Sine/Movy pattern (NO sandbox — sandbox broke Server 2's player).
const SERVERS = ["Server 2", "Server 1"];
// NOTE: API source numbers are fixed by NAME (Server 1 -> 1, Server 2 -> 2),
// NOT by SERVERS order — the display order changed to prefer Server 2.
const SRV_NUM = { "Server 1": 1, "Server 2": 2 };
async function resolveSrv(post, n){
  const u = KX + "/wp-json/dooplayer/v2/" + post + "/movie/" + n;
  try{
    const rf = (window.root && window.root.superFetch) || window.superFetch || (typeof root !== "undefined" ? root.superFetch : null);
    if(rf){ const r = await rf(u); if(r && r.ok){ const j = await r.json(); if(j && j.embed_url) return j.embed_url; } }
  }catch(e){}
  try{
    const pr = await fetch("/proxy?url=" + encodeURIComponent(u), { credentials: "omit" });
    if(pr.ok){ const j = await pr.json(); if(j && j.embed_url) return j.embed_url; }
  }catch(e){}
  const r2 = await fetch(u, { credentials: "omit" });
  if(!r2.ok) throw new Error("srv " + r2.status);
  const j2 = await r2.json();
  return j2.embed_url || "";
}
function getServer(){ try{ const s = localStorage.getItem(LS_SRV); if(s && SERVERS.indexOf(s) >= 0) return s; }catch(e){} return "Server 2"; }
function setServer(n){ try{ localStorage.setItem(LS_SRV, n); }catch(e){} }

// ---------- shared bits (rv/b7 styling, kx ids) ----------
function kxHead(active){
  const t = (id, label, href) => '<a class="' + (id === active ? "on" : "") + '" href="' + href + '">' + label + "</a>";
  return '<div class="rv-hd"><a class="rv-brand" href="#/krx/"><span class="kx-mark">KX</span><b>KRX18</b></a>' +
    '<nav class="rv-hnav">' + t("home", "Home", "#/krx/") + t("movies", "Movies", "#/krx/movies") + t("search", "Search", "#/krx/search") + '</nav>' +
    '<a class="rv-hsearch" href="#/krx/search" aria-label="Search"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg></a></div>';
}
function kxFoot(){
  return '<footer class="rv-foot"><p>KRX18 section is 18+ only. Titles are indexed from public sources \u2014 media stays on third-party platforms.</p><p class="rv-fsub">If a server fails, tap \u2039 / \u203a to try the next one.</p></footer>';
}
function shellOpen(active){
  return '<div class="rv kx">' + (window.ESM_Ads ? ESM_Ads.slot("top") : "") + (window.ESM_cinemaBar ? window.ESM_cinemaBar("krx") : "") + kxHead(active);
}
function loadHtml(msg){
  return '<div class="rv-load"><div class="rv-spin"></div><p>' + esc(msg || "Loading\u2026") + "</p></div>";
}
function errHtml(msg){
  return '<div class="rv-err"><h2>Something went wrong</h2><p>' + esc(msg || "Refresh the page or try again.") + '</p><p><button class="rv-btn" id="kxRetry">Retry</button></p></div>';
}
function wireRetry(fn){ const b = document.getElementById("kxRetry"); if(b) b.onclick = fn; }
function cardHtml(it){
  return '<a class="rv-card" href="#/krx/movie/' + esc(it.slug) + '"><span class="rv-post">' +
    (it.poster ? '<img src="' + esc(it.poster) + '" alt="' + esc(it.title) + '" loading="lazy">' : '<span class="rv-castno">?</span>') + "</span>" +
    '<span class="rv-ct">' + esc(it.title) + "</span>" +
    '<span class="rv-cm">' + (it.rating && it.rating !== "0" ? "\u2605 " + esc(it.rating) + " \u00b7 " : "") + esc(it.year || "") + "</span></a>";
}
function gridHtml(items){
  if(!items.length) return '<p class="b7-count">No titles found.</p>';
  return '<div class="rv-railwrap"><div class="rv-grid">' + items.map(cardHtml).join("") + "</div></div>";
}
function pgHtml(base, page, pages){
  if(pages < 2) return "";
  const link = p => base + (base.indexOf("?") >= 0 ? "&" : "?") + "page=" + p;
  return '<div class="b7-pg">' +
    (page > 1 ? '<a class="rv-btn rv-btndim" href="#' + link(page - 1) + '">\u2039 Prev</a>' : '<span class="rv-btn rv-btndim off">\u2039 Prev</span>') +
    '<span class="b7-pgnum">Page ' + page + " of " + pages + "</span>" +
    (page < pages ? '<a class="rv-btn rv-btndim" href="#' + link(page + 1) + '">Next \u203a</a>' : "") + "</div>";
}

// ---------- hero ----------
let heroTimer = 0;
function heroStop(){ if(heroTimer){ clearInterval(heroTimer); heroTimer = 0; } }
function heroHtml(slides){
  if(!slides.length) return "";
  const one = (it, i) => {
    const bd = it._bd || it.poster;
    return '<div class="rv-slide' + (i === 0 ? " on" : "") + '" data-kx-slide="' + i + '">' +
    (bd ? '<img class="rv-bd" src="' + esc(bd) + '" alt="">' : "") +
    '<div class="rv-vig"></div>' +
    '<div class="rv-heroin"><h1>' + esc(it.title) + "</h1>" +
    '<div class="rv-facts"><span class="rv-match">' + (it.rating && it.rating !== "0" ? "\u2605 " + esc(it.rating) : "18+") + "</span><span>" + esc(it.year || "") + '</span><span>Movie</span><span class="rv-hd">HD</span></div>' +
    '<div class="rv-cta"><a class="rv-btn" href="#/krx/watch/' + esc(it.slug) + '"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M7 4.87v14.26c0 .8.87 1.28 1.54.85l11.2-7.13a1 1 0 0 0-1.7L8.54 4.02C7.87 3.6 7 4.07 7 4.87Z"></path></svg><span>Play</span></a>' +
    '<a class="rv-btn rv-btndim" href="#/krx/movie/' + esc(it.slug) + '"><span>More Info</span></a></div></div></div>';
  };
  return '<section class="rv-hero" id="kxHero">' + slides.map(one).join("") +
    '<div class="rv-dots">' + slides.map((s, i) => '<button aria-label="slide" data-kx-dot="' + i + '" class="' + (i === 0 ? "on" : "") + '"></button>').join("") + "</div></section>";
}
function wireHero(t){
  heroStop();
  const root = document.getElementById("kxHero"); if(!root) return;
  const slides = [...root.querySelectorAll("[data-kx-slide]")];
  const dots = [...root.querySelectorAll("[data-kx-dot]")];
  if(slides.length < 2) return;
  let cur = 0;
  const show = i => {
    cur = (i + slides.length) % slides.length;
    slides.forEach((s, k) => s.classList.toggle("on", k === cur));
    dots.forEach((d, k) => d.classList.toggle("on", k === cur));
  };
  dots.forEach(d => { d.onclick = () => show(Number(d.getAttribute("data-kx-dot"))); });
  heroTimer = setInterval(() => { if(t !== tok){ heroStop(); return; } show(cur + 1); }, 8000);
}

// ----- home -----
async function showHome(page){
  const t = ++tok;
  heroStop();
  viewEl().innerHTML = shellOpen("home") + '<div id="kxBody">' + loadHtml("Loading movies\u2026") + "</div>" + kxFoot() + "</div>";
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  try{
    const hp = page > 1 ? KX + "/movies/page/" + page + "/" : KX + "/movies/";
    const [homeHtml, listHtml] = await Promise.all([page === 1 ? kxText(KX + "/") : Promise.resolve(""), kxText(hp)]);
    if(t !== tok) return;
    const items = parseArts(listHtml);
    const pages = Math.max(page, pagMax(listHtml, "/movies/"));
    let feat = page === 1 ? parseArts(homeHtml, true).slice(0, 5) : [];
    if(feat.length){
      try{
        await Promise.all(feat.map(f => kxDetail(f.slug).then(d => { f._bd = d.backdrop || ""; }).catch(() => {})));
        if(t !== tok) return;
      }catch(e){}
    } else { feat = items.slice(0, 5); }
    const b = document.getElementById("kxBody");
    if(!b) return;
    b.innerHTML = heroHtml(feat) +
      '<section class="rv-sec"><div class="rv-sechd"><h2>Latest Movies 18+</h2><a class="b7-more" href="#/krx/movies">View all \u203a</a></div>' +
      gridHtml(items) + "</section>" + pgHtml("/krx/", page, pages);
    wireHero(t);
  }catch(e){ if(t === tok){ const b = document.getElementById("kxBody"); if(b){ b.innerHTML = errHtml("Could not load the catalog."); wireRetry(() => showHome(page)); } } }
}

// ----- browse (genre chips) -----
async function showBrowse(qp){
  const t = ++tok;
  heroStop();
  const page = Math.max(1, parseInt(qp.page || "1", 10) || 1);
  const genre = String(qp.genre || "");
  viewEl().innerHTML = shellOpen("movies") + '<div id="kxBody">' + loadHtml("Loading movies\u2026") + "</div>" + kxFoot() + "</div>";
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  try{
    const base = genre ? "/genre/" + genre + "/" : "/movies/";
    const url = KX + base + (page > 1 ? "page/" + page + "/" : "");
    const html = await kxText(url);
    if(t !== tok) return;
    const items = parseArts(html);
    const pages = Math.max(page, pagMax(html, base));
    const nav = "/krx/movies" + (genre ? "?genre=" + encodeURIComponent(genre) : "");
    const chips = ['<a class="b7-chip' + (!genre ? " on" : "") + '" href="#/krx/movies">All</a>'] +
      GENRES.map(g => '<a class="b7-chip' + (g === genre ? " on" : "") + '" href="#/krx/movies?genre=' + g + '">' + esc(pretty(g)) + "</a>").join("");
    const b = document.getElementById("kxBody");
    if(!b) return;
    b.innerHTML = '<section class="rv-sec"><div class="rv-sechd"><h2>Browse Movies' + (genre ? " \u00b7 " + esc(pretty(genre)) : "") + "</h2></div>" +
      '<div class="b7-chips">' + chips + "</div>" +
      gridHtml(items) + "</section>" + pgHtml(nav, page, pages);
  }catch(e){ if(t === tok){ const b = document.getElementById("kxBody"); if(b){ b.innerHTML = errHtml("Could not load the catalog."); wireRetry(() => showBrowse(qp)); } } }
}

// ----- search -----
async function showSearch(q){
  const t = ++tok;
  heroStop();
  viewEl().innerHTML = shellOpen("search") + '<div id="kxBody">' +
    '<div class="b7-search"><input id="kxQ" type="search" placeholder="Search movies\u2026" value="' + esc(q) + '"><button class="rv-btn" id="kxGo"><span>Search</span></button></div>' +
    '<div id="kxRes">' + (q ? loadHtml("Searching\u2026") : '<p class="b7-count">Type a title above. The whole KRX18 catalog is searchable.</p>') + "</div></div>" + kxFoot() + "</div>";
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  const qi = document.getElementById("kxQ");
  const go = () => { const v = qi ? qi.value.trim() : ""; location.hash = "#/krx/search" + (v ? "?q=" + encodeURIComponent(v) : ""); };
  const gb = document.getElementById("kxGo");
  if(gb) gb.onclick = go;
  if(qi) qi.onkeydown = e => { if(e.key === "Enter"){ e.preventDefault(); go(); } };
  if(!q) return;
  try{
    const html = await kxText(KX + "/?s=" + encodeURIComponent(q));
    if(t !== tok) return;
    const items = parseArts(html);
    const box = document.getElementById("kxRes");
    if(box) box.innerHTML = '<p class="b7-count">' + items.length + " result" + (items.length === 1 ? "" : "s") + ' for \u201c' + esc(q) + "\u201d</p>" + gridHtml(items);
  }catch(e){ if(t === tok){ const box = document.getElementById("kxRes"); if(box){ box.innerHTML = errHtml("Search failed."); wireRetry(() => showSearch(q)); } } }
}

// ----- detail -----
async function showDetail(slug){
  const t = ++tok;
  heroStop();
  viewEl().innerHTML = shellOpen("") + '<div id="kxBody">' + loadHtml() + "</div>" + kxFoot() + "</div>";
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  try{
    const d = await kxDetail(slug);
    if(t !== tok) return;
    const b = document.getElementById("kxBody");
    if(!b) return;
    b.innerHTML =
      '<div class="rv-det">' + (d.backdrop ? '<img class="rv-detbd" src="' + esc(d.backdrop) + '" alt="">' : "") + '<div class="rv-detvig"></div>' +
      '<div class="rv-detmain">' +
      (d.poster ? '<img class="rv-detpost" src="' + esc(d.poster) + '" alt="' + esc(d.title) + '">' : "") +
      '<div class="rv-detinfo"><h1>' + esc(d.title) + "</h1>" +
      '<p class="rv-detmeta">' + (d.rating && d.rating !== "0" ? '<span class="rv-match">\u2605 ' + esc(d.rating) + "</span>" : "") +
      "<span>" + esc(d.year || "") + '</span><span>Movie</span><span class="rv-hd">18+</span></p>' +
      (d.genres.length ? '<p class="rv-detgenres">' + esc(d.genres.join(" \u00b7 ")) + "</p>" : "") +
      '<div class="rv-detbtns"><a class="rv-btn" href="#/krx/watch/' + esc(d.slug) + '"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M7 4.87v14.26c0 .8.87 1.28 1.54.85l11.2-7.13a1 1 0 0 0-1.7L8.54 4.02C7.87 3.6 7 4.07 7 4.87Z"></path></svg><span>Watch Now</span></a></div>' +
      (d.desc ? '<p class="rv-ovfull">' + esc(d.desc) + "</p>" : "") +
      "</div></div></div>" +
      (d.cast.length ? '<section class="rv-sec"><div class="rv-sechd"><h2>Cast</h2></div><div style="padding:0 16px">' +
        d.cast.map(c => '<span class="b7-tag">' + esc(pretty(c)) + "</span>").join("") + "</div></section>" : "") +
      (d.rel.length ? '<section class="rv-sec"><div class="rv-sechd"><h2>More Like This</h2></div>' + gridHtml(d.rel) + "</section>" : "");
  }catch(e){ if(t === tok){ const b = document.getElementById("kxBody"); if(b){ b.innerHTML = errHtml("Title not found."); wireRetry(() => showDetail(slug)); } } }
}

// ----- watch -----
async function showWatch(slug, qs){
  const t = ++tok;
  heroStop();
  const qp = qsParse(qs);
  viewEl().innerHTML = shellOpen("") + '<div id="kxBody">' + loadHtml("Loading player\u2026") + "</div>" + kxFoot() + "</div>";
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  try{
    const d = await kxDetail(slug);
    if(t !== tok) return;
    if(!d.post){
      const b = document.getElementById("kxBody");
      if(b) b.innerHTML = errHtml("No playable source matched this title.");
      wireRetry(() => showWatch(slug, qs));
      return;
    }
    const urls = {};
    await Promise.all(SERVERS.map(async (n) => { try{ urls[n] = await resolveSrv(d.post, SRV_NUM[n]); }catch(e){ urls[n] = ""; } }));
    if(t !== tok) return;
    const okFirst = SERVERS.filter(n => urls[n]);
    const startName = (qp.server && urls[qp.server]) ? qp.server : (SERVERS.indexOf(getServer()) >= 0 && urls[getServer()] ? getServer() : (okFirst[0] || SERVERS[0]));
    const b = document.getElementById("kxBody");
    if(!b) return;
    b.innerHTML = '<p class="rv-back"><a href="#/krx/movie/' + esc(d.slug) + '">\u2039 Back to details</a></p>' +
      '<div class="rv-stage"><iframe id="kxFrame" title="player" referrerpolicy="no-referrer-when-downgrade" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen></iframe>' +
      '<div class="rv-stat" id="kxStat">Finding the best server\u2026</div></div>' +
      (window.ESM_Ads ? ESM_Ads.slot("player") : "") +
      '<div class="rv-info">' + (d.poster ? '<img class="rv-infopost" src="' + esc(d.poster) + '" alt="">' : "") +
      "<div><h1>" + esc(d.title) + "</h1>" +
      '<p class="rv-meta">' + esc(d.year || "") + (d.rating && d.rating !== "0" ? " \u00b7 \u2605 " + esc(d.rating) : "") + "</p></div></div>" +
      '<div class="rv-srvrow"><button class="rv-arrow" id="kxPrev" aria-label="Previous server">\u2039</button>' +
      '<div class="rv-srvs" id="kxSrvs">' + SERVERS.map(n => '<button class="rv-srv' + (n === startName ? " on" : "") + '" data-kx-srv="' + esc(n) + '">' + esc(n) + "</button>").join("") + "</div>" +
      '<button class="rv-arrow" id="kxNext" aria-label="Next server">\u203a</button></div>' +
      '<p class="rv-note">Server: <b id="kxSrvName">' + esc(startName) + '</b> \u00b7 Server 1 blocks non-krx18 domains \u2014 if it says "domain does not allow playback", tap \u203a for Server 2.</p>';
    let cur = startName;
    const stat = m => { const el = document.getElementById("kxStat"); if(el) el.textContent = m; };
    const frame = () => document.getElementById("kxFrame");
    function mark(on){
      document.querySelectorAll("#kxSrvs .rv-srv").forEach(x => x.classList.toggle("on", x.getAttribute("data-kx-srv") === on));
      const nm = document.getElementById("kxSrvName"); if(nm) nm.textContent = on;
    }
    function play(name){
      cur = name; mark(name); setServer(name);
      if(!urls[name]){ stat(name + " has no embed \u2014 tap \u203a for the next server."); const f0 = frame(); if(f0) f0.removeAttribute("src"); return; }
      stat("Loading " + name + "\u2026");
      const f = frame();
      if(f) f.src = urls[name];
    }
    const prev = document.getElementById("kxPrev");
    const next = document.getElementById("kxNext");
    if(prev) prev.onclick = () => play(SERVERS[(SERVERS.indexOf(cur) + SERVERS.length - 1) % SERVERS.length]);
    if(next) next.onclick = () => play(SERVERS[(SERVERS.indexOf(cur) + 1) % SERVERS.length]);
    const box = document.getElementById("kxSrvs");
    if(box) box.onclick = ev => {
      const x = ev.target && ev.target.closest ? ev.target.closest("[data-kx-srv]") : null;
      if(x) play(x.getAttribute("data-kx-srv"));
    };
    const fr0 = frame();
    if(fr0){
      fr0.onload = () => { if(t === tok) stat("Playing via " + cur); };
      fr0.onerror = () => { if(t === tok) stat(cur + " failed \u2014 tap \u203a for the next server."); };
    }
    play(startName);
  }catch(e){ if(t === tok){ const b = document.getElementById("kxBody"); if(b){ b.innerHTML = errHtml("Could not load this title."); wireRetry(() => showWatch(slug, qs)); } } }
}

// ---------- route ----------
function route(path, qs){
  heroStop();
  curPath = path; curQs = qs || "";
  if(!kxAgeOk()){ kxGate(); return; }
  const sub = path.replace(/^\/krx\/?/, "/");
  const qp = qsParse(qs);
  if(sub === "/" || sub === "") return showHome(Math.max(1, parseInt(qp.page || "1", 10) || 1));
  if(sub === "/movies") return showBrowse(qp);
  if(sub === "/search") return showSearch(qp.q || "");
  let m = sub.match(/^\/movie\/([^\/\?#]+)\/?$/);
  if(m) return showDetail(m[1]);
  m = sub.match(/^\/watch\/([^\/\?#]+)\/?$/);
  if(m) return showWatch(m[1], qs);
  return showHome(1);
}
window.ESM_KRX = { route: route, gateEntry: gateEntry, art: ART, logo: LOGO };
})();



/* boot runner (v39 fix): the app IIFE above stashes its first route() in window.__ESM_boot
   and it runs HERE — after the vendored livetv/rive modules register. A refresh on
   #/rive or #/livetv used to hit the "Update needed" guard because route() ran first. */
(function(){ try{ var f = window.__ESM_boot; window.__ESM_boot = null; if(typeof f === "function") f(); }catch(e){} })();
