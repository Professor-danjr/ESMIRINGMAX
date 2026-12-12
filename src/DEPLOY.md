# ESMIRINGMAX — Stack Deploy Guide

Core stack: Perchance Editor, GitHub, Cloudflare, Supabase, LiveKit Cloud, MGit, WebAuthn.

## 1. Perchance Editor (code/preview/test)
- Edit here. Live preview updates on save.
- Files that ship: index.html, main.pjs, src/ (src/bx-base.css, src/app.js, src/backend.js, src/stack-config.js).
- scratch/ never ships. Keep secrets out of src/ (only public anon keys).

## 2. GitHub (source + version control)
1. Create repo, e.g. esmiringmax.
2. Push this project: index.html, main.pjs, src/, functions/, worker.js, wrangler.toml, public/.
3. Suggested .gitignore: scratch/, *.log.
4. Mobile updates: use MGit app — clone repo, edit src/stack-config.js or src/app.js on phone, commit + push.

## 3. Cloudflare (hosting + auto deploy)
Option A — Cloudflare Pages (recommended):
1. Cloudflare Dashboard > Pages > Connect GitHub repo.
2. Build command (Workers static assets): mkdir -p public && cp index.html public/index.html && rm -rf public/src && cp -r src public/src && cp README.md public/README.md || true. Output directory: / (wrangler handles assets via wrangler.toml). Deploy command: npx wrangler deploy.
3. Every git push auto-deploys. Custom domain in Pages > Custom domains.
4. Correct spelling: Cloudflare (not Cloudfare).

Option B — Perchance hosting:
- Keep editing here; Save publishes to perchance.org/mwdxqzcdtb.

## 4. Supabase (DB + auth + realtime + functions)
1. Create project at supabase.com.
2. SQL editor > run src/supabase-schema.sql (profiles, watch_history, ratings + RLS).
3. Auth > enable Email provider (and OAuth if needed).
4. Copy Project URL + anon key into src/stack-config.js SUPABASE_URL / SUPABASE_ANON_KEY.
5. Realtime: Database > Replication > enable watch_history + ratings (client already subscribes to own history).
6. Functions (optional): Edge Functions for LiveKit token minting — POST {room, identity} -> {token} using LiveKit server SDK, then set that URL as LIVEKIT_TOKEN_ENDPOINT.

## 5. LiveKit Cloud (live audio/video)
1. Create project at cloud.livekit.io, copy wss:// URL.
2. Deploy token server (Supabase Edge Function or Cloudflare Worker) that mints tokens.
3. Set LIVEKIT_URL + LIVEKIT_TOKEN_ENDPOINT in src/stack-config.js.
4. In app: open Account > enter room name > Join watch party. Mic toggle + remote audio/video appear automatically.

## 6. MGit (mobile GitHub)
1. Install MGit (Android) / working copy (iOS equivalent).
2. Clone GitHub repo, pull before editing, push after.
3. Only edit src/* + index.html + main.pjs on mobile; test in Perchance preview after push.

## 7. WebAuthn (biometrics)
- Native, no server needed for device unlock. Account > Fingerprint setup / unlock uses navigator.credentials (FaceID / fingerprint / PIN).
- Requires HTTPS + localhost (Cloudflare Pages and Perchance preview both qualify).
- For cloud-bound passkeys, add server-side verification later; current mode is device-local gate.

## Keys checklist (src/stack-config.js only)
- GITHUB_REPO, CLOUDFLARE_PAGES_URL (docs only)
- SUPABASE_URL, SUPABASE_ANON_KEY (public anon only, never service_role)
- R2_PUBLIC_URL (public r2.dev base, safe in source — new Club uploads go here)
- LIVEKIT_URL, LIVEKIT_TOKEN_ENDPOINT

## 8. Cloudflare Worker env vars (Dashboard > Workers > worker > Settings > Variables and Secrets — NEVER in source/chat)
- CLUB_OWNER_TOKEN (owner delete code), SUPABASE_URL, SUPABASE_SERVICE_KEY (server-side delete)
- R2 setup (one time, no secrets): Worker Settings > Bindings > Add > R2 Bucket > variable name R2B > select esmiringmax-media (also declared in wrangler.toml so repo deploys keep it). Client auto-uses it. Keep ONE public text var R2_PUBLIC_URL (needed so deletes can map old absolute URLs to keys). The old R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY / R2_ENDPOINT / R2_BUCKET vars are legacy fallback only (presigned PUT path).
- R2 uploads v109+: one-shot direct PUT (?action=direct, <=95MB, most uploads).
- Owner-only uploads (quota/cost control): the Upload page hides its form until the owner code is entered, and the Worker rejects every /club-upload + /club-sign call without the x-owner header (401 "owner only"). Delete + migrate + R2 self-test were already owner-gated. Only the owner can spend R2/Supabase quota now.
- R2 big files v110+: 95MB..500MB videos are sliced into 80MB chunks
  (?action=chunk, one R2 object per chunk), sealed with a manifest
  (?action=finish), and played back through GET /club-stream (Range
  supported for scrubbing). Stored media URLs are RELATIVE
  ("/club-stream?key=...") so they survive workers.dev subdomain moves.
  Cancel wipes already-sent chunks (?action=abortbig); Owner delete
  resolves the manifest and wipes parts + manifest via binding.
- R2 self-test: on the phone open PinayClub18+ > owner > "Test R2 connection" — the Worker PUTs a tiny probe to the bucket and shows R2's EXACT error (SignatureDoesNotMatch = bad secret paste, InvalidAccessKeyId = bad key id, NoSuchBucket = bad bucket, 200 = credentials fine so the fault is browser/CORS).
