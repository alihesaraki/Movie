-- Run once in Supabase > SQL Editor (safe to run again).

-- Table: one row per title, private to each user.
create table if not exists public.items (
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id         text not null,                                  -- app id, e.g. "m123" or "imdb-tt0000001"
  type       text not null check (type in ('movie','show')),
  title      text not null,
  year       int,
  tmdb       int,
  imdb       text,                                           -- IMDb id, e.g. tt1375666
  poster     text,                                           -- poster URL, or 'none' if not found
  created_at timestamptz default now(),
  primary key (user_id, id)
);

-- Watch progress for shows: NULL = not marked, 'all' = watched completely, '3' = watched up to season 3, 'n5' = completed 5 seasons and a newer one has aired.
alter table public.items add column if not exists progress text;
-- Total seasons (filled automatically from OMDb).
alter table public.items add column if not exists seasons int;

-- Remove the obsolete episodes column; episode tracking is no longer used.
alter table public.items drop column if exists eps;

-- Row-level security: every user can only touch their own rows.
alter table public.items enable row level security;
drop policy if exists "only my rows" on public.items;
create policy "only my rows" on public.items
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update, delete on public.items to authenticated;

-- Per-account settings (the OMDb key). Only the owner can read or write their row.
create table if not exists public.user_settings (
  user_id  uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  omdb_key text check (omdb_key is null or length(omdb_key) <= 64)
);
alter table public.user_settings enable row level security;
revoke all on public.user_settings from anon, public;
grant select, insert, update, delete on public.user_settings to authenticated;
drop policy if exists "only my settings" on public.user_settings;
create policy "only my settings" on public.user_settings
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Cheap per-account change token (one increment per account per statement, not per item).
create table if not exists public.catalog_versions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  version bigint not null
);
alter table public.catalog_versions enable row level security;
revoke all on public.catalog_versions from anon, authenticated, public;
grant select on public.catalog_versions to authenticated;
drop policy if exists read_own_version on public.catalog_versions;
create policy read_own_version on public.catalog_versions for select to authenticated using (user_id = (select auth.uid()));
create or replace function public.bump_catalog_version() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.catalog_versions as v(user_id, version)
    select distinct r.user_id, 1 from changed_rows r join auth.users u on u.id = r.user_id order by r.user_id
    on conflict (user_id) do update set version = v.version + 1;
  return null;
end $$;
revoke all on function public.bump_catalog_version() from public, anon, authenticated;
drop trigger if exists catalog_insert on public.items;
create trigger catalog_insert after insert on public.items referencing new table as changed_rows for each statement execute function public.bump_catalog_version();
drop trigger if exists catalog_update on public.items;
create trigger catalog_update after update on public.items referencing new table as changed_rows for each statement execute function public.bump_catalog_version();
drop trigger if exists catalog_delete on public.items;
create trigger catalog_delete after delete on public.items referencing old table as changed_rows for each statement execute function public.bump_catalog_version();

-- Refresh the Supabase REST schema cache.
NOTIFY pgrst, 'reload schema';
