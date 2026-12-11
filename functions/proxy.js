// Cloudflare Pages Function: GET /proxy?url=... -> proxies server-side (CORS/DNS-block bypass)
// Allowed: bibamax.ph pages + movy catalog/images + movy api + krx18 catalog + sarapbby catalog/api (same list as worker.js)
const PROXY_OK = ["https://bibamax.ph/", "https://db.wecollege.net/", "https://api.wecollege.net/", "https://image.tmdb.org/", "https://krx18.com/", "https://moviesnipipay.me/", "https://sarapbby.com/", "https://api.ytbvideoly.com/", "https://movieshdhub.com/"];
export async function onRequest(context) {
  const reqUrl = new URL(context.request.url);
  const target = reqUrl.searchParams.get("url") || "";
  if (!PROXY_OK.some(p => target.startsWith(p))) {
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
    const ct = r.headers.get("content-type") || "text/html; charset=utf-8";
    return new Response(body, {
      status: r.status,
      headers: {
        "content-type": ct,
        "cache-control": target.includes("/seed?") ? "no-store" : "public, max-age=120",
        "access-control-allow-origin": "*"
      }
    });
  } catch (e) {
    return new Response("proxy fail", { status: 502 });
  }
}
