-- Phase 1 gaps: next opening on the lobby, a private data copy, and account removal.
-- Interaction preference stays off the presence payload.

drop function public.lobby_rooms();

create function public.lobby_rooms()
returns table (
  slug text,
  name text,
  purpose text,
  capacity integer,
  is_open boolean,
  seats_taken integer,
  cohort_closed boolean,
  next_opens timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  band public.age_band;
  younger_closed boolean;
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;
  select p.age_band into band from public.profiles p where p.id = uid;
  if band is null then
    raise exception 'not_onboarded';
  end if;
  younger_closed := band = 'y15_17' and not public.y15_17_rooms_open();

  return query
  select
    r.slug,
    r.name,
    r.purpose,
    r.capacity,
    (
      r.is_active
      and not younger_closed
      and exists (
        select 1
        from public.room_windows w
        where w.room_id = r.id
          and now() >= w.starts_at
          and now() < w.ends_at
      )
      and (
        select count(*)
        from public.room_visits v
        where v.room_id = r.id
          and v.age_band = band
          and v.left_at is null
          and v.last_heartbeat_at > now() - interval '45 seconds'
      ) < r.capacity
    ) as is_open,
    (
      select count(*)::integer
      from public.room_visits v
      where v.room_id = r.id
        and v.age_band = band
        and v.left_at is null
        and v.last_heartbeat_at > now() - interval '45 seconds'
    ) as seats_taken,
    younger_closed as cohort_closed,
    (
      select min(w.starts_at)
      from public.room_windows w
      where w.room_id = r.id
        and w.starts_at > now()
    ) as next_opens
  from public.rooms r
  order by r.sort_order;
end;
$$;

create or replace function public.export_my_data()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;
  return jsonb_build_object(
    'email', (select email from auth.users where id = uid),
    'profile', (
      select jsonb_build_object(
        'pseudonym', pseudonym,
        'avatar_key', avatar_key,
        'age_band', age_band,
        'status', status,
        'created_at', created_at
      )
      from public.profiles
      where id = uid
    ),
    'consents', coalesce((
      select jsonb_agg(jsonb_build_object(
        'document_key', document_key,
        'document_version', document_version,
        'accepted_at', accepted_at
      ) order by accepted_at)
      from public.consent_events
      where user_id = uid
    ), '[]'::jsonb),
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object(
        'body', m.body,
        'created_at', m.created_at,
        'room', r.slug
      ) order by m.created_at)
      from public.messages m
      join public.rooms r on r.id = m.room_id
      where m.user_id = uid
        and m.deleted_at is null
    ), '[]'::jsonb),
    'cafe', coalesce((
      select jsonb_agg(jsonb_build_object(
        'role', bm.role,
        'body', bm.body,
        'created_at', bm.created_at
      ) order by bm.created_at)
      from public.barista_messages bm
      join public.barista_sessions bs on bs.id = bm.session_id
      where bs.user_id = uid
    ), '[]'::jsonb),
    'blocks', coalesce((
      select jsonb_agg(jsonb_build_object(
        'pseudonym', p.pseudonym,
        'created_at', b.created_at
      ) order by b.created_at)
      from public.blocks b
      join public.profiles p on p.id = b.blocked_id
      where b.blocker_id = uid
    ), '[]'::jsonb),
    'reports', coalesce((
      select jsonb_agg(jsonb_build_object(
        'category', category,
        'status', status,
        'created_at', created_at
      ) order by created_at)
      from public.reports
      where reporter_id = uid
    ), '[]'::jsonb),
    'progress', (
      select jsonb_build_object('cp', cp, 'rp', rp)
      from public.point_balances
      where user_id = uid
    )
  );
end;
$$;

create or replace function public.list_my_blocks()
returns table (
  blocked_id uuid,
  pseudonym text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select b.blocked_id, p.pseudonym, b.created_at
  from public.blocks b
  join public.profiles p on p.id = b.blocked_id
  where b.blocker_id = auth.uid();
$$;

create or replace function public.unblock_user(p_blocked uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;
  delete from public.blocks
  where blocker_id = uid
    and blocked_id = p_blocked;
end;
$$;

create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  label text;
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;
  if not exists (select 1 from public.profiles where id = uid) then
    raise exception 'not_onboarded';
  end if;

  label := 'removed-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);

  update public.room_visits
  set left_at = now()
  where user_id = uid
    and left_at is null;

  update public.messages
  set body = '·', deleted_at = now()
  where user_id = uid
    and deleted_at is null;

  delete from public.barista_sessions where user_id = uid;
  delete from public.consent_events where user_id = uid;

  update public.profiles
  set
    pseudonym = label,
    pseudonym_normalised = lower(label),
    updated_at = now()
  where id = uid;

  delete from auth.mfa_challenges
  where factor_id in (select id from auth.mfa_factors where user_id = uid);
  delete from auth.mfa_factors where user_id = uid;
  delete from auth.refresh_tokens where user_id = uid::text;
  delete from auth.sessions where user_id = uid;
  delete from auth.identities where user_id = uid;
  delete from auth.one_time_tokens where user_id = uid;

  update auth.users
  set
    email = uid::text || '@removed.invalid',
    encrypted_password = '',
    email_confirmed_at = null,
    raw_user_meta_data = '{}'::jsonb,
    updated_at = now()
  where id = uid;
end;
$$;

revoke all on function public.lobby_rooms() from public, anon;
revoke all on function public.export_my_data() from public, anon;
revoke all on function public.list_my_blocks() from public, anon;
revoke all on function public.unblock_user(uuid) from public, anon;
revoke all on function public.delete_my_account() from public, anon;

grant execute on function public.lobby_rooms() to authenticated;
grant execute on function public.export_my_data() to authenticated;
grant execute on function public.list_my_blocks() to authenticated;
grant execute on function public.unblock_user(uuid) to authenticated;
grant execute on function public.delete_my_account() to authenticated;
