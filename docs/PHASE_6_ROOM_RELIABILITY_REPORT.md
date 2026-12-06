# Phase 6: two-account safety and room reliability

Branch: `cursor/room-reliability` (uncommitted at the time of writing). Local Supabase project only. No production data was read or written.

## Summary

This phase tested the existing rooms with two and three accounts at once. It did not add features.

One P0 was found and fixed. When an account's status changed outside the room functions (the Cafe host moving someone to age review, or staff suspending or banning them), the open seat stayed open and the account could keep reading the room. A database trigger now closes the seat at once, and the read and presence rules now check account status.

Three smaller fixes were made: a capacity race in `join_room`, a column grant so roommates cannot read another person's private entry preference, and client recovery when the server has closed a seat. Two client fixes came from the manual browser pass: the WebGL check now releases its probe context, and a stale offline send warning now clears when the connection returns.

The Cursor browser holds one sign-in at a time. The second and third accounts were therefore driven from a Node script using the same public client library and anon key as the browser. No check here was run in two real browsers or on two phones.

**Conclusion: B. Suitable for internal staff testing only.** Reasons are in the last section.

## Test strategy

| Layer | What it covers | How to run | Data used |
|---|---|---|---|
| Component tests (Vitest, jsdom) | Room page behaviour under failure: drafts, honest errors, rejoin, pause, offline, Leave and unmount. Direction pad, connection banner, WebGL probe. | `npm test` | Mocked API. No network. |
| Database integration (SQL) | Room lifecycle, capacity, windows, cohort isolation, privacy, block, report, revocation. Runs as the database owner with the member's JWT claims set, and switches to the `authenticated` role for row-level security checks. | `npm run test:db` (runs `supabase/tests/phase*.sql`) | Throwaway `p6-…@example.invalid` accounts inside one transaction that ends in `ROLLBACK`. |
| Live API check (Node) | The same paths through the real PostgREST and Realtime stack with three signed-in accounts. | `npm run test:live` | Three fixed local accounts: Live Wren and Live Rook (18–25), Live Lark (15–17). The script refuses any non-localhost URL and deletes its own rows before and after. |
| Manual browser | The real Room page in the Cursor browser, with a second account seated by a temporary Node script. CDP request blocking and offline emulation. | Not automated | test1 (an existing local account) until its session ended, then Live Wren. |

Statuses used: **VERIFIED**, **IMPLEMENTED BUT NOT VERIFIED**, **PARTIAL**, **FAILED**, **BLOCKED BY ENVIRONMENT**.

## Results of the final runs

- `npm test`: 4 files, 20 tests passed.
- `npm run test:db`: 6 of 6 SQL suites passed (phase0 to phase4, and the new phase6).
- `npm run test:live`: 17 verified, 0 failed.
- `npm run check`: type check, production build, and phase 0 checks passed.
- After the runs: no `p6-` SQL accounts, no test reports or blocks, no open test seats, Lounge capacity back to 10, and `y15_17_rooms_open` still `false`.

Two mutation checks confirmed the new tests are not vacuous. Removing the rejoin call in `Room.tsx` made the rejoin test fail. Removing the "clear on online" listener made the offline send test fail. Both were restored.

## 1. Two accounts in one room

| ID | Scenario | Method | Expected | Actual | Evidence | Status | Remaining issue |
|---|---|---|---|---|---|---|---|
| 1.1 | Two 18–25 accounts enter the same open room | SQL §1, live L1 | Both join | Both joined | phase6.sql §1; L1 | VERIFIED | |
| 1.2 | Each sees the other's seat | SQL §1, live L2, browser | Both listed | Both listed; browser showed "Live Rook, Happy to listen" | L2; browser people list | VERIFIED | |
| 1.3 | A message appears for the other account | SQL §1, live L3a, browser | Visible to the other | Visible | L3a; browser showed "Rook here, checking the room." | VERIFIED | |
| 1.4 | Realtime delivery | Live L3b | Other account gets the insert event | Delivered, channel SUBSCRIBED | L3b | VERIFIED | |
| 1.5 | One leaves, the other stays connected | SQL §2, live L4 | Leaver gone from presence; other unaffected | As expected | L4 | VERIFIED | |
| 1.6 | Leave twice | SQL §2 | Second leave is harmless | No error, `left_at` unchanged | §2 | VERIFIED | |
| 1.7 | Join twice (refresh or second tab) | SQL §2, live L5 | One open visit | One open visit | L5 "open visits: 1" | VERIFIED | |
| 1.8 | Stale seat (no heartbeat for 45 s) | SQL §2 | Hidden from presence; closed on the next join; does not count against capacity | As expected | §2, §3 | VERIFIED | Stale seats are closed lazily on the next join to that room. Every read filters them out, so nobody sees them. |
| 1.9 | Recovery after the server closed a seat | Component test, SQL §2 | Client rejoins once; no duplicate visit | Rejoins once, then heartbeats the new visit | Room.test "heartbeat visit_missing rejoins once" | VERIFIED | |
| 1.10 | Capacity | SQL §3 (capacity set to 3) | Fourth join refused with `room_full`; stale seats free space | As expected | §3 | VERIFIED | |
| 1.11 | Two people take the last seat at the same moment | Code inspection | Only one gets it | `join_room` now locks the room row (`for update`) before counting | Migration `20261207120000` | IMPLEMENTED BUT NOT VERIFIED | Concurrency was not load-tested. |
| 1.12 | Closed room through a direct API call | SQL §3, live L6 | `outside_window` or `room_closed` | As expected | L6 "outside_window" | VERIFIED | |
| 1.13 | Two real browsers or two phones | Not run | | | | BLOCKED BY ENVIRONMENT | The Cursor browser holds one sign-in. A Node client stood in for the second person. A two-device human pass is still needed. |

## 2. Cohort isolation, 15–17 and 18–25

The 15–17 flag was set to true only inside the rolled-back SQL transaction. In the live database it stayed `false`, so the live 15–17 account could not join anything.

| ID | Scenario | Method | Expected | Actual | Evidence | Status | Remaining issue |
|---|---|---|---|---|---|---|---|
| 2.1 | 15–17 joins an 18–25 room | Live L7a | Refused | `cohort_closed` | L7a | VERIFIED | |
| 2.2 | With 15–17 rooms open (test only), both cohorts in the same room slug | SQL §4 | Separate presence and messages | No cross-cohort presence, messages, pseudonyms, or lobby counts | §4 | VERIFIED | |
| 2.3 | Realtime across cohorts | Live L3c | No event for the 15–17 account | None received | L3c | VERIFIED | |
| 2.4 | Direct table reads across cohorts | SQL §4 (RLS as `authenticated`), live L7b | No rows | No rows from `room_visits`, `messages`, `profiles` | §4; L7b | VERIFIED | |
| 2.5 | Lobby seat counts | SQL §4, live L7c | Counts own cohort only | As expected | L7c | VERIFIED | |
| 2.6 | Thank-you candidates and reports across cohorts | SQL §4 | Not offered; report gives `message_not_visible` | As expected | §4 | VERIFIED | |
| 2.7 | Listening preference (badge) | SQL §4–5 | Shown only to the same room and cohort | As expected | §4–5 | VERIFIED | |
| 2.8 | Private entry preference (`preference_at_entry`) | SQL §5, live L9 | Roommates cannot select it | Before the fix, a roommate could select the column (`join_room` never writes it, so it was always empty). After the fix: `42501` | §5 failed before the migration; L9 "42501" | VERIFIED (after fix) | |
| 2.9 | Another member's progress, balances, ledger, Cafe sessions | SQL §5, live L8 | Not readable | `staff_read_balances` gives `not_staff`; RLS returns no rows | §5; L8 | VERIFIED | |

## 3. Block

| ID | Scenario | Method | Expected | Actual | Evidence | Status | Remaining issue |
|---|---|---|---|---|---|---|---|
| 3.1 | Block hides both people from each other | SQL §6, live L10a, browser | Presence and messages hidden both ways | Browser: Rook gone from people and messages; notice "You won’t see each other here." | §6; L10a; browser | VERIFIED | |
| 3.2 | Blocked person learns nothing | SQL §6, live L10a | No readable row, no notification | As expected | §6 | VERIFIED | |
| 3.3 | Block twice | SQL §6, live L10a | Harmless | No error, one row | §6 | VERIFIED | |
| 3.4 | Unblock restores | SQL §6, live L10b, browser | Both visible again | Browser: unblocked in Settings ("No one is blocked."), then Rook and his message were visible again | L10b; browser | VERIFIED | |
| 3.5 | Block fails on the network | Browser with `rpc/block_user` blocked | Error shown, nothing claimed | "That didn’t go through. Try again, or use Help if you need support now." Rook still listed | Browser | VERIFIED | |
| 3.6 | Unknown user id | Code inspection | | `block_user` returns `not_found` for a random uuid | | PARTIAL | Low-risk existence signal. P2. |

## 4. Report

| ID | Scenario | Method | Expected | Actual | Evidence | Status | Remaining issue |
|---|---|---|---|---|---|---|---|
| 4.1 | All eight categories accepted | SQL §7 | Each stored | All eight stored | §7 | VERIFIED | |
| 4.2 | Staff queue shows details, reporter, reported, linked message | SQL §7, live L11, browser plus SQL | All present | Browser report: category spam, details "phase6 browser report", reporter test1, reported Live Rook, Lounge, linked message "Rook here, checking the room." | §7; L11; SQL read-back | VERIFIED | |
| 4.3 | Members cannot read the queue or the table | SQL §7, live L8, L11 | `not_staff`; `42501` | As expected | L8 | VERIFIED | |
| 4.4 | Invalid input and limits | SQL §7 | `invalid_report`, `report_invalid`, `message_not_visible`, `rate_limited` | As expected | §7 | VERIFIED | |
| 4.5 | Report fails on the network | Browser with `rpc/report_user` blocked | Error, note and reason kept, no thank-you | "The report didn’t send. Your note is still here…"; note and "spam" kept; no thank-you | Browser; Room.test | VERIFIED | |
| 4.6 | No false success, no ghost row | Browser, then SQL | Failed attempt creates nothing; retry creates one row | Exactly 1 row after one failed and one successful attempt | SQL count = 1 | VERIFIED | |
| 4.7 | Thank-you only after success | Browser, Room.test | | "Thanks. A person on the team will look at this…" appeared only after the real send | Browser | VERIFIED | |
| 4.8 | Duplicate reports | Code inspection | | Allowed up to the rate limit of 5 an hour | | PARTIAL | Staff may see repeats. P2. |

## 5. Network failure and recovery

| ID | Scenario | Method | Expected | Actual | Evidence | Status | Remaining issue |
|---|---|---|---|---|---|---|---|
| 5.1 | Send while offline | Browser (CDP offline), Room.test | Refused, draft kept, no API call | "You’re offline. This message stays in the box."; draft kept | Browser; Room.test | VERIFIED | |
| 5.2 | Help and Leave while offline or failing | Browser, Room.test | Both available | Both present while offline and while paused | Browser; Room.test | VERIFIED | |
| 5.3 | Offline banner | Browser, ConnectionBanner.test | Shown, then cleared | Shown | Browser | VERIFIED | |
| 5.4 | Stale offline send warning after reconnect | Browser | Clears | Before the fix, it stayed on screen after coming back online. Now cleared on `online`, with a test and a mutation check | Room.test | VERIFIED (after fix) | |
| 5.5 | Failed send keeps the draft | Room.test | Draft kept, honest message | As expected | Room.test | VERIFIED | |
| 5.6 | Seat closed while away (send) | Room.test | Rejoin, draft kept, "Send it again" | As expected | Room.test | VERIFIED | |
| 5.7 | Polling and heartbeat while offline | Room.test | Skipped; catch up on `online` | As expected | Room.test | VERIFIED | |
| 5.8 | Realtime drop shows "Live updates are paused" | Room.test (channel status), browser | Notice while disconnected; polling continues | Unit test passes. In the browser, CDP offline mode did not close the open WebSocket (still subscribed after 56 s), so the notice could not be triggered that way | Room.test | PARTIAL | Needs a real disconnect (Wi‑Fi off, or stopping Realtime). |
| 5.9 | Reconnect with no duplicates | Browser | No duplicate messages or people | 5 messages, 5 unique, after reconnect | Browser | VERIFIED | |
| 5.10 | Session ended elsewhere while in a room | Observed during the browser pass | Clear explanation, draft kept | test1 was signed out on another device at 18:31 (not by this test). HAVEN signs out every device. The browser kept working on its access token until the next refresh failed with `refresh_token_not_found`, then went silently to the sign-in page. The draft was lost. The server closed the abandoned seat on the next join (59 s after its last heartbeat) | Auth log; `room_visits` | FAILED | No explanation and the draft is lost. P1. |
| 5.11 | Hidden tab | Room.test (visible triggers a heartbeat), browser | Rendering stops; heartbeat catches up when visible | A second tab in the Cursor browser did not hide the room tab (`document.hidden` stayed false) | Room.test | BLOCKED BY ENVIRONMENT | Browsers stop `requestAnimationFrame` in hidden tabs, so rendering should stop. Background timers are throttled, so a tab hidden for several minutes can drop out of presence until it is visible again, then rejoins. |

## 6. Room lifecycle and backend authority

| ID | Scenario | Method | Expected | Actual | Evidence | Status | Remaining issue |
|---|---|---|---|---|---|---|---|
| 6.1 | Join, heartbeat, leave | SQL §1–2, live, browser | Server records each | As expected; browser Leave closed the visit within a second | §1–2; `room_visits` read-back | VERIFIED | |
| 6.2 | Leave someone else's visit | SQL §2 | `visit_missing` | As expected | §2 | VERIFIED | |
| 6.3 | Windows and closed rooms | SQL §3, live L6 | Refused outside a window | As expected | L6 | VERIFIED | |
| 6.4 | `points_frozen` | SQL §8 | Keeps room access (by design) | Seat kept | §8 | VERIFIED | |
| 6.5 | Moved to age review from the Cafe | SQL §8, live L12 | Seat closed, reading stops, heartbeat and rejoin refused | Before the fix, the seat stayed open and the account kept reading. After the fix: seat closed; heartbeat `not_active`; rejoin `not_active` | §8 failed before the migration; L12 | VERIFIED (after fix) | |
| 6.6 | Suspended or banned | SQL §8 | Same | Seat closed, cannot read | §8 | VERIFIED | |
| 6.7 | `age_ineligible` even if the trigger is bypassed | SQL §8 with triggers disabled | Still cannot read or appear | As expected (status checks in the read rules) | §8 | VERIFIED | |
| 6.8 | Client response to revocation | Room.test | Room paused, Help and Leave kept | "Peer places are paused on this account. You can still use Help." | Room.test | VERIFIED | |
| 6.9 | Leave on unmount or browser back | Room.test, browser | `leave_room` called | Called | Room.test | VERIFIED | |
| 6.10 | Full page navigation or closing the tab | Browser (navigated by URL to Settings) | Seat ends | No leave is sent. The server expiry hides the seat after 45 s | Browser | PARTIAL | No keepalive leave on unload. P2. |
| 6.11 | Leave button | Browser, 3 clicks in this pass | Navigates to the lobby | All 3 navigated. The single failed click from Phase 5 did not recur | Browser | VERIFIED | |

## 7. Performance and resource release

| ID | Scenario | Method | Expected | Actual | Evidence | Status | Remaining issue |
|---|---|---|---|---|---|---|---|
| 7.1 | Main bundle | Production build | Reasonable | 549.95 KB (160.05 KB gzip) | `npm run check` | VERIFIED (measured) | Above Vite's 500 KB warning. P2. |
| 7.2 | Scene bundle | Production build | Loaded only inside a room | 957.09 KB (257.20 KB gzip), lazy | Build output | VERIFIED (measured) | Large for mobile data. P2. |
| 7.3 | Room initial load (dev server, local) | Browser timing | Usable controls before the scene | Leave and composer at 57 ms; canvas and presence at 242 ms | Browser | VERIFIED (measured) | Dev-server timing on a desktop. Not a phone or production number. |
| 7.4 | Scene context released on Leave | Browser, recording WebGL contexts | Context lost, no frames | `isContextLost()` true; 0 animation frames in 3 s; no canvas | Browser | VERIFIED | |
| 7.5 | WebGL probe context | Browser | Released | Before the fix, the availability probe left one extra live context per room entry (browsers cap these at around 16). After the fix it is released at once | Browser; webgl.test | VERIFIED (after fix) | |
| 7.6 | Rendering while visible | Browser | | The scene renders every frame even when nothing moves | Browser | PARTIAL | Battery use on phones. P2. |
| 7.7 | Hidden-tab rendering | | Stops | See 5.11 | | BLOCKED BY ENVIRONMENT | |

## Changes made in this phase

- `supabase/migrations/20261207120000_phase6_room_authority.sql`
  - Trigger `profiles_close_visits` closes open seats when status leaves `active` or `points_frozen`, or when the age band changes. The function is not executable by members.
  - Presence and message reads check the viewer's (and, for presence, the other person's) status.
  - `heartbeat_visit` refuses ineligible accounts with `not_active`.
  - `join_room` locks the room row before counting capacity.
  - `room_visits` column grant excludes `preference_at_entry`.
- `src/pages/Room.tsx`
  - Rejoins once when the server has closed the seat.
  - Pauses with Help and Leave kept when the account is no longer eligible.
  - Skips polling and heartbeats offline and catches up on reconnect.
  - Keeps the draft on every failure.
  - Clears the offline send warning on reconnect.
- `src/space/webgl.ts`: releases the probe context.
- `src/space/MovePad.tsx`: guards `setPointerCapture`.
- Tests and scripts:
  - `vitest.config.ts`, `src/test/setup.ts`, and four test files.
  - `supabase/tests/phase6.sql`.
  - `scripts/run-sql-tests.mjs`, `scripts/phase6-live-check.mjs`.
  - npm scripts `test`, `test:db`, `test:live`.

No RLS was weakened, nothing was added to the client's grants, and no rate limit, moderation rule, or eligibility check was relaxed. The 15–17 flag was not changed in the live database.

## Open issues

### P0

None open. The one P0 found in this phase (room access survived a status change made outside the room functions) is fixed and verified in SQL and live.

### P1

1. **No two-device human pass.** Every two-person check used one browser plus a Node client. Before anyone outside the team takes part, two staff should run the room on two real devices, including one phone.
2. **Session ended elsewhere.** If an account is signed out on another device, an open room drops to the sign-in page without explanation and loses the draft. Sign-out ends every device (5.10).
3. **Real realtime disconnect not exercised in a browser.** The "Live updates are paused" path is unit-tested only (5.8).
4. **Capacity race fix not load-tested** (1.11).
5. **Earlier items still open from the roadmap and safety docs.** These are not code: legal entity and PDPA contact, named safety owner and moderators with a backup, counsel's view on self-attestation, the 15–17 guardian step, and the research consent path for usability sessions.

### P2

1. Duplicate reports are allowed within the rate limit (4.8).
2. `block_user` reveals whether a user id exists (3.6).
3. No keepalive leave on page unload; the seat lingers for up to 45 s (6.10).
4. Hidden tabs are throttled and can drop out of presence until visible again (5.11).
5. Stale seats are closed lazily on the next join (1.8). They are invisible meanwhile.
6. Bundle sizes (7.1, 7.2) and continuous rendering (7.6).
7. Access tokens stay valid until they expire after a sign-out. Safety controls do not depend on this, because status is checked on the server at every call, as 6.5 to 6.7 show.

## Conclusion

**B. Suitable for internal staff testing only.**

The room's safety mechanics held up under test once the P0 was fixed:

- Cohorts stay separate.
- Revocation is immediate.
- Block and report work, fail honestly, and leak nothing.
- Drafts survive the network failures that were tested.

That is not enough for C:

- No check has been run by two people on two real devices.
- A real realtime disconnect and a real hidden tab were not exercised.
- The session-end case loses a draft without explanation.
- The non-code prerequisites the safety documents require before real users are still open: named moderators on duty, consent path, legal entity, and PDPA contact.

A controlled, supervised session with invited 18–25 participants can be reconsidered after the P1 items are closed. This report does not support a public launch or a beta, and the 15–17 cohort stays closed.
