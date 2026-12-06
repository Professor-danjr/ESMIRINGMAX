# ESMIRINGMAX — Movies, Shows & Vertical Shorts HD

Video browser with HD player (HLS/MP4 + backup servers), Continue Watching, search, and ocean/ember/light themes.

## Stack
- Perchance Editor — code, preview, test
- GitHub — source + version control (MGit for mobile edits)
- Cloudflare — Pages hosting + auto deploy from GitHub
- Supabase — database, auth, realtime, functions (optional; app works offline without keys)
- LiveKit Cloud — watch-party audio/video (optional)
- WebAuthn — fingerprint / FaceID unlock (built-in, no server needed)

Setup: edit src/stack-config.js, run src/supabase-schema.sql in Supabase, follow src/DEPLOY.md.

## Sections
- Home: Movies grid, Shows rail, Shorts 9:16 rail, Scenes, Cast
- Listing pages: /movies/, /shows/, /shorts/, /scenes/, /cast/, /release/YYYY/, /genre/xxx/
- Watch pages with HLS + MP4 + iframe fallbacks, resume, Up-Next, continue-watching, search via /api/search-suggest?q=

## Files
- index.html — shell, header, bottom nav, view root
- src/bx-base.css — theme CSS
- src/app.js — router, theater player (hls.js CDN), search, themes, continue-watching
- src/backend.js — account modal, Supabase sync, WebAuthn, LiveKit party
- src/stack-config.js — keys/endpoints (dev only)
- src/supabase-schema.sql — tables + RLS
- src/DEPLOY.md — GitHub/Cloudflare/Supabase/LiveKit/MGit/WebAuthn guide
- main.pjs — $meta + superFetch import

## Notes
- Videos stream from HLS/MP4/iframe URLs — nothing stored in src/.
- If a server stalls, the player falls back HLS -> MP4 -> iframe. Use Server buttons to switch.
- Without Supabase keys the app runs fully offline with localStorage.
