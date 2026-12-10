// ESMIRINGMAX Cloudflare Worker: static site + /proxy for bibamax.ph + movy catalog (CORS/DNS-block bypass)
const PROXY_OK = ["https://bibamax.ph/", "https://db.wecollege.net/", "https://api.wecollege.net/", "https://image.tmdb.org/", "https://krx18.com/", "https://moviesnipipay.me/"];
function proxyAllowed(target){ return PROXY_OK.some(p => target.startsWith(p)); }
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/proxy") {
      const target = url.searchParams.get("url") || "";
      if (!proxyAllowed(target)) {
        return new Response("bad url", { status: 400 });
      }
      try {
        const r = await fetch(target, {
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
            "Referer": "https://bibamax.ph/",
            "Accept": "text/html,application/json,*/*"
          }
        });
        const body = await r.arrayBuffer();
        return new Response(body, {
          status: r.status,
          headers: {
            "content-type": r.headers.get("content-type") || "text/html; charset=utf-8",
            "cache-control": target.includes("/seed?") ? "no-store" : "public, max-age=120",
            "access-control-allow-origin": "*"
          }
        });
      } catch (e) {
        return new Response("proxy fail", { status: 502 });
      }
    }
    // Owner-only PinayClub18+ delete: POST /club-delete {token,id} or {token,action:"check"}.
    // Secrets (never in source): CLUB_OWNER_TOKEN + SUPABASE_SERVICE_KEY (+ SUPABASE_URL) as Worker env vars.
    if (url.pathname === "/club-delete" && request.method === "POST") {
      const deny = (msg, status) => new Response(JSON.stringify({ ok:false, error: msg }), { status: status||400, headers: { "content-type":"application/json", "access-control-allow-origin":"*" } });
      const done = (obj) => new Response(JSON.stringify(Object.assign({ ok:true }, obj||{})), { headers: { "content-type":"application/json", "access-control-allow-origin":"*" } });
      let body = null;
      try{ body = await request.json(); }catch(e){ return deny("bad request", 400); }
      const want = (env && env.CLUB_OWNER_TOKEN) || "";
      if(!want || String((body&&body.token)||"") !== want) return deny("wrong owner code", 401);
      if(body && body.action === "check") return done({});
      const scope = (body && body.scope === "aim") ? "aim" : "club";
      const id = String((body&&body.id)||"");
      if(!/^[A-Za-z0-9]{1,64}$/.test(id)) return deny("bad id", 400);
      const SURL = String((env&&env.SUPABASE_URL)||"").replace(/\/+$/,"");
      const SKEY = String((env&&env.SUPABASE_SERVICE_KEY)||"");
      if(!SURL || !SKEY) return deny("server not configured (SUPABASE_URL / SUPABASE_SERVICE_KEY)", 500);
      const sh = { "apikey": SKEY, "Authorization": "Bearer "+SKEY, "Content-Type": "application/json" };
      const prefPub = SURL+"/storage/v1/object/public/club-media/";
      if(scope === "aim"){
        try{
          const gr = await fetch(SURL+"/rest/v1/aim_vids?select=url&id=eq."+encodeURIComponent(id), { headers: sh });
          if(!gr.ok) return deny("lookup failed ("+gr.status+")", 502);
          const rows = await gr.json();
          if(!rows || !rows[0] || !rows[0].url) return deny("video not found", 404);
          const u = String(rows[0].url||"");
          if(u.startsWith(prefPub)){
            await fetch(SURL+"/storage/v1/object/club-media", { method:"DELETE", headers: sh, body: JSON.stringify({ prefixes: [u.slice(prefPub.length)] }) });
          }
          const dr = await fetch(SURL+"/rest/v1/aim_vids?id=eq."+encodeURIComponent(id), { method:"DELETE", headers: sh });
          if(!dr.ok) return deny("row delete failed ("+dr.status+")", 502);
          return done({ files: 1 });
        }catch(e){ return deny("delete failed", 502); }
      }
      try{
        const gr = await fetch(SURL+"/rest/v1/club_posts?select=media&id=eq."+encodeURIComponent(id), { headers: sh });
        if(!gr.ok) return deny("post lookup failed ("+gr.status+")", 502);
        const rows = await gr.json();
        if(!rows || !rows[0]) return deny("post not found", 404);
        let media = rows[0].media || [];
        try{ if(!Array.isArray(media)) media = JSON.parse(media); }catch(e){ media = []; }
        const pref = SURL+"/storage/v1/object/public/club-media/";
        const prefixes = (Array.isArray(media)?media:[]).map(m=>String((m&&m.url)||"")).filter(u=>u.startsWith(pref)).map(u=>u.slice(pref.length)).filter(Boolean).slice(0,20);
        if(prefixes.length){
          await fetch(SURL+"/storage/v1/object/club-media", { method:"DELETE", headers: sh, body: JSON.stringify({ prefixes: prefixes }) });
        }
        const dr = await fetch(SURL+"/rest/v1/club_posts?id=eq."+encodeURIComponent(id), { method:"DELETE", headers: sh });
        if(!dr.ok) return deny("row delete failed ("+dr.status+")", 502);
        return done({ files: prefixes.length });
      }catch(e){ return deny("delete failed", 502); }
    }
    try {
      const resp = await env.ASSETS.fetch(request);
      const ct = resp.headers.get("content-type") || "";
      if (ct.includes("text/html") || url.pathname === "/" || url.pathname.endsWith(".html")) {
        const h = new Headers(resp.headers);
        h.set("content-type", "text/html; charset=utf-8");
        h.set("access-control-allow-origin", "*");
        h.set("cache-control", "no-store"); // html always fresh: phones pick up fixes on normal reload
        return new Response(await resp.arrayBuffer(), { status: resp.status, headers: h });
      }
      if (url.searchParams.get("v")) {
        const h = new Headers(resp.headers); // versioned assets (?v=13) are immutable
        h.set("cache-control", "public, max-age=31536000, immutable");
        return new Response(await resp.arrayBuffer(), { status: resp.status, headers: h });
      }
      return resp;
    } catch (e) {
      return new Response("not found", { status: 404 });
    }
  }
};
