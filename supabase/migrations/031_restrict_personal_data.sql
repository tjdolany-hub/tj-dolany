-- ⚠ Apply only AFTER the matching code is deployed: the older code reads these
--   through the anon key and uploads photos with the user's own session.

-- 1) Training attendance per player is internal (public pages get aggregates from the server).
drop policy if exists "trainings_select" on public.trainings;
create policy "trainings_select" on public.trainings for select to authenticated using (true);
drop policy if exists "training_attendance_select" on public.training_attendance;
create policy "training_attendance_select" on public.training_attendance for select to authenticated using (true);

-- 2) Hide birth_date and aliases from anonymous API access. Columns added to
--    players later must be granted here explicitly if the public should read them.
revoke select on public.players from anon;
grant select (id, name, first_name, last_name, nickname, preferred_foot, position,
              number, photo, description, sort_order, active, created_at)
  on public.players to anon;

-- 3) Photo writes only through the API (service role), not directly with a user token.
drop policy if exists "Auth users can upload photos" on storage.objects;
drop policy if exists "Auth users can update photos" on storage.objects;
drop policy if exists "Auth users can delete photos" on storage.objects;
