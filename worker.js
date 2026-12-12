// ESMIRINGMAX Cloudflare Worker: static site + /proxy for bibamax.ph + movy catalog (CORS/DNS-block bypass)
const PROXY_OK = ["https://bibamax.ph/", "https://db.wecollege.net/", "https://api.wecollege.net/", "https://image.tmdb.org/", "https://krx18.com/", "https://moviesnipipay.me/", "https://sarapbby.com/", "https://api.ytbvideoly.com/", "https://movieshdhub.com/"];
function proxyAllowed(target){ return PROXY_OK.some(p => target.startsWith(p)); }
// ---------- R2 (S3-compatible) SigV4 helpers — pure crypto, no secrets in source ----------
// R2 uses region "auto". Uploads use presigned PUT URLs minted here (the browser PUTs
// bytes straight to R2, so big videos never pass through the Worker); deletes use
// header-auth S3 DELETE (empty payload, server-side only).
// Segment encoder for canonical URIs + URLs. Must be plain encodeURIComponent
// (parens and !'~* left raw) — verified byte-identical to AWS SDK v3 canonicalization.
function r2enc(s){ return encodeURIComponent(String(s)); }
async function r2sha256hex(data){
  const buf = (typeof data === "string") ? new TextEncoder().encode(data) : data;
  const d = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(d)).map(function(b){ return b.toString(16).padStart(2,"0"); }).join("");
}
async function r2hmac(keyBytes, data){
  const kb = (typeof keyBytes === "string") ? new TextEncoder().encode(keyBytes) : keyBytes;
  const k = await crypto.subtle.importKey("raw", kb, { name:"HMAC", hash:"SHA-256" }, false, ["sign"]);
  const s = await crypto.subtle.sign("HMAC", k, (typeof data === "string") ? new TextEncoder().encode(data) : data);
  return new Uint8Array(s);
}
function r2hex(bytes){ return Array.from(bytes).map(function(b){ return b.toString(16).padStart(2,"0"); }).join(""); }
function r2amzNow(){ const d = new Date(), p = function(n){ return String(n).padStart(2,"0"); }; return d.getUTCFullYear()+p(d.getUTCMonth()+1)+p(d.getUTCDate())+"T"+p(d.getUTCHours())+p(d.getUTCMinutes())+p(d.getUTCSeconds())+"Z"; }
async function r2SignKey(secret, dateStamp, region){
  let k = await r2hmac("AWS4"+secret, dateStamp);
  k = await r2hmac(k, region);
  k = await r2hmac(k, "s3");
  k = await r2hmac(k, "aws4_request");
  return k;
}
// Presigned PUT URL (query auth). o = {host,bucket,key,ctype,akid,secret,region?,expires?,amzDate?}
async function r2PresignPut(o){
  const host = String(o.host), bucket = String(o.bucket), key = String(o.key);
  const ctype = String(o.ctype), akid = String(o.akid), secret = String(o.secret);
  const region = String(o.region||"auto");
  const expires = Math.min(900, Math.max(60, (o.expires|0) || 600));
  const amz = String(o.amzDate || r2amzNow());
  const dateStamp = amz.slice(0,8);
  const encKey = key.split("/").map(r2enc).join("/");
  const scope = dateStamp+"/"+region+"/s3/aws4_request";
  const q = "X-Amz-Algorithm="+r2enc("AWS4-HMAC-SHA256")
    + "&X-Amz-Credential="+r2enc(akid+"/"+scope)
    + "&X-Amz-Date="+r2enc(amz)
    + "&X-Amz-Expires="+r2enc(String(expires))
    + "&X-Amz-SignedHeaders="+r2enc("content-type;host");
  const ch = "content-type:"+ctype+"\n"+"host:"+host+"\n";
  // Payload hash: AWS SDK v3 presign() uses the empty-string SHA-256 here, NOT
  // "UNSIGNED-PAYLOAD" (verified by differential test vs the real SDK — signatures
  // match byte-for-byte only with the empty hash). S3/R2 accept SDK-minted URLs,
  // so matching the SDK exactly is the safest choice.
  const emptyHash = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
  const cr = ["PUT", "/"+bucket+"/"+encKey, q, ch, "content-type;host", emptyHash].join("\n");
  const sts = ["AWS4-HMAC-SHA256", amz, scope, await r2sha256hex(cr)].join("\n");
  const sk = await r2SignKey(secret, dateStamp, region);
  const sig = r2hex(await r2hmac(sk, sts));
  return { putUrl: "https://"+host+"/"+bucket+"/"+encKey+"?"+q+"&X-Amz-Signature="+sig, key: key };
}
// Builds a header-auth S3 DELETE request (no network). Returns {url, headers}.
// Keys arrive URL-encoded (sliced from stored public URLs) — normalize before signing.
async function r2AuthDelete(o){
  const empty = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855";
  const host = String(o.host), bucket = String(o.bucket);
  const akid = String(o.akid), secret = String(o.secret);
  const region = String(o.region||"auto");
  const amz = String(o.amzDate || r2amzNow()), dateStamp = amz.slice(0,8);
  const scope = dateStamp+"/"+region+"/s3/aws4_request";
  let encKey = "";
  try{ encKey = String(o.key).split("/").map(function(s){ try{ return r2enc(decodeURIComponent(s)); }catch(e){ return r2enc(s); } }).join("/"); }catch(e){ encKey = ""; }
  const ch = "host:"+host+"\n"+"x-amz-content-sha256:"+empty+"\n"+"x-amz-date:"+amz+"\n";
  const cr = ["DELETE", "/"+bucket+"/"+encKey, "", ch, "host;x-amz-content-sha256;x-amz-date", empty].join("\n");
  const sts = ["AWS4-HMAC-SHA256", amz, scope, await r2sha256hex(cr)].join("\n");
  const sk = await r2SignKey(secret, dateStamp, region);
  const sig = r2hex(await r2hmac(sk, sts));
  return { url: "https://"+host+"/"+bucket+"/"+encKey,
    headers: { "x-amz-date": amz, "x-amz-content-sha256": empty,
      "Authorization": "AWS4-HMAC-SHA256 Credential="+akid+"/"+scope+", SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature="+sig } };
}
// Server-side S3 DELETE of R2 keys. Returns count deleted.
async function r2DeleteR2Keys(o){
  const amz = r2amzNow();
  let n = 0;
  for(const rawKey of (o.keys||[])){
    if(!String(rawKey||"")) continue;
    try{
      const d = await r2AuthDelete({ host:o.host, bucket:o.bucket, key:rawKey, akid:o.akid, secret:o.secret, region:o.region, amzDate:amz });
      const r = await fetch(d.url, { method:"DELETE", headers:d.headers });
      try{ await r.arrayBuffer(); }catch(e){}
      if(r.ok || r.status === 404) n++;
    }catch(e){}
  }
  return n;
}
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
    // R2 binding upload (NO secrets, NO CORS): POST /club-upload?action=...
    // The browser chunks the file and POSTs parts same-origin; the Worker relays
    // them into the bound bucket via multipart upload. Needs ONE dashboard step:
    // Worker Settings > Bindings > Add > R2 Bucket > variable name R2B >
    // select the bucket (also declared in wrangler.toml so repo deploys keep it).
    // Only R2_PUBLIC_URL (public text var, for deletes) remains — zero secrets.
    if (url.pathname === "/club-upload") {
      const ju = (obj, code) => new Response(JSON.stringify(obj), { status: code||200, headers: { "content-type":"application/json", "access-control-allow-origin":"*" } });
      try{
        const B = env && env.R2B;
        const action = String(url.searchParams.get("action")||"");
        if(action === "ping") return ju({ ok:true, binding: !!B, proto: (B && B.constructor && B.constructor.name)||typeof B, hasCreate: !!(B&&B.createMultipartUpload), hasPart: !!(B&&B.uploadPart), hasComplete: !!(B&&B.completeMultipartUpload), hasPut: !!(B&&B.put) });
        // Owner-only uploads (avoid quota abuse/charges): every relay action
        // except ping needs the owner code in the x-owner header. The Upload
        // page also hides its form from non-owners — this is the server lock.
        const wantUp = (env && env.CLUB_OWNER_TOKEN) || "";
        if(!wantUp || String(request.headers.get("x-owner")||"") !== wantUp) return ju({ ok:false, error:"owner only (log in as owner)" }, 401);
        if(!B) return ju({ ok:false, error:"no R2 binding (Worker Settings > Bindings > add R2 bucket as R2B)" }, 501);
        if(action === "start"){
          let body = null; try{ body = await request.json(); }catch(e){ return ju({ ok:false, error:"bad request" }, 400); }
          const post = String((body&&body.post)||"");
          const idx = String((body&&body.i)||"");
          const name = String((body&&body.name)||"file");
          const type = String((body&&body.type)||"");
          const size = parseInt(String((body&&body.size)||"0"), 10);
          if(!/^[A-Za-z0-9]{1,64}$/.test(post)) return ju({ ok:false, error:"bad post" }, 400);
          if(!/^\d{1,2}$/.test(idx) || (+idx) > 19) return ju({ ok:false, error:"bad index" }, 400);
          if(!/^(image\/(jpeg|png|webp|gif)|video\/[a-z0-9.+-]+)$/i.test(type)) return ju({ ok:false, error:"bad type (photos + videos only)" }, 400);
          if(!(size > 0) || size > 999*1024*1024) return ju({ ok:false, error:"bad size (max 999MB)" }, 400);
          const safe = name.toLowerCase().replace(/[^a-z0-9._-]+/g,"-").slice(-60) || "file";
          const key = post+"/"+idx+"_"+Date.now().toString(36)+"_"+safe;
          const partSize = 8*1024*1024;
          const mpu = await B.createMultipartUpload(key, { httpMetadata: { contentType: type.toLowerCase() } });
          return ju({ ok:true, uploadId: mpu.uploadId, key:key, partSize:partSize });
        }
        if(action === "part"){
          const uploadId = String(url.searchParams.get("uploadId")||"");
          const key = String(url.searchParams.get("key")||"");
          const pn = parseInt(String(url.searchParams.get("part")||"0"), 10);
          if(!uploadId || !key || !(pn >= 1) || pn > 10000) return ju({ ok:false, error:"bad part" }, 400);
          const buf = await request.arrayBuffer();
          if(!buf || !buf.byteLength || buf.byteLength > 32*1024*1024) return ju({ ok:false, error:"bad chunk" }, 400);
          const up = await B.uploadPart(key, uploadId, pn, buf);
          return ju({ ok:true, etag: up.etag, partNumber: up.partNumber||pn });
        }
        if(action === "done"){
          let body = null; try{ body = await request.json(); }catch(e){ return ju({ ok:false, error:"bad request" }, 400); }
          const uploadId = String((body&&body.uploadId)||"");
          const key = String((body&&body.key)||"");
          const parts = Array.isArray(body&&body.parts) ? body.parts : [];
          if(!uploadId || !key || !parts.length) return ju({ ok:false, error:"bad complete" }, 400);
          const sorted = parts.map(p=>({ partNumber:(+p.partNumber)||0, etag:String(p.etag||"") })).filter(p=>p.partNumber>=1&&p.etag).sort((a,b)=>a.partNumber-b.partNumber);
          if(!sorted.length) return ju({ ok:false, error:"bad parts" }, 400);
          await B.completeMultipartUpload(key, uploadId, sorted);
          return ju({ ok:true, key:key });
        }
        if(action === "direct"){
          const post = String(url.searchParams.get("post")||"");
          const idx = String(url.searchParams.get("i")||"0");
          const name = String(url.searchParams.get("name")||"file");
          const type = String(url.searchParams.get("type")||"");
          const size = parseInt(String(url.searchParams.get("size")||"0"), 10);
          if(!/^[A-Za-z0-9]{1,64}$/.test(post)) return ju({ ok:false, error:"bad post" }, 400);
          if(!/^\d{1,2}$/.test(idx) || (+idx) > 19) return ju({ ok:false, error:"bad index" }, 400);
          if(!/^(image\/(jpeg|png|webp|gif)|video\/[a-z0-9.+-]+)$/i.test(type)) return ju({ ok:false, error:"bad type (photos + videos only)" }, 400);
          if(!(size > 0) || size > 95*1024*1024) return ju({ ok:false, error:"bad size (direct max 95MB)" }, 400);
          const buf = await request.arrayBuffer();
          if(!buf || !buf.byteLength || buf.byteLength > 95*1024*1024) return ju({ ok:false, error:"bad file" }, 400);
          const safe = name.toLowerCase().replace(/[^a-z0-9._-]+/g,"-").slice(-60) || "file";
          const key = post+"/"+idx+"_"+Date.now().toString(36)+"_"+safe;
          await B.put(key, buf, { httpMetadata: { contentType: type.toLowerCase() } });
          return ju({ ok:true, key:key });
        }
        if(action === "chunk"){
          const fid = String(url.searchParams.get("fid")||"");
          const cn = parseInt(String(url.searchParams.get("cn")||"-1"), 10);
          const type = String(url.searchParams.get("type")||"");
          const size = parseInt(String(url.searchParams.get("size")||"0"), 10);
          if(!/^[A-Za-z0-9_]{1,80}$/.test(fid)) return ju({ ok:false, error:"bad fid" }, 400);
          if(!(cn >= 0) || cn > 15) return ju({ ok:false, error:"bad chunk" }, 400);
          if(!/^(image\/(jpeg|png|webp|gif)|video\/[a-z0-9.+-]+)$/i.test(type)) return ju({ ok:false, error:"bad type (photos + videos only)" }, 400);
          if(!(size > 0) || size > 500*1024*1024) return ju({ ok:false, error:"bad size (max 500MB)" }, 400);
          const buf = await request.arrayBuffer();
          if(!buf || !buf.byteLength || buf.byteLength > 90*1024*1024) return ju({ ok:false, error:"bad chunk size (max 90MB each)" }, 400);
          const key = fid+"/c"+cn;
          await B.put(key, buf, { httpMetadata: { contentType: type.toLowerCase() } });
          return ju({ ok:true, key:key, size:buf.byteLength });
        }
        if(action === "finish"){
          let body = null; try{ body = await request.json(); }catch(e){ return ju({ ok:false, error:"bad request" }, 400); }
          const fid = String((body&&body.fid)||"");
          const post = String((body&&body.post)||"");
          const name = String((body&&body.name)||"file");
          const type = String((body&&body.type)||"");
          const total = parseInt(String((body&&body.total)||"0"), 10);
          const chunks = Array.isArray(body&&body.chunks) ? body.chunks : [];
          if(!/^[A-Za-z0-9_]{1,80}$/.test(fid)) return ju({ ok:false, error:"bad fid" }, 400);
          if(!/^[A-Za-z0-9]{1,64}$/.test(post)) return ju({ ok:false, error:"bad post" }, 400);
          if(!/^(image\/(jpeg|png|webp|gif)|video\/[a-z0-9.+-]+)$/i.test(type)) return ju({ ok:false, error:"bad type" }, 400);
          if(!(total > 0) || total > 500*1024*1024) return ju({ ok:false, error:"bad total (max 500MB)" }, 400);
          if(!chunks.length || chunks.length > 16) return ju({ ok:false, error:"bad chunks" }, 400);
          const parts = [];
          let sum = 0;
          for(const c of chunks){
            const n = (c && (c.n === 0 || c.n)) ? (+c.n)|0 : -1;
            const s = (c && (c.size === 0 || c.size)) ? (+c.size)|0 : 0;
            if(n < 0 || n > 15 || !(s > 0) || s > 90*1024*1024) return ju({ ok:false, error:"bad chunk entry" }, 400);
            const key = fid+"/c"+n;
            let hd = null; try{ hd = await B.head(key); }catch(e){}
            if(!hd || hd.size !== s) return ju({ ok:false, error:"missing chunk "+n+" (re-upload)" }, 400);
            parts.push({ key:key, size:s }); sum += s;
          }
          if(sum !== total) return ju({ ok:false, error:"size mismatch (re-upload)" }, 400);
          const safe = name.toLowerCase().replace(/[^a-z0-9._-]+/g,"-").slice(-60) || "file";
          const mkey = fid+"/manifest.json";
          await B.put(mkey, JSON.stringify({ v:1, post:post, name:safe, type:type.toLowerCase(), total:total, parts:parts }), { httpMetadata: { contentType:"application/json" } });
          return ju({ ok:true, key:mkey });
        }
        if(action === "abortbig"){
          const fid = String(url.searchParams.get("fid")||"");
          if(!/^[A-Za-z0-9_]{1,80}$/.test(fid)) return ju({ ok:false, error:"bad fid" }, 400);
          let n = 0;
          try{
            const li = await B.list({ prefix: fid+"/" });
            const keys = (li.objects||[]).map(o=>o.key).filter(Boolean);
            if(keys.length){ await B.delete(keys); n = keys.length; }
          }catch(e){}
          return ju({ ok:true, deleted:n });
        }
        if(action === "abort"){
          let body = null; try{ body = await request.json(); }catch(e){}
          try{ if(body&&body.uploadId&&body.key) await B.abortMultipartUpload(String(body.key), String(body.uploadId)); }catch(e){}
          return ju({ ok:true });
        }
        return ju({ ok:false, error:"bad action" }, 400);
      }catch(e){ return ju({ ok:false, error:"upload relay failed: "+String((e&&e.message)||e).slice(0,200) }, 502); }
    }
    // Big-file stream: stitch chunked R2 objects (95MB..500MB, ?action=chunk+finish)
    // into ONE response. GET /club-stream?key=<fid>/manifest.json — Range
    // supported so video scrubbing works. Stored media URLs are RELATIVE
    // ("/club-stream?key=...") so they survive workers.dev subdomain changes.
    if (url.pathname === "/club-stream" && request.method === "GET") {
      const fail = (msg, code) => new Response(JSON.stringify({ ok:false, error: msg }), { status: code||502, headers: { "content-type":"application/json", "access-control-allow-origin":"*" } });
      try{
        const B = env && env.R2B;
        const mkey = String(url.searchParams.get("key")||"");
        if(!/^[A-Za-z0-9_]{1,80}\/manifest\.json$/.test(mkey)) return fail("bad key", 400);
        if(!B) return fail("no R2 binding", 501);
        let man = null;
        try{ const mo = await B.get(mkey); if(!mo) return fail("not found", 404); man = await mo.json(); }catch(e){ return fail("bad manifest", 502); }
        const dir = mkey.slice(0, mkey.length-14);
        const parts = Array.isArray(man&&man.parts) ? man.parts : [];
        const total = (+(man&&man.total))||0;
        const ctype = String((man&&man.type)||"application/octet-stream");
        if(!parts.length || parts.length > 16 || !(total > 0) || total > 500*1024*1024) return fail("bad manifest", 502);
        let sum = 0;
        for(const p of parts){
          if(!p || typeof p.key !== "string" || p.key.indexOf(dir+"/c") !== 0 || !(p.size > 0) || p.size > 90*1024*1024) return fail("bad manifest", 502);
          sum += p.size;
        }
        if(sum !== total) return fail("bad manifest", 502);
        const baseH = { "content-type": ctype, "accept-ranges": "bytes", "cache-control": "public, max-age=3600" };
        const pump = async (list, controller)=>{
          for(const it of list){
            const o = await B.get(it.key, { range: { offset: it.off, length: it.len } });
            if(!o || !o.body){ controller.error(new Error("missing part")); return; }
            const rd = o.body.getReader();
            for(;;){ const r = await rd.read(); if(r.done) break; controller.enqueue(r.value); }
          }
          controller.close();
        };
        const rg = String(request.headers.get("range")||"");
        if(!rg){
          const stream = new ReadableStream({ start(c){ pump(parts.map(p=>({ key:p.key, off:0, len:p.size })), c).catch(e=>{ try{ c.error(e); }catch(_){} }); } });
          const h = new Headers(baseH); h.set("content-length", String(total));
          return new Response(stream, { status:200, headers:h });
        }
        const m = rg.match(/bytes=(\d*)-(\d*)/);
        if(!m) return fail("bad range", 416);
        let a = m[1]==="" ? 0 : parseInt(m[1],10), b = m[2]==="" ? total-1 : parseInt(m[2],10);
        if(!(a >= 0) || !(b >= a) || a >= total){ const h = new Headers(baseH); h.set("content-range", "bytes */"+total); return new Response("range error", { status:416, headers:h }); }
        if(b >= total) b = total-1;
        const list = []; let pos = 0;
        for(const p of parts){
          const pe = pos + p.size - 1;
          if(pe >= a && pos <= b) list.push({ key:p.key, off:Math.max(0, a-pos), len:Math.min(pe, b)-Math.max(pos, a)+1 });
          pos = pe + 1;
        }
        const stream = new ReadableStream({ start(c){ pump(list, c).catch(e=>{ try{ c.error(e); }catch(_){} }); } });
        const h = new Headers(baseH);
        h.set("content-length", String(b-a+1));
        h.set("content-range", "bytes "+a+"-"+b+"/"+total);
        return new Response(stream, { status:206, headers:h });
      }catch(e){ return fail("stream failed: "+String((e&&e.message)||e).slice(0,160), 502); }
    }
    // R2 presigned upload URLs: GET /club-sign?post=&i=&name=&type=&size=
    // Owner-only (same reason as /club-upload): needs x-owner header.
    // Secrets (never in source): R2_ACCESS_KEY_ID + R2_SECRET_ACCESS_KEY
    // (+ R2_ENDPOINT / R2_BUCKET / R2_PUBLIC_URL) as Worker env vars.
    if (url.pathname === "/club-sign" && request.method === "GET") {
      const fail = (msg, code) => new Response(JSON.stringify({ ok:false, error: msg }), { status: code||400, headers: { "content-type":"application/json", "access-control-allow-origin":"*" } });
      const wantS = (env && env.CLUB_OWNER_TOKEN) || "";
      if(!wantS || String(request.headers.get("x-owner")||"") !== wantS) return fail("owner only (log in as owner)", 401);
      try{
        const R2E = String((env&&env.R2_ENDPOINT)||"").replace(/\/+$/,"");
        const host = R2E.replace(/^https?:\/\//i,"").split("/")[0];
        const bucket = String((env&&env.R2_BUCKET)||"");
        const akid = String((env&&env.R2_ACCESS_KEY_ID)||"");
        const secret = String((env&&env.R2_SECRET_ACCESS_KEY)||"");
        const pub = String((env&&env.R2_PUBLIC_URL)||"").replace(/\/+$/,"");
        if(!host || !bucket || !akid || !secret || !pub) return fail("R2 not configured (Worker env vars R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY / R2_ENDPOINT / R2_BUCKET / R2_PUBLIC_URL)", 500);
        const post = String(url.searchParams.get("post")||"");
        const idx = String(url.searchParams.get("i")||"");
        const name = String(url.searchParams.get("name")||"file");
        const type = String(url.searchParams.get("type")||"");
        const size = parseInt(String(url.searchParams.get("size")||"0"), 10);
        if(!/^[A-Za-z0-9]{1,64}$/.test(post)) return fail("bad post", 400);
        if(!/^\d{1,2}$/.test(idx) || (+idx) > 19) return fail("bad index", 400);
        if(!/^(image\/(jpeg|png|webp|gif)|video\/[a-z0-9.+-]+)$/i.test(type)) return fail("bad type (photos + videos only)", 400);
        if(!(size > 0) || size > 999*1024*1024) return fail("bad size (max 999MB)", 400);
        const safe = name.toLowerCase().replace(/[^a-z0-9._-]+/g,"-").slice(-60) || "file";
        const key = post+"/"+idx+"_"+Date.now().toString(36)+"_"+safe;
        const s = await r2PresignPut({ host:host, bucket:bucket, key:key, ctype:type.toLowerCase(), akid:akid, secret:secret, region:"auto", expires:600 });
        const encKey = key.split("/").map(r2enc).join("/");
        return new Response(JSON.stringify({ ok:true, putUrl:s.putUrl, publicUrl:pub+"/"+encKey, key:key }), { headers: { "content-type":"application/json", "access-control-allow-origin":"*" } });
      }catch(e){ return fail("sign failed", 500); }
    }
    // R2 self-test: GET /club-r2test?token= — the WORKER itself PUTs a tiny probe
    // object to its own bucket and reports R2's EXACT reply (HTTP status + XML
    // Code/Message), then deletes the probe. Owner-gated (CLUB_OWNER_TOKEN).
    // Why this exists: browser PUT failures are CORS-opaque ("Failed to fetch" hides
    // the real R2 error), so this is how we see it: SignatureDoesNotMatch = bad
    // R2_SECRET_ACCESS_KEY paste, InvalidAccessKeyId = bad ACCESS_KEY_ID,
    // NoSuchBucket = bad R2_BUCKET, AccessDenied = token lacks permission,
    // 200 = R2 side perfect (then the fault is browser/CORS, not credentials).
    if (url.pathname === "/club-r2test" && request.method === "GET") {
      // diag helper: lengths + key-ID head ONLY (the head is already public in every
      // presigned URL; lengths reveal pasted spaces/truncation without exposing values).
      const diagOf = (a, s) => ({ build:"r2test-v105", akidLen:String(a||"").length, akidHead:String(a||"").slice(0,6), secretLen:String(s||"").length });
      const fail = (msg, code, diag) => new Response(JSON.stringify(Object.assign({ ok:false, error: msg }, diag?{diag:diag}:{})), { status: code||400, headers: { "content-type":"application/json", "access-control-allow-origin":"*" } });
      try{
        const want = (env && env.CLUB_OWNER_TOKEN) || "";
        if(!want || String(url.searchParams.get("token")||"") !== want) return fail("wrong owner code", 401);
        const R2E = String((env&&env.R2_ENDPOINT)||"").replace(/\/+$/,"");
        const host = R2E.replace(/^https?:\/\//i,"").split("/")[0];
        const bucket = String((env&&env.R2_BUCKET)||"");
        const akid = String((env&&env.R2_ACCESS_KEY_ID)||"");
        const secret = String((env&&env.R2_SECRET_ACCESS_KEY)||"");
        const diag = diagOf(akid, secret);
        // Binding self-test FIRST: proves end-to-end with ZERO secrets.
        if(env && env.R2B){
          try{
            const tk = "_diag/r2test.txt";
            await env.R2B.put(tk, "r2-ok", { httpMetadata:{ contentType:"text/plain" } });
            let txt = "";
            try{ const got = await env.R2B.get(tk); txt = got ? await got.text() : ""; }catch(e){}
            try{ await env.R2B.delete(tk); }catch(e){}
            if(txt === "r2-ok") return new Response(JSON.stringify({ ok:true, putStatus:200, r2code:"OK", r2message:"binding round-trip", cleaned:true, via:"binding", diag:diag }), { headers: { "content-type":"application/json", "access-control-allow-origin":"*" } });
            return fail("binding round-trip mismatch", 502, diag);
          }catch(e){ return fail("binding error: "+String((e&&e.message)||e).slice(0,160), 502, diag); }
        }
        if(!host || !bucket || !akid || !secret) return fail("R2 not configured (Worker env vars R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY / R2_ENDPOINT / R2_BUCKET)", 500, diag);
        const key = "_diag/r2test.txt";
        const s = await r2PresignPut({ host:host, bucket:bucket, key:key, ctype:"text/plain", akid:akid, secret:secret, region:"auto", expires:60 });
        let putStatus = 0, putCode = "", putMsg = "";
        try{
          const pr = await fetch(s.putUrl, { method:"PUT", headers:{ "Content-Type":"text/plain" }, body:"r2-ok", signal: AbortSignal.timeout(25000) });
          putStatus = pr.status;
          const xt = await pr.text();
          const cm = xt.match(/<Code>([^<]*)<\/Code>/), mm = xt.match(/<Message>([^<]*)<\/Message>/);
          putCode = cm ? cm[1] : (pr.ok ? "OK" : "HTTP-"+pr.status);
          putMsg = (mm ? mm[1] : xt.slice(0,200)) || "";
        }catch(e){ return fail("worker PUT failed: "+((e&&e.name)||"fetch-error")+" "+String((e&&e.message)||e).slice(0,160), 502, diag); }
        let cleaned = false;
        try{
          const d = await r2AuthDelete({ host:host, bucket:bucket, key:key, akid:akid, secret:secret, region:"auto" });
          const dr = await fetch(d.url, { method:"DELETE", headers:d.headers, signal: AbortSignal.timeout(25000) });
          try{ await dr.arrayBuffer(); }catch(e){}
          cleaned = dr.ok || dr.status === 404;
        }catch(e){}
        return new Response(JSON.stringify({ ok: putStatus === 200, putStatus: putStatus, r2code: putCode, r2message: putMsg, cleaned: cleaned, diag: diag }), { headers: { "content-type":"application/json", "access-control-allow-origin":"*" } });
      }catch(e){ return fail("self-test failed", 500); }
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
      // R2 wipe: deletes stored R2 objects (S3 DELETE) for absolute media urls.
      // Returns count deleted (0 when R2 env vars are missing — row is still deleted).
      const r2Wipe = async (urls)=>{
        try{
          let wiped = 0;
          // Relative /club-stream manifest URLs (95MB..500MB big files):
          // resolve the manifest via binding, delete parts + manifest.
          try{
            if(env && env.R2B){
              const sk = [];
              for(const u of (urls||[])){
                const s = String(u||"");
                const ki = s.indexOf("key=");
                if(s.indexOf("/club-stream") !== 0 || ki < 0) continue;
                let mk = "";
                try{ mk = decodeURIComponent(s.slice(ki+4).split("&")[0]); }catch(e){ continue; }
                if(!/^[A-Za-z0-9_]{1,80}\/manifest\.json$/.test(mk)) continue;
                try{
                  const mo = await env.R2B.get(mk);
                  const man = mo ? await mo.json().catch(()=>null) : null;
                  const dir = mk.slice(0, mk.length-14);
                  const ps = (man && Array.isArray(man.parts)) ? man.parts : [];
                  for(const p of ps){ if(p && typeof p.key === "string" && p.key.indexOf(dir+"/c") === 0) sk.push(p.key); }
                  sk.push(mk);
                }catch(e){}
              }
              if(sk.length){ try{ await env.R2B.delete(sk.slice(0,64)); wiped += sk.length; }catch(e){} }
            }
          }catch(e){}
          const RPUB = String((env&&env.R2_PUBLIC_URL)||"").replace(/\/+$/,"");
          if(!RPUB) return wiped;
          const keys = (urls||[]).map(u=>String(u||"")).filter(u=>u.indexOf(RPUB+"/")===0).map(u=>u.slice(RPUB.length+1)).filter(Boolean).slice(0,20);
          if(!keys.length) return wiped;
          // Binding first: no secrets needed at all.
          if(env && env.R2B){ try{ await env.R2B.delete(keys); return wiped+keys.length; }catch(e){} }
          const R2E = String((env&&env.R2_ENDPOINT)||"").replace(/\/+$/,"");
          const host = R2E.replace(/^https?:\/\//i,"").split("/")[0];
          const bucket = String((env&&env.R2_BUCKET)||"");
          const akid = String((env&&env.R2_ACCESS_KEY_ID)||"");
          const secret = String((env&&env.R2_SECRET_ACCESS_KEY)||"");
          if(!host || !bucket || !akid || !secret) return wiped;
          try{ wiped += await r2DeleteR2Keys({ host:host, bucket:bucket, keys:keys, akid:akid, secret:secret, region:"auto" }); }catch(e){}
          return wiped;
        }catch(e){ return 0; }
      };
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
          const r2nAim = await r2Wipe([u]);
          const dr = await fetch(SURL+"/rest/v1/aim_vids?id=eq."+encodeURIComponent(id), { method:"DELETE", headers: sh });
          if(!dr.ok) return deny("row delete failed ("+dr.status+")", 502);
          return done({ files: 1, r2: r2nAim });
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
        const allU = (Array.isArray(media)?media:[]).map(m=>String((m&&m.url)||"")).filter(Boolean);
        const prefixes = allU.filter(u=>u.startsWith(pref)).map(u=>u.slice(pref.length)).filter(Boolean).slice(0,20);
        const r2nClub = await r2Wipe(allU);
        if(prefixes.length){
          await fetch(SURL+"/storage/v1/object/club-media", { method:"DELETE", headers: sh, body: JSON.stringify({ prefixes: prefixes }) });
        }
        const dr = await fetch(SURL+"/rest/v1/club_posts?id=eq."+encodeURIComponent(id), { method:"DELETE", headers: sh });
        if(!dr.ok) return deny("row delete failed ("+dr.status+")", 502);
        return done({ files: prefixes.length, r2: r2nClub });
      }catch(e){ return deny("delete failed", 502); }
    }
    // Owner-only migration helper: PATCH one club_posts row's media JSON so
    // old Supabase-hosted files point at their new R2 homes. Used by the Owner
    // page "Move old files to R2" tool (which downloads each Supabase file and
    // re-uploads it through the binding, then calls here per post).
    // Only R2/stream URLs are accepted as replacements — never other hosts.
    // Secrets (never in source): CLUB_OWNER_TOKEN + SUPABASE_SERVICE_KEY (+ SUPABASE_URL).
    if (url.pathname === "/club-migrate" && request.method === "POST") {
      const deny = (msg, status) => new Response(JSON.stringify({ ok:false, error: msg }), { status: status||400, headers: { "content-type":"application/json", "access-control-allow-origin":"*" } });
      const done = (obj) => new Response(JSON.stringify(Object.assign({ ok:true }, obj||{})), { headers: { "content-type":"application/json", "access-control-allow-origin":"*" } });
      let body = null;
      try{ body = await request.json(); }catch(e){ return deny("bad request", 400); }
      const want = (env && env.CLUB_OWNER_TOKEN) || "";
      if(!want || String((body&&body.token)||"") !== want) return deny("wrong owner code", 401);
      const id = String((body&&body.id)||"");
      if(!/^[A-Za-z0-9]{1,64}$/.test(id)) return deny("bad id", 400);
      const media = Array.isArray(body&&body.media) ? body.media : null;
      if(!media || !media.length || media.length > 20) return deny("bad media", 400);
      const RPUB = String((env&&env.R2_PUBLIC_URL)||"").replace(/\/+$/,"");
      if(!RPUB) return deny("server missing R2_PUBLIC_URL", 500);
      const clean = [];
      for(const m of media){
        const nm = String((m&&m.name)||"file").slice(0,80);
        const tp = String((m&&m.type)||"");
        const sz = (+((m&&m.size)||0))|0;
        const u = String((m&&m.url)||"");
        if(!/^(image\/(jpeg|png|webp|gif)|video\/[a-z0-9.+-]+)$/i.test(tp)) return deny("bad type", 400);
        if(!(sz >= 0) || sz > 500*1024*1024) return deny("bad size", 400);
        const okR2 = u.indexOf(RPUB+"/") === 0;
        const okStream = /^\/club-stream\?key=[A-Za-z0-9_]{1,80}%2Fmanifest\.json$/.test(u) || /^\/club-stream\?key=[A-Za-z0-9_]{1,80}\/manifest\.json$/.test(u);
        if(!okR2 && !okStream) return deny("bad url (R2/stream only)", 400);
        clean.push({ name:nm, type:tp, size:sz, url:u });
      }
      const SURL = String((env&&env.SUPABASE_URL)||"").replace(/\/+$/,"");
      const SKEY = String((env&&env.SUPABASE_SERVICE_KEY)||"");
      if(!SURL || !SKEY) return deny("server not configured (SUPABASE_URL / SUPABASE_SERVICE_KEY)", 500);
      try{
        const pr = await fetch(SURL+"/rest/v1/club_posts?select=id&id=eq."+encodeURIComponent(id),
          { headers: { "apikey": SKEY, "Authorization": "Bearer "+SKEY } });
        if(!pr.ok) return deny("post lookup failed ("+pr.status+")", 502);
        const rows = await pr.json();
        if(!rows || !rows[0]) return deny("post not found", 404);
        const ur = await fetch(SURL+"/rest/v1/club_posts?id=eq."+encodeURIComponent(id), {
          method: "PATCH",
          headers: { "apikey": SKEY, "Authorization": "Bearer "+SKEY, "Content-Type": "application/json", "Prefer": "return=minimal" },
          body: JSON.stringify({ media: clean }) });
        if(!ur.ok) return deny("row update failed ("+ur.status+")", 502);
        return done({ updated: 1, files: clean.length });
      }catch(e){ return deny("migrate failed", 502); }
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
            "<title>ESMIRINGMAX - Free Movies, Shows &amp; Vertical Shorts HD</title>" +
            '<meta name="description" content="Manood ng FREE Vivamax Movies, Pinoy Shows at 9:16 Vertical Shorts HD. No subscription, watch anywhere.">' +
            '<meta property="og:type" content="website">' +
            '<meta property="og:site_name" content="ESMIRINGMAX">' +
            '<meta property="og:title" content="ESMIRINGMAX - Free Movies, Shows &amp; Vertical Shorts HD">' +
            '<meta property="og:description" content="Manood ng FREE Vivamax Movies, Pinoy Shows at 9:16 Vertical Shorts HD. No subscription, watch anywhere.">' +
            '<meta property="og:image" content="https://user.uploads.dev/file/ae25156733e69e20668e0a62a89b8c16.png">' +
            '<meta property="og:image:width" content="1086">' +
            '<meta property="og:image:height" content="1448">' +
            '<meta property="og:image:alt" content="ESMIRINGMAX - Free Movies">' +
            '<meta name="twitter:card" content="summary_large_image">' +
            '<meta name="twitter:title" content="ESMIRINGMAX - Free Movies, Shows &amp; Vertical Shorts HD">' +
            '<meta name="twitter:description" content="Manood ng FREE Vivamax Movies, Pinoy Shows at 9:16 Vertical Shorts HD.">' +
            '<meta name="twitter:image" content="https://user.uploads.dev/file/ae25156733e69e20668e0a62a89b8c16.png">' +
            "</head><body>\n" + txt + "\n</body></html>";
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
// Named export for offline unit tests only (ignored by the Worker runtime).
export const __r2test = { r2PresignPut: r2PresignPut, r2AuthDelete: r2AuthDelete, r2DeleteR2Keys: r2DeleteR2Keys, r2enc: r2enc, r2sha256hex: r2sha256hex, r2SignKey: r2SignKey, r2hmac: r2hmac, r2hex: r2hex };
