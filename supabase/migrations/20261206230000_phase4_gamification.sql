-- Phase 4. Points stay server-authored. Sensitive exchanges do not pay.
-- Farming thresholds live in game_config and are not readable by members.

do $$
declare
  cname text;
begin
  select conname into cname
  from pg_constraint
  where conrelid = 'public.point_ledger'::regclass
    and contype = 'c'
    and pg_get_constraintdef(oid) ilike '%cap_reached%';
  if cname is not null then
    execute format('alter table public.point_ledger drop constraint %I', cname);
  end if;

  select conname into cname
  from pg_constraint
  where conrelid = 'public.safety_patterns'::regclass
    and contype = 'c'
    and pg_get_constraintdef(oid) ilike '%list_name%';
  if cname is not null then
    execute format('alter table public.safety_patterns drop constraint %I', cname);
  end if;
end $$;

alter table public.point_ledger
  add constraint point_ledger_amount_check check (
    (amount > 0 and reversal_of is null)
    or (amount = 0 and reason in ('cap_reached', 'sensitive_withheld') and reversal_of is null)
    or (amount < 0 and reversal_of is not null)
  );

alter table public.safety_patterns
  add constraint safety_patterns_list_name_check check (
    list_name in ('crisis', 'method', 'sexual_block', 'diagnosis', 'trauma')
  );

insert into public.safety_patterns (list_name, pattern)
select v.list_name, v.pattern
from (
  values
    ('diagnosis', 'diagnos'),
    ('diagnosis', 'what disorder'),
    ('diagnosis', 'prescribe'),
    ('diagnosis', 'ptsd'),
    ('diagnosis', 'bipolar'),
    ('diagnosis', 'anxiety disorder'),
    ('diagnosis', 'depression'),
    ('trauma', 'my trauma'),
    ('trauma', 'was abused'),
    ('trauma', 'sexually assaulted')
) as v(list_name, pattern)
where not exists (
  select 1
  from public.safety_patterns sp
  where sp.list_name = v.list_name
    and sp.pattern = v.pattern
);

insert into public.game_config (key, value)
values
  ('fraud_ring_days', '5'::jsonb),
  ('fraud_window_days', '7'::jsonb),
  ('fraud_other_people_max', '1'::jsonb),
  ('fraud_clique_max', '4'::jsonb),
  ('fraud_clique_share_percent', '50'::jsonb),
  ('fraud_short_chars', '12'::jsonb),
  ('fraud_short_days', '3'::jsonb),
  ('fraud_repeat_notes', '4'::jsonb)
on conflict (key) do nothing;

create or replace function public.exchange_sensitive(
  p_note text,
  p_room uuid,
  p_a uuid,
  p_b uuid,
  p_since timestamptz
)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  sample text;
  found text;
begin
  if public.pattern_hit(p_note, 'crisis') or public.pattern_hit(p_note, 'method') then
    return 'crisis';
  end if;
  if public.pattern_hit(p_note, 'diagnosis') then
    return 'diagnosis';
  end if;
  if public.pattern_hit(p_note, 'trauma') then
    return 'trauma';
  end if;

  for sample in
    select m.body
    from public.messages m
    where m.room_id = p_room
      and m.user_id in (p_a, p_b)
      and m.deleted_at is null
      and m.created_at >= p_since
  loop
    if public.pattern_hit(sample, 'crisis') or public.pattern_hit(sample, 'method') then
      return 'crisis';
    end if;
    if found is null and public.pattern_hit(sample, 'diagnosis') then
      found := 'diagnosis';
    elsif found is null and public.pattern_hit(sample, 'trauma') then
      found := 'trauma';
    end if;
  end loop;
  return found;
end;
$$;

create or replace function public.maybe_freeze_ring(p_a uuid, p_b uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  window_days integer := coalesce(public.game_int('fraud_window_days'), 7);
  ring_days integer := coalesce(public.game_int('fraud_ring_days'), 5);
  other_max integer := coalesce(public.game_int('fraud_other_people_max'), 1);
  clique_max integer := coalesce(public.game_int('fraud_clique_max'), 4);
  share_percent integer := coalesce(public.game_int('fraud_clique_share_percent'), 50);
  short_chars integer := coalesce(public.game_int('fraud_short_chars'), 12);
  short_days integer := coalesce(public.game_int('fraud_short_days'), 3);
  repeat_notes integer := coalesce(public.game_int('fraud_repeat_notes'), 4);
  mutual_days integer;
  others_a integer;
  others_b integer;
  flag boolean := false;
  day_offset integer;
  day date;
  median_len numeric;
  latest_note text;
  streak integer := 0;
  person uuid;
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
      and a.utc_date > (timezone('utc', now()))::date - window_days
  ) days;

  if mutual_days >= ring_days then
    select count(distinct m2.user_id) into others_a
    from public.messages m
    join public.messages m2
      on m2.room_id = m.room_id
     and m2.user_id <> p_a
     and m2.created_at > now() - make_interval(days => window_days)
    where m.user_id = p_a
      and m.created_at > now() - make_interval(days => window_days);

    select count(distinct m2.user_id) into others_b
    from public.messages m
    join public.messages m2
      on m2.room_id = m.room_id
     and m2.user_id <> p_b
     and m2.created_at > now() - make_interval(days => window_days)
    where m.user_id = p_b
      and m.created_at > now() - make_interval(days => window_days);

    if coalesce(others_a, 0) <= other_max and coalesce(others_b, 0) <= other_max then
      flag := true;
    end if;
  end if;

  for day_offset in 0..(short_days - 1) loop
    day := (timezone('utc', now()))::date - day_offset;
    if not exists (
      select 1
      from public.acknowledgements
      where points_applied
        and utc_date = day
        and (
          (giver_id = p_a and receiver_id = p_b)
          or (giver_id = p_b and receiver_id = p_a)
        )
    ) then
      exit;
    end if;
    select percentile_cont(0.5) within group (order by char_length(m.body))
    into median_len
    from public.messages m
    where m.deleted_at is null
      and m.user_id in (p_a, p_b)
      and (m.created_at at time zone 'utc')::date = day;
    if median_len is null or median_len >= short_chars then
      exit;
    end if;
    streak := streak + 1;
  end loop;
  if streak >= short_days then
    flag := true;
  end if;

  select note into latest_note
  from public.acknowledgements
  where note is not null
    and (
      (giver_id = p_a and receiver_id = p_b)
      or (giver_id = p_b and receiver_id = p_a)
    )
  order by created_at desc
  limit 1;
  if latest_note is not null and (
    select count(distinct giver_id)
    from public.acknowledgements
    where note is not null
      and md5(lower(btrim(note))) = md5(lower(btrim(latest_note)))
      and created_at > now() - make_interval(days => window_days)
  ) >= repeat_notes then
    flag := true;
  end if;

  foreach person in array array[p_a, p_b] loop
    if exists (
      with earned as (
        select a.giver_id, sum(l.amount) as amt
        from public.point_ledger l
        join public.acknowledgements a on a.id = l.acknowledgement_id
        where l.user_id = person
          and l.currency = 'cp'
          and l.amount > 0
          and l.created_at > now() - make_interval(days => window_days)
        group by a.giver_id
      ),
      totals as (
        select coalesce(sum(amt), 0) as total, count(*) as givers from earned
      )
      select 1
      from totals
      where total > 0
        and givers >= 2
        and givers + 1 <= clique_max
        and not exists (
          select 1
          from earned e
          where (
            select coalesce(sum(l.amount), 0)
            from public.point_ledger l
            where l.user_id = e.giver_id
              and l.currency = 'cp'
              and l.amount > 0
              and l.created_at > now() - make_interval(days => window_days)
          ) = 0
          or (
            select coalesce(sum(l.amount), 0)
            from public.point_ledger l
            join public.acknowledgements a on a.id = l.acknowledgement_id
            where l.user_id = e.giver_id
              and l.currency = 'cp'
              and l.amount > 0
              and l.created_at > now() - make_interval(days => window_days)
              and a.giver_id in (select giver_id from earned union select person)
          ) * 100 < (
            select coalesce(sum(l.amount), 0)
            from public.point_ledger l
            where l.user_id = e.giver_id
              and l.currency = 'cp'
              and l.amount > 0
              and l.created_at > now() - make_interval(days => window_days)
          ) * share_percent
        )
    ) then
      flag := true;
    end if;
  end loop;

  if not flag then
    return;
  end if;

  with flipped as (
    update public.profiles
    set status = 'points_frozen', updated_at = now()
    where id in (p_a, p_b)
      and status = 'active'
    returning id
  )
  insert into public.safety_events (user_id, source, severity, action_taken)
  select id, 'fraud', 'review', 'points_frozen'
  from flipped;
end;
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
  sensitive text;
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

  sensitive := public.exchange_sensitive(note, visit.room_id, uid, p_receiver, overlap_start);
  if sensitive is not null then
    cp_amount := 0;
    rp_amount := 0;
    if sensitive = 'crisis' then
      crisis := true;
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
    case when sensitive is not null then 'sensitive_withheld' when cp_amount = 0 then 'cap_reached' else 'acknowledgement' end,
    ack_id
  );
  insert into public.point_ledger (user_id, currency, amount, reason, acknowledgement_id)
  values (
    uid,
    'rp',
    rp_amount,
    case when sensitive is not null then 'sensitive_withheld' when rp_amount = 0 then 'cap_reached' else 'acknowledgement' end,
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

  return public.ack_result(ack_id, false, cp_amount > 0 or rp_amount > 0, crisis, false, false, sensitive is not null, false);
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


create or replace function public.staff_read_balances(p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if not public.is_staff() then
    raise exception 'not_staff';
  end if;
  if p_user is null or not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'not_found';
  end if;
  insert into public.moderation_actions (staff_id, target_user_id, action, note)
  values (uid, p_user, 'view_balances', 'Staff opened private progress while reviewing.');
  return jsonb_build_object(
    'cp', coalesce((select cp from public.point_balances where user_id = p_user), 0),
    'rp', coalesce((select rp from public.point_balances where user_id = p_user), 0),
    'status', (select status from public.profiles where id = p_user)
  );
end;
$$;

revoke all on function public.exchange_sensitive(text, uuid, uuid, uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.staff_read_balances(uuid) from public, anon;
grant execute on function public.staff_read_balances(uuid) to authenticated;
