-- HAVEN phase 6. The database, not the browser, decides who holds a room seat.
-- 1. Any change of account status or age band closes open room visits, whichever path made it
--    (room message, thank-you note, Cafe host, or staff).
-- 2. Presence and message reads require an eligible viewer, and presence requires an eligible
--    member, even if a visit row were somehow left open.
-- 3. Heartbeats from an ineligible account are refused.
-- 4. join_room locks the room row so two joins cannot both take the last seat.
-- 5. Roommates can no longer select preference_at_entry.

create or replace function public.close_visits_on_account_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status not in ('active', 'points_frozen')
     or new.age_band is distinct from old.age_band then
    update public.room_visits
    set left_at = now()
    where user_id = new.id
      and left_at is null;
  end if;
  return new;
end;
$$;

revoke all on function public.close_visits_on_account_change() from public, anon, authenticated;

drop trigger if exists profiles_close_visits on public.profiles;
create trigger profiles_close_visits
after update of status, age_band on public.profiles
for each row
when (old.status is distinct from new.status or old.age_band is distinct from new.age_band)
execute function public.close_visits_on_account_change();

create or replace function public.shares_open_room(
  target_room uuid,
  target_user uuid,
  target_band public.age_band
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null
    and exists (
      select 1 from public.profiles me
      where me.id = auth.uid()
        and me.status in ('active', 'points_frozen')
    )
    and exists (
      select 1 from public.profiles them
      where them.id = target_user
        and them.status in ('active', 'points_frozen')
    )
    and exists (
      select 1
      from public.room_visits mine
      where mine.user_id = auth.uid()
        and mine.room_id = target_room
        and mine.left_at is null
        and mine.age_band = target_band
    )
    and not exists (
      select 1
      from public.blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = target_user)
         or (b.blocker_id = target_user and b.blocked_id = auth.uid())
    );
$$;

create or replace function public.can_read_room_message(
  p_room uuid,
  p_author uuid,
  p_visit uuid
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles me
    where me.id = auth.uid()
      and me.status in ('active', 'points_frozen')
  )
  and exists (
    select 1
    from public.room_visits mine
    join public.room_visits theirs on theirs.id = p_visit
    where mine.user_id = auth.uid()
      and mine.left_at is null
      and mine.room_id = p_room
      and theirs.room_id = p_room
      and mine.age_band = theirs.age_band
  )
  and not exists (
    select 1
    from public.blocks b
    where (b.blocker_id = auth.uid() and b.blocked_id = p_author)
       or (b.blocker_id = p_author and b.blocked_id = auth.uid())
  );
$$;

create or replace function public.heartbeat_visit(p_visit uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  if not exists (
    select 1 from public.profiles
    where id = auth.uid()
      and status in ('active', 'points_frozen')
  ) then
    raise exception 'not_active';
  end if;
  update public.room_visits
  set last_heartbeat_at = now()
  where id = p_visit
    and user_id = auth.uid()
    and left_at is null;
  if not found then
    raise exception 'visit_missing';
  end if;
end;
$$;

create or replace function public.join_room(
  p_slug text,
  p_listening_badge boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  v_status public.account_status;
  band public.age_band;
  v_room public.rooms%rowtype;
  taken integer;
  visit uuid;
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;

  select status, age_band into v_status, band
  from public.profiles
  where id = uid
  for update;

  if band is null then
    raise exception 'not_onboarded';
  end if;
  if v_status is distinct from 'active' and v_status is distinct from 'points_frozen' then
    raise exception 'not_active';
  end if;
  if band = 'y15_17' and not public.y15_17_rooms_open() then
    raise exception 'cohort_closed';
  end if;

  -- The row lock serialises joins to one room, so the seat count below cannot race.
  select * into v_room from public.rooms where slug = p_slug for update;
  if v_room.id is null or not v_room.is_active then
    raise exception 'room_closed';
  end if;
  if not exists (
    select 1 from public.room_windows w
    where w.room_id = v_room.id
      and now() >= w.starts_at
      and now() < w.ends_at
  ) then
    raise exception 'outside_window';
  end if;

  update public.room_visits
  set left_at = now()
  where room_id = v_room.id
    and left_at is null
    and last_heartbeat_at <= now() - interval '45 seconds';

  update public.room_visits
  set left_at = now()
  where user_id = uid
    and left_at is null;

  select count(*) into taken
  from public.room_visits
  where room_id = v_room.id
    and age_band = band
    and left_at is null;

  if taken >= v_room.capacity then
    raise exception 'full';
  end if;

  insert into public.room_visits (user_id, room_id, age_band, listening_badge)
  values (uid, v_room.id, band, coalesce(p_listening_badge, false))
  returning id into visit;

  return jsonb_build_object('visit_id', visit, 'slug', v_room.slug);
end;
$$;

revoke select on public.room_visits from authenticated;
grant select (
  id, user_id, room_id, age_band, listening_badge, joined_at, left_at, last_heartbeat_at
) on public.room_visits to authenticated;
