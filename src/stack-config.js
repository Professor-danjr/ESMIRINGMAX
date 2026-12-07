/* ESMIRINGMAX stack config — dev edits this one file. End users see nothing here. */
window.ESM_STACK = {
  APP_NAME: "ESMIRINGMAX",
  GITHUB_REPO: "",               // e.g. "user/esmiringmax"
  CLOUDFLARE_PAGES_URL: "",      // e.g. "https://esmiringmax.pages.dev"
  SUPABASE_URL: "",              // e.g. "https://xyz.supabase.co"
  SUPABASE_ANON_KEY: "",         // public anon key (never service key)
  LIVEKIT_URL: "",               // e.g. "wss://your-project.livekit.cloud"
  LIVEKIT_TOKEN_ENDPOINT: "",    // your token server, POST {room, identity} -> {token}
  ADS: {
    // Paste any ad-network code snippets here (AdSense, Adsterra, Monetag...).
    // Empty = that slot stays hidden. Backticks below let you paste code as-is.
    top: ``,       // banner under header, all pages (e.g. 320x100 responsive)
    player: ``,    // under the video player, watch pages
    sticky: ``     // sticky bottom banner above bottom nav, all pages
  }
};
