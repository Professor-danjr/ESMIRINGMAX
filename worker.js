// ESMIRINGMAX Cloudflare Worker: static site + /proxy for bibamax.ph + movy catalog (CORS/DNS-block bypass)
const PROXY_OK = ["https://bibamax.ph/", "https://db.wecollege.net/", "https://api.wecollege.net/", "https://image.tmdb.org/", "https://krx18.com/", "https://moviesnipipay.me/", "https://sarapbby.com/", "https://api.ytbvideoly.com/", "https://movieshdhub.com/"];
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
        const ref = (target.startsWith("https://api.ytbvideoly.com/") || target.startsWith("https://sarapbby.com/")) ? "https://sarapbby.com/" : "https://bibamax.ph/";
        const r = await fetch(target, {
          signal: AbortSignal.timeout(25000),
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
            "Referer": ref,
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
        return new Response("proxy fail", { status: (e && e.name === "TimeoutError") ? 504 : 502 });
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
// compact MD5 (ASCII input; verified against reference vectors)
function md5hex(str){
  function add(x, y){ var l = (x & 65535) + (y & 65535), m = (x >> 16) + (y >> 16) + (l >> 16); return (m << 16) | (l & 65535); }
  function rol(n, c){ return (n << c) | (n >>> (32 - c)); }
  function cmn(q, a, b, x, s, t){ a = add(add(a, q), add(x, t)); return add(rol(a, s), b); }
  function ff(a, b, c, d, x, s, t){ return cmn((b & c) | ((~b) & d), a, b, x, s, t); }
  function gg(a, b, c, d, x, s, t){ return cmn((b & d) | (c & (~d)), a, b, x, s, t); }
  function hh(a, b, c, d, x, s, t){ return cmn(b ^ c ^ d, a, b, x, s, t); }
  function ii(a, b, c, d, x, s, t){ return cmn(c ^ (b | (~d)), a, b, x, s, t); }
  function cycle(x, k){
    var a = x[0], b = x[1], c = x[2], d = x[3];
    a = ff(a, b, c, d, k[0], 7, -680876936); d = ff(d, a, b, c, k[1], 12, -389564586);
    c = ff(c, d, a, b, k[2], 17, 606105819); b = ff(b, c, d, a, k[3], 22, -1044525330);
    a = ff(a, b, c, d, k[4], 7, -176418897); d = ff(d, a, b, c, k[5], 12, 1200080426);
    c = ff(c, d, a, b, k[6], 17, -1473231341); b = ff(b, c, d, a, k[7], 22, -45705983);
    a = ff(a, b, c, d, k[8], 7, 1770035416); d = ff(d, a, b, c, k[9], 12, -1958414417);
    c = ff(c, d, a, b, k[10], 17, -42063); b = ff(b, c, d, a, k[11], 22, -1990404162);
    a = ff(a, b, c, d, k[12], 7, 1804603682); d = ff(d, a, b, c, k[13], 12, -40341101);
    c = ff(c, d, a, b, k[14], 17, -1502002290); b = ff(b, c, d, a, k[15], 22, 1236535329);
    a = gg(a, b, c, d, k[1], 5, -165796510); d = gg(d, a, b, c, k[6], 9, -1069501632);
    c = gg(c, d, a, b, k[11], 14, 643717713); b = gg(b, c, d, a, k[0], 20, -373897302);
    a = gg(a, b, c, d, k[5], 5, -701558691); d = gg(d, a, b, c, k[10], 9, 38016083);
    c = gg(c, d, a, b, k[15], 14, -660478335); b = gg(b, c, d, a, k[4], 20, -405537848);
    a = gg(a, b, c, d, k[9], 5, 568446438); d = gg(d, a, b, c, k[14], 9, -1019803690);
    c = gg(c, d, a, b, k[3], 14, -187363961); b = gg(b, c, d, a, k[8], 20, 1163531501);
    a = gg(a, b, c, d, k[13], 5, -1444681467); d = gg(d, a, b, c, k[2], 9, -51403784);
    c = gg(c, d, a, b, k[7], 14, 1735328473); b = gg(b, c, d, a, k[12], 20, -1926607734);
    a = hh(a, b, c, d, k[5], 4, -378558); d = hh(d, a, b, c, k[8], 11, -2022574463);
    c = hh(c, d, a, b, k[11], 16, 1839030562); b = hh(b, c, d, a, k[14], 23, -35309556);
    a = hh(a, b, c, d, k[1], 4, -1530992060); d = hh(d, a, b, c, k[4], 11, 1272893353);
    c = hh(c, d, a, b, k[7], 16, -155497632); b = hh(b, c, d, a, k[10], 23, -1094730640);
    a = hh(a, b, c, d, k[13], 4, 681279174); d = hh(d, a, b, c, k[0], 11, -358537222);
    c = hh(c, d, a, b, k[3], 16, -722521979); b = hh(b, c, d, a, k[6], 23, 76029189);
    a = hh(a, b, c, d, k[9], 4, -640364487); d = hh(d, a, b, c, k[12], 11, -421815835);
    c = hh(c, d, a, b, k[15], 16, 530742520); b = hh(b, c, d, a, k[2], 23, -995338651);
    a = ii(a, b, c, d, k[0], 6, -198630844); d = ii(d, a, b, c, k[7], 10, 1126891415);
    c = ii(c, d, a, b, k[14], 15, -1416354905); b = ii(b, c, d, a, k[5], 21, -57434055);
    a = ii(a, b, c, d, k[12], 6, 1700485571); d = ii(d, a, b, c, k[3], 10, -1894986606);
    c = ii(c, d, a, b, k[10], 15, -1051523); b = ii(b, c, d, a, k[1], 21, -2054922799);
    a = ii(a, b, c, d, k[8], 6, 1873313359); d = ii(d, a, b, c, k[15], 10, -30611744);
    c = ii(c, d, a, b, k[6], 15, -1560198380); b = ii(b, c, d, a, k[13], 21, 1309151649);
    a = ii(a, b, c, d, k[4], 6, -145523070); d = ii(d, a, b, c, k[11], 10, -1120210379);
    c = ii(c, d, a, b, k[2], 15, 718787259); b = ii(b, c, d, a, k[9], 21, -343485551);
    x[0] = add(a, x[0]); x[1] = add(b, x[1]); x[2] = add(c, x[2]); x[3] = add(d, x[3]);
  }
  function hex(n){ var s2 = "", j; for(j = 0; j < 4; j++) s2 += ((n >> (j * 8 + 4)) & 15).toString(16) + ((n >> (j * 8)) & 15).toString(16); return s2; }
  var padded = str + "\x80", words = [], i2;
  while(padded.length % 64 !== 56) padded += "\x00";
  for(i2 = 0; i2 < padded.length; i2 += 4) words.push(padded.charCodeAt(i2) + (padded.charCodeAt(i2 + 1) << 8) + (padded.charCodeAt(i2 + 2) << 16) + (padded.charCodeAt(i2 + 3) << 24));
  words.push((str.length * 8) & 4294967295); words.push(Math.floor(str.length * 8 / 4294967296));
  var stt = [1732584193, -271733879, -1732584194, 271733878];
  for(i2 = 0; i2 < words.length; i2 += 16){ var blk2 = []; for(var j2 = 0; j2 < 16; j2++) blk2[j2] = words[i2 + j2] || 0; cycle(stt, blk2); }
  return hex(stt[0]) + hex(stt[1]) + hex(stt[2]) + hex(stt[3]);
}
    // SarapBby stream resolver: cookie-jar + signed Terabox streaming URL -> m3u8.
    // GET /sb-stream?uk=&shareid=&fid=  (digits only)
    if (url.pathname === "/sb-stream" && request.method === "GET") {
      const fail = (msg, code) => new Response(JSON.stringify({ ok:false, error: msg }), { status: code||502, headers: { "content-type":"application/json", "access-control-allow-origin":"*" } });
      const uk = url.searchParams.get("uk") || "", shareid = url.searchParams.get("shareid") || "", fid = url.searchParams.get("fid") || "";
      if(!/^\d{1,32}$/.test(uk) || !/^\d{1,32}$/.test(shareid) || !/^\d{1,40}$/.test(fid)) return fail("bad params", 400);
      const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";
      try{
        let jar = "";
        try{
          const h = await fetch("https://sarapbby.com/", { headers: { "User-Agent": UA, "Accept": "text/html,*/*" } });
          const sc = (h.headers.getSetCookie ? h.headers.getSetCookie() : []);
          jar = sc.map(c => String(c).split(";")[0].trim()).filter(Boolean).join("; ");
          try{ await h.arrayBuffer(); }catch(e){}
        }catch(e){}
        const ck = n => { const m = new RegExp("(?:^|;\\s*)" + n + "=([^;]*)").exec(jar); return m ? decodeURIComponent(m[1]) : ""; };
        const ts = Math.floor(Date.now()/1000);
        const sign = md5hex("5dubox" + ck("browserid") + ts);
        const sp = new URLSearchParams({ uk: uk, shareid: shareid, sign: sign, jsToken: ck("jsToken"), type: "M3U8_FLV_264_480", fid: fid, esl: "1", play_from: "4khot_a", isplayer: "1", ehps: "1", clienttype: "1", app_id: "250528", web: "1", channel: "dubox", timestamp: String(ts) });
        const r = await fetch("https://api.ytbvideoly.com/share/streaming?" + sp.toString(), { headers: { "User-Agent": UA, "Referer": "https://sarapbby.com/", "Cookie": jar, "Accept": "*/*" } });
        const txt = await r.text();
        if(!r.ok || /"errno"\s*:\s*[1-9]\d*/.test(txt.slice(0, 400))) return fail("resolve failed (" + r.status + "): " + txt.slice(0, 140), 502);
        const base = "https://api.ytbvideoly.com/";
        const fixed = txt.split("\n").map(line => {
          const t = line.trim();
          if(!t || t.charAt(0) === "#" || /^https?:\/\//i.test(t) || t.indexOf("data:") === 0) return line;
          try{ return new URL(t, base).toString(); }catch(e){ return line; }
        }).join("\n");
        return new Response(fixed, { headers: { "content-type": "application/x-mpegURL", "access-control-allow-origin": "*", "cache-control": "no-store" } });
      }catch(e){ return fail("stream error", 502); }
    }
    // HLS segment relay (for chunks that refuse hotlinking): GET /sb-seg?u=<absolute http(s) url>
    if (url.pathname === "/sb-seg" && request.method === "GET") {
      const deny = (msg, code) => new Response(msg, { status: code||400, headers: { "access-control-allow-origin":"*" } });
      const u = url.searchParams.get("u") || "";
      if(!/^https?:\/\//i.test(u) || u.length > 2000) return deny("bad url", 400);
      try{
        const r = await fetch(u, { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36", "Referer": "https://sarapbby.com/", "Accept": "*/*" } });
        if(!r.ok) return deny("seg " + r.status, 502);
        return new Response(await r.arrayBuffer(), { headers: { "content-type": r.headers.get("content-type") || "video/mp2t", "access-control-allow-origin": "*", "cache-control": "public, max-age=3600" } });
      }catch(e){ return deny("seg fail", 502); }
    }
    try {
      const resp = await env.ASSETS.fetch(request);
      const ct = resp.headers.get("content-type") || "";
      if (ct.includes("text/html") || url.pathname === "/" || url.pathname.endsWith(".html")) {
        const h = new Headers(resp.headers);
        h.set("content-type", "text/html; charset=utf-8");
        h.set("access-control-allow-origin", "*");
        h.set("cache-control", "no-store"); // html always fresh: phones pick up fixes on normal reload
        let txt = await resp.text();
        // v95: our index.html is a body fragment (no <head>/viewport) — phones then fall back
        // to a ~980px desktop-width viewport ("naging desktop mode"). Wrap it in a proper
        // document shell so the workers.dev link is mobile-correct like the perchance.org page.
        if (!/<!doctype|<html/i.test(txt)) {
          txt = '<!DOCTYPE html><html lang="tl"><head><meta charset="utf-8">' +
            '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">' +
            "<title>ESMIRINGMAX</title></head><body>\n" + txt + "\n</body></html>";
        }
        return new Response(txt, { status: resp.status, headers: h });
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
