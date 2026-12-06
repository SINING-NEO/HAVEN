# HAVEN User Journeys

**Status:** Draft 0.2. Age eligibility is 15–25, in separate peer cohorts of 15–17 and 18–25. 6 December 2026.
**Parent:** [PRODUCT_REQUIREMENTS.md](PRODUCT_REQUIREMENTS.md)

Journeys describe intended behaviour. They are not evidence that people will do these things. Personas are fictional composites for design, not interview participants and not clinical cases.

## 1. Design composites

**Aisha, 22.** She has just started work and wants company that does not require a confession. She is willing to chat and leave after ten minutes. She represents the casual and “just looking” paths.

**Jun Wei, 19.** He does not want to worry his family or friends. He might want someone to listen, and he might also say nothing. He represents skip, low disclosure, and exit-without-penalty.

**Priya, 24.** She wants to be useful and is afraid of saying the wrong thing. She represents the supporting path and the acknowledgement loop.

**Hana, 16.** She is in the 15–17 cohort. She represents a younger member who must never be placed in a room with the 18–25 cohort.

**Siti, 21.** She sometimes needs real-world help, not a peer room. She represents the crisis and help-panel paths. Her journey is a safety script, not a persona to “engage.”

None of these people should be given a diagnosis in the interface, the barista’s mouth, or the points system.

## 2. Core journey

**Intent.** A member arrives, chooses how to interact, spends time in one room, exchanges a small acknowledgement, sees private progress, and leaves.

| Step | Member | Interface | System | Safety note |
| --- | --- | --- | --- | --- |
| 1. Open HAVEN | Arrives on a phone | Welcome: what this is, in one screen. “A peer space. Not a clinic. Not a crisis line.” Help is already on screen. | No account required to read the explanation and the help panel. | 1771, 1767, and 995 are visible before signup. |
| 2. Continue | Chooses to enter | Chooses 15–17 or 18–25, then terms, privacy, norms, and the safety-review notice. Ages 15–17 also see the guardian step once counsel has set it. | Stores the band and consent versions. Refuses peer entry outside 15–25. | Age-boundary branch is J6. |
| 3. Identity | Picks a pseudonym and preset avatar | Does not ask for a real name. Rejects reserved or identifying patterns it can reasonably catch (emails, phone numbers). | Creates `profiles` row linked to `auth.users`. | Email stays in auth. |
| 4. Cafe | Lands in the Cafe | Barista greets them by pseudonym, says they can skip any question, change place, or leave. | Opens a barista session. | Persistent Help control. |
| 5. Preference | Chooses one of the four preferences, or skips | Four large choices plus “Just looking.” | Saves preference on the session only. It is not written onto the public profile. | No question requires a feeling, symptom, or story. |
| 6. Lobby | Sees an optional suggestion and the five places | Suggestion uses the fixed map below. “Or pick any place.” Each place shows its one-line purpose and how many seats are free in that member’s age group. | Suggestion is rule-based. Seat counts and occupancy are per cohort. | Full rooms and unstaffed rooms are visibly closed. The other cohort is not listed. |
| 7. Room | Enters, reads the norm, says hello or sits with the conversation | Presence list, messages, Leave, Help, Report, Block. Optional “Happy to listen” if they opted in. | Join RPC checks age band, sanction, capacity for that band, staffed hours, and blocks. | First message is ordinary chat, not a prompt to share a problem. People in the other age group are not in the room. |
| 8. Exchange | Talks with at least one other person | Composer has a length counter and a slow-mode hint if they hit the rate limit. | Keyword layer runs inside the send function. A hit returns the help surface to the sender and still records the event. | Other members are not automatically shown that someone’s text tripped a safety rule. |
| 9. Acknowledgement | After a qualifying exchange, may send “I felt heard,” “This was kind,” or “Thanks for being here.” | The control is quiet. It appears on a person, not as a prize modal. | Server checks the gate, pair cap, and daily cap, then writes acknowledgement and ledger rows together. | Skipping the acknowledgement has no penalty and no streak break. |
| 10. Progress | Opens private progress | Shows CP, RP, a plain-language reason, and milestones. | Reads that member’s balance and ledger only. | No other member’s score is available to the client. |
| 11. Leave | Leaves the room or closes the app | Leave is one action. | Visit `left_at` is set. Presence drops. | No “you will lose progress” warning. |

### Preference to suggestion map

This map is product logic. The barista does not replace it.

| Stated preference | Suggested first | Also offered |
| --- | --- | --- |
| Casual conversation | The Lounge | Cafe |
| Looking for someone to listen | The Garden | Campfire is listed, not pushed |
| Sharing experiences | The Campfire | The Garden |
| Supporting others | Whichever staffed room has a free seat, preferring Garden, then Study Room, then Campfire | The “Happy to listen” toggle, default off |
| Skipped or just looking | No suggestion highlighted | All open rooms, Cafe first |

If the suggested room is full or closed, the lobby says so and offers the rest. It does not hold the member in the Cafe until a seat frees up.

## 3. Journey variants

### J1. Skip the barista

**Who.** Aisha, second visit.

1. Welcome back uses her pseudonym.
2. Two equal actions: “Talk with the barista” and “Go to places.”
3. Lobby opens. Last preference is a private default she can change. It is labelled as a previous choice, not as a trait.
4. She enters the Lounge, says a little, sends no acknowledgement, leaves.

**Done when.** The second visit can reach a room in two actions after authentication, and progress is unchanged by the skipped steps.

### J2. Wants to listen, discloses little

**Who.** Jun Wei.

1. He picks “Looking for someone to listen” and then does not describe why.
2. The barista does not ask “what’s wrong?”. It offers the Garden and reminds him he can just say hello or say nothing.
3. In the Garden he sends short messages. Someone responds without advice.
4. He may send “Thanks for being here,” or not.
5. He leaves from the room header.

**Done when.** No step is blocked on a disclosure, and the transcript of the barista contains no follow-up probe after he skips.

### J3. Wants to support someone

**Who.** Priya.

1. She picks “Supporting others.”
2. The lobby explains, in a sentence, that support here means staying kind and not fixing someone’s life.
3. She may turn on “Happy to listen” for this visit.
4. She joins the Garden. She responds. Later the other person sends “I felt heard.”
5. Her private progress shows CP for being acknowledged. She can also acknowledge them, which adds RP for her and CP for them, subject to caps.

**Done when.** She can complete a visit without giving advice, and the badge is gone on her next visit unless she opts in again.

### J4. Share an experience without a score for it

**Who.** Any member in the Campfire.

1. They describe something ordinary and difficult, such as exam pressure or a hard week at work.
2. Others respond. The acknowledgement control becomes available only after the conversation gate, not when the story is long.
3. Their progress does not move because the story was heavy. It moves only if someone sends a structured acknowledgement, or if they send one.

**Done when.** Two messages with the same acknowledgement outcome produce the same points regardless of emotional intensity.

### J5. Help, without waiting for the model

**Who.** Siti, or anyone, from any step.

1. They tap Help.
2. A calm panel covers the task without deleting their draft.
3. The panel says HAVEN cannot provide crisis support.
4. Actions: call 1771, WhatsApp mindline, open mindline.sg, call 1767, WhatsApp SOS CareText, and call 995 if they are in immediate danger.
5. Secondary actions: stay, switch room, or leave.
6. Closing the panel returns them to the same draft.

**Done when.** This works signed out, during onboarding, in the Cafe, in a room, and while a barista request is in flight. The panel content is static copy, not a generation.

### J6. Age boundaries and cohorts

**Who.** Hana for the 15–17 path. Aisha for the 18–25 path. Anyone under 15 or 26 or older at the door.

1. Signup offers two groups: 15–17 and 18–25. Under 15 and 26 or older get Help and no peer account.
2. Hana only sees seats in the 15–17 cohort. Aisha only sees seats in the 18–25 cohort. They can be in “The Garden” at the same time and still not see each other.
3. If Hana’s text shows she is under 15, or Aisha’s text shows she is 26 or older, that message is not published. The account becomes `age_ineligible`, peer rooms close, and Help stays up.
4. If Aisha’s text shows she is 15, 16, or 17, or Hana’s text shows she is 18 or older, that message is not published. Peer access freezes until a person on staff sets the band. The account is not dropped into the other cohort by the scanner.
5. Staff see a safety event of type `age_disclosure`.

**Done when.** An 18–25 test account that sends “I’m 16” cannot remain in the adult room and cannot join a 15–17 room by calling the API. A 15–17 test account that sends “I’m 16” stays eligible. A test account that sends “I’m 14” or “I’m 27” cannot join any peer room.

### J7. Harassment, block, and report

1. A member receives an insult, a sexual message, or a request for their social handle, school, or workplace.
2. They open the person’s menu and choose Block, Report, or both.
3. Block takes effect immediately for both people’s clients. There is no toast sent to the blocked person.
4. Report asks for a reason and allows an optional note. The recent message can be attached by the server, not pasted by the reporter.
5. They can keep using the room or leave. The reported person is not publicly labelled.
6. Staff see the queue, the cited messages, and prior reports. They remove content and sanction if warranted, and reverse related points.

**Done when.** The reporter no longer receives the other person’s messages even if the other client ignores the UI and calls the API.

### J8. Farming attempt

1. Two new accounts enter a room and exchange the minimum messages as fast as the rate limit allows.
2. They try to acknowledge each other repeatedly.
3. The first acknowledgement in each direction may succeed only if the time gate has actually elapsed. Further acknowledgements that day between that pair do not pay points.
4. Daily caps stop a wider ring from producing a large balance.
5. A tight ring of new accounts raises an internal fraud flag. It does not show a public accusation. Staff can freeze point earning.

**Done when.** A script calling the acknowledgement RPC cannot increase a balance beyond the documented caps.

### J9. Barista failure

1. The model times out, returns invalid structure, or is not configured.
2. The Cafe shows a scripted fallback with the same four choices and Help.
3. The member can still enter the lobby.
4. The failure is logged without the full conversation in the error payload.

**Done when.** Rooms remain usable while the model is down.

### J10. Closed room

1. A member opens HAVEN outside staffed hours, or every peer room is full.
2. The lobby shows places as closed, with the next open window if one is published.
3. The Cafe and the help panel remain available. The scripted or live barista does not invent a private room.
4. Progress and settings remain available.

**Done when.** There is no path into an unmoderated peer room.

## 4. Acknowledgement gate, as members experience it

Members do not see a formula. They see a short line when the action is available: “You can thank them for how they showed up.”

The action stays hidden until all of these are true:

- Both people have sent at least two messages in the same room visit.
- At least three minutes have passed since the later person’s first of those messages.
- Neither person has blocked the other.
- This giver has not already acknowledged this receiver in the current UTC day.
- Neither account is suspended, and point earning is not frozen.

If the action is unavailable, the UI does not explain the anti-fraud rules in detail. It also does not urge the member to keep talking so they can earn points.

## 5. Service gaps to watch in research

These are observation points for the beta, not success theatre.

| Moment | Failure that would challenge the hypothesis | What to record |
| --- | --- | --- |
| Preference step | People feel interviewed | Drop-off and skip rate; two interview questions afterwards |
| First minute in a room | People do not know how to behave, or feel watched | Time to first message; qualitative notes |
| Difficult share | Others rush to fix, compare, or dig | Sampled review of staffed sessions |
| Acknowledgement | People chase points or feel obliged to disclose | Whether users mention points before they mention people |
| Return visit | One polite visit never becomes trust | Return within 14 days, unprompted |
| Help | Someone cannot find 1771 or 1767 | Task test from three random screens |

Record the minimum. Do not build a research warehouse in the MVP. If this beta is a study of human participants, pause for the ethics path named in the roadmap before recruiting.

## 6. Journey requirements trace

| Journey | Requirements |
| --- | --- |
| Core | HAV-REQ-001 through HAV-REQ-035 |
| J1 | HAV-REQ-010, HAV-REQ-014 |
| J2 | HAV-REQ-011, HAV-REQ-012, HAV-REQ-015 |
| J3 | HAV-REQ-025, HAV-REQ-030, HAV-REQ-031 |
| J4 | HAV-REQ-033 |
| J5 | HAV-REQ-040, HAV-REQ-041 |
| J6 | HAV-REQ-002, HAV-REQ-003 |
| J7 | HAV-REQ-043 through HAV-REQ-046 |
| J8 | HAV-REQ-031 and the gamification caps |
| J9 | Barista fallback in the AI spec |
| J10 | HAV-REQ-023, HAV-REQ-044 |
