# HAVEN UX Design System

**Status:** Draft 0.2. Age eligibility is 15–25, in separate peer cohorts of 15–17 and 18–25. 6 December 2026.
**Parent:** [PRODUCT_REQUIREMENTS.md](PRODUCT_REQUIREMENTS.md)

This system is for a mobile-first web app. It specifies the MVP interface. It is not a component library yet, and it does not authorise a 3D scene.

## 1. Experience principles

1. **A place, not a clinic and not a casino.** Rooms should feel like somewhere a person could sit. Scores, streaks, and jackpot motion do not belong in the social surface.
2. **The next kind action is obvious. The exit is just as obvious.**
3. **Help is furniture.** It occupies the same corner on every screen, including first launch.
4. **Quiet over cheer.** Praise is specific and private. The product does not celebrate someone opening up.
5. **Short text.** If a rule needs a paragraph, it belongs in a secondary “About this place” sheet.

## 2. Voice

**The product speaks like a calm host in Singapore English.** Plain words, contractions, no clinical jargon, no meme voice, no performed Singlish in system copy. The barista may lightly follow the member’s own phrasing. It does not parody it.

**Use**

- “Places” for the five environments when speaking to members. Use the proper names once they are inside.
- “People here” rather than “users.”
- “Help” for the crisis and support panel. Do not name it “SOS” in the button, because SOS is also an organisation. The panel itself names Samaritans of Singapore.
- “Progress” for the private CP/RP screen.

**Avoid in member-facing copy**

- Diagnose, symptoms, disorder, treatment, therapy, patient, triage, risk score.
- “Your AI therapist,” “mental-health companion,” “we’ll take care of you.”
- Streaks, combos, ranks, “you’re falling behind,” “share to earn.”
- Guilt for leaving: “Don’t go,” “Your friends need you,” “You’ll lose the day.”

**Required phrases, kept intact in meaning**

- HAVEN is a peer space, not a clinic and not a crisis line.
- You can skip a question, change place, or leave.
- If you are in immediate danger, call 995.
- national mindline 1771 and Samaritans of Singapore 1767, with their text channels.

## 3. Visual language

Warm paper, ink, and a separate accent for each place. The accents identify rooms. They are not rarity tiers.

| Token | Hex | Use |
| --- | --- | --- |
| `paper` | `#F6F1E8` | App background |
| `paper-raised` | `#FFFCF7` | Sheets and composers |
| `ink` | `#1F1A17` | Primary text |
| `ink-soft` | `#5C534C` | Secondary text |
| `line` | `#E4D9CC` | Hairlines |
| `cafe` | `#C4784A` | Cafe accent |
| `garden` | `#3F6B58` | Garden accent |
| `lounge` | `#5C6B8A` | Lounge accent |
| `study` | `#3E5C57` | Study Room accent |
| `campfire` | `#B85C38` | Campfire accent |
| `help` | `#1E3A5F` | Help button and help panel |
| `good` | `#2F6B4F` | Success and available actions |
| `warn` | `#8A5A12` | Limits and closed rooms |
| `danger` | `#8E2F2F` | Used sparingly for destructive confirms (block, delete account) |

Contrast pairs used for text must be checked against WCAG 2.2 AA at the implemented size. Do not put `ink-soft` on a tinted accent chip unless the pair passes.

**CP and RP colours appear only on the private progress screen.** CP uses a muted gold (`#8A6232`). RP uses garden green. Neither colour appears beside a pseudonym in a room.

**Type**

- Display: Fraunces, for place names and the word HAVEN only.
- UI and body: Source Sans 3.
- Both are used locally or via a privacy-respecting font host. Do not block first paint on a font.
- Body size starts at 17px on mobile. Place names may be larger. Line height at least 1.45.

**Space and shape**

- 4px spacing grid. Screen padding 16px on mobile, 24px from 768px up.
- Cards use 16px radius. Buttons use 12px. The help button is a 48px circle.
- Touch targets are at least 44 by 44px.

**Illustration**

- Each place has one still illustration: a counter, a garden seat, a low sofa, a shared table, a small fire.
- People are preset avatars, drawn as simple figures, not photographs.
- No illustration of self-harm, crying as a reward, or a character “saving” another character.
- Avatars do not encode mood, diagnosis, or points.

## 4. Places

Member-facing purpose lines are fixed until research gives a reason to change them.

| Place | Purpose line | Pace | Capacity proposal |
| --- | --- | --- | --- |
| Cafe | Arrive, talk to the host, or stay for a light chat. | Easy | 10 |
| The Garden | A quieter seat if you want to listen or be listened to. | Slow | 6 |
| The Lounge | Casual company, nothing you have to get into. | Easy | 10 |
| The Study Room | School, work, and pressure. We don’t compare results here. | Steady | 8 |
| The Campfire | A small circle for sharing an experience. | Slow | 6 |

Each room header contains, in order: back to lobby, place name, purpose line, Leave, Help.

A norm sheet is one tap away and also shown the first time someone enters that place:

- You can listen without fixing.
- You don’t have to share anything personal.
- No insults, sexual comments, hate, or requests for real names, schools, workplaces, or social accounts.
- Don’t repeat someone’s story outside HAVEN.
- If you are worried about someone’s safety, use Help for yourself and Report if you are concerned about them. You are not their counsellor.

The Study Room adds: no grade comparisons, no “just work harder,” no unsolicited study plans.

The Campfire adds: you can speak in general terms. Details that could identify you are yours to keep.

Each place runs as two rooms that share a name and an illustration: one for ages 15–17 and one for ages 18–25. The lobby shows only the member’s own group, including that group’s free seats. Copy in the room can say “Your age group” once. It does not display anyone’s exact age.

## 5. Screen inventory

| Screen | Purpose | Primary action | Persistent |
| --- | --- | --- | --- |
| Welcome | Explain HAVEN and offer help before an account | Continue | Help |
| Consent and age | Choose 15–17 or 18–25, then terms, privacy, norms, safety review. Ages 15–17 include the guardian step counsel requires. Under 15 and 26 or older stop here. | Agree and continue | Help |
| Pseudonym | Choose name and avatar | Enter the Cafe | Help |
| Cafe | Barista conversation | Reply, choose a preference, or open places | Help, Leave |
| Lobby | Choose a place | Enter an open place | Help |
| Room | Peer conversation | Send a message | Help, Leave, people list |
| Person sheet | Block, report, acknowledge, badge if self | The chosen action | Help |
| Progress | Private CP, RP, milestones, explanations | Done | Help |
| Help | mindline, SOS, 995 | Call or message a service | Close returns to draft |
| Settings | Sign out, download data, delete account, blocked people | The chosen account action | Help |
| Closed state | Explain that peer places are shut | Stay with the barista or read help | Help |
| Staff queue | Reports and safety events | Resolve with a reason | Separate route, staff only |

Empty rooms say: “No one else is here yet. You can wait, try another place, or leave.” They do not spawn bots pretending to be peers. The barista does not appear inside a peer room as a fake member.

## 6. Layout

**Mobile (primary).** One column. The help button sits bottom-right, above the composer when a composer exists, and it does not cover the send button. The composer is sticky. Messages scroll above it. Presence is a horizontal row of avatars, not a second chat.

**Desktop.** The app column stays a readable measure, max 720px for conversation, centred on the place illustration. Do not become a three-pane dashboard. Staff queue may use a wider layout.

**Cafe layout.** Illustration on top, barista transcript, then choice chips. Text input is available and is not required. Choice chips must be reachable without typing.

**Lobby layout.** Five place cards. A suggestion, when present, is a ribbon on one card (“Suggested for you”) plus the sentence “You can pick any place.” Closed cards stay visible and do not look like a personal failure.

## 7. Components

**Buttons**

- Primary: ink background, paper text, one per screen region.
- Secondary: paper background, ink text, 1px line.
- Help: `help` blue, white icon, accessible name “Help and support lines.”
- Destructive: danger colour, always with a confirm for block and delete.

**Choice chips.** Used for preferences and acknowledgement kinds. They are buttons, not a form quiz. Selected state is a filled accent, with text still passing contrast.

**Composer.** Multiline, 600 character limit shown at 80% usage, Send, and a note when rate-limited: “You can send again in a moment.” Enter inserts a newline. A visible Send button submits.

**Messages.** Incoming and own messages are distinguished by alignment and a text label (“You”), not by colour alone. Pseudonym is on the first message in a cluster. Timestamps are quiet and available.

**Presence.** Avatar, pseudonym, and optional “Happy to listen.” No dot that means mood. A faded avatar means they have not heartbeated. Status text: “Here” or hidden if redundant for screen readers (the name is enough).

**Acknowledgement control.** Text button on the person sheet: “Thank them.” Opens the three kinds. After send: “Sent.” No confetti, count-up, or sound.

**Progress.** Two numbers with definitions beside them:

- Contribution: times someone recognised how you showed up.
- Receptiveness: times you recognised someone else.

A list of recent ledger lines in human language: “Priya thanked you for listening. +12 contribution.” Names in the private ledger are the pseudonyms involved, because the member already knows that exchange. They are not a feed other people can open.

**Help panel.** Title: “Talk to someone now.” First line: “HAVEN can’t give crisis support.” Then the contacts, each as a full-width button with the number visible in the label, not only an icon. Last line: “You can stay, switch places, or leave.”

**Banners.** Closed room, rate limit, and safety lock use a full-width calm banner. Safety lock copy: “Peer places are paused on this account. You can still use Help.”

## 8. Motion

- Room transitions are short fades, under 200ms.
- Reduced-motion preference removes fades and keeps instant state changes.
- No shaking, no pulsing help button, no reward bursts.
- A barista “writing” state is a static “Host is replying” line, not an animated character.

## 9. Accessibility

- WCAG 2.2 AA is the MVP bar for the screens in section 5.
- Every control has a visible focus state of at least 2px.
- Preference chips and room cards are buttons with programmatic names that include the purpose line.
- Help, Leave, Send, Block, and Report are available by keyboard and by screen reader in a sensible order.
- Message list uses a log region that does not steal focus on every incoming line. New messages announce politely.
- Colour is not the only signal for closed rooms, own messages, or errors.
- The age-group choice is a deliberate control, not a pre-ticked box. The member can see which group they are in. They cannot see or enter the other group.
- Error text is tied to the field and is specific: “That name is taken,” “That name looks like a phone number.”

## 10. Content patterns for sensitive moments

| Moment | Pattern |
| --- | --- |
| First Cafe line | “I’m the host. This is a peer space, not a clinic. You can skip anything I ask.” |
| After a skip | “Okay. Want to pick a place, or keep it light here?” |
| Member seems in distress, keyword layer | Open the fixed Help panel. The barista does not improvise a safety speech. |
| Empty acknowledgement | Do not show “Be vulnerable to earn points.” |
| After block | “You won’t see each other here.” |
| After report | “Thanks. A person on the team will look at this. If you need support now, use Help.” |
| Delete account | “This removes your pseudonym and sign-in. Some safety records may be kept as described in the privacy notice.” |

## 11. What the interface refuses to become

- A feed of other people’s problems.
- A profile with a support score.
- A mood tracker or symptom checker.
- A game HUD inside the room.
- A darkened “crisis mode” that traps the person in the app.
- A 3D cafe for the MVP. If a later prototype explores space, it still has to pass the same help, leave, contrast, and moderation tests. Illustration direction for the 2D rooms should be designed so it can exist without WebGL.

## 12. Research hooks in the UI

These are optional, off by default until consent and the research plan exist.

- A single post-visit question, skippable: “Did this visit feel low-pressure?” with three answers (yes / partly / no) and an optional comment of 200 characters.
- No star rating of other members.
- No public review of a person’s story.

If the question’s answers are stored, they are not joined to message text in any member-visible surface, and they are documented in the privacy notice.
