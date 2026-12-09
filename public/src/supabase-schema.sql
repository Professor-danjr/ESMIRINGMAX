-- ESMIRINGMAX PinayClub18+ — Supabase schema (run once in Supabase Dashboard > SQL Editor).
-- 1) Create a project at https://supabase.com, open SQL Editor, paste this whole file, Run.
-- 2) Copy Project URL + anon public key into src/stack-config.js (SUPABASE_URL / SUPABASE_ANON_KEY).
-- 3) Re-deploy. Uploads then go to the shared board instead of staying on one device.
-- Free-tier note: ~1GB storage total. Big videos eat that fast — consider lowering the
-- 150MB cap in club.js or upgrading if the board gets busy.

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
-- phone videos with HTTP 400. Raise it to match the app's 150MB video cap
-- (or set it in Dashboard > Storage > club-media > Settings > file size limit).
update storage.buckets set file_size_limit = 157286400 where id = 'club-media';

-- visitor log (owner-only reads: NO select policy, so anon can INSERT a visit
-- row but never list them; read them in Dashboard > Table Editor > club_visits)create table if not exists public.club_visits (
  id bigint generated always as identity primary key,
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
