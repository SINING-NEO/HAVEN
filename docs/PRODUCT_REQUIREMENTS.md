# HAVEN Product Requirements

**Status:** Draft 0.2. The age target is an approved decision: Singaporean youth aged 15–25. The other architecture choices in section 16 were accepted on 6 December 2026. Cohort separation below is the safeguarding consequence of that age target.
**Date:** 6 December 2026
**Repository inspection:** `c:\Users\sittn\Desktop\HAVEN` contained no application code, configuration, or prior product documents. Nothing working was overwritten.

This document is the product contract for HAVEN, a gamified digital peer-support environment for Singaporean youth. Companion documents:

- [User journeys](USER_JOURNEYS.md)
- [UX design system](UX_DESIGN_SYSTEM.md)
- [Gamification](GAMIFICATION_SYSTEM.md)
- [Database schema](DATABASE_SCHEMA.md)
- [AI barista](AI_BARISTA_SPEC.md)
- [Safety and moderation](SAFETY_AND_MODERATION.md)
- [MVP roadmap](MVP_ROADMAP.md)

## 1. How to read claims in these documents

| Label | Meaning |
| --- | --- |
| Verified fact | Checked against a primary or official secondary source during this writing pass. Still re-check the primary PDF before any public claim. |
| Brief evidence | Supplied in the product brief. Kept in the frame the brief requested. Not re-verified here. |
| Hypothesis | A product bet. It is not established by the research below. |
| Assumption | A working belief the team is asked to confirm or replace. |
| Proposal | A design or technical choice in these drafts. It waits on approval. |

HAVEN must not be described as treatment, a crisis service, or a proven mental-health intervention.

## 2. Problem

**Product problem.** How might we empower Singaporean youths to build meaningful peer connections where they feel safe expressing themselves and supporting one another?

**Outcome these requirements serve.** A young person can enter a low-pressure place, choose how they want to interact, spend time with peers, and leave having both offered and received ordinary human acknowledgement, with help routes that stay available throughout.

**Hypothesis (not yet validated).** A low-pressure virtual social environment may help young people practise supportive conversations, develop trust, and build peer connections. Willingness to seek informal support, and the prevalence of distress, do not by themselves show that this product will produce those effects. The MVP exists to test the hypothesis with users, not to declare it true.

## 3. Evidence register

### 3.1 Verified facts

These figures describe population mental health and stated help-seeking. They are not evaluation results for HAVEN.

1. **Poor mental health is highest among younger adults in the NPHS 2024.** MOH’s National Population Health Survey 2024 reports that 25.5% of Singapore residents aged 18–29 had poor mental health, the highest prevalence among surveyed age groups. Overall prevalence among residents aged 18–74 was 15.4%. Interviews ran from July 2023 to June 2024. Source: MOH press release, 17 October 2025, [National Population Health Survey 2024](https://www.moh.gov.sg/newsroom/national-population-health-survey-2024-shows-singaporeans-are-adopting-healthier-lifestyles---but-rising-obesity-is-a-concern/). Secondary reporting identifies GHQ-12 as the instrument; confirm that in the NPHS 2024 report before citing the instrument by name.

2. **Severe self-reported symptoms are common across a wider youth band.** IMH’s National Youth Mental Health Study found that 30.6% of participants aged 15–35 reported severe or extremely severe symptoms of depression, anxiety, and/or stress. The study used face-to-face interviews with 2,600 Singapore residents between October 2022 and June 2023. Findings were released on 19 September 2024. Higher resilience, perceived social support, and self-esteem were associated with a lower likelihood of those severe symptoms. Sources: [MOH joint release](https://www.moh.gov.sg/newsroom/whole-of-society-efforts-to-support-mental-health-and-well-being-of-youths-in-singapore/), IMH/CNA reporting of the same release. Public coverage describes the symptom scales as self-report depression, anxiety, and stress scales. Symptom bands are not the same thing as a clinical diagnosis.

3. **Informal-support willingness rose, and it is a population figure.** In NPHS 2024, the proportion of residents willing to seek help from informal support networks was 81.8%, up from 78.4% in 2023 and 74.5% in 2019. Willingness to seek help from healthcare professionals was 64% in 2024. Source: same MOH release as item 1. **This 81.8% figure is for surveyed residents, not a published 18–29 subgroup statistic.** It measures willingness, not whether people actually asked for or received help.

4. **Actual help-seeking in the IMH youth study is a different number.** Among NYMHS participants who reported severe or extremely severe symptoms, 69.1% sought help through informal sources, formal services, or both (IMH study reporting via CNA and the CHAT 2023–24 annual report). That is self-reported behaviour in a symptomatic subgroup. It must not be swapped with the 81.8% willingness figure.

5. **Singapore’s current public front doors for mental health and crisis support** were still the official ones as of MOH and MOE pages reviewed for this draft (MOE “other resources” page last updated 16 October 2026):
   - national mindline **1771**, 24/7 call; WhatsApp **6669 1771**; online chat via [mindline.sg](https://mindline.sg). MOH launch release, 18 June 2025.
   - Samaritans of Singapore **1767**, 24-hour hotline; CareText WhatsApp **9151 1767**. [SOS contact page](https://www.sos.org.sg/contact-us/). MOH directs people who are feeling suicidal to SOS or a hospital emergency department.
   - **995** or the nearest A&E for a life-threatening emergency.
   - Re-verify every number, link, and hour of operation on the day the crisis panel is implemented and again at each release.

### 3.2 Brief evidence, not nationally representative

A Care Singapore and Methodists in Action survey was supplied in the product brief as evidence of discomfort discussing mental health, academic stress, fear of judgement, fear of burdening others, and uncertainty about how others can help.

This pass did not independently review that survey instrument, sample, or report. Use it only as survey-specific evidence. Do not generalise those themes into national prevalence. They are allowed to inform design hypotheses: that a first version should reduce judgement, make small supportive moves legible, and avoid putting people on the spot.

### 3.3 What the evidence does not say

- It does not say a virtual cafe will increase felt safety, trust, or lasting peer connection.
- It does not say gamification will help. Poorly aimed rewards can discourage honesty or encourage performance.
- It does not say an AI host is a suitable substitute for friends, family, counsellors, mindline, or SOS.
- It does not define “youth” as a single legal or product age band. NPHS mental-health comparisons start at 18. NYMHS includes ages 15–35. The 15–25 product band is a decision, not a finding that this exact range was studied as a group.

## 4. Users

**Approved eligibility.** Singapore residents aged 15–25. This overlaps the NPHS 18–29 band and sits inside the NYMHS 15–35 sample. It does not match either study exactly. Residents aged 26–29 are in the NPHS high-prevalence adult band and are outside this product. Ages 15–17 are in the IMH youth study and are inside this product.

**Two peer cohorts.** Members aged 15–17 and members aged 18–25 use the same five places, but they never share a room, a presence list, or an acknowledgement. An account cannot move itself into the other cohort by typing an age. Staff set a band change. This is required because 15–17 are minors and 18–25 are adults.

**Out of MVP scope.** Anyone under 15, and anyone 26 or older. Both groups get the Help panel and do not enter peer rooms.

**Fictional composites used in journey documents are not research participants.**

### Jobs to be done

- Enter a social space without having to explain a problem.
- Find a low-stakes conversation.
- Be heard without having to perform distress.
- Practise supporting someone without being asked to fix them.
- Leave, skip, or change the activity without penalty.
- Know how to reach real-world help immediately.

### Explicit non-users

- People seeking diagnosis, medication advice, or therapy.
- People in immediate danger, who need 995, SOS, or a hospital, not a peer room.
- Researchers mining identifiable mental-health stories.
- Anyone under 15, and anyone 26 or older, for this MVP.

## 5. Product principles

1. **Peer support is the product. Clinical care is a signpost.** HAVEN helps people practise everyday supportive conversation. It does not assess, diagnose, treat, or monitor clinical risk as a service.
2. **Pressure is a defect.** Skip, silence, room changes, and leaving are successful uses of the product.
3. **Reward how people treat one another.** Contribution and receptiveness record respectful interaction. They do not score disclosure, symptom severity, or time spent being upset.
4. **Progress is private.** There is no public leaderboard, rank, or comparison of who shared more.
5. **Safety does not depend on a model’s judgement.** Crisis detection has a deterministic layer and a human process. A language model may add a signal. It may not clear one.
6. **The smallest social surface that can be moderated wins.** MVP rooms are small, text-based, and staffed. Private messaging and 3D space wait. The 15–17 cohort and the 18–25 cohort stay separate.
7. **Identity is a pseudonym plus the minimum account data needed to operate and protect the service.**
8. **Autonomy over matching.** Room suggestions are optional. Preference is not a public vulnerability label.

## 6. Proposed experience, in one path

1. A person confirms they are in one group, 15–17 or 18–25, accepts the terms, and chooses a pseudonym and a preset avatar.
2. They enter the Cafe and meet the AI barista, who speaks in a friendly, non-clinical way.
3. They may select a preference: casual conversation, looking for someone to listen, sharing experiences, or supporting others. They may skip this.
4. They may accept a lobby suggestion or ignore it and pick any open environment.
5. They enter Cafe, The Garden, The Lounge, The Study Room, or The Campfire and talk with other people in their own age cohort.
6. After a real exchange, they can send a small structured acknowledgement.
7. The server may add Contribution Points (CP) and Receptiveness Points (RP) under the rules in the gamification spec.
8. They can view private achievements and progress, then leave.

Details, failures, and safety branches are in [USER_JOURNEYS.md](USER_JOURNEYS.md).

## 7. Functional requirements

Identifiers are stable for later tickets. Priority is MoSCoW for the first public MVP. Closed-beta scope is tighter and is defined in the roadmap.

### 7.1 Identity, consent, and entry

| ID | Priority | Requirement |
| --- | --- | --- |
| HAV-REQ-001 | Must | Account creation uses email magic link or equivalent. The address is an authentication secret. It is never shown to other members. |
| HAV-REQ-002 | Must | The person attests to one band, 15–17 or 18–25, before any peer interaction. The product stores the band and the policy version, not a full date of birth, unless counsel later requires a different minimum. |
| HAV-REQ-003 | Must | Anyone under 15 or 26 or older cannot open peer rooms and is shown Help. A later disclosure outside 15–25 locks the account the same way. A disclosure that only contradicts the band removes them from the current room and freezes peer access until staff set the band. The account is not automatically placed in the other cohort. |
| HAV-REQ-008 | Must | Join, presence, messages, and acknowledgements stay inside one age band. Capacity is counted per place per band. |
| HAV-REQ-009 | Must | The 15–17 cohort stays closed until the guardian notice or consent step required by counsel is in the product. Members aged 18–25 consent for themselves. |
| HAV-REQ-004 | Must | Consent covers terms, privacy, community norms, and a plain statement that conversations may be reviewed for safety and are not end-to-end encrypted. Peer features stay closed until those consents are stored. |
| HAV-REQ-005 | Must | The member chooses a unique pseudonym and a preset avatar. The product does not ask for a real name, school, workplace, phone number, or precise location. Social login must not copy a legal name into the pseudonym. |
| HAV-REQ-006 | Must | The member can request account deletion and a copy of their data from inside the product. Legal retention exceptions are listed in the privacy notice. |
| HAV-REQ-007 | Should | Onboarding can be finished in under three minutes if every optional step is skipped. |

### 7.2 Cafe and barista

| ID | Priority | Requirement |
| --- | --- | --- |
| HAV-REQ-010 | Must | Every new session can begin in the Cafe with the barista. A returning member can skip the barista and open the lobby. |
| HAV-REQ-011 | Must | The barista follows [AI_BARISTA_SPEC.md](AI_BARISTA_SPEC.md): friendly, brief, non-clinical, able to be skipped, and unable to diagnose or prescribe. |
| HAV-REQ-012 | Must | Preference choices are the four in the core journey, plus an explicit “No preference / just looking” action. |
| HAV-REQ-013 | Must | Any room suggestion is computed by product rules from the stated preference. The model may phrase the suggestion. It does not invent the mapping or infer a mental-health state. |
| HAV-REQ-014 | Must | Suggestions are dismissible. The member can open any staffed room. |
| HAV-REQ-015 | Must | Preference is private. It is not shown on the profile or in the room. |

### 7.3 Environments

| ID | Priority | Requirement |
| --- | --- | --- |
| HAV-REQ-020 | Must | The five environments exist as distinct places with their own purpose, capacity, and short norm: Cafe, The Garden, The Lounge, The Study Room, The Campfire. |
| HAV-REQ-021 | Must | Cafe is the arrival place and can also hold light peer conversation. The Garden is quieter and suited to listening. The Lounge is casual company. The Study Room is for school, work, and pressure, with norms against comparison and unsolicited fixing. The Campfire is for sharing experiences in a small group. |
| HAV-REQ-022 | Must | A room shows who is present by pseudonym and avatar, a visible norm, message history for the current visit, and a persistent way to get help, block, report, or leave. |
| HAV-REQ-023 | Must | Joining fails closed when the room is full for that age band, closed outside staffed hours, the member is suspended, or the visit’s band does not match the profile. |
| HAV-REQ-024 | Must | MVP interaction is text plus presence. No private direct messages, voice, video, image upload, or user-generated room creation. |
| HAV-REQ-025 | Should | A member may hold one optional session badge, “Happy to listen,” which they can turn off. It signals offered attention, not a support rank. |
| HAV-REQ-026 | Won’t (MVP) | Proximity chat, 3D movement, and member-created spaces. |

Proposed capacities, to be tuned in beta: Cafe 10, Lounge 10, Study Room 8, Garden 6, Campfire 6.

### 7.4 Acknowledgements, points, and progress

| ID | Priority | Requirement |
| --- | --- | --- |
| HAV-REQ-030 | Must | After a qualifying exchange, a member can send one structured acknowledgement to another member in that room. Kinds: “I felt heard,” “This was kind,” and “Thanks for being here.” |
| HAV-REQ-031 | Must | CP and RP are separate ledgers, awarded only by server rules in [GAMIFICATION_SYSTEM.md](GAMIFICATION_SYSTEM.md). Clients cannot set balances. |
| HAV-REQ-032 | Must | Points and achievements are visible only to the member who earned them. Room UI, profiles, and presence lists show neither balances nor ranks. |
| HAV-REQ-033 | Must | Message length, emotional wording, and time spent on difficult topics do not change the score. |
| HAV-REQ-034 | Must | The progress screen explains the latest changes in plain language and shows private milestones. |
| HAV-REQ-035 | Must | There is no points shop and no public cosmetic status in the MVP. |

### 7.5 Safety, moderation, and help

| ID | Priority | Requirement |
| --- | --- | --- |
| HAV-REQ-040 | Must | Help is available on every screen in one action and does not depend on the barista. |
| HAV-REQ-041 | Must | The help surface shows national mindline 1771 (call, WhatsApp, and mindline.sg) and Samaritans of Singapore 1767 (call and CareText), plus 995 for immediate danger. Copy states that HAVEN is not a crisis service. |
| HAV-REQ-042 | Must | A deterministic safety layer scans member and barista text. A hit shows the help surface to that member and records a safety event. A model cannot mark the event resolved. See [SAFETY_AND_MODERATION.md](SAFETY_AND_MODERATION.md). |
| HAV-REQ-043 | Must | Members can block and report. Blocking hides each person from the other without announcing the block. |
| HAV-REQ-044 | Must | Reports reach a staff queue. The MVP has no public peer rooms during hours when no moderator can review the queue inside the agreed response time. |
| HAV-REQ-045 | Must | Staff can remove a message, suspend or ban an account, and reverse points tied to abuse. |
| HAV-REQ-046 | Must | Harassment, sexual misconduct, hate, doxxing, spam, age eligibility, and a concern about another person’s safety are distinct report reasons. |
| HAV-REQ-047 | Should | Members can mute a room’s notifications and can leave without a confirmation that shames the exit. A single “Leave” is enough. |

## 8. Non-functional requirements

| ID | Requirement |
| --- | --- |
| HAV-NFR-001 | Client bundle contains only the Supabase URL and anon key. Model keys, service-role keys, and moderation secrets stay on the server. |
| HAV-NFR-002 | Postgres Row Level Security is enabled on every table in the exposed schema. Privileged writes go through reviewed database functions or edge functions using the service role. |
| HAV-NFR-003 | Data for the MVP is hosted in Singapore (`ap-southeast-1` or the closest Supabase region that is actually Singapore). If the chosen vendor cannot place data in Singapore, that is a launch decision, not a silent fallback. |
| HAV-NFR-004 | The member UI meets WCAG 2.2 AA for the MVP screens, including keyboard use, contrast, focus, reduced motion, and text that can scale. |
| HAV-NFR-005 | Mobile web is the primary surface. Desktop web must remain usable. |
| HAV-NFR-006 | Peer-message send and the help action remain usable on a slow mobile connection. The barista reply may be slower and must show a waiting state and a way to stop. |
| HAV-NFR-007 | New accounts and message sends are rate-limited. |
| HAV-NFR-008 | Safety-event, report, sanction, and point-ledger rows are append-only except for explicit staff status fields. |
| HAV-NFR-009 | Privacy notice names subprocessors, including the model provider and Supabase, before launch. |
| HAV-NFR-010 | Production error logs do not store raw message bodies. |

## 9. Proposed architecture

The repository does not yet impose a stack. This is the proposal.

```text
Browser (React + TypeScript + Vite + Tailwind)
  anon Supabase key only
        |
        |  Auth, Realtime, RPC
        v
Supabase Postgres (Singapore)  -- RLS on
  security-definer functions for join, send, acknowledge, block, report
  triggers for ledger balances and keyword safety events
        |
        |  service role, server-side
        v
Edge Functions
  barista turn: builds a minimised prompt, calls the model provider, validates structured output
  optional async second-opinion safety signal
        |
        v
Model provider (no key in the client)
```

**Why this shape.** The product is a small real-time community with strict write rules. Supabase Auth, Postgres, RLS, and Realtime cover accounts, rooms, and live messages without a separate application server. The rules that grant points or publish a message need to be enforceable when a modified client calls the API directly, so they live in Postgres. The barista needs a secret model key and a place to strip a prompt, so it lives in an edge function.

**Rendering proposal.** Environments are illustrated 2D places: a background, present people, and a conversation surface. Three.js and React Three Fiber are a poor fit for the MVP. The hypothesis is about conversation, trust, and safety, and a 3D client adds accessibility, performance, and moderation costs before that hypothesis is tested. Revisit a spatial prototype only after moderated text rooms show that people actually feel safer and more connected.

**Authorisation proposal.** Members use the anon key and RLS. Staff actions use `staff_roles` checked inside security-definer functions. The service role is not shipped to the browser.

**Realtime proposal.** Room messages and presence use Supabase Realtime, filtered by membership and blocks. Point updates are private to the owner.

**Model boundary.** Room matching tables are code. The barista returns structured fields (`say`, `preference`, `crisis_signal`, `end`). If the model’s room advice disagrees with the preference map, the map wins. Crisis copy is a fixed component, not model prose.

A schema-level view is in [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md). A delivery sequence is in [MVP_ROADMAP.md](MVP_ROADMAP.md).

## 10. Out of scope for the MVP

- Clinical screening, mood scores, diagnoses, and outcome claims.
- Private messages, friend graphs, and follow counts.
- Public feeds, comments on profiles, and searchable archives of old conversations.
- User-uploaded images, voice, and video.
- 3D or a native app.
- A points economy that spends CP or RP.
- Multilingual UI. English is the proposal for the first release. The barista may mirror a member’s light Singlish without caricaturing it. Malay, Chinese, and Tamil interfaces are a later product, not a string file dropped in at the end.
- Automated contact with police or ambulance. The product shows 995 and the helplines. It does not place those calls itself.
- School or employer dashboards.

## 11. Success, and what will not be claimed

MVP learning goals, to be finalised with the research plan before any beta:

- Can a new member reach a room and leave again without coaching?
- Do members describe the space as low-pressure?
- Do they report feeling safe, and do reports and blocks tell a consistent story?
- Do some members both give and receive a qualifying acknowledgement?
- Can a person open national help in one action from any screen, including during a barista conversation?
- Are reports handled inside the agreed time while rooms are open?

Non-goals for the claim set: reduced depression, anxiety, or stress scores; “clinically validated”; “AI therapy”; any comparison that ranks members.

A later outcome study needs its own ethics review, consent, and analysis plan. Shipping the product is not that study.

## 12. Assumptions

| ID | Assumption | If it is wrong |
| --- | --- | --- |
| A-01 | Members self-attest to 15–17 or 18–25. Counsel will define the guardian step for 15–17, and will accept or reject self-attestation for a small staffed beta. | If self-attestation is rejected, peer beta waits for a different assurance method. If guardian consent is required, the 15–17 cohort waits for that step. The 18–25 cohort can still be reviewed on its own. |
| A-02 | English-language text chat is an acceptable first medium for Singaporean youth. | Need localisation and possibly different moderation coverage before public launch. |
| A-03 | An invite-only or scheduled-hours beta can be staffed by trained moderators who are not expected to provide counselling. | Rooms cannot open. |
| A-04 | Members will accept safety review of messages that are not end-to-end encrypted, if told clearly. | The moderation model has to be redesigned before build. |
| A-05 | Pseudonymous email accounts are enough to limit abuse in a small beta. | Need stronger assurance (invites, device limits, or manual admission). |
| A-06 | Preset avatars and no uploads are acceptable. | Upload pipeline needs a separate abuse design. |
| A-07 | A single model provider with a suitable data-processing arrangement can be contracted. | Barista launches as a scripted host, which is an acceptable degraded mode. |
| A-08 | Supabase in Singapore meets the project’s residency expectation. | Re-plan hosting before storing personal data. |
| A-09 | The team can obtain a legal read of PDPA notices, retention, and the non-clinical positioning before public beta. | Closed staff-only prototype only. |
| A-10 | Five named rooms are enough to test preferences. The brief’s survey themes about academic stress inform the Study Room, without being treated as national rates. | Collapse to Cafe plus one peer room rather than adding more places. |

## 13. Risks

| ID | Risk | Why it matters | Direction in these docs |
| --- | --- | --- | --- |
| R-01 | A peer room becomes a place of co-rumination, bad advice, or contagion of hopelessness. | Informal support can harm as well as help. | Small rooms, norms, no advice-to-fix requirement, barista that does not deepen distress, human moderation, easy exit. |
| R-02 | Someone in crisis is met with a chatbot and no route to 1771, 1767, or 995. | An LLM is an unreliable sole detector, and HAVEN is not a crisis line. | Fixed help UI, deterministic scans, model cannot clear a hit, staff process, copy that states the limit. |
| R-03 | Gamification rewards trauma disclosure or creates a vulnerability leaderboard. | That would exploit the problem the product claims to care about. | Separate private CP/RP, structured acknowledgements, no content scoring, no public ranks. |
| R-04 | Acknowledgement farming and harassment rings. | Points and social access will be gamed if they are valuable or public. | Server authority, pair and daily caps, conversation gates, dampening, staff reversal. Points are not spendable in the MVP, which lowers the incentive. |
| R-05 | Grooming or sexual harm. The approved age range includes minors aged 15–17. | Peer chat is a known abuse surface, and an adult must not be able to enter a minor’s room by claiming to be 16. | Separate cohorts, no automatic band change, no DMs, no image uploads, mutual hide on block, staffed hours, grooming reports handled first in the 15–17 cohort. Still not a guarantee. |
| R-06 | Re-identification in a small, dense social world. | School, NS, work, and faith communities overlap in Singapore. | No real-name fields, no organisation fields, limits on identifying detail, pseudonym rules. |
| R-07 | Sensitive chat is over-shared with a model vendor or leaked in logs. | Mental-health conversation is high-harm personal data. | Minimise prompts, no raw bodies in error logs, contract and region decisions, retention limits. |
| R-08 | The product is perceived or regulated as a medical service. | Copy drift (“your personal therapist”, mood diagnosis) creates harm and liability. | Non-clinical language in UI, barista spec, and store/listing text. Counsel review. |
| R-09 | Moderation delay during open rooms. | Unstaffed peer chat is the hazard, not a staffing detail. | Rooms closed when the queue cannot be covered. Launch gate in the roadmap. |
| R-10 | Building 3D or a large economy before the conversation hypothesis is tested. | Safety and learning get delayed. | 2D text MVP, no shop, explicit won’t-do list. |

## 14. Missing information

These block responsible public launch. They do not all block writing a private prototype, but the roadmap says which gate they sit on.

1. Who is the legal entity, data controller, and contact for PDPA requests?
2. Is this a student project, a research study, a non-profit service, or a startup? Ethics approval applies if it is research on people.
3. Age range is decided: 15–25, in two cohorts. Still open: whether counsel accepts self-attestation, and the exact guardian step for ages 15–17.
4. Who moderates, with what training, hours, and backup?
5. Retention periods for messages, safety events, reports, and model prompts.
6. Which model provider, and does the contract allow this data use?
7. Budget for hosting, model calls, and moderation.
8. Whether any partner (school, social service, healthcare) is involved. Partnership would change consent and branding.
9. The primary-source tables for NPHS 2024 and NYMHS, for any statistic that will be shown inside the product or in public materials. The product UI should not need these statistics to function.
10. Brand, domain, and whether “HAVEN” is clear to use.
11. A named person to re-verify helpline copy before release.
12. Whether closed-beta participants are friends of the team. If they are, anonymity and evaluation bias need a plan.

## 15. Dependencies

- The decisions in section 16 are accepted. A separate request is still required before application code is written.
- Counsel’s guardian step for ages 15–17, before that cohort is invited.
- Supabase project in the chosen region, email auth, and a migration path.
- A model provider account with the key stored as an edge secret, or a decision to ship a scripted barista first.
- Hosting for a static Vite app.
- Moderator process, even if the first “queue” is a small staff screen and an on-call rota.
- Counsel or a qualified reviewer for terms, privacy notice, and community guidelines.
- A content review of crisis and age-lock copy against current MOH, mindline, and SOS pages.
- Domain and transactional email for magic links.

## 16. Decisions

Accepted on 6 December 2026, with the age target set to 15–25:

1. Stack: React, TypeScript, Vite, Tailwind CSS, Supabase, RLS, edge functions for the barista.
2. Defer Three.js / React Three Fiber.
3. Eligibility is self-attested ages 15–25, split into peer cohorts 15–17 and 18–25. Under 15 and 26 or older do not enter peer rooms. Accounts do not move themselves between cohorts.
4. Text rooms only: no private messages, voice, video, or uploads.
5. CP, RP, and achievements stay private, non-spendable, and server-authored.
6. Preference stays private, with at most an opt-in “Happy to listen” session badge.
7. Safety review of plaintext messages is disclosed at consent, because moderation has to be able to read reports.
8. Rooms stay closed outside staffed moderation hours.
9. The first barista is a scripted host until a provider and a prompt evaluation are approved.
10. Application implementation starts only when explicitly requested. These decisions authorise the documents, not a build.

## 17. Sources

- Ministry of Health, “National Population Health Survey 2024 shows Singaporeans are adopting healthier lifestyles, but rising obesity is a concern,” 17 October 2025.
- Ministry of Health, “Whole-of-society efforts to support mental health and well-being of youths in Singapore,” 19 September 2024.
- Ministry of Health, “national mindline 1771 to provide round-the-clock support for mental health,” 18 June 2025.
- Ministry of Health, mental health services page, including SOS 1767 and mindline 1771. Last update noted on that page: 21 August 2025. Re-check at implementation.
- Ministry of Education, mental health and well-being resources, last updated 16 October 2026.
- Samaritans of Singapore, contact page, 24-hour hotline 1767 and CareText 9151 1767.
- IMH study coverage: CNA, 19 September 2024, and CHAT annual report 2023–24, for the 30.6% and 69.1% figures tied to NYMHS.
- Care Singapore and Methodists in Action survey: product-brief evidence only in this repository.
