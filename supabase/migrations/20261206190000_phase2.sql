-- HAVEN phase 2. Private acknowledgements, ledgers, caps, and achievements.
-- The browser cannot insert ledger rows or choose an amount.

alter type public.safety_source add value if not exists 'fraud';

create type public.ack_kind as enum ('heard', 'kindness', 'presence');

create type public.point_currency as enum ('cp', 'rp');

alter table public.profiles
  add column cafe_opened_at timestamptz;

create table public.acknowledgements (
  id uuid primary key default gen_random_uuid(),
  giver_id uuid not null references public.profiles (id),
  receiver_id uuid not null references public.profiles (id),
  room_id uuid not null references public.rooms (id),
  kind public.ack_kind not null,
  note text check (note is null or char_length(note) <= 80),
  utc_date date not null,
  points_applied boolean not null,
  created_at timestamptz not null default now(),
  unique (giver_id, receiver_id, utc_date),
  check (giver_id <> receiver_id)
);

create index acknowledgements_receiver_day_idx
  on public.acknowledgements (receiver_id, utc_date);

create table public.point_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id),
  currency public.point_currency not null,
  amount integer not null,
  reason text not null,
  acknowledgement_id uuid references public.acknowledgements (id),
  reversal_of uuid references public.point_ledger (id),
  created_at timestamptz not null default now(),
  check (
    (amount > 0 and reversal_of is null)
    or (amount = 0 and reason = 'cap_reached' and reversal_of is null)
    or (amount < 0 and reversal_of is not null)
  )
);

create unique index point_ledger_one_reversal_idx
  on public.point_ledger (reversal_of)
  where reversal_of is not null;

create index point_ledger_user_created_idx
  on public.point_ledger (user_id, created_at desc);

create index point_ledger_ack_idx
  on public.point_ledger (acknowledgement_id);

create table public.point_balances (
  user_id uuid primary key references public.profiles (id),
  cp integer not null default 0 check (cp >= 0),
  rp integer not null default 0 check (rp >= 0),
  updated_at timestamptz not null default now()
);

create table public.achievements (
  key text primary key,
  title text not null,
  body text not null
);

create table public.user_achievements (
  user_id uuid not null references public.profiles (id) on delete cascade,
  achievement_key text not null references public.achievements (key),
  unlocked_at timestamptz not null default now(),
  primary key (user_id, achievement_key)
);

create table public.game_config (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create table public.moderation_actions (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.profiles (id),
  report_id uuid references public.reports (id),
  safety_event_id uuid,
  target_user_id uuid references public.profiles (id),
  message_id uuid references public.messages (id),
  action text not null,
  note text not null,
  created_at timestamptz not null default now()
);

create index moderation_actions_target_idx
  on public.moderation_actions (target_user_id, created_at desc);

insert into public.game_config (key, value)
values
  ('cp_heard', '12'::jsonb),
  ('cp_kindness', '8'::jsonb),
  ('cp_presence', '8'::jsonb),
  ('rp_any', '4'::jsonb),
  ('daily_cp_cap', '48'::jsonb),
  ('daily_rp_cap', '20'::jsonb),
  ('daily_send_cap', '5'::jsonb),
  ('daily_receive_cap', '4'::jsonb),
  ('new_account_days', '7'::jsonb),
  ('new_account_visits', '3'::jsonb),
  ('new_account_divisor', '2'::jsonb),
  ('new_account_distinct_cap', '3'::jsonb),
  ('min_messages_each', '2'::jsonb),
  ('min_elapsed_seconds', '180'::jsonb);

insert into public.achievements (key, title, body)
values
  ('arrived', 'You found the door', 'You chose a name and opened the Cafe.'),
  ('showed_up', 'You showed up more than once', 'You came back on three different days.'),
  ('listener', 'People noticed you showed up', 'Five people thanked you.'),
  ('generous_notice', 'You took time to thank people', 'You thanked five people.'),
  ('both_sides', 'You’ve been on both sides of a thank-you', 'You have thanked someone, and someone has thanked you.'),
  ('places', 'You’ve tried a few rooms', 'You entered three different places.');

create or replace function public.game_int(p_key text)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select (value #>> '{}')::integer
  from public.game_config
  where key = p_key;
$$;

create or replace function public.apply_point_ledger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.point_balances (user_id, cp, rp)
  values (new.user_id, 0, 0)
  on conflict (user_id) do nothing;

  update public.point_balances
  set
    cp = cp + case when new.currency = 'cp' then new.amount else 0 end,
    rp = rp + case when new.currency = 'rp' then new.amount else 0 end,
    updated_at = now()
  where user_id = new.user_id;

  return new;
end;
$$;

create trigger point_ledger_apply
after insert on public.point_ledger
for each row
execute function public.apply_point_ledger();

create or replace function public.rebuild_point_balances()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.point_balances (user_id, cp, rp)
  select user_id, 0, 0
  from public.point_ledger
  on conflict (user_id) do nothing;

  update public.point_balances b
  set
    cp = coalesce((
      select sum(amount) from public.point_ledger
      where user_id = b.user_id and currency = 'cp'
    ), 0),
    rp = coalesce((
      select sum(amount) from public.point_ledger
      where user_id = b.user_id and currency = 'rp'
    ), 0),
    updated_at = now();
end;
$$;

create or replace function public.account_dampened(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = p_user
      and (
        p.created_at > now() - make_interval(days => public.game_int('new_account_days'))
        or (
          select count(*)
          from public.room_visits v
          where v.user_id = p_user
            and coalesce(v.left_at, now()) - v.joined_at >= interval '3 minutes'
        ) < public.game_int('new_account_visits')
      )
  );
$$;

create or replace function public.refresh_achievements(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_user is null then
    return;
  end if;

  if exists (
    select 1 from public.profiles
    where id = p_user
      and onboarding_completed_at is not null
      and cafe_opened_at is not null
  ) then
    insert into public.user_achievements (user_id, achievement_key)
    values (p_user, 'arrived')
    on conflict do nothing;
  end if;

  if (
    select count(*)
    from (
      select (v.joined_at at time zone 'utc')::date as day
      from public.room_visits v
      where v.user_id = p_user
        and coalesce(v.left_at, now()) - v.joined_at >= interval '3 minutes'
      group by 1
    ) days
  ) >= 3 then
    insert into public.user_achievements (user_id, achievement_key)
    values (p_user, 'showed_up')
    on conflict do nothing;
  end if;

  if (
    select count(*)
    from (
      select a.giver_id
      from public.acknowledgements a
      join public.point_ledger l
        on l.acknowledgement_id = a.id
       and l.user_id = p_user
       and l.currency = 'cp'
      where a.receiver_id = p_user
      group by a.giver_id
      having sum(l.amount) > 0
    ) paid
  ) >= 5 then
    insert into public.user_achievements (user_id, achievement_key)
    values (p_user, 'listener')
    on conflict do nothing;
  end if;

  if (
    select count(*)
    from (
      select a.receiver_id
      from public.acknowledgements a
      join public.point_ledger l
        on l.acknowledgement_id = a.id
       and l.user_id = p_user
       and l.currency = 'rp'
      where a.giver_id = p_user
      group by a.receiver_id
      having sum(l.amount) > 0
    ) paid
  ) >= 5 then
    insert into public.user_achievements (user_id, achievement_key)
    values (p_user, 'generous_notice')
    on conflict do nothing;
  end if;

  if exists (
    select 1 from public.point_ledger
    where user_id = p_user and currency = 'cp'
    group by acknowledgement_id
    having sum(amount) > 0
  ) and exists (
    select 1 from public.point_ledger
    where user_id = p_user and currency = 'rp'
    group by acknowledgement_id
    having sum(amount) > 0
  ) then
    insert into public.user_achievements (user_id, achievement_key)
    values (p_user, 'both_sides')
    on conflict do nothing;
  end if;

  if (
    select count(distinct room_id)
    from public.room_visits
    where user_id = p_user
  ) >= 3 then
    insert into public.user_achievements (user_id, achievement_key)
    values (p_user, 'places')
    on conflict do nothing;
  end if;
end;
$$;

create or replace function public.maybe_freeze_ring(p_a uuid, p_b uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  mutual_days integer;
  others_a integer;
  others_b integer;
begin
  if p_a is null or p_b is null or p_a = p_b then
    return;
  end if;

  select count(*) into mutual_days
  from (
    select a.utc_date
    from public.acknowledgements a
    join public.acknowledgements b
      on b.giver_id = a.receiver_id
     and b.receiver_id = a.giver_id
     and b.utc_date = a.utc_date
     and a.points_applied
     and b.points_applied
    where a.giver_id = least(p_a, p_b)
      and a.receiver_id = greatest(p_a, p_b)
      and a.utc_date > (timezone('utc', now()))::date - 7
  ) days;

  if mutual_days < 5 then
    return;
  end if;

  select count(distinct m2.user_id) into others_a
  from public.messages m
  join public.messages m2
    on m2.room_id = m.room_id
   and m2.user_id <> p_a
   and m2.created_at > now() - interval '7 days'
  where m.user_id = p_a
    and m.created_at > now() - interval '7 days';

  select count(distinct m2.user_id) into others_b
  from public.messages m
  join public.messages m2
    on m2.room_id = m.room_id
   and m2.user_id <> p_b
   and m2.created_at > now() - interval '7 days'
  where m.user_id = p_b
    and m.created_at > now() - interval '7 days';

  if coalesce(others_a, 0) > 1 or coalesce(others_b, 0) > 1 then
    return;
  end if;

  update public.profiles
  set status = 'points_frozen', updated_at = now()
  where id in (p_a, p_b)
    and status = 'active';

  insert into public.safety_events (user_id, source, severity, action_taken)
  select id, 'fraud', 'review', 'points_frozen_ring'
  from public.profiles
  where id in (p_a, p_b);
end;
$$;

create or replace function public.ack_result(
  p_id uuid,
  p_already boolean,
  p_applied boolean,
  p_crisis boolean default false,
  p_age boolean default false,
  p_cohort boolean default false,
  p_withheld boolean default false,
  p_contact boolean default false
)
returns jsonb
language sql
immutable
as $$
  select jsonb_build_object(
    'acknowledgement_id', p_id,
    'already_sent', p_already,
    'points_applied', p_applied,
    'cap_reached', p_already is false and p_applied is false and p_withheld is false and p_id is not null,
    'crisis_signpost', p_crisis,
    'age_ineligible', p_age,
    'cohort_review', p_cohort,
    'withheld', p_withheld,
    'contact_withheld', p_contact
  );
$$;

create or replace function public.acknowledge(
  p_visit uuid,
  p_receiver uuid,
  p_kind public.ack_kind,
  p_note text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  giver public.profiles;
  receiver public.profiles;
  visit public.room_visits;
  recv_visit public.room_visits;
  note text;
  today date := (timezone('utc', now()))::date;
  existing public.acknowledgements;
  overlap_start timestamptz;
  later_first timestamptz;
  giver_count integer;
  recv_count integer;
  cp_amount integer;
  rp_amount integer;
  earned_cp integer;
  earned_rp integer;
  sent_today integer;
  paid_in integer;
  partners integer;
  ack_id uuid;
  age_result text;
  crisis boolean := false;
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;
  if p_kind is null then
    raise exception 'ack_invalid';
  end if;
  if p_receiver is null or p_receiver = uid then
    raise exception 'self';
  end if;

  if uid::text < p_receiver::text then
    perform pg_advisory_xact_lock(hashtext('haven-ack:' || uid::text));
    perform pg_advisory_xact_lock(hashtext('haven-ack:' || p_receiver::text));
  else
    perform pg_advisory_xact_lock(hashtext('haven-ack:' || p_receiver::text));
    perform pg_advisory_xact_lock(hashtext('haven-ack:' || uid::text));
  end if;

  select * into giver from public.profiles where id = uid;
  if not found then
    raise exception 'not_onboarded';
  end if;
  if giver.status = 'points_frozen' then
    raise exception 'points_frozen';
  end if;
  if giver.status <> 'active' then
    raise exception 'not_active';
  end if;

  select * into receiver from public.profiles where id = p_receiver;
  if not found then
    raise exception 'not_found';
  end if;
  if receiver.status = 'points_frozen' then
    raise exception 'points_frozen';
  end if;
  if receiver.status <> 'active' then
    raise exception 'receiver_unavailable';
  end if;
  if giver.age_band is distinct from receiver.age_band or giver.age_band is null then
    raise exception 'cohort';
  end if;

  select * into existing
  from public.acknowledgements
  where giver_id = uid
    and receiver_id = p_receiver
    and utc_date = today;
  if found then
    return public.ack_result(existing.id, true, existing.points_applied);
  end if;

  select * into visit
  from public.room_visits
  where id = p_visit
    and user_id = uid
    and left_at is null;
  if not found then
    raise exception 'visit_missing';
  end if;

  select * into recv_visit
  from public.room_visits
  where user_id = p_receiver
    and room_id = visit.room_id
    and age_band = visit.age_band
    and left_at is null
    and last_heartbeat_at > now() - interval '45 seconds'
  order by joined_at desc
  limit 1;
  if not found then
    raise exception 'receiver_not_here';
  end if;

  if exists (
    select 1 from public.blocks b
    where (b.blocker_id = uid and b.blocked_id = p_receiver)
       or (b.blocker_id = p_receiver and b.blocked_id = uid)
  ) then
    raise exception 'blocked';
  end if;

  note := nullif(btrim(coalesce(p_note, '')), '');
  if note is not null and char_length(note) > 80 then
    raise exception 'note_too_long';
  end if;

  if note is not null then
    age_result := public.classify_age_text(note, giver.age_band);
    if age_result = 'age_ineligible' then
      update public.room_visits set left_at = now()
      where user_id = uid and left_at is null;
      update public.profiles
      set status = 'age_ineligible', updated_at = now()
      where id = uid;
      insert into public.safety_events (user_id, source, severity, room_id, excerpt, action_taken)
      values (uid, 'age_phrase', 'review', visit.room_id, left(note, 600), 'age_ineligible');
      return public.ack_result(null, false, false, false, true, false, true, false);
    end if;
    if age_result = 'cohort_review' then
      update public.room_visits set left_at = now()
      where user_id = uid and left_at is null;
      update public.profiles
      set status = 'cohort_review', updated_at = now()
      where id = uid;
      insert into public.safety_events (user_id, source, severity, room_id, excerpt, action_taken)
      values (uid, 'age_phrase', 'review', visit.room_id, left(note, 600), 'cohort_review');
      return public.ack_result(null, false, false, false, false, true, true, false);
    end if;
    if note ~* '[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}' or note ~ '[0-9]{8,}' then
      insert into public.safety_events (user_id, source, severity, room_id, excerpt, action_taken)
      values (uid, 'keyword', 'info', visit.room_id, left(note, 600), 'withheld_contact');
      return public.ack_result(null, false, false, false, false, false, true, true);
    end if;
    if public.pattern_hit(note, 'method') or public.pattern_hit(note, 'sexual_block') then
      crisis := public.pattern_hit(note, 'method');
      insert into public.safety_events (user_id, source, severity, room_id, excerpt, action_taken)
      values (
        uid,
        'keyword',
        case when crisis then 'crisis_signpost'::public.safety_severity else 'review'::public.safety_severity end,
        visit.room_id,
        left(note, 600),
        case when crisis then 'withheld_method' else 'withheld_sexual' end
      );
      return public.ack_result(null, false, false, crisis, false, false, true, false);
    end if;
    crisis := public.pattern_hit(note, 'crisis');
  end if;

  overlap_start := greatest(visit.joined_at, recv_visit.joined_at);

  select count(*) into giver_count
  from public.messages
  where room_id = visit.room_id
    and user_id = uid
    and deleted_at is null
    and created_at >= overlap_start;

  select count(*) into recv_count
  from public.messages
  where room_id = visit.room_id
    and user_id = p_receiver
    and deleted_at is null
    and created_at >= overlap_start;

  if giver_count < public.game_int('min_messages_each')
     or recv_count < public.game_int('min_messages_each') then
    raise exception 'need_messages';
  end if;

  select greatest(giver_first.first_at, recv_first.first_at) into later_first
  from (
    select min(created_at) as first_at
    from public.messages
    where room_id = visit.room_id
      and user_id = uid
      and deleted_at is null
      and created_at >= overlap_start
  ) giver_first
  cross join (
    select min(created_at) as first_at
    from public.messages
    where room_id = visit.room_id
      and user_id = p_receiver
      and deleted_at is null
      and created_at >= overlap_start
  ) recv_first;

  if later_first > now() - make_interval(secs => public.game_int('min_elapsed_seconds')) then
    raise exception 'too_soon';
  end if;

  select count(*) into sent_today
  from public.acknowledgements
  where giver_id = uid
    and utc_date = today;
  if sent_today >= public.game_int('daily_send_cap') then
    raise exception 'daily_send_cap';
  end if;

  cp_amount := case p_kind
    when 'heard' then public.game_int('cp_heard')
    when 'kindness' then public.game_int('cp_kindness')
    else public.game_int('cp_presence')
  end;
  rp_amount := public.game_int('rp_any');

  if public.account_dampened(p_receiver) then
    cp_amount := cp_amount / public.game_int('new_account_divisor');
  end if;
  if public.account_dampened(uid) then
    rp_amount := rp_amount / public.game_int('new_account_divisor');
  end if;

  select coalesce(sum(amount), 0) into earned_cp
  from public.point_ledger
  where user_id = p_receiver
    and currency = 'cp'
    and amount > 0
    and (created_at at time zone 'utc')::date = today;
  select coalesce(sum(amount), 0) into earned_rp
  from public.point_ledger
  where user_id = uid
    and currency = 'rp'
    and amount > 0
    and (created_at at time zone 'utc')::date = today;
  select count(*) into paid_in
  from public.acknowledgements a
  join public.point_ledger l
    on l.acknowledgement_id = a.id
   and l.user_id = p_receiver
   and l.currency = 'cp'
   and l.amount > 0
  where a.receiver_id = p_receiver
    and a.utc_date = today;

  if earned_cp + cp_amount > public.game_int('daily_cp_cap')
     or earned_rp + rp_amount > public.game_int('daily_rp_cap')
     or paid_in >= public.game_int('daily_receive_cap') then
    cp_amount := 0;
    rp_amount := 0;
  end if;

  if cp_amount > 0 and public.account_dampened(p_receiver) then
    select count(distinct partner) into partners
    from (
      select receiver_id as partner
      from public.acknowledgements
      where giver_id = p_receiver and utc_date = today and points_applied
      union
      select giver_id
      from public.acknowledgements
      where receiver_id = p_receiver and utc_date = today and points_applied
    ) people;
    if partners >= public.game_int('new_account_distinct_cap')
       and not exists (
         select 1 from public.acknowledgements
         where utc_date = today and points_applied
           and ((giver_id = p_receiver and receiver_id = uid) or (giver_id = uid and receiver_id = p_receiver))
       ) then
      cp_amount := 0;
      rp_amount := 0;
    end if;
  end if;

  if rp_amount > 0 and public.account_dampened(uid) then
    select count(distinct partner) into partners
    from (
      select receiver_id as partner
      from public.acknowledgements
      where giver_id = uid and utc_date = today and points_applied
      union
      select giver_id
      from public.acknowledgements
      where receiver_id = uid and utc_date = today and points_applied
    ) people;
    if partners >= public.game_int('new_account_distinct_cap')
       and not exists (
         select 1 from public.acknowledgements
         where utc_date = today and points_applied
           and ((giver_id = uid and receiver_id = p_receiver) or (giver_id = p_receiver and receiver_id = uid))
       ) then
      cp_amount := 0;
      rp_amount := 0;
    end if;
  end if;

  insert into public.acknowledgements (
    giver_id, receiver_id, room_id, kind, note, utc_date, points_applied
  )
  values (
    uid,
    p_receiver,
    visit.room_id,
    p_kind,
    note,
    today,
    cp_amount > 0 or rp_amount > 0
  )
  returning id into ack_id;

  insert into public.point_ledger (user_id, currency, amount, reason, acknowledgement_id)
  values (
    p_receiver,
    'cp',
    cp_amount,
    case when cp_amount = 0 then 'cap_reached' else 'acknowledgement' end,
    ack_id
  );
  insert into public.point_ledger (user_id, currency, amount, reason, acknowledgement_id)
  values (
    uid,
    'rp',
    rp_amount,
    case when rp_amount = 0 then 'cap_reached' else 'acknowledgement' end,
    ack_id
  );

  if crisis then
    insert into public.safety_events (
      user_id, source, severity, room_id, excerpt, action_taken
    )
    values (uid, 'keyword', 'crisis_signpost', visit.room_id, left(note, 600), 'crisis_signpost');
  end if;

  perform public.refresh_achievements(uid);
  perform public.refresh_achievements(p_receiver);
  perform public.maybe_freeze_ring(uid, p_receiver);

  return public.ack_result(ack_id, false, cp_amount > 0 or rp_amount > 0, crisis, false, false, false, false);
exception
  when unique_violation then
    select * into existing
    from public.acknowledgements
    where giver_id = uid
      and receiver_id = p_receiver
      and utc_date = today;
    if not found then
      raise;
    end if;
    return public.ack_result(existing.id, true, existing.points_applied);
end;
$$;

create or replace function public.list_ack_candidates(p_visit uuid)
returns table (user_id uuid)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  visit public.room_visits;
  person record;
  overlap_start timestamptz;
  later_first timestamptz;
  today date := (timezone('utc', now()))::date;
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;
  select * into visit
  from public.room_visits mine
  where mine.id = p_visit
    and mine.user_id = uid
    and mine.left_at is null;
  if not found then
    return;
  end if;

  for person in
    select v.user_id as member_id, v.joined_at
    from public.room_visits v
    join public.profiles p on p.id = v.user_id
    where v.room_id = visit.room_id
      and v.age_band = visit.age_band
      and v.left_at is null
      and v.user_id <> uid
      and v.last_heartbeat_at > now() - interval '45 seconds'
      and p.status = 'active'
      and not exists (
        select 1 from public.blocks b
        where (b.blocker_id = uid and b.blocked_id = v.user_id)
           or (b.blocker_id = v.user_id and b.blocked_id = uid)
      )
      and not exists (
        select 1 from public.acknowledgements a
        where a.giver_id = uid
          and a.receiver_id = v.user_id
          and a.utc_date = today
      )
  loop
    overlap_start := greatest(visit.joined_at, person.joined_at);
    if (
      select count(*) from public.messages m
      where m.room_id = visit.room_id
        and m.user_id = uid
        and m.deleted_at is null
        and m.created_at >= overlap_start
    ) < public.game_int('min_messages_each') then
      continue;
    end if;
    if (
      select count(*) from public.messages m
      where m.room_id = visit.room_id
        and m.user_id = person.member_id
        and m.deleted_at is null
        and m.created_at >= overlap_start
    ) < public.game_int('min_messages_each') then
      continue;
    end if;
    select greatest(g.first_at, r.first_at) into later_first
    from (
      select min(m.created_at) as first_at
      from public.messages m
      where m.room_id = visit.room_id and m.user_id = uid and m.deleted_at is null and m.created_at >= overlap_start
    ) g
    cross join (
      select min(m.created_at) as first_at
      from public.messages m
      where m.room_id = visit.room_id and m.user_id = person.member_id and m.deleted_at is null and m.created_at >= overlap_start
    ) r;
    if later_first <= now() - make_interval(secs => public.game_int('min_elapsed_seconds')) then
      user_id := person.member_id;
      return next;
    end if;
  end loop;
end;
$$;

create or replace function public.my_progress()
returns jsonb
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
  if not exists (select 1 from public.profiles where id = uid) then
    raise exception 'not_onboarded';
  end if;
  perform public.refresh_achievements(uid);
  return jsonb_build_object(
    'cp', coalesce((select cp from public.point_balances where user_id = uid), 0),
    'rp', coalesce((select rp from public.point_balances where user_id = uid), 0),
    'dampened', public.account_dampened(uid),
    'achievements', coalesce((
      select jsonb_agg(jsonb_build_object(
        'key', a.key,
        'title', a.title,
        'body', a.body,
        'unlocked_at', ua.unlocked_at
      ) order by ua.unlocked_at)
      from public.user_achievements ua
      join public.achievements a on a.key = ua.achievement_key
      where ua.user_id = uid
    ), '[]'::jsonb),
    'ledger', coalesce((
      select jsonb_agg(row_to_json(lines))
      from (
        select
          l.id,
          l.currency,
          l.amount,
          l.reason,
          l.created_at,
          case
            when a.giver_id = uid then recv.pseudonym
            else giv.pseudonym
          end as other_pseudonym,
          a.kind
        from public.point_ledger l
        left join public.acknowledgements a on a.id = l.acknowledgement_id
        left join public.profiles giv on giv.id = a.giver_id
        left join public.profiles recv on recv.id = a.receiver_id
        where l.user_id = uid
        order by l.created_at desc
        limit 20
      ) lines
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.note_cafe_opened()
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
  update public.profiles
  set cafe_opened_at = coalesce(cafe_opened_at, now()), updated_at = now()
  where id = uid;
  if not found then
    raise exception 'not_onboarded';
  end if;
  perform public.refresh_achievements(uid);
end;
$$;

create or replace function public.leave_room(p_visit uuid)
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
  update public.room_visits
  set left_at = coalesce(left_at, now())
  where id = p_visit
    and user_id = uid;
  if not found then
    raise exception 'visit_missing';
  end if;
  perform public.refresh_achievements(uid);
end;
$$;

create or replace function public.staff_freeze_points(p_user uuid, p_note text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.is_staff() then
    raise exception 'not_staff';
  end if;
  if p_user is null or note is null then
    raise exception 'invalid_sanction';
  end if;
  update public.profiles
  set status = 'points_frozen', updated_at = now()
  where id = p_user
    and status = 'active';
  if not found and not exists (
    select 1 from public.profiles where id = p_user and status = 'points_frozen'
  ) then
    raise exception 'not_active';
  end if;
  insert into public.moderation_actions (staff_id, target_user_id, action, note)
  values (uid, p_user, 'freeze_points', note);
end;
$$;

create or replace function public.staff_restore_earning(p_user uuid, p_note text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.is_staff() then
    raise exception 'not_staff';
  end if;
  if note is null then
    raise exception 'invalid_sanction';
  end if;
  update public.profiles
  set status = 'active', updated_at = now()
  where id = p_user
    and status = 'points_frozen';
  if not found then
    raise exception 'not_found';
  end if;
  insert into public.moderation_actions (staff_id, target_user_id, action, note)
  values (uid, p_user, 'restore', note);
end;
$$;

create or replace function public.staff_reverse_acknowledgement(p_ack uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  reason text := nullif(btrim(coalesce(p_reason, '')), '');
  row public.point_ledger;
begin
  if not public.is_staff() then
    raise exception 'not_staff';
  end if;
  if reason is null or reason not in ('harassment', 'farming', 'age_lock', 'cohort_review', 'ban') then
    raise exception 'invalid_sanction';
  end if;
  if not exists (select 1 from public.acknowledgements where id = p_ack) then
    raise exception 'not_found';
  end if;

  for row in
    select *
    from public.point_ledger
    where acknowledgement_id = p_ack
      and amount > 0
      and reversal_of is null
      and not exists (
        select 1 from public.point_ledger rev where rev.reversal_of = point_ledger.id
      )
  loop
    insert into public.point_ledger (user_id, currency, amount, reason, acknowledgement_id, reversal_of)
    values (row.user_id, row.currency, -row.amount, reason, p_ack, row.id);
  end loop;

  insert into public.moderation_actions (staff_id, target_user_id, action, note)
  select uid, a.giver_id, 'reverse_points', reason
  from public.acknowledgements a
  where a.id = p_ack;
end;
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
          r.reported_user_id,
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
    ), '[]'::jsonb),
    'acknowledgements', coalesce((
      select jsonb_agg(to_jsonb(a))
      from (
        select
          ak.id,
          ak.kind,
          ak.points_applied,
          ak.created_at,
          g.pseudonym as giver_pseudonym,
          r.pseudonym as receiver_pseudonym,
          exists (
            select 1 from public.point_ledger l
            where l.acknowledgement_id = ak.id
              and l.reversal_of is not null
          ) as reversed
        from public.acknowledgements ak
        join public.profiles g on g.id = ak.giver_id
        join public.profiles r on r.id = ak.receiver_id
        order by ak.created_at desc
        limit 20
      ) a
    ), '[]'::jsonb)
  );
end;
$$;

alter table public.acknowledgements enable row level security;
alter table public.point_ledger enable row level security;
alter table public.point_balances enable row level security;
alter table public.achievements enable row level security;
alter table public.user_achievements enable row level security;
alter table public.game_config enable row level security;
alter table public.moderation_actions enable row level security;

revoke all on public.acknowledgements from public, anon, authenticated;
revoke all on public.point_ledger from public, anon, authenticated;
revoke all on public.point_balances from public, anon, authenticated;
revoke all on public.achievements from public, anon, authenticated;
revoke all on public.user_achievements from public, anon, authenticated;
revoke all on public.game_config from public, anon, authenticated;
revoke all on public.moderation_actions from public, anon, authenticated;

grant select on public.acknowledgements to authenticated;
grant select on public.point_ledger to authenticated;
grant select on public.point_balances to authenticated;
grant select on public.user_achievements to authenticated;

create policy acknowledgements_select_own on public.acknowledgements
for select to authenticated
using (giver_id = auth.uid() or receiver_id = auth.uid());

create policy point_ledger_select_own on public.point_ledger
for select to authenticated
using (user_id = auth.uid());

create policy point_balances_select_own on public.point_balances
for select to authenticated
using (user_id = auth.uid());

create policy user_achievements_select_own on public.user_achievements
for select to authenticated
using (user_id = auth.uid());

revoke all on function public.game_int(text) from public, anon, authenticated;
revoke all on function public.apply_point_ledger() from public, anon, authenticated;
revoke all on function public.rebuild_point_balances() from public, anon, authenticated;
revoke all on function public.account_dampened(uuid) from public, anon, authenticated;
revoke all on function public.refresh_achievements(uuid) from public, anon, authenticated;
revoke all on function public.maybe_freeze_ring(uuid, uuid) from public, anon, authenticated;
revoke all on function public.ack_result(uuid, boolean, boolean, boolean, boolean, boolean, boolean, boolean) from public, anon, authenticated;

grant execute on function public.acknowledge(uuid, uuid, public.ack_kind, text) to authenticated;
grant execute on function public.list_ack_candidates(uuid) to authenticated;
grant execute on function public.my_progress() to authenticated;
grant execute on function public.note_cafe_opened() to authenticated;
grant execute on function public.staff_freeze_points(uuid, text) to authenticated;
grant execute on function public.staff_restore_earning(uuid, text) to authenticated;
grant execute on function public.staff_reverse_acknowledgement(uuid, text) to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.acknowledgements;
    alter publication supabase_realtime add table public.point_ledger;
    alter publication supabase_realtime add table public.point_balances;
  end if;
end $$;
