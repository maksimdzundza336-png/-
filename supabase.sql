-- Run in the Supabase SQL editor. Enable email/password auth and turn off
-- Confirm email for this username-only project (the synthetic addresses cannot receive mail).
create table if not exists public.player_saves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null check (username ~ '^[a-z0-9_]{3,20}$'),
  save_data jsonb not null
);
alter table public.player_saves enable row level security;
revoke all on public.player_saves from anon, public;
grant select, insert, update on public.player_saves to authenticated;
drop policy if exists own_save on public.player_saves;
create policy own_save on public.player_saves for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and (select auth.jwt()->>'email') = username || '@nohesi.app');
