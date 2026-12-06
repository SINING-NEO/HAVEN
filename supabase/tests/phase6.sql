-- Phase 6 checks: two-account rooms, cohort isolation, block, report, and access revocation.
-- Run as the database owner against the local Supabase database:
--   docker exec -i supabase_db_HAVEN psql -U postgres -v ON_ERROR_STOP=1 -f - < supabase/tests/phase6.sql
-- Everything runs in one transaction that ends in ROLLBACK. No test account, flag change,
-- room window, or capacity change survives the run, and member data is never touched.

begin;

create temp table p6_ids (name text primary key, id uuid not null) on commit drop;

create function pg_temp.act(p_user uuid)
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claim.sub', p_user::text, true);
  perform set_config(
    'request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text,
    true
  );
end;
$$;

create function pg_temp.id(p_name text)
returns uuid
language sql
as $$
  select id from p6_ids where name = p_name;
$$;

create function pg_temp.make_member(p_key text, p_name text, p_avatar text, p_band public.age_band)
returns uuid
language plpgsql
as $$
declare
  uid uuid := gen_random_uuid();
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, confirmation_token, recovery_token,
    email_change_token_new, email_change
  )
  values (
    '00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated',
    'p6-' || p_key || '-' || substr(uid::text, 1, 8) || '@example.invalid', '', now(),
    '{"provider":"email","providers":["email"]}', '{}',
    now(), now(), '', '', '', ''
  );
  perform pg_temp.act(uid);
  perform public.complete_onboarding(
    p_name,
    p_avatar,
    p_band,
    jsonb_build_array(
      jsonb_build_object('document_key', 'terms', 'document_version', 'test'),
      jsonb_build_object('document_key', 'privacy', 'document_version', 'test'),
      jsonb_build_object('document_key', 'community_norms', 'document_version', 'test'),
      jsonb_build_object('document_key', 'safety_review', 'document_version', 'test')
    )
  );
  insert into p6_ids (name, id) values (p_key, uid);
  return uid;
end;
$$;

create function pg_temp.expect_error(p_user uuid, p_sql text, p_code text)
returns void
language plpgsql
as $$
declare
  succeeded boolean := false;
begin
  perform pg_temp.act(p_user);
  begin
    execute p_sql;
    succeeded := true;
  exception
    when others then
      if position(p_code in sqlerrm) = 0 then
        raise exception 'expected % from [%], got: %', p_code, p_sql, sqlerrm;
      end if;
  end;
  if succeeded then
    raise exception 'expected % from [%], but it succeeded', p_code, p_sql;
  end if;
end;
$$;

create function pg_temp.present(p_viewer uuid, p_room uuid, p_target uuid)
returns boolean
language plpgsql
as $$
begin
  perform pg_temp.act(p_viewer);
  return exists (select 1 from public.list_room_presence(p_room) p where p.user_id = p_target);
end;
$$;

create function pg_temp.sees_message(p_viewer uuid, p_room uuid, p_message uuid)
returns boolean
language plpgsql
as $$
begin
  perform pg_temp.act(p_viewer);
  return exists (select 1 from public.list_room_messages(p_room) m where m.id = p_message);
end;
$$;

create function pg_temp.open_visits(p_user uuid)
returns integer
language sql
as $$
  select count(*)::integer from public.room_visits where user_id = p_user and left_at is null;
$$;

-- Setup ------------------------------------------------------------------------

do $$
declare
  lounge uuid;
begin
  select id into lounge from public.rooms where slug = 'lounge';
  -- Clear real seats inside this transaction only, so capacity checks are exact.
  update public.room_visits set left_at = now() where room_id = lounge and left_at is null;
  delete from public.room_windows where room_id in (select id from public.rooms where slug = 'garden');
  insert into public.room_windows (room_id, starts_at, ends_at)
  values (lounge, now() - interval '1 hour', now() + interval '1 hour');
  update public.app_flags set value = 'false'::jsonb where key = 'y15_17_rooms_open';
  update public.rooms set capacity = 10, is_active = true where id = lounge;

  perform pg_temp.make_member('ada', 'Psix Ada', 'harbor', 'y18_25');
  perform pg_temp.make_member('ben', 'Psix Ben', 'kettle', 'y18_25');
  perform pg_temp.make_member('cal', 'Psix Cal', 'moss', 'y18_25');
  perform pg_temp.make_member('dee', 'Psix Dee', 'fern', 'y18_25');
  perform pg_temp.make_member('teen', 'Psix Tess', 'paper', 'y15_17');
  perform pg_temp.make_member('staff', 'Psix Sam', 'cup', 'y18_25');
  insert into public.staff_roles (user_id, note) values (pg_temp.id('staff'), 'phase6 test');
  raise notice 'setup: six members onboarded';
end $$;

-- 1. Two accounts share one open room ----------------------------------------

do $$
declare
  lounge uuid := (select id from public.rooms where slug = 'lounge');
  ada uuid := pg_temp.id('ada');
  ben uuid := pg_temp.id('ben');
  visit_a uuid;
  visit_b uuid;
  msg_a uuid;
  msg_b uuid;
begin
  perform pg_temp.act(ada);
  visit_a := (public.join_room('lounge', false)->>'visit_id')::uuid;
  perform pg_temp.act(ben);
  visit_b := (public.join_room('lounge', true)->>'visit_id')::uuid;
  insert into p6_ids values ('visit_a', visit_a), ('visit_b', visit_b);

  if not pg_temp.present(ada, lounge, ben) or not pg_temp.present(ben, lounge, ada) then
    raise exception '1.2 presence: both members should see each other';
  end if;
  if not pg_temp.present(ada, lounge, ada) then
    raise exception '1.2 presence: a member should see their own seat';
  end if;

  perform pg_temp.act(ada);
  msg_a := (public.send_room_message(visit_a, 'hello from ada')->>'message_id')::uuid;
  perform pg_temp.act(ben);
  msg_b := (public.send_room_message(visit_b, 'hello back from ben')->>'message_id')::uuid;
  insert into p6_ids values ('msg_a', msg_a), ('msg_b', msg_b);

  if not pg_temp.sees_message(ben, lounge, msg_a) or not pg_temp.sees_message(ada, lounge, msg_b) then
    raise exception '1.3 messages: each member should read the other';
  end if;

  perform pg_temp.act(ada);
  if (select listening_badge from public.list_room_presence(lounge) where user_id = ben) is not true then
    raise exception '1.2 presence: the badge a member chose should be shown in their own cohort';
  end if;
  raise notice '1 VERIFIED two members share presence and messages';
end $$;

-- 2. Leaving, rejoining, and stale seats ---------------------------------------

do $$
declare
  lounge uuid := (select id from public.rooms where slug = 'lounge');
  ada uuid := pg_temp.id('ada');
  ben uuid := pg_temp.id('ben');
  visit_b uuid := pg_temp.id('visit_b');
  later uuid;
begin
  perform pg_temp.act(ben);
  perform public.leave_room(visit_b);
  perform public.leave_room(visit_b);
  if pg_temp.present(ada, lounge, ben) then
    raise exception '2.4 leave: a member who left still appears';
  end if;
  perform pg_temp.act(ada);
  later := (public.send_room_message(pg_temp.id('visit_a'), 'still here')->>'message_id')::uuid;
  if not pg_temp.sees_message(ada, lounge, later) then
    raise exception '2.5 leave: the remaining member lost the room';
  end if;
  if pg_temp.sees_message(ben, lounge, later) then
    raise exception '2.4 leave: a member who left can still read new messages';
  end if;
  perform pg_temp.expect_error(ben, format('select public.heartbeat_visit(%L)', visit_b), 'visit_missing');
end $$;

do $$
declare
  lounge uuid := (select id from public.rooms where slug = 'lounge');
  ada uuid := pg_temp.id('ada');
  ben uuid := pg_temp.id('ben');
  cal uuid := pg_temp.id('cal');
  first_visit uuid;
  second_visit uuid;
  visit_c uuid;
begin
  perform pg_temp.expect_error(ada, format('select public.leave_room(%L)', pg_temp.id('visit_b')), 'visit_missing');

  perform pg_temp.act(ben);
  first_visit := (public.join_room('lounge', false)->>'visit_id')::uuid;
  second_visit := (public.join_room('lounge', false)->>'visit_id')::uuid;
  if pg_temp.open_visits(ben) <> 1 then
    raise exception '2.7 rejoin: expected one open visit, found %', pg_temp.open_visits(ben);
  end if;
  if (select left_at from public.room_visits where id = first_visit) is null then
    raise exception '2.7 rejoin: the earlier visit was not closed';
  end if;
  perform pg_temp.expect_error(ben, format('select public.send_room_message(%L, %L)', first_visit, 'old tab'), 'visit_missing');
  update p6_ids set id = second_visit where name = 'visit_b';

  update public.room_visits set last_heartbeat_at = now() - interval '2 minutes' where id = second_visit;
  if pg_temp.present(ada, lounge, ben) then
    raise exception '2.6 stale: a seat without a heartbeat for 2 minutes still appears';
  end if;
  perform pg_temp.act(ada);
  if (select seats_taken from public.lobby_rooms() where slug = 'lounge') <> 1 then
    raise exception '2.6 stale: lobby still counts the stale seat';
  end if;

  perform pg_temp.act(cal);
  visit_c := (public.join_room('lounge', false)->>'visit_id')::uuid;
  insert into p6_ids values ('visit_c', visit_c);
  if (select left_at from public.room_visits where id = second_visit) is null then
    raise exception '2.6 stale: the next join did not close the stale seat';
  end if;
  perform pg_temp.expect_error(ben, format('select public.heartbeat_visit(%L)', second_visit), 'visit_missing');

  perform pg_temp.act(ben);
  second_visit := (public.join_room('lounge', false)->>'visit_id')::uuid;
  update p6_ids set id = second_visit where name = 'visit_b';
  if pg_temp.open_visits(ben) <> 1 or not pg_temp.present(ada, lounge, ben) then
    raise exception '2.7 recover: rejoining after a stale seat should give one visible seat';
  end if;
  raise notice '2 VERIFIED leave, double leave, rejoin, stale seat cleanup, recovery';
end $$;

-- 3. Capacity and closed rooms ---------------------------------------------------

do $$
declare
  lounge uuid := (select id from public.rooms where slug = 'lounge');
  garden uuid := (select id from public.rooms where slug = 'garden');
  dee uuid := pg_temp.id('dee');
  ada uuid := pg_temp.id('ada');
begin
  update public.rooms set capacity = 3 where id = lounge;
  perform pg_temp.expect_error(dee, 'select public.join_room(''lounge'', false)', 'full');
  if pg_temp.open_visits(dee) <> 0 then
    raise exception '3.8 capacity: a rejected join left an open visit';
  end if;

  perform pg_temp.act(ada);
  if (select is_open from public.lobby_rooms() where slug = 'lounge') then
    raise exception '3.8 capacity: lobby shows a full room as open';
  end if;

  update public.room_visits set last_heartbeat_at = now() - interval '2 minutes'
  where id = pg_temp.id('visit_c');
  perform pg_temp.act(dee);
  insert into p6_ids values ('visit_d', (public.join_room('lounge', false)->>'visit_id')::uuid);
  update public.rooms set capacity = 10 where id = lounge;

  perform pg_temp.expect_error(ada, 'select public.join_room(''garden'', false)', 'outside_window');
  perform pg_temp.expect_error(ada, 'select public.join_room(''no-such-room'', false)', 'room_closed');
  update public.rooms set is_active = false where id = garden;
  insert into public.room_windows (room_id, starts_at, ends_at)
  values (garden, now() - interval '1 hour', now() + interval '1 hour');
  perform pg_temp.expect_error(ada, 'select public.join_room(''garden'', false)', 'room_closed');
  update public.rooms set is_active = true where id = garden;
  delete from public.room_windows where room_id = garden;
  raise notice '3 VERIFIED capacity rejects extra members, stale seats free capacity, closed rooms reject direct calls';
end $$;

-- 4. Cohort isolation -------------------------------------------------------------

do $$
declare
  lounge uuid := (select id from public.rooms where slug = 'lounge');
  ada uuid := pg_temp.id('ada');
  teen uuid := pg_temp.id('teen');
  visit_t uuid;
  msg_t uuid;
  n integer;
begin
  perform pg_temp.expect_error(teen, 'select public.join_room(''lounge'', false)', 'cohort_closed');
  perform pg_temp.act(teen);
  if (select cohort_closed from public.lobby_rooms() where slug = 'lounge') is not true then
    raise exception '4 closed flag: lobby should mark 15-17 rooms closed';
  end if;
  if (select seats_taken from public.lobby_rooms() where slug = 'lounge') <> 0 then
    raise exception '4 lobby: the 15-17 lobby counts 18-25 seats';
  end if;
  if exists (select 1 from public.list_room_presence(lounge)) then
    raise exception '4 presence: a 15-17 member without a seat can list presence';
  end if;
  if exists (select 1 from public.list_room_messages(lounge)) then
    raise exception '4 messages: a 15-17 member without a seat can read messages';
  end if;

  -- Open the younger rooms inside this transaction only, so both cohorts hold a seat.
  update public.app_flags set value = 'true'::jsonb where key = 'y15_17_rooms_open';
  perform pg_temp.act(teen);
  visit_t := (public.join_room('lounge', true)->>'visit_id')::uuid;
  msg_t := (public.send_room_message(visit_t, 'hello from the younger group')->>'message_id')::uuid;
  insert into p6_ids values ('visit_t', visit_t);

  if pg_temp.present(teen, lounge, ada) or pg_temp.present(ada, lounge, teen) then
    raise exception '4 presence: cohorts can see each other';
  end if;
  if pg_temp.sees_message(teen, lounge, pg_temp.id('msg_a')) or pg_temp.sees_message(ada, lounge, msg_t) then
    raise exception '4 messages: cohorts can read each other';
  end if;
  perform pg_temp.act(teen);
  if exists (
    select 1 from public.list_room_presence(lounge) p
    where p.pseudonym like 'Psix A%' or p.pseudonym like 'Psix B%'
  ) then
    raise exception '4 pseudonyms: room presence leaks an older pseudonym';
  end if;
  if (select seats_taken from public.lobby_rooms() where slug = 'lounge') <> 1 then
    raise exception '4 lobby: 15-17 seat count should include only the younger seat';
  end if;
  if exists (select 1 from public.list_ack_candidates(visit_t) c where c.user_id = ada) then
    raise exception '4 thanks: an older member is a thank-you candidate for a younger member';
  end if;

  perform pg_temp.expect_error(
    teen,
    format(
      'select public.report_user(%L, ''harassment'', null, %L, %L)',
      ada, pg_temp.id('msg_a'), lounge
    ),
    'message_not_visible'
  );

  -- Direct table reads as the authenticated role, through RLS.
  perform pg_temp.act(teen);
  set local role authenticated;
  select count(*) into n from public.room_visits where user_id = ada;
  if n <> 0 then raise exception '4 RLS: room_visits shows the other cohort'; end if;
  select count(*) into n from public.messages where user_id = ada;
  if n <> 0 then raise exception '4 RLS: messages shows the other cohort'; end if;
  select count(*) into n from public.profiles where id <> teen;
  if n <> 0 then raise exception '4 RLS: profiles shows another member'; end if;
  reset role;

  perform pg_temp.act(ada);
  set local role authenticated;
  select count(*) into n from public.room_visits where user_id = teen;
  if n <> 0 then raise exception '4 RLS: room_visits shows the younger cohort'; end if;
  select count(*) into n from public.messages where user_id = teen;
  if n <> 0 then raise exception '4 RLS: messages shows the younger cohort'; end if;
  reset role;

  perform pg_temp.act(teen);
  perform public.leave_room(visit_t);
  update public.app_flags set value = 'false'::jsonb where key = 'y15_17_rooms_open';
  raise notice '4 VERIFIED cohorts cannot see presence, messages, pseudonyms, or rows of the other cohort';
end $$;

-- 5. Private progress and session preferences -------------------------------------

do $$
declare
  ada uuid := pg_temp.id('ada');
  ben uuid := pg_temp.id('ben');
  n integer;
  progress jsonb;
begin
  insert into public.point_balances (user_id, cp, rp) values (ben, 7, 3)
  on conflict (user_id) do update set cp = 7, rp = 3;

  perform pg_temp.act(ada);
  progress := public.my_progress();
  if (progress->>'cp')::integer <> 0 then
    raise exception '5 progress: my_progress returned someone else''s balance';
  end if;
  perform pg_temp.expect_error(ada, format('select public.staff_read_balances(%L)', ben), 'not_staff');

  perform pg_temp.act(ada);
  set local role authenticated;
  select count(*) into n from public.point_balances where user_id = ben;
  if n <> 0 then raise exception '5 RLS: point_balances shows another member'; end if;
  select count(*) into n from public.point_ledger where user_id = ben;
  if n <> 0 then raise exception '5 RLS: point_ledger shows another member'; end if;
  select count(*) into n from public.barista_sessions where user_id = ben;
  if n <> 0 then raise exception '5 RLS: barista_sessions shows another member'; end if;
  select count(*) into n from public.room_visits where user_id = ben;
  if n = 0 then raise exception '5 RLS: roommates should see each other''s visit row'; end if;
  reset role;

  begin
    perform pg_temp.act(ada);
    set local role authenticated;
    perform preference_at_entry from public.room_visits where user_id = ben;
    reset role;
    raise exception '5 privacy: a roommate can select preference_at_entry';
  exception
    when insufficient_privilege then
      reset role;
  end;
  raise notice '5 VERIFIED balances, ledger, host sessions, and visit preferences stay private';
end $$;

-- 6. Block -----------------------------------------------------------------------

do $$
declare
  lounge uuid := (select id from public.rooms where slug = 'lounge');
  ada uuid := pg_temp.id('ada');
  ben uuid := pg_temp.id('ben');
  msg uuid;
  n integer;
begin
  perform pg_temp.act(ada);
  perform public.block_user(ben);
  perform public.block_user(ben);
  if (select count(*) from public.blocks where blocker_id = ada and blocked_id = ben) <> 1 then
    raise exception '6 block: repeated block should keep one row';
  end if;
  perform pg_temp.expect_error(ada, format('select public.block_user(%L)', ada), 'invalid_block');

  if pg_temp.present(ada, lounge, ben) or pg_temp.present(ben, lounge, ada) then
    raise exception '6 block: blocked members still see each other in presence';
  end if;
  perform pg_temp.act(ben);
  msg := (public.send_room_message(pg_temp.id('visit_b'), 'after the block')->>'message_id')::uuid;
  if pg_temp.sees_message(ada, lounge, msg) or pg_temp.sees_message(ben, lounge, pg_temp.id('msg_a')) then
    raise exception '6 block: blocked members still read each other';
  end if;
  if exists (select 1 from public.list_ack_candidates(pg_temp.id('visit_b')) c where c.user_id = ada) then
    raise exception '6 block: a blocked pair can still thank each other';
  end if;

  perform pg_temp.act(ben);
  set local role authenticated;
  select count(*) into n from public.blocks;
  if n <> 0 then raise exception '6 block: the blocked member can see who blocked them'; end if;
  reset role;
  perform pg_temp.act(ben);
  if exists (select 1 from public.list_my_blocks()) then
    raise exception '6 block: list_my_blocks shows the blocker to the blocked member';
  end if;
  if not pg_temp.present(ben, lounge, pg_temp.id('dee')) then
    raise exception '6 block: the blocked member lost unrelated presence';
  end if;

  perform pg_temp.act(ada);
  perform public.unblock_user(ben);
  if not pg_temp.present(ada, lounge, ben) or not pg_temp.sees_message(ada, lounge, msg) then
    raise exception '6 unblock: presence and messages did not return';
  end if;
  raise notice '6 VERIFIED block hides both ways, is idempotent, is invisible to the blocked member, and unblock restores';
end $$;

-- 7. Report ----------------------------------------------------------------------

do $$
declare
  lounge uuid := (select id from public.rooms where slug = 'lounge');
  ada uuid := pg_temp.id('ada');
  ben uuid := pg_temp.id('ben');
  staff uuid := pg_temp.id('staff');
  category public.report_category;
  report uuid;
  queue jsonb;
  item jsonb;
  n integer := 0;
begin
  foreach category in array enum_range(null::public.report_category) loop
    perform pg_temp.act(ada);
    report := public.report_user(ben, category, 'phase6 ' || category::text, pg_temp.id('msg_b'), lounge);
    n := n + 1;
    -- The hourly cap is five. Age earlier reports so every category can be filed once.
    update public.reports set created_at = now() - interval '2 hours'
    where reporter_id = ada and id <> report;
  end loop;

  perform pg_temp.act(staff);
  queue := public.staff_list_queue();
  for item in select * from jsonb_array_elements(queue->'reports') loop
    if item->>'reported_user_id' = ben::text and item->>'details' like 'phase6 %' then
      if item->>'message_body' is distinct from 'hello back from ben' then
        raise exception '7 queue: report lost its linked message';
      end if;
      if item->>'reporter_pseudonym' is distinct from 'Psix Ada' then
        raise exception '7 queue: report lost its reporter';
      end if;
    end if;
  end loop;
  if (
    select count(*) from jsonb_array_elements(queue->'reports') r
    where r->>'reported_user_id' = ben::text and r->>'details' like 'phase6 %'
  ) <> n then
    raise exception '7 queue: expected % reports in the staff queue', n;
  end if;

  perform pg_temp.expect_error(ada, 'select public.staff_list_queue()', 'not_staff');
  perform pg_temp.expect_error(ben, 'select public.staff_list_queue()', 'not_staff');
  perform pg_temp.act(ben);
  if exists (select 1 from public.list_my_reports()) then
    raise exception '7 privacy: the reported member can list reports about them';
  end if;
  begin
    perform pg_temp.act(ada);
    set local role authenticated;
    perform 1 from public.reports;
    reset role;
    raise exception '7 privacy: members can select the reports table';
  exception
    when insufficient_privilege then
      reset role;
  end;

  perform pg_temp.expect_error(ada, format('select public.report_user(%L, ''spam'', null, null, null)', ada), 'invalid_report');
  perform pg_temp.expect_error(
    ada,
    format('select public.report_user(%L, ''spam'', %L, null, null)', ben, repeat('x', 501)),
    'report_invalid'
  );
  perform pg_temp.expect_error(
    ada,
    format('select public.report_user(%L, ''spam'', null, %L, %L)', ben, pg_temp.id('msg_a'), lounge),
    'message_not_visible'
  );

  update public.reports set created_at = now() where reporter_id = ada;
  perform pg_temp.expect_error(
    ada,
    format('select public.report_user(%L, ''spam'', ''again'', null, %L)', ben, lounge),
    'rate_limited'
  );
  raise notice '7 VERIFIED all % categories reach staff with details and message, members cannot read the queue, limits hold', n;
end $$;

-- 8. Access is revoked when an account is no longer eligible ---------------------

do $$
declare
  lounge uuid := (select id from public.rooms where slug = 'lounge');
  ada uuid := pg_temp.id('ada');
  ben uuid := pg_temp.id('ben');
  cal uuid := pg_temp.id('cal');
  dee uuid := pg_temp.id('dee');
  visit_c uuid;
  visit_d uuid := pg_temp.id('visit_d');
  msg uuid;
begin
  perform pg_temp.act(cal);
  visit_c := (public.join_room('lounge', false)->>'visit_id')::uuid;

  -- Points frozen is an economy sanction only. Room access stays.
  update public.profiles set status = 'points_frozen' where id = cal;
  perform pg_temp.act(cal);
  perform public.heartbeat_visit(visit_c);
  if not pg_temp.present(ada, lounge, cal) then
    raise exception '8 frozen: points_frozen should keep the room seat';
  end if;
  update public.profiles set status = 'active' where id = cal;

  -- The Cafe host path changes status without going through a room function.
  perform public.barista_apply_account_effect(dee, null, null, 'phase6', 'cohort_review');
  if pg_temp.open_visits(dee) <> 0 then
    raise exception '8 review: cohort_review from the Cafe left an open room visit';
  end if;
  if pg_temp.present(ada, lounge, dee) then
    raise exception '8 review: a member under age review still appears in the room';
  end if;
  if pg_temp.sees_message(dee, lounge, pg_temp.id('msg_a')) then
    raise exception '8 review: a member under age review can still read the room';
  end if;
  perform pg_temp.expect_error(dee, format('select public.heartbeat_visit(%L)', visit_d), 'not_active');
  perform pg_temp.expect_error(dee, 'select public.join_room(''lounge'', false)', 'not_active');

  -- A staff status change made outside any member function.
  update public.profiles set status = 'suspended' where id = cal;
  if pg_temp.open_visits(cal) <> 0 or pg_temp.present(ada, lounge, cal) then
    raise exception '8 suspended: a suspended member kept the room seat';
  end if;
  if pg_temp.sees_message(cal, lounge, pg_temp.id('msg_a')) then
    raise exception '8 suspended: a suspended member can still read the room';
  end if;

  -- Even if a visit row were left open, an ineligible viewer reads nothing.
  update public.profiles set status = 'active' where id = cal;
  perform pg_temp.act(cal);
  visit_c := (public.join_room('lounge', false)->>'visit_id')::uuid;
  alter table public.profiles disable trigger user;
  update public.profiles set status = 'age_ineligible' where id = cal;
  alter table public.profiles enable trigger user;
  if pg_temp.sees_message(cal, lounge, pg_temp.id('msg_a')) or pg_temp.present(ada, lounge, cal) then
    raise exception '8 ineligible: an open visit row still grants reading or presence';
  end if;
  perform pg_temp.expect_error(cal, format('select public.heartbeat_visit(%L)', visit_c), 'not_active');
  raise notice '8 VERIFIED review, suspension, and ineligibility close seats and stop reading; points_frozen keeps rooms';
end $$;

do $$
begin
  raise notice 'phase6 all checks passed; rolling back';
end $$;

rollback;
