# Design decisions

A record of the product, UX and engineering decisions behind **allígo**, a portfolio MVP. Each entry follows
context → decision → why → cost. Product decisions are **design hypotheses**: they do not come from user
research and have not been validated.

---

## Product and scope

### 1. Two roles, one case
**Context.** The brief defines the driver experience and suggests a minimal console for the agent.
**Decision.** Both roles read and write the **same** `Case` object. There are no copies and no messages
between views: what the agent changes is, literally, what the driver reads.
**Why.** It is the simplest way to keep state consistent and the timeline single.
**Cost.** If the case grew (claims, loss adjustment), views would need to be split by role.

### 1b. Two products and one front door
**Context.** The first version was a single app with a role switcher and a landing page explaining the demo:
it looked like a presentation, not a product.
**Decision.**
- The driver app (`driver.html`) and the insurer console (`#/console`) are separate products. Neither knows
  the other exists, apart from the shared case.
- The driver does not sign in: the link from her insurer identifies her, and a password would be a barrier in an emergency.
- Opening the link with nothing in progress starts on the first question ("moment zero").
- The agent signs in with a work account (simulated sign-in screen, details pre-filled).
- The project's first screen only asks "What would you like to see?": driver or agent, plus a link to see
  both at once. It is the portfolio's front door, not part of either app.
- The interface never says "demo" or "simulated": that is explained in this document and the README, as in SRC.
**Cost.** The brief asked for a visible role switcher and for the app to be identified as a demo. That is
covered by the first screen, the "Scenarios" button and the documentation, in exchange for an interface that
reads like a real product.

### 2. Deliberate scope
Only the complete journey is built: request help → review → clarify → assign → en route → complete.
What is left out (multiple insurers, billing, claims, loss adjustment, chat, analytics) is documented here,
**with no empty screens** pretending to be breadth.

### 3. Safety comes before the form
**Decision.** Before asking for any details, one question: "Is anyone hurt or in immediate danger?". The
"Yes" answer **is** the call: "Yes · Call 112", a `tel:` link the phone asks to confirm. One tap, no other
screen to read at the moment of greatest stress (see 3b). No automatic calls and no medical instructions.
**Why.** In an emergency, the product must not compete with the emergency services.
**Cost.** One extra step for most people, who are not in an emergency. It is kept short, with two large buttons,
and the screen states that the question is not a diagnosis or a guarantee of safety.

### 4. Photos never block help
- Every suggested view is optional. With no photos, the main button is "Add later".
- Photos can be added after sending, from the tracking screen.
- The agent can assign help without photos, and the interface reminds them of that.
- A failed photo upload never changes the case status.
- The copy warns people not to approach traffic to take photos.
- There is no AI diagnosing damage, estimating costs or deciding cover.

### 5. Fictional data
A single insurer, "Solana Mutual", with a preloaded policy and vehicle. Providers, crews, cover and times are
invented. Sources are listed in `DATA_SOURCES.md`; the interface does not label them (see 1b).

---

## State model

### 6. A state machine with guards in the domain
**Decision.** `src/domain/machine.ts` defines, in a single table, every transition, the role allowed to make
it and what it requires. The interface asks `availableActions()` what to show. Every change goes through
`applyAction()`, which rejects it if it is not valid.

| Status | Copy for the driver | Triggered by |
|---|---|---|
| draft | Request not sent | — |
| submitted | Request received | Driver sends |
| reviewing | We're reviewing your request | Agent starts review / driver answers |
| needs_information | We need one more detail | Agent asks a question |
| assigned | Help assigned | Agent assigns a provider |
| en_route | Help on the way | Agent confirms departure |
| completed | Assistance completed | Agent completes (with confirmation) |
| cancelled | Request cancelled | Driver or agent cancels, with a reason (see 12r) |

**Rules that hold and are tested:**
- A draft cannot be completed and statuses cannot be skipped.
- Drafts do not exist for the console: they live only on the driver's device.
- A case is assigned once. A double click or two tabs at once never create two providers.
- Each action is performed by the role it belongs to.
- Photos do not change the status.
- Every timeline event stores the role and the time.

**Why.** One source of truth. If a button appeared by mistake, the domain would still reject the change.

### 7. Validation against the latest state
The repository re-reads the case **after** the simulated latency and validates against that state, not
against the one the button saw. This resolves races between tabs: if two agents assign at once, the second
gets "This case already has a provider assigned".

### 8. Idempotent submission
**Context.** After a network error the driver retries, and may tap twice.
**Decision.**
- The draft is born with an `idempotencyKey`, and the repository returns the existing case if that key was already sent.
- The button is disabled only while a request is in flight.
- The error says "It wasn’t sent. Your details are still saved." next to a "Try sending again" button.

**Why.** Retrying must be safe. A duplicated tow request has a real cost.

---

## Driver UX

### 9. One hand and limited attention
- A single column, from 360 px.
- The main action is fixed at the bottom, within thumb reach.
- Touch targets of at least 44 × 44 px (52 px for the main action).
- Four steps with a "Step 2 of 4" indicator.
- Few fields: location, type, whether the car can be driven, a short description and a prefilled phone number.
- No insurance questionnaire.

### 10. Location: real GPS, always editable
"Use my location" asks the browser for permission, takes the GPS position and turns it into a readable
address with OpenStreetMap's reverse geocoder (Nominatim). The driver can correct it or type it by hand:
a typed address is enough to request help. If permission is denied, the app explains how to enable it and
carries on manually. If the address lookup fails, the coordinates are kept and a landmark is requested. The
agent sees where the address came from (typed or phone GPS) and the coordinates.
**Limit:** the claude.ai artifact viewer does not allow GPS requests; only the typed address works there.
In production the geocoder should be a contracted service: public Nominatim has usage limits.

### 11. Nothing gets lost
The draft is saved on every change. Going back, switching views or reloading keeps what was typed. The home
screen offers "Continue my request".

### 12. Tracking does not need anything kept open
Tracking reads the shared case. It updates by itself, announces changes through `aria-live`, and works when
reopened from the home screen. "Help assigned" only appears once the agent assigns. Without an arrival
estimate it shows "To be confirmed".

### 12b. Times at every step
**Context.** After a breakdown, the question that weighs most is "how long will it take?".
**Decision.**
- Every pending tracking step states the usual time ("Usually within 5 min").
- The next step gives a specific time ("before 18:52"). If it passes, the app acknowledges it calmly: "This
  is taking longer than usual. Your request is still in progress".
- The agent sees the same deadline in the detail ("Assign before 19:09") and "Overdue" in the inbox.
- The targets (5, 15 and 10 min) live in `src/domain/sla.ts`. **They are design assumptions**, not measured
  data: they should come from the insurer's real service levels.

### 12c. Where the tow is and how long it has left
With the tow on its way, the driver sees a countdown ("Arriving in 12 min"), the time and the distance, and a
map with her position and the tow's (OpenStreetMap with Leaflet). **Limit:** there is no connection to the
providers, so the tow's position is calculated: it leaves from a base a few kilometres away when the agent
marks it "en route" and moves in a straight line until it arrives at the estimated time (`src/domain/tow.ts`).
A real integration would replace that calculation with the provider's GPS. Without the driver's coordinates
(address typed by hand), the countdown and time are shown without a map.

### 12d. People in the car and a taxi
The request asks how many people are travelling (a − / + stepper, no typing) and, if more than one, whether
children are travelling. If there are children, or more people than fit in the tow truck's cab (2), the
console suggests sending a taxi too and explains why. The agent decides, and the driver sees that a taxi is
coming. Cab capacity is an assumption to validate with providers (`src/domain/occupants.ts`).

### 12e. Who is coming: driver, truck and plate
As in ride-hailing apps, assignment shows the tow driver ("Sergio M."), the truck type and its plate, with a
"Call" button. Calls go through a relay line (masked number), so the tow driver's phone is never exposed.
Each provider's crews are fictional (`src/domain/providers.ts`).

### 12f. No signal on the road
If the phone has no data, a bar says so ("No connection. We'll keep what you do…") and "Send" keeps the
request on the phone: it sends itself as soon as the signal returns, without duplicating (same idempotency
key), and offers the insurer's phone number in the meantime. Shown via "Scenarios → No signal".

### 12g. Update notifications
When the agent changes the case, the driver gets an in-app notice ("Your tow is on its way…") and, if she
allowed it, a system notification while the app is in the background. **Limit:** without a server there are
no push notifications with the app closed; in production they would be sent by push. Notices appear one at
a time: on a phone, several stacked ones cover the screen.

### 12h. Real-app details
- Short privacy notes where sensitive data is requested (location and photos), plus Privacy and Terms of
  service pages with illustrative content.
- Installable on the phone: manifest, icon with the "ll" symbol, theme colour and safe-area margins for iPhone.
- The top bar is indigo with the white logo, the same as the console on every screen size, so both products read as one brand. The "No connection" bar below it uses the light orange alert tone so it doesn't merge with the header.
- The console shows the location on a map, with the tow when it is en route.

### 12i. The insurer's phone always at hand, but discreet
The app is the main path, but some people under stress prefer to talk to someone. Solana Mutual's 900 number
(fictional: 900 000 000) appears as a line of text on the home, tracking and review screens, never as a main
button. The tow's "Call" dials a different line (masked, 900 000 111): talking to the tow driver and talking
to the insurer serve different purposes and must not look like the same button.

### 12j. Children and child seats
On interurban roads (motorways included), children 135 cm tall or under must travel in a child restraint
system, in a taxi too; taxis are not obliged to carry one and the fine falls on the parents. So "Children
travelling" leads to a counter of how many children need a child seat, with the hint "135 cm or under"
(what the rule actually uses, better than asking for ages). It only appears once children are ticked. The
agent sees "Taxi with 2 child seats" and the driver, in tracking, that the taxi comes with seats. Rule to be
validated with the DGT and the insurer's taxi network.

### 12k. Policy: only what matters on the road
allígo does not manage the policy (payments, renewal, documents): that belongs to the insurer's customer area
and would turn an emergency app into something else. In "Your car" it does show the validity date and what
the roadside cover includes in four lines (tow distance, taxi, replacement car, from km 0), which is what
people ask stopped on the hard shoulder. The block is collapsed by default so it does not push the main
button down on a phone. The agent sees the same next to the case, a warning if the policy has expired and
another if they send a taxi the policy does not cover.

### 12l. Changes after sending: notices, not editing
After sending, the driver does not edit the request: the agent may already have sent the tow to that
location, and a silent change would be dangerous. With "Add or correct something" she sends a short notice
(with shortcuts: "I've moved", "There are more of us", "The car starts now"). The agent gets it as a
notification, a line in the inbox and a highlighted block in the case with "Mark as read", "Edit details"
and "Call"; if the tow is already on its way, it arrives as urgent. The driver sees "waiting to be read" and
then "Seen by the agent at…". A notice never changes the status: the agent decides what to adjust. For the
insurer it adds no new load: it is the same channel it already handles by phone, but written and kept in the
timeline.

### 12m. No "we have our own child seats"
The question was removed: one decision fewer at a stressful moment. The taxi always comes with as many seats
as children indicated; if the family has their own, it does no harm. The model keeps the field in case the
insurer wants it back.

### 12n. The agent corrects, the driver sees it
From the notice ("Edit details") or from the Location panel ("Edit"), the agent can change the address,
landmark, people and children needing a seat. Only real changes are saved; if the address changes, the old
GPS coordinates are dropped so the map does not point where the car no longer is, and the location becomes
"Edited by the agent". The notice is resolved and the driver reads "Seen by the agent at 23:37 · location
updated". A correction never changes the case status.

### 12o. Each provider's estimate
The dropdown shows each provider's estimate ("North Madrid Towing · about 25 min") and, when one is chosen,
fills in the estimated arrival. The agent can change it or clear it ("To be confirmed"). In production it
would come from the provider's API; here it is a stable estimate per case.

### 12p. Rating in two questions
On completion, the driver first sees "How did it go?": 1 to 5 and an optional comment. Once only; the agent
sees it in the Assistance panel and the timeline. It is the quality signal the insurer cares about most, and
it closes the journey.

### 12q. Expired policy: warn, never block
If María's policy has expired, the app says so on opening ("Your policy expired on 31/10/2026") with a button
to call the insurer, but does not stop her requesting help: someone stuck on the road must not be left
without assistance over paperwork. The insurer decides whether to cover it or charge for it. She is reminded
at review; the case travels with the policy as it is, and the agent sees "Policy expired" in the inbox, in
the case's cover and when assigning. Tested with the "Expired policy" scenario.

### 12r. When something goes wrong
Three situations a real product has to communicate well:
- **The tow is running late.** Three minutes after the estimated time, the countdown gives way to "Running
  late: it was expected around 09:30; Solana Mutual is confirming the new time". In the console it rises to
  the top as "Tow running late" and the agent sends the new time in one field; María sees it marked "Running
  late · new time". The map does not put the tow next to her while it has not arrived.
- **No tow available.** The agent flags it with a link and María moves to "Still looking for a tow", with
  what to do meanwhile and 112 at hand, instead of silence. It is not a new status: it stays "reviewing" and
  assigning resolves it.
- **No longer needs help.** A new final status, "Cancelled", reachable from both sides with a reason (one tap
  for María). If the tow was already assigned, María is told we will let them know and the agent is reminded
  to inform the provider. A cancelled case cannot be reopened or rated.

All three can be triggered from "Scenarios".

### 13. A tone without celebrations
After an accident there is no confetti and no "Great!". Messages say what happened and what comes next
("A Solana Mutual agent will review it. You don't need to keep this screen open.").

### 3b. 112 calls directly, with no screen in between
"Yes · Call 112" is the call link: one tap and the phone asks for confirmation. The "Call emergency services"
screen that used to follow was removed; it added nothing at the most stressful moment. Coming back from the
call, the same screen is still there, with the option to request the tow by hand. The card is red (light red
fill, red border and a red tile with a white phone) because it is the most important option on the screen; the
car option sits below it in white with an indigo tile.

---

## Agent UX

### 14. The inbox is for choosing the next case
- It shows ID, age, vehicle, problem and status.
- Searches by case ID or plate, with or without spaces or hyphens.
- New requests are announced without reloading.
- No charts, KPIs, revenue or invented rankings. It only counts how many are not yet reviewed.

### 15. "Next step" before information
**Decision.**
- The detail starts with a block containing only the actions valid in that status.
- Each action explains what the insured person will see.
- Completing asks for confirmation.
- Clarification questions offer concrete examples so the same thing does not have to be typed every time.

**Why.** It reduces the load of deciding what can be done. Case information stays below and the timeline on the right.

### 15b. What the driver does shows up in the console
With the console open, a new request enters the inbox without reloading, marked "New" (until the agent opens
it) and with a notification. It also notifies when the driver answers a question or adds a photo. Loading the
console announces nothing: only real-time changes.

### 15c. Inbox: "Most urgent" by default
Age only approximates urgency: a 5-minute-old request nobody has looked at may be more pressing than an
hour-old one that is already en route. The default order follows a rule the agent can explain in one
sentence: first unread urgent notices (the driver changed something with the tow on its way), then what
depends on us by the deadline of its next step (overdue at the top), then what is waiting on the driver, and
closed cases last. "Oldest" and "Newest" remain available in the "Show first" dropdown and the "Age" column header.

### 15d. Who did what, at a glance
Each timeline entry starts with a small avatar using the same icons as the start screen (car for the driver,
headset for the agent, clock for the system) and the name or role ("María · Driver", "Agent"), so the two sides
read apart without relying on colour.

### 16. Wide and narrow screens
On very wide screens, the inbox stays as a compact list next to the detail (choose → act → choose). On
narrower ones, one view at a time with "← Requests". The table can scroll horizontally, so no essential
information is cut off.

---

## Identity and accessibility

### 17. The brand applied as a system, with no status palette
- Indigo `#22294F`: base, text and dark surfaces.
- Coral `#FF4E45`: only the main action on each screen and accents. Text on coral in `#14182F`.
- The guide's neutrals for everything else.
- Statuses are expressed with **their own icon + text** and a soft colour by **meaning for the agent**:
  amber = received, nobody has looked at it; violet = waiting on the driver; blue = in progress; green =
  completed. The brief retired the previous status palette for its look; this one was redone to live alongside
  indigo and coral, with dark text on soft backgrounds (contrast ≥ 7:1). Coral stays reserved for the main action.
- Alerts use orange (`#FF8A00` for the badge, `#9A4600` for text): distinct from the brand coral and from errors.
- The 112 emergency option is the one place red is used outside errors: it is the most important choice in the app.
- Headings in **DM Sans** 700 (see 17b), interface in Inter 400/500/600.
- 8 px radius and 4/8/12/16/24/32 spacing.
- The tagline "Right there with you." only appears at brand moments: the start of the project and the driver home.

### 17b. Headings in DM Sans instead of Space Grotesk
**Context.** The guide specifies Space Grotesk for headings. On screen, its more distinctive shapes ("y",
"g", "a") felt odd and reduced clarity, precisely in an app used under stress.
**Decision.** DM Sans 700: geometric, simple and neutral, consistent with "geometric, clear and sober".
The interface stays in Inter. Plus Jakarta Sans, Manrope, Inter Tight and Sora were also compared.
**Cost.** It departs from the 01/2026 guide; the guide would need updating if adopted.

### 17c. "Solana Mutual" instead of "Demo Mutual"
The brief asked for a fictional insurer called "Demo Mutual". The name gave the demo away on every screen, so
another fictional name is used, "Solana Mutual", checked so that it does not match a real insurer. No real
insurer is used, so as not to suggest a commission or endorsement that does not exist.

### 17d. Form errors
A full red border and the message right below the field, in red (`#C4261D`, 5.9:1 on white). The border is
1 px, the same as a normal field, so the error does not look heavier or make the field jump. Coral does not work for
text (it does not reach 4.5:1), so errors have their own red. The message says what to do, so colour is never
the only cue.

### 17e. Fields while typing on a phone
While a field has focus, the bottom bar stops being fixed and moves to the end of the form, so the keyboard and
the bar do not cover the field.

### 17f. "Next step": no icons, one column
No icons: the status tag at the top already says where the case stands. Deadline, "Assign help" and "Missing a
detail?" hang from the heading in a single column. The deadline is a secondary line; if overdue, orange alert
text "Overdue". Every dropdown uses the same component as the fields (height, border, focus, chevron) and
takes the full width, including the inbox filter.

### 17g. Notices with a soft fill, no border
Notices (error, success, info, neutral) are light-coloured blocks with no border; the icon carries the tone's
colour and the text stays in dark ink for contrast. Errors use a very light red and a circled exclamation
icon.

### 17h. Fewer tags: the alert lives in the text
In the inbox, each card carries only the status tag. "Overdue" is dark-orange text with a dot, and a notice
from the driver appears as a line with what it says ("Notice from María: "I've moved…""), which is more
useful than a tag. Inbox metadata is text ("3 people, 1 child in a child seat", "2 photos"), with no icons.

### 17i. One rule for text actions
Secondary actions ("Cancel the service", "I no longer need help", "Change arrival time", "No provider available
right now", "Edit") and back navigation ("‹ Home", "‹ Requests") share one component (`TextAction` /
`textActionCls`): navy text, semibold, no container and no permanent underline. Hover adds the underline and the
pointer; pressing dims it; keyboard focus keeps the 2 px outline. The 44 px touch target is invisible padding, so
nothing shifts. Disabled actions turn light grey, so an available action never looks disabled. Links inside
sentences (112, the insurer's phone, Privacy, Terms) stay underlined, and large clickable surfaces (inbox rows,
choice cards) keep their hover fill. Buttons now show the pointer everywhere (Tailwind v4 had dropped it).

In the console's "Next step", the primary action comes first and the secondary ones sit in a single row under a
thin divider, with the same spacing in every status. "Change arrival time" opens its field in that row with
"Don't change" to close it; when the tow is actually late it becomes the highlighted block instead.

"Correct" became "Edit" (with a pencil): the information is not wrong, it is editable. The location note reads
"Edited by the agent".

### 18. Logo
The SVG logo was used following the usage rules in the brand styleguide: clear space, minimum size and the
approved colour versions (indigo, white and single-ink). The "ll" symbol is used for the app icon.

The "ll" is read as a road. On the start screen and the console sign-in, the logo animates once (about 1.6 s,
again on hover): with the word upright, the two coral bars are laid from the bottom up, then "a ll í" lean into
the logo's italic with a small bounce, as if setting off ("go" are upright in the logo, so they stay still). It
always ends as the static logo from the styleguide and never touches the inside of the letters. It only plays at
those brand moments, never inside the product flow, and is static with `prefers-reduced-motion`
(`src/ui/AnimatedLogo.tsx`; standalone SVGs for other sites in `docs/brand/`).

### 19. Accessibility checked, not just declared
- Real labels on forms.
- Errors linked with `aria-describedby`, and focus moves to the first field with an error.
- Visible focus and keyboard navigation (radios are native).
- Focus moves to the heading on every screen change.
- `aria-live` for status changes.
- Respects `prefers-reduced-motion`.
- The e2e suite runs axe (WCAG 2.1 A/AA) on the main screens at 360 px and 1280 px, and checks there is no horizontal overflow.

---

## Engineering

### 20. Same architecture as SRC
- Vite, React 19, strict TypeScript and Tailwind v4 with tokens in `@theme`.
- A custom store on `useSyncExternalStore` and a hash router, so Netlify needs no rewrite rules.
- Two entries: `index.html` (front door and console) and `driver.html` (the link the insurer would send).
- **New:** cross-tab sync with the `storage` event and a `CaseRepository` adapter so it can be swapped for an API.

### 21. "Scenarios", kept apart from the product
Like SRC's "Test events": a discreet button with a dashed border and a flask icon in each app's header, never
next to product actions. Each product only offers what can be seen from it: the console gets "A new request
arrives", "Case in progress" (opened in the console itself), "Urgent notice from the driver", "The tow is
running late" and "No tow available"; the driver app also gets "The driver no longer needs help", "Request
without photos" and the failures (send, photo, no signal, expired policy). The console never jumps to the driver app. Everything goes through the same repository and state
machine as the app.

### 22. Tests that check behaviour
- **Vitest (29):** valid and invalid transitions, role, single assignment, clarification, photos and status,
  seed data, idempotency, races between requests, notices, corrections, rating, cancellation and late tows.
- **Playwright (21):** the full acceptance journey with two synced tabs (including a double click on assign),
  plus help without photos; send error and retry without duplicates; location without geolocation; data kept
  when going back and switching views; the emergency branch; photo failure without a status change; and axe.

---

## Measurement (proposal)

Events are logged in `src/lib/analytics.ts`. They never leave the browser and can be inspected in
`window.__alligoEvents`. **There are no results**: these metrics would need real usage.

| Event | When |
|---|---|
| `request_started` | Passes the safety check into the form |
| `emergency_branch_shown` | The 112 guidance is shown |
| `step_completed` (step) | Completes location, details or photos |
| `photos_skipped` / `photo_added` / `photo_upload_failed` | Photos |
| `request_submitted` | Successful send |
| `submit_failed` / `submit_retried` | Send error and retry |
| `clarification_requested` / `clarification_answered` | Clarifications |
| `assistance_assigned` / `assistance_en_route` / `case_completed` | Case handling |

| Future metric | Numerator / denominator | Limits |
|---|---|---|
| Completion rate | `request_submitted` / `request_started` | Only counts people who reach the form. Misses those who phoned. |
| Drop-off per step | Sessions without `step_completed` for a step / sessions that started it | Reloading or switching device may count as drop-off. |
| Requests needing clarification | Cases with `clarification_requested` / cases sent | Depends on each agent's judgement. Needs a sufficient sample. |
| Time to assignment | Median of `assistance_assigned.at − request_submitted.at` | Mixes agent and driver time when there was a clarification. Measure with and without. |
| Send recovery | Successful sends after `submit_failed` / sessions with `submit_failed` | The simulated error does not represent real network failures. |
| Emergencies guided | `emergency_branch_shown` / `request_started` + `emergency_branch_shown` | We don't know whether the person called 112. |

---

## Assumptions and limitations

- The driver and the background cases are invented. Dates are generated relative to when the project loads.
- One insurer and a single agent (no assignment between agents).
- No server: two different browsers do not share data. In the same browser, tabs do.
- The tow's position and arrival estimates are calculated, not taken from a provider.
- The console's sign-in is simulated; there are no permissions.
- The example photos are AI-generated, not real photographs.
