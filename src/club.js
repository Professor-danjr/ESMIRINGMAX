/* PinayClub18+ — manual photo/video uploads, private on this device (kv-plugin).
   Upload: title input + auto timestamp. Player: swipe slider for multi-file posts. */
(() => {
const viewEl = () => document.getElementById("bxView");
const esc = s => String(s == null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const kvFolder = () => { try{ const r = window.root||null; return (r && r.kv && r.kv.club18) || null; }catch(e){ return null; } };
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
async function showHome(){
  viewEl().innerHTML = adsTop()+cinemaBar()+
    '<nav class="bc"><a href="#/">Home</a><b>/</b><span>PinayClub18+</span></nav>'+
    '<div class="cb-head"><div><h2>PinayClub18+</h2><p class="mut">Manual uploads \u2022 private on this device</p></div>'+
    '<a class="sn-watch" href="#/club/upload">+ Upload</a></div>'+
    '<div id="cbGrid"><div class="bx-load"><div class="bx-spin"></div><p>Loading uploads\u2026</p></div></div>';
  activateAds();
  const kv = kvFolder();
  if(!kv){ viewEl().querySelector("#cbGrid").innerHTML = '<div class="bx-err"><h2>Storage unavailable</h2><p>kv-plugin did not load. Reload and try again.</p></div>'; return; }
  const ids = await idxRead();
  const grid = viewEl().querySelector("#cbGrid");
  if(!ids.length){ grid.innerHTML = '<div class="bx-err"><h2>No uploads yet</h2><p>Tap <b>+ Upload</b> to add photos & videos. Title + upload time are saved automatically.</p></div>'; return; }
  grid.innerHTML = '<div class="cb-grid"></div>';
  const box = grid.querySelector(".cb-grid");
  for(const id of ids.slice(0,200)){
    const p = await postGet(id);
    if(!p || !p.files || !p.files.length) continue;
    const f0 = p.files[0];
    const url = URL.createObjectURL(new Blob([f0.buf], {type:f0.type}));
    const thumb = isVideo(f0.type)
      ? '<span class="mp"><video src="'+url+'" muted playsinline preload="metadata"></video><span class="b-yr">VIDEO</span></span>'
      : '<span class="mp"><img src="'+url+'" alt="" loading="lazy"></span>';
    const a = document.createElement("a");
    a.className = "mcard"; a.href = "#/club/post/"+p.id;
    a.innerHTML = thumb+'<span class="mt">'+esc(p.title||"Untitled")+'</span><span class="mm">'+p.files.length+' file'+(p.files.length>1?"s":"")+' \u2022 '+esc(fmtTs(p.createdAt))+'</span>';
    box.appendChild(a);
  }
  if(!box.children.length) grid.innerHTML = '<div class="bx-err"><h2>No uploads yet</h2><p>Tap <b>+ Upload</b> to add photos & videos.</p></div>';
}

async function showPost(id){
  viewEl().innerHTML = adsTop()+cinemaBar()+
    '<nav class="bc"><a href="#/">Home</a><b>/</b><a href="#/club/">PinayClub18+</a><b>/</b><span>Post</span></nav>'+
    '<div id="cbBody"><div class="bx-load"><div class="bx-spin"></div><p>Loading\u2026</p></div></div>';
  activateAds();
  const p = await postGet(id);
  const body = viewEl().querySelector("#cbBody");
  if(!p){ body.innerHTML = '<div class="bx-err"><h2>Post not found</h2><p>It may have been deleted on this device.</p></div>'; return; }
  const slides = p.files.map((f,i)=>{
    const url = URL.createObjectURL(new Blob([f.buf], {type:f.type}));
    return isVideo(f.type)
      ? '<div class="cb-slide"><video src="'+url+'" controls playsinline preload="metadata"></video></div>'
      : '<div class="cb-slide"><img src="'+url+'" alt=""></div>';
  }).join("");
  body.innerHTML =
    '<section class="mplay"><div class="cb-slider" id="cbSlider">'+slides+'</div>'+
    '<div class="cb-count"><span id="cbCount">1 / '+p.files.length+'</span><span class="mut">swipe \u2039 \u203a</span></div></section>'+
    '<section class="bx-whead"><h1>'+esc(p.title||"Untitled")+'</h1>'+
    '<p class="mut">'+p.files.length+' file'+(p.files.length>1?"s":"")+' \u2022 uploaded '+esc(fmtTs(p.createdAt))+'</p>'+
    '<div class="bx-mbar"><div class="bx-mbar-l"></div><div class="bx-mbar-r">'+
    '<a class="pill-btn" href="#/club/upload">+ Upload</a>'+
    '<button class="pill-btn" id="cbDel">Delete</button>'+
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
  document.getElementById("cbDel").onclick = ()=>{
    if(!window.confirm("Delete this post from this device?")) return;
    postDel(p.id).then(()=>{ location.hash = "#/club/"; });
  };
}

function showUpload(){
  viewEl().innerHTML = adsTop()+cinemaBar()+
    '<nav class="bc"><a href="#/">Home</a><b>/</b><a href="#/club/">PinayClub18+</a><b>/</b><span>Upload</span></nav>'+
    '<section class="bx-whead"><h1>+ New upload</h1><p class="mut">Photos & videos \u2022 saved on this device \u2022 time auto-recorded</p></section>'+
    '<section class="bx-about"><div class="bx-about-main">'+
    '<label class="cb-lbl" for="cbTitle">Title</label>'+
    '<input class="cb-input" id="cbTitle" type="text" maxlength="80" placeholder="e.g. Friday night dump" autocomplete="off">'+
    '<label class="cb-lbl" for="cbFiles">Photos / videos (multiple OK, video max 150MB each)</label>'+
    '<input class="cb-input" id="cbFiles" type="file" accept="image/*,video/*" multiple>'+
    '<div class="cb-prev" id="cbPrev"></div>'+
    '<div class="bx-note" id="cbMsg" hidden></div>'+
    '<button class="sn-watch" id="cbGo" style="border:0;cursor:pointer">Upload now</button>'+
    '</div></section>';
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
    try{
      msg.hidden = false; msg.innerHTML = '<p class="mut">Processing 0/'+files.length+'\u2026</p>';
      const recs = [];
      for(let i=0;i<files.length;i++){
        try{ recs.push(await processFile(files[i])); }
        catch(e){ msg.innerHTML = '<p class="bx-warn">'+esc(e.message||"Skipped a file.")+'</p>'; await new Promise(r=>setTimeout(r,1200)); }
        msg.innerHTML = '<p class="mut">Processing '+(i+1)+'/'+files.length+'\u2026</p>';
      }
      if(!recs.length){ msg.innerHTML = '<p class="bx-warn">Nothing usable was selected.</p>'; btn.disabled = false; return; }
      const title = (document.getElementById("cbTitle").value||"").trim().slice(0,80) || "Untitled";
      const id = "p"+Date.now().toString(36)+Math.floor(Math.random()*1e6).toString(36);
      const f = kvFolder();
      if(!f) throw new Error("Storage unavailable (kv-plugin). Reload and try again.");
      await f.set("post:"+id, { id:id, title:title, createdAt:Date.now(), files:recs });
      const ids = await idxRead();
      ids.unshift(id); await idxWrite(ids);
      location.hash = "#/club/post/"+id;
    }catch(e){
      msg.innerHTML = '<p class="bx-warn">'+esc((e&&e.message)||"Upload failed.")+'</p>';
      btn.disabled = false;
    }
  };
}

// ---------- router entry ----------
function route(path){
  window.scrollTo({top:0});
  if(path==="/club"||path==="/club/") return showHome(), true;
  if(path==="/club/upload") return showUpload(), true;
  const m = path.match(/^\/club\/post\/([A-Za-z0-9]+)$/);
  if(m) return showPost(m[1]), true;
  return showHome(), true;
}
window.ESM_Club = { route:route };
})();
