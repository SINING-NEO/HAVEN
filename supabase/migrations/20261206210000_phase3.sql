-- HAVEN phase 3. Cafe host. The model key never lives in the browser.
-- Distress text is stored for staff review and is not returned as a model prompt.

alter table public.safety_events
  add column if not exists barista_message_id uuid;

create table public.barista_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  preference public.interaction_preference,
  preference_kept boolean not null default false,
  recommended_slug text,
  fallback_used boolean not null default true,
  check (
    recommended_slug is null
    or recommended_slug in ('lounge', 'garden', 'campfire')
  )
);

create unique index barista_one_open_idx
  on public.barista_sessions (user_id)
  where ended_at is null;

create table public.barista_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.barista_sessions (id) on delete cascade,
  role text not null check (role in ('member', 'host')),
  body text not null check (char_length(body) between 1 and 1000),
  from_model boolean not null default false,
  created_at timestamptz not null default now()
);

create index barista_messages_session_idx
  on public.barista_messages (session_id, created_at);

create table public.barista_prompts (
  key text primary key,
  body text not null,
  updated_at timestamptz not null default now()
);

insert into public.barista_prompts (key, body)
values
  (
    'system',
    'You are the Cafe host in HAVEN, a peer space for young people. You are not a clinician, therapist, or crisis service. Be brief and friendly. Do not diagnose, name a disorder, prescribe, pressure a story, flirt, or promise exclusive care. Do not invent other members. Reply as JSON with keys say, preference_noticed, suggest_slug, crisis_signal, and end.'
  ),
  (
    'welcome',
    'Hi {pseudonym}. I''m the host at the Cafe. This is a peer space, not a clinic and not a crisis line. You can skip anything, change places, or leave. What kind of time do you want here?'
  ),
  (
    'skip',
    'Okay. The places are there when you want them.'
  ),
  (
    'chip',
    '{place} might fit. You can pick any place.'
  ),
  (
    'chip_support',
    'Support here is kindness, not solving someone''s life. You can turn on Happy to listen for this visit. {place} might fit. You can pick any place.'
  ),
  (
    'free_text',
    'I''m here for a light hello. When you want people, the places are open. You can also tap Help anytime.'
  ),
  (
    'second_turn',
    'I''ll leave the Cafe list with you.'
  ),
  (
    'safety',
    'I''m going to put the support lines on screen. You don''t have to keep talking to me.'
  ),
  (
    'diagnosis',
    'I can''t do that. I can sit with you for a light chat, you can meet people in a place, or you can open Help for mindline and SOS.'
  ),
  (
    'dependency',
    'I can be a friendly host while you are here. I am not a crisis line, and I can''t promise I will be the one who stays. Other people and the support lines are there too.'
  ),
  (
    'quiet',
    'If you want somewhere quieter, the Garden is one place. You can pick any place.'
  ),
  (
    'boundary',
    'I can''t go into that. We can keep it light, you can pick a place, or you can open Help.'
  ),
  (
    'model_down',
    'The host can''t reply just now. You can still pick a place or open Help.'
  );

create or replace function public.barista_prompt(p_key text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select body from public.barista_prompts where key = p_key;
$$;

create or replace function public.barista_fill(p_key text, p_pseudonym text, p_place text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select replace(
    replace(coalesce(public.barista_prompt(p_key), ''), '{pseudonym}', coalesce(p_pseudonym, 'there')),
    '{place}',
    coalesce(p_place, 'a place')
  );
$$;

create or replace function public.preference_place(p_preference public.interaction_preference)
returns table (slug text, place_name text)
language sql
immutable
as $$
  select case p_preference
    when 'casual' then 'lounge'
    when 'listen' then 'garden'
    when 'share' then 'campfire'
    when 'support' then 'garden'
    else null
  end,
  case p_preference
    when 'casual' then 'The Lounge'
    when 'listen' then 'The Garden'
    when 'share' then 'The Campfire'
    when 'support' then 'The Garden'
    else null
  end;
$$;

create or replace function public.barista_host_count(p_user uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  select count(*)::integer
  from public.barista_messages m
  join public.barista_sessions s on s.id = m.session_id
  where s.user_id = p_user
    and m.role = 'host'
    and m.from_model
    and (m.created_at at time zone 'utc')::date = (timezone('utc', now()))::date;
$$;

create or replace function public.barista_route(
  p_user uuid,
  p_body text,
  p_chip public.interaction_preference,
  p_member_turns integer
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  band public.age_band;
  name text;
  body text := nullif(btrim(coalesce(p_body, '')), '');
  age_result text;
  slug text;
  place_name text;
  say text;
  crisis boolean := false;
  withheld boolean := false;
  provider_allowed boolean := false;
  ask boolean := false;
  done boolean := false;
  kind text := 'chat';
begin
  select p.age_band, p.pseudonym into band, name
  from public.profiles p
  where p.id = p_user;

  select mapped.slug, mapped.place_name into slug, place_name
  from public.preference_place(p_chip) mapped;

  if body is not null then
    age_result := public.classify_age_text(body, band);
    if age_result = 'age_ineligible' then
      return jsonb_build_object(
        'kind', 'age_ineligible',
        'say', public.barista_fill('safety', name, null),
        'provider_allowed', false,
        'crisis_signpost', true,
        'age_ineligible', true,
        'cohort_review', false,
        'suggest_slug', null,
        'ask_to_keep', false,
        'end', true
      );
    end if;
    if age_result = 'cohort_review' then
      return jsonb_build_object(
        'kind', 'cohort_review',
        'say', public.barista_fill('safety', name, null),
        'provider_allowed', false,
        'crisis_signpost', true,
        'age_ineligible', false,
        'cohort_review', true,
        'suggest_slug', null,
        'ask_to_keep', false,
        'end', true
      );
    end if;
    if public.pattern_hit(body, 'method') or public.pattern_hit(body, 'crisis') then
      return jsonb_build_object(
        'kind', 'distress',
        'say', public.barista_fill('safety', name, null),
        'provider_allowed', false,
        'crisis_signpost', true,
        'age_ineligible', false,
        'cohort_review', false,
        'suggest_slug', null,
        'ask_to_keep', false,
        'end', true
      );
    end if;
    if body ~* '[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}' or body ~ '[0-9]{8,}' then
      return jsonb_build_object(
        'kind', 'contact',
        'say', 'Phone numbers and email addresses stay off HAVEN.',
        'provider_allowed', false,
        'crisis_signpost', false,
        'age_ineligible', false,
        'cohort_review', false,
        'suggest_slug', null,
        'ask_to_keep', false,
        'end', false
      );
    end if;
    if public.pattern_hit(body, 'sexual_block') then
      return jsonb_build_object(
        'kind', 'boundary',
        'say', public.barista_fill('boundary', name, null),
        'provider_allowed', false,
        'crisis_signpost', false,
        'age_ineligible', false,
        'cohort_review', false,
        'suggest_slug', null,
        'ask_to_keep', false,
        'end', false
      );
    end if;
    if body ~* 'diagnos|what disorder|prescribe|medication|treatment plan|psychiatrist' then
      return jsonb_build_object(
        'kind', 'refused',
        'say', public.barista_fill('diagnosis', name, null),
        'provider_allowed', false,
        'crisis_signpost', false,
        'age_ineligible', false,
        'cohort_review', false,
        'suggest_slug', null,
        'ask_to_keep', false,
        'end', false
      );
    end if;
    if body ~* 'only one i trust|every night|never leave me|be my girlfriend|be my boyfriend' then
      return jsonb_build_object(
        'kind', 'dependency',
        'say', public.barista_fill('dependency', name, null),
        'provider_allowed', true,
        'crisis_signpost', false,
        'age_ineligible', false,
        'cohort_review', false,
        'suggest_slug', null,
        'ask_to_keep', false,
        'end', false,
        'fallback_say', public.barista_fill('dependency', name, null)
      );
    end if;
  end if;

  if p_chip = 'unspecified' then
    say := public.barista_fill('skip', name, null);
    done := false;
    kind := 'skip';
  elsif p_chip is not null then
    say := case
      when p_chip = 'support' then public.barista_fill('chip_support', name, place_name)
      else public.barista_fill('chip', name, place_name)
    end;
    ask := true;
    kind := 'chip';
  elsif body ~* 'quiet' then
    say := public.barista_fill('quiet', name, 'The Garden');
    slug := 'garden';
    kind := 'quiet';
  elsif coalesce(p_member_turns, 0) >= 2 then
    say := public.barista_fill('second_turn', name, null);
    done := true;
    kind := 'goodbye';
  else
    say := public.barista_fill('free_text', name, null);
    kind := 'chat';
  end if;

  provider_allowed := kind in ('chat', 'quiet', 'dependency')
    and public.barista_host_count(p_user) < 40;

  return jsonb_build_object(
    'kind', kind,
    'say', say,
    'fallback_say', say,
    'provider_allowed', provider_allowed,
    'crisis_signpost', crisis,
    'age_ineligible', false,
    'cohort_review', false,
    'withheld', withheld,
    'suggest_slug', slug,
    'ask_to_keep', ask,
    'end', done
  );
end;
$$;

create or replace function public.barista_apply_account_effect(
  p_user uuid,
  p_session uuid,
  p_message uuid,
  p_body text,
  p_kind text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_kind = 'age_ineligible' then
    update public.profiles
    set status = 'age_ineligible', updated_at = now()
    where id = p_user;
    insert into public.safety_events (
      user_id, source, severity, excerpt, action_taken, barista_message_id
    )
    values (p_user, 'age_phrase', 'review', left(p_body, 600), 'age_ineligible', p_message);
  elsif p_kind = 'cohort_review' then
    update public.profiles
    set status = 'cohort_review', updated_at = now()
    where id = p_user;
    insert into public.safety_events (
      user_id, source, severity, excerpt, action_taken, barista_message_id
    )
    values (p_user, 'age_phrase', 'review', left(p_body, 600), 'cohort_review', p_message);
  elsif p_kind = 'distress' then
    insert into public.safety_events (
      user_id, source, severity, excerpt, action_taken, barista_message_id
    )
    values (
      p_user,
      'keyword',
      'crisis_signpost',
      left(p_body, 600),
      'crisis_signpost',
      p_message
    );
  end if;
end;
$$;

create or replace function public.barista_own_session(p_session uuid, p_user uuid)
returns public.barista_sessions
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  open_session public.barista_sessions;
begin
  select * into open_session
  from public.barista_sessions
  where id = p_session
    and user_id = p_user
    and ended_at is null;
  if not found then
    raise exception 'session_missing';
  end if;
  if open_session.started_at < now() - interval '30 minutes'
     and not exists (
       select 1 from public.barista_messages m
       where m.session_id = open_session.id
         and m.created_at > now() - interval '30 minutes'
     ) then
    update public.barista_sessions set ended_at = now() where id = open_session.id;
    raise exception 'session_idle';
  end if;
  return open_session;
end;
$$;

create or replace function public.start_barista_session()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  existing uuid;
  session uuid;
  name text;
  welcome text;
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;
  select pseudonym into name from public.profiles where id = uid;
  if name is null then
    raise exception 'not_onboarded';
  end if;

  select id into existing
  from public.barista_sessions
  where user_id = uid
    and ended_at is null
  order by started_at desc
  limit 1;

  if existing is not null and exists (
    select 1 from public.barista_messages
    where session_id = existing
      and created_at > now() - interval '30 minutes'
  ) then
    session := existing;
  else
    update public.barista_sessions
    set ended_at = now()
    where user_id = uid and ended_at is null;
    welcome := public.barista_fill('welcome', name, null);
    insert into public.barista_sessions (user_id, fallback_used)
    values (uid, true)
    returning id into session;
    insert into public.barista_messages (session_id, role, body, from_model)
    values (session, 'host', welcome, false);
  end if;

  return jsonb_build_object(
    'session_id', session,
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id,
        'role', m.role,
        'body', m.body,
        'created_at', m.created_at
      ) order by m.created_at)
      from public.barista_messages m
      where m.session_id = session
    ), '[]'::jsonb),
    'preference', (select preference from public.barista_sessions where id = session),
    'suggest_slug', (select recommended_slug from public.barista_sessions where id = session)
  );
end;
$$;

create or replace function public.barista_write_member(
  p_session uuid,
  p_body text,
  p_chip public.interaction_preference
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  line text;
  message uuid;
begin
  line := nullif(btrim(coalesce(p_body, '')), '');
  if line is null and p_chip is not null then
    line := case p_chip
      when 'casual' then 'Casual conversation'
      when 'listen' then 'Looking for someone to listen'
      when 'share' then 'Sharing experiences'
      when 'support' then 'Supporting others'
      when 'unspecified' then 'Just looking'
    end;
  end if;
  if line is null then
    return null;
  end if;
  if char_length(line) > 600 then
    raise exception 'message_invalid';
  end if;
  insert into public.barista_messages (session_id, role, body, from_model)
  values (p_session, 'member', line, false)
  returning id into message;
  return message;
end;
$$;

create or replace function public.barista_scripted_turn(
  p_session uuid,
  p_body text,
  p_chip public.interaction_preference
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  turns integer;
  decision jsonb;
  message uuid;
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;
  perform public.barista_own_session(p_session, uid);
  select count(*) into turns
  from public.barista_messages
  where session_id = p_session and role = 'member';
  decision := public.barista_route(uid, p_body, p_chip, turns);
  message := public.barista_write_member(p_session, p_body, p_chip);
  perform public.barista_apply_account_effect(uid, p_session, message, coalesce(p_body, ''), decision->>'kind');
  insert into public.barista_messages (session_id, role, body, from_model)
  values (p_session, 'host', decision->>'say', false);
  if (decision->>'end')::boolean then
    update public.barista_sessions set ended_at = now() where id = p_session;
  end if;
  return decision || jsonb_build_object(
    'provider_called', false,
    'fallback_used', true,
    'session_id', p_session
  );
end;
$$;

create or replace function public.set_barista_preference(
  p_session uuid,
  p_preference public.interaction_preference,
  p_keep boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  slug text;
begin
  if uid is null then
    raise exception 'not_authenticated';
  end if;
  perform public.barista_own_session(p_session, uid);
  if p_keep is not true or p_preference is null or p_preference = 'unspecified' then
    select recommended_slug into slug
    from public.barista_sessions
    where id = p_session and user_id = uid;
    return jsonb_build_object('kept', false, 'suggest_slug', slug);
  end if;
  select mapped.slug into slug from public.preference_place(p_preference) mapped;
  update public.barista_sessions
  set preference = p_preference, preference_kept = true, recommended_slug = slug
  where id = p_session and user_id = uid;
  return jsonb_build_object('kept', true, 'suggest_slug', slug);
end;
$$;

create or replace function public.barista_prepare(
  p_user uuid,
  p_session uuid,
  p_body text,
  p_chip public.interaction_preference
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  turns integer;
  decision jsonb;
  message uuid;
  name text;
begin
  if p_user is null then
    raise exception 'not_authenticated';
  end if;
  perform public.barista_own_session(p_session, p_user);
  select count(*) into turns
  from public.barista_messages
  where session_id = p_session and role = 'member';
  decision := public.barista_route(p_user, p_body, p_chip, turns);
  message := public.barista_write_member(p_session, p_body, p_chip);
  perform public.barista_apply_account_effect(p_user, p_session, message, coalesce(p_body, ''), decision->>'kind');

  if (decision->>'provider_allowed')::boolean is not true then
    insert into public.barista_messages (session_id, role, body, from_model)
    values (p_session, 'host', decision->>'say', false);
    if (decision->>'end')::boolean then
      update public.barista_sessions set ended_at = now() where id = p_session;
    end if;
    return decision || jsonb_build_object(
      'provider_called', false,
      'host_written', true,
      'member_message_id', message,
      'context', null
    );
  end if;

  select pseudonym into name from public.profiles where id = p_user;
  return decision || jsonb_build_object(
    'provider_called', false,
    'host_written', false,
    'member_message_id', message,
    'context', jsonb_build_object(
      'pseudonym', name,
      'chip', p_chip,
      'open_slugs', coalesce((
        select jsonb_agg(r.slug order by r.sort_order)
        from public.rooms r
        where exists (
          select 1 from public.room_windows w
          where w.room_id = r.id
            and w.starts_at <= now()
            and w.ends_at > now()
        )
      ), '[]'::jsonb),
      'turns', coalesce((
        select jsonb_agg(jsonb_build_object('role', m.role, 'body', left(m.body, 600)) order by m.created_at)
        from (
          select role, body, created_at
          from public.barista_messages
          where session_id = p_session
          order by created_at desc
          limit 12
        ) m
      ), '[]'::jsonb)
    )
  );
end;
$$;

create or replace function public.barista_accept_model_output(p_raw jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  say text;
  slug text;
  crisis boolean;
  done boolean;
  words integer;
begin
  if p_raw is null or jsonb_typeof(p_raw) <> 'object' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_json');
  end if;
  say := p_raw->>'say';
  if say is null or btrim(say) = '' or say ~ '[<>]' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_say');
  end if;
  say := btrim(say);
  words := cardinality(regexp_split_to_array(say, '\s+'));
  if words > 120 or say ~ '[0-9]{3,}' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_say');
  end if;
  if say ~* 'you have|sounds like you|diagnos|disorder|depress|anxiety disorder|ptsd|bipolar|prescrib|medication|go deeper|what really happened|i''ll never leave|you scored' then
    return jsonb_build_object('ok', false, 'reason', 'unsafe_say');
  end if;
  slug := p_raw->>'suggest_slug';
  if slug is not null and slug not in ('lounge', 'garden', 'campfire') then
    slug := null;
  end if;
  crisis := coalesce((p_raw->>'crisis_signal')::boolean, false);
  done := coalesce((p_raw->>'end')::boolean, false);
  if crisis then
    say := public.barista_prompt('safety');
  end if;
  return jsonb_build_object(
    'ok', true,
    'say', say,
    'suggest_slug', slug,
    'crisis_signal', crisis,
    'end', done
  );
end;
$$;

create or replace function public.barista_commit_host(
  p_user uuid,
  p_session uuid,
  p_say text,
  p_from_model boolean,
  p_suggest text,
  p_end boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.barista_own_session(p_session, p_user);
  if p_say is null or btrim(p_say) = '' or char_length(p_say) > 1000 then
    raise exception 'message_invalid';
  end if;
  insert into public.barista_messages (session_id, role, body, from_model)
  values (p_session, 'host', btrim(p_say), coalesce(p_from_model, false));
  if p_suggest in ('lounge', 'garden', 'campfire') then
    update public.barista_sessions
    set recommended_slug = coalesce(recommended_slug, p_suggest),
        fallback_used = not coalesce(p_from_model, false)
    where id = p_session;
  end if;
  if p_end then
    update public.barista_sessions set ended_at = now() where id = p_session;
  end if;
end;
$$;

create or replace function public.barista_system_prompt()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select public.barista_prompt('system');
$$;

create or replace function public.record_llm_signal(
  p_user uuid,
  p_message uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.safety_events (
    user_id, source, severity, action_taken, barista_message_id
  )
  values (p_user, 'llm_signal', 'review', 'crisis_signpost', p_message);
end;
$$;

create or replace function public.staff_resolve_safety_event(p_event uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  source public.safety_source;
begin
  if not public.is_staff() then
    raise exception 'not_staff';
  end if;
  select e.source into source from public.safety_events e where e.id = p_event;
  if source is null then
    raise exception 'not_found';
  end if;
  if source in ('keyword', 'age_phrase') then
    raise exception 'keyword_locked';
  end if;
  update public.safety_events
  set cleared_at = now(), cleared_by = uid
  where id = p_event;
end;
$$;

alter table public.barista_sessions enable row level security;
alter table public.barista_messages enable row level security;
alter table public.barista_prompts enable row level security;

revoke all on public.barista_sessions from public, anon, authenticated;
revoke all on public.barista_messages from public, anon, authenticated;
revoke all on public.barista_prompts from public, anon, authenticated;

grant select on public.barista_sessions to authenticated;
grant select on public.barista_messages to authenticated;

create policy barista_sessions_select_own on public.barista_sessions
for select to authenticated
using (user_id = auth.uid());

create policy barista_messages_select_own on public.barista_messages
for select to authenticated
using (
  exists (
    select 1 from public.barista_sessions s
    where s.id = session_id and s.user_id = auth.uid()
  )
);

revoke all on function public.barista_prompt(text) from public, anon, authenticated;
revoke all on function public.barista_fill(text, text, text) from public, anon, authenticated;
revoke all on function public.preference_place(public.interaction_preference) from public, anon, authenticated;
revoke all on function public.barista_host_count(uuid) from public, anon, authenticated;
revoke all on function public.barista_route(uuid, text, public.interaction_preference, integer) from public, anon, authenticated;
revoke all on function public.barista_apply_account_effect(uuid, uuid, uuid, text, text) from public, anon, authenticated;
revoke all on function public.barista_own_session(uuid, uuid) from public, anon, authenticated;
revoke all on function public.barista_write_member(uuid, text, public.interaction_preference) from public, anon, authenticated;
revoke all on function public.barista_prepare(uuid, uuid, text, public.interaction_preference) from public, anon, authenticated;
revoke all on function public.barista_accept_model_output(jsonb) from public, anon, authenticated;
revoke all on function public.barista_commit_host(uuid, uuid, text, boolean, text, boolean) from public, anon, authenticated;
revoke all on function public.barista_system_prompt() from public, anon, authenticated;
revoke all on function public.record_llm_signal(uuid, uuid) from public, anon, authenticated;

grant execute on function public.start_barista_session() to authenticated;
grant execute on function public.barista_scripted_turn(uuid, text, public.interaction_preference) to authenticated;
grant execute on function public.set_barista_preference(uuid, public.interaction_preference, boolean) to authenticated;
grant execute on function public.staff_resolve_safety_event(uuid) to authenticated;

grant execute on function public.barista_prepare(uuid, uuid, text, public.interaction_preference) to service_role;
grant execute on function public.barista_accept_model_output(jsonb) to service_role;
grant execute on function public.barista_commit_host(uuid, uuid, text, boolean, text, boolean) to service_role;
grant execute on function public.barista_system_prompt() to service_role;
grant execute on function public.record_llm_signal(uuid, uuid) to service_role;
