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
    top: `<script>(function(s){s.dataset.zone='12441458',s.src='https://nap5k.com/tag.min.js'})([document.documentElement, document.body].filter(Boolean).pop().appendChild(document.createElement('script')))</script>`,       // banner under header, all pages (e.g. 320x100 responsive)
    player: `<script>(function(s){s.dataset.zone='12441506',s.src='https://nap5k.com/tag.min.js'})([document.documentElement, document.body].filter(Boolean).pop().appendChild(document.createElement('script')))</script>`,    // under the video player, watch pages
    sticky: ``     // sticky bottom banner above bottom nav, all pages
  }
};
