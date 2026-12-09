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
