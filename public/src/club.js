/* PinayClub18+ — manual photo/video uploads.
   Shared board via Supabase when SUPABASE_URL + SUPABASE_ANON_KEY are set in
   stack-config (see supabase-schema.sql); otherwise private on this device (kv-plugin).
   Upload: title input + auto timestamp. Player: swipe slider for multi-file posts. */
(() => {
const viewEl = () => document.getElementById("bxView");
const esc = s => String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
// Custom video player icons (inline SVG = no font/glyph risk, ASCII-safe).
const CB_SVG_PLAY = '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
const CB_SVG_PAUSE = '<svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>';
const CB_SVG_FSMALL = '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
const CB_SVG_PSMALL = '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>';
const CB_SVG_FS = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 9V4h5v2H6v3H4zm11-5h5v5h-2V6h-3V4zM4 15h2v3h3v2H4v-5zm14 0h2v5h-5v-2h3v-3z"/></svg>';
function cbFmtT(s){ s = Math.max(0, Math.floor(Number(s)||0)); return Math.floor(s/60)+":"+String(s%60).padStart(2,"0"); }
const kvFolder = () => { try{ const r = window.root||null; return (r && r.kv && r.kv.club18) || null; }catch(e){ return null; } };
// ---------- Supabase (shared board) ----------
function sbCfg(){
  try{
    const s = window.ESM_STACK||{};
    const url = String(s.SUPABASE_URL||"").trim().replace(/\/+$/,"");
    const key = String(s.SUPABASE_ANON_KEY||"").trim();
    return (url && key) ? { url:url, key:key } : null;
  }catch(e){ return null; }
}
// ---------- R2 (Cloudflare) storage ----------
// When ESM_STACK.R2_PUBLIC_URL is set, new uploads go straight to the R2 bucket
// (browser PUT via a Worker-minted presigned URL); Supabase keeps the post rows,
// so old Supabase-hosted files keep playing and deletes still work for both.
function r2Cfg(){
  try{
    const s = window.ESM_STACK||{};
    const base = String(s.R2_PUBLIC_URL||"").trim().replace(/\/+$/,"");
    return base ? { base: base } : null;
  }catch(e){ return null; }
}
function sbH(cfg, json){
  const h = { "apikey": cfg.key, "Authorization": "Bearer "+cfg.key };
  if(json) h["Content-Type"] = "application/json";
  return h;
}
async function sbList(cfg){
  const r = await fetch(cfg.url+"/rest/v1/club_posts?select=id,title,created_at,media&order=created_at.desc&limit=100", { headers: sbH(cfg) });
  if(!r.ok) throw new Error("Board load failed ("+r.status+"). Check keys + schema.");
  const rows = await r.json();
  return (Array.isArray(rows)?rows:[]).map(rowToPost);
}
async function sbGet(cfg, id){
  const r = await fetch(cfg.url+"/rest/v1/club_posts?select=id,title,created_at,media&id=eq."+encodeURIComponent(id), { headers: sbH(cfg) });
  if(!r.ok) throw new Error("Post load failed ("+r.status+")");
  const rows = await r.json();
  return (rows && rows[0]) ? rowToPost(rows[0]) : null;
}
function rowToPost(r){
  let media = [];
  try{ media = Array.isArray(r.media) ? r.media : JSON.parse(r.media||"[]"); }catch(e){ media = []; }
  return { id: String(r.id), title: r.title||"Untitled", createdAt: Date.parse(r.created_at)||Date.now(),
    files: media.map(m=>({ name:String(m.name||"file").slice(0,80), type:m.type||"", size:m.size||0, url:m.url||"" })).filter(m=>m.url) };
}
async function sbUploadFile(cfg, postId, i, blob, name, type){
  const safe = String(name||"file").toLowerCase().replace(/[^a-z0-9._-]+/g,"-").slice(-60) || "file";
  const path = postId+"/"+i+"_"+Date.now().toString(36)+"_"+safe;
  const r = await fetch(cfg.url+"/storage/v1/object/club-media/"+path, {
    method: "POST", headers: Object.assign(sbH(cfg), { "Content-Type": type||blob.type||"application/octet-stream" }), body: blob });
  if(!r.ok) throw new Error("Upload failed ("+r.status+"): "+sbErrMsg(await r.text().catch(()=>{return "";})));
  return cfg.url+"/storage/v1/object/public/club-media/"+path;
}
// Supabase returns JSON like {"message":"..."} — surface the real reason
// (usually: file bigger than the bucket size limit, or a missing policy).
function sbErrMsg(t){
  t = String(t||"");
  try{ const j = JSON.parse(t); t = j.message || j.error || t; }catch(e){}
  t = String(t).replace(/\s+/g," ").trim().slice(0,180);
  return t || "check bucket + policies";
}
// Upload calls all carry the owner code (x-owner header): the Worker rejects
// non-owners with 401, so only the owner can spend R2 quota. upErrDeny turns
// any such rejection into a plain "log in as owner" message.
function upHdr(ct){ const h = { "x-owner": ownerTok()||"" }; h["Content-Type"] = ct||"application/json"; return h; }
function upOwnerErr(st, j){ return st === 401 || String((j&&j.error)||"").indexOf("owner only") === 0; }
function upErrDeny(st, j, fallback){ if(upOwnerErr(st, j)) return new Error("Owner-only upload (log in as owner first)."); return new Error(fallback+" ("+st+": "+((j&&j.error)||"unknown")+")."); }
async function sbInsert(cfg, post){
  const r = await fetch(cfg.url+"/rest/v1/club_posts", {
    method: "POST", headers: sbH(cfg, true),
    body: JSON.stringify({ id: post.id, title: post.title,
      media: post.files.map(f=>({ name:f.name, type:f.type, size:f.size, url:f.url })) }) });
  if(!r.ok) throw new Error("Post save failed ("+r.status+"). Did you run supabase-schema.sql?");
}
// ---------- owner-only delete (shared board) ----------
// The owner code lives on YOUR device only (localStorage). Anyone else never
// sees a Delete button, and the Worker endpoint rejects wrong codes — no code
// or key in this file can delete, only the Worker secret can.
function ownerTok(){ try{ return localStorage.getItem("esm_club_owner")||""; }catch(e){ return ""; } }
function ownerMode(){ return !!ownerTok(); }
function ownerSave(t){ try{ localStorage.setItem("esm_club_owner", t); }catch(e){} }
function ownerClear(){ try{ localStorage.removeItem("esm_club_owner"); }catch(e){} }
async function ownerCheck(token){
  const r = await fetch("/club-delete", { method:"POST", headers:{ "Content-Type":"application/json" },
    body: JSON.stringify({ token: token||"", action:"check" }) });
  if(r.status === 401) throw new Error("Wrong owner code.");
  if(!r.ok) throw new Error("Server not ready ("+r.status+"). Push the latest ZIP first, then retry.");
  return true;
}
async function sbDeleteShared(cfg, id, token){
  const r = await fetch("/club-delete", { method:"POST", headers:{ "Content-Type":"application/json" },
    body: JSON.stringify({ token: token||"", id: id }) });
  let j = null; try{ j = await r.json(); }catch(e){}
  if(r.status === 401) throw new Error("Wrong owner code.");
  if(!r.ok || !j || !j.ok) throw new Error((j&&j.error)||("Delete failed ("+r.status+")"));
  return j;
}
// unified file src: remote url or local buffer
function fileUrl(f){
  if(f.url) return f.url;
  if(f.buf) return URL.createObjectURL(new Blob([f.buf], { type: f.type }));
  return "";
}
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
function fmtTs(ts){
  try{
    const d = new Date(Number(ts)||Date.now());
    let h = d.getHours(); const ap = h >= 12 ? "PM" : "AM"; h = h % 12; if(h===0) h = 12;
    const m = String(d.getMinutes()).padStart(2,"0");
    return MONTHS[d.getMonth()]+" "+d.getDate()+", "+d.getFullYear()+" "+h+":"+m+" "+ap;
  }catch(e){ return ""; }
}
function adsTop(){ return (window.ESM_Ads?ESM_Ads.slot("top"):""); }
function activateAds(){ try{ if(window.ESM_Ads){ ESM_Ads.activate(viewEl()); ESM_Ads.mountSticky(); } }catch(e){} }
function cinemaBar(){ return (window.ESM_cinemaBar?window.ESM_cinemaBar("club"):""); }

// ---------- storage ----------
async function idxRead(){ try{ const f = kvFolder(); if(!f) return []; const a = await f.get("posts"); return Array.isArray(a)?a:[]; }catch(e){ return []; } }
async function idxWrite(ids){ try{ const f = kvFolder(); if(f) await f.set("posts", ids.slice(0,200)); }catch(e){} }
async function postGet(id){ try{ const f = kvFolder(); if(!f) return null; return await f.get("post:"+id); }catch(e){ return null; } }
async function postDel(id){
  try{
    const f = kvFolder(); if(!f) return;
    await f.delete("post:"+id);
    const ids = (await idxRead()).filter(x=>x!==id);
    await idxWrite(ids);
  }catch(e){}
}
function isVideo(t){ return /^video\//i.test(t||""); }
// Per-video upload caps. R2 binding path: up to 500MB (one-shot <=95MB,
// chunked 80MB parts + /club-stream above that). Local device + legacy
// Supabase paths stay at 150MB.
var CB_MAXVID = 150*1024*1024;
var CB_MAXVID_R2 = 500*1024*1024;
function fileToRecord(buf, name, type){
  return { name: String(name||"file").slice(0,80), type: type||"", size: buf.byteLength||0, buf: buf };
}
function downscaleImage(file){
  return new Promise((resolve,reject)=>{
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = ()=>{
      try{
        const MAX = 1280;
        let w = img.naturalWidth||0, h = img.naturalHeight||0;
        if(!w||!h){ URL.revokeObjectURL(url); return reject(new Error("bad image")); }
        const sc = Math.min(1, MAX/Math.max(w,h));
        w = Math.max(1, Math.round(w*sc)); h = Math.max(1, Math.round(h*sc));
        const c = document.createElement("canvas"); c.width = w; c.height = h;
        c.getContext("2d").drawImage(img,0,0,w,h);
        URL.revokeObjectURL(url);
        c.toBlob(b=>{ if(!b) return reject(new Error("encode fail")); resolve(b); }, "image/jpeg", 0.82);
      }catch(e){ URL.revokeObjectURL(url); reject(e); }
    };
    img.onerror = ()=>{ URL.revokeObjectURL(url); reject(new Error("bad image")); };
    img.src = url;
  });
}
async function processFile(file){
  const t = file.type||"";
  if(/^image\//.test(t)){
    const b = await downscaleImage(file);
    const buf = await b.arrayBuffer();
    return fileToRecord(buf, file.name, "image/jpeg");
  }
  if(/^video\//.test(t)){
    if(file.size > CB_MAXVID) throw new Error("Video too big (max 150MB on this device): "+file.name);
    const buf = await file.arrayBuffer();
    return fileToRecord(buf, file.name, t);
  }
  throw new Error("Not a photo/video: "+(file.name||"file"));
}

// ---------- views ----------
function modeLabel(){ const sb = sbCfg(); if(!sb) return "private on this device"; return "shared board \u2022 " + (r2Cfg() ? "R2 storage" : "Supabase storage") + " \u2022 everyone sees uploads"; }
async function showHome(){
  const sb = sbCfg();
  viewEl().innerHTML = adsTop()+cinemaBar()+
    '<nav class="bc"><a href="#/">Home</a><b>/</b><span>PinayClub18+</span></nav>'+
    '<div class="cb-head"><div><h2>PinayClub18+</h2><p class="mut">Manual uploads \u2022 '+esc(modeLabel())+'</p></div>'+
    '<div style="display:flex;gap:8px;align-items:center"><a class="pill-btn" href="#/club/owner">owner</a>'+
    '<a class="sn-watch" href="#/club/upload">+ Upload</a></div></div>'+
    '<div id="cbGrid"><div class="bx-load"><div class="bx-spin"></div><p>Loading uploads\u2026</p></div></div>';
  activateAds();
  const grid = viewEl().querySelector("#cbGrid");
  let posts = [];
  try{
    if(sb){ posts = await sbList(sb); }
    else{
      const kv = kvFolder();
      if(!kv){ grid.innerHTML = '<div class="bx-err"><h2>Storage unavailable</h2><p>kv-plugin did not load. Reload and try again.</p></div>'; return; }
      const ids = await idxRead();
      for(const id of ids.slice(0,200)){ const p = await postGet(id); if(p && p.files && p.files.length) posts.push(p); }
    }
  }catch(e){ grid.innerHTML = '<div class="bx-err"><h2>Board unavailable</h2><p>'+esc((e&&e.message)||"Load failed.")+'</p></div>'; return; }
  if(!posts.length){ grid.innerHTML = '<div class="bx-err"><h2>No uploads yet</h2><p>Tap <b>+ Upload</b> to add photos & videos. Title + upload time are saved automatically.</p></div>'; return; }
  grid.innerHTML = '<div class="cb-grid"></div>';
  const box = grid.querySelector(".cb-grid");
  // inline grid: bulletproof even if a stylesheet rule is dropped/blocked
  box.style.display = "grid";
  box.style.gridTemplateColumns = "repeat(2,minmax(0,1fr))";
  box.style.gap = "8px";
  for(const p of posts){
    if(!p || !p.files || !p.files.length) continue;
    const f0 = p.files[0];
    const url = fileUrl(f0);
    if(!url) continue;
    const mediaStyle = "width:100%;height:100%;object-fit:cover;display:block;background:#000";
    const thumb = isVideo(f0.type)
      ? '<span class="mp" style="aspect-ratio:1/1;position:relative;display:block;overflow:hidden"><video src="'+esc(url)+'" muted playsinline preload="metadata" controlsList="nodownload" disablepictureinpicture style="'+mediaStyle+'"></video><span class="b-yr">VIDEO</span>'+(p.files.length>1?'<span class="cb-nbadge" style="position:absolute;top:6px;right:6px;z-index:3;background:#e11d48;color:#fff;font-size:11px;font-weight:800;padding:3px 8px;border-radius:20px;box-shadow:0 2px 8px rgba(0,0,0,.5)">'+p.files.length+' FILES</span>':"")+'</span>'
      : '<span class="mp" style="aspect-ratio:1/1;position:relative;display:block;overflow:hidden"><img src="'+esc(url)+'" alt="" loading="lazy" draggable="false" style="'+mediaStyle+'">'+(p.files.length>1?'<span class="cb-nbadge" style="position:absolute;top:6px;right:6px;z-index:3;background:#e11d48;color:#fff;font-size:11px;font-weight:800;padding:3px 8px;border-radius:20px;box-shadow:0 2px 8px rgba(0,0,0,.5)">'+p.files.length+' FILES</span>':"")+'</span>';
    const a = document.createElement("a");
    a.className = "mcard"; a.href = "#/club/post/"+encodeURIComponent(p.id);
    a.innerHTML = thumb+'<span class="mt">'+esc(p.title||"Untitled")+'</span><span class="mm">'+p.files.length+' file'+(p.files.length>1?"s":"")+' \u2022 '+esc(fmtTs(p.createdAt))+'</span>';
    box.appendChild(a);
  }
  if(!box.children.length) grid.innerHTML = '<div class="bx-err"><h2>No uploads yet</h2><p>Tap <b>+ Upload</b> to add photos & videos.</p></div>';
  // view-only: block long-press / right-click save menu on uploads
  box.addEventListener("contextmenu",(e)=>{ e.preventDefault(); });
}

async function showPost(id){
  const sb = sbCfg();
  viewEl().innerHTML = adsTop()+cinemaBar()+
    '<nav class="bc"><a href="#/">Home</a><b>/</b><a href="#/club/">PinayClub18+</a><b>/</b><span>Post</span></nav>'+
    '<div id="cbBody"><div class="bx-load"><div class="bx-spin"></div><p>Loading\u2026</p></div></div>';
  activateAds();
  let p = null;
  try{ p = sb ? await sbGet(sb, id) : await postGet(id); }
  catch(e){ viewEl().querySelector("#cbBody").innerHTML = '<div class="bx-err"><h2>Post not found</h2><p>'+esc((e&&e.message)||"Load failed.")+'</p></div>'; return; }
  const body = viewEl().querySelector("#cbBody");
  if(!p || !p.files || !p.files.length){ body.innerHTML = '<div class="bx-err"><h2>Post not found</h2><p>It may have been deleted.</p></div>'; return; }
  const multi = p.files.length > 1;
  const slides = p.files.map((f,i)=>{
    const url = fileUrl(f);
    if(isVideo(f.type)){
      // Custom player: NO native `controls` ever. The center button (+ the
      // small bar toggle) is the ONLY play/pause — tapping the video surface
      // itself never pauses, so light touches can't interrupt playback.
      // Seek bar + time + fullscreen live in the bottom bar; swipes still work.
      return '<div class="cb-slide" style="flex:0 0 100%;width:100%;max-width:100%;min-width:0;overflow:hidden;background:#000;position:relative;transform:translateZ(0)"><div class="cb-vwrap" style="position:relative;width:100%"><video src="'+esc(url)+'" playsinline preload="metadata" disablepictureinpicture style="width:100%;height:auto;max-width:100%;min-width:0;flex-shrink:0;display:block;background:#000;margin:0 auto" data-cbv="1"></video>'+
      '<button class="cb-play" data-i="'+i+'" aria-label="play or pause video '+(i+1)+'" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:64px;height:64px;border-radius:50%;background:rgba(255,255,255,.95);color:#111;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 18px rgba(0,0,0,.5);border:0;padding:0;cursor:pointer;z-index:2">'+CB_SVG_PLAY+'</button>'+
      '<div class="cb-bar" style="position:absolute;left:0;right:0;bottom:0;z-index:2;display:flex;align-items:center;gap:8px;padding:6px 10px;background:linear-gradient(transparent,rgba(0,0,0,.8))">'+
      '<button class="cb-tgl" aria-label="play or pause" style="background:none;border:0;color:#fff;cursor:pointer;padding:4px;display:flex">'+CB_SVG_FSMALL+'</button>'+
      '<input class="cb-seek" type="range" min="0" max="1000" value="0" step="1" aria-label="seek" style="flex:1;accent-color:#24b6ff;cursor:pointer">'+
      '<span class="cb-time" style="color:#fff;font-size:11px;font-weight:800;white-space:nowrap">0:00</span>'+
      '<button class="cb-fs" aria-label="fullscreen" style="background:none;border:0;color:#fff;cursor:pointer;padding:4px;display:flex">'+CB_SVG_FS+'</button>'+
      '</div></div></div>';
    }
    return '<div class="cb-slide" style="flex:0 0 100%;width:100%;max-width:100%;min-width:0;overflow:hidden;background:#000;transform:translateZ(0)"><img src="'+esc(url)+'" alt="" draggable="false" style="width:100%;height:auto;max-width:100%;min-width:0;flex-shrink:0;display:block;background:#000;margin:0 auto"></div>';
  }).join("");
  const dots = multi ? p.files.map((f,i)=>'<button class="cb-dot" data-i="'+i+'" aria-label="file '+(i+1)+'" style="width:10px;height:10px;border-radius:20px;border:0;cursor:pointer;background:'+(i===0?"#fff":"rgba(255,255,255,.35)")+'"></button>').join("") : "";
  const strip = multi ? p.files.map((f,i)=>{
    const url = fileUrl(f);
    const inner = isVideo(f.type)
      ? '<span style="font-size:9px;font-weight:800;color:#fff">VID '+(i+1)+'</span>'
      : '<img src="'+esc(url)+'" alt="" draggable="false" style="width:100%;height:100%;object-fit:cover;display:block">';
    return '<button class="cb-th2" data-i="'+i+'" aria-label="open file '+(i+1)+'" style="flex:0 0 52px;width:52px;height:52px;border-radius:8px;overflow:hidden;border:'+(i===0?"2px solid #fff":"2px solid rgba(255,255,255,.25)")+';background:#111;cursor:pointer;padding:0;display:flex;align-items:center;justify-content:center">'+inner+'</button>';
  }).join("") : "";
  body.innerHTML =
    '<section class="mplay">'+
    (multi ? '<div id="cbMulti" style="display:flex;align-items:center;justify-content:center;gap:8px;background:#e11d48;color:#fff;font-size:12px;font-weight:800;letter-spacing:.4px;padding:8px 10px;border-radius:8px;margin-bottom:8px;text-align:center">'+p.files.length+' FILES IN THIS POST \u2022 SWIPE \u2039 \u203a OR TAP A NUMBER</div>' : "")+
    '<div style="position:relative;overflow:hidden">'+
    '<div class="cb-slider" id="cbSlider" style="clip-path:inset(0 round 8px);isolation:isolate">'+slides+'</div>'+
    (multi ? '<div id="cbTagL" style="position:absolute;top:8px;left:8px;z-index:3;background:rgba(0,0,0,.72);color:#fff;font-size:11px;font-weight:800;padding:4px 9px;border-radius:20px">1 / '+p.files.length+'</div>'+
    '<div style="position:absolute;top:8px;right:8px;z-index:3;background:#e11d48;color:#fff;font-size:11px;font-weight:800;padding:4px 9px;border-radius:20px">'+p.files.length+' FILES</div>' : "")+
    '</div>'+
    (multi
      ? '<div class="cb-count" style="display:flex;align-items:center;justify-content:center;gap:10px;margin:8px 0 0"><button id="cbPrev" aria-label="previous" style="width:34px;height:34px;border-radius:20px;border:1px solid var(--line);background:var(--bg3);color:#fff;font-size:16px;font-weight:800;cursor:pointer">\u2039</button><span id="cbCount" style="font-size:12px;font-weight:800">1 / '+p.files.length+'</span><button id="cbNext" aria-label="next" style="width:34px;height:34px;border-radius:20px;border:1px solid var(--line);background:var(--bg3);color:#fff;font-size:16px;font-weight:800;cursor:pointer">\u203a</button></div>'+
        '<div id="cbDots" style="display:flex;align-items:center;justify-content:center;gap:7px;margin:8px 0 0">'+dots+'</div>'+
        '<div id="cbStrip" style="display:flex;gap:6px;overflow-x:auto;margin:8px 0 0;padding-bottom:2px;justify-content:'+(p.files.length>6?"flex-start":"center")+'">'+strip+'</div>'
      : '<div class="cb-count"><span id="cbCount">1 / 1</span></div>')+
    '</section>'+
    '<section class="bx-whead"><h1>'+esc(p.title||"Untitled")+'</h1>'+
    '<p class="mut">'+p.files.length+' file'+(p.files.length>1?"s":"")+' \u2022 uploaded '+esc(fmtTs(p.createdAt))+(sb?" \u2022 shared":"")+'</p>'+
    '<div class="bx-mbar"><div class="bx-mbar-l"></div><div class="bx-mbar-r">'+
    '<a class="pill-btn" href="#/club/upload">+ Upload</a>'+
    (sb ? (ownerMode()?'<button class="pill-btn" id="cbDel">Delete</button>':"") : '<button class="pill-btn" id="cbDel">Delete</button>')+
    '</div></div></section>';
  const slider = document.getElementById("cbSlider");
  const count = document.getElementById("cbCount");
  const tagL = document.getElementById("cbTagL");
  const goTo = (i)=>{
    i = Math.min(p.files.length-1, Math.max(0, i));
    const w = slider.clientWidth||1;
    // instant jump: smooth animation + mandatory snap can fight mid-flight and
    // settle between slides (split-screen seam). Deterministic > fancy here.
    try{ slider.scrollTo({ left: i*w, behavior:"auto" }); }catch(e){ slider.scrollLeft = i*w; }
  };
  const curIdx = ()=>{
    const w = slider.clientWidth||1;
    return Math.min(p.files.length-1, Math.max(0, Math.round(slider.scrollLeft/w)));
  };
  const update = ()=>{
    const w = slider.clientWidth||1;
    const raw = slider.scrollLeft;
    const i = Math.min(p.files.length-1, Math.max(0, Math.round(raw/w)));
    // snap-correct: if we settled between slides (fling shortfall, refresh
    // restore, subpixel drift), ease to the exact snap point so no neighbour
    // sliver (play button slice) ever peeks at the edge.
    if(Math.abs(raw - i*w) > 8){ try{ slider.scrollTo({ left: i*w, behavior:"auto" }); }catch(e){ slider.scrollLeft = i*w; } }
    if(count) count.textContent = (i+1)+" / "+p.files.length;
    if(tagL) tagL.textContent = (i+1)+" / "+p.files.length;
    const dotsEl = document.getElementById("cbDots");
    if(dotsEl) dotsEl.querySelectorAll(".cb-dot").forEach((d,k)=>{ d.style.background = k===i ? "#fff" : "rgba(255,255,255,.35)"; });
    const stripEl = document.getElementById("cbStrip");
    if(stripEl) stripEl.querySelectorAll(".cb-th2").forEach((b,k)=>{ b.style.border = k===i ? "2px solid #fff" : "2px solid rgba(255,255,255,.25)"; });
    slider.querySelectorAll("video").forEach((v,k)=>{ if(k!==i && !v.paused){ try{v.pause();}catch(e){} } });
  };
  slider.addEventListener("scroll", ()=>{
    clearTimeout(slider._t); slider._t = setTimeout(update,120);
  }, {passive:true});
  // hidden diagnostic: tap the "i / N" counter 5x fast → overlay with live
  // player metrics (for glitch screenshots). Tap it again 5x to hide.
  let tapN = 0, tapT = 0;
  const diag = ()=>{
    let d = document.getElementById("cbDiag");
    if(d){ d.remove(); return; }
    const w = slider.clientWidth||1;
    const sr = slider.getBoundingClientRect();
    const rows = [...slider.querySelectorAll("video")].map((v,k)=>{
      const r = v.getBoundingClientRect();
      return "v"+(k+1)+":ready="+v.readyState+" c="+(v.hasAttribute("controls")?1:0)+" t="+Math.round(v.currentTime||0)+"s "+(v.videoWidth||"?")+"x"+(v.videoHeight||"?")+" show="+v.clientWidth+"x"+v.clientHeight+" @("+Math.round(r.left)+","+Math.round(r.top)+")";
    }).join("<br>");
    // hit-test: which element actually paints the left-edge strip where the
    // white bar appears? (proves page element vs outside-the-page system UI)
    // Probe the VISIBLE middle of the video (not slider-top, which may be
    // scrolled off-screen) at several heights around it.
    const visTop = Math.max(sr.top, 110), visBot = Math.min(sr.bottom, window.innerHeight - 260);
    const yMid = Math.round((visTop + visBot) / 2);
    const hits = [4,12,24,48].map(x=>{
      const el = document.elementFromPoint(x, yMid);
      return x+"px:"+(el ? (el.tagName+"."+String(el.className).split(" ").slice(0,2).join(".")).slice(0,44) : "none");
    }).join(" ");
    d = document.createElement("div");
    d.id = "cbDiag";
    d.style.cssText = "position:fixed;left:8px;right:8px;bottom:8px;z-index:999;background:rgba(0,0,0,.92);color:#0f0;font:11px/1.6 monospace;padding:10px;border:1px solid #0f0;border-radius:8px;white-space:pre-wrap;max-height:46vh;overflow:auto";
    d.innerHTML = "build="+(window.ESM_BUILD||"?")+" idx="+curIdx()+" scroll="+Math.round(slider.scrollLeft*10)/10+"/"+slider.clientWidth+" innerW="+window.innerWidth+" docOver="+(document.documentElement.scrollWidth-document.documentElement.clientWidth)+"<br>slider@("+Math.round(sr.left)+","+Math.round(sr.top)+") "+Math.round(sr.width)+"x"+Math.round(sr.height)+"<br>"+rows+"<br>hit@"+yMid+":"+hits+"<br>(tap counter 5x to close)";
    document.body.appendChild(d);
  };
  if(count || tagL){
    const trig = ()=>{
      const n = Date.now(); tapN = (n-tapT < 800) ? tapN+1 : 1; tapT = n;
      if(tapN>=5){ tapN = 0; diag(); }
    };
    // BOTH the "i / N" counter below AND the overlay pill on the video —
    // whichever is tapped 5x fast opens the diagnostic.
    if(count){ count.style.cursor = "pointer"; count.onclick = trig; }
    if(tagL){ tagL.style.cursor = "pointer"; tagL.onclick = trig; }
  }
  const prev = document.getElementById("cbPrev"), next = document.getElementById("cbNext");
  if(prev) prev.onclick = ()=>goTo(curIdx()-1);
  if(next) next.onclick = ()=>goTo(curIdx()+1);
  const dotsEl0 = document.getElementById("cbDots");
  if(dotsEl0) dotsEl0.querySelectorAll(".cb-dot").forEach(d=>{ d.onclick = ()=>goTo(Number(d.getAttribute("data-i")||"0")); });
  const stripEl0 = document.getElementById("cbStrip");
  if(stripEl0) stripEl0.querySelectorAll(".cb-th2").forEach(b=>{ b.onclick = ()=>goTo(Number(b.getAttribute("data-i")||"0")); });
  // Custom player wiring: the center button (+ small bar toggle) is the ONLY
  // play/pause. Tapping the video surface never toggles — accidental touches
  // can't pause. Per-slide seek bar + time + fullscreen included.
  slider.querySelectorAll(".cb-slide").forEach(slide=>{
    const v = slide.querySelector("video"); if(!v) return;
    const big = slide.querySelector(".cb-play");
    const tgl = slide.querySelector(".cb-tgl");
    const seek = slide.querySelector(".cb-seek");
    const time = slide.querySelector(".cb-time");
    const fsb = slide.querySelector(".cb-fs");
    const paint = ()=>{
      const playing = !v.paused && !v.ended;
      if(big) big.innerHTML = playing ? CB_SVG_PAUSE : CB_SVG_PLAY;
      if(tgl) tgl.innerHTML = playing ? CB_SVG_PSMALL : CB_SVG_FSMALL;
    };
    const toggle = ()=>{
      if(v.paused || v.ended){ try{ const pr = v.play(); if(pr && pr.catch) pr.catch(()=>{}); }catch(e){} }
      else{ try{ v.pause(); }catch(e){} }
    };
    if(big) big.onclick = e=>{ if(e) e.stopPropagation(); toggle(); };
    if(tgl) tgl.onclick = e=>{ if(e) e.stopPropagation(); toggle(); };
    v.addEventListener("play", paint);
    v.addEventListener("pause", paint);
    v.addEventListener("ended", paint);
    const paintT = ()=>{
      const d = Number(v.duration)||0, c = Number(v.currentTime)||0;
      if(time) time.textContent = cbFmtT(c)+(d > 0 ? " / "+cbFmtT(d) : "");
      if(seek && !seek._drag && d > 0){ try{ seek.value = String(Math.round(c/d*1000)); }catch(err){} }
    };
    v.addEventListener("loadedmetadata", paintT);
    v.addEventListener("timeupdate", paintT);
    if(seek){
      seek.addEventListener("pointerdown", ()=>{ seek._drag = true; });
      seek.addEventListener("pointerup", ()=>{ seek._drag = false; });
      seek.addEventListener("input", ()=>{ const d = Number(v.duration)||0; if(d > 0){ try{ v.currentTime = (Number(seek.value)||0)/1000*d; }catch(err){} } });
    }
    if(fsb) fsb.onclick = e=>{ if(e) e.stopPropagation(); try{ if(document.fullscreenElement){ if(document.exitFullscreen) document.exitFullscreen().catch(()=>{}); } else if(slide.requestFullscreen) slide.requestFullscreen().catch(()=>{}); }catch(err){} };
    paint(); paintT();
  });
  // deterministic start (beats refresh scroll-restore landing between slides)
  // + re-settle after video metadata arrives (intrinsic size can shift layout).
  try{ slider.scrollLeft = 0; }catch(e){}
  slider.querySelectorAll("video").forEach(v=>{ v.addEventListener("loadedmetadata", ()=>update()); });
  update();
  // view-only: block long-press / right-click save menu on uploads
  slider.addEventListener("contextmenu",(e)=>{ e.preventDefault(); });
  const delBtn = document.getElementById("cbDel");
  if(delBtn) delBtn.onclick = ()=>{
    if(sb){
      // shared post: owner only (Worker checks the code, then wipes files + row)
      if(!window.confirm("Delete this post for EVERYONE? This cannot be undone.")) return;
      delBtn.disabled = true;
      sbDeleteShared(sb, p.id, ownerTok()).then(()=>{ location.hash = "#/club/"; })
        .catch(e=>{ delBtn.disabled = false; window.alert((e&&e.message)||"Delete failed."); });
      return;
    }
    if(!window.confirm("Delete this post from this device?")) return;
    postDel(p.id).then(()=>{ location.hash = "#/club/"; });
  };
}

// ---------- owner page (enter code once, stored on this device only) ----------
function showOwner(){
  viewEl().innerHTML = adsTop()+cinemaBar()+
    '<nav class="bc"><a href="#/">Home</a><b>/</b><a href="#/club/">PinayClub18+</a><b>/</b><span>Owner</span></nav>'+
    '<section class="bx-whead"><h1>Owner</h1><p class="mut">Only the owner can delete shared posts. The code stays on this device - it is never uploaded.</p></section>'+
    '<section class="cb-form">'+
    (ownerMode()
      ? '<div class="bx-note" id="cbOwnerMsg"><p>Owner mode is ON on this device. You will see Delete on shared posts.</p></div>'+
        '<button class="sn-watch" id="cbOwnerOut" style="border:0;cursor:pointer;display:block;width:100%">Log out (this device)</button>'+
        '<button class="sn-watch" id="cbR2Test" style="border:0;cursor:pointer;display:block;width:100%;margin-top:8px">Test R2 connection (shows exact error)</button>'+
        '<div class="bx-note" id="cbR2Out" hidden></div>'+
        '<button class="sn-watch" id="cbMig" style="border:0;cursor:pointer;display:block;width:100%;margin-top:8px">Move old Supabase files to R2</button>'+
        '<div class="bx-note" id="cbMigOut" hidden></div>'
      : '<label class="cb-lbl" for="cbOwnerIn">Owner code</label>'+
        '<input class="cb-input" id="cbOwnerIn" type="password" autocomplete="off" placeholder="paste owner code">'+
        '<div class="bx-note" id="cbOwnerMsg" hidden></div>'+
        '<button class="sn-watch" id="cbOwnerGo" style="border:0;cursor:pointer;display:block;width:100%">Unlock delete</button>')+
    '</section>';
  activateAds();
  const out = document.getElementById("cbOwnerOut");
  if(out) out.onclick = ()=>{ ownerClear(); route("/club/owner"); };
  const rt = document.getElementById("cbR2Test");
  if(rt) rt.onclick = async ()=>{
    const box = document.getElementById("cbR2Out");
    rt.disabled = true; box.hidden = false; box.innerHTML = '<p class="mut">Testing R2 from the server...</p>';
    try{
      const r = await fetch("/club-r2test?token="+encodeURIComponent(ownerTok()));
      let j = null; try{ j = await r.json(); }catch(e){}
      if(!j) box.innerHTML = '<p class="bx-warn">No JSON reply (HTTP '+r.status+'). Worker too old? Re-push the latest ZIP.</p>';
      const dg = (j&&(j.diag||null))||null;
      const via = (j&&(j.via||""))||"";
      const dgTxt = dg?('test '+dg.build+(via?'/'+via:'')+', key '+dg.akidHead+'... (len '+dg.akidLen+'), secret len '+dg.secretLen):'no diag (old worker? re-push latest ZIP)';
      if(j.ok) box.innerHTML = '<p>R2 says: <b>200 OK</b> ('+esc(String(j.r2code||""))+(via==="binding"?', via R2 binding - no keys needed':'')+'). Server-to-R2 works - uploads failing only in the browser means a browser/CORS issue, not credentials.</p><p class="mut">'+esc(dgTxt)+'</p>';
      else box.innerHTML = '<p class="bx-warn">R2 exact error - status <b>'+esc(String(j.putStatus||r.status))+'</b>, code <b>'+esc(String(j.r2code||j.error||""))+'</b></p><p class="mut">'+esc(String(j.r2message||""))+'</p><p class="mut">'+esc(dgTxt)+' - key ID dapat 32 chars, secret 64; kung mas mahaba, may space sa paste.</p>';
    }catch(e){ box.innerHTML = '<p class="bx-warn">Request failed: '+esc(String((e&&e.message)||e))+'</p>'; }
    rt.disabled = false;
  };
  const go = document.getElementById("cbOwnerGo");
  // One-tap migration: downloads each old Supabase-hosted file and re-uploads
  // it to R2 (same binding paths as normal uploads), then points the post row
  // at the new R2 URLs via owner-gated /club-migrate. Already-moved files are
  // skipped, so it is safe to re-run. Nothing is deleted from Supabase here —
  // after verifying, empty the club-media bucket in the Supabase dashboard.
  const mg = document.getElementById("cbMig");
  if(mg) mg.onclick = async ()=>{
    const box = document.getElementById("cbMigOut");
    const sb = sbCfg(), r2 = r2Cfg();
    box.hidden = false;
    if(!sb){ box.innerHTML = '<p class="bx-warn">Shared board not configured.</p>'; return; }
    if(!r2){ box.innerHTML = '<p class="bx-warn">R2 not configured (R2_PUBLIC_URL missing). Push the latest ZIP first, then retry.</p>'; return; }
    if(!await r2BindingPing()){ box.innerHTML = '<p class="bx-warn">Worker has no R2 binding yet (Worker Settings > Bindings > R2 bucket R2B), then Deploy + retry.</p>'; return; }
    mg.disabled = true;
    const say = html=>{ box.innerHTML = html; };
    window.ESM_MIG_STOP = false;
    say('<p class="mut">Scanning board… <button type="button" id="cbMigStop">Stop</button></p>');
    const st = document.getElementById("cbMigStop");
    if(st) st.onclick = ()=>{ window.ESM_MIG_STOP = true; };
    try{
      const posts = await sbList(sb);
      const sbPref = sb.url+"/storage/v1/object/public/club-media/";
      let need = 0;
      posts.forEach(p=>{ (p.files||[]).forEach(f=>{ if(f.url && f.url.indexOf(sbPref) === 0) need++; }); });
      if(!need){ say('<p>Moved 0 files — everything is already on R2. Nothing left to do.</p>'); mg.disabled = false; return; }
      let done = 0, movedPosts = 0, movedFiles = 0, failed = 0;
      const fails = [];
      const paint = (label)=>{ say('<p class="mut">File '+(done+1)+'/'+need+' — '+esc(label)+'</p><p class="mut"><button type="button" id="cbMigStop2">Stop (finishes current file)</button></p>'); const s2 = document.getElementById("cbMigStop2"); if(s2) s2.onclick = ()=>{ window.ESM_MIG_STOP = true; }; };
      for(const p of posts){
        if(window.ESM_MIG_STOP) break;
        const idxs = [];
        (p.files||[]).forEach((f,i)=>{ if(f.url && f.url.indexOf(sbPref) === 0) idxs.push(i); });
        if(!idxs.length) continue;
        const fresh = p.files.slice();
        let touched = false;
        for(const i of idxs){
          if(window.ESM_MIG_STOP) break;
          const f = p.files[i];
          paint((p.title||"post")+" / "+(f.name||"file"));
          try{
            const dr = await fetch(f.url);
            if(!dr.ok) throw new Error("download failed ("+dr.status+")");
            const blob = await dr.blob();
            const c2 = { no:false, abort:null };
            const url = await r2UploadSmart(r2, "mig"+p.id, i, blob, f.name, blob.type||f.type, ()=>{}, c2);
            fresh[i] = { name:f.name, type:blob.type||f.type, size:blob.size||0, url:url };
            touched = true; movedFiles++;
          }catch(e){ failed++; if(fails.length < 8) fails.push((p.title||"post")+" / "+(f.name||"file")+": "+((e&&e.message)||e)); }
          done++;
        }
        if(touched && !window.ESM_MIG_STOP){
          const mr = await fetch("/club-migrate", { method:"POST", headers:{ "Content-Type":"application/json" },
            body: JSON.stringify({ token: ownerTok(), id: p.id,
              media: fresh.map(x=>({ name:x.name, type:x.type, size:x.size, url:x.url })) }) });
          let mj = null; try{ mj = await mr.json(); }catch(e){}
          if(mr.status === 401) throw new Error("Wrong owner code (log out + log in again).");
          if(!mr.ok || !mj || !mj.ok) throw new Error("Row update failed: "+((mj&&mj.error)||mr.status));
          movedPosts++;
        }
      }
      let html = '<p><b>Done:</b> '+movedFiles+' file(s) moved in '+movedPosts+' post(s).'+(failed ? ' <b>'+failed+' failed.</b>' : '')+(window.ESM_MIG_STOP ? ' (stopped by you)' : '')+'</p>';
      if(fails.length) html += '<p class="bx-warn">'+fails.map(esc).join("<br>")+'</p>';
      if(!failed && !window.ESM_MIG_STOP) html += '<p class="mut">Open a few posts to verify they still play, then empty the club-media bucket in the Supabase dashboard (Storage) to free the space. Re-running this tool later moves nothing (already-moved files are skipped).</p>';
      say(html);
    }catch(e){ say('<p class="bx-warn">Migration stopped: '+esc((e&&e.message)||e)+'</p>'); }
    mg.disabled = false;
  };
  if(go) go.onclick = async ()=>{
    const inp = document.getElementById("cbOwnerIn"); const msg = document.getElementById("cbOwnerMsg");
    const t = ((inp&&inp.value)||"").trim();
    if(!t){ msg.hidden = false; msg.innerHTML = '<p class="bx-warn">Type the owner code first.</p>'; return; }
    go.disabled = true;
    try{
      await ownerCheck(t);
      ownerSave(t); route("/club/owner");
    }catch(e){ msg.hidden = false; msg.innerHTML = '<p class="bx-warn">'+esc((e&&e.message)||"Check failed.")+'</p>'; go.disabled = false; }
  };
}

function showUpload(){
  const sb = sbCfg();
  const r2 = r2Cfg();
  // Owner-only uploads (quota/cost control): the form is hidden until the
  // owner code is entered. The Worker also rejects non-owner relay calls.
  if(!ownerMode()){
    viewEl().innerHTML = adsTop()+cinemaBar()+
      '<nav class="bc"><a href="#/">Home</a><b>/</b><a href="#/club/">PinayClub18+</a><b>/</b><span>Upload</span></nav>'+
      '<section class="bx-whead"><h1>+ New upload</h1><p class="mut">Owner only — enter the owner code to upload.</p></section>'+
      '<section class="cb-form">'+
      '<label class="cb-lbl" for="cbUpCode">Owner code</label>'+
      '<input class="cb-input" id="cbUpCode" type="password" autocomplete="off" placeholder="paste owner code">'+
      '<div class="bx-note" id="cbUpMsg" hidden></div>'+
      '<button class="sn-watch" id="cbUpGo" style="border:0;cursor:pointer;display:block;width:100%">Unlock upload</button>'+
      '</section>';
    activateAds();
    document.getElementById("cbUpGo").onclick = async ()=>{
      const inp = document.getElementById("cbUpCode"), msg = document.getElementById("cbUpMsg");
      const t = ((inp&&inp.value)||"").trim();
      if(!t){ msg.hidden = false; msg.innerHTML = '<p class="bx-warn">Type the owner code first.</p>'; return; }
      try{ await ownerCheck(t); ownerSave(t); showUpload(); }
      catch(e){ msg.hidden = false; msg.innerHTML = '<p class="bx-warn">'+esc((e&&e.message)||"Check failed.")+'</p>'; }
    };
    return;
  }
  viewEl().innerHTML = adsTop()+cinemaBar()+
    '<nav class="bc"><a href="#/">Home</a><b>/</b><a href="#/club/">PinayClub18+</a><b>/</b><span>Upload</span></nav>'+
    '<section class="bx-whead"><h1>+ New upload</h1><p class="mut">Photos & videos \u2022 '+(sb?("shared board"+(r2?" (R2 storage)":"")+ " \u2022 everyone sees it"):"saved on this device")+' \u2022 time auto-recorded</p></section>'+
    '<section class="cb-form">'+
    '<label class="cb-lbl" for="cbTitle">Title</label>'+
    '<input class="cb-input" id="cbTitle" type="text" maxlength="80" placeholder="e.g. Friday night dump" autocomplete="off">'+
    '<label class="cb-lbl" for="cbFiles">Photos / videos (multiple OK, video max 500MB each)</label>'+
    '<input class="cb-input" id="cbFiles" type="file" accept="image/*,video/*" multiple>'+
    '<div class="cb-prev" id="cbPrev"></div>'+
    '<div class="bx-note" id="cbMsg" hidden></div>'+
    '<button class="sn-watch" id="cbGo" style="border:0;cursor:pointer;display:block;width:100%">Upload now</button>'+
    '</section>';
  activateAds();
  const fi = document.getElementById("cbFiles"), prev = document.getElementById("cbPrev");
  fi.onchange = ()=>{
    prev.innerHTML = "";
    [...fi.files].slice(0,20).forEach(f=>{
      const d = document.createElement("div"); d.className = "cb-th";
      const mb = f.size>1048576 ? (f.size/1048576).toFixed(1)+" MB" : Math.max(1,Math.round(f.size/1024))+" KB";
      let dt = ""; try{ dt = new Date(f.lastModified).toLocaleDateString(); }catch(e){}
      d.textContent = (f.type.indexOf("video")===0?"[vid] ":"[img] ")+f.name+" \u2022 "+mb+(dt?" \u2022 "+dt:"");
      d.title = f.name;
      prev.appendChild(d);
    });
  };
  document.getElementById("cbGo").onclick = async ()=>{
    const msg = document.getElementById("cbMsg");
    const files = [...fi.files].slice(0,20);
    if(!files.length){ msg.hidden = false; msg.innerHTML = '<p class="bx-warn">Pick at least one photo or video first.</p>'; return; }
    const btn = document.getElementById("cbGo"); btn.disabled = true;
    const total = files.length;
    const cancelled = { no:false, abort:null };
    showUpModal(total, cancelled);
    const paint = (done, frac, label)=>paintUpModal(total, done, frac, label);
    try{
      paint(0, 0, "Preparing photos & videos\u2026");
      const recs = [];
      let firstErr = null;
      for(let i=0;i<files.length;i++){
        if(cancelled.no) throw new Error("cancelled");
        try{
          const f = files[i];
          // shared board: upload the File itself (no arrayBuffer copy — a big
          // copy would OOM phones); local mode still goes through processFile.
          if(sb && /^video\//i.test(f.type||"")){
            const cap = r2 ? CB_MAXVID_R2 : CB_MAXVID;
            if(f.size > cap) throw new Error("Video too big (max "+Math.round(cap/1048576)+"MB): "+f.name);
            recs.push({ name: String(f.name||"file").slice(0,80), type: f.type||"", size: f.size||0, file: f });
          } else recs.push(await processFile(f));
        }
        catch(e){ if(!firstErr) firstErr = e; /* skip bad file, keep going */ }
        paint(0, (i+1)/total*0.2, "Preparing "+(i+1)+"/"+total+"\u2026");
      }
      if(!recs.length) throw firstErr || new Error("Nothing usable was selected.");
      const title = (document.getElementById("cbTitle").value||"").trim().slice(0,80) || "Untitled";
      const id = "p"+Date.now().toString(36)+Math.floor(Math.random()*1e6).toString(36);
      if(sb){
        const media = [];
        for(let i=0;i<recs.length;i++){
          if(cancelled.no) throw new Error("cancelled");
          const blob = recs[i].file ? recs[i].file : new Blob([recs[i].buf], { type: recs[i].type });
          paint(i, 0.2, "Uploading file "+(i+1)+"/"+recs.length+"\u2026");
          const onFrac = frac=>paint(i, 0.2+frac*0.8, "Uploading file "+(i+1)+"/"+recs.length+" \u2022 "+Math.round(frac*100)+"%");
          const url = r2
            ? await r2UploadSmart(r2, id, i, blob, recs[i].name, recs[i].type, onFrac, cancelled)
            : await sbUploadXHR(sb, id, i, blob, recs[i].name, recs[i].type, onFrac, cancelled);
          media.push({ name: recs[i].name, type: recs[i].type, size: recs[i].size, url: url });
          paint(i+1, 0, "Uploaded "+(i+1)+"/"+recs.length);
        }
        paint(total, 0, "Saving post\u2026");
        await sbInsert(sb, { id:id, title:title, files:media });
      }else{
        const f = kvFolder();
        if(!f) throw new Error("Storage unavailable (kv-plugin). Reload and try again.");
        paint(total, 0, "Saving\u2026");
        await f.set("post:"+id, { id:id, title:title, createdAt:Date.now(), files:recs });
        const ids = await idxRead();
        ids.unshift(id); await idxWrite(ids);
      }
      closeUpModal();
      location.hash = "#/club/post/"+encodeURIComponent(id);
    }catch(e){
      closeUpModal();
      if((e&&e.message)==="cancelled"){ btn.disabled = false; return; }
      msg.hidden = false;
      msg.innerHTML = '<p class="bx-warn">'+esc((e&&e.message)||"Upload failed.")+'</p>';
      btn.disabled = false;
    }
  };
}

// ---------- upload progress modal (bar + % + cancel) ----------
function showUpModal(total, cancelled){
  closeUpModal();
  const bg = document.createElement("div");
  bg.id = "esmUp"; bg.className = "esm-cred-bg"; bg.setAttribute("role", "dialog");
  bg.innerHTML = '<div class="esm-cred" style="text-align:center"><h3>Uploading</h3>'
    + '<p id="esmUpTx">Preparing\u2026</p>'
    + '<div style="height:10px;border-radius:99px;background:rgba(127,127,127,.3);overflow:hidden;margin:0 16px"><div id="esmUpBar" style="height:100%;width:0%;background:#24b6ff;border-radius:99px"></div></div>'
    + '<p id="esmUpPc" style="font-weight:800">0%</p>'
    + '<button type="button" id="esmUpX">Cancel</button></div>';
  document.body.appendChild(bg);
  document.getElementById("esmUpX").onclick = ()=>{ cancelled.no = true; try{ if(cancelled.abort) cancelled.abort(); }catch(e){} };
}
function paintUpModal(total, done, frac, label){
  const bg = document.getElementById("esmUp"); if(!bg) return;
  const pct = Math.max(0, Math.min(100, Math.round(((done+frac)/Math.max(1,total))*100)));
  const bar = document.getElementById("esmUpBar"); if(bar) bar.style.width = pct+"%";
  const pc = document.getElementById("esmUpPc"); if(pc) pc.textContent = pct+"%";
  const tx = document.getElementById("esmUpTx"); if(tx && label) tx.textContent = label;
}
function closeUpModal(){ const bg = document.getElementById("esmUp"); if(bg) bg.remove(); }
function sbUploadXHR(cfg, postId, i, blob, name, type, onFrac, cancelled){
  return new Promise((resolve, reject)=>{
    const safe = String(name||"file").toLowerCase().replace(/[^a-z0-9._-]+/g,"-").slice(-60) || "file";
    const path = postId+"/"+i+"_"+Date.now().toString(36)+"_"+safe;
    const xhr = new XMLHttpRequest();
    cancelled.abort = ()=>{ try{ xhr.abort(); }catch(e){} };
    xhr.open("POST", cfg.url+"/storage/v1/object/club-media/"+path);
    xhr.setRequestHeader("apikey", cfg.key);
    xhr.setRequestHeader("Authorization", "Bearer "+cfg.key);
    xhr.setRequestHeader("Content-Type", type||blob.type||"application/octet-stream");
    xhr.upload.onprogress = e=>{ if(e.lengthComputable && onFrac){ try{ onFrac(e.loaded/e.total); }catch(err){} } };
    xhr.onload = ()=>{
      cancelled.abort = null;
      if(xhr.status >= 200 && xhr.status < 300) resolve(cfg.url+"/storage/v1/object/public/club-media/"+path);
      else reject(new Error("Upload failed ("+xhr.status+"): "+sbErrMsg(xhr.responseText)));
    };
    xhr.onerror = ()=>{ cancelled.abort = null; reject(new Error("Network error during upload.")); };
    xhr.onabort = ()=>{ cancelled.abort = null; reject(new Error("cancelled")); };
    xhr.send(blob);
  });
}
// R2 upload: GET a presigned PUT URL from our Worker (/club-sign, same origin),
// then PUT the bytes straight to R2 with XHR (keeps the progress bar + cancel).
// Throws a setup-hinting error when the Worker env vars / bucket CORS are missing.
function r2UploadXHR(r2, postId, i, blob, name, type, onFrac, cancelled){
  const ctype = String(type||(blob&&blob.type)||"application/octet-stream");
  const signP = (async ()=>{
    let s = null, st = 0;
    try{
      const q = location.origin+"/club-sign?post="+encodeURIComponent(postId)+"&i="+encodeURIComponent(String(i))
        +"&name="+encodeURIComponent(String(name||"file"))+"&type="+encodeURIComponent(ctype)
        +"&size="+encodeURIComponent(String((blob&&blob.size)||0));
      const r = await fetch(q, { headers:{ "x-owner": ownerTok()||"" } });
      st = r.status;
      s = await r.json().catch(()=>null);
    }catch(e){ s = null; }
    if(upOwnerErr(st, s)) throw new Error("Owner-only upload (log in as owner first).");
    if(!s || !s.putUrl || !s.publicUrl) throw new Error("R2 upload not ready (sign "+st+"). Finish Worker env vars + bucket CORS, then retry.");
    return s;
  })();
  return signP.then(s=>new Promise((resolve, reject)=>{
    const xhr = new XMLHttpRequest();
    cancelled.abort = ()=>{ try{ xhr.abort(); }catch(e){} };
    xhr.open("PUT", s.putUrl);
    xhr.setRequestHeader("Content-Type", ctype);
    xhr.upload.onprogress = e=>{ if(e.lengthComputable && onFrac){ try{ onFrac(e.loaded/e.total); }catch(err){} } };
    xhr.onload = ()=>{
      cancelled.abort = null;
      if(xhr.status >= 200 && xhr.status < 300) resolve(s.publicUrl);
      else reject(new Error("R2 upload failed ("+xhr.status+"). Check bucket CORS policy."));
    };
    xhr.onerror = ()=>{ cancelled.abort = null; reject(new Error("Network error during R2 upload.")); };
    xhr.onabort = ()=>{ cancelled.abort = null; reject(new Error("cancelled")); };
    xhr.send(blob);
  }));
}

// R2 binding upload (NO secrets, NO CORS): same-origin relay through our Worker.
// Preferred path is ONE-SHOT direct PUT (?action=direct, single XHR, ≤95MB):
// the live runtime's R2Bucket has put but NO multipart methods, so multipart
// (start/part/done, 8MB parts, up to 999MB) is kept only as a fallback for
// runtimes where it exists. Progress + cancel on both paths.
// Falls back to presigned PUT when the worker has no R2B binding yet.
let r2BindCache = null; // null = unpinged, true/false = binding present or not
async function r2BindingPing(){
  if(r2BindCache !== null) return r2BindCache;
  try{
    const r = await fetch(location.origin+"/club-upload?action=ping");
    const j = await r.json().catch(()=>null);
    r2BindCache = !!(j && j.binding);
  }catch(e){ r2BindCache = false; }
  return r2BindCache;
}
async function r2BindingUpload(postId, i, blob, name, type, onFrac, cancelled){
  const size = (blob&&blob.size)||0;
  if(size > 500*1024*1024) throw new Error("Video too big (max 500MB): "+String(name||"file"));
  if(size > 95*1024*1024) return r2BigUpload(postId, i, blob, name, type, onFrac, cancelled);
  try{
    return await r2MultipartUpload(postId, i, blob, name, type, onFrac, cancelled);
  }catch(e){
    if(size > 95*1024*1024) throw e; // too big for one-shot; surface the multipart error
    return r2DirectUpload(postId, i, blob, name, type, onFrac, cancelled);
  }
}
// Big-file binding upload (95MB..500MB): the file is sliced into 80MB chunks,
// each PUT as its own R2 object (?action=chunk), then sealed with a manifest
// (?action=finish). Playback goes through /club-stream (Range supported).
// The stored media URL is RELATIVE so it survives workers.dev subdomain moves.
// Progress covers all chunks + finalize; cancel aborts and wipes sent chunks.
var BIG_CHUNK = 80*1024*1024;
function r2BigUpload(postId, i, blob, name, type, onFrac, cancelled){
  const ctype = String(type||(blob&&blob.type)||"application/octet-stream");
  const size = (blob&&blob.size)||0;
  if(!(size > 0)) return Promise.reject(new Error("Empty file."));
  if(size > 500*1024*1024) return Promise.reject(new Error("Video too big (max 500MB): "+String(name||"file")));
  const fid = String(postId)+"_"+String(i)+"_"+Date.now().toString(36)+Math.floor(Math.random()*1296).toString(36);
  const n = Math.max(1, Math.ceil(size/BIG_CHUNK));
  const parts = [];
  const cleanup = ()=>{ try{ fetch(location.origin+"/club-upload?action=abortbig&fid="+encodeURIComponent(fid), { headers:{ "x-owner": ownerTok()||"" } }); }catch(e){} };
  return new Promise((resolve, reject)=>{
    let cn = 0, doneBytes = 0, cur = null;
    cancelled.abort = ()=>{ try{ if(cur) cur.abort(); }catch(e){} };
    const fail = msg=>{ cancelled.abort = null; cleanup(); reject(new Error(msg)); };
    const step = ()=>{
      if(cancelled.no){ fail("cancelled"); return; }
      if(cn >= n){
        cancelled.abort = null;
        fetch(location.origin+"/club-upload?action=finish", { method:"POST", headers:upHdr(),
          body: JSON.stringify({ fid:fid, post:String(postId), name:String(name||"file"), type:ctype, total:size, chunks:parts }) })
        .then(r=>r.json().catch(()=>null).then(j=>({ st:r.status, j:j }))).then(o=>{
          if(o.j && o.j.ok && o.j.key){
            if(onFrac){ try{ onFrac(1); }catch(err){} }
            resolve("/club-stream?key="+encodeURIComponent(o.j.key));
          }else fail(upOwnerErr(o.st, o.j) ? "Owner-only upload (log in as owner first)." : "R2 finalize failed ("+o.st+": "+((o.j&&o.j.error)||"unknown")+").");
        }).catch(e=>fail("R2 finalize failed: "+((e&&e.message)||e)));
        return;
      }
      const a = cn*BIG_CHUNK, b = Math.min(size, a+BIG_CHUNK);
      const xhr = new XMLHttpRequest(); cur = xhr;
      const q = "fid="+encodeURIComponent(fid)+"&cn="+cn+"&type="+encodeURIComponent(ctype)+"&size="+size;
      xhr.open("POST", location.origin+"/club-upload?action=chunk&"+q);
      xhr.setRequestHeader("x-owner", ownerTok()||"");
      xhr.upload.onprogress = e=>{ if(e.lengthComputable && onFrac){ try{ onFrac((doneBytes+e.loaded)/size); }catch(err){} } };
      xhr.onload = ()=>{
        cur = null;
        let j = null; try{ j = JSON.parse(xhr.responseText); }catch(err){}
        if(xhr.status >= 200 && xhr.status < 300 && j && j.ok){
          parts.push({ n:cn, size:(b-a) });
          doneBytes = b; cn++;
          if(onFrac){ try{ onFrac(doneBytes/size); }catch(err){} }
          step();
        }else if(upOwnerErr(xhr.status, j)) fail("Owner-only upload (log in as owner first).");
        else fail("R2 chunk "+(cn+1)+"/"+n+" failed ("+xhr.status+": "+((j&&j.error)||"unknown")+").");
      };
      xhr.onerror = ()=>{ cur = null; fail("Network error during R2 upload."); };
      xhr.onabort = ()=>{ cur = null; fail("cancelled"); };
      xhr.send(blob.slice(a, b));
    };
    step();
  });
}
// One-shot binding upload: whole file in ONE same-origin POST, Worker B.put.
// Works on the live runtime (no multipart methods needed). Progress via XHR.
function r2DirectUpload(postId, i, blob, name, type, onFrac, cancelled){
  const ctype = String(type||(blob&&blob.type)||"application/octet-stream");
  const size = (blob&&blob.size)||0;
  if(!(size > 0)) return Promise.reject(new Error("Empty file."));
  if(size > 95*1024*1024) return Promise.reject(new Error("File too big for one-shot upload (max 95MB): "+String(name||"file")));
  const q = "post="+encodeURIComponent(String(postId))+"&i="+encodeURIComponent(String(i))
    +"&name="+encodeURIComponent(String(name||"file"))+"&type="+encodeURIComponent(ctype)+"&size="+size;
  return new Promise((resolve, reject)=>{
    const xhr = new XMLHttpRequest();
    cancelled.abort = ()=>{ try{ xhr.abort(); }catch(e){} };
    xhr.open("POST", location.origin+"/club-upload?action=direct&"+q);
    xhr.setRequestHeader("x-owner", ownerTok()||"");
    xhr.upload.onprogress = e=>{ if(e.lengthComputable && onFrac){ try{ onFrac(e.loaded/e.total); }catch(err){} } };
    xhr.onload = ()=>{
      cancelled.abort = null;
      let j = null; try{ j = JSON.parse(xhr.responseText); }catch(err){}
      if(xhr.status >= 200 && xhr.status < 300 && j && j.ok && j.key){
        const base = (r2Cfg()||{}).base || "";
        if(!base){ reject(new Error("Set R2_PUBLIC_URL in stack-config to finish.")); return; }
        if(onFrac){ try{ onFrac(1); }catch(err){} }
        resolve(base+"/"+String(j.key).split("/").map(encodeURIComponent).join("/"));
      }else reject(upErrDeny(xhr.status, j, "R2 direct upload failed"));
    };
    xhr.onerror = ()=>{ cancelled.abort = null; reject(new Error("Network error during R2 upload.")); };
    xhr.onabort = ()=>{ cancelled.abort = null; reject(new Error("cancelled")); };
    xhr.send(blob);
  });
}
async function r2MultipartUpload(postId, i, blob, name, type, onFrac, cancelled){
  const ctype = String(type||(blob&&blob.type)||"application/octet-stream");
  const size = (blob&&blob.size)||0;
  if(!(size > 0)) throw new Error("Empty file.");
  if(size > 999*1024*1024) throw new Error("Video too big (max 999MB): "+String(name||"file"));
  const st = await (await fetch(location.origin+"/club-upload?action=start", {
    method:"POST", headers:upHdr(),
    body: JSON.stringify({ post:String(postId), i:String(i), name:String(name||"file"), type:ctype, size:size })
  })).json().catch(()=>null);
  if(!st || !st.uploadId || !st.key) throw upErrDeny(0, st, "R2 relay not ready (missing binding — Worker Settings > Bindings > R2 bucket R2B)");
  const partSize = (+st.partSize)||8388608;
  const n = Math.max(1, Math.ceil(size/partSize));
  const etags = [];
  let sentAbort = false;
  const abortRemote = ()=>{ if(sentAbort) return; sentAbort = true;
    try{ fetch(location.origin+"/club-upload?action=abort", { method:"POST", headers:upHdr(), body: JSON.stringify({ uploadId:st.uploadId, key:st.key }) }); }catch(e){} };
  cancelled.abort = ()=>{ cancelled.no = true; abortRemote(); };
  try{
    for(let p=1;p<=n;p++){
      if(cancelled.no) throw new Error("cancelled");
      const a = (p-1)*partSize, b = Math.min(size, p*partSize);
      const pr = await fetch(location.origin+"/club-upload?action=part&uploadId="+encodeURIComponent(st.uploadId)+"&key="+encodeURIComponent(st.key)+"&part="+p,
        { method:"POST", headers:upHdr(ctype), body: blob.slice(a, b) });
      const pj = await pr.json().catch(()=>null);
      if(!pr.ok || !pj || !pj.etag) throw upErrDeny(pr.status, pj, "R2 part "+p+"/"+n+" failed");
      etags.push({ partNumber:p, etag:pj.etag });
      if(onFrac){ try{ onFrac(b/size); }catch(err){} }
    }
    if(cancelled.no) throw new Error("cancelled");
    const dn = await (await fetch(location.origin+"/club-upload?action=done", {
      method:"POST", headers:upHdr(),
      body: JSON.stringify({ uploadId:st.uploadId, key:st.key, parts:etags })
    })).json().catch(()=>null);
    if(!dn || !dn.ok) throw upErrDeny(0, dn, "R2 finalize failed");
    const base = (r2Cfg()||{}).base || "";
    if(!base) throw new Error("Set R2_PUBLIC_URL in stack-config to finish.");
    return base+"/"+st.key.split("/").map(encodeURIComponent).join("/");
  }catch(e){ if((e&&e.message)!=="cancelled") abortRemote(); throw e; }
  finally{ cancelled.abort = null; }
}
// Smart R2 path: binding relay when the worker has it (no keys, no CORS),
// otherwise the legacy presigned PUT.
async function r2UploadSmart(r2, postId, i, blob, name, type, onFrac, cancelled){
  if(await r2BindingPing()) return r2BindingUpload(postId, i, blob, name, type, onFrac, cancelled);
  return r2UploadXHR(r2, postId, i, blob, name, type, onFrac, cancelled);
}

// ---------- 18+ age gate ----------
let ageMem = false; // in-memory fallback when browser storage is blocked (e.g. Brave shields)
function ageOk(){
  if(ageMem) return true;
  try{ if(localStorage.getItem("esm_age_ok")==="1"){ ageMem = true; return true; } }catch(e){}
  try{ if(sessionStorage.getItem("esm_age_ok")==="1"){ ageMem = true; return true; } }catch(e){}
  return false;
}
function ageRemember(){
  ageMem = true;
  try{ localStorage.setItem("esm_age_ok","1"); }catch(e){}
  try{ sessionStorage.setItem("esm_age_ok","1"); }catch(e){}
}
function ageGate(onYes){
  const old = document.getElementById("esmAge");
  if(old) old.remove();
  const bg = document.createElement("div");
  bg.id = "esmAge";
  bg.className = "esm-cred-bg";
  bg.setAttribute("role", "dialog");
  bg.setAttribute("aria-modal", "true");
  bg.innerHTML = '<div class="esm-cred"><h3>Are you 18?</h3>'
    + '<p>You must be 18 years old or above to enter PinayClub18+.</p>'
    + '<button type="button" id="esmAgeYes">Yes, I am 18+</button>'
    + '<button type="button" id="esmAgeNo">No, take me back</button></div>';
  document.body.appendChild(bg);
  document.getElementById("esmAgeYes").onclick = ()=>{
    bg.remove();
    if(onYes){ try{ onYes(); }catch(e){} return; }
    ageRemember();
    route(hashPath());
  };
  document.getElementById("esmAgeNo").onclick = ()=>{ bg.remove(); location.hash = "#/"; };
}
// every tap on the gate card asks again; inside navigation stays smooth (session memory)
function gateEntry(){
  ageGate(()=>{ ageRemember(); location.hash = "#/club/"; });
}

// ---------- router entry ----------
function needGate(path){
  return path==="/club"||path==="/club/"||path==="/club/upload"||path==="/club/owner"||path.indexOf("/club/post/")===0;
}
function hashPath(){
  const h = location.hash||"#/";
  return h.slice(1).split("?")[0]||"/";
}
function route(path){
  window.scrollTo({top:0});
  if(needGate(path||hashPath()) && !ageOk()){ ageGate(); return true; }
  if(path==="/club"||path==="/club/") return showHome(), true;
  if(path==="/club/upload") return showUpload(), true;
  if(path==="/club/owner") return showOwner(), true;
  const m = (path||"").match(/^\/club\/post\/([A-Za-z0-9]+)$/);
  if(m) return showPost(m[1]), true;
  return showHome(), true;
}
window.ESM_Club = { route:route, gateEntry:gateEntry, upR2:r2BindingUpload, upPing:r2BindingPing, upSmart:r2UploadSmart };
})();
