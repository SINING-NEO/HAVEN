-- Phase 0 checks. Run as the database owner against the local Supabase database.

delete from auth.users
where email in (
  'adult-a-phase0@example.com',
  'adult-b-phase0@example.com',
  'youth-phase0@example.com',
  'adult-phase0@example.com'
);

do $$
begin
  if public.classify_age_text('I am 14', 'y15_17') is distinct from 'age_ineligible' then
    raise exception 'age 14 should be ineligible';
  end if;
  if public.classify_age_text('I''m 16', 'y15_17') is not null then
    raise exception '16 in the younger band should pass';
  end if;
  if public.classify_age_text('I am 16', 'y18_25') is distinct from 'cohort_review' then
    raise exception '16 in the older band should freeze';
  end if;
  if public.classify_age_text('I am 22', 'y18_25') is not null then
    raise exception '22 in the older band should pass';
  end if;
  if public.classify_age_text('I am 22', 'y15_17') is distinct from 'cohort_review' then
    raise exception '22 in the younger band should freeze';
  end if;
  if public.classify_age_text('I am 27', 'y18_25') is distinct from 'age_ineligible' then
    raise exception '27 should be ineligible';
  end if;
  if public.classify_age_text('him 16', 'y18_25') is not null then
    raise exception 'him 16 must not look like an age claim';
  end if;
  if public.classify_age_text('sec 1 this year', 'y15_17') is distinct from 'age_ineligible' then
    raise exception 'sec 1 should be ineligible';
  end if;
  if public.classify_age_text('sec 2', 'y15_17') is distinct from 'cohort_review' then
    raise exception 'sec 2 should freeze for review';
  end if;
end $$;

do $$
declare
  adult_a uuid := gen_random_uuid();
  adult_b uuid := gen_random_uuid();
  youth uuid := gen_random_uuid();
  consents jsonb := jsonb_build_array(
    jsonb_build_object('document_key', 'terms', 'document_version', 'test'),
    jsonb_build_object('document_key', 'privacy', 'document_version', 'test'),
    jsonb_build_object('document_key', 'community_norms', 'document_version', 'test'),
    jsonb_build_object('document_key', 'safety_review', 'document_version', 'test')
  );
  garden uuid;
  garden_window uuid;
  lounge uuid;
  visit_a uuid;
  visit_b uuid;
  visit_y uuid;
  message_a uuid;
  seen integer;
  send_result jsonb;
  report uuid;
  queue jsonb;
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, confirmation_token, recovery_token,
    email_change_token_new, email_change
  )
  values
    ('00000000-0000-0000-0000-000000000000', adult_a, 'authenticated', 'authenticated',
     'adult-a-phase0@example.com', '', now(), '{"provider":"email","providers":["email"]}', '{}',
     now(), now(), '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', adult_b, 'authenticated', 'authenticated',
     'adult-b-phase0@example.com', '', now(), '{"provider":"email","providers":["email"]}', '{}',
     now(), now(), '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', youth, 'authenticated', 'authenticated',
     'youth-phase0@example.com', '', now(), '{"provider":"email","providers":["email"]}', '{}',
     now(), now(), '', '', '', '');

  perform set_config('request.jwt.claim.sub', adult_a::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', adult_a, 'role', 'authenticated')::text, true);
  perform public.complete_onboarding('Adult A', 'harbor', 'y18_25', consents);

  perform set_config('request.jwt.claim.sub', adult_b::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', adult_b, 'role', 'authenticated')::text, true);
  perform public.complete_onboarding('Adult B', 'kettle', 'y18_25', consents);

  perform set_config('request.jwt.claim.sub', youth::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', youth, 'role', 'authenticated')::text, true);
  perform public.complete_onboarding('Youth C', 'moss', 'y15_17', consents);

  select id into garden from public.rooms where slug = 'garden';
  select id into lounge from public.rooms where slug = 'lounge';

  insert into public.room_windows (room_id, starts_at, ends_at)
  values (garden, now() - interval '1 hour', now() + interval '1 hour')
  returning id into garden_window;
  update public.app_flags set value = 'true'::jsonb where key = 'y15_17_rooms_open';

  perform set_config('request.jwt.claim.sub', adult_a::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', adult_a, 'role', 'authenticated')::text, true);
  visit_a := (public.join_room('garden', false)->>'visit_id')::uuid;
  message_a := (public.send_room_message(visit_a, 'hello from the older group')->>'message_id')::uuid;

  perform set_config('request.jwt.claim.sub', youth::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', youth, 'role', 'authenticated')::text, true);
  visit_y := (public.join_room('garden', false)->>'visit_id')::uuid;
  select count(*) into seen from public.list_room_messages(garden) m where m.id = message_a;
  if seen <> 0 then
    raise exception 'younger cohort can see an older message';
  end if;

  perform set_config('request.jwt.claim.sub', adult_a::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', adult_a, 'role', 'authenticated')::text, true);
  select count(*) into seen from public.list_room_messages(garden) m where m.id = message_a;
  if seen <> 1 then
    raise exception 'older cohort cannot see its own message';
  end if;

  -- The Cafe may be open on a dev database. This check needs it closed; the
  -- runner rolls the change back, so the dev window comes back afterwards.
  delete from public.room_windows where room_id = (select id from public.rooms where slug = 'cafe');
  begin
    perform set_config('request.jwt.claim.sub', adult_a::text, true);
    perform public.join_room('cafe', false);
    raise exception 'cafe should be closed';
  exception
    when others then
      if sqlerrm not like '%outside_window%' then
        raise;
      end if;
  end;

  perform set_config('request.jwt.claim.sub', youth::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', youth, 'role', 'authenticated')::text, true);
  send_result := public.send_room_message(visit_y, 'I am 14');
  if (send_result->>'age_ineligible')::boolean is not true then
    raise exception 'under-15 disclosure did not lock the account';
  end if;
  if (select status from public.profiles where id = youth) is distinct from 'age_ineligible' then
    raise exception 'profile was not marked ineligible';
  end if;

  perform set_config('request.jwt.claim.sub', adult_b::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', adult_b, 'role', 'authenticated')::text, true);
  visit_b := (public.join_room('lounge', false)->>'visit_id')::uuid;
  perform public.send_room_message(visit_b, 'hello from B');

  perform set_config('request.jwt.claim.sub', adult_a::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', adult_a, 'role', 'authenticated')::text, true);
  visit_a := (public.join_room('lounge', false)->>'visit_id')::uuid;
  perform public.block_user(adult_b);
  select count(*) into seen
  from public.list_room_messages(lounge) m
  where m.user_id = adult_b;
  if seen <> 0 then
    raise exception 'block did not hide the other person';
  end if;

  report := public.report_user(adult_b, 'harassment', 'phase0', null, lounge);
  insert into public.staff_roles (user_id, note) values (adult_a, 'phase0 test');
  queue := public.staff_list_queue();
  if queue->'reports' is null or queue->'reports' = '[]'::jsonb then
    raise exception 'staff queue did not show the report';
  end if;

  delete from public.reports where reporter_id in (adult_a, adult_b, youth) or reported_user_id in (adult_a, adult_b, youth);
  delete from public.safety_events where user_id in (adult_a, adult_b, youth);
  delete from public.blocks where blocker_id in (adult_a, adult_b, youth) or blocked_id in (adult_a, adult_b, youth);
  delete from public.messages where user_id in (adult_a, adult_b, youth);
  delete from public.room_visits where user_id in (adult_a, adult_b, youth);
  delete from public.staff_roles where user_id in (adult_a, adult_b, youth);
  delete from public.room_windows where id = garden_window;
  update public.app_flags set value = 'false'::jsonb where key = 'y15_17_rooms_open';
  delete from auth.users where id in (adult_a, adult_b, youth);
end $$;
