/* ESMIRINGMAX online-users counter via Supabase Realtime Presence.
   No new keys needed — reuses SUPABASE_URL + SUPABASE_ANON_KEY from stack-config.
   Count includes you. Hides itself if Supabase is not configured or unreachable. */
(() => {
  let n = 0;
  function paint(){
    document.querySelectorAll("[data-online-count]").forEach(el=>{ el.textContent = n > 0 ? n+" online" : "connecting\u2026"; });
    document.querySelectorAll(".esm-online").forEach(el=>{ el.hidden = false; });
  }
  async function init(){
    let url = "", key = "";
    try{
      const s = window.ESM_STACK||{};
      url = String(s.SUPABASE_URL||"").trim().replace(/\/+$/,"");
      key = String(s.SUPABASE_ANON_KEY||"").trim();
    }catch(e){}
    if(!url || !key) return; // local-only mode: stay hidden
    try{
      const mod = await import("https://esm.sh/@supabase/supabase-js@2.39.0");
      const sb = mod.createClient(url, key);
      const me = "u"+Date.now().toString(36)+Math.floor(Math.random()*1e6).toString(36);
      const ch = sb.channel("esm-online", { config: { presence: { key: me } } });
      const sync = ()=>{
        try{
          const st = ch.presenceState();
          n = Object.keys(st).length;
        }catch(e){ n = 0; }
        paint();
      };
      ch.on("presence", { event: "sync" }, sync);
      ch.on("presence", { event: "join" }, sync);
      ch.on("presence", { event: "leave" }, sync);
      await ch.subscribe();
      try{ await ch.track({ online_at: new Date().toISOString() }); }catch(e){}
      paint();
    }catch(e){ /* stay hidden offline */ }
  }
  if(document.readyState !== "loading") setTimeout(init, 1500);
  else document.addEventListener("DOMContentLoaded", ()=>setTimeout(init, 1500));
})();
