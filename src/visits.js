/* ESMIRINGMAX visitor logger — one beacon per page view.
   Only the project owner can read the log (Supabase Dashboard > Table Editor >
   club_visits). There is no anon SELECT policy on purpose: visitors can only
   INSERT their own visit row, never read the list. Nothing in-app shows it. */
(function(){
  function cfg(){
    try{
      const s = window.ESM_STACK || {};
      if(s.SUPABASE_URL && s.SUPABASE_ANON_KEY)
        return { url: String(s.SUPABASE_URL).replace(/\/+$/,""), key: s.SUPABASE_ANON_KEY };
    }catch(e){}
    return null;
  }
  function dev(){
    const ua = navigator.userAgent || "";
    let os = "?", br = "?", dt = "desktop";
    if(/android/i.test(ua)){ os = "Android"; dt = "phone"; const m = ua.match(/Android\s([\d.]+)/); if(m) os += " "+m[1]; }
    else if(/iPhone|iPad|iPod/i.test(ua)){ os = "iOS"; dt = /iPad/i.test(ua) ? "tablet" : "phone"; const m = ua.match(/OS\s([\d_]+)/); if(m) os += " "+m[1].replace(/_/g,"."); }
    else if(/Windows/i.test(ua)) os = "Windows";
    else if(/Macintosh|Mac OS/i.test(ua)) os = "Mac";
    else if(/Linux/i.test(ua)) os = "Linux";
    if(/Edg/i.test(ua)) br = "Edge";
    else if(/SamsungBrowser/i.test(ua)) br = "Samsung";
    else if(/Chrome/i.test(ua)) br = "Chrome";
    else if(/Firefox/i.test(ua)) br = "Firefox";
    else if(/Safari/i.test(ua)) br = "Safari";
    if(/Mobile/i.test(ua) && dt === "desktop") dt = "phone";
    if(/Tablet/i.test(ua)) dt = "tablet";
    return { os: os, br: br, dt: dt };
  }
  // Exact model (e.g. "Pixel 8", "SM-A546B") — only Chromium on Android gives it.
  // iPhones never reveal the model; there it stays OS + browser + screen size.
  async function modelName(){
    try{
      if(navigator.userAgentData && navigator.userAgentData.getHighEntropyValues){
        const h = await Promise.race([
          navigator.userAgentData.getHighEntropyValues(["model"]),
          new Promise(function(res){ setTimeout(function(){ res(null); }, 1200); })
        ]);
        if(h && h.model) return String(h.model);
      }
    }catch(e){}
    return "";
  }
  function cur(){
    try{ const h = location.hash || "#/"; return h.slice(1).split("?")[0] || "/"; }catch(e){ return "/"; }
  }
  let lastSent = "";
  async function send(page){
    const c = cfg(); if(!c) return false;
    const k = page + "|" + Math.floor(Date.now()/8000);
    if(k === lastSent) return false;
    lastSent = k;
    const d = dev();
    const m = await modelName();
    let scr = "";
    try{ scr = (window.innerWidth||0)+"x"+(window.innerHeight||0); }catch(e){}
    let ref = "";
    try{ if(document.referrer) ref = new URL(document.referrer).origin; }catch(e){}
    const device = (d.os+" \u00b7 "+d.br+(m?" \u00b7 "+m:"")).slice(0,80);
    try{
      const r = await fetch(c.url+"/rest/v1/club_visits", {
        method: "POST",
        headers: { "apikey": c.key, "Authorization": "Bearer "+c.key,
          "Content-Type": "application/json", "Prefer": "return=minimal" },
        body: JSON.stringify({ page: String(page).slice(0,120), device: device,
          dtype: d.dt, screen: scr.slice(0,16), ref: ref.slice(0,120) })
      });
      return r.ok;
    }catch(e){ return false; }
  }
  window.addEventListener("hashchange", function(){ send(cur()); });
  send(cur());
  window.ESM_Visits = { log: function(){ return send("manual:"+cur()); } };
})();
