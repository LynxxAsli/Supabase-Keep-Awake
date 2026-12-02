-- Sending Little Data: keep this Supabase project awake.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run. Safe to run again.

-- 1. A tiny table that only holds the pings ("." by default).
create table if not exists public.keep_alive (
  id         bigint generated always as identity primary key,
  source     text        not null default 'unknown',
  note       text        not null default '.',
  pinged_at  timestamptz not null default now()
);

-- 2. Lock the table. No policies = nobody can read or write it directly through the API.
--    Only the two functions below (security definer) touch it.
alter table public.keep_alive enable row level security;

-- 3. The ping. Inserts one row, then keeps the table small:
--    - at most one row per minute (repeated calls in the same minute are counted but not stored)
--    - rows older than 30 days are deleted
create or replace function public.keep_alive_ping(p_source text default 'unknown', p_note text default '.')
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_last timestamptz;
  v_id   bigint;
begin
  select max(pinged_at) into v_last from public.keep_alive;

  if v_last is not null and v_last > now() - interval '1 minute' then
    return json_build_object('ok', true, 'stored', false, 'reason', 'throttled', 'last_ping', v_last);
  end if;

  insert into public.keep_alive (source, note)
  values (left(coalesce(nullif(p_source, ''), 'unknown'), 40), left(coalesce(nullif(p_note, ''), '.'), 10))
  returning id into v_id;

  delete from public.keep_alive where pinged_at < now() - interval '30 days';

  return json_build_object('ok', true, 'stored', true, 'id', v_id, 'pinged_at', now());
end;
$$;

-- 4. Read-only status: when was the last ping, from where, and how many in 30 days. No other data.
create or replace function public.keep_alive_status()
returns json
language sql
security definer
set search_path = public
stable
as $$
  select json_build_object(
    'last_ping',   (select max(pinged_at) from public.keep_alive),
    'last_source', (select source from public.keep_alive order by pinged_at desc limit 1),
    'pings_30d',   (select count(*) from public.keep_alive)
  );
$$;

-- 5. Only these two functions are callable with the public (anon / publishable) key.
revoke all on function public.keep_alive_ping(text, text) from public;
revoke all on function public.keep_alive_status() from public;
grant execute on function public.keep_alive_ping(text, text) to anon, authenticated;
grant execute on function public.keep_alive_status() to anon, authenticated;

-- Want to remove it later?
--   drop function if exists public.keep_alive_ping(text, text);
--   drop function if exists public.keep_alive_status();
--   drop table if exists public.keep_alive;
