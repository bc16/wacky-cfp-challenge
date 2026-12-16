create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.brackets (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  picks jsonb not null default '{}'::jsonb,
  tiebreaker integer check (tiebreaker is null or tiebreaker between 0 and 200),
  updated_at timestamptz
);

create table if not exists public.results (
  game_id text primary key,
  winner_team_id text not null,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.brackets enable row level security;
alter table public.results enable row level security;

drop policy if exists "profiles are readable" on public.profiles;
create policy "profiles are readable" on public.profiles for select using (true);

drop policy if exists "users manage own profile" on public.profiles;
create policy "users manage own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "brackets are readable" on public.brackets;
create policy "brackets are readable" on public.brackets for select using (true);

drop policy if exists "users manage own bracket before lock" on public.brackets;
create policy "users manage own bracket before lock" on public.brackets
  for all
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and now() < timestamptz '2026-12-19 01:00:00+00'
  );

drop policy if exists "results are readable" on public.results;
create policy "results are readable" on public.results for select using (true);

drop policy if exists "admin manages results" on public.results;
create policy "admin manages results" on public.results
  for all
  using (lower(coalesce(auth.jwt() ->> 'email', '')) = 'brad.cornett@fenixlogic.com')
  with check (lower(coalesce(auth.jwt() ->> 'email', '')) = 'brad.cornett@fenixlogic.com');
