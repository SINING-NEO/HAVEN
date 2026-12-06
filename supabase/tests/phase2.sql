-- Phase 2 checks. Two members, one other cohort, and one moderator.
-- Run as the database owner: psql against the local Supabase database.

do $$
declare
  ada uuid := gen_random_uuid();
  bea uuid := gen_random_uuid();
  dee uuid := gen_random_uuid();
  cal uuid := gen_random_uuid();
  staffer uuid := gen_random_uuid();
  consents jsonb := jsonb_build_array(
    jsonb_build_object('document_key', 'terms', 'document_version', 'test'),
    jsonb_build_object('document_key', 'privacy', 'document_version', 'test'),
    jsonb_build_object('document_key', 'community_norms', 'document_version', 'test'),
    jsonb_build_object('document_key', 'safety_review', 'document_version', 'test')
  );
  study uuid;
  campfire uuid;
  study_window uuid;
  campfire_window uuid;
  visit_ada uuid;
  visit_bea uuid;
  visit_dee uuid;
  visit_staff uuid;
  result jsonb;
  heavy integer;
  bland integer;
  seen integer;
  ack uuid;
  progress jsonb;
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, confirmation_token, recovery_token,
    email_change_token_new, email_change
  )
  values
    ('00000000-0000-0000-0000-000000000000', ada, 'authenticated', 'authenticated',
     'phase2-ada@example.com', '', now(), '{"provider":"email","providers":["email"]}', '{}',
     now(), now(), '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', bea, 'authenticated', 'authenticated',
     'phase2-bea@example.com', '', now(), '{"provider":"email","providers":["email"]}', '{}',
     now(), now(), '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', dee, 'authenticated', 'authenticated',
     'phase2-dee@example.com', '', now(), '{"provider":"email","providers":["email"]}', '{}',
     now(), now(), '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', cal, 'authenticated', 'authenticated',
     'phase2-cal@example.com', '', now(), '{"provider":"email","providers":["email"]}', '{}',
     now(), now(), '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', staffer, 'authenticated', 'authenticated',
     'phase2-staff@example.com', '', now(), '{"provider":"email","providers":["email"]}', '{}',
     now(), now(), '', '', '', '');

  perform set_config('request.jwt.claim.sub', ada::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', ada, 'role', 'authenticated')::text, true);
  perform public.complete_onboarding('P2Ada', 'harbor', 'y18_25', consents);
  perform public.note_cafe_opened();

  perform set_config('request.jwt.claim.sub', bea::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', bea, 'role', 'authenticated')::text, true);
  perform public.complete_onboarding('P2Bea', 'kettle', 'y18_25', consents);

  perform set_config('request.jwt.claim.sub', dee::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', dee, 'role', 'authenticated')::text, true);
  perform public.complete_onboarding('P2Dee', 'moss', 'y18_25', consents);

  perform set_config('request.jwt.claim.sub', cal::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', cal, 'role', 'authenticated')::text, true);
  perform public.complete_onboarding('P2Cal', 'lantern', 'y15_17', consents);

  perform set_config('request.jwt.claim.sub', staffer::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', staffer, 'role', 'authenticated')::text, true);
  perform public.complete_onboarding('P2Staff', 'paper', 'y18_25', consents);
  insert into public.staff_roles (user_id, note) values (staffer, 'phase2 test');

  select id into study from public.rooms where slug = 'study';
  select id into campfire from public.rooms where slug = 'campfire';
  insert into public.room_windows (room_id, starts_at, ends_at)
  values (study, now() - interval '1 hour', now() + interval '2 hours')
  returning id into study_window;
  insert into public.room_windows (room_id, starts_at, ends_at)
  values (campfire, now() - interval '1 hour', now() + interval '2 hours')
  returning id into campfire_window;

  perform set_config('request.jwt.claim.sub', ada::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', ada, 'role', 'authenticated')::text, true);
  visit_ada := (public.join_room('lounge', false)->>'visit_id')::uuid;
  perform public.send_room_message(visit_ada, 'Exam week has been awful and I feel crushed');
  perform public.send_room_message(visit_ada, 'I am still here though');

  perform set_config('request.jwt.claim.sub', bea::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', bea, 'role', 'authenticated')::text, true);
  visit_bea := (public.join_room('lounge', false)->>'visit_id')::uuid;
  perform public.send_room_message(visit_bea, 'That sounds like a lot to carry');
  perform public.send_room_message(visit_bea, 'You do not have to explain it');

  if exists (select 1 from public.point_ledger where user_id in (ada, bea)) then
    raise exception 'messages created points';
  end if;

  begin
    perform set_config('request.jwt.claim.sub', ada::text, true);
    perform set_config('request.jwt.claims', json_build_object('sub', ada, 'role', 'authenticated')::text, true);
    perform public.acknowledge(visit_ada, bea, 'heard', null);
    raise exception 'time gate allowed an immediate acknowledgement';
  exception
    when others then
      if sqlerrm not like '%too_soon%' then
        raise;
      end if;
  end;

  begin
    perform set_config('request.jwt.claim.sub', cal::text, true);
    perform set_config('request.jwt.claims', json_build_object('sub', cal, 'role', 'authenticated')::text, true);
    perform public.acknowledge(visit_ada, ada, 'heard', null);
    raise exception 'cross-cohort acknowledgement was allowed';
  exception
    when others then
      if sqlerrm not like '%cohort%' then
        raise;
      end if;
  end;

  update public.room_visits
  set joined_at = now() - interval '20 minutes'
  where user_id in (ada, bea);
  update public.messages
  set created_at = now() - interval '10 minutes'
  where user_id in (ada, bea);

  perform set_config('request.jwt.claim.sub', ada::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', ada, 'role', 'authenticated')::text, true);
  result := public.acknowledge(visit_ada, bea, 'heard', null);
  if (result->>'points_applied')::boolean is not true then
    raise exception 'first acknowledgement did not pay';
  end if;
  ack := (result->>'acknowledgement_id')::uuid;
  heavy := (select cp from public.point_balances where user_id = bea);
  if heavy <> 6 then
    raise exception 'dampened heard CP should be 6, got %', heavy;
  end if;
  if (select rp from public.point_balances where user_id = ada) <> 2 then
    raise exception 'dampened RP should be 2';
  end if;

  result := public.acknowledge(visit_ada, bea, 'kindness', null);
  if (result->>'already_sent')::boolean is not true then
    raise exception 'second acknowledgement was not idempotent';
  end if;
  if (select cp from public.point_balances where user_id = bea) <> heavy then
    raise exception 'double submit changed the balance';
  end if;
  if (select count(*) from public.acknowledgements where giver_id = ada and receiver_id = bea) <> 1 then
    raise exception 'pair cap stored two rows';
  end if;

  perform set_config('request.jwt.claim.sub', dee::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', dee, 'role', 'authenticated')::text, true);
  visit_dee := (public.join_room('lounge', false)->>'visit_id')::uuid;
  perform public.send_room_message(visit_dee, 'ok');
  perform public.send_room_message(visit_dee, 'thanks');

  perform set_config('request.jwt.claim.sub', staffer::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', staffer, 'role', 'authenticated')::text, true);
  visit_staff := (public.join_room('lounge', false)->>'visit_id')::uuid;
  perform public.send_room_message(visit_staff, 'hello');
  perform public.send_room_message(visit_staff, 'still here');

  update public.room_visits
  set joined_at = now() - interval '20 minutes'
  where id in (visit_dee, visit_staff);
  update public.messages
  set created_at = now() - interval '10 minutes'
  where user_id in (dee, staffer);

  result := public.acknowledge(visit_staff, dee, 'heard', null);
  if (result->>'points_applied')::boolean is not true then
    raise exception 'bland acknowledgement did not pay';
  end if;
  bland := (select cp from public.point_balances where user_id = dee);
  if bland is distinct from heavy then
    raise exception 'emotional wording changed the points';
  end if;

  update public.game_config
  set value = '6'::jsonb
  where key = 'daily_cp_cap';
  perform set_config('request.jwt.claim.sub', dee::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', dee, 'role', 'authenticated')::text, true);
  result := public.acknowledge(visit_dee, bea, 'heard', null);
  update public.game_config
  set value = '48'::jsonb
  where key = 'daily_cp_cap';
  if (result->>'cap_reached')::boolean is not true or (result->>'points_applied')::boolean then
    raise exception 'daily cap still paid points';
  end if;
  if (select cp from public.point_balances where user_id = bea) <> heavy then
    raise exception 'cap let the balance grow';
  end if;

  perform set_config('request.jwt.claim.sub', bea::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', bea, 'role', 'authenticated')::text, true);
  perform public.acknowledge(visit_bea, ada, 'presence', null);
  if not exists (
    select 1 from public.user_achievements
    where user_id = ada and achievement_key = 'both_sides'
  ) then
    raise exception 'both_sides did not unlock';
  end if;

  perform set_config('request.jwt.claim.sub', ada::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', ada, 'role', 'authenticated')::text, true);
  progress := public.my_progress();
  if (progress->>'cp')::integer <> (select cp from public.point_balances where user_id = ada) then
    raise exception 'progress leaked or mismatched Ada balance';
  end if;
  if progress::text like '%' || bea::text || '%' then
    raise exception 'progress payload included the other account id';
  end if;

  perform set_config('request.jwt.claim.sub', bea::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', bea, 'role', 'authenticated')::text, true);
  progress := public.my_progress();
  if (progress->>'rp')::integer <> (select rp from public.point_balances where user_id = bea) then
    raise exception 'Bea progress showed someone else''s receptiveness';
  end if;

  begin
    perform public.staff_freeze_points(ada, 'member attempt');
    raise exception 'member froze points';
  exception
    when others then
      if sqlerrm not like '%not_staff%' then
        raise;
      end if;
  end;

  perform set_config('request.jwt.claim.sub', staffer::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', staffer, 'role', 'authenticated')::text, true);
  perform public.staff_reverse_acknowledgement(ack, 'farming');
  if (select cp from public.point_balances where user_id = bea) <> 0 then
    raise exception 'reversal did not remove contribution';
  end if;
  if (select rp from public.point_balances where user_id = ada) <> 0 then
    raise exception 'reversal did not remove receptiveness';
  end if;
  perform public.staff_reverse_acknowledgement(ack, 'farming');
  if (select count(*) from public.point_ledger where acknowledgement_id = ack and amount < 0) <> 2 then
    raise exception 'reversal duplicated ledger rows';
  end if;

  execute 'set local role authenticated';
  perform set_config('request.jwt.claim.sub', bea::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', bea, 'role', 'authenticated')::text, true);
  select count(*) into seen from public.point_balances;
  if seen <> 1 then
    raise exception 'Bea can see % balance rows', seen;
  end if;
  select count(*) into seen from public.point_balances where user_id = ada;
  if seen <> 0 then
    raise exception 'Bea read Ada balance';
  end if;
  begin
    insert into public.point_ledger (user_id, currency, amount, reason)
    values (bea, 'cp', 100, 'forged');
    raise exception 'member inserted a ledger row';
  exception
    when insufficient_privilege then
      null;
  end;
  begin
    update public.point_balances set cp = 999 where user_id = bea;
    raise exception 'member updated a balance';
  exception
    when insufficient_privilege then
      null;
  end;
  execute 'reset role';

  execute 'set local role anon';
  begin
    perform count(*) from public.point_balances;
    raise exception 'anon read balances';
  exception
    when insufficient_privilege then
      null;
  end;
  execute 'reset role';

  perform set_config('request.jwt.claim.sub', ada::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', ada, 'role', 'authenticated')::text, true);
  perform public.join_room('study', false);
  perform public.join_room('campfire', false);
  perform public.refresh_achievements(ada);
  if not exists (
    select 1 from public.user_achievements
    where user_id = ada and achievement_key in ('arrived', 'places')
    group by user_id
    having count(*) = 2
  ) then
    raise exception 'arrived or places did not unlock';
  end if;

  update public.room_visits
  set joined_at = now() - interval '3 days',
      left_at = now() - interval '3 days' + interval '10 minutes'
  where user_id = ada and room_id = study;
  update public.room_visits
  set joined_at = now() - interval '2 days',
      left_at = now() - interval '2 days' + interval '10 minutes'
  where user_id = ada and room_id = campfire;
  update public.room_visits
  set joined_at = now() - interval '1 day',
      left_at = coalesce(left_at, now() - interval '1 day' + interval '10 minutes')
  where user_id = ada and room_id = (select id from public.rooms where slug = 'lounge');
  perform public.refresh_achievements(ada);
  if not exists (
    select 1 from public.user_achievements
    where user_id = ada and achievement_key = 'showed_up'
  ) then
    raise exception 'showed_up did not unlock';
  end if;

  delete from public.moderation_actions where staff_id = staffer or target_user_id in (ada, bea, dee, cal, staffer);
  delete from public.safety_events where user_id in (ada, bea, dee, cal, staffer);
  delete from public.point_ledger where user_id in (ada, bea, dee, cal, staffer);
  delete from public.acknowledgements where giver_id in (ada, bea, dee, cal, staffer) or receiver_id in (ada, bea, dee, cal, staffer);
  delete from public.point_balances where user_id in (ada, bea, dee, cal, staffer);
  delete from public.user_achievements where user_id in (ada, bea, dee, cal, staffer);
  delete from public.reports where reporter_id in (ada, bea, dee, cal, staffer) or reported_user_id in (ada, bea, dee, cal, staffer);
  delete from public.blocks where blocker_id in (ada, bea, dee, cal, staffer) or blocked_id in (ada, bea, dee, cal, staffer);
  delete from public.messages where user_id in (ada, bea, dee, cal, staffer);
  delete from public.room_visits where user_id in (ada, bea, dee, cal, staffer);
  delete from public.staff_roles where user_id in (ada, bea, dee, cal, staffer);
  delete from public.room_windows where id in (study_window, campfire_window);
  delete from auth.users where id in (ada, bea, dee, cal, staffer);
end $$;
