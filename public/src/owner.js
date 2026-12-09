/* Hidden owner visitor-log list — unlisted #/owner/ route, linked nowhere.
   Reads public.club_visits, so supabase-schema.sql's "visits public read"
   policy must be run first. Shows coarse stats only (device/page/time). */
(function(){
  function viewEl(){ return document.getElementById("bxView"); }
  function sbCfg(){
    try{
      const s = window.ESM_STACK || {};
      if(s.SUPABASE_URL && s.SUPABASE_ANON_KEY)
        return { url: String(s.SUPABASE_URL).replace(/\/+$/,""), key: s.SUPABASE_ANON_KEY };
    }catch(e){}
    return null;
  }
  function esc(s){
    return String(s==null?"":s).replace(/[&<>"']/g,function(c){
      return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];
    });
  }
  let rows = [];
  async function load(){
    viewEl().innerHTML =
      '<nav class="bc"><a href="#/">Home</a><b>/</b><span>Owner</span></nav>'+
      '<section class="bx-whead"><h1>Visitor log</h1><p class="mut" id="owSub">Loading\u2026</p></section>'+
      '<section class="cb-form">'+
      '<input class="cb-input" id="owQ" type="search" placeholder="Filter device / page\u2026" autocomplete="off">'+
      '<div id="owBox" style="margin:8px 0"></div>'+
      '<button class="sn-watch" id="owRe" style="border:0;cursor:pointer;display:block;width:100%">Refresh</button></section>';
    document.getElementById("owRe").onclick = function(){ draw(); };
    document.getElementById("owQ").oninput = function(){ paint(); };
    await draw();
  }
  async function draw(){
    const sb = sbCfg();
    const box = document.getElementById("owBox"), sub = document.getElementById("owSub");
    if(!sb){ if(sub) sub.textContent = "No Supabase keys."; return; }
    if(sub) sub.textContent = "Loading\u2026";
    try{
      const r = await fetch(sb.url+"/rest/v1/club_visits?select=created_at,page,device,dtype,screen,ref&order=created_at.desc&limit=200",
        { headers: { apikey: sb.key, Authorization: "Bearer "+sb.key } });
      if(!r.ok) throw new Error("Read failed ("+r.status+"). Run the visits read-policy SQL first.");
      rows = await r.json();
    }catch(e){ if(sub) sub.textContent = (e&&e.message)||"Load failed."; if(box) box.innerHTML = ""; return; }
    paint();
  }
  function paint(){
    const box = document.getElementById("owBox"), sub = document.getElementById("owSub");
    if(!box || !sub) return;
    const q = (document.getElementById("owQ").value||"").toLowerCase();
    const list = rows.filter(function(v){
      return !q || (((v.device||"")+" "+(v.page||"")).toLowerCase().indexOf(q) >= 0);
    });
    let today = "";
    try{ today = new Date().toISOString().slice(0,10); }catch(e){}
    const nToday = rows.filter(function(v){ return String(v.created_at||"").slice(0,10) === today; }).length;
    sub.textContent = rows.length+" visits \u2022 "+nToday+" today";
    if(!list.length){ box.innerHTML = '<div class="cb-th">No visits found.</div>'; return; }
    box.innerHTML = list.map(function(v){
      let t = "";
      try{ t = new Date(v.created_at).toLocaleString(); }catch(e){ t = v.created_at||""; }
      return '<div class="cb-th" style="display:block;margin-bottom:6px"><b>'+esc(v.device||"?")+"</b><br>"+
        '<span class="mut">'+esc(t)+" \u2022 "+esc(v.page||"/")+" \u2022 "+esc(v.dtype||"")+" \u2022 "+esc(v.screen||"")+
        (v.ref ? " \u2022 "+esc(v.ref) : "")+"</span></div>";
    }).join("");
  }
  async function route(){ await load(); return true; }
  window.ESM_Owner = { route: route };
})();
