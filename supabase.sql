-- Run in the Supabase SQL editor. Enable email/password auth and turn off
-- Confirm email for this username-only project (the synthetic addresses cannot receive mail).
begin;
create table if not exists public.player_saves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  save_data jsonb not null
);
alter table public.player_saves add column if not exists updated_at timestamptz not null default now();

-- Apply the same rules to existing tables. A name collision rolls back the migration.
update public.player_saves set username = lower(btrim(username)) where username <> lower(btrim(username));
alter table public.player_saves drop constraint if exists player_saves_username_check;
alter table public.player_saves add constraint player_saves_username_check check (username ~ '^[a-z0-9_]{3,20}$');
create unique index if not exists player_saves_username_key on public.player_saves (username);

alter table public.player_saves enable row level security;
revoke all on public.player_saves from anon, public;
grant select, insert, update on public.player_saves to authenticated;
drop policy if exists own_save on public.player_saves;
create policy own_save on public.player_saves for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and (select lower(auth.jwt()->>'email')) = username || '@nohesi.app');

-- Include accounts created before their first save succeeded. Expose only a boolean.
create or replace function public.username_exists(p_username text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.player_saves where username = lower(btrim(p_username)))
      or exists (select 1 from auth.users where lower(email) = lower(btrim(p_username)) || '@nohesi.app');
$$;
revoke all on function public.username_exists(text) from public;
grant execute on function public.username_exists(text) to anon, authenticated;
commit;
