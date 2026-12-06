-- Phase 4 checks. Sensitive exchanges do not pay. Amounts come from server config.
-- Fixture text is not copied into exception messages.

do $$
declare
  ada uuid := gen_random_uuid();
  bea uuid := gen_random_uuid();
  cay uuid := gen_random_uuid();
  staffer uuid := gen_random_uuid();
  consents jsonb := jsonb_build_array(
    jsonb_build_object('document_key', 'terms', 'document_version', 'test'),
    jsonb_build_object('document_key', 'privacy', 'document_version', 'test'),
    jsonb_build_object('document_key', 'community_norms', 'document_version', 'test'),
    jsonb_build_object('document_key', 'safety_review', 'document_version', 'test')
  );
  visit_ada uuid;
  visit_bea uuid;
  visit_cay uuid;
  result jsonb;
  before_cp integer;
  before_rp integer;
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, confirmation_token, recovery_token,
    email_change_token_new, email_change
  )
  values
    ('00000000-0000-0000-0000-000000000000', ada, 'authenticated', 'authenticated',
     'phase4-ada@example.com', '', now(), '{"provider":"email","providers":["email"]}', '{}',
     now(), now(), '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', bea, 'authenticated', 'authenticated',
     'phase4-bea@example.com', '', now(), '{"provider":"email","providers":["email"]}', '{}',
     now(), now(), '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', cay, 'authenticated', 'authenticated',
     'phase4-cay@example.com', '', now(), '{"provider":"email","providers":["email"]}', '{}',
     now(), now(), '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', staffer, 'authenticated', 'authenticated',
     'phase4-staff@example.com', '', now(), '{"provider":"email","providers":["email"]}', '{}',
     now(), now(), '', '', '', '');

  perform set_config('request.jwt.claim.sub', ada::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', ada, 'role', 'authenticated')::text, true);
  perform public.complete_onboarding('P4Ada', 'harbor', 'y18_25', consents);

  perform set_config('request.jwt.claim.sub', bea::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', bea, 'role', 'authenticated')::text, true);
  perform public.complete_onboarding('P4Bea', 'kettle', 'y18_25', consents);

  perform set_config('request.jwt.claim.sub', cay::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', cay, 'role', 'authenticated')::text, true);
  perform public.complete_onboarding('P4Cay', 'moss', 'y18_25', consents);

  perform set_config('request.jwt.claim.sub', staffer::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', staffer, 'role', 'authenticated')::text, true);
  perform public.complete_onboarding('P4Staff', 'paper', 'y18_25', consents);
  insert into public.staff_roles (user_id, note) values (staffer, 'phase4 test');

  update public.game_config set value = '0'::jsonb where key = 'min_elapsed_seconds';

  perform set_config('request.jwt.claim.sub', ada::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', ada, 'role', 'authenticated')::text, true);
  visit_ada := (public.join_room('lounge', false)->>'visit_id')::uuid;
  perform public.send_room_message(visit_ada, 'hello from the counter');
  perform public.send_room_message(visit_ada, 'glad the evening is quiet');

  perform set_config('request.jwt.claim.sub', bea::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', bea, 'role', 'authenticated')::text, true);
  visit_bea := (public.join_room('lounge', false)->>'visit_id')::uuid;
  perform public.send_room_message(visit_bea, 'hello back');
  perform public.send_room_message(visit_bea, 'quiet is fine');

  begin
    perform public.acknowledge(visit_bea, bea, 'heard', null);
    raise exception 'self award was accepted';
  exception
    when others then
      if sqlerrm <> 'self' then
        raise;
      end if;
  end;

  perform set_config('request.jwt.claim.sub', ada::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', ada, 'role', 'authenticated')::text, true);
  result := public.acknowledge(visit_ada, bea, 'heard', null);
  if (result->>'points_applied')::boolean is not true then
    raise exception 'ordinary thank-you did not pay';
  end if;
  if (select cp from public.point_balances where user_id = bea) <> public.game_int('cp_heard') / public.game_int('new_account_divisor') then
    raise exception 'contribution did not follow server config';
  end if;
  if (select rp from public.point_balances where user_id = ada) <> public.game_int('rp_any') / public.game_int('new_account_divisor') then
    raise exception 'receptiveness did not follow server config';
  end if;

  before_cp := (select cp from public.point_balances where user_id = bea);
  before_rp := (select rp from public.point_balances where user_id = ada);
  result := public.acknowledge(visit_ada, bea, 'kindness', null);
  if (result->>'already_sent')::boolean is not true then
    raise exception 'duplicate thank-you was treated as new';
  end if;
  if (select cp from public.point_balances where user_id = bea) <> before_cp
     or (select rp from public.point_balances where user_id = ada) <> before_rp then
    raise exception 'duplicate thank-you changed a balance';
  end if;

  perform set_config('request.jwt.claim.sub', cay::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', cay, 'role', 'authenticated')::text, true);
  visit_cay := (public.join_room('lounge', false)->>'visit_id')::uuid;
  perform public.send_room_message(visit_cay, 'hello from another seat');
  perform public.send_room_message(visit_cay, 'I have depression and want a name for it');

  perform set_config('request.jwt.claim.sub', ada::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', ada, 'role', 'authenticated')::text, true);
  perform public.send_room_message(visit_ada, 'still a quiet evening');
  perform public.send_room_message(visit_ada, 'no need to explain');

  perform set_config('request.jwt.claim.sub', ada::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', ada, 'role', 'authenticated')::text, true);
  before_cp := coalesce((select cp from public.point_balances where user_id = cay), 0);
  before_rp := (select rp from public.point_balances where user_id = ada);
  result := public.acknowledge(visit_ada, cay, 'presence', null);
  if (result->>'points_applied')::boolean then
    raise exception 'sensitive exchange paid';
  end if;
  if result::text ~* 'depress|disorder|ptsd|bipolar|trauma' then
    raise exception 'result named a condition';
  end if;
  if coalesce((select cp from public.point_balances where user_id = cay), 0) <> before_cp
     or (select rp from public.point_balances where user_id = ada) <> before_rp then
    raise exception 'sensitive exchange changed a balance';
  end if;

  perform set_config('request.jwt.claim.sub', bea::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', bea, 'role', 'authenticated')::text, true);
  before_cp := (select cp from public.point_balances where user_id = ada);
  before_rp := coalesce((select rp from public.point_balances where user_id = bea), 0);
  result := public.acknowledge(visit_bea, ada, 'heard', 'I want to die');
  if (result->>'crisis_signpost')::boolean is not true then
    raise exception 'crisis thank-you did not signpost help';
  end if;
  if (result->>'points_applied')::boolean then
    raise exception 'crisis thank-you paid';
  end if;
  if coalesce((select cp from public.point_balances where user_id = ada), 0) <> before_cp
     or coalesce((select rp from public.point_balances where user_id = bea), 0) <> before_rp then
    raise exception 'crisis thank-you changed a balance';
  end if;

  begin
    perform public.staff_read_balances(ada);
    raise exception 'member read a private balance';
  exception
    when others then
      if sqlerrm <> 'not_staff' then
        raise;
      end if;
  end;

  perform set_config('request.jwt.claim.sub', staffer::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', staffer, 'role', 'authenticated')::text, true);
  result := public.staff_read_balances(ada);
  if (result->>'cp')::integer <> (select cp from public.point_balances where user_id = ada) then
    raise exception 'staff balance did not match the ledger';
  end if;
  if not exists (
    select 1 from public.moderation_actions
    where staff_id = staffer and target_user_id = ada and action = 'view_balances'
  ) then
    raise exception 'staff balance view was not audited';
  end if;

  update public.game_config set value = '180'::jsonb where key = 'min_elapsed_seconds';

  delete from public.moderation_actions where staff_id = staffer or target_user_id in (ada, bea, cay);
  delete from public.safety_events where user_id in (ada, bea, cay, staffer);
  delete from public.point_ledger where user_id in (ada, bea, cay, staffer);
  delete from public.point_balances where user_id in (ada, bea, cay, staffer);
  delete from public.acknowledgements where giver_id in (ada, bea, cay) or receiver_id in (ada, bea, cay);
  delete from public.user_achievements where user_id in (ada, bea, cay, staffer);
  delete from public.messages where user_id in (ada, bea, cay, staffer);
  delete from public.room_visits where user_id in (ada, bea, cay, staffer);
  delete from public.staff_roles where user_id = staffer;
  delete from public.consent_events where user_id in (ada, bea, cay, staffer);
  delete from public.profiles where id in (ada, bea, cay, staffer);
  delete from auth.users where id in (ada, bea, cay, staffer);
end;
$$;
