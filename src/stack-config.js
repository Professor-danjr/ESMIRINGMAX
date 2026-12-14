/* ESMIRINGMAX stack config — dev edits this one file. End users see nothing here. */
window.ESM_BUILD = "V1-ESMI2026 \u2022 v125";
window.ESM_STACK = {
  APP_NAME: "ESMIRINGMAX",
  GITHUB_REPO: "",               // e.g. "user/esmiringmax"
  CLOUDFLARE_PAGES_URL: "",      // e.g. "https://esmiringmax.pages.dev"
  SUPABASE_URL: "https://jxxdahpknyspyteusavx.supabase.co",              // e.g. "https://xyz.supabase.co"
  SUPABASE_ANON_KEY: "sb_publishable_bFDWr0mJK39Mcoz8wR9QHw_GTcVgVcM",         // public anon key (never service key)
  R2_PUBLIC_URL: "https://pub-80e7ea55d46e45169a39f3b4fae4f304.r2.dev", // R2 public base for new Club uploads (empty = Supabase storage)
  LIVEKIT_URL: "",               // e.g. "wss://your-project.livekit.cloud"
  LIVEKIT_TOKEN_ENDPOINT: "",    // your token server, POST {room, identity} -> {token}
  SITE_LAUNCH: "2026-01-01T00:00:00+08:00", // site runtime start (Asia/Manila). Edit to your real launch date.
  SINE_URL: "/sine/",  // partner site for the SineCenter gate card: internal "/path" or full https URL. Empty = card hidden.
  ADS: {
    // Paste any ad-network code snippets here (AdSense, Adsterra, Monetag...).
    // Empty = that slot stays hidden. Backticks below let you paste code as-is.
    top: `<script>
  atOptions = {
    'key' : 'd13ac40d367b167a7836183ebf9dc55a',
    'format' : 'iframe',
    'height' : 50,
    'width' : 320,
    'params' : {}
  };
</script>
<script data-cfasync="false" src="https://carwheelcn.com/22/d13ac40d367b167a7836183ebf9dc55a"></script>`,       // banner under header, all pages (e.g. 320x100 responsive)
    bottom: `<script>
  atOptions = {
    'key' : '9c744f9ffff458834cefc479613de3a7',
    'format' : 'iframe',
    'height' : 50,
    'width' : 320,
    'params' : {}
  };
</script>
<script data-cfasync="false" src="https://bancadeltempoidea.org/22/9c744f9ffff458834cefc479613de3a7"></script>`,    // banner at bottom of landing page (own Adsterra unit, separate key from top)
    player: `<script>
  atOptions = {
    'key' : '8918351f54ac007c4cbd0300ba5a5039',
    'format' : 'iframe',
    'height' : 250,
    'width' : 300,
    'params' : {}
  };
</script>
<script data-cfasync="false" src="https://carwheelcn.com/22/8918351f54ac007c4cbd0300ba5a5039"></script>`,    // under the video player, watch pages
    sticky: ``     // sticky bottom banner above bottom nav, all pages
  }
};
