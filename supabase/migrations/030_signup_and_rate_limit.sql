-- Safe to apply BEFORE or AFTER deploying the matching code.

-- 1) Self-registered accounts must not become editors. The trigger from 001 gave
--    every new auth user an 'editor' profile. /api/users creates the profile itself.
drop trigger if exists on_auth_user_created on auth.users;
drop function if exists public.handle_new_user();

-- 2) Bucket 'photos' is public, so image URLs work without a SELECT policy;
--    the policy only allowed anyone to list all files.
drop policy if exists "Public can view photos" on storage.objects;
drop policy if exists "Auth users can list photos" on storage.objects;
create policy "Auth users can list photos"
  on storage.objects for select to authenticated using (bucket_id = 'photos');

-- 3) Rate limiter shared by all serverless instances (keys are HMAC hashes, no raw IPs).
create table if not exists public.rate_limit_hits (
  id bigint generated always as identity primary key,
  key text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_rate_limit_hits_key on public.rate_limit_hits (key, created_at);
create index if not exists idx_rate_limit_hits_created on public.rate_limit_hits (created_at);
alter table public.rate_limit_hits enable row level security;

create or replace function public.hit_rate_limit(p_key text, p_max int, p_window_seconds int)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext(p_key));
  delete from public.rate_limit_hits where created_at < now() - interval '1 day';
  if (select count(*) from public.rate_limit_hits
      where key = p_key and created_at > now() - make_interval(secs => p_window_seconds)) >= p_max then
    return true;
  end if;
  insert into public.rate_limit_hits (key) values (p_key);
  return false;
end;
$$;
revoke all on function public.hit_rate_limit(text, int, int) from public, anon, authenticated;
grant execute on function public.hit_rate_limit(text, int, int) to service_role;
grant select, insert, delete on public.rate_limit_hits to service_role;
