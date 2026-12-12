-- ESMIRINGMAX PinayClub18+ — Supabase schema (run once in Supabase Dashboard > SQL Editor).
-- 1) Create a project at https://supabase.com, open SQL Editor, paste this whole file, Run.
-- 2) Copy Project URL + anon public key into src/stack-config.js (SUPABASE_URL / SUPABASE_ANON_KEY).
-- 3) Re-deploy. Uploads then go to the shared board instead of staying on one device.
-- Free-tier note: ~1GB storage total. A single 999MB video nearly fills it —
-- uploading two will fail on quota, so upgrade the project if the board gets busy.
-- Caps: club.js allows 500MB videos via R2 binding (CB_MAXVID_R2); legacy
-- Supabase-bucket path stays 150MB, so keep file_size_limit at 157286400.

-- posts table
create table if not exists public.club_posts (
  id text primary key,
  title text not null default 'Untitled',
  created_at timestamptz not null default now(),
  media jsonb not null default '[]'
);

alter table public.club_posts enable row level security;

drop policy if exists "club public read" on public.club_posts;
create policy "club public read" on public.club_posts
  for select using (true);

drop policy if exists "club anon insert" on public.club_posts;
create policy "club anon insert" on public.club_posts
  for insert with check (true);

-- public media bucket
insert into storage.buckets (id, name, public)
values ('club-media', 'club-media', true)
on conflict (id) do update set public = true;

drop policy if exists "club media public read" on storage.objects;
create policy "club media public read" on storage.objects
  for select using (bucket_id = 'club-media');

drop policy if exists "club media anon upload" on storage.objects;
create policy "club media anon upload" on storage.objects
  for insert with check (bucket_id = 'club-media');

-- IMPORTANT: new buckets default to a SMALL per-file size limit, which rejects
-- phone videos with HTTP 400. Raise it to match the app's 999MB video cap
-- (or set it in Dashboard > Storage > club-media > Settings > file size limit).
-- Re-run this line after pulling this update — the old 150MB limit stays live
-- in Supabase until you do.
update storage.buckets set file_size_limit = 1047527424 where id = 'club-media';

-- Owner-only delete (shared board): NO SQL needed — deletes run through the
-- Worker endpoint POST /club-delete (see worker.js), which uses the
-- SUPABASE_SERVICE_KEY and checks CLUB_OWNER_TOKEN. Both are Worker env
-- secrets (Cloudflare Dashboard > Workers > esmiringmax > Settings > Variables),
-- never in the source. Anon users have NO delete policy, so nobody can wipe
-- posts from the browser console — only the Worker secret can.
-- Setup: add 3 variables — SUPABASE_URL (text, same Project URL as the app),
-- SUPABASE_SERVICE_KEY (secret, Supabase Dashboard > Project Settings > API >
-- service_role key), CLUB_OWNER_TOKEN (secret, invent any long random string).
-- Then on your phone open #/club/owner once and type the token to unlock Delete.

-- visitor log (owner-only reads: NO select policy, so anon can INSERT a visit
-- row but never list them; read them in Dashboard > Table Editor > club_visits)
create table if not exists public.club_visits (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  page text not null default '/',
  device text not null default '',
  dtype text not null default '',
  screen text not null default '',
  ref text not null default ''
);

alter table public.club_visits enable row level security;

drop policy if exists "visits anon insert" on public.club_visits;
create policy "visits anon insert" on public.club_visits
  for insert with check (true);

-- hidden in-app owner list (#/owner/): allow reads through the anon key.
-- NOTE: the anon key ships inside the app, so anyone who guesses the unlisted
-- address could view these coarse stats (device/page/time, no names).
-- For strictly-private reading, keep using the Dashboard (no policy needed).
drop policy if exists "visits public read" on public.club_visits;
create policy "visits public read" on public.club_visits
  for select using (true);

-- AI Movie 18+ TikTok feed (Supabase-hosted, owner-uploaded, zero third-party embeds)
-- RUN THIS in SQL Editor, then upload videos in-app: AI Movie 18+ > + Upload (owner code).
create table if not exists public.aim_vids (
  id text primary key,
  title text not null default 'Untitled',
  url text not null,
  created_at timestamptz not null default now()
);
alter table public.aim_vids enable row level security;
drop policy if exists "aim public read" on public.aim_vids;
create policy "aim public read" on public.aim_vids
  for select using (true);
drop policy if exists "aim anon insert" on public.aim_vids;
create policy "aim anon insert" on public.aim_vids
  for insert with check (true);
-- storage: reuse the club-media bucket (its anon-upload policy is bucket-wide,
-- no path restriction) — AIM files live under the aim/ prefix. No new bucket.
-- Owner delete: POST /club-delete {token, scope:"aim", id} (worker.js).

-- Global Chat (landing bottom bar > #/chat/): max 12 shared messages.
-- Trim rule: rows > 12 -> oldest auto-deleted, newest 4 stay.
-- NO worker needed: anon may INSERT + SELECT; trimming runs inside the
-- SECURITY DEFINER function trim_chat() (bypasses RLS, callable by anon).
-- The app calls it after every send + on chat open. RUN THIS in SQL Editor.
create table if not exists public.global_chat (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  name text not null default 'Guest' check (char_length(name) between 1 and 20),
  msg text not null default '' check (char_length(msg) between 1 and 200)
);
alter table public.global_chat enable row level security;
drop policy if exists "chat public read" on public.global_chat;
create policy "chat public read" on public.global_chat
  for select to anon using (true);
drop policy if exists "chat anon insert" on public.global_chat;
create policy "chat anon insert" on public.global_chat
  for insert to anon with check (char_length(name) between 1 and 20 and char_length(msg) between 1 and 200);
create or replace function public.trim_chat() returns void
  language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.global_chat) > 12 then
    delete from public.global_chat
    where id not in (select id from public.global_chat order by created_at desc, id desc limit 4);
  end if;
end; $$;
grant execute on function public.trim_chat() to anon;
