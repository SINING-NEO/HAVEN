-- Phase 1 checks. Preference stays off presence. A closed room rejects join.
-- Export and deletion stay on the caller's own rows.

do $$
declare
  ada uuid := gen_random_uuid();
  bea uuid := gen_random_uuid();
  consents jsonb := jsonb_build_array(
    jsonb_build_object('document_key', 'terms', 'document_version', 'test'),
    jsonb_build_object('document_key', 'privacy', 'document_version', 'test'),
    jsonb_build_object('document_key', 'community_norms', 'document_version', 'test'),
    jsonb_build_object('document_key', 'safety_review', 'document_version', 'test')
  );
  visit uuid;
  export jsonb;
  opened boolean;
  opens timestamptz;
begin
  if pg_get_function_result('public.list_room_presence(uuid)'::regprocedure)::text ilike '%preference%' then
    raise exception 'presence payload includes a preference';
  end if;

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, confirmation_token, recovery_token,
    email_change_token_new, email_change
  )
  values
    ('00000000-0000-0000-0000-000000000000', ada, 'authenticated', 'authenticated',
     'phase1-ada@example.com', '', now(), '{"provider":"email","providers":["email"]}', '{}',
     now(), now(), '', '', '', ''),
    ('00000000-0000-0000-0000-000000000000', bea, 'authenticated', 'authenticated',
     'phase1-bea@example.com', '', now(), '{"provider":"email","providers":["email"]}', '{}',
     now(), now(), '', '', '', '');

  perform set_config('request.jwt.claim.sub', ada::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', ada, 'role', 'authenticated')::text, true);
  perform public.complete_onboarding('P1Ada', 'harbor', 'y18_25', consents);

  -- Garden must be closed for this check. A dev database may have a Garden
  -- window; the runner rolls this delete back.
  delete from public.room_windows where room_id = (select id from public.rooms where slug = 'garden');
  select is_open, next_opens into opened, opens
  from public.lobby_rooms()
  where slug = 'garden';
  if opened then
    raise exception 'garden is open without a window';
  end if;
  if opens is not null then
    raise exception 'garden published an opening that was not scheduled';
  end if;

  begin
    perform public.join_room('garden', false);
    raise exception 'closed room accepted a join';
  exception
    when others then
      if sqlerrm <> 'outside_window' then
        raise;
      end if;
  end;

  visit := (public.join_room('lounge', false)->>'visit_id')::uuid;
  perform public.send_room_message(visit, 'hello from the counter');
  export := public.export_my_data();
  if export->'messages'->0->>'body' is distinct from 'hello from the counter' then
    raise exception 'own export missed the message';
  end if;

  perform set_config('request.jwt.claim.sub', bea::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', bea, 'role', 'authenticated')::text, true);
  perform public.complete_onboarding('P1Bea', 'moss', 'y18_25', consents);
  export := public.export_my_data();
  if export::text like '%hello from the counter%' or export::text like '%P1Ada%' then
    raise exception 'another account export included private rows';
  end if;

  perform set_config('request.jwt.claim.sub', ada::text, true);
  perform set_config('request.jwt.claims', json_build_object('sub', ada, 'role', 'authenticated')::text, true);
  perform public.delete_my_account();
  if (select body from public.messages where user_id = ada) is distinct from '·' then
    raise exception 'message body remained after deletion';
  end if;
  if (select email from auth.users where id = ada) not like '%@removed.invalid' then
    raise exception 'email remained after deletion';
  end if;
  if (select pseudonym from public.profiles where id = ada) not like 'removed-%' then
    raise exception 'name remained after deletion';
  end if;

  delete from public.messages where user_id in (ada, bea);
  delete from public.room_visits where user_id in (ada, bea);
  delete from public.consent_events where user_id in (ada, bea);
  delete from public.profiles where id in (ada, bea);
  delete from auth.users where id in (ada, bea);
end;
$$;
