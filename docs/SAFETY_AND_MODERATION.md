# HAVEN Safety and Moderation

**Status:** Draft 0.2. Age eligibility is 15–25, in separate peer cohorts of 15–17 and 18–25. 6 December 2026.
**Parent:** [PRODUCT_REQUIREMENTS.md](PRODUCT_REQUIREMENTS.md)

HAVEN is a small, pseudonymous peer-chat product. It is not a crisis line, not a clinical service, and not a child-safety platform. This document is the control design for the MVP. It does not remove the need for a legal review, a named moderator rota, or a fresh check of every helpline before release.

## 1. Safety goals

1. A person can reach national mindline 1771 and Samaritans of Singapore 1767 in one action from any screen, without an account and without a model reply.
2. Peer contact is limited to small text rooms that are open only while a human can review reports.
3. Harassment, sexual harm, hate, doxxing, and being outside the age range have a block, a report, and a staff action.
4. No single language model is the thing that decides an emergency is absent.
5. Members are told, before they chat, that safety review can read messages and that chats are not end-to-end encrypted.
6. The product does not score, publish, or reward vulnerability.

## 2. What HAVEN will not pretend to do

- It will not diagnose risk, assign a suicide-risk score, or promise that “our AI will detect if you’re in danger.”
- It will not automatically call 995, 1771, or 1767. Placing those calls is the person’s choice, from buttons that dial or open the official channel.
- It will not leave peer rooms open overnight with nobody on the queue.
- It will not put ages 15–17 in a peer room with ages 18–25, and it will not admit anyone under 15 or 26 or older.
- It will not offer private messages in the MVP. Private channels are where grooming and coercion are hardest to see.
- It will not upload member photos in the MVP.

If someone is in immediate danger, the copy tells them to call **995** or go to the nearest A&E. That instruction sits above peer chat and above the barista.

## 3. Verified support routes to show

Re-verify numbers, WhatsApp identities, and URLs on implementation day and at every release. As checked for this draft on 6 December 2026:

| Need | Route | Source basis |
| --- | --- | --- |
| Mental health support, 24/7, including anonymous contact | Call **1771**. WhatsApp **6669 1771**. Web [mindline.sg](https://mindline.sg). | MOH, national mindline launch, 18 June 2025; MOH mental health services page; MOE resources page updated 16 October 2026 |
| Suicidal crisis, someone to listen, 24/7 | Call Samaritans of Singapore **1767**. WhatsApp CareText **9151 1767**. | SOS contact page; MOH directs people who are feeling suicidal here or to a hospital emergency department |
| Life-threatening emergency | **995** or nearest A&E | MOE resources page and mindline “get help” guidance |

The Help panel lists those three tiers in that order of specificity: emergency first if they are in immediate danger, then SOS, then mindline. Buttons show the number in the text label. Links open the official sites, not a copy of their content hosted by HAVEN.

Also link to the MOH mental health services page for people who want a service directory. Do not invent a CHAT or IMH phone number in the panel unless a named reviewer has confirmed it that week. MOE describes CHAT and community teams as in-person youth routes; a directory link is safer than a stale number.

**Copy limit.** The panel says these are independent services. HAVEN does not speak for them and does not know if a call was answered.

## 4. Age

**Decision.** Peer features are for ages 15–25, attested as one of two bands: `y15_17` or `y18_25`. The product stores the band and the policy version. It does not store a full date of birth unless counsel later requires that.

Self-attestation is weak. It gives honest people a clear door and a clear rule when someone later states an age. It does not stop a person who lies. That residual risk is accepted only for a small staffed beta, and only with the cohort rules below. It is not a sufficient control for a public or unstaffed launch.

**Cohorts.** A 15–17 member and an 18–25 member do not share presence, messages, or acknowledgements. Capacity is per place per band. The scanner must never “fix” a mismatch by moving an account into the other band. An adult who types “I’m 16” has to be kept out of the younger rooms, not granted them.

**Guardian step.** Ages 15–17 are minors. Their peer rooms stay closed until counsel confirms the notice or consent a parent or guardian must receive. Ages 18–25 consent for themselves. The product does not collect a guardian’s name or contact unless that review says to.

**When text states an age**

| Disclosure | Effect |
| --- | --- |
| Age 15–17, account already in `y15_17` | No age action. |
| Age 18–25, account already in `y18_25` | No age action. |
| Under 15, or 26 or older | Do not publish. Set `age_ineligible`. End visits. Show Help. Ignore later `join_room` calls. |
| Age that only contradicts the stored band | Do not publish. Freeze peer access. Staff set the band after review. Do not auto-join the other cohort. |

“Secondary school” by itself is not a lock. Members aged 15–17 are often still in secondary school or junior college. Explicit ages under 15, and phrases a reviewer has marked as clearly under 15, use the ineligible path. Ambiguous school-year phrases freeze for staff review rather than guessing.

Staff can restore a false positive. The restore is an audited moderation action. The model cannot restore it or move a band.

The IMH study’s 15–35 range is context for the problem. Eligibility is the approved 15–25 product range, not the whole study sample.

## 5. Identity, privacy, and consent

**Pseudonym.** Unique, 3–20 characters, preset avatar, no real-name prompt. Reject names that look like phone numbers or email addresses. Do not import a legal name from a social login.

**Minimum data.** Email for magic-link sign-in, pseudonym, avatar key, age band, consents, messages, safety records. No school, unit, workplace, NRIC, precise location, or date of birth in the MVP schema.

**Consent before peer chat.** Terms, privacy notice, community norms, and this sentence in substance: “Messages are not end-to-end encrypted. People who moderate HAVEN may read messages and reports to enforce the rules and respond to safety concerns. A model provider may process what you send the Cafe host, as described in the privacy notice.”

**Why not end-to-end encryption.** Staff have to read a reported message. Hiding content from the operator would make the report path ornamental. The honest design is disclosed review, short retention, and tight access. A design that promised secrecy and also moderated plaintext would be worse.

**PDPA, in product terms.** The legal entity is still an open item. Before real users:

- Name the controller and a contact.
- Say why data is collected, who the subprocessors are (at least Supabase and the model provider), and how long data is kept.
- Support access and deletion requests from Settings, with the retention exceptions for safety records stated up front.
- Host in Singapore, or get an explicit decision if the vendor cannot.
- Do not use chat content to train a model HAVEN controls, and contractually prefer a provider configuration that does not train on these prompts.
- Do not sell personal data. Do not add advertising profiles.

The retention proposal in [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) is the working default until counsel replaces it.

**Overlapping lives.** Singaporean youth often share schools, NS, workplaces, and faith communities. Norms tell people not to ask for identifying details and not to carry someone’s story outside. The product does not collect those details at signup. This reduces risk. It does not make re-identification impossible in a small room.

## 6. Layers that do not depend on a model

### 6.1 Always-on Help

Static component. Works signed out. Works if JavaScript for the barista fails, as far as the static shell can: the welcome page includes text links for 1771, 1767, and 995, not only a button that mounts after hydration. Those text links are the baseline.

### 6.2 Room structure

- Five rooms, capacities in the UX spec, no member-created rooms.
- Text only, 600 characters, rate limits (proposal: 8 messages per 5 minutes and 40 per hour per account, lower for the first day).
- No direct messages, no uploads, no voice.
- Rooms joinable only inside `room_windows` that match a published staffed rota.
- Presence drops within 45 seconds of a lost client so a seat frees.
- Message history available to the room is short (proposal: 24 hours), so HAVEN does not become a searchable diary.

### 6.3 Block and report

- Block is immediate and mutual for visibility. No notification to the blocked person. No points side effect.
- Report categories: harassment, sexual, hate, spam, doxxing, age eligibility, safety concern for another person, other. Age-eligibility and sexual reports in the 15–17 cohort are looked at first.
- The server attaches message ids. Reporters are not asked to paste a transcript.
- Report rate limit so the tool cannot be used to flood someone.
- Reporter sees status only: received, in review, action taken, no action. They do not see the other person’s sanction details.

A safety concern for another person opens Help for the reporter as well, with the line: “You can tell them about 1771 and 1767. You don’t have to handle it alone, and you are not expected to be their counsellor.” Staff review that report. The product does not broadcast the concern to the room.

### 6.4 Keyword and phrase layer

A server-side list, maintained by a named human, runs inside `send_room_message` and inside the barista edge function before any model call.

Keep three lists, with different effects:

| List | Examples of the category, not the full list | Effect |
| --- | --- | --- |
| Crisis and self-harm | Statements of intent to die, requests for methods or quantities, “I don’t want to be here anymore” class phrases | Return `crisis_signpost`. For peer chat, still deliver the message unless it contains method detail. For method detail, do not publish the method into the room; show Help to the sender; store the event. For the barista, do not call the model. |
| Age boundary | Explicit ages outside the account’s allowed effect in section 4. School-year phrases only where a reviewer has marked them as clearly under 15 or clearly adult. | Ineligible lock, or cohort freeze. Do not publish. Do not call the model on the barista path. |
| Abuse and exploitation | Sexual content involving minors, grooming requests, slurs, doxxing patterns (phone, NRIC-like strings, “what school are you from” can be norm-warned on first hit and blocked when repeated or combined with a report) | Block publish of sexual exploitation content always. Other abuse: block or publish-and-flag according to a staff playbook written before beta, not according to a model. |

Matching should fold case and strip zero-width characters so trivial obfuscation still hits. That is a reliability measure for people in distress, not a contest to outsmart evasion. A determined person can bypass a list. That is why the list is not the only control: Help is always visible, reports exist, rooms are staffed, and an optional model signal can add a review event.

**The model signal**

- May insert `safety_events.source = 'llm_signal'`.
- May cause the Help panel to open.
- May not delete a message, unlock an account, clear a keyword event, or decide that a human review is unnecessary.
- Is skipped entirely when the keyword layer already returned a crisis signpost, so the most serious text is not copied to a provider just to be classified.

False positives will happen, especially with slang. The member can close the Help panel and keep going. Closing it does not delete the safety event. Staff sampling reviews false positives so the list does not become noise.

### 6.5 Account controls

- Magic link, rate-limited.
- New-account dampening on points, from the gamification spec, also slows multi-account farming.
- Sanctions: freeze points, suspend, ban, age lock, cohort freeze. Each writes `moderation_actions`.
- Suspended and banned accounts fail `join_room` and `send_room_message`.

## 7. Human moderation

**Role.** Platform safety: enforce norms, remove content, sanction accounts, escalate product bugs. Moderators are not hired as counsellors and are not asked to provide therapy in the queue.

**Before any non-staff member enters a room**

- At least one moderator is on duty for the whole window, with a backup contact.
- The queue is reachable from a staff route protected by `staff_roles`.
- A written playbook exists for: insult, sexual harassment, hate, doxxing, age eligibility, cohort mismatch, “I am worried about another member,” spam, and a keyword hit.
- Response target inside an open window, proposal: first staff look within 15 minutes of a report, faster if the category is age eligibility, grooming, or sexual, and fastest in the 15–17 cohort. This target is meaningless without a rota, so the rota is the real gate.
- Moderators have a way to open Help themselves and to stop work. Reading this queue has a cost. Shifts should be short, and people should be told they can step out.

**Actions**

| Situation | Action |
| --- | --- |
| Rude once, mild | Remove message if reported, warn in the note, no public shaming |
| Harassment, sexual comments, hate | Remove, suspend or ban, reverse related points |
| Doxxing or contact harvesting | Remove, ban, preserve the report |
| Outside 15–25 | Confirm `age_ineligible`. Do not move them into a peer room. |
| Band mismatch | Keep the freeze. Set the band only after a person has reviewed it. Never as an automatic move into the 15–17 rooms. |
| Concern that another member may be in crisis | Do not diagnose. If staff choose to send anything, it is a fixed template pointing to 1771 and 1767, not a counselling conversation. Prefer the member already having seen Help from the keyword layer. |
| Farming | Freeze points, reverse, leave chat access unless they also harassed people |
| Staff unsure | Escalate to the named safety owner. When in doubt, remove the harmful message and keep the account suspended until a second person looks. |

**Template to a member staff are worried about**, if a direct note is ever sent. It is fixed copy, not improvised care:

> A moderator saw a message that worried them. HAVEN can’t provide crisis support. You can call national mindline on 1771 or Samaritans of Singapore on 1767, including their WhatsApp lines in Help. You can also leave the room.

No template asks them to explain what happened.

**Audit.** Every removal, sanction, restore, and safety-event resolution stores staff id, time, and note. Notes stay in staff tables.

**Conflicts.** Moderators do not handle reports involving their own account. A second staff role is required before beta, even if the second person is only on call.

## 8. Community norms, member-facing

Short version, shown at consent and in each room:

1. Be kind. You don’t have to fix anyone.
2. You don’t have to share anything personal.
3. No insults, hate, sexual comments, or pressure.
4. Don’t ask for real names, schools, workplaces, numbers, or social accounts. Don’t share someone else’s.
5. Don’t repeat someone’s story outside this place.
6. Blocking and reporting are available. Help shows 1771, 1767, and 995.
7. HAVEN is for ages 15 to 25. You share a room only with your own age group. It is not a clinic and not a crisis line.

The Study Room adds: no comparing grades or salaries, no “just try harder.”

The Campfire adds: general experiences are enough. Identifying details can stay off the screen.

## 9. Barista-specific safety

Normative behaviour is in [AI_BARISTA_SPEC.md](AI_BARISTA_SPEC.md). Safety constraints that win if the two documents ever conflict:

- Distress and method requests never go to the model for a reply.
- The Help panel’s numbers are not generated.
- The barista cannot clear a safety event.
- Prior sessions are not loaded into the prompt in the MVP.
- A scripted fallback remains in the product so a model outage does not remove Help or the lobby.

## 10. Abuse cases the MVP is built to resist

| Case | Controls |
| --- | --- |
| Insults and pile-ons | Small rooms, block, report, remove, suspend, no public audience graph |
| Sexual harassment and grooming | No DMs, no uploads, separate age cohorts, report category, ban, mutual hide. Sexual reports in the 15–17 cohort are first in the queue. |
| Someone under 15, or 26 or older, enters | Attestation, phrase lock, no peer rejoin |
| An adult reaches a 15–17 room by claiming to be 16 | No automatic band change. Freeze, staff review, API cannot join the other cohort. |
| Someone posts a method of self-harm | Scanner withholds method detail from the room, Help opens, staff event |
| Someone seeks a diagnosis from the host | Barista refusal plus no clinical tools in the UI |
| Farming acknowledgements | Server caps, dampening, freeze |
| Re-identification | No identity fields, norm, doxxing report, ban |
| A modified client calls the API | RLS and definer functions, tested |
| Model says “you’re fine, no need to call anyone” | Keyword path never asks the model; model cannot clear Help |
| Unstaffed night | No `room_windows`, join fails |
| Data in logs or a prompt store | Log redaction requirement, prompt minimisation, retention |

Residual risks that remain even if this is built well: a person who lies about their age band, a crisis the lists and the model both miss, coercion that looks polite, re-identification by writing style, and a moderator who is slow or harmful. The last one is why actions are audited and a second person exists. The others are why Help is unconditional, cohorts stay separate, and public scale is a later decision.

## 11. Launch gates

All of these are true before anyone outside the staff uses a peer room:

1. Help text links work signed out, and a reviewer has checked every number that week.
2. Keyword crisis path, ineligible-age lock, and cohort freeze pass the schema test list with the model disabled. A forged join into the other age band fails.
3. Block and report work from a second account.
4. Two staff roles exist, the playbook is written, and the first room windows match real shifts.
5. Privacy notice and terms match actual subprocessors and retention.
6. The built JavaScript contains no service-role or model secret.
7. The age-group choice, the stop for anyone outside 15–25, and the “not a crisis service” copy are visible in onboarding.
8. A dry-run report was handled inside the response target.
9. No 15–17 room window is published until the guardian step is live. The 18–25 cohort can be reviewed on its own.

Closed beta stops if moderation coverage lapses. The window table is how that stop is enforced, not a social promise.

## 12. Open decisions

1. Legal entity, PDPA contact, whether counsel accepts self-attestation for a closed beta, and the guardian step for ages 15–17.
2. Named safety owner and named moderators.
3. Exact retention versus the schema proposal.
4. Whether staff ever send the crisis template, or only rely on the in-product Help panel.
5. Who maintains the phrase lists, and where the full lists live if the git repo might become public. Lists should be server config, not a public README.
6. Whether message bodies tied to an open report are retained beyond 30 days. Proposal: yes, until the report is resolved, then the normal limit applies.
7. Insurance, mandatory reporting, and any partner rules, if an institution is involved. None are assumed.
8. How participants in a research beta consent to transcript review, separate from ordinary safety review.
