# HAVEN MVP Roadmap

**Status:** Draft 0.2. Age eligibility is 15–25, in separate peer cohorts of 15–17 and 18–25. 6 December 2026.
**Parent:** [PRODUCT_REQUIREMENTS.md](PRODUCT_REQUIREMENTS.md)

This roadmap sequences a learning product. It does not promise clinical outcomes. The hypothesis — that a low-pressure virtual environment helps young people practise supportive conversation, develop trust, and build peer connections — is tested only at the end of this sequence, with consent, and may turn out to be wrong.

The decisions in section 2 are accepted. Application code waits for an explicit request to start. Staff-only prototypes still count as implementation.

## 1. Repository at the time of this plan

The HAVEN folder had no stack, no app, and no schema. The proposed stack is React, TypeScript, Vite, Tailwind CSS, and Supabase (Auth, Postgres, RLS, Realtime, Edge Functions), with data in Singapore if the project is available there. Environments are 2D. Three.js and React Three Fiber are not on the MVP path.

The first barista may be the scripted state machine. A live model is a step with its own gate, not a dependency of the first peer room.

## 2. Approval gate

The decisions below are accepted, including the age target of 15–25. Application code still waits for an explicit request to start Phase 0.

| # | Decision | Draft recommendation |
| --- | --- | --- |
| 1 | Stack | React, TypeScript, Vite, Tailwind, Supabase, RLS |
| 2 | Spatial UI | 2D places. Defer 3D |
| 3 | Who it is for | Approved: ages 15–25, self-attested as 15–17 or 18–25. Those cohorts do not share rooms. Under 15 and 26 or older stay out. |
| 4 | Social surface | Text rooms only. No DMs, voice, video, uploads |
| 5 | Points | Private CP and RP, server-authored, not spendable, no leaderboard |
| 6 | Preference | Private. Optional session-only “Happy to listen” badge |
| 7 | Encryption stance | Disclosed staff review of messages. Not end-to-end encrypted |
| 8 | When rooms are open | Only inside staffed `room_windows` |
| 9 | Barista v1 | Scripted host until a provider and a prompt eval are approved |
| 10 | Build start | Waiting for an explicit request. Then Phase 0, in order. |

Also needed before real users, not necessarily before an empty local prototype: legal entity, privacy contact, the guardian step for ages 15–17, moderator names, helpline re-check owner, and model contract if a model is used.

## 3. Phase order

Phases are gates, not calendar promises. Dates depend on staffing that this repository does not yet contain.

### Phase 0 — Skeleton, no strangers

**Build**

- Vite app, TypeScript, Tailwind, router, design tokens from the UX spec.
- Welcome, consent, pseudonym, Cafe shell, lobby, one room shell (Cafe peer area or Lounge), Help panel with text links.
- Supabase project, migrations for profiles, consents, rooms, visits, messages, blocks, reports, safety events, staff roles.
- RLS and the send, join, block, and report functions.
- Keyword path with the model absent: crisis signpost, ineligible-age lock, and cohort freeze. Join and presence tests prove the two age bands cannot see each other.
- A minimal staff queue that two operators can use.

**Done when**

- Schema test list in the database spec passes, including “no secret in the bundle.”
- Two staff accounts can join a room only inside a window, block each other, file a report, and see it on the queue.
- Help is readable with JavaScript disabled on the welcome page, at least as HTML links.

**Not in this phase.** Points, achievements, live model, all five illustrated rooms, research questions.

### Phase 1 — Scripted host and all five places

**Build**

- Scripted barista and preference chips.
- Rule-based suggestion and dismissible lobby.
- Garden, Lounge, Study Room, Campfire, with capacities, norms, and illustrations.
- Closed-room state.
- Rate limits and the first-day tighter limit.
- Account deletion and data export in a basic form, matching whatever retention decision exists by then.

**Done when**

- Journeys J1, J2, J5, J6, J7, J9, and J10 can be walked by staff on a phone-sized browser.
- A room cannot be joined outside a window by calling the API.
- Preference does not appear in another account’s presence payload.

### Phase 2 — Acknowledgements and private progress

**Build**

- Acknowledgement RPC, ledger, balances, caps, dampening, reversals.
- Progress screen and “How progress works.”
- The six achievements.
- Staff freeze and reverse.

**Done when**

- Journey J4 and J8 pass, including concurrent double-submit.
- A second account cannot read the first account’s balance.
- Room UI still has no scores.

### Phase 3 — Live barista, only if Phase 0–2 safety still holds

**Build**

- Edge function, secret in the platform, structured output, fallback on failure.
- Prompt eval set from the barista spec, run before the function is enabled.
- Daily completion cap.
- `llm_signal` writer that cannot clear keyword events.

**Done when**

- Distress fixtures do not call the provider (verified with a stub or logs that record “provider not called,” without storing the fixture text in open logs).
- Diagnosis fixtures do not name a disorder as the member’s.
- Invalid JSON falls back to the script.
- Provider and privacy notice match.

If the eval fails, the scripted host stays. That is a successful phase outcome, not a delay to hide.

### Phase 4 — Closed beta

**Who.** A small invited group aged 15–25. Proposal: start with about 20 people, rooms of the documented sizes, a few windows a week. The 15–17 cohort is invited only after the guardian step counsel requires is actually in the product. Expand only if moderation is keeping up, not because growth looks exciting.

**What members are told.** This is an early peer space, not a clinic or a crisis line. What is recorded. How to reach 1771, 1767, and 995. That they can leave.

**What the team watches**

- Task completion: arrive, choose or skip, enter, leave, open Help.
- Qualitative: low-pressure, felt safety, whether any connection felt real.
- Counts that are allowed to be small: blocks, reports, time to first staff look, keyword false positives, acknowledgement use.
- Harm signals: co-rumination, advice-dumping, people chasing points, anyone distressed by the barista.

**What is not a beta KPI.** Daily active users, time in app, disclosure volume, points issued, or any symptom scale. A symptom scale would turn the beta into a study and stops for ethics review.

**Stop the beta if**

- Moderation cannot meet the response target.
- Someone under 15 or 26 or older is in a peer room, or a 15–17 member and an 18–25 member can see each other.
- A secret was exposed.
- People are using HAVEN as their only support while in crisis and the Help path is failing.
- The acknowledgement loop is clearly producing performance or bullying.

Stopping is a planned outcome. Staff close `room_windows`.

### Phase 5 — Decide, do not automatically build

Only after Phase 4 notes exist:

- Keep, change, or remove points.
- Keep or rewrite the barista.
- Whether a second language is the next build.
- Whether any spatial prototype is worth a separate safety review.
- Whether a wider launch is responsible. Default is no, until moderation, legal, and the hypothesis notes say otherwise.

Direct messages, uploads, a points shop, public profiles, merging the two age cohorts, and admitting people under 15 or 26 or older are not Phase 5 defaults. Each requires its own design note and a new approval.

## 4. MVP boundary

The MVP is Phase 0 through a completed Phase 4 decision. It includes:

- Pseudonymous accounts for ages 15–25, in separate 15–17 and 18–25 rooms
- Scripted Cafe host, with a live model only if Phase 3 passed
- Five text places on a staffed schedule
- Block, report, keyword help path, staff queue
- Private CP, RP, and achievements
- Help panel for 1771, 1767, and 995

It excludes everything in the requirements’ out-of-scope list.

## 5. Validation plan

**Question.** After a visit, do invited young people aged 15–25 describe the space as safe enough and low-pressure enough to talk with peers in their own age group, and do any of them both give and receive ordinary acknowledgement?

**Method proposal.**

- Usability sessions with staff first, then with invited young people who have been told this is research-like product learning. Sessions with 15–17 year olds follow the consent path counsel sets, including a guardian where required.
- One skippable in-product question only after the privacy notice mentions it: “Did this visit feel low-pressure?”
- A short interview guide: what they thought they were walking into, whether they knew they could leave, whether they knew how to get help, whether points helped or got in the way.
- Review of moderation load.

**Not the method.** Scraping chats for sentiment as a health measure. Publishing quotes with pseudonyms that friends could recognise. Claiming the NPHS or IMH statistics as HAVEN’s impact.

If a university or partner requires IRB or an equivalent ethics review, Phase 4 recruitment waits for it. Product dogfooding by staff does not.

## 6. Technical sequence inside each phase

1. Migration and RLS tests.
2. Server functions.
3. UI.
4. Only then, any model call.
5. Two-browser pass of the journey that phase claims.

Do not build the points client before the ledger rejects forged writes. Do not illustrate five rooms before join windows work. Do not enable a provider before the scripted host and the Help panel exist.

## 7. Dependencies

| Dependency | Needed by |
| --- | --- |
| Explicit request to start building | Any phase |
| Supabase project in the chosen region | Phase 0 |
| Domain and magic-link email | Phase 0 on a shared URL; localhost is enough for staff |
| Two people willing to moderate | Phase 0 dry run, and every window in Phase 4 |
| Terms, privacy notice, norms reviewed | Before Phase 4, earlier if anyone outside the team can sign up |
| Helpline copy check dated that week | Phase 0, and again at Phase 4 |
| Model vendor, key, and eval owner | Phase 3 only |
| Ethics review, if this is human-subjects research, and the guardian step for ages 15–17 | Before Phase 4 recruitment of that cohort |

## 8. Risks to the schedule

The long pole is not the chat UI. It is moderation coverage, the privacy notice, and the guardian step for ages 15–17. A 3D cafe or a custom game economy would add months before the hypothesis is tested. That work is intentionally absent.

If the team is one person, Phase 4 should not happen. A single moderator cannot cover a queue and a backup. The build can stop at a staff prototype.

## 9. Suggested first build ticket, after approval

Create the Vite + React + TypeScript + Tailwind app and the Phase 0 tables for profiles, consents, rooms, windows, visits, and messages, with RLS denying cross-user reads. Put the static Help links on the welcome screen in the same change so safety UI is not a later sprint.

Do not add the model SDK in that ticket.

## 10. Document control

| Doc | Owns |
| --- | --- |
| PRODUCT_REQUIREMENTS.md | Problem, evidence, requirements, architecture, decisions |
| USER_JOURNEYS.md | Paths and failure journeys |
| UX_DESIGN_SYSTEM.md | Voice, visual system, screens |
| GAMIFICATION_SYSTEM.md | CP, RP, caps, achievements |
| DATABASE_SCHEMA.md | Tables, RLS intent, functions, retention proposal |
| AI_BARISTA_SPEC.md | Host behaviour, fallback, eval |
| SAFETY_AND_MODERATION.md | Help routes, age, reports, moderation, launch gates |
| MVP_ROADMAP.md | Sequence and stop rules |

If two documents conflict, safety and moderation win on harm controls, the database spec wins on data shape, and the requirements doc wins on scope. Update the losing document in the same change.
