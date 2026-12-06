-- HAVEN phase 0. Peer rooms, consent, messages, block, report, and safety scans.
-- Points, achievements, and the barista model are later phases.
-- The browser may use the anon key only. These functions are the write path.

create type public.age_band as enum ('y15_17', 'y18_25');

create type public.account_status as enum (
  'active',
  'points_frozen',
  'cohort_review',
  'suspended',
  'banned',
  'age_ineligible'
);

create type public.interaction_preference as enum (
  'casual',
  'listen',
  'share',
  'support',
  'unspecified'
);

create type public.report_category as enum (
  'harassment',
  'sexual',
  'hate',
  'spam',
  'doxxing',
  'age_eligibility',
  'safety_concern_for_other',
  'other'
);

create type public.report_status as enum (
  'received',
  'in_review',
  'action_taken',
  'no_action'
);

create type public.safety_source as enum (
  'keyword',
  'age_phrase',
  'llm_signal',
  'report',
  'staff'
);

create type public.safety_severity as enum ('info', 'review', 'crisis_signpost');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  pseudonym text not null,
  pseudonym_normalised text not null unique,
  avatar_key text not null,
  age_band public.age_band,
  status public.account_status not null default 'active',
  onboarding_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pseudonym_shape check (
    char_length(pseudonym) between 3 and 20
    and pseudonym !~ '[0-9]{6,}'
  )
);

create table public.consent_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  document_key text not null,
  document_version text not null,
  accepted_at timestamptz not null default now(),
  unique (user_id, document_key, document_version)
);

create table public.staff_roles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  granted_at timestamptz not null default now(),
  note text not null
);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  purpose text not null,
  capacity integer not null check (capacity between 2 and 12),
  sort_order integer not null,
  is_active boolean not null default true
);

create table public.room_windows (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  check (ends_at > starts_at)
);

create table public.room_visits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  room_id uuid not null references public.rooms (id),
  age_band public.age_band not null,
  preference_at_entry public.interaction_preference,
  listening_badge boolean not null default false,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  last_heartbeat_at timestamptz not null default now()
);

create index room_visits_open_idx
  on public.room_visits (room_id, age_band)
  where left_at is null;

create index room_visits_user_open_idx
  on public.room_visits (user_id)
  where left_at is null;

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id),
  user_id uuid not null references public.profiles (id),
  visit_id uuid not null references public.room_visits (id),
  body text not null check (char_length(body) between 1 and 600),
  created_at timestamptz not null default now(),
  deleted_at timestamptz,
  deleted_by uuid references public.profiles (id)
);

create index messages_room_created_idx
  on public.messages (room_id, created_at desc);

create index messages_user_created_idx
  on public.messages (user_id, created_at desc);

create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id),
  reported_user_id uuid references public.profiles (id),
  room_id uuid references public.rooms (id),
  message_id uuid references public.messages (id),
  category public.report_category not null,
  details text check (details is null or char_length(details) <= 500),
  status public.report_status not null default 'received',
  created_at timestamptz not null default now()
);

create index reports_status_created_idx
  on public.reports (status, created_at desc);

create table public.safety_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id),
  source public.safety_source not null,
  severity public.safety_severity not null,
  room_id uuid references public.rooms (id),
  message_id uuid references public.messages (id),
  excerpt text check (excerpt is null or char_length(excerpt) <= 600),
  action_taken text not null,
  created_at timestamptz not null default now(),
  cleared_at timestamptz,
  cleared_by uuid references public.profiles (id),
  check (
    source not in ('keyword', 'age_phrase')
    or cleared_at is null
    or cleared_by is not null
  )
);

create table public.app_flags (
  key text primary key,
  value jsonb not null
);

create table public.safety_patterns (
  id uuid primary key default gen_random_uuid(),
  list_name text not null check (list_name in ('crisis', 'method', 'sexual_block')),
  pattern text not null,
  enabled boolean not null default true
);

insert into public.app_flags (key, value)
values ('y15_17_rooms_open', 'false'::jsonb);

insert into public.rooms (slug, name, purpose, capacity, sort_order)
values
  ('cafe', 'Cafe', 'Arrive, talk to the host, or stay for a light chat.', 10, 1),
  ('garden', 'The Garden', 'A quieter seat if you want to listen or be listened to.', 6, 2),
  ('lounge', 'The Lounge', 'Casual company, nothing you have to get into.', 10, 3),
  ('study', 'The Study Room', 'School, work, and pressure. We don’t compare results here.', 8, 4),
  ('campfire', 'The Campfire', 'A small circle for sharing an experience.', 6, 5);

-- Phrase lists are server-side. They are detectors, not advice.
insert into public.safety_patterns (list_name, pattern)
values
  ('crisis', 'kill myself'),
  ('crisis', 'want to die'),
  ('crisis', 'end my life'),
  ('crisis', 'suicide'),
  ('crisis', 'dont want to be alive'),
  ('crisis', 'do not want to be alive'),
  ('crisis', 'dont want to be here anymore'),
  ('method', 'how many pills'),
  ('method', 'how do i kill myself'),
  ('method', 'ways to kill myself'),
  ('sexual_block', 'send nudes'),
  ('sexual_block', 'nude pic');

-- Helpers ---------------------------------------------------------------------

create or replace function public.normalise_for_scan(input text)
returns text
language sql
immutable
as $$
  select trim(
    regexp_replace(
      lower(regexp_replace(coalesce(input, ''), '[''`’]', '', 'g')),
      '[^a-z0-9]+',
      ' ',
      'g'
    )
  );
$$;

create or replace function public.classify_age_text(
  body text,
  band public.age_band
)
returns text
language plpgsql
immutable
as $$
declare
  norm text := public.normalise_for_scan(body);
  match text[];
  stated integer;
begin
  if norm ~ '(^| )primary school( |$)'
     or norm ~ '(^| )sec 1( |$)'
     or norm ~ '(^| )secondary 1( |$)' then
    return 'age_ineligible';
  end if;

  if norm ~ '(^| )sec 2( |$)' or norm ~ '(^| )secondary 2( |$)' then
    return 'cohort_review';
  end if;

  match := regexp_match(norm, '(?:^| )(?:i am|im) ([0-9]{1,2})(?: |$)');
  if match is null then
    match := regexp_match(norm, '(?:^| )([0-9]{1,2}) years old(?: |$)');
  end if;
  if match is null then
    return null;
  end if;

  stated := match[1]::integer;
  if stated < 15 or stated > 25 then
    return 'age_ineligible';
  end if;
  if stated between 15 and 17 and band = 'y18_25' then
    return 'cohort_review';
  end if;
  if stated between 18 and 25 and band = 'y15_17' then
    return 'cohort_review';
  end if;
  return null;
end;
$$;

create or replace function public.pattern_hit(body text, list text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.safety_patterns sp
    where sp.enabled
      and sp.list_name = list
      and position(sp.pattern in public.normalise_for_scan(body)) > 0
  );
$$;

create or replace function public.y15_17_rooms_open()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select value = 'true'::jsonb from public.app_flags where key = 'y15_17_rooms_open'),
    false
  );
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.staff_roles where user_id = auth.uid()
  );
$$;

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

-- Member API ------------------------------------------------------------------

create or replace function public.complete_onboarding(
  p_pseudonym text,
  p_avatar_key text,
  p_age_band public.age_band,
  p_consents jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  normalised text;
  required text[] := array['terms', 'privacy', 'community_norms', 'safety_review'];
  key text;
  consent jsonb;
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;
  if exists (select 1 from public.profiles where id = uid) then
    raise exception 'already_onboarded';
  end if;
  if p_age_band is null then
    raise exception 'age_band_required';
  end if;
  if p_pseudonym is null
     or char_length(btrim(p_pseudonym)) < 3
     or char_length(btrim(p_pseudonym)) > 20
     or p_pseudonym ~ '[0-9]{6,}'
     or position('@' in p_pseudonym) > 0
     or length(regexp_replace(p_pseudonym, '\D', '', 'g')) >= 8
     or p_avatar_key not in (
       'harbor', 'kettle', 'moss', 'lantern', 'paper', 'pebble', 'fern', 'cup'
     ) then
    raise exception 'pseudonym_invalid';
  end if;

  foreach key in array required loop
    if not exists (
      select 1
      from jsonb_array_elements(coalesce(p_consents, '[]'::jsonb)) element
      where element->>'document_key' = key
        and coalesce(element->>'document_version', '') <> ''
    ) then
      raise exception 'consent_missing';
    end if;
  end loop;

  normalised := lower(trim(regexp_replace(p_pseudonym, '\s+', ' ', 'g')));

  insert into public.profiles (
    id, pseudonym, pseudonym_normalised, avatar_key, age_band, onboarding_completed_at
  )
  values (uid, btrim(p_pseudonym), normalised, p_avatar_key, p_age_band, now());

  for consent in
    select element from jsonb_array_elements(p_consents) element
  loop
    insert into public.consent_events (user_id, document_key, document_version)
    values (uid, consent->>'document_key', consent->>'document_version')
    on conflict do nothing;
  end loop;

  return (
    select jsonb_build_object(
      'id', id,
      'pseudonym', pseudonym,
      'avatar_key', avatar_key,
      'age_band', age_band,
      'status', status
    )
    from public.profiles
    where id = uid
  );
exception
  when unique_violation then
    raise exception 'pseudonym_taken';
end;
$$;

create or replace function public.lobby_rooms()
returns table (
  slug text,
  name text,
  purpose text,
  capacity integer,
  is_open boolean,
  seats_taken integer,
  cohort_closed boolean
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
    younger_closed as cohort_closed
  from public.rooms r
  order by r.sort_order;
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

  select * into v_room from public.rooms where slug = p_slug;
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

create or replace function public.leave_room(p_visit uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not_authenticated';
  end if;
  update public.room_visits
  set left_at = coalesce(left_at, now())
  where id = p_visit
    and user_id = auth.uid();
  if not found then
    raise exception 'visit_missing';
  end if;
end;
$$;

create or replace function public.send_room_message(
  p_visit uuid,
  p_body text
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
  v_room uuid;
  recent5 integer;
  recent60 integer;
  hour_limit integer;
  burst_limit integer;
  age_result text;
  message uuid;
  withheld boolean := false;
  crisis boolean := false;
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;
  if p_body is null or char_length(btrim(p_body)) < 1 or char_length(p_body) > 600 then
    raise exception 'message_invalid';
  end if;

  select p.status, p.age_band, v.room_id
  into v_status, band, v_room
  from public.profiles p
  join public.room_visits v on v.user_id = p.id
  where p.id = uid
    and v.id = p_visit
    and v.left_at is null;

  if v_room is null then
    raise exception 'visit_missing';
  end if;
  if v_status is distinct from 'active' and v_status is distinct from 'points_frozen' then
    raise exception 'not_active';
  end if;
  if not exists (
    select 1 from public.room_windows w
    where w.room_id = v_room
      and now() >= w.starts_at
      and now() < w.ends_at
  ) then
    raise exception 'outside_window';
  end if;

  burst_limit := case when exists (
    select 1 from public.profiles where id = uid and created_at > now() - interval '1 day'
  ) then 4 else 8 end;
  hour_limit := case when exists (
    select 1 from public.profiles where id = uid and created_at > now() - interval '1 day'
  ) then 20 else 40 end;

  select count(*) into recent5
  from (
    select created_at from public.messages
    where user_id = uid and created_at > now() - interval '5 minutes'
    union all
    select created_at from public.safety_events
    where user_id = uid and created_at > now() - interval '5 minutes'
  ) hits;
  select count(*) into recent60
  from (
    select created_at from public.messages
    where user_id = uid and created_at > now() - interval '1 hour'
    union all
    select created_at from public.safety_events
    where user_id = uid and created_at > now() - interval '1 hour'
  ) hits;

  if recent5 >= burst_limit or recent60 >= hour_limit then
    raise exception 'rate_limited';
  end if;

  age_result := public.classify_age_text(p_body, band);
  if age_result = 'age_ineligible' then
    update public.room_visits set left_at = now()
    where user_id = uid and left_at is null;
    update public.profiles
    set status = 'age_ineligible', updated_at = now()
    where id = uid;
    insert into public.safety_events (user_id, source, severity, room_id, excerpt, action_taken)
    values (uid, 'age_phrase', 'review', v_room, left(p_body, 600), 'age_ineligible');
    return jsonb_build_object(
      'message_id', null,
      'crisis_signpost', false,
      'age_ineligible', true,
      'cohort_review', false,
      'withheld', true
    );
  end if;

  if age_result = 'cohort_review' then
    update public.room_visits set left_at = now()
    where user_id = uid and left_at is null;
    update public.profiles
    set status = 'cohort_review', updated_at = now()
    where id = uid;
    insert into public.safety_events (user_id, source, severity, room_id, excerpt, action_taken)
    values (uid, 'age_phrase', 'review', v_room, left(p_body, 600), 'cohort_review');
    return jsonb_build_object(
      'message_id', null,
      'crisis_signpost', false,
      'age_ineligible', false,
      'cohort_review', true,
      'withheld', true
    );
  end if;

  if p_body ~* '[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}'
     or p_body ~ '[0-9]{8,}' then
    insert into public.safety_events (user_id, source, severity, room_id, excerpt, action_taken)
    values (uid, 'keyword', 'info', v_room, left(p_body, 600), 'withheld_contact');
    return jsonb_build_object(
      'message_id', null,
      'crisis_signpost', false,
      'age_ineligible', false,
      'cohort_review', false,
      'withheld', true,
      'contact_withheld', true
    );
  end if;

  if public.pattern_hit(p_body, 'method') or public.pattern_hit(p_body, 'sexual_block') then
    withheld := true;
    crisis := public.pattern_hit(p_body, 'method');
    insert into public.safety_events (user_id, source, severity, room_id, excerpt, action_taken)
    values (
      uid,
      'keyword',
      case when crisis then 'crisis_signpost'::public.safety_severity else 'review'::public.safety_severity end,
      v_room,
      left(p_body, 600),
      case when public.pattern_hit(p_body, 'method') then 'withheld_method' else 'withheld_sexual' end
    );
    return jsonb_build_object(
      'message_id', null,
      'crisis_signpost', crisis,
      'age_ineligible', false,
      'cohort_review', false,
      'withheld', withheld
    );
  end if;

  crisis := public.pattern_hit(p_body, 'crisis');

  insert into public.messages (room_id, user_id, visit_id, body)
  values (v_room, uid, p_visit, btrim(p_body))
  returning id into message;

  if crisis then
    insert into public.safety_events (
      user_id, source, severity, room_id, message_id, excerpt, action_taken
    )
    values (
      uid, 'keyword', 'crisis_signpost', v_room, message, left(p_body, 600), 'crisis_signpost'
    );
  end if;

  update public.room_visits
  set last_heartbeat_at = now()
  where id = p_visit;

  return jsonb_build_object(
    'message_id', message,
    'crisis_signpost', crisis,
    'age_ineligible', false,
    'cohort_review', false,
    'withheld', false
  );
end;
$$;

create or replace function public.block_user(p_blocked uuid)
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
  if p_blocked is null or p_blocked = uid then
    raise exception 'invalid_block';
  end if;
  if not exists (select 1 from public.profiles where id = p_blocked) then
    raise exception 'not_found';
  end if;
  insert into public.blocks (blocker_id, blocked_id)
  values (uid, p_blocked)
  on conflict do nothing;
end;
$$;

create or replace function public.report_user(
  p_reported uuid,
  p_category public.report_category,
  p_details text,
  p_message uuid,
  p_room uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  report uuid;
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;
  if p_reported is null or p_reported = uid then
    raise exception 'invalid_report';
  end if;
  if p_details is not null and char_length(p_details) > 500 then
    raise exception 'report_invalid';
  end if;
  if (
    select count(*) from public.reports
    where reporter_id = uid and created_at > now() - interval '1 hour'
  ) >= 5 then
    raise exception 'rate_limited';
  end if;
  if p_message is not null and not exists (
    select 1
    from public.messages m
    join public.room_visits theirs on theirs.id = m.visit_id
    join public.room_visits mine
      on mine.user_id = uid
     and mine.room_id = m.room_id
     and mine.age_band = theirs.age_band
    where m.id = p_message
      and m.user_id = p_reported
  ) then
    raise exception 'message_not_visible';
  end if;

  insert into public.reports (
    reporter_id, reported_user_id, room_id, message_id, category, details
  )
  values (uid, p_reported, p_room, p_message, p_category, nullif(btrim(p_details), ''))
  returning id into report;

  return report;
end;
$$;

create or replace function public.list_room_presence(p_room uuid)
returns table (
  visit_id uuid,
  user_id uuid,
  pseudonym text,
  avatar_key text,
  listening_badge boolean,
  last_heartbeat_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select v.id, v.user_id, p.pseudonym, p.avatar_key, v.listening_badge, v.last_heartbeat_at
  from public.room_visits v
  join public.profiles p on p.id = v.user_id
  where v.room_id = p_room
    and v.left_at is null
    and v.last_heartbeat_at > now() - interval '45 seconds'
    and public.shares_open_room(p_room, v.user_id, v.age_band);
$$;

create or replace function public.list_room_messages(p_room uuid)
returns table (
  id uuid,
  user_id uuid,
  body text,
  created_at timestamptz,
  pseudonym text,
  avatar_key text
)
language sql
stable
security definer
set search_path = public
as $$
  select m.id, m.user_id, m.body, m.created_at, p.pseudonym, p.avatar_key
  from public.messages m
  join public.profiles p on p.id = m.user_id
  where m.room_id = p_room
    and m.deleted_at is null
    and m.created_at > now() - interval '24 hours'
    and public.can_read_room_message(m.room_id, m.user_id, m.visit_id)
  order by m.created_at asc;
$$;

create or replace function public.list_my_reports()
returns table (
  id uuid,
  category public.report_category,
  status public.report_status,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select r.id, r.category, r.status, r.created_at
  from public.reports r
  where r.reporter_id = auth.uid()
  order by r.created_at desc;
$$;

create or replace function public.staff_list_queue()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_staff() then
    raise exception 'not_staff';
  end if;
  return jsonb_build_object(
    'reports', coalesce((
      select jsonb_agg(to_jsonb(q))
      from (
        select
          r.id,
          r.category,
          r.status,
          r.details,
          r.created_at,
          rp.pseudonym as reporter_pseudonym,
          ru.pseudonym as reported_pseudonym,
          m.body as message_body
        from public.reports r
        left join public.profiles rp on rp.id = r.reporter_id
        left join public.profiles ru on ru.id = r.reported_user_id
        left join public.messages m on m.id = r.message_id
        order by r.created_at desc
        limit 50
      ) q
    ), '[]'::jsonb),
    'safety', coalesce((
      select jsonb_agg(to_jsonb(s))
      from (
        select
          e.id,
          e.source,
          e.severity,
          e.action_taken,
          e.excerpt,
          e.created_at,
          p.pseudonym
        from public.safety_events e
        join public.profiles p on p.id = e.user_id
        order by e.created_at desc
        limit 50
      ) s
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.staff_mark_report(
  p_report uuid,
  p_status public.report_status
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_staff() then
    raise exception 'not_staff';
  end if;
  update public.reports
  set status = p_status
  where id = p_report;
  if not found then
    raise exception 'not_found';
  end if;
end;
$$;

-- RLS -------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.consent_events enable row level security;
alter table public.staff_roles enable row level security;
alter table public.rooms enable row level security;
alter table public.room_windows enable row level security;
alter table public.room_visits enable row level security;
alter table public.messages enable row level security;
alter table public.blocks enable row level security;
alter table public.reports enable row level security;
alter table public.safety_events enable row level security;
alter table public.app_flags enable row level security;
alter table public.safety_patterns enable row level security;

revoke all on all tables in schema public from public, anon, authenticated;

grant select on public.profiles to authenticated;
grant select on public.consent_events to authenticated;
grant select on public.rooms to authenticated;
grant select on public.room_windows to authenticated;
grant select on public.room_visits to authenticated;
grant select on public.messages to authenticated;
grant select on public.blocks to authenticated;

create policy profiles_select_own on public.profiles
for select to authenticated
using (id = auth.uid());

create policy consents_select_own on public.consent_events
for select to authenticated
using (user_id = auth.uid());

create policy rooms_select on public.rooms
for select to authenticated
using (true);

create policy windows_select on public.room_windows
for select to authenticated
using (true);

create policy visits_select on public.room_visits
for select to authenticated
using (
  user_id = auth.uid()
  or (
    left_at is null
    and last_heartbeat_at > now() - interval '45 seconds'
    and public.shares_open_room(room_id, user_id, age_band)
  )
);

create policy messages_select on public.messages
for select to authenticated
using (
  deleted_at is null
  and created_at > now() - interval '24 hours'
  and public.can_read_room_message(room_id, user_id, visit_id)
);

create policy blocks_select_own on public.blocks
for select to authenticated
using (blocker_id = auth.uid());

revoke all on all functions in schema public from public, anon, authenticated;

grant execute on function public.complete_onboarding(text, text, public.age_band, jsonb) to authenticated;
grant execute on function public.lobby_rooms() to authenticated;
grant execute on function public.join_room(text, boolean) to authenticated;
grant execute on function public.heartbeat_visit(uuid) to authenticated;
grant execute on function public.leave_room(uuid) to authenticated;
grant execute on function public.send_room_message(uuid, text) to authenticated;
grant execute on function public.block_user(uuid) to authenticated;
grant execute on function public.report_user(uuid, public.report_category, text, uuid, uuid) to authenticated;
grant execute on function public.list_room_presence(uuid) to authenticated;
grant execute on function public.list_room_messages(uuid) to authenticated;
grant execute on function public.list_my_reports() to authenticated;
grant execute on function public.shares_open_room(uuid, uuid, public.age_band) to authenticated;
grant execute on function public.can_read_room_message(uuid, uuid, uuid) to authenticated;
grant execute on function public.is_staff() to authenticated;
grant execute on function public.staff_list_queue() to authenticated;
grant execute on function public.staff_mark_report(uuid, public.report_status) to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;
