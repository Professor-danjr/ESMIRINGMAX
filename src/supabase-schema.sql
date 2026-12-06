-- ESMIRINGMAX Supabase schema (run in Supabase SQL editor)
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text,
  created_at timestamptz default now()
);
create table if not exists watch_history (
  user_id uuid references auth.users(id) on delete cascade,
  url text not null,
  title text,
  poster text,
  position_sec int default 0,
  duration_sec int default 0,
  updated_at timestamptz default now(),
  primary key (user_id, url)
);
create table if not exists ratings (
  user_id uuid references auth.users(id) on delete cascade,
  url text not null,
  stars int check (stars between 1 and 5),
  updated_at timestamptz default now(),
  primary key (user_id, url)
);
alter table profiles enable row level security;
alter table watch_history enable row level security;
alter table ratings enable row level security;
drop policy if exists "own profile" on profiles;
create policy "own profile" on profiles for all using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists "own history" on watch_history;
create policy "own history" on watch_history for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "own ratings" on ratings;
create policy "own ratings" on ratings for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
