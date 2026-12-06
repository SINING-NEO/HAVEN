# HAVEN Database Schema

**Status:** Draft 0.2. Age eligibility is 15–25, stored as a band. This is a specification, not a migration. 6 December 2026.
**Parent:** [PRODUCT_REQUIREMENTS.md](PRODUCT_REQUIREMENTS.md)
**Rules that this schema enforces:** [GAMIFICATION_SYSTEM.md](GAMIFICATION_SYSTEM.md), [SAFETY_AND_MODERATION.md](SAFETY_AND_MODERATION.md)

## 1. Platform

**Proposal.** Supabase Postgres in Singapore, with Auth, Realtime, Row Level Security, and Edge Functions.

**Client may hold:** project URL and anon key.

**Server only:** service role key, model provider key, any staff webhook secret.

Every table in `public` is created with RLS enabled. There is no “temporary” table with RLS off. Grants to `anon` and `authenticated` are explicit and minimal.

Privileged behaviour is implemented as `security definer` functions with a fixed `search_path`. Edge functions call those functions or use the service role for model-side writes. Member clients call the functions with their JWT. They do not insert into ledgers, staff tables, or safety tables directly.

## 2. Roles

| Actor | How the database knows them |
| --- | --- |
| Signed-out visitor | `anon`. Can read nothing personal. Help content can be static in the client, so it needs no secret table. |
| Member | `authenticated`, `auth.uid()` matches `profiles.id`. |
| Staff | Row in `staff_roles`. `is_staff()` is security definer and is the only check. A column on `profiles` is not used, because a profile update policy would be one mistake away from self-promotion. |
| Service role | Edge functions and migrations. Bypasses RLS. Not used for ordinary member actions that a definer function can do. |

## 3. Types

```sql
create type public.age_band as enum ('y15_17', 'y18_25');

create type public.account_status as enum (
  'active', 'points_frozen', 'cohort_review', 'suspended', 'banned', 'age_ineligible'
);

create type public.interaction_preference as enum (
  'casual', 'listen', 'share', 'support', 'unspecified'
);

create type public.ack_kind as enum ('heard', 'kindness', 'presence');

create type public.point_currency as enum ('cp', 'rp');

create type public.report_category as enum (
  'harassment', 'sexual', 'hate', 'spam', 'doxxing',
  'age_eligibility', 'safety_concern_for_other', 'other'
);

create type public.report_status as enum (
  'received', 'in_review', 'action_taken', 'no_action'
);

create type public.safety_source as enum (
  'keyword', 'age_phrase', 'llm_signal', 'report', 'staff'
);

create type public.safety_severity as enum ('info', 'review', 'crisis_signpost');
```

`age_ineligible`, `cohort_review`, `suspended`, and `banned` cannot join rooms or send messages. `points_frozen` can still talk if the account is otherwise active; the acknowledgement function refuses to pay them. `cohort_review` is the freeze used when a stated age contradicts the stored band. It is not an automatic move into the other band. Represent “can talk” and “can earn” as checks inside functions so a future status cannot accidentally do both.

## 4. Tables

### 4.1 `profiles`

```sql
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
```

`pseudonym_normalised` is the lowercase, stripped form used for uniqueness. The send path also rejects emails and phone-like strings in application code shared with the check, so the constraint is not the only filter.

No date of birth, legal name, school, workplace, phone, or preference column. Preference is not a profile attribute. `age_band` is null only before onboarding finishes. `join_room` rejects a null band. The value is `y15_17` or `y18_25`, never an exact age.

### 4.2 `consent_events`

```sql
create table public.consent_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  document_key text not null,
  document_version text not null,
  accepted_at timestamptz not null default now(),
  unique (user_id, document_key, document_version)
);
```

Required keys before peer join: `terms`, `privacy`, `community_norms`, `safety_review`.

### 4.3 `staff_roles`

```sql
create table public.staff_roles (
  user_id uuid primary key references public.profiles (id),
  granted_at timestamptz not null default now(),
  note text not null
);
```

No client insert, update, or delete policy. Rows are created in SQL by an operator.

### 4.4 `rooms`

```sql
create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  purpose text not null,
  capacity integer not null check (capacity between 2 and 12),
  sort_order integer not null,
  is_active boolean not null default true
);
```

Seed slugs: `cafe`, `garden`, `lounge`, `study`, `campfire`.

Staffed hours are not hard-coded as “always open.”

```sql
create table public.room_windows (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms (id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  check (ends_at > starts_at)
);
```

A room is joinable only when `is_active` and `now()` falls inside a window. The Cafe may have a window for peer chat that differs from “barista available.” Barista availability is an application flag, not a peer join.

### 4.5 `room_visits` and `presence`

```sql
create table public.room_visits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id),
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
```

`preference_at_entry` is for private product learning. It is not selected by other members. Presence payload for other members is pseudonym, avatar, and `listening_badge` only, and only for the same `age_band`. The other cohort’s visits are invisible, including via Realtime.

One open visit per user. Joining another room closes the previous visit inside `join_room`.

### 4.6 `messages`

```sql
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
```

Members insert only through `send_room_message`. Direct inserts are not granted.

### 4.7 `blocks`

```sql
create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
```

Visibility is mutual: if either row direction exists, each side’s message queries exclude the other. Only `blocker_id = auth.uid()` can insert. The blocked person is not notified by a row they can read.

### 4.8 `reports` and `moderation_actions`

```sql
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
```

`action` is a controlled set in the function: `dismiss`, `remove_message`, `freeze_points`, `suspend`, `ban`, `age_lock`, `set_age_band`, `restore`, `reverse_points`. `set_age_band` is staff-only. Members can read their own report id, category, status, and created time. They cannot read staff notes or other people’s reports.

### 4.9 Acknowledgements and points

```sql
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

create table public.point_ledger (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id),
  currency public.point_currency not null,
  amount integer not null,
  reason text not null,
  acknowledgement_id uuid references public.acknowledgements (id),
  reversal_of uuid references public.point_ledger (id),
  created_at timestamptz not null default now()
);

create table public.point_balances (
  user_id uuid primary key references public.profiles (id),
  cp integer not null default 0 check (cp >= 0),
  rp integer not null default 0 check (rp >= 0),
  updated_at timestamptz not null default now()
);
```

`point_balances` is a cache maintained by a trigger on `point_ledger`. If the trigger and the ledger ever disagree, the ledger wins and a repair function rebuilds the cache. Clients are not granted update on either table.

A negative `amount` is allowed only when `reversal_of` is set, and the function checks the running total will not go below zero. The check constraint on balances is the backstop.

### 4.10 Achievements

```sql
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
```

Unlocks are written by the same server functions that already know visit counts and distinct acknowledgement partners. The client does not insert them.

### 4.11 Barista

```sql
create table public.barista_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  preference public.interaction_preference,
  recommended_slug text,
  fallback_used boolean not null default false
);

create table public.barista_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.barista_sessions (id) on delete cascade,
  role text not null check (role in ('member', 'host', 'system')),
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
```

These rows are private to the member and to staff tools. They are not a peer room. Retention follows the privacy decision; default proposal is in section 8.

### 4.12 Safety

```sql
create table public.safety_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id),
  source public.safety_source not null,
  severity public.safety_severity not null,
  room_id uuid references public.rooms (id),
  message_id uuid references public.messages (id),
  barista_message_id uuid references public.barista_messages (id),
  action_taken text not null,
  created_at timestamptz not null default now(),
  cleared_at timestamptz,
  cleared_by uuid references public.profiles (id),
  check (
    source not in ('keyword', 'age_phrase') or cleared_at is null or cleared_by is not null
  )
);
```

Application rule, also enforced in `resolve_safety_event`: a row with `source = 'keyword'` or `source = 'age_phrase'` cannot be cleared by an LLM signal. `cleared_by` must be staff. “Clear” means a moderator has reviewed it. It does not delete the row and it does not unsend the help panel that was already shown. A band change happens only through `set_age_band`.

```sql
create table public.game_config (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
```

Readable by the acknowledgement function, not by the client. The public rules page is copy in the app, so a member does not need select access to fraud thresholds.

### 4.13 Optional research answers

```sql
create table public.visit_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  visit_id uuid not null references public.room_visits (id) on delete cascade,
  pressure text not null check (pressure in ('yes', 'partly', 'no')),
  comment text check (comment is null or char_length(comment) <= 200),
  created_at timestamptz not null default now(),
  unique (visit_id)
);
```

Create this table only after the research consent path exists. Do not ship it dark “just in case” if the privacy notice does not mention it.

## 5. Functions the client may call

All are `security definer`, `search_path = public`, and start by resolving `auth.uid()`.

| Function | Effect |
| --- | --- |
| `complete_onboarding(pseudonym, avatar_key, age_band, consents[])` | Writes profile and consent rows. Rejects a missing band. Ages outside 15–25 never receive a band. |
| `start_barista_session()` | Opens a session. |
| `record_barista_turn(...)` | Used by the edge function with service role, not by the browser as a free-text insert of the host reply. The browser sends the member line to the edge function. |
| `set_preference(session_id, preference)` | Writes the session column. |
| `join_room(slug, listening_badge)` | Checks consent, age band, status, window, and capacity inside that band, then opens one visit and closes any other. Writes the profile’s band onto the visit. |
| `heartbeat_visit(visit_id)` | Updates `last_heartbeat_at` for the owner. |
| `leave_room(visit_id)` | Sets `left_at`. |
| `send_room_message(visit_id, body)` | Rate-limits, scans, inserts, and returns `{message_id, crisis_signpost, age_ineligible, cohort_review}`. |
| `acknowledge(visit_id, receiver_id, kind, note)` | Gate, caps, acknowledgement, two ledger rows, achievement checks. |
| `block_user(blocked_id)` | Inserts block, closes shared visibility immediately. |
| `report_user(...)` | Inserts a report. Rate-limited. |
| `delete_my_account()` | Starts deletion: anonymise or remove member content per the privacy decision, revoke sessions. |

Staff-only functions, which call `is_staff()` and write `moderation_actions`: `staff_list_queue`, `staff_remove_message`, `staff_sanction`, `staff_resolve_safety_event`, `staff_reverse_acknowledgement`.

`send_room_message` scan order:

1. Normalise the body for matching (case fold, strip zero-width characters, light separator collapse).
2. If an age pattern matches, do not publish. Outside 15–25 sets `age_ineligible`. A contradiction of the stored band sets `cohort_review` and does not change `age_band`. Write `safety_events` and return the flag.
3. If a crisis pattern matches, publish or withhold according to the safety spec: **proposal is to publish ordinary peer text that also trips a distress phrase, so the person is not silenced, and always return `crisis_signpost: true`.** Threats and harassment patterns are a separate list and may be blocked from publish. The two lists must not be collapsed into one “bad text” bucket.
4. Insert the message if it is allowed.
5. Enqueue nothing that waits on a model before the member gets the help flag.

An async edge function may later insert `safety_events.source = 'llm_signal'`. That insert path cannot update keyword rows.

## 6. Row Level Security, in intent

Exact policy SQL belongs in the migration. The intent:

| Table | Member select | Member write |
| --- | --- | --- |
| `profiles` | Own row. Other members in a shared open room receive pseudonym and avatar only, through `room_presence` view, not through `profiles`. | Update none. Onboarding function is the writer. |
| `consent_events` | Own rows. | Function only. |
| `rooms`, `room_windows` | All authenticated, so the lobby can render. | None. |
| `room_visits` | Own visits. | Function only. |
| `room_presence` view | Open visits in rooms the member currently occupies, same `age_band` only, excluding blocks, columns: visit id, pseudonym, avatar, listening badge, last heartbeat. | Not a writable view. |
| `messages` | Undeleted messages in the member’s current room and age band, excluding blocked pairs. History is limited to the last 24 hours or the current window, whichever is shorter, so the room is not an archive. | Function only. |
| `blocks` | Rows where they are the blocker. | Function only. |
| `reports` | Own id, category, status, created_at. | Function only. |
| `acknowledgements` | Rows where they are giver or receiver. | Function only. |
| `point_ledger`, `point_balances`, `user_achievements` | Own rows. | None. |
| `barista_*` | Own sessions and messages. | Function or edge function only. |
| `safety_events`, `moderation_actions`, `staff_roles`, `game_config` | No member select. Staff functions return the queue. | None from the client. |
| `visit_feedback` | Own rows, if the table exists. | Function only. |

`anon` has no select on these tables. Help copy ships in the frontend.

Realtime subscriptions use the same RLS. A member must not subscribe to `point_ledger` without a filter, and RLS is what makes a missing filter safe. Test that with two browsers and a crafted channel.

## 7. Presence freshness

A visit is “here” when `left_at` is null and `last_heartbeat_at` is within 45 seconds. The client heartbeats every 20 seconds while the room is visible. Capacity counts fresh visits only, so a crashed phone does not hold a seat. The join function reaps stale open visits for that room before counting.

## 8. Retention proposal

These periods are **open decisions** for the controller. They are written here so implementation does not invent a silent default later.

| Data | Proposal | Why |
| --- | --- | --- |
| Account email | Life of account, then deleted with auth user | Sign-in |
| Messages | 24 hours online, then deleted or detached to a restricted archive for at most 30 days if needed for an open report | Limits a growing store of sensitive chat |
| Reports and moderation actions | 24 months | Pattern of abuse and appeals |
| Safety events | 24 months, access staff-only | The keyword layer must remain auditable |
| Point ledger | Life of account, amounts only, notes not required | Private progress |
| Barista transcripts | 30 days, then deleted | Debugging and safety review without a permanent diary |
| Model provider | No longer than the request, unless the contract says the provider retains prompts. Prefer a setting that does not train on customer content. | PDPA minimisation |
| Backups | Aligned to the longest retained safety record, then gone | Backups are a copy, not a second product |

Deletion of an account removes the profile and pseudonym, deletes message bodies the person wrote, and leaves moderation rows with a detached, non-identifying subject key where a legal need exists. State this in the privacy notice before launch.

## 9. Indexes and constraints that matter in review

- Unique normalised pseudonym.
- Unique open-visit behaviour in `join_room`, not only a partial unique index, because closing the old visit and opening the new one is one transaction.
- Unique `(giver_id, receiver_id, utc_date)` on acknowledgements.
- Foreign key from ledger reversal to the original row.
- Check constraints on message and note length.

## 10. What this schema deliberately leaves out

- Friend lists, follows, and direct-message threads.
- Public leaderboard materialised views.
- Mood, diagnosis, or clinical score columns.
- Uploaded media buckets.
- Full date of birth.
- A client-writable `points` integer on `profiles`.

## 11. Test obligations before any beta with real people

1. Member A cannot read member B’s balance, barista transcript, email, or report notes.
2. Member A cannot insert a ledger row or update `point_balances` with the anon key.
3. A crafted Realtime subscription does not deliver blocked messages or other rooms.
4. `acknowledge` enforces the pair cap under concurrent requests (two parallel calls, one payout).
5. Keyword hit returns `crisis_signpost` even when the model is disabled.
6. An LLM-signal function cannot set `cleared_at` on a keyword event.
7. A non-staff JWT cannot call staff functions.
8. `age_ineligible` and `cohort_review` both survive a direct `join_room` retry. An account in `y18_25` cannot read `y15_17` messages or presence.
9. Service role key is absent from the built frontend assets.
