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
if(!document.getElementById("esmSecCss")){ try{ const _st=document.createElement("style"); _st.id="esmSecCss"; _st.textContent="/* live tv: hide bottom navs in lv-mode (own in-content header instead) */\nbody.lv-mode .bnav{display:none}\nbody.b7-mode .bnav{display:none}\nbody.at-mode .bnav{display:none}\nbody.rvo-mode .bnav{display:none}\n#rvoStage:fullscreen{width:100%;height:100%;margin:0;border-radius:0;background:#000}\n#rvoStage:fullscreen iframe{width:100%;height:100%}\n#rvoStage.fs-fake{position:fixed;inset:0;z-index:9999;margin:0;border-radius:0;background:#000}\n.rv-prov{display:flex;flex-direction:column;align-items:center;gap:6px;text-decoration:none;color:#d4d4d8;font-size:11px;font-weight:700;width:76px;flex:0 0 auto}\n.rv-prov img{width:56px;height:56px;border-radius:14px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12)}\n.b7-mark{display:inline-flex;align-items:center;justify-content:center;min-width:30px;height:30px;padding:0 7px;border-radius:9px;background:linear-gradient(135deg,#408BEA,#8e44ad);color:#fff;font-weight:800;font-size:15px;letter-spacing:.04em}\n.b7-more{color:#a1a1aa;text-decoration:none;font-size:13px;font-weight:700}\n.b7-pg{display:flex;align-items:center;justify-content:center;gap:12px;padding:18px 16px 26px}\n.b7-pg .off{opacity:.35;pointer-events:none}\n.b7-pgnum{color:#a1a1aa;font-size:13px;font-weight:700}\n.b7-chips{display:flex;gap:8px;overflow-x:auto;padding:12px 16px 4px;scrollbar-width:none}\n.b7-chips::-webkit-scrollbar{display:none}\n.b7-chip{flex:0 0 auto;color:#d4d4d8;text-decoration:none;font-size:13px;font-weight:700;padding:7px 13px;border-radius:999px;border:1px solid rgba(255,255,255,.14);background:#141419;white-space:nowrap}\n.b7-chip.on{color:#fff;background:#408BEA;border-color:#408BEA}\n.b7-ctl{display:flex;gap:8px;align-items:center;padding:10px 16px 2px;color:#d4d4d8;font-size:13px}\n.b7-ctl select{background:#18181b;color:#fff;border:1px solid rgba(255,255,255,.14);border-radius:8px;padding:8px 10px;font-size:14px;max-width:100%}\n.b7-search{display:flex;gap:8px;padding:14px 16px 4px}\n.b7-search input{flex:1;background:#18181b;color:#fff;border:1px solid rgba(255,255,255,.14);border-radius:8px;padding:10px 12px;font-size:15px;min-width:0}\n.b7-count{color:#71717a;font-size:12.5px;padding:10px 16px 0;margin:0}\n.b7-tag{display:inline-block;color:#e4e4e7;font-size:12.5px;padding:6px 11px;margin:0 7px 7px 0;border-radius:999px;border:1px solid rgba(255,255,255,.14);background:#141419}\n.b7-detmeta{color:#a1a1aa;font-size:13px;padding:6px 16px 0}\n.lv-hd{position:sticky;top:0;z-index:40;display:flex;align-items:center;gap:16px;background:rgba(10,10,15,.92);backdrop-filter:blur(10px);padding:12px 16px;border-bottom:1px solid rgba(255,255,255,.08)}\n.lv-brand{color:#fff;text-decoration:none;font-size:19px;letter-spacing:.04em;display:flex;align-items:center;gap:6px}\n.lv-logo{background:#e50914;color:#fff;font-weight:800;font-size:12px;padding:3px 7px;border-radius:6px;letter-spacing:.08em}\n.lv-brand b{font-weight:800}\n.lv-hnav{display:flex;gap:4px}\n.lv-hnav a{color:#a1a1aa;text-decoration:none;font-size:14px;font-weight:700;padding:6px 10px;border-radius:8px}\n.lv-hnav a.on{color:#fff;background:rgba(255,255,255,.12)}\n.lv-ctl{display:flex;gap:8px;flex-wrap:wrap;align-items:center;padding:14px 16px 4px;color:#d4d4d8;font-size:13px}\n.lv-ctl select,.lv-ctl input{background:#18181b;color:#fff;border:1px solid rgba(255,255,255,.14);border-radius:8px;padding:8px 10px;font-size:14px;max-width:100%}\n.lv-ctl input{flex:1;min-width:140px}\n.lv-count{color:#71717a;font-size:12.5px;padding:8px 16px 0;margin:0}\n.lv-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;padding:12px 16px 24px}\n.lv-card{background:#141419;border:1px solid rgba(255,255,255,.08);border-radius:12px;padding:10px;text-decoration:none;color:#fff;display:flex;flex-direction:column;gap:8px}\n.lv-logoBox{position:relative;display:block;aspect-ratio:16/9;background:#000;border-radius:8px;overflow:hidden}\n.lv-letter{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:30px;font-weight:800;color:#3f3f46}\n.lv-logoBox img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000}\n.lv-ct{font-size:13px;font-weight:700;line-height:1.3}\n.lv-tag{display:inline-block;align-self:flex-start;font-size:11px;color:#fbbf24;border:1px solid rgba(251,191,36,.4);border-radius:6px;padding:1px 6px}\n.lv-stage{position:relative;background:#000;border-radius:12px;overflow:hidden;margin:12px 16px 0;aspect-ratio:16/9}\n.lv-stage video{width:100%;height:100%;background:#000}\n.lv-hint{position:absolute;left:8px;right:8px;bottom:8px;margin:0;background:rgba(0,0,0,.72);color:#fff;font-size:12.5px;padding:8px 10px;border-radius:8px}\n.lv-info{display:flex;gap:12px;align-items:center;padding:14px 16px 4px;color:#fff}\n.lv-info .lv-logoBox{width:96px;flex:0 0 96px}\n.lv-info h1{font-size:17px;margin:0 0 4px}\n.lv-meta{color:#a1a1aa;font-size:13px;margin:0}\n.lv-prevnext{display:flex;gap:10px;padding:12px 16px 0}\n.lv-btn{flex:1;text-align:center;background:#e50914;color:#fff;font-weight:800;text-decoration:none;border:0;border-radius:10px;padding:11px 0;font-size:15px;cursor:pointer}\n.lv-back{padding:12px 16px 0;margin:0}\n.lv-back a{color:#a1a1aa;text-decoration:none;font-size:14px;font-weight:700}\n.lv-geo{color:#71717a;font-size:12.5px;padding:12px 16px 0;margin:0}\n.lv-foot{padding:26px 16px 40px;text-align:center;color:#71717a;font-size:12.5px}\n.lv-foot p{margin:4px 0}\n.lv-fsub{color:#52525b}\n.lv-load{text-align:center;padding:60px 0;color:#a1a1aa}\n.lv-spin{width:34px;height:34px;margin:0 auto 12px;border:3px solid rgba(255,255,255,.15);border-top-color:#e50914;border-radius:50%;animation:lvSpin 0.9s linear infinite}\n@keyframes lvSpin{to{transform:rotate(360deg)}}\n.lv-err{text-align:center;padding:50px 20px;color:#d4d4d8}\n.lv-err h2{color:#fff;margin:0 0 8px}\n.lv-diag{font-size:11.5px;color:#71717a;word-break:break-all}\n/* rive clone: dark theme, sticky icon navbar, hero carousel, rails, detail, watch */\nbody.rv-mode .bnav{display:none}\n.rv-hd{position:sticky;top:0;z-index:40;display:flex;align-items:center;gap:14px;background:rgba(12,12,14,.94);backdrop-filter:blur(10px);padding:11px 16px;border-bottom:1px solid rgba(255,255,255,.08)}\n.rv-brand{color:#fff;text-decoration:none;font-size:19px;display:flex;align-items:center;gap:8px}\n.rv-mark{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:9px;background:linear-gradient(135deg,#2dd4bf,#0ea5e9);color:#04211d;font-weight:800;font-size:19px}\n.rv-brand b{font-weight:800;letter-spacing:.02em}\n.rv-hnav{display:flex;gap:2px;overflow-x:auto;scrollbar-width:none}\n.rv-hnav::-webkit-scrollbar{display:none}\n.rv-hnav a{color:#a1a1aa;text-decoration:none;font-size:13.5px;font-weight:700;padding:7px 10px;border-radius:8px;white-space:nowrap}\n.rv-hnav a.on{color:#fff;background:rgba(45,212,191,.16)}\n.rv-hsearch{margin-left:auto;color:#d4d4d8}\n.rv-hero{position:relative;margin:0;border-radius:0;overflow:hidden}\n.rv-slide{position:relative;display:none;min-height:430px}\n.rv-slide.on{display:block}\n.rv-bd{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}\n.rv-vig{position:absolute;inset:0;background:linear-gradient(180deg,rgba(10,10,12,.25) 0%,rgba(10,10,12,0) 35%,rgba(10,10,12,.88) 82%,#0c0c0e 100%)}\n.rv-heroin{position:absolute;left:0;right:0;bottom:0;padding:20px 18px 26px;color:#fff}\n.rv-heroin h1{margin:0 0 8px;font-size:26px;line-height:1.15;text-shadow:0 2px 12px rgba(0,0,0,.7)}\n.rv-facts{display:flex;gap:10px;align-items:center;font-size:13px;color:#d4d4d8;margin-bottom:8px;flex-wrap:wrap}\n.rv-match{color:#4ade80;font-weight:800}\n.rv-hd{font-size:11px;border:1px solid rgba(255,255,255,.4);border-radius:4px;padding:1px 6px;color:#e4e4e7}\n.rv-ov{font-size:13.5px;line-height:1.5;color:#d4d4d8;margin:0 0 14px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}\n.rv-cta{display:flex;gap:10px}\n.rv-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;background:#e50914;color:#fff;font-weight:800;text-decoration:none;border:0;border-radius:10px;padding:11px 22px;font-size:15px;cursor:pointer}\n.rv-btn.rv-btndim{background:rgba(255,255,255,.16)}\n.rv-dots{position:absolute;right:16px;bottom:20px;display:flex;gap:6px}\n.rv-dots button{width:7px;height:7px;border-radius:50%;border:0;background:rgba(255,255,255,.35);padding:0;cursor:pointer}\n.rv-dots button.on{background:#2dd4bf}\n.rv-rows{padding-bottom:8px}\n.rv-sec{margin-top:18px}\n.rv-sechd{padding:0 16px 8px;display:flex;align-items:baseline;gap:10px}\n.rv-sechd h2{color:#fff;font-size:17px;margin:0}\n.rv-pageh{padding:18px 16px 4px;color:#fff}\n.rv-pageh h1{margin:0 0 2px;font-size:24px}\n.rv-secsub{color:#71717a;font-size:13px}\n.rv-genres{display:flex;gap:8px;overflow-x:auto;padding:10px 16px;scrollbar-width:none}\n.rv-genres::-webkit-scrollbar{display:none}\n.rv-chip{flex:0 0 auto;background:#18181b;color:#d4d4d8;border:1px solid rgba(255,255,255,.12);border-radius:999px;padding:8px 16px;font-size:13px;font-weight:700;cursor:pointer}\n.rv-chip.on{background:#2dd4bf;border-color:#2dd4bf;color:#04211d}\n.rv-railwrap{position:relative}\n.rv-rail{display:flex;gap:10px;overflow-x:auto;padding:2px 16px 8px;scroll-snap-type:x mandatory;scrollbar-width:none}\n.rv-rail::-webkit-scrollbar{display:none}\n.rv-card{flex:0 0 118px;scroll-snap-align:start;text-decoration:none;color:#fff}\n.rv-post{display:block;aspect-ratio:2/3;background:#1c1c20;border-radius:10px;overflow:hidden}\n.rv-post img{width:100%;height:100%;object-fit:cover;display:block;background:#000}\n.rv-ct{display:block;font-size:12.5px;font-weight:700;margin-top:6px;line-height:1.3;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}\n.rv-cm{display:block;font-size:11.5px;color:#a1a1aa;margin-top:2px}\n.rv-top{flex:0 0 auto;display:flex;align-items:flex-end;scroll-snap-align:start;text-decoration:none}\n.rv-rank{font-size:92px;line-height:.8;font-weight:800;color:#0c0c0e;-webkit-text-stroke:3px #2dd4bf;margin-right:-14px;letter-spacing:-6px}\n.rv-top .rv-post{width:112px}\n.rv-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;padding:12px 16px 30px}\n.rv-grid .rv-card{flex:none}\n.rv-srch{padding:12px 16px 0}\n.rv-srch input{width:100%;box-sizing:border-box;background:#18181b;border:1px solid rgba(255,255,255,.16);color:#fff;border-radius:10px;padding:12px 14px;font-size:15px}\n.rv-det{position:relative;color:#fff}\n.rv-detbd{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}\n.rv-detvig{position:absolute;inset:0;background:linear-gradient(180deg,rgba(12,12,14,.55) 0%,rgba(12,12,14,.92) 60%,#0c0c0e 100%)}\n.rv-detmain{position:relative;display:flex;gap:14px;padding:110px 16px 18px}\n.rv-detpost{width:110px;flex:0 0 110px;aspect-ratio:2/3;object-fit:cover;border-radius:10px;background:#000}\n.rv-detinfo h1{margin:0 0 6px;font-size:21px;line-height:1.2}\n.rv-detmeta{display:flex;gap:10px;flex-wrap:wrap;font-size:13px;color:#d4d4d8;margin:0 0 6px}\n.rv-detgenres{font-size:12.5px;color:#a1a1aa;margin:0 0 12px}\n.rv-detbtns{display:flex;gap:8px;flex-wrap:wrap}\n.rv-detbtns .rv-btn{padding:10px 16px;font-size:14px}\n.rv-ovfull{font-size:13.5px;line-height:1.55;color:#d4d4d8;margin:12px 0 0}\n.rv-seasons{display:flex;gap:8px;overflow-x:auto;padding:0 16px 10px;scrollbar-width:none}\n.rv-seasons::-webkit-scrollbar{display:none}\n.rv-seabtn{flex:0 0 auto;background:#18181b;color:#d4d4d8;border:1px solid rgba(255,255,255,.12);border-radius:9px;padding:8px 14px;font-size:13px;font-weight:700;cursor:pointer}\n.rv-seabtn.on{background:#2dd4bf;border-color:#2dd4bf;color:#04211d}\n.rv-eps{display:flex;flex-direction:column;gap:10px;padding:0 16px 6px}\n.rv-ep{display:flex;gap:12px;align-items:center;background:#141419;border:1px solid rgba(255,255,255,.08);border-radius:12px;overflow:hidden;text-decoration:none;color:#fff;padding:8px}\n.rv-ep.on{border-color:#2dd4bf}\n.rv-ep img{width:120px;flex:0 0 120px;aspect-ratio:16/9;object-fit:cover;border-radius:8px;background:#000}\n.rv-epno{width:120px;flex:0 0 120px;text-align:center;color:#52525b;font-weight:800}\n.rv-eptx b{display:block;font-size:13.5px}\n.rv-eptx small{display:block;font-size:12px;color:#a1a1aa;margin-top:3px;line-height:1.4}\n.rv-cast{flex:0 0 84px;scroll-snap-align:start;text-align:center;color:#fff}\n.rv-cast img{width:84px;height:84px;object-fit:cover;border-radius:50%;background:#1c1c20;display:block;margin:0 auto}\n.rv-castno{display:flex;align-items:center;justify-content:center;width:84px;height:84px;border-radius:50%;background:#1c1c20;color:#52525b;font-size:26px;font-weight:800;margin:0 auto}\n.rv-cast b{display:block;font-size:11.5px;margin-top:5px}\n.rv-cast small{display:block;font-size:10.5px;color:#a1a1aa;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:84px}\n.rv-back{padding:12px 16px 0;margin:0}\n.rv-back a{color:#a1a1aa;text-decoration:none;font-size:14px;font-weight:700}\n.rv-stage{position:relative;background:#000;border-radius:12px;overflow:hidden;margin:12px 16px 0;aspect-ratio:16/9}\n.rv-stage iframe{position:absolute;inset:0;width:100%;height:100%;border:0}\n.rv-stat{position:absolute;left:8px;right:8px;top:8px;margin:0;background:rgba(0,0,0,.65);color:#fff;font-size:12px;padding:6px 10px;border-radius:8px;pointer-events:none}\n.rv-stat:empty{display:none}\n.rv-info{display:flex;gap:12px;padding:14px 16px 0;color:#fff;align-items:center}\n.rv-infopost{width:56px;flex:0 0 56px;aspect-ratio:2/3;object-fit:cover;border-radius:8px;background:#000}\n.rv-info h1{font-size:17px;margin:0 0 4px}\n.rv-meta{color:#a1a1aa;font-size:13px;margin:0}\n.rv-srvrow{display:flex;gap:8px;align-items:center;padding:12px 16px 0}\n.rv-srvs{display:flex;gap:8px;overflow-x:auto;flex:1;scrollbar-width:none}\n.rv-srvs::-webkit-scrollbar{display:none}\n.rv-srv{flex:0 0 auto;background:#18181b;color:#d4d4d8;border:1px solid rgba(255,255,255,.12);border-radius:9px;padding:9px 14px;font-size:13px;font-weight:700;cursor:pointer}\n.rv-srv.on{background:#2dd4bf;border-color:#2dd4bf;color:#04211d}\n.rv-arrow{flex:0 0 auto;width:38px;height:38px;border-radius:50%;border:1px solid rgba(255,255,255,.2);background:#18181b;color:#fff;font-size:18px;cursor:pointer}\n.rv-note{color:#71717a;font-size:12.5px;padding:10px 16px 0;margin:0}\n.rv-note a{color:#2dd4bf}\n.rv-prevnext{display:flex;gap:10px;padding:12px 16px 0}\n.rv-prevnext .rv-btn{flex:1}\n.rv-foot{padding:26px 16px 40px;text-align:center;color:#71717a;font-size:12.5px}\n.rv-foot p{margin:4px 0}\n.rv-fsub{color:#52525b}\n.rv-load{text-align:center;padding:60px 0;color:#a1a1aa}\n.rv-spin{width:34px;height:34px;margin:0 auto 12px;border:3px solid rgba(255,255,255,.15);border-top-color:#2dd4bf;border-radius:50%;animation:rvSpin 0.9s linear infinite}\n@keyframes rvSpin{to{transform:rotate(360deg)}}\n.rv-err{text-align:center;padding:50px 20px;color:#d4d4d8}\n.rv-err h2{color:#fff;margin:0 0 8px}\n.rv-diag{font-size:11.5px;color:#71717a;word-break:break-all}"; document.head.appendChild(_st); }catch(e){} }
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
    '<option value="/rvo/"'+(active==="rvo"?" selected":"")+ '>Rivo</option>'+
    '<option value="/aim/"'+(active==="aim"?" selected":"")+'>AI Movie 18+</option>'+
    '<option value="/movy/"'+(active==="movy"?" selected":"")+'>Movy</option>'+
    '<option value="/livetv/"'+(active==="livetv"?" selected":"")+'>Live TV</option>'+
    '<option value="/rive/"'+(active==="rive"?" selected":"")+'>Rive</option>'+
    '<option value="/b7/"'+(active==="b7"?" selected":"")+'>BluRay7</option>'+
    '<option value="/atl/"'+(active==="atl"?" selected":"")+ '>Atlantic</option>'+
    '<option value="/mnp/"'+(active==="mnp"?" selected":"")+'>MoviesNiPipay</option>'+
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
function gateView(){ try{ return localStorage.getItem("esm_gate_view") || "grid"; }catch(e){ return "grid"; } }
function gateViewSet(v){ try{ localStorage.setItem("esm_gate_view", v); }catch(e){} }
function gateAgeDelegate(root){ if(!root || root.dataset.ageBound) return; root.dataset.ageBound = "1"; root.addEventListener("click", e => { const a = e.target && e.target.closest ? e.target.closest('a[href="#/club/"]') : null; if(a && window.ESM_Club && window.ESM_Club.gateEntry){ e.preventDefault(); window.ESM_Club.gateEntry(); return; } const k = e.target && e.target.closest ? e.target.closest('a[href="#/mnp/"]') : null; if(k && window.ESM_MNP && window.ESM_MNP.gateEntry){ e.preventDefault(); window.ESM_MNP.gateEntry(); return; } const m = e.target && e.target.closest ? e.target.closest('a[href="#/aim/"]') : null; if(m && window.ESM_AIM && window.ESM_AIM.gateEntry){ e.preventDefault(); window.ESM_AIM.gateEntry(); } }); }
function renderGate(){
  destroyHls(); window.scrollTo({top:0}); setNav("/");
  const gv = gateView();
  const sineUrl=(((window.ESM_STACK||{}).SINE_URL)||"").trim();
  let sineCard="";
  if(sineUrl){
    const href=sineUrl.startsWith("/")?("#"+sineUrl):sineUrl;
    const ext=sineUrl.startsWith("/")?"":' target="_blank" rel="noopener"';
    sineCard='<a class="esm-gate-card" href="'+esc(href)+'"'+ext+'><img src="src/images/sinecenter.jpg" alt="SineCenter"><span>SINECENTER</span><small>Tap to enter &rsaquo;</small></a>';
  }
  viewEl().innerHTML=(window.ESM_Ads?ESM_Ads.slot("top"):"")+
    '<div class="esm-gate"><div class="esm-gate-head"><span class="bx-brand-txt">ESMIRING<b>MAX</b></span><p>Choose your cinema</p>'+(gv==="slider"?'<p class="esm-gate-hint">&lsaquo; Swipe &rsaquo;</p>':"")+'<p class="esm-online" hidden><span class="esm-dot"></span><b data-online-count>connecting&#8230;</b></p></div><div class="esm-viewsw" role="tablist" aria-label="Card style"><button type="button" data-gv="grid">Grid</button><button type="button" data-gv="slider">Slider</button></div>'+(gv==="grid"?'<div class="esm-gate-grid" id="esmGateCards">':'<div class="esm-gate-cards" id="esmGateCards">')+''+
    '<a class="esm-gate-card" href="#/movies/vmx/"><img src="src/images/vmx.jpg" alt="VMX"><span>VMX</span><small>Tap to enter &rsaquo;</small></a>'+
    '<a class="esm-gate-card" href="#/rvo/"><img src="'+window.ESM_RVO.art+'" alt="Rivo"><span>RIVO</span><small>Tap to enter &rsaquo;</small></a>'+
    '<a class="esm-gate-card" href="#/aim/"><img src="'+(window.ESM_AIM?window.ESM_AIM.art:"")+'" alt="AI Movie 18+"><span>AI MOVIE 18+</span><small>Tap to enter &rsaquo;</small></a>'+
    sineCard+
    '<a class="esm-gate-card" href="#/movy/"><img src="src/images/movy.jpg" alt="Movy"><span>MOVY</span><small>Tap to enter &rsaquo;</small></a>'+
    '<a class="esm-gate-card" href="#/livetv/"><img src="data:image/jpeg;base64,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" alt="Live TV"><span>LIVE TV</span><small>Tap to enter &rsaquo;</small></a>'+
    '<a class="esm-gate-card" href="#/rive/"><img src="data:image/jpeg;base64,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" alt="Rive"><span>RIVE</span><small>Tap to enter &rsaquo;</small></a>'+
    '<a class="esm-gate-card" href="#/b7/"><img src="src/images/b7.jpg" alt="BluRay7"><span>BLURAY7</span><small>Tap to enter &rsaquo;</small></a>'+
    '<a class="esm-gate-card" href="#/atl/"><img src="'+window.ESM_ATL.art+'" alt="Atlantic"><span>ATLANTIC</span><small>Tap to enter &rsaquo;</small></a>'+
    '<a class="esm-gate-card esm-gate-mnp" id="esmGateMnp" href="#/mnp/"><img src="'+(window.ESM_MNP?window.ESM_MNP.art:"")+'" alt="MoviesNiPipay"><div class="np-cardlogo"><img src="'+(window.ESM_MNP?window.ESM_MNP.logo:"")+'" alt="MoviesNiPipay logo"></div><span>MOVIESNIPIPAY</span><small>Tap to enter &rsaquo;</small></a>'+
    '<a class="esm-gate-card" id="esmGateClub" href="#/club/"><img src="src/images/club.jpg" alt="PinayClub18+"><span>PINAYCLUB18+</span><small>Tap to enter &rsaquo;</small></a>'+
    (gv==="slider"?'</div><div class="esm-gate-dots" id="esmGateDots"></div>':"</div>")+'<p class="esm-gate-cred">Developed by Danilo Jr Esportuno<br>'+(window.ESM_BUILD||"")+'</p></div>';
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  try{ document.querySelectorAll(".esm-viewsw [data-gv]").forEach(btn => { if(btn.getAttribute("data-gv") === gv) btn.classList.add("on"); btn.onclick = () => { gateViewSet(btn.getAttribute("data-gv")); renderGate(); }; }); }catch(e){}
  gateAgeDelegate(document.querySelector(".esm-gate"));
  if(gv !== "grid") gateCoverflow();
  // 18+ gates (club/mnp) are delegated on the gate root above (covers grid + all slider clones)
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
    const vmx=byHref("#/movies/vmx/"),rvo=byHref("#/rvo/"),b7c=byHref("#/b7/"),rv=byHref("#/rive/");
    if(vmx&&rvo&&b7c&&rv){ track.insertBefore(rvo,vmx.nextSibling); track.insertBefore(b7c,rvo.nextSibling); track.insertBefore(rv,b7c.nextSibling); }
    real=Array.prototype.slice.call(track.querySelectorAll(".esm-gate-card"));
  }catch(e){}
  const NC=real.length;
  // infinite loop: sandwich the real set between two id-stripped clones.
  // a settled scroll resting in a clone zone is jumped back to the identical
  // middle-set spot instantly (same pixels, invisible) — swipe forever either way.
  if(NC>1){ const ch=track.innerHTML.replace(/ id="esmGate(Club|Mnp)"/g,""); track.innerHTML=ch+track.innerHTML+ch; }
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
  // 18+ gates (club/mnp) are delegated on the gate root in renderGate (covers grid + all loop clones)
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
  // MNP (in-app moviesnipipay.me clone: movies + series, no bottom nav)
  if(path==="/mnp"||path.startsWith("/mnp/")){ if(needMod(window.ESM_MNP,path,"src/app.js (MNP section)")) return; window.ESM_MNP.route(path,qs); return; }
  // Atlantic (in-app atlantic.bz-style clone: movies + TV)
  if(path==="/atl"||path.startsWith("/atl/")){ if(needMod(window.ESM_ATL,path,"src/app.js (ATL section)")) return; window.ESM_ATL.route(path,qs); return; }
  // Rivo (in-app rivo.st-style clone: movies + TV, discovery-first)
  if(path==="/rvo"||path.startsWith("/rvo/")){ if(needMod(window.ESM_RVO,path,"src/app.js (RVO section)")) return; window.ESM_RVO.route(path,qs); return; }
  // AIM (AI Movie 18+: featured embeds, no bottom nav)
  if(path==="/aim"||path.startsWith("/aim/")){ if(needMod(window.ESM_AIM,path,"src/app.js (AIM section)")) return; window.ESM_AIM.route(path,qs); return; }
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
  document.body.classList.toggle("np-mode", path==="/mnp"||path.startsWith("/mnp/"));
  document.body.classList.toggle("rvo-mode", path==="/rvo"||path.startsWith("/rvo/"));
  document.body.classList.toggle("aim-mode", path==="/aim"||path.startsWith("/aim/"));
  document.body.classList.toggle("at-mode", path==="/atl"||path.startsWith("/atl/"));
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
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); } }catch(e){}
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
    try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); } }catch(e){}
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
    try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); } }catch(e){}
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


/* ---------- MNP (moviesnipipay.me clone: movies + TV series, NO bottom nav) ----------
   STUDY (2026-12-09): moviesnipipay.me = WordPress moviestream_454 theme.
   - WP REST hides the catalog (only post/page/attachment types) — catalog is
     scraped from HTML through superFetch + DOMParser (same loader as KRX/B7).
   - Cards: article.box (poster 200x300, title, year, mins, Movie/TV tag).
   - Home slider: .swiper-slide (TMDB w1280 backdrop, name, quality/IMDb/genre, desc).
   - Movie page: servers in ul.mirror a[data-em] = BASE64 iframe HTML (atob -> src).
     VidStream/CloudStream (vidsrc.to), VidPlay (vidsrc.cc v2), VidLink (vidlink.pro),
     Trailer (youtube) — all proven cross-origin hosts, no domain gate.
   - Movies use IMDB ids (/embed/movie/tt...), episodes use TMDB ids (/embed/tv/ID/S/E).
   - Series parent lists episodes (.ts-ep-list, /slug-s01e01/ style); episode pages
     carry an Info link back to the parent (prev/next derived from parent list).
   - Browse: /latest-movies/page/N/ (162+ pages), /genre/<slug>/page/N/ (98 max seen),
     /series-lists/ (A-Z index), search via /?s=<q> (same article.box cards).
   - 18+: reuses the PinayClub18+ verified flag (site carries VMX bold titles).
   Vendored here (single tracked file) per the MGit lesson — same as LiveTV/Rive/B7. */
(() => {
const MP = "https://moviesnipipay.me";
const LS_SRV = "esm_mnp_srv";
const ART = "data:image/jpeg;base64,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";
const LOGO = "data:image/png;base64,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";
const viewEl = () => document.getElementById("bxView");
const esc = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
let tok = 0;
function qsParse(qs){ const o = {}; (qs || "").replace(/^\?/, "").split("&").forEach(p => { const k = p.split("="); if(k[0]) o[decodeURIComponent(k[0])] = decodeURIComponent(k[1] || ""); }); return o; }
let _tx = null;
function dec(s){ try{ _tx = _tx || document.createElement("textarea"); _tx.innerHTML = String(s == null ? "" : s); return _tx.value; }catch(e){ return String(s || ""); } }
function pretty(s){ try{ return dec(decodeURIComponent(String(s || "").replace(/\+/g, " ")).replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim().replace(/\b\w/g, c => c.toUpperCase())); }catch(e){ return String(s || ""); } }

// runtime style: hide bottom nav in np-mode (user req: no nav bar) + MNP badge/card logo
if(!document.getElementById("esmNpCss")){ try{ const st = document.createElement("style"); st.id = "esmNpCss"; st.textContent = "body.np-mode .bnav{display:none}\n.np-mark{display:inline-flex;align-items:center;justify-content:center;min-width:30px;height:30px;padding:0 7px;border-radius:9px;background:linear-gradient(135deg,#0ea5e9,#1d4ed8);color:#fff;font-weight:800;font-size:15px;letter-spacing:.04em}\n.esm-gate-mnp{position:relative}\n.np-cardlogo{position:absolute;top:0;left:0;width:100%;aspect-ratio:3/4;display:flex;align-items:center;justify-content:center;pointer-events:none}\n.np-cardlogo img{width:86%!important;aspect-ratio:auto!important;object-fit:contain!important;background:none!important}\n.np-eps{display:flex;flex-wrap:wrap;gap:8px;padding:12px 16px 0}\n.np-ep{flex:0 0 auto;min-width:86px;text-align:center;background:#18181b;color:#d4d4d8;border:1px solid rgba(255,255,255,.12);border-radius:9px;padding:9px 12px;font-size:13px;font-weight:700;text-decoration:none;cursor:pointer}\n.np-ep.on{background:#0ea5e9;border-color:#0ea5e9;color:#04222e}\n#npVid{position:absolute;inset:0;width:100%;height:100%;background:#000}\n#npVid[hidden]{display:none}\n#npFrame[hidden]{display:none}\n"; document.head.appendChild(st); }catch(e){} }

const GENRES = ["action", "action-adventure", "adventure", "animation", "comedy", "crime", "documentary", "drama", "family", "fantasy", "horror", "music", "mystery", "romance", "sci-fi-fantasy", "science-fiction", "thriller", "tv-movie", "war"];

// ---------- 18+ gate (shares the PinayClub18+ verified flag) ----------
function npAgeOk(){ try{ if(localStorage.getItem("esm_age_ok") === "1") return true; }catch(e){} try{ if(sessionStorage.getItem("esm_age_ok") === "1") return true; }catch(e){} return false; }
function npRemember(){ try{ localStorage.setItem("esm_age_ok", "1"); }catch(e){} try{ sessionStorage.setItem("esm_age_ok", "1"); }catch(e){} }
let curPath = "/mnp/", curQs = "";
function npGate(after){
  const old = document.getElementById("esmAgeNp");
  if(old) old.remove();
  const bg = document.createElement("div");
  bg.id = "esmAgeNp";
  bg.className = "esm-cred-bg";
  bg.setAttribute("role", "dialog");
  bg.setAttribute("aria-modal", "true");
  bg.innerHTML = '<div class="esm-cred"><h3>Are you 18?</h3>'
    + '<p>You must be 18 years old or above to enter MoviesNiPipay.</p>'
    + '<button type="button" id="esmAgeNpYes">Yes, I am 18+</button>'
    + '<button type="button" id="esmAgeNpNo">No, take me back</button></div>';
  document.body.appendChild(bg);
  document.getElementById("esmAgeNpYes").onclick = () => { bg.remove(); npRemember(); if(after){ try{ after(); }catch(e){} } else { route(curPath, curQs); } };
  document.getElementById("esmAgeNpNo").onclick = () => { bg.remove(); location.hash = "#/"; };
}
function gateEntry(){ npGate(() => { location.hash = "#/mnp/"; }); }

// ---------- catalog scraping ----------
// data loader: Perchance superFetch -> Cloudflare /proxy -> direct
async function mpText(url){
  try{
    const rf = (window.root && window.root.superFetch) || window.superFetch || (typeof root !== "undefined" ? root.superFetch : null);
    if(rf){ const r = await rf(url); if(r && r.ok){ const t = await r.text(); if(t && t.length > 200) return t; } }
  }catch(e){}
  try{
    const pr = await fetch("/proxy?url=" + encodeURIComponent(url), { credentials: "omit" });
    if(pr.ok){ const t = await pr.text(); if(t && t.length > 200) return t; }
  }catch(e){}
  const r2 = await fetch(url, { credentials: "omit" });
  if(!r2.ok) throw new Error("MNP " + r2.status);
  return r2.text();
}
function parseBox(html){
  const out = [];
  let doc = null;
  try{ doc = new DOMParser().parseFromString(html, "text/html"); }catch(e){ return out; }
  doc.querySelectorAll("article.box").forEach(a => {
    const link = a.querySelector("a.tip, a[href]");
    const href = link ? (link.getAttribute("href") || "") : "";
    const mSl = (href.match(/moviesnipipay\.me\/([^\/?#]+)/) || [])[1] || "";
    if(!mSl) return;
    const slug = decodeURIComponent(mSl).replace(/\/$/, "");
    if(!slug || slug.indexOf("?") >= 0) return;
    const h2 = a.querySelector("h2.entry-title");
    const im = a.querySelector("img");
    const yr = a.querySelector(".addyear");
    const q = a.querySelector(".quality");
    const ty = a.querySelector("i.type");
    out.push({ slug: slug, title: h2 ? h2.textContent.trim() : pretty(slug), year: yr ? yr.textContent.trim() : "", rating: "", quality: q ? q.textContent.trim() : "", ktype: ty ? ty.textContent.trim() : "", poster: im ? (im.getAttribute("src") || "") : "" });
  });
  const u = [], have = {};
  out.forEach(it => { if(!have[it.slug]){ have[it.slug] = 1; u.push(it); } });
  return u;
}
function parseSlider(html){
  const out = [];
  let doc = null;
  try{ doc = new DOMParser().parseFromString(html, "text/html"); }catch(e){ return out; }
  doc.querySelectorAll(".swiper-slide").forEach(s => {
    const a = s.querySelector("a[href]");
    const href = a ? (a.getAttribute("href") || "") : "";
    const mSl = (href.match(/moviesnipipay\.me\/([^\/?#]+)/) || [])[1] || "";
    if(!mSl) return;
    const nm = s.querySelector(".name");
    const im = s.querySelector("img.glimg");
    const meta = s.querySelector(".meta");
    const ds = s.querySelector(".desc p");
    const q = s.querySelector(".quality");
    out.push({ slug: decodeURIComponent(mSl), title: nm ? nm.textContent.trim() : pretty(mSl), year: "", rating: "", quality: q ? q.textContent.trim() : "", meta: meta ? meta.textContent.replace(/\s+/g, " ").trim().slice(0, 140) : "", desc: ds ? ds.textContent.trim().slice(0, 220) : "", poster: "", _bd: im ? (im.getAttribute("src") || "") : "" });
  });
  return out.slice(0, 8);
}
function pagMax(html){
  let mx = 1;
  const re = /\/page\/(\d+)\//g;
  let m;
  while((m = re.exec(html))) mx = Math.max(mx, parseInt(m[1], 10));
  return mx;
}
// servers: ul.mirror a[data-em] = base64 iframe HTML -> {name, src}
function serversFromDoc(doc){
  const out = [];
  try{
    doc.querySelectorAll("ul.mirror a[data-em]").forEach(a => {
      const em = (a.getAttribute("data-em") || "").replace(/\s+/g, "");
      const name = (a.textContent || "").trim() || "Server";
      if(!em) return;
      let src = "";
      try{
        const htm = window.atob(em);
        const sm = htm.match(/src="([^"]+)"/);
        if(sm) src = sm[1];
      }catch(e){}
      if(src && out.every(o => o.src !== src)) out.push({ name: name, src: src });
    });
  }catch(e){}
  // MNP policy (user req): movie pages keep VidLink ONLY (drop VidStream/VidPlay/Trailer/ad-gates).
  // Episode pages (Info link back to the parent series) keep their single embed as-is —
  // episodes have no VidLink to keep, and VMX/bibamax carries movies only (no episodes to match).
  // A VMX version (bibamax match) is appended separately as its own "VMX" server on movie watch pages.
  try{
    const info = doc.querySelector(".plyrnav .bnav.cent a[href]");
    if(info) return out;
  }catch(e){}
  try{
    return out.filter(o => /vidlink/i.test(o.name) || /vidlink\.pro/i.test(o.src));
  }catch(e){ return out; }
}
function episodesFromDoc(doc){
  const out = [];
  try{
    doc.querySelectorAll(".ts-ep-list .epsdlist li").forEach(li => {
      const a = li.querySelector("a[href]");
      const href = a ? (a.getAttribute("href") || "") : "";
      const mSl = (href.match(/moviesnipipay\.me\/([^\/?#]+)/) || [])[1] || "";
      if(!mSl) return;
      const num = li.querySelector(".epl-num");
      const ti = li.querySelector(".epl-title");
      const dt = li.querySelector(".epl-date");
      out.push({ slug: decodeURIComponent(mSl), num: num ? num.textContent.trim() : "", title: ti ? ti.textContent.trim() : "", date: dt ? dt.textContent.trim() : "" });
    });
  }catch(e){}
  return out;
}
const detCache = new Map();
async function mpDetail(slug){
  if(detCache.has(slug)) return detCache.get(slug);
  const html = await mpText(MP + "/" + slug + "/");
  let doc = null;
  try{ doc = new DOMParser().parseFromString(html, "text/html"); }catch(e){}
  const ogm = doc ? doc.querySelector("meta[property='og:image']") : null;
  const og = ogm ? (ogm.getAttribute("content") || "") : "";
  const h1 = doc ? doc.querySelector("h1") : null;
  const ec = doc ? doc.querySelector(".entry-content[itemprop='description']") : null;
  const ecp = ec ? ec.querySelector("p") : null;
  const year = (html.match(/<time[^>]*datetime="(\d{4})/) || [])[1] || "";
  const qm = html.match(/<span class="quality[^"]*"[^>]*>([^<]*)/);
  const genres = [], cast = [];
  if(doc){
    doc.querySelectorAll("span[itemprop='genre'] a").forEach(a => { const t = (a.textContent || "").trim(); if(t && genres.indexOf(t) < 0 && genres.length < 12) genres.push(t); });
    doc.querySelectorAll("span[itemprop='actor'] span[itemprop='name'] a").forEach(a => { const t = (a.textContent || "").trim(); if(t && cast.indexOf(t) < 0 && cast.length < 16) cast.push(t); });
  }
  const ty = (html.match(/<i class="type">([^<]*)</) || [])[1] || "";
  const info = doc ? doc.querySelector(".plyrnav .bnav.cent a[href]") : null;
  const infoHref = info ? (info.getAttribute("href") || "") : "";
  const infoSlug = (infoHref.match(/moviesnipipay\.me\/([^\/?#]+)/) || [])[1] || "";
  const servers = doc ? serversFromDoc(doc) : [];
  const eps = doc ? episodesFromDoc(doc) : [];
  const rel = parseBox(html).filter(x => x.slug !== slug).slice(0, 12);
  const d = { slug: slug, title: h1 ? dec(h1.textContent).trim() : pretty(slug), year: year, quality: qm ? qm[1].trim() : "", ktype: ty.trim(), genres: genres, cast: cast, desc: ecp ? dec(ecp.textContent).trim().slice(0, 600) : "", backdrop: og, poster: "", servers: servers, eps: eps, infoSlug: infoSlug ? decodeURIComponent(infoSlug) : "", rel: rel };
  detCache.set(slug, d);
  return d;
}
function getServer(){ try{ const s = localStorage.getItem(LS_SRV); if(s) return s; }catch(e){} return ""; }
function setServer(n){ try{ localStorage.setItem(LS_SRV, n); }catch(e){} }
// ---------- VMX cross-match (bibamax.ph mirror of the MNP title) ----------
// MNP watch shows VidLink only; when the same title exists on VMX (bibamax),
// a "VMX" server button is appended and plays the bibamax HLS/MP4/embed.
const VBX = "https://bibamax.ph";
const vmxCache = new Map();
function npKillHls(){ try{ if(window._npHls){ try{ window._npHls.destroy(); }catch(e){} window._npHls = null; } }catch(e){} try{ const v = document.getElementById("npVid"); if(v){ try{ v.pause(); }catch(e){} } }catch(e){} }
function vmxNorm(x){ try{ return dec(String(x == null ? "" : x)).toLowerCase().replace(/\(?\b(19|20)\d{2}\b\)?/g, " ").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim(); }catch(e){ return String(x || "").toLowerCase(); } }
function vmxScore(q, c){ if(!q || !c) return 0; if(q === c) return 100; if(c.indexOf(q) >= 0 || q.indexOf(c) >= 0) return 85; const qt = q.split(" ").filter(Boolean), ct = c.split(" ").filter(Boolean); if(!qt.length || !ct.length) return 0; const set = new Set(ct); let hit = 0; qt.forEach(w => { if(set.has(w)) hit++; }); return Math.round(hit / Math.max(qt.length, ct.length) * 100); }
async function vmxJson(url){
  try{
    const rf = (window.root && window.root.superFetch) || window.superFetch || (typeof root !== "undefined" ? root.superFetch : null);
    if(rf){ const r = await rf(url); if(r){ if(typeof r.json === "function"){ const j = await r.json(); if(j) return j; } if(typeof r.text === "function"){ const t = await r.text(); if(t && t.length > 10){ try{ return JSON.parse(t); }catch(e){} } } } }
  }catch(e){}
  try{ const pr = await fetch("/proxy?url=" + encodeURIComponent(url), { credentials: "omit" }); if(pr.ok){ const j = await pr.json(); if(j) return j; } }catch(e){}
  const r2 = await fetch(url, { credentials: "omit" });
  if(!r2.ok) throw new Error("VMX " + r2.status);
  return await r2.json();
}
function vmxDecodeAttr(x){ try{ const t = document.createElement("textarea"); t.innerHTML = String(x || ""); return t.value; }catch(e){ return String(x || ""); } }
async function vmxFind(title, year){
  const qn = vmxNorm(title);
  if(!qn) return null;
  let j = null;
  try{ j = await vmxJson(VBX + "/api/search-suggest?q=" + encodeURIComponent(String(title).trim().slice(0, 80))); }catch(e){ return null; }
  if(!j) return null;
  const pool = [].concat(j.titles || [], j.series || [], j.shorts || []).filter(x => x && (x.url || x.title));
  let best = null, bestSc = 0;
  pool.forEach(it => {
    const cn = vmxNorm(it.title || "");
    if(!cn) return;
    let sc = vmxScore(qn, cn);
    try{ if(year && sc > 0 && String(it.sub || it.tag || "").indexOf(String(year)) >= 0) sc += 2; }catch(e){}
    if(sc > bestSc){ bestSc = sc; best = it; }
  });
  if(!best || bestSc < 60) return null;
  return { title: best.title || "", url: best.url || "", score: bestSc };
}
async function vmxSourcesFor(pageUrl){
  let full = String(pageUrl || "");
  if(full.charAt(0) === "/") full = VBX + full;
  if(full.indexOf("http") !== 0) full = VBX + "/" + full.replace(/^\/+/, "");
  const html = await mpText(full);
  let doc = null;
  try{ doc = new DOMParser().parseFromString(html, "text/html"); }catch(e){ return null; }
  const box = doc ? doc.querySelector("[data-player-box]") : null;
  if(!box) return null;
  let sources = [];
  try{ sources = JSON.parse(vmxDecodeAttr(box.getAttribute("data-sources") || "[]")); }catch(e){ sources = []; }
  sources = (sources || []).filter(x => x && x.url);
  if(!sources.length) return null;
  const pref = { hls: 0, mp4: 1, iframe: 2 };
  sources.sort((a, b) => ((pref[a.type] !== undefined ? pref[a.type] : 9) - (pref[b.type] !== undefined ? pref[b.type] : 9)));
  let poster = box.getAttribute("data-poster") || "";
  if(poster && poster.indexOf("http") !== 0 && poster.indexOf("//") !== 0 && poster.charAt(0) === "/") poster = VBX + poster;
  return { sources: sources, title: box.getAttribute("data-title") || "", poster: poster, page: full };
}
async function vmxResolve(title, year){
  const key = vmxNorm(title);
  if(!key) return null;
  if(vmxCache.has(key)){
    try{ const c = vmxCache.get(key); if(c && typeof c.then === "function") return await c; return c; }catch(e){ return null; }
  }
  const p = (async () => {
    const hit = await vmxFind(title, year);
    if(!hit) return null;
    try{
      const det = await vmxSourcesFor(hit.url);
      if(!det) return null;
      return { hit: hit, sources: det.sources, poster: det.poster, vmxTitle: det.title || hit.title, page: det.page };
    }catch(e){ return null; }
  })();
  vmxCache.set(key, p);
  try{ const r = await p; vmxCache.set(key, r); return r; }catch(e){ vmxCache.set(key, null); return null; }
}

// ---------- shared bits (rv/b7 styling, np ids) ----------
function npHead(active){
  const t = (id, label, href) => '<a class="' + (id === active ? "on" : "") + '" href="' + href + '">' + label + "</a>";
  return '<div class="rv-hd"><a class="rv-brand" href="#/mnp/"><span class="np-mark">MNP</span><b>MoviesNiPipay</b></a>' +
    '<nav class="rv-hnav">' + t("home", "Home", "#/mnp/") + t("movies", "Movies", "#/mnp/movies") + t("series", "TV Series", "#/mnp/series") + t("search", "Search", "#/mnp/search") + '</nav>' +
    '<a class="rv-hsearch" href="#/mnp/search" aria-label="Search"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg></a></div>';
}
function npFoot(){
  return '<footer class="rv-foot"><p>MoviesNiPipay section is 18+ only. Titles are indexed from public sources \u2014 media stays on third-party platforms.</p><p class="rv-fsub">If a server fails, tap \u2039 / \u203a to try the next one.</p></footer>';
}
function shellOpen(active){
  return '<div class="rv mnp">' + (window.ESM_Ads ? ESM_Ads.slot("top") : "") + (window.ESM_cinemaBar ? window.ESM_cinemaBar("mnp") : "") + npHead(active);
}
function loadHtml(msg){
  return '<div class="rv-load"><div class="rv-spin"></div><p>' + esc(msg || "Loading\u2026") + "</p></div>";
}
function errHtml(msg){
  return '<div class="rv-err"><h2>Something went wrong</h2><p>' + esc(msg || "Refresh the page or try again.") + '</p><p><button class="rv-btn" id="npRetry">Retry</button></p></div>';
}
function wireRetry(fn){ const b = document.getElementById("npRetry"); if(b) b.onclick = fn; }
function cardHtml(it){
  return '<a class="rv-card" href="#/mnp/title/' + esc(it.slug) + '"><span class="rv-post">' +
    (it.poster ? '<img src="' + esc(it.poster) + '" alt="' + esc(it.title) + '" loading="lazy">' : '<span class="rv-castno">?</span>') + "</span>" +
    '<span class="rv-ct">' + esc(it.title) + "</span>" +
    '<span class="rv-cm">' + esc([it.quality, it.year, it.ktype].filter(Boolean).join(" \u00b7 ")) + "</span></a>";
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
    const bd = it._bd || "";
    return '<div class="rv-slide' + (i === 0 ? " on" : "") + '" data-np-slide="' + i + '">' +
    (bd ? '<img class="rv-bd" src="' + esc(bd) + '" alt="">' : "") +
    '<div class="rv-vig"></div>' +
    '<div class="rv-heroin"><h1>' + esc(it.title) + "</h1>" +
    '<div class="rv-facts"><span class="rv-match">' + esc(it.quality || "HD") + "</span>" + (it.meta ? "<span>" + esc(it.meta.slice(0, 90)) + "</span>" : "") + "</div>" +
    (it.desc ? '<p class="rv-ov">' + esc(it.desc) + "</p>" : "") +
    '<div class="rv-cta"><a class="rv-btn" href="#/mnp/watch/' + esc(it.slug) + '"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M7 4.87v14.26c0 .8.87 1.28 1.54.85l11.2-7.13a1 1 0 0 0-1.7L8.54 4.02C7.87 3.6 7 4.07 7 4.87Z"></path></svg><span>Play</span></a>' +
    '<a class="rv-btn rv-btndim" href="#/mnp/title/' + esc(it.slug) + '"><span>More Info</span></a></div></div></div>';
  };
  return '<section class="rv-hero" id="npHero">' + slides.map(one).join("") +
    '<div class="rv-dots">' + slides.map((s, i) => '<button aria-label="slide" data-np-dot="' + i + '" class="' + (i === 0 ? "on" : "") + '"></button>').join("") + "</div></section>";
}
function wireHero(t){
  heroStop();
  const root = document.getElementById("npHero"); if(!root) return;
  const slides = [...root.querySelectorAll("[data-np-slide]")];
  const dots = [...root.querySelectorAll("[data-np-dot]")];
  if(slides.length < 2) return;
  let cur = 0;
  const show = i => {
    cur = (i + slides.length) % slides.length;
    slides.forEach((s, k) => s.classList.toggle("on", k === cur));
    dots.forEach((d, k) => d.classList.toggle("on", k === cur));
  };
  dots.forEach(d => { d.onclick = () => show(Number(d.getAttribute("data-np-dot"))); });
  heroTimer = setInterval(() => { if(t !== tok){ heroStop(); return; } show(cur + 1); }, 8000);
}

// ----- home -----
async function showHome(page){
  const t = ++tok;
  heroStop();
  viewEl().innerHTML = shellOpen("home") + '<div id="npBody">' + loadHtml("Loading movies\u2026") + "</div>" + npFoot() + "</div>";
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  try{
    const [homeHtml, listHtml] = await Promise.all([page === 1 ? mpText(MP + "/") : Promise.resolve(""), mpText(page > 1 ? MP + "/latest-movies/page/" + page + "/" : MP + "/latest-movies/")]);
    if(t !== tok) return;
    const items = parseBox(listHtml);
    const pages = Math.max(page, pagMax(listHtml));
    const feat = page === 1 ? parseSlider(homeHtml).slice(0, 5) : items.slice(0, 5).map(x => ({ slug: x.slug, title: x.title, quality: x.quality, meta: x.year, desc: "", _bd: "" }));
    try{
      if(page === 1) await Promise.all(feat.map(f => mpDetail(f.slug).then(dd => { f._bd = f._bd || dd.backdrop || ""; if(!f.desc && dd.desc) f.desc = dd.desc; }).catch(() => {})));
      if(t !== tok) return;
    }catch(e){}
    const b = document.getElementById("npBody");
    if(!b) return;
    b.innerHTML = heroHtml(feat) +
      '<section class="rv-sec"><div class="rv-sechd"><h2>Latest Movies &amp; Series</h2><a class="b7-more" href="#/mnp/movies">View all \u203a</a></div>' +
      gridHtml(items) + "</section>" + pgHtml("/mnp/", page, pages);
    wireHero(t);
  }catch(e){ if(t !== tok) return; const b = document.getElementById("npBody"); if(b){ b.innerHTML = errHtml("Could not load the catalog."); wireRetry(() => showHome(page)); } }
}

// ----- browse movies (genre chips) -----
async function showBrowse(qp){
  const t = ++tok;
  heroStop();
  const page = Math.max(1, parseInt(qp.page || "1", 10) || 1);
  const genre = String(qp.genre || "");
  viewEl().innerHTML = shellOpen("movies") + '<div id="npBody">' + loadHtml("Loading movies\u2026") + "</div>" + npFoot() + "</div>";
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  try{
    const base = genre ? "/genre/" + genre + "/" : "/latest-movies/";
    const url = MP + base + (page > 1 ? "page/" + page + "/" : "");
    const html = await mpText(url);
    if(t !== tok) return;
    const items = parseBox(html);
    const pages = Math.max(page, pagMax(html));
    const nav = "/mnp/movies" + (genre ? "?genre=" + encodeURIComponent(genre) : "");
    const chips = ['<a class="b7-chip' + (!genre ? " on" : "") + '" href="#/mnp/movies">All</a>'] +
      GENRES.map(g => '<a class="b7-chip' + (g === genre ? " on" : "") + '" href="#/mnp/movies?genre=' + g + '">' + esc(pretty(g)) + "</a>").join("");
    const b = document.getElementById("npBody");
    if(!b) return;
    b.innerHTML = '<section class="rv-sec"><div class="rv-sechd"><h2>Browse Movies' + (genre ? " \u00b7 " + esc(pretty(genre)) : "") + "</h2></div>" +
      '<div class="b7-chips">' + chips + "</div>" +
      gridHtml(items) + "</section>" + pgHtml(nav, page, pages);
  }catch(e){ if(t !== tok) return; const b = document.getElementById("npBody"); if(b){ b.innerHTML = errHtml("Could not load the catalog."); wireRetry(() => showBrowse(qp)); } }
}

// ----- series A-Z -----
async function showSeries(qp){
  const t = ++tok;
  heroStop();
  const letter = String(qpL(qp) || "");
  viewEl().innerHTML = shellOpen("series") + '<div id="npBody">' + loadHtml("Loading series\u2026") + "</div>" + npFoot() + "</div>";
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  try{
    const html = await mpText(MP + "/series-lists/");
    if(t !== tok) return;
    let doc = null;
    try{ doc = new DOMParser().parseFromString(html, "text/html"); }catch(e){}
    const groups = [];
    if(doc) doc.querySelectorAll(".soralist .blc").forEach(bl => {
      const nm = bl.querySelector("span a[name]");
      const L = nm ? (nm.getAttribute("name") || "").toUpperCase() : "#";
      const items = [];
      bl.querySelectorAll("a.series.tip").forEach(a => {
        const href = a.getAttribute("href") || "";
        const mSl = (href.match(/moviesnipipay\.me\/([^\/?#]+)/) || [])[1] || "";
        if(mSl) items.push({ slug: decodeURIComponent(mSl), title: (a.textContent || "").trim() });
      });
      if(items.length) groups.push({ L: L, items: items });
    });
    const letters = groups.map(g => g.L);
    const shown = groups.filter(g => !letter || g.L === letter);
    const chips = ['<a class="b7-chip' + (!letter ? " on" : "") + '" href="#/mnp/series">All</a>'] +
      letters.map(L => '<a class="b7-chip' + (L === letter ? " on" : "") + '" href="#/mnp/series?L=' + encodeURIComponent(L) + '">' + esc(L) + "</a>").join("");
    let body = '<section class="rv-sec"><div class="rv-sechd"><h2>TV Series A\u2013Z</h2></div><div class="b7-chips">' + chips + "</div>";
    if(!shown.length) body += '<p class="b7-count">No series found.</p>';
    shown.forEach(g => {
      body += '<section class="rv-sec"><div class="rv-sechd"><h2>' + esc(g.L) + '</h2><span class="mv-secsub">' + g.items.length + " shows</span></div>" +
        '<div class="np-eps">' + g.items.map(it => '<a class="np-ep" href="#/mnp/title/' + esc(it.slug) + '">' + esc(it.title) + "</a>").join("") + "</div></section>";
    });
    const b = document.getElementById("npBody");
    if(b) b.innerHTML = body;
  }catch(e){ if(t !== tok) return; const b = document.getElementById("npBody"); if(b){ b.innerHTML = errHtml("Could not load the series list."); wireRetry(() => showSeries(qp)); } }
}
function qpL(qp){ try{ return qsParse(qp).L || ""; }catch(e){ return ""; } }

// ----- search -----
async function showSearch(q){
  const t = ++tok;
  heroStop();
  viewEl().innerHTML = shellOpen("search") + '<div id="npBody">' +
    '<div class="b7-search"><input id="npQ" type="search" placeholder="Search movies & series\u2026" value="' + esc(q) + '"><button class="rv-btn" id="npGo"><span>Search</span></button></div>' +
    '<div id="npRes">' + (q ? loadHtml("Searching\u2026") : '<p class="b7-count">Type a title above. The whole catalog is searchable.</p>') + "</div></div>" + npFoot() + "</div>";
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  const qi = document.getElementById("npQ");
  const go = () => { const v = qi ? qi.value.trim() : ""; location.hash = "#/mnp/search" + (v ? "?q=" + encodeURIComponent(v) : ""); };
  const gb = document.getElementById("npGo");
  if(gb) gb.onclick = go;
  if(qi) qi.onkeydown = e => { if(e.key === "Enter"){ e.preventDefault(); go(); } };
  if(!q) return;
  try{
    const html = await mpText(MP + "/?s=" + encodeURIComponent(q));
    if(t !== tok) return;
    const items = parseBox(html);
    const box = document.getElementById("npRes");
    if(box) box.innerHTML = '<p class="b7-count">' + items.length + " result" + (items.length === 1 ? "" : "s") + ' for \u201c' + esc(q) + "\u201d</p>" + gridHtml(items);
  }catch(e){ if(t !== tok) return; const box = document.getElementById("npRes"); if(box){ box.innerHTML = errHtml("Search failed."); wireRetry(() => showSearch(q)); } }
}

// ----- detail -----
async function showDetail(slug){
  const t = ++tok;
  heroStop(); npKillHls();
  viewEl().innerHTML = shellOpen("") + '<div id="npBody">' + loadHtml() + "</div>" + npFoot() + "</div>";
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  try{
    const d = await mpDetail(slug);
    if(t !== tok) return;
    const b = document.getElementById("npBody");
    if(!b) return;
    const isSeries = d.eps.length > 0;
    let action = "";
    if(isSeries){
      action = "";
    } else if(d.servers.length){
      action = '<div class="rv-detbtns"><a class="rv-btn" href="#/mnp/watch/' + esc(d.slug) + '"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M7 4.87v14.26c0 .8.87 1.28 1.54.85l11.2-7.13a1 1 0 0 0-1.7L8.54 4.02C7.87 3.6 7 4.07 7 4.87Z"></path></svg><span>Watch Now</span></a></div>';
    } else {
      action = '<p class="b7-count" id="npVmxCheck">Checking VMX version\u2026</p>';
    }
    b.innerHTML =
      '<div class="rv-det">' + (d.backdrop ? '<img class="rv-detbd" src="' + esc(d.backdrop) + '" alt="">' : "") + '<div class="rv-detvig"></div>' +
      '<div class="rv-detmain">' +
      '<div class="rv-detinfo"><h1>' + esc(d.title) + "</h1>" +
      '<p class="rv-detmeta">' + [d.quality, d.year, d.ktype || (isSeries ? "TV Series" : "Movie")].filter(Boolean).map(esc).join(" \u00b7 ") + "</p>" +
      (d.genres.length ? '<p class="rv-detgenres">' + esc(d.genres.join(" \u00b7 ")) + "</p>" : "") +
      action +
      (d.desc ? '<p class="rv-ovfull">' + esc(d.desc) + "</p>" : "") +
      "</div></div></div>" +
      (isSeries ? '<section class="rv-sec"><div class="rv-sechd"><h2>Episodes</h2><span class="mv-secsub">' + d.eps.length + " episodes</span></div>" + '<div class="np-eps">' + d.eps.slice().reverse().map(ep =>
        '<a class="np-ep" href="#/mnp/watch/' + esc(ep.slug) + '">' + esc(ep.num || ep.title || ep.slug) + "</a>").join("") + "</div></section>" : "") +
      (d.cast.length ? '<section class="rv-sec"><div class="rv-sechd"><h2>Cast</h2></div><div style="padding:0 16px">' +
        d.cast.map(c => '<span class="b7-tag">' + esc(c) + "</span>").join("") + "</div></section>" : "") +
      (d.rel.length ? '<section class="rv-sec"><div class="rv-sechd"><h2>More Like This</h2></div>' + gridHtml(d.rel) + "</section>" : "");
    if(!isSeries && !d.servers.length){
      vmxResolve(d.title, d.year).then(vmx => {
        if(t !== tok) return;
        const el = document.getElementById("npVmxCheck");
        if(!el) return;
        if(vmx && vmx.sources && vmx.sources.length){
          el.outerHTML = '<div class="rv-detbtns"><a class="rv-btn" href="#/mnp/watch/' + esc(d.slug) + '"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M7 4.87v14.26c0 .8.87 1.28 1.54.85l11.2-7.13a1 1 0 0 0-1.7L8.54 4.02C7.87 3.6 7 4.07 7 4.87Z"></path></svg><span>Watch Now</span></a></div><p class="b7-count">Also available on VMX.</p>';
        } else {
          el.textContent = "No playable source found for this title.";
        }
      }).catch(() => { if(t !== tok) return; const el = document.getElementById("npVmxCheck"); if(el) el.textContent = "No playable source found for this title."; });
    }
  }catch(e){ if(t !== tok) return; const b = document.getElementById("npBody"); if(b){ b.innerHTML = errHtml("Title not found."); wireRetry(() => showDetail(slug)); } }
}

async function showWatch(slug, qs){
  const t = ++tok;
  heroStop(); npKillHls();
  const qp = qsParse(qs);
  viewEl().innerHTML = shellOpen("") + '<div id="npBody">' + loadHtml("Loading player\u2026") + "</div>" + npFoot() + "</div>";
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  try{
    const d = await mpDetail(slug);
    if(t !== tok) return;
    const isEp = !!d.infoSlug;
    let sibs = [], sibIdx = -1, backSlug = d.slug, backLabel = "Back to details";
    if(isEp){
      backSlug = d.infoSlug; backLabel = "Back to series";
      try{
        const p = await mpDetail(d.infoSlug);
        if(t !== tok) return;
        sibs = p.eps.slice().reverse(); // page lists newest-first; play order is oldest-first
        sibIdx = sibs.findIndex(e => e.slug === slug);
      }catch(e){}
    }
    const urls = d.servers.slice(); // VidLink only (serversFromDoc policy)
    const stored = getServer();
    const wantVmx = qp.server === "VMX" || (!qp.server && stored === "VMX");
    if(!urls.length && !isEp){
      // No VidLink — hold the page and check VMX before giving up.
      const b0 = document.getElementById("npBody");
      if(b0) b0.innerHTML = '<p class="rv-back"><a href="#/mnp/title/' + esc(backSlug) + '">\u2039 ' + esc(backLabel) + "</a></p>" +
        '<div class="rv-load"><div class="rv-spin"></div><p>Checking VMX version\u2026</p></div>';
      let vmx0 = null;
      try{ vmx0 = await vmxResolve(d.title, d.year); }catch(e){ vmx0 = null; }
      if(t !== tok) return;
      if(!vmx0 || !vmx0.sources || !vmx0.sources.length){
        const b9 = document.getElementById("npBody");
        if(b9) b9.innerHTML = errHtml("No playable source matched this title.");
        wireRetry(() => showWatch(slug, qs));
        return;
      }
      urls.push({ name: "VMX", src: "", vmxSources: vmx0.sources, vmxTitle: vmx0.vmxTitle });
    } else if(!urls.length){
      const b = document.getElementById("npBody");
      if(b) b.innerHTML = errHtml("No playable source matched this title.");
      wireRetry(() => showWatch(slug, qs));
      return;
    }
    let startName = urls[0].name;
    if(qp.server && urls.some(u => u.name === qp.server)) startName = qp.server;
    else if(!qp.server && stored && urls.some(u => u.name === stored)) startName = stored;
    const b = document.getElementById("npBody");
    if(!b) return;
    const sibBtn = (e2, label) => e2 ? '<a class="rv-btn rv-btndim" href="#/mnp/watch/' + esc(e2.slug) + '"><span>' + label + " " + esc(e2.num || e2.title) + "</span></a>" : "";
    b.innerHTML = '<p class="rv-back"><a href="#/mnp/title/' + esc(backSlug) + '">\u2039 ' + esc(backLabel) + "</a></p>" +
      '<div class="rv-stage"><iframe id="npFrame" title="player" referrerpolicy="no-referrer-when-downgrade" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen></iframe>' +
      '<video id="npVid" controls playsinline preload="auto" hidden></video>' +
      '<div class="rv-stat" id="npStat">Finding the best server\u2026</div></div>' +
      (window.ESM_Ads ? ESM_Ads.slot("player") : "") +
      '<div class="rv-info"><div><h1>' + esc(d.title) + "</h1>" +
      '<p class="rv-meta">' + esc([d.quality, d.year, d.ktype].filter(Boolean).join(" \u00b7 ")) + "</p></div></div>" +
      (isEp && sibs.length ? '<div class="rv-prevnext">' + (sibIdx > 0 ? sibBtn(sibs[sibIdx - 1], "\u2039 Prev") : "") + (sibIdx >= 0 && sibIdx < sibs.length - 1 ? sibBtn(sibs[sibIdx + 1], "Next \u203a") : "") + "</div>" : "") +
      '<div class="rv-srvrow"><button class="rv-arrow" id="npPrev" aria-label="Previous server">\u2039</button>' +
      '<div class="rv-srvs" id="npSrvs">' + urls.map(n => '<button class="rv-srv' + (n.name === startName ? " on" : "") + '" data-np-srv="' + esc(n.name) + '">' + esc(n.name) + "</button>").join("") + "</div>" +
      '<button class="rv-arrow" id="npNext" aria-label="Next server">\u203a</button></div>' +
      '<p class="rv-note">Server: <b id="npSrvName">' + esc(startName) + "</b> \u00b7 If it fails, tap \u2039 / \u203a.</p>";
    try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); } }catch(e){}
    let cur = startName;
    const stat = m => { const el = document.getElementById("npStat"); if(el) el.textContent = m; };
    const frame = () => document.getElementById("npFrame");
    const vid = () => document.getElementById("npVid");
    const byName = n => urls.filter(u => u.name === n)[0];
    function mark(on){
      document.querySelectorAll("#npSrvs .rv-srv").forEach(x => x.classList.toggle("on", x.getAttribute("data-np-srv") === on));
      const nm = document.getElementById("npSrvName"); if(nm) nm.textContent = on;
    }
    function stopVid(){ const v = vid(); if(v){ try{ v.pause(); }catch(e){} } if(window._npHls){ try{ window._npHls.destroy(); }catch(e){} window._npHls = null; } }
    function play(name){
      cur = name; mark(name); setServer(name);
      stopVid();
      const u = byName(name);
      const f = frame(), v = vid();
      if(!u){ stat(name + " has no embed \u2014 tap \u203a for the next server."); if(f) f.removeAttribute("src"); return; }
      if(u.vmxSources && u.vmxSources.length){
        const list = u.vmxSources;
        const playVmxAt = (idx) => {
          if(t !== tok) return;
          if(idx >= list.length){ stat("VMX failed \u2014 tap \u203a for the next server."); return; }
          const s0 = list[idx];
          const f2 = frame(), v2 = vid();
          if(s0.type === "iframe"){
            stopVid();
            if(v2){ v2.hidden = true; v2.removeAttribute("src"); }
            if(f2){ f2.hidden = false; stat("Loading VMX (embed)\u2026"); f2.src = s0.url; }
            return;
          }
          if(f2){ f2.hidden = true; f2.removeAttribute("src"); }
          if(v2){
            stopVid();
            v2.hidden = false;
            stat("Loading VMX (" + String(s0.type).toUpperCase() + ")\u2026");
            const begin = () => { try{ const pr = v2.play(); if(pr && pr.catch) pr.catch(() => { if(t === tok) stat("VMX ready \u2014 tap play."); }); }catch(e){} };
            v2.onplaying = () => { if(t === tok) stat("Playing via VMX"); };
            v2.onerror = () => { if(t === tok) playVmxAt(idx + 1); };
            if(s0.type === "hls" && window.Hls && window.Hls.isSupported()){
              try{
                const h = new window.Hls({ maxBufferLength: 24, capLevelToPlayerSize: true });
                window._npHls = h;
                h.loadSource(s0.url); h.attachMedia(v2);
                h.on(window.Hls.Events.MANIFEST_PARSED, begin);
                h.on(window.Hls.Events.ERROR, (_, dd) => {
                  if(!dd || !dd.fatal) return;
                  if(t !== tok) return;
                  try{ h.destroy(); }catch(e){}
                  if(window._npHls === h) window._npHls = null;
                  playVmxAt(idx + 1);
                });
              }catch(e){ try{ v2.src = s0.url; }catch(e2){} }
            } else {
              try{ v2.src = s0.url; }catch(e){}
            }
            if(!(s0.type === "hls" && window.Hls && window.Hls.isSupported())){
              v2.addEventListener("loadedmetadata", begin, { once: true });
            }
          }
        };
        playVmxAt(0);
        return;
      }
      if(v){ v.hidden = true; }
      if(f){ f.hidden = false; stat("Loading " + name + "\u2026"); f.src = u.src; }
    }
    const ord = () => urls.map(u => u.name);
    const prev = document.getElementById("npPrev");
    const next = document.getElementById("npNext");
    if(prev) prev.onclick = () => { const o = ord(); play(o[(o.indexOf(cur) + o.length - 1) % o.length]); };
    if(next) next.onclick = () => { const o = ord(); play(o[(o.indexOf(cur) + 1) % o.length]); };
    const box = document.getElementById("npSrvs");
    if(box) box.onclick = ev => {
      const x = ev.target && ev.target.closest ? ev.target.closest("[data-np-srv]") : null;
      if(x) play(x.getAttribute("data-np-srv"));
    };
    const fr0 = frame();
    if(fr0){
      fr0.onload = () => { if(t === tok && !fr0.hidden) stat("Playing via " + cur); };
      fr0.onerror = () => { if(t === tok) stat(cur + " failed \u2014 tap \u203a for the next server."); };
    }
    play(startName);
    if(!isEp){
      vmxResolve(d.title, d.year).then(vmx => {
        if(t !== tok) return;
        if(!vmx || !vmx.sources || !vmx.sources.length) return;
        if(urls.some(u => u.name === "VMX")) return;
        urls.push({ name: "VMX", src: "", vmxSources: vmx.sources, vmxTitle: vmx.vmxTitle });
        const bx = document.getElementById("npSrvs");
        if(bx && !bx.querySelector('[data-np-srv="VMX"]')){
          const btn = document.createElement("button");
          btn.className = "rv-srv"; btn.setAttribute("data-np-srv", "VMX"); btn.textContent = "VMX";
          bx.appendChild(btn);
        }
        stat("VMX version found \u2014 tap VMX to play it.");
        if(wantVmx) play("VMX");
      }).catch(() => {});
    }
  }catch(e){ if(t !== tok) return; const b = document.getElementById("npBody"); if(b){ b.innerHTML = errHtml("Could not load this title."); wireRetry(() => showWatch(slug, qs)); } }
}

// ---------- route ----------
function route(path, qs){
  heroStop(); try{ npKillHls(); }catch(e){}
  curPath = path; curQs = qs || "";
  if(!npAgeOk()){ npGate(); return; }
  const sub = path.replace(/^\/mnp\/?/, "/");
  const qp = qsParse(qs);
  if(sub === "/" || sub === "") return showHome(Math.max(1, parseInt(qp.page || "1", 10) || 1));
  if(sub === "/movies") return showBrowse(qp);
  if(sub === "/series") return showSeries(qs);
  if(sub === "/search") return showSearch(qp.q || "");
  let m = sub.match(/^\/title\/([^\/?#]+)\/?$/);
  if(m) return showDetail(m[1]);
  m = sub.match(/^\/watch\/([^\/?#]+)\/?$/);
  if(m) return showWatch(m[1], qs);
  return showHome(1);
}
window.ESM_MNP = { route: route, gateEntry: gateEntry, art: ART, logo: LOGO };
})();


/* ===== VENDORED: atl.js (inlined so mobile-git pushes can't drop it) ===== */
/* Atlantic — in-app atlantic.bz-style clone (movies + TV series).
   Catalog: https://db.wecollege.net (keyless TMDB-compatible JSON, CORS-open).
   Playback: multi-server embeds (Vidsrc HD default, Azute proven, extras as
   fallback), per-video bad-server memory, prev/next cycling, continue S/E,
   Continue-Watching rail + My List (localStorage). Download: mediatv. */
(() => {
const DB = "https://db.wecollege.net/3";
const IMG = "https://image.tmdb.org/t/p/";
const ART = "data:image/jpeg;base64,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";
const viewEl = () => document.getElementById("bxView");
const esc = s => String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const img = (p, size) => p ? IMG + (size || "w342") + p : "";
const yearOf = d => (d || "").slice(0, 4);
const LS_SRV = "esm_atl_srv", LS_LIST = "esm_atl_list", LS_BAD = "esm_atl_bad", LS_CW = "esm_atl_cw";

// ---------- embed servers (Vidsrc HD default, Azute proven, extras fallback) ----------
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
// continue watching (with poster meta for the home rail)
function cwRead(){ try{ const a = JSON.parse(localStorage.getItem(LS_CW) || "{}"); return (a && typeof a === "object") ? a : {}; }catch(e){ return {}; } }
function cwList(){ try{ return Object.keys(cwRead()).map(k => cwRead()[k]).filter(x => x && x.id).sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 12); }catch(e){ return []; } }
function cwGet(type,id){ try{ return cwRead()[type+":"+id] || null; }catch(e){ return null; } }
function cwSet(rec){ try{ const a = cwRead(); a[rec.type+":"+rec.id] = { type: rec.type, id: String(rec.id), title: rec.title || "", poster: rec.poster || "", s: rec.s || 1, e: rec.e || 1, at: Date.now() }; const ks = Object.keys(a).sort((x, y) => (a[y].at || 0) - (a[x].at || 0)).slice(0, 30); const o = {}; ks.forEach(k => { o[k] = a[k]; }); localStorage.setItem(LS_CW, JSON.stringify(o)); }catch(e){} }

// ---------- diag ----------
window.__atDiag = [];
function diagPush(s){ try{ window.__atDiag.push(s); window.__atDiag = window.__atDiag.slice(-12); }catch(e){} }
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
if(!window.__atErrHook){
  window.__atErrHook = true;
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
async function atJson(path){
  const url = DB + path;
  let j = await tryJson("direct", url);
  if(j) return j;
  j = await tryJson("proxy", proxyUrl(url));
  if(j) return j;
  const cs = corsUrls(url);
  for(let i = 0; i < cs.length; i++){ j = await tryJson("cors" + (i+1), cs[i]); if(j) return j; }
  try{ const s = await root.superFetch(url); j = JSON.parse(await s.text()); diagPush("super:ok"); return j; }catch(e){ diagPush("super:fail"); }
  throw new Error("Atlantic load failed");
}

// ---------- shared bits ----------
function atHead(active){
  const t = (id, label, href) => '<a class="' + (id === active ? "on" : "") + '" href="' + href + '">' + label + '</a>';
  return '<div class="rv-hd"><a class="rv-brand" href="#/atl/"><span class="rv-mark">A</span><b>Atlantic</b></a>' +
    '<nav class="rv-hnav">' + t("home", "Home", "#/atl/") + t("movies", "Movies", "#/atl/movies") + t("series", "TV Shows", "#/atl/series") + t("list", "My List", "#/atl/list") + '</nav>' +
    '<a class="rv-hsearch" href="#/atl/search" aria-label="Search"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg></a></div>';
}
function atFoot(){
  return '<footer class="rv-foot"><p>Atlantic does not host any files. Titles are indexed from public sources \u2014 media stays on third-party platforms.</p><p class="rv-fsub">If a server fails, tap \u2039 / \u203a to try the next one.</p></footer>';
}
function errHtml(msg){
  let dg = "";
  try{ dg = (window.__atDiag || []).join(" "); }catch(e){}
  return '<div class="rv-err"><h2>Something went wrong</h2><p>' + esc(msg || "Refresh the page or try again.") + '</p>' +
  (dg ? '<p class="rv-diag">diag: ' + esc(dg) + '</p>' : "") + '<p><button class="rv-btn" id="atRetry">Retry</button></p></div>';
}
function wireRetry(fn){ const b = document.getElementById("atRetry"); if(b) b.onclick = fn; }
function normItem(m, type){
  return { type: type, id: m.id, title: m.title || m.name || "Untitled",
    poster: img(m.poster_path, "w342"), backdrop: img(m.backdrop_path, "w780"), backdropLg: img(m.backdrop_path, "w1280"),
    date: m.release_date || m.first_air_date || "", rating: m.vote_average || 0,
    overview: m.overview || "", gids: m.genre_ids || [] };
}
function cardHtml(it){
  return '<a class="rv-card" href="#/atl/' + it.type + '/' + it.id + '"><span class="rv-post"><img src="' + esc(it.poster || "") + '" alt="' + esc(it.title) + '" loading="lazy"></span>' +
    '<span class="rv-ct">' + esc(it.title) + '</span>' +
    '<span class="rv-cm">' + (it.rating ? '\u2605 ' + Number(it.rating).toFixed(1) + ' \u00b7 ' : "") + esc(yearOf(it.date)) + '</span></a>';
}
function railHtml(title, items){
  if(!items || !items.length) return "";
  return '<section class="rv-sec"><div class="rv-sechd"><h2>' + esc(title) + '</h2></div>' +
    '<div class="rv-railwrap"><div class="rv-rail">' + items.map(cardHtml).join("") + '</div></div></section>';
}
function cwRailHtml(){
  const l = cwList();
  if(!l.length) return "";
  const cards = l.map(x => '<a class="rv-card" href="#/atl/watch/' + x.type + '/' + x.id + (x.type === "series" ? "?s=" + (x.s || 1) + "&e=" + (x.e || 1) : "") + '"><span class="rv-post"><img src="' + esc(x.poster || "") + '" alt="' + esc(x.title) + '" loading="lazy"></span>' +
    '<span class="rv-ct">' + esc(x.title) + '</span><span class="rv-cm">' + (x.type === "series" ? "S" + (x.s || 1) + " E" + (x.e || 1) : "Movie") + '</span></a>').join("");
  return '<section class="rv-sec"><div class="rv-sechd"><h2>Continue Watching</h2></div>' +
    '<div class="rv-railwrap"><div class="rv-rail">' + cards + '</div></div></section>';
}

// ---------- hero carousel ----------
let heroTimer = 0;
function heroStop(){ if(heroTimer){ clearInterval(heroTimer); heroTimer = 0; } }
function heroHtml(slides){
  if(!slides.length) return "";
  const one = (s, i) => '<div class="rv-slide' + (i === 0 ? " on" : "") + '" data-at-slide="' + i + '">' +
    (s.backdropLg ? '<img class="rv-bd" src="' + esc(s.backdropLg) + '" alt="">' : "") +
    '<div class="rv-vig"></div>' +
    '<div class="rv-heroin"><h1>' + esc(s.title) + '</h1>' +
    '<div class="rv-facts"><span class="rv-match">' + (s.rating ? Math.round(Number(s.rating) * 10) + "% Match" : "New") + '</span><span>' + esc(yearOf(s.date)) + '</span><span>' + (s.type === "series" ? "TV Series" : "Movie") + '</span><span class="rv-hd">HD</span></div>' +
    (s.overview ? '<p class="rv-ov">' + esc(s.overview.slice(0, 180)) + '</p>' : "") +
    '<div class="rv-cta"><a class="rv-btn" href="#/atl/watch/' + s.type + '/' + s.id + '"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M7 4.87v14.26c0 .8.87 1.28 1.54.85l11.2-7.13a1 1 0 0 0 0-1.7L8.54 4.02C7.87 3.6 7 4.07 7 4.87Z"></path></svg><span>Play</span></a>' +
    '<a class="rv-btn rv-btndim" href="#/atl/' + s.type + '/' + s.id + '"><span>More Info</span></a></div></div></div>';
  return '<section class="rv-hero" id="atHero">' + slides.map(one).join("") +
    '<div class="rv-dots">' + slides.map((s, i) => '<button aria-label="' + esc(s.title) + '" data-at-dot="' + i + '" class="' + (i === 0 ? "on" : "") + '"></button>').join("") + '</div></section>';
}
function wireHero(t){
  heroStop();
  const rootEl = document.getElementById("atHero"); if(!rootEl) return;
  const slides = [...rootEl.querySelectorAll("[data-at-slide]")];
  const dots = [...rootEl.querySelectorAll("[data-at-dot]")];
  if(slides.length < 2) return;
  let cur = 0;
  const show = i => {
    cur = (i + slides.length) % slides.length;
    slides.forEach((s, k) => s.classList.toggle("on", k === cur));
    dots.forEach((d, k) => d.classList.toggle("on", k === cur));
  };
  dots.forEach(d => { d.onclick = () => show(Number(d.getAttribute("data-at-dot"))); });
  heroTimer = setInterval(()=>{ if(t !== tok){ heroStop(); return; } show(cur + 1); }, 8000);
}

// ---------- views ----------
let tok = 0;
function killHero(){ heroStop(); }
function atAdsTop(){ return (window.ESM_Ads ? ESM_Ads.slot("top") : ""); }
function atAdsPlayer(){ return (window.ESM_Ads ? ESM_Ads.slot("player") : ""); }
function shellOpen(active){
  return '<div class="rv">' + atAdsTop() + (window.ESM_cinemaBar ? window.ESM_cinemaBar("atl") : "") + atHead(active);
}

// ----- home -----
async function showHome(){
  const t = ++tok;
  killHero();
  stopWatch();
  viewEl().innerHTML = shellOpen("home") + '<div id="atBody"><div class="rv-load"><div class="rv-spin"></div><p>Loading\u2026</p></div></div>' + atFoot() + '</div>';
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  try{
    const [tr, tvm, topm, toptv] = await Promise.all([
      atJson("/trending/all/day?language=en&page=1"),
      atJson("/trending/tv/day?language=en&page=1"),
      atJson("/movie/top_rated?language=en&region=US&page=1"),
      atJson("/tv/top_rated?language=en&page=1")
    ]);
    if(t !== tok) return;
    const all = (tr.results || []).filter(m => m.backdrop_path);
    const hero = all.slice(0, 5).map(m => normItem(m, m.media_type === "tv" ? "series" : "movie"));
    const top10 = all.slice(0, 10).map(m => normItem(m, m.media_type === "tv" ? "series" : "movie"));
    const top10Html = top10.length ? '<section class="rv-sec"><div class="rv-sechd"><h2>Top 10 Today</h2></div><div class="rv-railwrap"><div class="rv-rail">' +
      top10.map((it, i) => '<a class="rv-top" href="#/atl/' + it.type + '/' + it.id + '"><span class="rv-rank">' + (i + 1) + '</span><span class="rv-post"><img src="' + esc(it.poster || "") + '" alt="' + esc(it.title) + '" loading="lazy"></span></a>').join("") +
      '</div></div></section>' : "";
    const b = viewEl().querySelector("#atBody");
    if(!b) return;
    b.innerHTML = heroHtml(hero) + '<div class="rv-rows">' +
      cwRailHtml() +
      top10Html +
      railHtml("Trending Movies", (tr.results || []).filter(m => m.media_type !== "tv").slice(0, 18).map(m => normItem(m, "movie"))) +
      railHtml("Trending TV Shows", (tvm.results || []).slice(0, 18).map(m => normItem(m, "series"))) +
      railHtml("Top Rated Movies", (topm.results || []).slice(0, 18).map(m => normItem(m, "movie"))) +
      railHtml("Top Rated TV Shows", (toptv.results || []).slice(0, 18).map(m => normItem(m, "series"))) +
      '</div>';
    wireHero(t);
  }catch(e){ if(t === tok){ diagErr("home", e); const b = viewEl().querySelector("#atBody"); if(b) b.innerHTML = errHtml(); wireRetry(showHome); } }
}

// ----- browse (movies / series) -----
async function showBrowse(kind){
  const t = ++tok;
  killHero();
  stopWatch();
  const isM = kind === "movies";
  const label = isM ? "Movies" : "TV Shows";
  const ty = isM ? "movie" : "series";
  viewEl().innerHTML = shellOpen(isM ? "movies" : "series") + '<div class="rv-pageh"><h1>' + label + '</h1><span class="rv-secsub" id="atBCrumb">Browse ' + label.toLowerCase() + '</span></div>' +
    '<div class="rv-genres" id="atGenres"></div><div id="atBody"><div class="rv-load"><div class="rv-spin"></div><p>Loading\u2026</p></div></div>' + atFoot() + '</div>';
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  try{
    const gk = isM ? "movie" : "tv";
    const [gg, pop] = await Promise.all([
      atJson("/genre/" + gk + "/list?language=en"),
      atJson("/" + (isM ? "movie" : "tv") + "/popular?language=en&region=US&page=1")
    ]);
    if(t !== tok) return;
    const genres = gg.genres || [];
    const gb = viewEl().querySelector("#atGenres");
    if(gb) gb.innerHTML = '<button class="rv-chip on" data-g="">All</button>' + genres.slice(0, 14).map(g => '<button class="rv-chip" data-g="' + g.id + '">' + esc(g.name) + '</button>').join("");
    const paint = arr => {
      const b = viewEl().querySelector("#atBody");
      if(b) b.innerHTML = '<div class="rv-grid">' + (arr || []).slice(0, 36).map(m => cardHtml(normItem(m, ty))).join("") + '</div>';
    };
    paint((pop.results || []));
    if(gb) gb.onclick = async e => {
      const c = e.target && e.target.closest ? e.target.closest("[data-g]") : null;
      if(!c) return;
      gb.querySelectorAll(".rv-chip").forEach(x => x.classList.toggle("on", x === c));
      const gid = c.getAttribute("data-g");
      const cr = viewEl().querySelector("#atBCrumb");
      if(cr) cr.textContent = gid ? "Genre: " + c.textContent : "Browse " + label.toLowerCase();
      const b = viewEl().querySelector("#atBody");
      if(b) b.innerHTML = '<div class="rv-load"><div class="rv-spin"></div><p>Loading\u2026</p></div>';
      try{
        const u = "/discover/" + (isM ? "movie" : "tv") + "?" + (gid ? "with_genres=" + gid + "&" : "") + "sort_by=popularity.desc&language=en&region=US&page=1";
        const d = await atJson(u);
        if(t !== tok) return;
        paint(d.results || []);
      }catch(err){ diagErr("genre", err); }
    };
  }catch(e){ if(t === tok){ diagErr("browse", e); const b = viewEl().querySelector("#atBody"); if(b) b.innerHTML = errHtml(); wireRetry(() => showBrowse(kind)); } }
}

// ----- search -----
async function showSearch(q){
  const t = ++tok;
  killHero();
  stopWatch();
  viewEl().innerHTML = shellOpen("") + '<div class="rv-pageh"><h1>Search</h1></div>' +
    '<div class="rv-srch"><input id="atQ" type="search" placeholder="Movies, shows\u2026" value="' + esc(q || "") + '" autocomplete="off"></div>' +
    '<div id="atBody">' + (q ? '<div class="rv-load"><div class="rv-spin"></div><p>Searching\u2026</p></div>' : "") + '</div>' + atFoot() + '</div>';
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  const inp = document.getElementById("atQ");
  let deb = 0;
  if(inp) inp.oninput = () => { clearTimeout(deb); deb = setTimeout(() => run(inp.value.trim()), 400); };
  async function run(query){
    const tt = ++tok;
    const b = viewEl().querySelector("#atBody");
    if(!query){ if(b) b.innerHTML = ""; return; }
    if(b) b.innerHTML = '<div class="rv-load"><div class="rv-spin"></div><p>Searching\u2026</p></div>';
    try{
      const d = await atJson("/search/multi?query=" + encodeURIComponent(query) + "&language=en&page=1&include_adult=false");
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
    '<div id="atBody">' + (l.length ? '<div class="rv-grid">' + l.map(cardHtml).join("") + '</div>' : '<div class="rv-err"><p>Nothing here yet \u2014 tap \u201c+ My List\u201d on any title.</p></div>') + '</div>' + atFoot() + '</div>';
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
}

// ----- detail -----
async function showDetail(type, id){
  const t = ++tok;
  killHero();
  stopWatch();
  viewEl().innerHTML = shellOpen("") + '<div id="atBody"><div class="rv-load"><div class="rv-spin"></div><p>Loading\u2026</p></div></div>' + atFoot() + '</div>';
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  try{
    const M = type === "movie";
    const [d, cr, rec] = await Promise.all([
      atJson("/" + (M ? "movie" : "tv") + "/" + id + "?language=en"),
      atJson("/" + (M ? "movie" : "tv") + "/" + id + "/credits?language=en"),
      atJson("/" + (M ? "movie" : "tv") + "/" + id + "/recommendations?language=en&page=1")
    ]);
    if(t !== tok) return;
    let seasons = null, eps = [];
    if(!M){
      seasons = (d.seasons || []).filter(s => s.season_number > 0);
      if(seasons.length){
        const s0 = await atJson("/tv/" + id + "/season/" + seasons[0].season_number + "?language=en");
        eps = s0.episodes || [];
      }
    }
    const it = normItem(d, type);
    const cast = (cr.cast || []).slice(0, 12);
    const cw = !M && cwGet(type, id);
    const watchHref = "#/atl/watch/" + type + "/" + id + (!M && cw ? "?s=" + cw.s + "&e=" + cw.e : "");
    const inList = listHas(type, id);
    const b = viewEl().querySelector("#atBody");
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
      '<button class="rv-btn rv-btndim" id="atListBtn"><span>' + (inList ? "\u2713 In My List" : "+ My List") + '</span></button></div>' +
      (it.overview ? '<p class="rv-ovfull">' + esc(it.overview) + '</p>' : "") + '</div></div></div>' +
      (!M && seasons && seasons.length ? '<section class="rv-sec"><div class="rv-sechd"><h2>Episodes</h2><span class="rv-secsub" id="atEpCount">' + eps.length + ' episodes</span></div>' +
        '<div class="rv-seasons" id="atSeasons">' + seasons.map((s, i) => '<button class="rv-seabtn' + (i === 0 ? " on" : "") + '" data-sea="' + s.season_number + '">' + esc(s.name || ("Season " + s.season_number)) + '</button>').join("") + '</div>' +
        '<div class="rv-eps" id="atEps">' + eps.map(epHtml(type, id)).join("") + '</div></section>' : "") +
      (cast.length ? '<section class="rv-sec"><div class="rv-sechd"><h2>Cast</h2></div><div class="rv-railwrap"><div class="rv-rail">' +
        cast.map(c => '<span class="rv-cast">' + (c.profile_path ? '<img src="' + esc(img(c.profile_path, "w185")) + '" alt="' + esc(c.name) + '" loading="lazy">' : '<span class="rv-castno">?</span>') + '<b>' + esc(c.name) + '</b><small>' + esc(c.character || "") + '</small></span>').join("") +
        '</div></div></section>' : "") +
      railHtml("More Like This", (rec.results || []).slice(0, 12).map(m => normItem(m, type)));
    const lb = document.getElementById("atListBtn");
    if(lb) lb.onclick = () => { listToggle(it); const inl = listHas(type, id); lb.querySelector("span").textContent = inl ? "\u2713 In My List" : "+ My List"; };
    const sea = document.getElementById("atSeasons");
    if(sea) sea.onclick = async e => {
      const btn = e.target && e.target.closest ? e.target.closest("[data-sea]") : null;
      if(!btn) return;
      sea.querySelectorAll(".rv-seabtn").forEach(x => x.classList.toggle("on", x === btn));
      const sn = btn.getAttribute("data-sea");
      const box = document.getElementById("atEps");
      if(box) box.innerHTML = '<div class="rv-load"><div class="rv-spin"></div><p>Loading\u2026</p></div>';
      try{
        const sd = await atJson("/tv/" + id + "/season/" + sn + "?language=en");
        if(t !== tok) return;
        const list = sd.episodes || [];
        const ec = document.getElementById("atEpCount");
        if(ec) ec.textContent = list.length + " episodes";
        if(box) box.innerHTML = list.map(epHtml(type, id)).join("");
      }catch(err){ diagErr("season", err); }
    };
  }catch(e){ if(t === tok){ diagErr("detail", e); const b = viewEl().querySelector("#atBody"); if(b) b.innerHTML = errHtml(); wireRetry(() => showDetail(type, id)); } }
}
function epHtml(type, id){
  return ep => '<a class="rv-ep" href="#/atl/watch/' + type + '/' + id + '?s=' + ep.season_number + '&e=' + ep.episode_number + '">' +
    (ep.still_path ? '<img src="' + esc(img(ep.still_path, "w342")) + '" alt="" loading="lazy">' : '<span class="rv-epno">E' + ep.episode_number + '</span>') +
    '<span class="rv-eptx"><b>E' + ep.episode_number + ' \u00b7 ' + esc(ep.name || ("Episode " + ep.episode_number)) + '</b>' +
    (ep.overview ? '<small>' + esc(ep.overview.slice(0, 90)) + '</small>' : "") + '</span></a>';
}
function dlUrl(type, id){
  return "https://mediatv.trendingpie.com" + (type === "series" ? "?id=" + id + "&s=1&e=1" : "?id=" + id);
}

// ----- watch -----
function stopWatch(){
  try{ const f = document.getElementById("atFrame"); if(f){ f.removeAttribute("src"); } }catch(e){}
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
  viewEl().innerHTML = shellOpen("") + '<div id="atBody"><div class="rv-load"><div class="rv-spin"></div><p>Loading player\u2026</p></div></div>' + atFoot() + '</div>';
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  const startName = pickStart(type, id, getServer());
  try{
    const d = await atJson("/" + (M ? "movie" : "tv") + "/" + id + "?language=en");
    if(t !== tok) return;
    const it = normItem(d, type);
    let epList = [], seaList = [];
    if(!M){
      seaList = (d.seasons || []).filter(x => x.season_number > 0);
      if(seaList.length){
        const sn = seaList.some(x => x.season_number === s) ? s : seaList[0].season_number;
        s = sn;
        const sd = await atJson("/tv/" + id + "/season/" + s + "?language=en");
        if(t !== tok) return;
        epList = sd.episodes || [];
        if(!epList.some(x => x.episode_number === e)) e = epList.length ? epList[0].episode_number : 1;
      }
    }
    renderWatch(it, seaList, epList, s, e, startName);
  }catch(err){ if(t === tok){ diagErr("watch", err); const b = viewEl().querySelector("#atBody"); if(b) b.innerHTML = errHtml(); wireRetry(() => showWatch(type, id, qs)); } }

  function renderWatch(it, seaList, epList, s, e, startName){
    const b = viewEl().querySelector("#atBody");
    if(!b) return;
    b.innerHTML = '<p class="rv-back"><a href="#/atl/' + type + '/' + id + '">\u2039 Back to details</a></p>' +
      '<div class="rv-stage"><iframe id="atFrame" title="player" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen></iframe>' +
      '<div class="rv-stat" id="atStat">Finding the best server\u2026</div></div>' +
      atAdsPlayer() +
      '<div class="rv-info"><img class="rv-infopost" src="' + esc(it.poster) + '" alt=""><div><h1>' + esc(it.title) + '</h1>' +
      '<p class="rv-meta">' + esc(yearOf(it.date)) + (!M ? ' \u00b7 S' + s + ' E' + e : "") + (it.rating ? ' \u00b7 \u2605 ' + Number(it.rating).toFixed(1) : "") + '</p></div></div>' +
      '<div class="rv-srvrow"><button class="rv-arrow" id="atPrev" aria-label="Previous server">\u2039</button>' +
      '<div class="rv-srvs" id="atSrvs">' + NEXT_ORDER.map(n => '<button class="rv-srv' + (n === startName ? " on" : "") + '" data-at-srv="' + esc(n) + '">' + esc(n) + '</button>').join("") + '</div>' +
      '<button class="rv-arrow" id="atNext" aria-label="Next server">\u203a</button></div>' +
      '<p class="rv-note">Server: <b id="atSrvName">' + esc(startName) + '</b> \u00b7 If it fails, tap \u2039 / \u203a. <a href="' + dlUrl(type, id) + '" target="_blank" rel="noopener">Download</a></p>' +
      (!M && seaList.length ? '<div class="rv-seasons" id="atWSeasons">' + seaList.map(x => '<button class="rv-seabtn' + (x.season_number === s ? " on" : "") + '" data-sea="' + x.season_number + '">' + esc(x.name || ("S" + x.season_number)) + '</button>').join("") + '</div>' +
      '<div class="rv-eps" id="atWEps">' + epList.map(epHtmlW(type, id, e)).join("") + '</div>' +
      '<div class="rv-prevnext"><a class="rv-btn rv-btndim" id="atPrevEp" href="#">\u2039 Prev Ep</a><a class="rv-btn rv-btndim" id="atNextEp" href="#">Next Ep \u203a</a></div>' : "");
    let cur = startName;
    const stat = m => { const el = document.getElementById("atStat"); if(el) el.textContent = m; };
    const frame = () => document.getElementById("atFrame");
    function mark(on){ document.querySelectorAll("#atSrvs .rv-srv").forEach(x => x.classList.toggle("on", x.getAttribute("data-at-srv") === on)); const nm = document.getElementById("atSrvName"); if(nm) nm.textContent = on; }
    async function play(name){
      cur = name; mark(name); setServer(name);
      stat("Finding the best server\u2026 (" + name + ")");
      const f = frame();
      if(f) f.src = embUrl(name, type, id, s, e);
      if(!M) cwSet({ type: type, id: id, title: it.title, poster: it.poster, s: s, e: e });
      else cwSet({ type: type, id: id, title: it.title, poster: it.poster, s: 1, e: 1 });
      stat("");
      badUnmark(type, id, name);
    }
    document.getElementById("atSrvs").onclick = ev => {
      const x = ev.target && ev.target.closest ? ev.target.closest("[data-at-srv]") : null;
      if(x) play(x.getAttribute("data-at-srv"));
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
    document.getElementById("atPrev").onclick = () => stepSrv(-1);
    document.getElementById("atNext").onclick = () => stepSrv(1);
    // episode switching (stays on same watch view)
    function epGo(ns, ne){
      s = ns; e = ne;
      document.querySelectorAll("#atWEps .rv-ep").forEach(x => x.classList.toggle("on", x.getAttribute("data-e") === s + ":" + e));
      const f = frame();
      if(f) f.src = embUrl(cur, type, id, s, e);
      cwSet({ type: type, id: id, title: it.title, poster: it.poster, s: s, e: e });
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); } }catch(e){}
    const wsea = document.getElementById("atWSeasons");
    if(wsea) wsea.onclick = async ev => {
      const btn = ev.target && ev.target.closest ? ev.target.closest("[data-sea]") : null;
      if(!btn) return;
      wsea.querySelectorAll(".rv-seabtn").forEach(x => x.classList.toggle("on", x === btn));
      const sn = Number(btn.getAttribute("data-sea"));
      const box = document.getElementById("atWEps");
      if(box) box.innerHTML = '<div class="rv-load"><div class="rv-spin"></div><p>Loading\u2026</p></div>';
      try{
        const sd = await atJson("/tv/" + id + "/season/" + sn + "?language=en");
        if(t !== tok) return;
        epGo(sn, (sd.episodes[0] || {}).episode_number || 1);
        if(box) box.innerHTML = (sd.episodes || []).map(epHtmlW(type, id, e)).join("");
        wireEpBox();
      }catch(err){ diagErr("wseason", err); }
    };
    function wireEpBox(){
      const box = document.getElementById("atWEps");
      if(box) box.onclick = ev => {
        const a = ev.target && ev.target.closest ? ev.target.closest("[data-e]") : null;
        if(!a) return;
        ev.preventDefault();
        const p = a.getAttribute("data-e").split(":");
        epGo(Number(p[0]), Number(p[1]));
      };
    }
    wireEpBox();
    const pe = document.getElementById("atPrevEp"), ne = document.getElementById("atNextEp");
    if(pe) pe.onclick = ev => { ev.preventDefault(); epGo(s, Math.max(1, e - 1)); };
    if(ne) ne.onclick = ev => { ev.preventDefault(); epGo(s, e + 1); };
    play(startName);
  }
}
function epHtmlW(type, id, curE){
  return ep => '<a class="rv-ep' + (ep.episode_number === curE ? " on" : "") + '" href="#/atl/watch/' + type + '/' + id + '?s=' + ep.season_number + '&e=' + ep.episode_number + '" data-e="' + ep.season_number + ':' + ep.episode_number + '">' +
    (ep.still_path ? '<img src="' + esc(img(ep.still_path, "w342")) + '" alt="" loading="lazy">' : '<span class="rv-epno">E' + ep.episode_number + '</span>') +
    '<span class="rv-eptx"><b>E' + ep.episode_number + ' \u00b7 ' + esc(ep.name || ("Episode " + ep.episode_number)) + '</b></span></a>';
}

// ---------- router entry ----------
function route(path, qs){
  window.scrollTo({ top: 0 });
  if(path === "/atl" || path === "/atl/") return showHome(), true;
  if(path === "/atl/movies") return showBrowse("movies"), true;
  if(path === "/atl/series") return showBrowse("series"), true;
  if(path === "/atl/list") return showList(), true;
  if(path === "/atl/search") return showSearch(qsParse(qs).q || ""), true;
  let m = path.match(/^\/atl\/watch\/(movie|series)\/(\d+)$/);
  if(m) return showWatch(m[1] === "movie" ? "movie" : "series", m[2], qs), true;
  m = path.match(/^\/(atl)\/(movie|series)\/(\d+)$/);
  if(m) return showDetail(m[2] === "movie" ? "movie" : "series", m[3]), true;
  return showHome(), true;
}
function qsParse(qs){
  const o = {};
  (qs || "").replace(/^\?/, "").split("&").forEach(p => { const k = p.split("="); if(k[0]) o[decodeURIComponent(k[0])] = decodeURIComponent(k[1] || ""); });
  return o;
}
window.ESM_ATL = { route: route, art: ART };
})();


/* ===== VENDORED: atl.js (inlined so mobile-git pushes can't drop it) ===== */
/* Atlantic — in-app atlantic.bz-style clone (movies + TV series).
   Catalog: https://db.wecollege.net (keyless TMDB-compatible JSON, CORS-open).
   Playback: multi-server embeds (Vidsrc HD default, Azute proven, extras as
   fallback), per-video bad-server memory, prev/next cycling, continue S/E,
   Continue-Watching rail + My List (localStorage). Download: mediatv. */
(() => {
const DB = "https://db.wecollege.net/3";
const IMG = "https://image.tmdb.org/t/p/";
const ART = "data:image/jpeg;base64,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";
const viewEl = () => document.getElementById("bxView");
const esc = s => String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const img = (p, size) => p ? IMG + (size || "w342") + p : "";
const yearOf = d => (d || "").slice(0, 4);
const LS_SRV = "esm_rvo_srv", LS_LIST = "esm_rvo_list", LS_BAD = "esm_rvo_bad", LS_CW = "esm_rvo_cw", LS_FAV = "esm_rvo_favs", LS_HIST = "esm_rvo_hist";

// ---------- embed servers (Vidsrc HD default, Azute proven, extras fallback) ----------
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
// continue watching (with poster meta for the home rail)
// favourites
function favRead(){ try{ const a = JSON.parse(localStorage.getItem(LS_FAV) || "[]"); return Array.isArray(a) ? a : []; }catch(e){ return []; } }
function favHas(type,id){ return favRead().some(x => x.type === type && String(x.id) === String(id)); }
function favToggle(it){ try{ let l = favRead(); if(l.some(x => x.type === it.type && String(x.id) === String(it.id))) l = l.filter(x => !(x.type === it.type && String(x.id) === String(it.id))); else { l.unshift(it); l = l.slice(0, 100); } localStorage.setItem(LS_FAV, JSON.stringify(l)); return true; }catch(e){ return false; } }
// recently viewed (history)
function histRead(){ try{ const a = JSON.parse(localStorage.getItem(LS_HIST) || "[]"); return Array.isArray(a) ? a : []; }catch(e){ return []; } }
function histLog(it){ try{ let l = histRead().filter(x => !(x.type === it.type && String(x.id) === String(it.id))); l.unshift({ type: it.type, id: String(it.id), title: it.title || "", poster: it.poster || "", at: Date.now() }); l = l.slice(0, 30); localStorage.setItem(LS_HIST, JSON.stringify(l)); }catch(e){} }
function histClear(){ try{ localStorage.removeItem(LS_HIST); }catch(e){} }
function cwRead(){ try{ const a = JSON.parse(localStorage.getItem(LS_CW) || "{}"); return (a && typeof a === "object") ? a : {}; }catch(e){ return {}; } }
function cwList(){ try{ return Object.keys(cwRead()).map(k => cwRead()[k]).filter(x => x && x.id).sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 12); }catch(e){ return []; } }
function cwGet(type,id){ try{ return cwRead()[type+":"+id] || null; }catch(e){ return null; } }
function cwSet(rec){ try{ const a = cwRead(); a[rec.type+":"+rec.id] = { type: rec.type, id: String(rec.id), title: rec.title || "", poster: rec.poster || "", s: rec.s || 1, e: rec.e || 1, at: Date.now() }; const ks = Object.keys(a).sort((x, y) => (a[y].at || 0) - (a[x].at || 0)).slice(0, 30); const o = {}; ks.forEach(k => { o[k] = a[k]; }); localStorage.setItem(LS_CW, JSON.stringify(o)); }catch(e){} }

// ---------- diag ----------
window.__rvoDiag = [];
function diagPush(s){ try{ window.__rvoDiag.push(s); window.__rvoDiag = window.__rvoDiag.slice(-12); }catch(e){} }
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
if(!window.__rvoErrHook){
  window.__rvoErrHook = true;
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
async function rvoJson(path){
  const url = DB + path;
  let j = await tryJson("direct", url);
  if(j) return j;
  j = await tryJson("proxy", proxyUrl(url));
  if(j) return j;
  const cs = corsUrls(url);
  for(let i = 0; i < cs.length; i++){ j = await tryJson("cors" + (i+1), cs[i]); if(j) return j; }
  try{ const s = await root.superFetch(url); j = JSON.parse(await s.text()); diagPush("super:ok"); return j; }catch(e){ diagPush("super:fail"); }
  throw new Error("Rivo load failed");
}

// ---------- shared bits ----------
function rvoHead(active){
  const t = (id, label, href) => '<a class="' + (id === active ? "on" : "") + '" href="' + href + '">' + label + '</a>';
  return '<div class="rv-hd"><a class="rv-brand" href="#/rvo/"><span class="rv-mark">R</span><b>Rivo</b></a>' +
    '<nav class="rv-hnav">' + t("home", "Home", "#/rvo/") + t("movies", "Movies", "#/rvo/movies") + t("series", "TV Shows", "#/rvo/series") + t("list", "My List", "#/rvo/list") + t("favs", "Favs", "#/rvo/favs") + t("hist", "History", "#/rvo/history") + t("prof", "Profile", "#/rvo/profile") + '</nav>' +
    '<a class="rv-hsearch" href="#/rvo/search" aria-label="Search"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg></a></div>';
}
function rvoFoot(){
  return '<footer class="rv-foot"><p>Rivo does not host any files. Titles are indexed from public sources \u2014 media stays on third-party platforms.</p><p class="rv-fsub">If a server fails, tap \u2039 / \u203a to try the next one.</p></footer>';
}
function errHtml(msg){
  let dg = "";
  try{ dg = (window.__rvoDiag || []).join(" "); }catch(e){}
  return '<div class="rv-err"><h2>Something went wrong</h2><p>' + esc(msg || "Refresh the page or try again.") + '</p>' +
  (dg ? '<p class="rv-diag">diag: ' + esc(dg) + '</p>' : "") + '<p><button class="rv-btn" id="rvoRetry">Retry</button></p></div>';
}
function wireRetry(fn){ const b = document.getElementById("rvoRetry"); if(b) b.onclick = fn; }
function normItem(m, type){
  return { type: type, id: m.id, title: m.title || m.name || "Untitled",
    poster: img(m.poster_path, "w342"), backdrop: img(m.backdrop_path, "w780"), backdropLg: img(m.backdrop_path, "w1280"),
    date: m.release_date || m.first_air_date || "", rating: m.vote_average || 0,
    overview: m.overview || "", gids: m.genre_ids || [] };
}
function cardHtml(it){
  return '<a class="rv-card" href="#/rvo/' + it.type + '/' + it.id + '"><span class="rv-post"><img src="' + esc(it.poster || "") + '" alt="' + esc(it.title) + '" loading="lazy"></span>' +
    '<span class="rv-ct">' + esc(it.title) + '</span>' +
    '<span class="rv-cm">' + (it.rating ? '\u2605 ' + Number(it.rating).toFixed(1) + ' \u00b7 ' : "") + esc(yearOf(it.date)) + '</span></a>';
}
function railHtml(title, items){
  if(!items || !items.length) return "";
  return '<section class="rv-sec"><div class="rv-sechd"><h2>' + esc(title) + '</h2></div>' +
    '<div class="rv-railwrap"><div class="rv-rail">' + items.map(cardHtml).join("") + '</div></div></section>';
}
function cwRailHtml(){
  const l = cwList();
  if(!l.length) return "";
  const cards = l.map(x => '<a class="rv-card" href="#/rvo/watch/' + x.type + '/' + x.id + (x.type === "series" ? "?s=" + (x.s || 1) + "&e=" + (x.e || 1) : "") + '"><span class="rv-post"><img src="' + esc(x.poster || "") + '" alt="' + esc(x.title) + '" loading="lazy"></span>' +
    '<span class="rv-ct">' + esc(x.title) + '</span><span class="rv-cm">' + (x.type === "series" ? "S" + (x.s || 1) + " E" + (x.e || 1) : "Movie") + '</span></a>').join("");
  return '<section class="rv-sec"><div class="rv-sechd"><h2>Continue Watching</h2></div>' +
    '<div class="rv-railwrap"><div class="rv-rail">' + cards + '</div></div></section>';
}

// ---------- hero carousel ----------
let heroTimer = 0;
function heroStop(){ if(heroTimer){ clearInterval(heroTimer); heroTimer = 0; } }
function heroHtml(slides){
  if(!slides.length) return "";
  const one = (s, i) => '<div class="rv-slide' + (i === 0 ? " on" : "") + '" data-rvo-slide="' + i + '">' +
    (s.backdropLg ? '<img class="rv-bd" src="' + esc(s.backdropLg) + '" alt="">' : "") +
    '<div class="rv-vig"></div>' +
    '<div class="rv-heroin"><h1>' + esc(s.title) + '</h1>' +
    '<div class="rv-facts"><span class="rv-match">' + (s.rating ? Math.round(Number(s.rating) * 10) + "% Match" : "New") + '</span><span>' + esc(yearOf(s.date)) + '</span><span>' + (s.type === "series" ? "TV Series" : "Movie") + '</span><span class="rv-hd">HD</span></div>' +
    (s.overview ? '<p class="rv-ov">' + esc(s.overview.slice(0, 180)) + '</p>' : "") +
    '<div class="rv-cta"><a class="rv-btn" href="#/rvo/watch/' + s.type + '/' + s.id + '"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M7 4.87v14.26c0 .8.87 1.28 1.54.85l11.2-7.13a1 1 0 0 0 0-1.7L8.54 4.02C7.87 3.6 7 4.07 7 4.87Z"></path></svg><span>Play</span></a>' +
    '<a class="rv-btn rv-btndim" href="#/rvo/' + s.type + '/' + s.id + '"><span>More Info</span></a></div></div></div>';
  return '<section class="rv-hero" id="rvoHero">' + slides.map(one).join("") +
    '<div class="rv-dots">' + slides.map((s, i) => '<button aria-label="' + esc(s.title) + '" data-rvo-dot="' + i + '" class="' + (i === 0 ? "on" : "") + '"></button>').join("") + '</div></section>';
}
function wireHero(t){
  heroStop();
  const rootEl = document.getElementById("rvoHero"); if(!rootEl) return;
  const slides = [...rootEl.querySelectorAll("[data-rvo-slide]")];
  const dots = [...rootEl.querySelectorAll("[data-rvo-dot]")];
  if(slides.length < 2) return;
  let cur = 0;
  const show = i => {
    cur = (i + slides.length) % slides.length;
    slides.forEach((s, k) => s.classList.toggle("on", k === cur));
    dots.forEach((d, k) => d.classList.toggle("on", k === cur));
  };
  dots.forEach(d => { d.onclick = () => show(Number(d.getAttribute("data-rvo-dot"))); });
  heroTimer = setInterval(()=>{ if(t !== tok){ heroStop(); return; } show(cur + 1); }, 8000);
}

// ---------- views ----------
let tok = 0;
function killHero(){ heroStop(); }
function rvoAdsTop(){ return (window.ESM_Ads ? ESM_Ads.slot("top") : ""); }
function rvoAdsPlayer(){ return (window.ESM_Ads ? ESM_Ads.slot("player") : ""); }
function shellOpen(active){
  return '<div class="rv">' + rvoAdsTop() + (window.ESM_cinemaBar ? window.ESM_cinemaBar("rvo") : "") + rvoHead(active);
}

// ----- home -----
async function showHome(){
  const t = ++tok;
  killHero();
  stopWatch();
  viewEl().innerHTML = shellOpen("home") + '<div id="rvoBody"><div class="rv-load"><div class="rv-spin"></div><p>Loading\u2026</p></div></div>' + rvoFoot() + '</div>';
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  try{
    const [tr, tvm, topm, toptv, pv] = await Promise.all([
      rvoJson("/trending/all/day?language=en&page=1"),
      rvoJson("/trending/tv/day?language=en&page=1"),
      rvoJson("/movie/top_rated?language=en&region=US&page=1"),
      rvoJson("/tv/top_rated?language=en&page=1"),
      rvoJson("/watch/providers/movie?language=en&watch_region=US")
    ]);
    if(t !== tok) return;
    const all = (tr.results || []).filter(m => m.backdrop_path);
    const hero = all.slice(0, 5).map(m => normItem(m, m.media_type === "tv" ? "series" : "movie"));
    const top10 = all.slice(0, 10).map(m => normItem(m, m.media_type === "tv" ? "series" : "movie"));
    const provStrip = provHtml(pv);
    const top10Html = top10.length ? '<section class="rv-sec"><div class="rv-sechd"><h2>Top 10 Today</h2></div><div class="rv-railwrap"><div class="rv-rail">' +
      top10.map((it, i) => '<a class="rv-top" href="#/rvo/' + it.type + '/' + it.id + '"><span class="rv-rank">' + (i + 1) + '</span><span class="rv-post"><img src="' + esc(it.poster || "") + '" alt="' + esc(it.title) + '" loading="lazy"></span></a>').join("") +
      '</div></div></section>' : "";
    const b = viewEl().querySelector("#rvoBody");
    if(!b) return;
    b.innerHTML = heroHtml(hero) + '<div class="rv-rows">' +
      cwRailHtml() +
      provStrip +
      top10Html +
      railHtml("Trending Movies", (tr.results || []).filter(m => m.media_type !== "tv").slice(0, 18).map(m => normItem(m, "movie"))) +
      railHtml("Trending TV Shows", (tvm.results || []).slice(0, 18).map(m => normItem(m, "series"))) +
      railHtml("Top Rated Movies", (topm.results || []).slice(0, 18).map(m => normItem(m, "movie"))) +
      railHtml("Top Rated TV Shows", (toptv.results || []).slice(0, 18).map(m => normItem(m, "series"))) +
      '</div>';
    wireHero(t);
  }catch(e){ if(t === tok){ diagErr("home", e); const b = viewEl().querySelector("#rvoBody"); if(b) b.innerHTML = errHtml(); wireRetry(showHome); } }
}

// ----- browse (movies / series) -----
async function showBrowse(kind){
  const t = ++tok;
  killHero();
  stopWatch();
  const isM = kind === "movies";
  const label = isM ? "Movies" : "TV Shows";
  const ty = isM ? "movie" : "series";
  viewEl().innerHTML = shellOpen(isM ? "movies" : "series") + '<div class="rv-pageh"><h1>' + label + '</h1><span class="rv-secsub" id="rvoBCrumb">Browse ' + label.toLowerCase() + '</span></div>' +
    '<div class="rv-genres" id="rvoGenres"></div><div id="rvoBody"><div class="rv-load"><div class="rv-spin"></div><p>Loading\u2026</p></div></div>' + rvoFoot() + '</div>';
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  try{
    const gk = isM ? "movie" : "tv";
    const [gg, pop] = await Promise.all([
      rvoJson("/genre/" + gk + "/list?language=en"),
      rvoJson("/" + (isM ? "movie" : "tv") + "/popular?language=en&region=US&page=1")
    ]);
    if(t !== tok) return;
    const genres = gg.genres || [];
    const gb = viewEl().querySelector("#rvoGenres");
    if(gb) gb.innerHTML = '<button class="rv-chip on" data-g="">All</button>' + genres.slice(0, 14).map(g => '<button class="rv-chip" data-g="' + g.id + '">' + esc(g.name) + '</button>').join("");
    const paint = arr => {
      const b = viewEl().querySelector("#rvoBody");
      if(b) b.innerHTML = '<div class="rv-grid">' + (arr || []).slice(0, 36).map(m => cardHtml(normItem(m, ty))).join("") + '</div>';
    };
    paint((pop.results || []));
    if(gb) gb.onclick = async e => {
      const c = e.target && e.target.closest ? e.target.closest("[data-g]") : null;
      if(!c) return;
      gb.querySelectorAll(".rv-chip").forEach(x => x.classList.toggle("on", x === c));
      const gid = c.getAttribute("data-g");
      const cr = viewEl().querySelector("#rvoBCrumb");
      if(cr) cr.textContent = gid ? "Genre: " + c.textContent : "Browse " + label.toLowerCase();
      const b = viewEl().querySelector("#rvoBody");
      if(b) b.innerHTML = '<div class="rv-load"><div class="rv-spin"></div><p>Loading\u2026</p></div>';
      try{
        const u = "/discover/" + (isM ? "movie" : "tv") + "?" + (gid ? "with_genres=" + gid + "&" : "") + "sort_by=popularity.desc&language=en&region=US&page=1";
        const d = await rvoJson(u);
        if(t !== tok) return;
        paint(d.results || []);
      }catch(err){ diagErr("genre", err); }
    };
  }catch(e){ if(t === tok){ diagErr("browse", e); const b = viewEl().querySelector("#rvoBody"); if(b) b.innerHTML = errHtml(); wireRetry(() => showBrowse(kind)); } }
}

// ----- search -----
async function showSearch(q){
  const t = ++tok;
  killHero();
  stopWatch();
  viewEl().innerHTML = shellOpen("") + '<div class="rv-pageh"><h1>Search</h1></div>' +
    '<div class="rv-srch"><input id="rvoQ" type="search" placeholder="Movies, shows\u2026" value="' + esc(q || "") + '" autocomplete="off"></div>' +
    '<div id="rvoBody">' + (q ? '<div class="rv-load"><div class="rv-spin"></div><p>Searching\u2026</p></div>' : "") + '</div>' + rvoFoot() + '</div>';
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  const inp = document.getElementById("rvoQ");
  let deb = 0;
  if(inp) inp.oninput = () => { clearTimeout(deb); deb = setTimeout(() => run(inp.value.trim()), 400); };
  async function run(query){
    const tt = ++tok;
    const b = viewEl().querySelector("#rvoBody");
    if(!query){ if(b) b.innerHTML = ""; return; }
    if(b) b.innerHTML = '<div class="rv-load"><div class="rv-spin"></div><p>Searching\u2026</p></div>';
    try{
      const d = await rvoJson("/search/multi?query=" + encodeURIComponent(query) + "&language=en&page=1&include_adult=false");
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
    '<div id="rvoBody">' + (l.length ? '<div class="rv-grid">' + l.map(cardHtml).join("") + '</div>' : '<div class="rv-err"><p>Nothing here yet \u2014 tap \u201c+ My List\u201d on any title.</p></div>') + '</div>' + rvoFoot() + '</div>';
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
}

// ----- detail -----
async function showDetail(type, id){
  const t = ++tok;
  killHero();
  stopWatch();
  viewEl().innerHTML = shellOpen("") + '<div id="rvoBody"><div class="rv-load"><div class="rv-spin"></div><p>Loading\u2026</p></div></div>' + rvoFoot() + '</div>';
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  try{
    const M = type === "movie";
    const [d, cr, rec] = await Promise.all([
      rvoJson("/" + (M ? "movie" : "tv") + "/" + id + "?language=en"),
      rvoJson("/" + (M ? "movie" : "tv") + "/" + id + "/credits?language=en"),
      rvoJson("/" + (M ? "movie" : "tv") + "/" + id + "/recommendations?language=en&page=1")
    ]);
    if(t !== tok) return;
    let seasons = null, eps = [];
    if(!M){
      seasons = (d.seasons || []).filter(s => s.season_number > 0);
      if(seasons.length){
        const s0 = await rvoJson("/tv/" + id + "/season/" + seasons[0].season_number + "?language=en");
        eps = s0.episodes || [];
      }
    }
    const it = normItem(d, type);
    const cast = (cr.cast || []).slice(0, 12);
    const cw = !M && cwGet(type, id);
    const watchHref = "#/rvo/watch/" + type + "/" + id + (!M && cw ? "?s=" + cw.s + "&e=" + cw.e : "");
    const inList = listHas(type, id);
    const inFav = favHas(type, id);
    const b = viewEl().querySelector("#rvoBody");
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
      '<button class="rv-btn rv-btndim" id="rvoListBtn"><span>' + (inList ? "\u2713 In My List" : "+ My List") + '</span></button>' +
      '<button class="rv-btn rv-btndim" id="rvoFavBtn"><span>' + (inFav ? "\u2713 Favourited" : "+ Favourite") + '</span></button></div>' +
      (it.overview ? '<p class="rv-ovfull">' + esc(it.overview) + '</p>' : "") + '</div></div></div>' +
      (!M && seasons && seasons.length ? '<section class="rv-sec"><div class="rv-sechd"><h2>Episodes</h2><span class="rv-secsub" id="rvoEpCount">' + eps.length + ' episodes</span></div>' +
        '<div class="rv-seasons" id="rvoSeasons">' + seasons.map((s, i) => '<button class="rv-seabtn' + (i === 0 ? " on" : "") + '" data-sea="' + s.season_number + '">' + esc(s.name || ("Season " + s.season_number)) + '</button>').join("") + '</div>' +
        '<div class="rv-eps" id="rvoEps">' + eps.map(epHtml(type, id)).join("") + '</div></section>' : "") +
      (cast.length ? '<section class="rv-sec"><div class="rv-sechd"><h2>Cast</h2></div><div class="rv-railwrap"><div class="rv-rail">' +
        cast.map(c => '<span class="rv-cast">' + (c.profile_path ? '<img src="' + esc(img(c.profile_path, "w185")) + '" alt="' + esc(c.name) + '" loading="lazy">' : '<span class="rv-castno">?</span>') + '<b>' + esc(c.name) + '</b><small>' + esc(c.character || "") + '</small></span>').join("") +
        '</div></div></section>' : "") +
      railHtml("More Like This", (rec.results || []).slice(0, 12).map(m => normItem(m, type)));
    const lb = document.getElementById("rvoListBtn");
    if(lb) lb.onclick = () => { listToggle(it); const inl = listHas(type, id); lb.querySelector("span").textContent = inl ? "\u2713 In My List" : "+ My List"; };
    const fb = document.getElementById("rvoFavBtn");
    if(fb) fb.onclick = () => { favToggle(it); const inf = favHas(type, id); fb.querySelector("span").textContent = inf ? "\u2713 Favourited" : "+ Favourite"; };
    try{ histLog(it); }catch(e){}
    const sea = document.getElementById("rvoSeasons");
    if(sea) sea.onclick = async e => {
      const btn = e.target && e.target.closest ? e.target.closest("[data-sea]") : null;
      if(!btn) return;
      sea.querySelectorAll(".rv-seabtn").forEach(x => x.classList.toggle("on", x === btn));
      const sn = btn.getAttribute("data-sea");
      const box = document.getElementById("rvoEps");
      if(box) box.innerHTML = '<div class="rv-load"><div class="rv-spin"></div><p>Loading\u2026</p></div>';
      try{
        const sd = await rvoJson("/tv/" + id + "/season/" + sn + "?language=en");
        if(t !== tok) return;
        const list = sd.episodes || [];
        const ec = document.getElementById("rvoEpCount");
        if(ec) ec.textContent = list.length + " episodes";
        if(box) box.innerHTML = list.map(epHtml(type, id)).join("");
      }catch(err){ diagErr("season", err); }
    };
  }catch(e){ if(t === tok){ diagErr("detail", e); const b = viewEl().querySelector("#rvoBody"); if(b) b.innerHTML = errHtml(); wireRetry(() => showDetail(type, id)); } }
}
function epHtml(type, id){
  return ep => '<a class="rv-ep" href="#/rvo/watch/' + type + '/' + id + '?s=' + ep.season_number + '&e=' + ep.episode_number + '">' +
    (ep.still_path ? '<img src="' + esc(img(ep.still_path, "w342")) + '" alt="" loading="lazy">' : '<span class="rv-epno">E' + ep.episode_number + '</span>') +
    '<span class="rv-eptx"><b>E' + ep.episode_number + ' \u00b7 ' + esc(ep.name || ("Episode " + ep.episode_number)) + '</b>' +
    (ep.overview ? '<small>' + esc(ep.overview.slice(0, 90)) + '</small>' : "") + '</span></a>';
}
function dlUrl(type, id){
  return "https://mediatv.trendingpie.com" + (type === "series" ? "?id=" + id + "&s=1&e=1" : "?id=" + id);
}

// ----- watch -----
function stopWatch(){
  try{ const f = document.getElementById("rvoFrame"); if(f){ f.removeAttribute("src"); } }catch(e){}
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
  viewEl().innerHTML = shellOpen("") + '<div id="rvoBody"><div class="rv-load"><div class="rv-spin"></div><p>Loading player\u2026</p></div></div>' + rvoFoot() + '</div>';
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  const startName = pickStart(type, id, getServer());
  try{
    const d = await rvoJson("/" + (M ? "movie" : "tv") + "/" + id + "?language=en");
    if(t !== tok) return;
    const it = normItem(d, type);
    let epList = [], seaList = [];
    if(!M){
      seaList = (d.seasons || []).filter(x => x.season_number > 0);
      if(seaList.length){
        const sn = seaList.some(x => x.season_number === s) ? s : seaList[0].season_number;
        s = sn;
        const sd = await rvoJson("/tv/" + id + "/season/" + s + "?language=en");
        if(t !== tok) return;
        epList = sd.episodes || [];
        if(!epList.some(x => x.episode_number === e)) e = epList.length ? epList[0].episode_number : 1;
      }
    }
    renderWatch(it, seaList, epList, s, e, startName);
  }catch(err){ if(t === tok){ diagErr("watch", err); const b = viewEl().querySelector("#rvoBody"); if(b) b.innerHTML = errHtml(); wireRetry(() => showWatch(type, id, qs)); } }

  function renderWatch(it, seaList, epList, s, e, startName){
    const b = viewEl().querySelector("#rvoBody");
    if(!b) return;
    b.innerHTML = '<p class="rv-back"><a href="#/rvo/' + type + '/' + id + '">\u2039 Back to details</a></p>' +
      '<div class="rv-stage" id="rvoStage"><iframe id="rvoFrame" title="player" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen></iframe>' +
      '<div class="rv-stat" id="rvoStat">Finding the best server\u2026</div></div>' +
      rvoAdsPlayer() +
      '<div class="rv-info"><img class="rv-infopost" src="' + esc(it.poster) + '" alt=""><div><h1>' + esc(it.title) + '</h1>' +
      '<p class="rv-meta">' + esc(yearOf(it.date)) + (!M ? ' \u00b7 S' + s + ' E' + e : "") + (it.rating ? ' \u00b7 \u2605 ' + Number(it.rating).toFixed(1) : "") + '</p></div></div>' +
      '<div class="rv-srvrow"><button class="rv-arrow" id="rvoPrev" aria-label="Previous server">\u2039</button>' +
      '<div class="rv-srvs" id="rvoSrvs">' + NEXT_ORDER.map(n => '<button class="rv-srv' + (n === startName ? " on" : "") + '" data-rvo-srv="' + esc(n) + '">' + esc(n) + '</button>').join("") + '</div>' +
      '<button class="rv-arrow" id="rvoNext" aria-label="Next server">\u203a</button></div>' +
      '<p class="rv-note">Server: <b id="rvoSrvName">' + esc(startName) + '</b> \u00b7 If it fails, tap \u2039 / \u203a. <a href="' + dlUrl(type, id) + '" target="_blank" rel="noopener">Download</a> <button class="rv-btn rv-btndim" id="rvoFs"><span>Fullscreen</span></button></p>' +
      (!M && seaList.length ? '<div class="rv-seasons" id="rvoWSeasons">' + seaList.map(x => '<button class="rv-seabtn' + (x.season_number === s ? " on" : "") + '" data-sea="' + x.season_number + '">' + esc(x.name || ("S" + x.season_number)) + '</button>').join("") + '</div>' +
      '<div class="rv-eps" id="rvoWEps">' + epList.map(epHtmlW(type, id, e)).join("") + '</div>' +
      '<div class="rv-prevnext"><a class="rv-btn rv-btndim" id="rvoPrevEp" href="#">\u2039 Prev Ep</a><a class="rv-btn rv-btndim" id="rvoNextEp" href="#">Next Ep \u203a</a></div>' : "");
    let cur = startName;
    const stat = m => { const el = document.getElementById("rvoStat"); if(el) el.textContent = m; };
    const frame = () => document.getElementById("rvoFrame");
    function mark(on){ document.querySelectorAll("#rvoSrvs .rv-srv").forEach(x => x.classList.toggle("on", x.getAttribute("data-rvo-srv") === on)); const nm = document.getElementById("rvoSrvName"); if(nm) nm.textContent = on; }
    async function play(name){
      cur = name; mark(name); setServer(name);
      stat("Finding the best server\u2026 (" + name + ")");
      const f = frame();
      if(f) f.src = embUrl(name, type, id, s, e);
      if(!M) cwSet({ type: type, id: id, title: it.title, poster: it.poster, s: s, e: e });
      else cwSet({ type: type, id: id, title: it.title, poster: it.poster, s: 1, e: 1 });
      stat("");
      badUnmark(type, id, name);
    }
    document.getElementById("rvoSrvs").onclick = ev => {
      const x = ev.target && ev.target.closest ? ev.target.closest("[data-rvo-srv]") : null;
      if(x) play(x.getAttribute("data-rvo-srv"));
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
    document.getElementById("rvoPrev").onclick = () => stepSrv(-1);
    document.getElementById("rvoNext").onclick = () => stepSrv(1);
    // episode switching (stays on same watch view)
    function epGo(ns, ne){
      s = ns; e = ne;
      document.querySelectorAll("#rvoWEps .rv-ep").forEach(x => x.classList.toggle("on", x.getAttribute("data-e") === s + ":" + e));
      const f = frame();
      if(f) f.src = embUrl(cur, type, id, s, e);
      cwSet({ type: type, id: id, title: it.title, poster: it.poster, s: s, e: e });
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); } }catch(e){}
    const wsea = document.getElementById("rvoWSeasons");
    if(wsea) wsea.onclick = async ev => {
      const btn = ev.target && ev.target.closest ? ev.target.closest("[data-sea]") : null;
      if(!btn) return;
      wsea.querySelectorAll(".rv-seabtn").forEach(x => x.classList.toggle("on", x === btn));
      const sn = Number(btn.getAttribute("data-sea"));
      const box = document.getElementById("rvoWEps");
      if(box) box.innerHTML = '<div class="rv-load"><div class="rv-spin"></div><p>Loading\u2026</p></div>';
      try{
        const sd = await rvoJson("/tv/" + id + "/season/" + sn + "?language=en");
        if(t !== tok) return;
        epGo(sn, (sd.episodes[0] || {}).episode_number || 1);
        if(box) box.innerHTML = (sd.episodes || []).map(epHtmlW(type, id, e)).join("");
        wireEpBox();
      }catch(err){ diagErr("wseason", err); }
    };
    function wireEpBox(){
      const box = document.getElementById("rvoWEps");
      if(box) box.onclick = ev => {
        const a = ev.target && ev.target.closest ? ev.target.closest("[data-e]") : null;
        if(!a) return;
        ev.preventDefault();
        const p = a.getAttribute("data-e").split(":");
        epGo(Number(p[0]), Number(p[1]));
      };
    }
    wireEpBox();
    const pe = document.getElementById("rvoPrevEp"), ne = document.getElementById("rvoNextEp");
    if(pe) pe.onclick = ev => { ev.preventDefault(); epGo(s, Math.max(1, e - 1)); };
    if(ne) ne.onclick = ev => { ev.preventDefault(); epGo(s, e + 1); };
    const fsB = document.getElementById("rvoFs");
    if(fsB) fsB.onclick = () => {
      const st = document.getElementById("rvoStage");
      try{
        if(st && st.classList.contains("fs-fake")){ st.classList.remove("fs-fake"); return; }
        if(document.fullscreenElement){ document.exitFullscreen().catch(()=>{}); return; }
        if(st && st.requestFullscreen){
          const p = st.requestFullscreen();
          if(p && p.catch) p.catch(()=>{ st.classList.add("fs-fake"); });
        } else if(st){ st.classList.add("fs-fake"); }
      }catch(e){ try{ if(st) st.classList.add("fs-fake"); }catch(ee){} }
    };
    play(startName);
  }
}
function epHtmlW(type, id, curE){
  return ep => '<a class="rv-ep' + (ep.episode_number === curE ? " on" : "") + '" href="#/rvo/watch/' + type + '/' + id + '?s=' + ep.season_number + '&e=' + ep.episode_number + '" data-e="' + ep.season_number + ':' + ep.episode_number + '">' +
    (ep.still_path ? '<img src="' + esc(img(ep.still_path, "w342")) + '" alt="" loading="lazy">' : '<span class="rv-epno">E' + ep.episode_number + '</span>') +
    '<span class="rv-eptx"><b>E' + ep.episode_number + ' \u00b7 ' + esc(ep.name || ("Episode " + ep.episode_number)) + '</b></span></a>';
}

// ---------- providers ----------
function provHtml(pv){
  let list = [];
  try{ list = (pv.results || []).filter(p => p.logo_path).sort((a, b) => (a.display_priority || 999) - (b.display_priority || 999)).slice(0, 14); }catch(e){}
  if(!list.length) return "";
  return '<section class="rv-sec"><div class="rv-sechd"><h2>Browse by Provider</h2></div>' +
    '<div class="rv-railwrap"><div class="rv-rail">' +
    list.map(p => '<a class="rv-prov" href="#/rvo/provider/' + p.provider_id + '?name=' + encodeURIComponent(p.provider_name || "") + '"><img src="' + esc(img(p.logo_path, "w92")) + '" alt="' + esc(p.provider_name || "") + '" loading="lazy"><small>' + esc(p.provider_name || "") + '</small></a>').join("") +
    '</div></div></section>';
}
async function showProvider(pid, pname){
  const t = ++tok;
  killHero();
  stopWatch();
  viewEl().innerHTML = shellOpen("") + '<div class="rv-pageh"><h1>' + esc(pname || "Provider") + '</h1><span class="rv-secsub" id="rvoPSub">Movies + TV shows</span></div>' +
    '<div id="rvoBody"><div class="rv-load"><div class="rv-spin"></div><p>Loading\u2026</p></div></div>' + rvoFoot() + '</div>';
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  try{
    const [dm, dt] = await Promise.all([
      rvoJson("/discover/movie?with_watch_providers=" + encodeURIComponent(pid) + "&watch_region=US&sort_by=popularity.desc&language=en&page=1"),
      rvoJson("/discover/tv?with_watch_providers=" + encodeURIComponent(pid) + "&watch_region=US&sort_by=popularity.desc&language=en&page=1")
    ]);
    if(t !== tok) return;
    const items = (dm.results || []).slice(0, 18).map(m => normItem(m, "movie"))
      .concat((dt.results || []).slice(0, 18).map(m => normItem(m, "series")));
    const b = viewEl().querySelector("#rvoBody");
    if(b) b.innerHTML = items.length ? '<div class="rv-grid">' + items.map(cardHtml).join("") + '</div>' : '<div class="rv-err"><p>No titles found for this provider.</p></div>';
  }catch(e){ if(t === tok){ diagErr("provider", e); const b = viewEl().querySelector("#rvoBody"); if(b) b.innerHTML = errHtml(); wireRetry(() => showProvider(pid, pname)); } }
}

// ----- favourites -----
function showFavs(){
  killHero();
  stopWatch();
  const l = favRead();
  viewEl().innerHTML = shellOpen("favs") + '<div class="rv-pageh"><h1>Favourites</h1><span class="rv-secsub">' + l.length + ' saved</span></div>' +
    '<div id="rvoBody">' + (l.length ? '<div class="rv-grid">' + l.map(cardHtml).join("") + '</div>' : '<div class="rv-err"><p>Nothing here yet \u2014 tap \u201c+ Favourite\u201d on any title.</p></div>') + '</div>' + rvoFoot() + '</div>';
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
}

// ----- history (recently viewed) -----
function showHistory(){
  killHero();
  stopWatch();
  const l = histRead();
  viewEl().innerHTML = shellOpen("hist") + '<div class="rv-pageh"><h1>Recently Viewed</h1><span class="rv-secsub">' + l.length + ' titles</span></div>' +
    '<div id="rvoBody">' + (l.length ? '<div class="rv-grid">' + l.map(cardHtml).join("") + '</div><p class="rv-note"><button class="rv-btn rv-btndim" id="rvoHistClear">Clear history</button></p>' : '<div class="rv-err"><p>No history yet \u2014 open any title and it will show up here.</p></div>') + '</div>' + rvoFoot() + '</div>';
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
  const c = document.getElementById("rvoHistClear");
  if(c) c.onclick = () => { histClear(); showHistory(); };
}

// ----- profile + stats -----
function showProfile(){
  killHero();
  stopWatch();
  const counts = [["Watchlist", listRead().length, "#/rvo/list"], ["Favourites", favRead().length, "#/rvo/favs"], ["Continue Watching", cwList().length, "#/rvo/"], ["Recently Viewed", histRead().length, "#/rvo/history"]];
  viewEl().innerHTML = shellOpen("prof") + '<div class="rv-pageh"><h1>Profile</h1><span class="rv-secsub">Your library at a glance</span></div>' +
    '<div id="rvoBody"><div class="rv-grid">' + counts.map(c => '<a class="rv-card" href="' + c[2] + '"><span class="rv-rank">' + c[1] + '</span><span class="rv-ct">' + c[0] + '</span></a>').join("") + '</div></div>' + rvoFoot() + '</div>';
  try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){}
}

// ---------- router entry ----------
function route(path, qs){
  window.scrollTo({ top: 0 });
  if(path === "/rvo" || path === "/rvo/") return showHome(), true;
  if(path === "/rvo/movies") return showBrowse("movies"), true;
  if(path === "/rvo/series") return showBrowse("series"), true;
  if(path === "/rvo/list") return showList(), true;
  if(path === "/rvo/favs") return showFavs(), true;
  if(path === "/rvo/history") return showHistory(), true;
  if(path === "/rvo/profile") return showProfile(), true;
  if(path === "/rvo/search") return showSearch(qsParse(qs).q || ""), true;
  let m = path.match(/^\/rvo\/watch\/(movie|series)\/(\d+)$/);
  if(m) return showWatch(m[1] === "movie" ? "movie" : "series", m[2], qs), true;
  m = path.match(/^\/(rvo)\/provider\/(\d+)$/);
  if(m) return showProvider(m[2], qsParse(qs).name || "Provider"), true;
  m = path.match(/^\/(rvo)\/(movie|series)\/(\d+)$/);
  if(m) return showDetail(m[2] === "movie" ? "movie" : "series", m[3]), true;
  return showHome(), true;
}
function qsParse(qs){
  const o = {};
  (qs || "").replace(/^\?/, "").split("&").forEach(p => { const k = p.split("="); if(k[0]) o[decodeURIComponent(k[0])] = decodeURIComponent(k[1] || ""); });
  return o;
}
window.ESM_RVO = { route: route, art: ART };
})();






/* ===== VENDORED: aim (AI Movie 18+ — featured embeds, no bottom nav) ===== */
(() => {
const ART = "data:image/jpeg;base64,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";
const VIDS = [
  { id: "v1", title: "AI Movie 1", src: "https://www.eporner.com/embed/9Ztfm3G19D4/", thumb: "data:image/jpeg;base64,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" },
  { id: "v2", title: "AI Movie 2", src: "https://www.eporner.com/embed/vjmWbsrmfo2/", thumb: "data:image/jpeg;base64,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" }
];
const viewEl = () => document.getElementById("bxView");
const esc = s => String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
// runtime css: hide bottom nav in aim-mode + brand mark + cards + 16:9 stage
if(!document.getElementById("esmAimCss")){ try{ const st = document.createElement("style"); st.id = "esmAimCss"; st.textContent = "body.aim-mode .bnav{display:none}\n.aim-mark{display:inline-flex;align-items:center;justify-content:center;min-width:30px;height:30px;padding:0 7px;border-radius:9px;background:linear-gradient(135deg,#ec4899,#7c3aed);color:#fff;font-weight:800;font-size:15px;letter-spacing:.04em}\n.aim-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}\n.aim-card{position:relative;display:block;border-radius:12px;overflow:hidden;background:#18181b;border:1px solid rgba(255,255,255,.1);text-decoration:none}\n.aim-thumb{position:relative;aspect-ratio:16/9;background:#000}\n.aim-thumb img{width:100%;height:100%;object-fit:cover;display:block}\n.aim-play{position:absolute;inset:0;display:flex;align-items:center;justify-content:center}\n.aim-play span{width:56px;height:56px;border-radius:50%;background:rgba(255,255,255,.92);display:flex;align-items:center;justify-content:center;box-shadow:0 4px 16px rgba(0,0,0,.5)}\n.aim-meta{padding:10px 12px}\n.aim-meta b{display:block;color:#fff;font-size:14px}\n.aim-meta small{color:#a1a1aa;font-size:11px}\n.aim-stage{position:relative;aspect-ratio:16/9;background:#000;border-radius:12px;overflow:hidden}\n.aim-stage iframe{position:absolute;inset:0;width:100%;height:100%;border:0}\n.aim-stage video{position:absolute;inset:0;width:100%;height:100%;background:#000}\n"; document.head.appendChild(st); }catch(e){} }
// ---------- 18+ gate (shares the PinayClub18+ verified flag) ----------
function aimAgeOk(){ try{ if(localStorage.getItem("esm_age_ok") === "1") return true; }catch(e){} try{ if(sessionStorage.getItem("esm_age_ok") === "1") return true; }catch(e){} return false; }
function aimRemember(){ try{ localStorage.setItem("esm_age_ok", "1"); }catch(e){} try{ sessionStorage.setItem("esm_age_ok", "1"); }catch(e){} }
let curPath = "/aim/", curQs = "";
function aimGate(after){
  const old = document.getElementById("esmAgeAim");
  if(old) old.remove();
  const bg = document.createElement("div");
  bg.id = "esmAgeAim";
  bg.className = "esm-cred-bg";
  bg.setAttribute("role", "dialog");
  bg.setAttribute("aria-modal", "true");
  bg.innerHTML = '<div class="esm-cred"><h3>Are you 18?</h3>'
    + '<p>You must be 18 years old or above to enter AI Movie 18+.</p>'
    + '<button type="button" id="esmAgeAimYes">Yes, I am 18+</button>'
    + '<button type="button" id="esmAgeAimNo">No, take me back</button></div>';
  document.body.appendChild(bg);
  document.getElementById("esmAgeAimYes").onclick = () => { bg.remove(); aimRemember(); if(after){ try{ after(); }catch(e){} } else { route(curPath, curQs); } };
  document.getElementById("esmAgeAimNo").onclick = () => { bg.remove(); location.hash = "#/"; };
}
function gateEntry(){ aimGate(() => { location.hash = "#/aim/"; }); }
function adsTop(){ return (window.ESM_Ads ? window.ESM_Ads.slot("top") : ""); }
function adsPlayer(){ return (window.ESM_Ads ? window.ESM_Ads.slot("player") : ""); }
function activate(){ try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){} }
function head(){
  return '<div class="rv-hd"><a class="rv-brand" href="#/aim/"><span class="aim-mark">AI</span><b>AI Movie 18+</b></a>'
    + '<nav class="rv-hnav"><a href="#/aim/" class="on">Featured</a></nav></div>';
}
function foot(){
  return '<div class="rv-foot"><p>AI Movie 18+ section is 18+ only. Media stays on third-party platforms.</p></div>';
}
function byId(id){ for(let i = 0; i < VIDS.length; i++) if(VIDS[i].id === id) return { v: VIDS[i], i: i }; return { v: VIDS[0], i: 0 }; }
function cardHtml(v){
  return '<a class="aim-card" href="#/aim/watch/' + v.id + '"><span class="aim-thumb"><img src="' + v.thumb + '" alt="' + esc(v.title) + '" loading="lazy" draggable="false"><span class="aim-play"><span><svg viewBox="0 0 24 24" width="24" height="24" fill="#111"><path d="M7 4.87v14.26c0 .8.87 1.28 1.54.85l11.2-7.13a1 1 0 0 0-1.7L8.54 4.02C7.87 3.6 7 4.07 7 4.87Z"></path></svg></span></span></span><span class="aim-meta"><b>' + esc(v.title) + '</b><small>Eporner embed \u2022 tap to play</small></span></a>';
}
function showHome(){
  viewEl().innerHTML = adsTop() + (window.ESM_cinemaBar ? window.ESM_cinemaBar("aim") : "") + head()
    + '<section class="rv-sec"><div class="rv-sechd"><h2>Featured</h2><span class="b7-count">' + VIDS.length + ' videos</span></div>'
    + '<div class="aim-grid">' + VIDS.map(cardHtml).join("") + "</div></section>" + foot();
  activate();
}
function mp4CacheGet(id){ try{ return localStorage.getItem("esm_aim_mp4_" + id) || ""; }catch(e){ return ""; } }
function mp4CacheSet(id, url){ try{ localStorage.setItem("esm_aim_mp4_" + id, url); }catch(e){} }
function mp4CacheDel(id){ try{ localStorage.removeItem("esm_aim_mp4_" + id); }catch(e){} }
// the browser exposes every loaded file URL (even inside the cross-origin
// eporner frame) via performance entries — once the video buffers, its direct
// mp4 shows up here and we switch to a clean native player forever.
function sniffMp4(){
  try{
    const all = performance.getEntriesByType("resource") || [];
    let best = "";
    for(const e of all){
      const u = String((e && e.name) || "");
      if(!u || /perchance\.org|jsdelivr|gstatic|googleapis|facebook|doubleclick/i.test(u)) continue;
      if(/\.mp4(\?|#|$)/i.test(u)) best = u;
    }
    return best;
  }catch(e){ return ""; }
}
function navBtns(v, i){
  const prev = VIDS[(i + VIDS.length - 1) % VIDS.length], next = VIDS[(i + 1) % VIDS.length];
  return '<div class="rv-detbtns"><a class="rv-btn rv-btndim" href="#/aim/watch/' + prev.id + '"><span>\u2039 ' + esc(prev.title) + '</span></a><a class="rv-btn" href="#/aim/watch/' + next.id + '"><span>' + esc(next.title) + ' \u203a</span></a></div>';
}
function showWatch(id, forceEmbed){
  const found = byId(id), v = found.v, i = found.i;
  const cached = forceEmbed ? "" : mp4CacheGet(id);
  let stage;
  if(cached){
    // clean native player — no eporner portal or interface, just their video.
    stage = '<div class="aim-stage"><video id="aimVid" src="' + esc(cached) + '" controls playsinline preload="metadata" poster="' + v.thumb + '"></video></div>';
  }else{
    // first play: resolve via the embed once — the moment it buffers we grab
    // the mp4 and swap to the clean player (never again after that).
    stage = '<p class="b7-count" id="aimStat">First play loads the video\u2026 then it plays clean, no portal.</p>'
      + '<div class="aim-stage"><iframe id="aimFrame" src="' + esc(v.src) + '" allowfullscreen allow="autoplay; fullscreen; picture-in-picture; encrypted-media" title="' + esc(v.title) + '"></iframe></div>';
  }
  viewEl().innerHTML = adsTop() + (window.ESM_cinemaBar ? window.ESM_cinemaBar("aim") : "") + head()
    + '<p class="rv-back"><a href="#/aim/">\u2039 Featured</a></p>'
    + '<section class="rv-sec"><div class="rv-sechd"><h2>' + esc(v.title) + '</h2><span class="b7-count">' + (i + 1) + " / " + VIDS.length + '</span></div>'
    + stage
    + adsPlayer()
    + navBtns(v, i) + "</section>" + foot();
  activate();
  const nv = document.getElementById("aimVid");
  if(nv){
    // cached mp4 expired or blocked? drop it and resolve again via the embed.
    nv.addEventListener("error", () => { mp4CacheDel(id); showWatch(id, true); });
    return;
  }
  const fr = document.getElementById("aimFrame");
  if(!fr) return;
  let n = 0;
  const poll = setInterval(() => {
    n++;
    if(!document.getElementById("aimFrame")){ clearInterval(poll); return; }
    if(n > 90){ clearInterval(poll); return; }
    const mp4 = sniffMp4();
    if(mp4){ clearInterval(poll); mp4CacheSet(id, mp4); showWatch(id); }
  }, 2000);
}
function route(path, qs){
  curPath = path; curQs = qs || "";
  if(!aimAgeOk()){ aimGate(); return; }
  const sub = path.replace(/^\/aim\/?/, "/");
  const m = sub.match(/^\/watch\/([^\/?#]+)\/?$/);
  if(m) return showWatch(m[1]);
  return showHome();
}
window.ESM_AIM = { route: route, gateEntry: gateEntry, art: ART };
})();


/* boot runner (v39 fix): the app IIFE above stashes its first route() in window.__ESM_boot
   and it runs HERE — after the vendored livetv/rive modules register. A refresh on
   #/rive or #/livetv used to hit the "Update needed" guard because route() ran first. */
(function(){ try{ var f = window.__ESM_boot; window.__ESM_boot = null; if(typeof f === "function") f(); }catch(e){} })();
