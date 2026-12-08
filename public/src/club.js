/* PinayClub18+ — manual photo/video uploads.
   Shared board via Supabase when SUPABASE_URL + SUPABASE_ANON_KEY are set in
   stack-config (see supabase-schema.sql); otherwise private on this device (kv-plugin).
   Upload: title input + auto timestamp. Player: swipe slider for multi-file posts. */
(() => {
const viewEl = () => document.getElementById("bxView");
const esc = s => String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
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
  if(!r.ok) throw new Error("File upload failed ("+r.status+"). Check bucket + policies.");
  return cfg.url+"/storage/v1/object/public/club-media/"+path;
}
async function sbInsert(cfg, post){
  const r = await fetch(cfg.url+"/rest/v1/club_posts", {
    method: "POST", headers: sbH(cfg, true),
    body: JSON.stringify({ id: post.id, title: post.title,
      media: post.files.map(f=>({ name:f.name, type:f.type, size:f.size, url:f.url })) }) });
  if(!r.ok) throw new Error("Post save failed ("+r.status+"). Did you run supabase-schema.sql?");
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
    if(file.size > 150*1024*1024) throw new Error("Video too big (max 150MB): "+file.name);
    const buf = await file.arrayBuffer();
    return fileToRecord(buf, file.name, t);
  }
  throw new Error("Not a photo/video: "+(file.name||"file"));
}

// ---------- views ----------
function modeLabel(){ return sbCfg() ? "shared board \u2022 everyone sees uploads" : "private on this device"; }
async function showHome(){
  const sb = sbCfg();
  viewEl().innerHTML = adsTop()+cinemaBar()+
    '<nav class="bc"><a href="#/">Home</a><b>/</b><span>PinayClub18+</span></nav>'+
    '<div class="cb-head"><div><h2>PinayClub18+</h2><p class="mut">Manual uploads \u2022 '+esc(modeLabel())+'</p></div>'+
    '<a class="sn-watch" href="#/club/upload">+ Upload</a></div>'+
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
      ? '<span class="mp" style="aspect-ratio:1/1"><video src="'+esc(url)+'" muted playsinline preload="metadata" style="'+mediaStyle+'"></video><span class="b-yr">VIDEO</span></span>'
      : '<span class="mp" style="aspect-ratio:1/1"><img src="'+esc(url)+'" alt="" loading="lazy" style="'+mediaStyle+'"></span>';
    const a = document.createElement("a");
    a.className = "mcard"; a.href = "#/club/post/"+encodeURIComponent(p.id);
    a.innerHTML = thumb+'<span class="mt">'+esc(p.title||"Untitled")+'</span><span class="mm">'+p.files.length+' file'+(p.files.length>1?"s":"")+' \u2022 '+esc(fmtTs(p.createdAt))+'</span>';
    box.appendChild(a);
  }
  if(!box.children.length) grid.innerHTML = '<div class="bx-err"><h2>No uploads yet</h2><p>Tap <b>+ Upload</b> to add photos & videos.</p></div>';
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
  const slides = p.files.map((f,i)=>{
    const url = fileUrl(f);
    return isVideo(f.type)
      ? '<div class="cb-slide"><video src="'+esc(url)+'" controls playsinline preload="metadata"></video></div>'
      : '<div class="cb-slide"><img src="'+esc(url)+'" alt=""></div>';
  }).join("");
  body.innerHTML =
    '<section class="mplay"><div class="cb-slider" id="cbSlider">'+slides+'</div>'+
    '<div class="cb-count"><span id="cbCount">1 / '+p.files.length+'</span><button class="pill-btn" id="cbRot">Rotate 90</button><span class="mut">swipe \u2039 \u203a</span></div></section>'+
    '<section class="bx-whead"><h1>'+esc(p.title||"Untitled")+'</h1>'+
    '<p class="mut">'+p.files.length+' file'+(p.files.length>1?"s":"")+' \u2022 uploaded '+esc(fmtTs(p.createdAt))+(sb?" \u2022 shared":"")+'</p>'+
    '<div class="bx-mbar"><div class="bx-mbar-l"></div><div class="bx-mbar-r">'+
    '<button class="pill-btn" id="cbFs">Fullscreen</button>'+
    '<a class="pill-btn" href="#/club/upload">+ Upload</a>'+
    (sb?"":'<button class="pill-btn" id="cbDel">Delete</button>')+
    '</div></div></section>';
  const slider = document.getElementById("cbSlider");
  const count = document.getElementById("cbCount");
  const update = ()=>{
    const w = slider.clientWidth||1;
    const i = Math.min(p.files.length-1, Math.max(0, Math.round(slider.scrollLeft/w)));
    count.textContent = (i+1)+" / "+p.files.length;
    slider.querySelectorAll("video").forEach((v,k)=>{ if(k!==i && !v.paused){ try{v.pause();}catch(e){} } });
  };
  slider.addEventListener("scroll", ()=>{ clearTimeout(slider._t); slider._t = setTimeout(update,120); }, {passive:true});
  // rotate toggle: fixes sideways-recorded videos; remembered per post on this device
  let rot = 0;
  try{ rot = parseInt(localStorage.getItem("esm_rot_"+id)||"0",10)||0; rot = ((rot%360)+360)%360; }catch(e){ rot = 0; }
  const applyRot = ()=>{
    const slideW = slider.clientWidth||300, maxH = Math.round(window.innerHeight*0.7);
    slider.querySelectorAll(".cb-slide video,.cb-slide img").forEach(media=>{
      media.style.transform = "";
      if(rot%360===0) return;
      const bw = media.offsetWidth||1, bh = media.offsetHeight||1;
      const rw = (rot%180!==0)?bh:bw, rh = (rot%180!==0)?bw:bh;
      const sc = Math.min(1, slideW/Math.max(1,rw), maxH/Math.max(1,rh));
      media.style.transform = "rotate("+rot+"deg) scale("+sc.toFixed(3)+")";
    });
  };
  document.getElementById("cbRot").onclick = ()=>{
    rot = (rot+90)%360;
    try{ localStorage.setItem("esm_rot_"+id, String(rot)); }catch(e){}
    applyRot();
    paintRot();
  };
  const paintRot = ()=>{
    const b = document.getElementById("cbRot");
    if(b) b.textContent = (rot%360===0) ? "Rotate 90" : ("Rotate "+rot+"deg - tap to reset");
  };
  paintRot();
  slider._rt = setTimeout(applyRot, 600);
  // re-apply once real dimensions arrive (slow networks: metadata lands after first paint)
  slider.querySelectorAll(".cb-slide video").forEach(v=>{
    v.addEventListener("loadedmetadata", applyRot);
  });
  slider.querySelectorAll(".cb-slide img").forEach(im=>{
    if(!im.complete) im.addEventListener("load", applyRot);
  });
  // re-fit on rotation of the phone itself; self-cleans when leaving the post
  const onRs = ()=>{ if(!slider.isConnected){ window.removeEventListener("resize", onRs); return; } applyRot(); };
  window.addEventListener("resize", onRs);
  const delBtn = document.getElementById("cbDel");
  if(delBtn) delBtn.onclick = ()=>{
    if(!window.confirm("Delete this post from this device?")) return;
    postDel(p.id).then(()=>{ location.hash = "#/club/"; });
  };
  // fullscreen + landscape lock: one tap turns a landscape video full-screen
  // even while the phone is held portrait (browsers require a tap; auto is blocked)
  if(!window._esmFsHook){
    window._esmFsHook = true;
    document.addEventListener("fullscreenchange", ()=>{
      if(!document.fullscreenElement && screen.orientation && screen.orientation.unlock){
        try{ screen.orientation.unlock(); }catch(e){}
      }
    });
  }
  const fsBtn = document.getElementById("cbFs");
  if(fsBtn) fsBtn.onclick = async ()=>{
    try{
      if(document.fullscreenElement){
        await document.exitFullscreen();
        return;
      }
      const w = slider.clientWidth||1;
      const i = Math.min(p.files.length-1, Math.max(0, Math.round(slider.scrollLeft/w)));
      const slide = slider.querySelectorAll(".cb-slide")[i];
      const media = slide ? (slide.querySelector("video")||slide.querySelector("img")) : null;
      // fullscreen always shows the true (unrotated) frame; clear any manual rotate
      rot = 0;
      try{ localStorage.removeItem("esm_rot_"+id); }catch(e){}
      applyRot();
      paintRot();
      const el = media || slide || slider;
      if(el.webkitEnterFullscreen && !el.requestFullscreen){ el.webkitEnterFullscreen(); return; }
      if(el.requestFullscreen) await el.requestFullscreen();
      if(screen.orientation && screen.orientation.lock){
        try{ await screen.orientation.lock("landscape"); }catch(e){}
      }
    }catch(e){}
  };
}

function showUpload(){
  const sb = sbCfg();
  viewEl().innerHTML = adsTop()+cinemaBar()+
    '<nav class="bc"><a href="#/">Home</a><b>/</b><a href="#/club/">PinayClub18+</a><b>/</b><span>Upload</span></nav>'+
    '<section class="bx-whead"><h1>+ New upload</h1><p class="mut">Photos & videos \u2022 '+(sb?"shared board \u2022 everyone sees it":"saved on this device")+' \u2022 time auto-recorded</p></section>'+
    '<section class="cb-form">'+
    '<label class="cb-lbl" for="cbTitle">Title</label>'+
    '<input class="cb-input" id="cbTitle" type="text" maxlength="80" placeholder="e.g. Friday night dump" autocomplete="off">'+
    '<label class="cb-lbl" for="cbFiles">Photos / videos (multiple OK, video max 150MB each)</label>'+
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
      d.textContent = (f.type.indexOf("video")===0?"[vid] ":"[img] ")+f.name.slice(0,24);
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
      for(let i=0;i<files.length;i++){
        if(cancelled.no) throw new Error("cancelled");
        try{ recs.push(await processFile(files[i])); }
        catch(e){ /* skip bad file, keep going */ }
        paint(0, (i+1)/total*0.2, "Preparing "+(i+1)+"/"+total+"\u2026");
      }
      if(!recs.length) throw new Error("Nothing usable was selected.");
      const title = (document.getElementById("cbTitle").value||"").trim().slice(0,80) || "Untitled";
      const id = "p"+Date.now().toString(36)+Math.floor(Math.random()*1e6).toString(36);
      const sb = sbCfg();
      if(sb){
        const media = [];
        for(let i=0;i<recs.length;i++){
          if(cancelled.no) throw new Error("cancelled");
          const blob = new Blob([recs[i].buf], { type: recs[i].type });
          paint(i, 0.2, "Uploading file "+(i+1)+"/"+recs.length+"\u2026");
          const url = await sbUploadXHR(sb, id, i, blob, recs[i].name, recs[i].type,
            frac=>paint(i, 0.2+frac*0.8, "Uploading file "+(i+1)+"/"+recs.length+" \u2022 "+Math.round(frac*100)+"%"), cancelled);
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
      else reject(new Error("File upload failed ("+xhr.status+"). Check bucket + policies."));
    };
    xhr.onerror = ()=>{ cancelled.abort = null; reject(new Error("Network error during upload.")); };
    xhr.onabort = ()=>{ cancelled.abort = null; reject(new Error("cancelled")); };
    xhr.send(blob);
  });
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
function ageGate(){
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
    ageRemember();
    bg.remove();
    route(hashPath());
  };
  document.getElementById("esmAgeNo").onclick = ()=>{ bg.remove(); location.hash = "#/"; };
}

// ---------- router entry ----------
function needGate(path){
  return path==="/club"||path==="/club/"||path==="/club/upload"||path.indexOf("/club/post/")===0;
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
  const m = (path||"").match(/^\/club\/post\/([A-Za-z0-9]+)$/);
  if(m) return showPost(m[1]), true;
  return showHome(), true;
}
window.ESM_Club = { route:route };
})();
