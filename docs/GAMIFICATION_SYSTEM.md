# HAVEN Gamification System

**Status:** Draft 0.2. Age eligibility is 15–25, in separate peer cohorts of 15–17 and 18–25. 6 December 2026.
**Parent:** [PRODUCT_REQUIREMENTS.md](PRODUCT_REQUIREMENTS.md)

Numbers in this document are proposals for a first tuning pass. They are not validated incentives. The structure is the requirement: two private scores, earned from respectful interaction, with hard server-side limits.

## 1. Purpose

Gamification exists to make supportive behaviour legible to the person who did it, and to give them a private sense of progress.

It exists to support two behaviours:

- **Contribution.** Showing up for someone else in a way they recognise.
- **Receptiveness.** Recognising someone else, including recognising support you received, without turning your own story into currency.

It does not exist to maximise time in app, disclosure, emotional intensity, or social status.

**Hypothesis.** Private, capped acknowledgement may help people practise specific supportive moves and notice that those moves mattered. This is unproven. The beta should watch for obligation, performance, and farming. If those show up more clearly than the benefit, the points should be removed and the acknowledgements kept.

## 2. Two ledgers

| Ledger | Member-facing name | What it means | What it must not mean |
| --- | --- | --- | --- |
| CP | Contribution | Someone sent you a qualifying acknowledgement. | How much you revealed, how sad the room was, how long you stayed. |
| RP | Receptiveness | You sent someone a qualifying acknowledgement. | How willing you were to be the distressed one, or how much support you extracted. |

One acknowledgement moves both ledgers, for different people:

- Giver receives RP.
- Receiver receives CP.

Neither person earns both currencies from a single one-way acknowledgement. A mutual exchange is two acknowledgements, each under the caps.

Points are not spendable in the MVP. There is no shop, gift, boost, or public badge tied to a total. That is deliberate. A currency people can spend becomes a currency people farm.

## 3. The only earning event

A **qualifying acknowledgement** is the only event that creates CP or RP.

Kinds and proposed values:

| Kind | Member sees | Receiver CP | Giver RP |
| --- | --- | --- | --- |
| `heard` | I felt heard | 12 | 4 |
| `kindness` | This was kind | 8 | 4 |
| `presence` | Thanks for being here | 8 | 4 |

RP is flat so the giver is not pushed toward the highest CP label. CP differs slightly so “I felt heard” can mean a stronger recognition of listening, without creating a large exploit gap. If playtests show people only ever send `heard`, flatten CP to 8 for all kinds.

An optional note of up to 80 characters may ride along. The note does not change points. It is subject to the same safety scan and report tools as a message. Empty notes are the normal case.

### 3.1 Eligibility gate

All must be true inside one database transaction:

1. Giver and receiver are distinct, active accounts in the same attested age band (15–17 or 18–25). Cross-cohort acknowledgements are rejected.
2. Both have a room visit in the same room that overlaps the acknowledgement time, and both visits started before the acknowledgement.
3. Each has at least two non-deleted messages in that room during the overlap.
4. At least three minutes have passed since the later of the two people’s first qualifying messages in that overlap.
5. No block exists in either direction.
6. No acknowledgement from this giver to this receiver exists for the current UTC date.
7. The resulting balances would not exceed the daily earned caps below. If the cap would be exceeded, the acknowledgement may still be delivered as a thank-you with zero points, and the ledger records a zero-amount row with reason `cap_reached`. The member sees “Sent. Today’s progress limit is reached.”
8. Neither account has `points_frozen`.

Barista messages never count toward the gate. A member cannot acknowledge the barista for points.

### 3.2 Daily caps

| Cap | Proposal |
| --- | --- |
| CP earned per account per UTC day | 48 |
| RP earned per account per UTC day | 20 |
| Acknowledgements sent per account per UTC day | 5 |
| Acknowledgements received that pay CP, per account per UTC day | 4 |
| Per directed pair per UTC day | 1 |

48 CP is four `heard` acknowledgements, or a mix. 20 RP is five thanks given. The pair cap blocks ping-pong. The daily count caps block a person harvesting a crowd.

### 3.3 New-account dampening

For the first 7 days after profile creation, or until the account has completed 3 separate room visits of at least 3 minutes, whichever is longer:

- CP and RP amounts are halved, rounding down (so RP 4 becomes 2, CP 12 becomes 6, CP 8 becomes 4).
- The account may exchange paid acknowledgements with at most 3 distinct accounts per day.

Dampening is silent in the room and explained once on the progress screen: “New accounts build progress slowly. This limits fake accounts.”

### 3.4 Reversals

Staff, or a reviewed sanction function, may insert a negative ledger row that references the original. Balances are derived from the ledger, so a reversal cannot be done by editing history. Reasons: harassment, farming, age lock, cohort review, ban.

If an acknowledgement is reversed, both the CP and the RP rows from that event reverse together.

## 4. What never earns points

- Sending a message, a long message, or many messages.
- Using words about sadness, anxiety, school, family, self-harm, or any other topic.
- Staying online, opening the app daily, or maintaining a streak.
- Talking to the barista, including a long Cafe session.
- Choosing a preference or entering a room. Room exploration may unlock a private milestone (section 6) and still awards zero CP and RP.
- Receiving support without the other person choosing an acknowledgement.
- Acknowledging yourself, a blocked person, a staff test that is not in the rules, or a second thanks to the same person that day.
- Reporting, blocking, or using Help. Those actions must never look like a points opportunity, and must never be required for progress.
- Ratings of “how vulnerable” someone was. That control does not exist.

## 5. Anti-manipulation

User-facing rules can be public. Detection thresholds live in server config. If this repository becomes public, move the threshold numbers out of the client and out of any public doc, and keep the principles here.

**Structural limits**

- Clients have no insert on `point_ledger` or update on `point_balances`.
- Amounts are chosen by the acknowledgement function from server config, not from the request body.
- Idempotency key: `(giver_id, receiver_id, utc_date, kind slot)`. A retried request returns the original result.
- Zero-point “cap reached” acknowledgements still occupy the pair slot so retries cannot wait out a cap in the same day.

**Rings and repetition**

Flag for staff review, and freeze further earning, when any of these hold. Thresholds are starting points:

- More than half of an account’s CP over 7 days comes from accounts whose own CP also mostly comes from that same set, and the set is 4 accounts or fewer.
- Median message length in paid exchanges is under 12 characters and this has happened on 3 consecutive days.
- Two accounts acknowledge each other in both directions on 5 of 7 days while rarely messaging anyone else.
- An acknowledgement note or message hash repeats across many pairs (scripted kindness).

A freeze stops new points. It does not delete conversation history and it does not announce a public verdict. Staff confirm or restore.

**Abuse of the thank-you**

Acknowledgements are content. Insults hidden in the note are moderated like messages and reversed. Mass reports used as harassment are themselves a sanction reason. Reporting does not auto-reverse points; a person does.

**Why the MVP does not pay for “quality” with a model**

A model score of helpfulness would be opaque, culturally biased, and gameable by people who learn the style it likes. It would also push the product toward judging care. Human acknowledgement plus caps is the whole economy until evidence says otherwise.

## 6. Achievements

Achievements are private milestones. They do not grant CP, RP, or a public badge.

| Key | Unlocks when | Member sees |
| --- | --- | --- |
| `arrived` | Finished pseudonym setup and opened the Cafe once | You found the door |
| `showed_up` | Three room visits on different UTC days, each at least 3 minutes | You showed up more than once |
| `listener` | Received paid acknowledgements from 5 distinct people | People noticed you showed up |
| `generous_notice` | Sent paid acknowledgements to 5 distinct people | You took time to thank people |
| `both_sides` | At least one CP earning event and one RP earning event, lifetime | You’ve been on both sides of a thank-you |
| `places` | Entered any 3 different peer places | You’ve tried a few rooms |

No achievement for the Campfire specifically, for disclosure, for helping the barista, or for consecutive days. Missed days do not reset `showed_up`. There is no streak counter anywhere in the schema.

The progress screen shows locked milestones as unnamed silhouettes or hides them. It does not list “Share a difficult story” as a future goal. Prefer hiding locked items over advertising the grind.

## 7. Presentation rules

- Rooms, lobby, presence, and other people’s person sheets show no numbers.
- The progress screen is the only place CP, RP, and achievements appear.
- Animations do not count up and do not play a reward sound.
- Copy attributes the point to the interaction: “Someone thanked you for being here.” It does not say “You scored.”
- A member can open “How progress works,” a short page with the public rules in section 3 and the never-list in section 4.
- Staff tools may show balances when investigating farming. That access is audited.

## 8. Failure modes to test before tuning numbers

| Signal in beta | Response |
| --- | --- |
| Members mention points more than the conversation | Lower visibility further, or remove numbers and keep acknowledgements |
| People send “I felt heard” by rote | Flatten values and add a confirmation: “Only if they actually did” |
| New members feel they started “behind” | Remove dampening copy from the main screen; keep the server dampening |
| Nobody uses acknowledgements | Do not raise the payout. Ask whether the control was understandable |
| A ring still profits under the caps | Tighten distinct-account limits before raising any reward |

## 9. Relationship to safety

- Help, report, and block are outside the economy.
- A safety keyword hit does not add or remove points.
- An age lock or a cohort-review freeze stops new points. Staff reverse points earned that day if they confirm an ineligible age. The person still gets the help panel.
- Suspended accounts cannot send acknowledgements or appear as receivers.

## 10. Config

Server table `game_config` holds the numeric values so they can change without a client release. The client never sends a proposed amount. Initial keys:

- `cp_heard`, `cp_kindness`, `cp_presence`, `rp_any`
- `daily_cp_cap`, `daily_rp_cap`, `daily_send_cap`, `daily_receive_cap`
- `new_account_days`, `new_account_visits`, `new_account_divisor`, `new_account_distinct_cap`
- `min_messages_each`, `min_elapsed_seconds`
- fraud thresholds, marked internal

Changing a value does not rewrite old ledger rows.
