# Design decisions

A record of the product, UX and engineering decisions behind **allígo**, a portfolio MVP. Each entry follows
context → decision → why → cost. The key flows were tested with users in moderated usability sessions: each
problem found led to a design change, tested again with the same participants (see "Usability testing" below).

---

## Product and scope

### 1. Two roles, one case
**Context.** The project is María's own idea, and so is its brief: it defined the driver experience and suggested a
minimal console for the agent. The brief was a starting point, and it changed as the product took shape.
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
- The console opens already signed in as Javier, the agent. An earlier version had a sign-in screen with the
  details pre-filled; it was removed because it added a click and showed nothing a reviewer needed. "Sign out" is
  in the account menu, switched off with "Not available in the demo", so the product still reads as one that has
  accounts.
- The project's first screen only asks "What would you like to see?": two white cards on navy ("María, driver"
  and "Javier, agent") with one line each of the same length, so neither card is taller, plus a quieter
  "See both side by side" entry marked «Advanced» (a soft fill, no border, no arrow). Each card carries a tag for its device, in a light tint made from the navy background (#dfe1f1, navy text 11:1), "Best on a phone" and "Best on a computer", as in SRC. Hovering a card lifts it
  4 px with a soft shadow; the card stays pure white (a tint made the grey device tag disappear into it). It is the portfolio's front door, not part of either app.
- The interface never says "demo" or "simulated": that is explained in this document and the README, as in SRC.
**Cost.** The first brief had a visible role switcher and labelled the app as a demo. That is
covered by the first screen, the "Scenarios" button and the documentation, in exchange for an interface that
reads like a real product.

### 2. Deliberate scope
Only the complete journey is built: request help → review → clarify → assign → en route → complete.
What is left out (multiple insurers, billing, claims, loss adjustment, chat, analytics) is documented here,
**with no empty screens** pretending to be breadth.

### 3. Safety comes before the form
**Decision.** Before asking for any details, one question: "Is anyone hurt or in immediate danger?". The
"Yes" answer **is** the call: "Yes, call 112", a `tel:` link the phone asks to confirm. One tap, no other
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
- **A photo that isn't of the car** is accepted: nothing checks what it shows, on purpose (no automatic judgement,
  and a wrong rejection would block someone on the road). The agent sees it and ignores it. Before sending she can
  remove any photo with its ✕. **After sending she can't delete one herself** (16f): she tells the agent "A photo
  was sent by mistake" and the agent removes it or keeps it if it is part of the claim; either is in the
  timeline. In production, a basic check (file type, size,
  duplicates) would be enough; recognising cars would be a decision for the insurer, not a default.

### 5. Fictional data
A single insurer, "Solana Mutual", with a preloaded policy and vehicle. Providers, crews, cover and times are
invented. Sources are listed in `DATA_SOURCES.md`; the interface does not label them (see 1b).

---

## Usability testing

Moderated sessions on participants' own phones with 5 drivers who had been in a road accident, in two rounds: the
first version, then the corrected one with the same participants and the same task. Ease was measured with a single
question, 1 to 7. The full study, with the recordings, is in the case study on mariamoragarcia.com/lab/alligo.

| Study | Task | What happened in the first version | What changed | Before → after |
|---|---|---|---|---|
| Emergency call | Someone is hurt and 112 must be called. | After "Yes", an extra screen explained 112 before calling. "I said yes already. Why is it explaining 112 to me instead of calling?" (P2) | The answer is the call: no screen in between, the phone's own confirmation stays (3b). | Reached the call first time 3 → 5 of 5; 13 s → 5 s; ease 4.6 → 6.6 |
| Arrival time | The tow is on its way: find out when it arrives. | Arrival time, tow and map sat folded inside "Tow details and progress", next to the request summary and looking the same. | The tow card opens the screen (arrival, who is coming, plate, map); only the summary stays folded (12v). | Found it first time 3 → 5 of 5; 24 s → 4 s; ease 4.8 → 6.4 |
| Report a change | You've moved to exit 24: let them know. | A sent request was read-only: nobody could update it in the app, four of five called. | "Add or correct something" under the tow card: the notice reaches the console as urgent and she sees when it is read (12l). | Updated it in the app 0 → 4 of 5; ease 3.2 → 6.1 |

## State model

### 6. A state machine with guards in the domain
**Decision.** `src/domain/machine.ts` defines, in a single table, every transition, the role allowed to make
it and what it requires. The interface asks `availableActions()` what to show. Every change goes through
`applyAction()`, which rejects it if it is not valid.

| Status | Copy for the driver | Triggered by |
|---|---|---|
| draft | Request not sent | — |
| submitted | Received | Driver sends |
| reviewing | In review | Agent starts review / driver answers |
| needs_information | Awaiting your reply | Agent asks a question |
| assigned | Assigned | Agent assigns a provider |
| en_route | On the way | Agent confirms departure |
| completed | Completed | Agent completes (with confirmation) |
| cancelled | Cancelled | Driver or agent cancels, with a reason (see 12r) |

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
- Few fields: location, type, "What do you think it needs?", a short description and a prefilled phone number.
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

**Update: a road, movement and a map that never looks broken.** The truck follows a road with two bends (not a
straight line) and is re-placed every second with a short glide, so it is seen moving; the road ahead is dashed.
When map tiles can't load (offline, or the claude.ai viewer, which blocks remote images), a drawn town of blocks,
streets and a park replaces the grey box. The "The tow is almost there" scenario starts a tow two minutes away, to
watch it arrive.

**No arrival time.** When the provider gives none, the driver reads "Solana Mutual is confirming the arrival time
with the tow. You'll see it here." (no countdown, no distance); when the agent adds it she is notified ("Arrival
time confirmed: around 21:10"), and it is recorded as a confirmation, not a delay. In the console the step shows
"No arrival time yet" with the field to send it (as prominent as a late tow; the other buttons step back so there
is one primary), and the inbox flags "No arrival time". Scenario: "No arrival time yet".

**Update: the taxi on the map, and how routes are drawn.** When a taxi goes, it is on the same map: a round
yellow pin (#BF8A00, the taxi icon in white, white edge, like the truck's square navy pin) and "Taxi" in the
legend. It is calculated too: booked at assignment, it leaves its own rank a few kilometres away on another side and
takes 8 to 15 minutes (`taxiStatus` in `src/domain/tow.ts`); once it arrives it leaves the map. In production the
taxi company's position would replace it (they usually offer one). Routes changed with it, after looking at how
ride-hailing and journey-sharing maps draw them: only the part still ahead, a thick solid line (5 px) with a white
casing (10 px) and round ends, in the colour of its vehicle: navy for the tow, the taxi yellow for the taxi. The
dashed line and the whole white "road" are gone. With both on the map, each runs in its own lane, 7 px to either
side, so where they share a road they read as two lines a little apart, never one on top of the other. The map
zooms in quarter steps, so the routes fill it. The yellow is only for the taxi on the map: never text or a warning.

### 12d. People in the car and a taxi
The request asks how many people are travelling (a − / + stepper, no typing) and, if more than one, whether
children are travelling. If there are children, or more people than fit in the tow truck's cab (2), the
console suggests sending a taxi too and explains why. The agent decides, and the driver sees that a taxi is
coming. Cab capacity is an assumption to validate with providers (`src/domain/occupants.ts`).

### 12e. Who is coming: vehicle and plate, no names
The tow card lists who is coming, one row each with the same shape: the tow ("Flatbed tow truck · 7421 KXB",
the company under it) and, when one goes, the taxi ("Taxi · Taxi Norte Servicios", "Arrives around 12:17 · child
seat", later "Arrived at 12:17"). The avatars match the map pins: navy square with the truck, round taxi yellow
with the taxi icon. **No names** (the earlier "Sergio M." with initials): on the road she recognises the vehicle
and its plate, and they call her, so a name added nothing and gave her one more thing to read. One line says
they'll call her, and the workshop note is one sentence ("Prefer your own workshop? Tell the tow driver
(covered up to 150 km)."). The console keeps the crew's names: the agent coordinates with them by phone.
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
- The top bar is navy with the white logo, the same as the console on every screen size, so both products read as one brand. The "No connection" bar below it uses the light yellow warning tone so it doesn't merge with the header.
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
and "Call"; if the tow is already on its way, it arrives as urgent. The driver sees "not read yet" and then
"Read by the agent at…". A notice never changes the status: the agent decides what to adjust. For the
insurer it adds no new load: it is the same channel it already handles by phone, but written and kept in the
timeline.

**Update: a bottom sheet.** The notice used to open inline, pushing the tracking down. It now rises as a bottom
sheet on phones (a centred dialog on a computer): "Tell the agent what's changed", one line on what happens next
(urgent if the tow is on its way), "Start with a suggestion (optional)" with the three shortcuts as chips that only
start the sentence, "Your message" with an example, and one full-width "Send to the agent". Closing is the ✕, Escape
or tapping outside. The label makes clear the chips are suggestions, not categories to choose from.

**Taxi only when needed.** The tow truck's cab takes two passengers. With two people or fewer and no children,
the assignment form says so ("they fit in the tow truck's cab, so no taxi is needed") and the option becomes
"Send a taxi anyway". With more people, or children who need a seat, it is suggested with the reason.

**Update: two short steps instead of chips.** The sheet first asks "What has changed?" with one row per part
she can change (Location, People, Problem, Phone, Something else), each with an icon and a one-line hint, and
"Add a photo" apart, which goes straight to the camera because photos are hers to change. Tapping a row asks one
specific question ("Where is the car now?") with "Send to the agent". The topic travels with the message
("Location: …"), so the agent knows what to update. "Change" on a row of "What you sent" opens the sheet on that
step directly. Chips plus a free text box mixed a choice and a form on one screen.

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
**Why the agent edits and the driver does not (see 12l).** The location is what the tow drives to. One person
owns the details the provider receives, and every change is in the timeline with who made it. The driver's
side of a correction arrives as a notice or a phone call; the agent turns it into data. Editing stays open
for the whole open case, not only when there is an unread notice, because most corrections arrive by phone.

### 12o. Each provider's estimate
The dropdown shows each provider's estimate ("North Madrid Towing · about 25 min") and, when one is chosen,
fills in the estimated arrival. The agent can change it or clear it ("To be confirmed"). In production it
would come from the provider's API; here it is a stable estimate per case.

### 12p. Rating in two questions, by email
On completion, Solana Mutual emails two questions (1 to 5 and an optional comment): nobody opens a roadside app
again just to rate it. If she is already on the tracking screen when the service closes, "Answer here instead"
opens the same two questions. Once only; the agent sees the rating in the rail and the timeline. (No email is sent
in this prototype.)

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
- **No longer needs help.** A final status, "Cancelled", reachable from both sides with a reason (see 12s).
  If the tow was already assigned, María is told we will let them know and the agent is reminded to inform the
  provider. A cancelled case cannot be rated, but either side can reopen it in the first 10 minutes.

All three can be triggered from "Scenarios".

### 12s. Cancellation reasons
**Context.** The first list was long and mixed who was deciding. Looking at why roadside requests are usually
stopped (the car starts again, someone else helps, the wait is too long, sent by mistake, duplicates, no cover,
the car is gone when the tow arrives, no provider), most reasons belong to the driver and a few only the
insurer or the tow can know.
**Decision.**
- One shared list (`src/domain/cancellation.ts`), so both apps produce data that can be compared.
- The driver sees five answers she can tap without reading: "My car works again", "Someone else is helping me",
  "It's taking too long", "I sent it by mistake" and "Another reason". The reason is optional: stopping help is
  never slowed down by a form.
- The agent sees the same four, grouped as "The driver says", plus "Solana Mutual" (sent twice, not covered) and
  "The tow couldn't do it" (car gone on arrival, no provider), and "Other reason".
- **The tow is close.** If María picks "It's taking too long" while a tow is on its way, a yellow block with the
  truck icon appears right under that answer: "Your tow is N min away", and that if she cancels they turn back and
  a new tow could take longer. It informs without blocking: the decision is still hers.
- **Reopen for 10 minutes.** A cancellation by mistake is easy to undo, from either side, without starting again.
  A case never reviewed goes back to the queue as new; otherwise to review, and the tow must be assigned again.
- **On the driver's behalf.** An agent can cancel, mostly because the driver phones to say she no longer needs
  help. When the agent picks one of the driver's reasons, the record reads "Cancelled by the agent at María's
  request" and María sees "Cancelled at your request", not "Solana Mutual cancelled it". If it is ever disputed,
  it is clear who decided. It does not say "by phone": the request may also come as a notice.
**Cost.** Grouping by who decides is an assumption; real cancellation data would show which reasons matter.

### 12t. The request in progress, highlighted without shouting
On the driver home, the open request is the only dark surface: a navy card (like the header) with white text,
replacing a white card with a thick border. In order: "Your request" and the reference in a chip (AG-0141: it is
what the insurer asks for on the phone), the status, a four-segment progress line in coral (the brand accent,
here as a graphic, five steps as in the tracking) and "Step 2 of 5 · sent 3 min ago". When the agent is waiting for an answer, that line
says so in bold instead. The chevron sits centred on the right; the whole card is the link.

### 12w. One request at a time; history behind the avatar
A driver can have **one open request**: while it is open, the home has no "Ask for help" button and the request
card is the action, always a single card. A second breakdown during the first is a phone call to the insurer. Past requests are not on
the home: someone needs roadside help once or twice a year, so a list there would almost always be empty or stale.
They live in **Your account** (the avatar in the header), with her details (name, phone, email, car, policy) and
every request, newest first. Her details are changed through the insurer, not here.

### 12x. Where the tow takes the car
**Context.** Spanish policies differ on this: the nearest workshop, one she chooses within a radius (50 to 200 km
depending on the policy), or the nearest brand dealer. Away from home, the car usually goes to a nearby workshop
and, if the repair takes days, the insurer brings it back to her province later ("repatriation"); the people go
home or to their destination. Complaints are mostly about kilometres misunderstood and slow repatriation.
**Decision.** Not asked in the form. A first version had a question ("If it needs towing, where to?" with four
options and a workshop field); it added a decision at the worst moment and more follow-up calls. Where the car
goes is agreed with the tow driver on the spot, as already happens on the road. When a tow is assigned, the
driver reads "Want it taken to your own workshop? Tell the tow driver when they arrive (covered up to 150 km). If
not, they take it to the nearest suitable one." The agent sees the same rule when assigning.
**Not built.** Checking the distance against her cover and the repatriation itself: they need real addresses
and the insurer's rules.

### 12y. No "Undo" on the agent's actions
Each step the agent marks follows a phone call (the review starts, the provider confirms it set off), so a wrong
tap is rare; a 5-second delay before every notification would slow the one thing the driver is waiting for.
What can go wrong has its own way back: cancelling can be reopened for 10 minutes, completing asks first, and a
wrong arrival time is changed with "Change arrival time".

### 12z. Fewer things to change, fewer photos to take, a better question
- **What can change after sending** is what really changes on the road: where the car is and the phone to call
  (a battery running out). People and the problem were answered in the form and don't change on the hard
  shoulder: a car that starts again is "I no longer need help", one that gets worse is 112. A mistake in them
  goes as "Something else". She can add photos; one sent by mistake goes to the agent (16f).
- **Photos: the usual uploader.** Three empty boxes read as three things to do. The step shows one large
  "Add a photo"; each photo then appears as a thumbnail with a ✕, next to an "Add more" tile (up to five). The
  copy says one is enough and it's optional.
- **People in their own column** in the console table (the number, then children and "taxi" when one is
  needed), instead of mixed into the problem.
- **"Can it still be driven?" became "What do you think it needs?"** If it could be driven she wouldn't be asking,
  so the old question was odd. What the agent needs to know is whether to send a tow or someone to fix it on the
  spot: "A tow", "A fix here (battery, tyre, fuel or keys)" or "I'm not sure". It decides the truck, and the
  "where to?" question only appears when a tow may be needed.
- **Vehicle type for the agent, never asked.** It comes from the policy (car, van or motorbike) and shows in the
  inbox, the case header and the vehicle panel. When assigning, a motorbike or a van gets a line for the call
  (a truck that can carry motorbikes; a van's weight). The seed cases now include vans and motorbikes.

### 12u. One status vocabulary on both sides
**Context.** The driver read "We're reviewing your request" or "Help on the way" while the agent saw "In review"
and "On the way". When they speak on the phone, the two words for the same state get in the way.
**Decision.** The driver app uses the agent's status names: Received, In review, Assigned, On the way, Completed,
Cancelled. The only difference is "Awaiting your reply" (the agent sees "Awaiting reply"), which says who is
being waited on. The friendly sentence moves to the line below the status ("A Solana Mutual agent will review it…").
The home card's progress has the same five steps as the tracking.

### 12v. What the tracking screen offers, in order
1. The status and what happens next. **No primary button while there is nothing to do**: a navy button would
   invent a task. It appears only when the driver must act (answer the agent, rate the service).
2. "Add or correct something", high up: a change of place is the most time-critical thing she can tell us.
3. Tracking (and, once assigned, who is coming and the map).
4. "What you sent", collapsed, **read-only**: location, problem, people, description, phone, car, when it was
   sent and the photos. Every change starts from one place, "Add or correct something" (location, phone,
   something else, a photo sent by mistake, add a photo); the summary repeats none of it and has no actions,
   photos included (16f). What she sends after the request lives in "Messages" (16b).
5. "I no longer need help", a full-width button with a soft red fill and red text (no outline): as a red text
   link it got lost at the bottom; as a filled red button it would compete with the main action.
6. The insurer's phone and 112, as text.

### 12t-b. The current step is alive
In the tracking, the current step's dot sends out a slow, soft halo (every 2.2 s), so the screen reads as
"someone is on it" rather than frozen. One element only, never on finished steps, and none with reduced motion.

### 13. A tone without celebrations
After an accident there is no confetti and no "Great!". Messages say what happened and what comes next
("A Solana Mutual agent will review it. You don't need to keep this screen open.").

### 3b. 112 calls directly, with no screen in between
"Yes, call 112" is the call link: one tap and the phone asks for confirmation. The "Call emergency services"
screen that used to follow was removed; it added nothing at the most stressful moment. Coming back from the
call, the same screen is still there, with the option to request the tow by hand. The card is red (light red
fill, red border and a red tile with a white phone) because it is the most important option on the screen; the
car option sits below it in white with an indigo tile.
**Considered: the question on the home.** A mockup put "Is anyone hurt…?" and its two cards straight on the
home, one tap fewer. It was kept as it is: the home stays about her car and her request, and the question is the
first thing after "I need help".

### 3b-2. "Yes, call 112", with a comma
The label was "Yes · Call 112". A comma reads as one sentence, the way it would be said. Checked at the same time
and kept: "danger on the road" (more concrete than repeating "immediate danger" from the question) and "No, I need
help with the car" ("roadside assistance" is insurer jargon, and the car may be in a garage at home). A suggested
restyle was also turned down: a pale tile for the car card (every tile in both apps is navy), a red title on the 112
card (the fill, edge and tile already carry the red), a fainter card edge (controls keep ≥3:1) and a second phone icon
on the right (the card already shows one and says "call").

### 12c-2. Vehicles square, the driver round
The taxi's avatar and map pin were round and the tow's square; on the map the driver is also a round pin, so the
taxi read as a person. One rule now: vehicles (tow, repair van, taxi) are rounded squares, in the card, on the map
and in the legend; only the driver is round. Colour still tells them apart (navy tow, ochre taxi).

### 12v-2. Completed steps in the brand's green
The tracking checks were navy, like the current step. María asked for completed steps in green, and for a green
that belongs to the brand rather than a generic one. Three were drawn with the navy's restraint (teal, emerald,
sage) and she chose **teal, #2d7b69**: it leans blue, so it sits beside the navy, and it is the family of the
Color System's teal. It becomes the system's one success green (`--color-success`), so both apps say "done" with
one colour: completed steps and their line in the driver's tracking, the icon of success notices, the coverage
checks. It is for graphics only (white check on it 5.1:1; ≥3:1 on every light surface); text on a green fill,
such as the console's "Completed" badge, stays #204e47. The current step stays navy: it is where she is now.

### 12c-3. The car seen from the front
The car icon was Lucide's side view. María preferred the front view (`car-front`): it fills a square tile better
than a long side profile, and it is the same view as the taxi (`car-taxi-front`). Changed everywhere at once
through `IconCar`: the front door, the safety question, the home, and the driver's avatar in both message threads.

### 3c. Waiting safely and checking the tow: changed by research
**Context.** Desk research on 9 December 2026 into how Spanish insurers and assistance services handle roadside
help (Mapfre, Línea Directa, Zurich, RACE) and what the DGT tells drivers. Until then the driver only read "Stay
somewhere safe, off the road", and only while a tow was being looked for.
**What we found.**
- DGT (press release, 25 Nov 2025): about 25 people a year die in Spain run over after getting out of their
  vehicle, many while signalling the breakdown. Since 1 January 2026 the connected V-16 light is the only legal way to
  signal a stopped vehicle; it is turned on and placed from inside the car. Occupants get out only if there is a safe
  place off the roadway, on the side away from traffic; otherwise they stay inside with the seatbelt on. The V-16
  does not call 112 or the insurer: the driver does.
- RACE (Autoclub, 2026): "pirate" tows turn up unrequested. Advice: check the identification of the driver and the
  assistance vehicle, make no advance payments on the road for covered services, sign nothing unless the service was
  officially activated.
- Confirmed, no change: real-time tow tracking with an arrival time is the norm (Mapfre, Zurich, Línea Directa); a
  mechanic first and the tow as the last resort (RACE), as our "repair van"; asking for help is the driver's job,
  which the V-16 doesn't do (DGT).
**Decision.**
- "While you wait" notice in every state until help arrives: "Turn on your V-16 light from inside the car. Get out
  only if there's a safe place off the road, on the side away from traffic; if not, stay inside with your seatbelt
  on." It sits under what she must look at first: the agent's question, or the tow card once one is assigned. The
  en-route line no longer repeats it ("You can follow it on the map").
- Under the tow's plate: "Check the plate before handing over your car. Don't pay or sign anything without checking
  with Solana Mutual." For a repair van: "Check the van's plate when it arrives."
**Cost.** A longer tracking screen. Spanish rules: another country would need its own wording.

---

## Agent UX

### 14. The inbox is for choosing the next case
- It shows ID, age, vehicle, problem, status and an "Attention" column (see 17h).
- Searches by case ID or plate, with or without spaces or hyphens.
- New requests are announced without reloading.
- No charts, KPIs, revenue or invented rankings. The summary cards that used to sit above the list were removed:
  they repeated the filter counts.

### 14b. Filters like Jira
**Since 16c** it is the only way to narrow the list (no queues), with a "Needs attention" shortcut.
**Context.** Several dropdowns side by side were hard to use and read as a form.
**Decision.** Taken from Jira's list view: a "Search list" field and one "Filter" button that opens a single
panel with Status (checkboxes with the status lozenge and a count), Attention (checkboxes) and Order (radios:
most urgent, oldest, newest first). By default it shows the open statuses. When filters differ from the
default, the button turns navy-soft with a count and "Clear filters" appears next to it. The panel closes on
Escape or a tap outside.
- On phones the panel is a bottom sheet with "Done" and a dimmed background, and the search, button and options
  are 48 px with 16 px text (no iOS zoom on focus). On a computer they stay compact (36 px).
**Why.** One control, the same pattern agents already know from ticketing tools.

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
closed cases last. "Oldest first" and "Newest first" remain available in the Filter panel's "Order" section and the "Age" column header.

### 15e. Gravity first, then who is affected now, then how late we are
**Context.** "Most urgent first" ordered by the deadline of each case's next step. A late tow (a person waiting
on the road, in red) could sit under a form overdue for longer (ochre), and nothing put an accident with injuries
above a flat tyre. Arrows on the column headers were considered and rejected: only three columns have a useful
order, and the order also drives the queue pane, phone cards and J/K, which have no headers (16c).
**Decision.** One order, explainable in a sentence:
1. **Gravity:** someone hurt or in danger (she tapped "Yes, call 112" before asking for help), then an accident,
   children in the car or a motorbike (a rider on the hard shoulder), then everything else (`gravity` in
   `src/domain/priority.ts`).
2. **Within the same gravity, whoever is affected right now:** an unread urgent notice or a late tow (the red alerts).
3. **Then how late we are:** the deadline of the next step, then cases waiting on the driver. Closed cases last.
- **The 112 tap is recorded.** The app stays on the safety screen after the call; the second option then reads
  "I've called 112 · Ask for help with the car" ("We'll tell the agent you called 112") and the case carries
  `emergencyCalled`. In the console it is an **alert**, "Hurt or in danger · 112 called", the first in the
  Attention column (and in Filter's Attention section), for as long as the case is open. It first went under the
  problem and was moved: each column says one kind of thing, and alerts only live in Attention.
- No new visual marker: with the red cases on top, the order says it.
**Assumption.** The gravity ladder is a proposal to agree with the insurer, like the SLA targets (12b).

### 15d. Who did what, at a glance
Each timeline entry starts with a small avatar using the same icons as the start screen (car for the driver,
headset for the agent, clock for the system) and the name or role ("María · Driver", "Agent"), so the two sides
read apart without relying on colour.

### 16. Three columns: queue, case, context
**Context.** The case detail was one long column: actions, location, vehicle, contact and the timeline all
stacked, and moving to the next case meant going back to the list.
**Decision.**
- With no case open, the inbox takes the full width.
- With a case open on a wide screen: the queue as a compact list on the left (choose → act → choose), the case
  in the centre (next step, location full width, vehicle and policy) and a right rail with contact, assistance
  and the timeline. Each pane scrolls on its own.
- On medium screens the queue hides and "Show requests" brings it back; on phones, one view at a time with
  "← Requests". The table can scroll horizontally, so nothing essential is cut off.
- The case header sticks to the top. Once the case scrolls, it turns frosted (translucent with a blur and a
  shadow), so the ID, status and main action stay readable without hiding what is underneath.


### 16b. One message thread per case
**Context.** The agent's question sat in "Next step", the answers in a "Questions" panel and the driver's notices
in another block; the driver saw her notices under "What you sent" and the question somewhere else.
**Decision.**
- One "Messages" thread, the same on both sides: questions (agent), answers and notices (driver), oldest first,
  each with an avatar, the author, the kind in words ("Question", "Answer", "Notice", "Urgent notice") and the time.
- **Derived, not stored** (`src/domain/messages.ts`): it reads `clarifications` and `updates`, so the thread, the
  "Next step" and the tracking can never disagree, and old cases need no migration.
- **Structured, not chat.** Every message is a question, an answer or a notice, and each leads to an action. Writing
  stays where the action is: the agent asks from "Next step" (the rail's "Ask … a question" opens that form), the
  driver answers in the block at the top of her tracking and adds notices from "Add or correct something".
- Console: on a computer, in the right rail, between Driver and Tow; below 1024 px, where the rail falls to the
  end of the page, right after "Next step", so it isn't below details and photos. In both, "Not read yet" or
  "Read at 19:58 · location updated" under each notice and "Waiting for Elena's answer" under an open question. The "Questions" panel is gone.
- Driver: a "Messages" card right under "Add or correct something". **Collapsed by default**, like "What you
  sent", because the thread can grow: the summary shows the count and the latest message ("You: Traffic lane"),
  and it opens by itself right after she sends something, so she sees it land. No icon tile (the avatars inside
  say who writes); the count is a red counter next to the title, as in messaging apps: white figure on #D92D2D (4.8:1). Coral
  was tried and failed: white on it 3.4:1, navy on it 4.3:1. Her open question is not repeated
  in it: it is shown once, where she answers it. "Added after sending" left "What you sent".
- **Read ticks as in WhatsApp** on every message she writes, next to the time: one grey tick when sent, two blue
  ticks (#1592D8, 3.4:1 on white) once the agent has read it. A notice is read when the agent marks it (as
  before); an answer is read when the agent opens the case after it (`answerSeenAt`), as opening a chat reads it.
  The words ("Read by the agent at 08:42") are there for screen readers and as a tooltip; what the agent changed
  because of a notice shows as a line under it ("Location updated"). Replaces the tick sentences of 12v.
**Cost.** No free text from the agent outside a question. If the insurer wants "we're on it" messages, that is a new
kind, not chat.

### 16c. One Filter, no queues
> **Update (16l, 16o): three dropdowns instead of one Filter, from 1024 px.** Status, Attention and the order are one
> dropdown each, next to the search (Jira's list view does the same), each at a fixed width. Each button says what is
> chosen in it ("Status: Assigned", "Status: 3", "Status: All"; the order button reads "Most urgent first"), so there
> are no chips under the toolbar there, and no "· most urgent first" in the count line. One "Clear filters" sits right after the dropdowns and
> keeps the search (the search has its own ×). Choosing an order closes its list; the checkbox lists stay open to
> tick several. Why: with one Filter the agent had to open it to see what could be narrowed and read the chips to see
> what was; now both are on the buttons. Below, "Filter" means these dropdowns.
>
> **Narrow screens keep one Filter.** Below 1024 px the three would squeeze the search, so one "Filter" button (with
> the number applied) sits beside the search and opens Status, Attention and Order (a bottom sheet on phones), with
> one removable chip per applied value under it (16 chips: "Received", "Overdue"; a whole group ticked is one chip).
>
> **The rule is the width, not the device.** The queue pane next to an open case is as narrow as a phone, so it also
> gets the one Filter and the chips (there the three dropdowns took two rows). Backed by Baymard (filters visible on
> desktop, a drawer on mobile; always an overview of applied filters, not only a count) and by eBay's Playbook and
> ServiceTitan's Anvil, whose filter bars collapse into an "All filters" sheet as the container narrows.

Queues (a sidebar with "All open", "Needs attention", "Not reviewed", "Waiting on the driver", "Closed today",
"All requests") were built, as in Jira Service Management, and taken out. In Jira and Zendesk, queues or views are
the team's prepared to-do lists and Filter is a temporary narrowing; that pays off with many agents and many
views. Here, with one kind of agent and a few dozen cases, our queues were the filter under other names ("Not
reviewed" = Received, "Waiting on the driver" = Awaiting reply, "Needs attention" = the Attention section).
- **One way to narrow:** search, and Filter with the statuses as their lozenges (nothing ticked by default, which
  shows every open case; tick Completed or Cancelled to see closed cases), the alerts, and the order.
- **No "Needs attention", neither as a shortcut nor as a group.** It was a button with a red counter beside Filter
  (a second control competing with Filter), then a group heading in the table with that counter (a notification
  shape on a heading), then a plain group heading. Taken out: one bucket lumps a late tow with a form overdue by a
  minute, so it says nothing about which case is urgent. "Most urgent first" and the Attention column already
  say it row by row; Filter's Attention section narrows to alerts when needed.
- **Nothing ticked by default.** All six open statuses used to start ticked, so narrowing to one meant unticking
  five, and the panel opened looking busy. Now no box is ticked and the list shows every open case ("7 open
  cases"); ticking narrows to exactly those statuses, Completed or Cancelled included. The 8 statuses are one
  list with no divider: Completed and Cancelled are statuses like the rest (a line between open and closed was tried,
  dashed and then plain, and taken out).
- **Status tooltips.** Hovering a status in the table explains it in one line ("A tow is booked but hasn't set
  off yet."). Useful for a new agent; the words are also there for screen readers.
- **People column in plain words:** the number, then "1 child" and "Needs a taxi" on their own lines (was "1 child · taxi").
- **No button on each row, as in Jira.** Each row ended with a button naming the next step ("Start review", "Mark
  on the way", "Follow up"). They all only opened the case, so "Mark on the way" promised an action it didn't do,
  the status already says what comes next, and seven different labels made a column of noise. Now, as in Jira's
  lists, the key is the link and the whole row opens the case (hover tints the row). The next step is a button
  inside the case, where its context is.
- **"Cancel the service": no underline on hover.** It is red words beside the main button (one primary per card),
  and now behaves like a quiet button: a soft red fill under the pointer instead of an underline, which read as a
  link next to a button.
- **Sign out is switched off** in the demo, with "Not available in the demo" under it: the console opens signed
  in, and signing out only led to a fake sign-in screen.
- **Empty list:** a plain bordered panel (it was dashed), with room for an illustration.
- On phones the search has its own row and Filter sits under it.
- What was repeated went: the Age header doesn't sort (the order is in Filter), there is one "Clear filters", and
  the count line doesn't repeat a queue's name.

**Only statuses are tags.** (Filter says "Tow late", as the row does.) A critical alert (a late tow, an urgent notice) was briefly a filled red pill, first in
sentence case and then with the status lozenge's anatomy. Either way the row had two filled tags fighting for the
eye, and the alerts in the same column didn't match each other (red filled, amber plain). Now every alert is an
icon and words without a fill: red when a person on the road is affected now, amber for our own deadlines and
checks. The filled lozenge is for the status only. On a phone card a late tow reads "Tow late".

**Every alert, one per line, in Attention.** A row used to show only its most important alert (`topAlert`) and
the case the rest. Now the Attention column (and the phone card, on its own line under the key) lists every alert
the case has, most important first (`alertsOf` in `src/domain/queues.ts`): hurt or in danger, an urgent notice, a
late tow, an overdue step, an expired policy, no arrival time. If there are two, there are two. Alerts never go
in another column: Problem says the problem, People the people, Status the status. Two alerts that mean the same thing don't both show:
"No arrival time" is left out when the step is already overdue (an assigned tow that hasn't set off): both say the
tow isn't confirmed and the action is the same call to the provider.
Alert icons are one family, the same size and weight (Lucide, 16 px): a phone without waves for "112 called" (the same icon she
tapped in "Call 112"; the one with waves looked bigger than the rest), a speech bubble with "!" for an urgent notice, the truck for a late tow (it is the tow's icon
everywhere in the app; Lucide has no tow truck), a clock for overdue, a fading clock for no arrival time and a
shield with "!" for an expired policy. Time is always a clock. An ambulance (read as the tow) and a siren (unclear
at 16 px) were tried first.

### 16d. Board and Map: built, then taken out
Both were tried as Jira-style views of the same list and removed after review.
- **Map:** it showed where the open cases are, but no decision in allígo depends on that: the agent picks a provider
  from a list and the provider sends the truck, so there are no trucks or providers to place next to the cases.
  Without tiles (as in the claude.ai viewer) it was labels on a drawn grid, and they overlapped. The map stays where
  it helps: inside each case, with the driver and the tow (and taxi) coming.
- **Board:** a board earns its place when cards are dragged between columns. Here they can't be (every change of
  status is an action with its own checks and its own message to the driver), so it was the list grouped by status,
  and what it added (how many cases are at each step) the queue counts already say. On a phone it showed a column
  and a half with sideways scrolling.
**Would come back if:** allígo dispatches by proximity (then a map of cases and free trucks), or statuses can be
changed in bulk.

### 16e. The key first, a breadcrumb and J/K
- The table's first column is **Key** (AG-0141) alone, as in Jira: it is what the driver reads out and what
  everyone searches by. Age moved to its own column at the end (sorting is the order dropdown, see 16c).
- With a case open, a breadcrumb "Requests / AG-0137" replaces the empty space above the case on large
  screens; phones keep "‹ Requests".
- **J / K** open the next / previous case of the current list (queue, filters and order included). Never while
  typing or with a dialog open. The queue pane shows the hint.

---

### 16f. A photo sent by mistake
**Context.** After sending, her photos had a ✕ to delete them. Once sent, a photo can be part of the claim (an
accident), the agent may already have used it, and a ✕ in a read-only summary is easy to tap by accident on a phone.
**Decision.** Before sending, the ✕ stays (the photos are still a draft). After sending, the summary only shows
them. "Add or correct something" has "A photo was sent by mistake": she picks the photo (her only one is already
picked), can add a line, and it reaches the agent as a notice in the thread. The agent sees the photo and decides:
"Remove the photo" if it adds nothing, "Keep it" if it is part of the claim; she reads which ("Photo removed" or
"Photo kept: it's needed for the claim"). Both go in the timeline.
**To confirm with the insurer's legal team:** which photos may be deleted and when. Asking for data to be erased
doesn't usually oblige an insurer to delete what it needs for a claim.

### 16g. Arrived: the tow is with her
**Context.** Nothing recorded the arrival itself: a tow already with her could still read "Running late", and the
case went from "On the way" straight to "Completed". Roadside services mark arrival on the provider's side (Agero
moves the job to "on scene" when the truck enters a radius around the breakdown; HONK only lets a job be completed
after "arriving on scene"); the person waiting isn't asked to confirm.
**Decision.**
- A new step, **Arrived** (magenta lozenge, 6.2:1), between "On the way" and "Completed". In production it is
  automatic (the truck's position enters a radius around her); here the agent marks it, "The tow has arrived",
  when the provider calls. **Completing is only possible after it**, as in HONK.
- Driver: six tracking steps. The tow card says "Your tow is here" with a check and the time, the truck stays
  parked beside her on the map (no route), and her pin pulses softly once (nothing under reduced motion). The
  status line says what to do now: "If you want the car taken to your own workshop, tell the driver now." An
  in-app notice and, if allowed, a system notification: "Your tow is here: wheel-lift tow truck 4402 LHJ".
- **No confetti, here or at completion.** She is on a hard shoulder, maybe shaken, and arrival isn't the end of the
  job; a celebration would read as frivolous, the more so from an insurer.
- An arrived tow is never "late"; the late-tow alert and the countdown stop on both sides.
- She is not asked to confirm. Closing stays with the agent once the provider confirms the job is done.

### 16h. Search and Filter, sharper (still one Filter, no queues)
**Context.** The search only looked at the key and the plate; what was applied was hidden inside Filter, with a
count of sections on the button; the counts in Filter ignored the search and the other filters; reloading or
sending a link lost everything; and next to an open case the search and Filter scrolled away with the queue.
**Decision.** Same model as 16c (one Filter, nothing ticked = every open case, no queues or quick views):
- **Search** looks at the key, plate, driver and policyholder, phone, address and landmark, tow company, tow
  driver and truck, taxi company and policy number. No accents and in any case ("pena" finds Peña), every word must
  appear somewhere ("elena 690"), and spaces and hyphens don't matter ("4821lkm", "690413903"). Pure, in
  `src/domain/inboxFilter.ts`.
- **Why a row is there.** When the match isn't the key or plate (both are on every row), one grey line under the
  key says where: "Driver: Jorge **Peña**", "Tow driver: **Rocío** T.", with the words found marked.
- **Applied filters as chips** under the search, one per applied value ("Received", "In review", "Overdue"),
  each removable on its own. It used to be one chip per section ("2 statuses"); María asked whether showing the
  values was better, and it is: Baymard's applied-filters research says not to only show how many filters are on.
  Two exceptions keep the row short: a whole section ticked is one chip ("All statuses", "Any alert"), and a
  non-default order is its own chip ("Oldest first"). No "Status:" on the chip, the values say it on their own
  (screen readers hear "Status: Received"). The chip's text opens Filter, its × removes just that value; "Clear
  filters" follows them. Nothing ticked shows no chips. Chips are filled pills in the "filtering" blue with no
  border, so they never read as a field or a dropdown (those are white with an edge).
- **The button counts values**, not sections ("Filter 3" = Assigned, Completed, Oldest first).
- **Counts in Filter say what you'd get by ticking**, given everything else: Status counts follow the search and
  the alerts; Attention counts follow the search and the statuses. A section never shrinks its own counts, since
  ticking within it widens (OR).
- **Search a closed case.** Plates and phones are often searched after the case closed. When the search finds no
  open case but finds closed ones: "No open case matches "7702 MFT"." and "Search all cases (1)", which ticks every
  status and keeps the search.
- **In the address:** `#/console/AG-0136?q=north+madrid&status=assigned,completed&alert=tow_late&order=old`.
  Survives a reload and can be sent as a link; only what differs from the default is written, so the plain inbox
  stays `#/console`. Each change replaces the history entry (Back doesn't step through keystrokes). Memory leads
  while typing and the address leads when it carries a filter (a pasted link, Back); a link without one gets the
  current filter put back, so going to a case never loses it (`src/features/manager/filterStore.ts`).
- **Queue pane next to a case:** search and Filter on one row, the chips and the count under them, all sticky at
  the top while the queue scrolls; the Filter panel opens leftwards so it stays inside the pane.

### 16i. Console audit, 2 December: one vocabulary, nothing said twice
An audit of the console (doc "allígo · Auditoría del back office") found the same thing called three names and
several things said twice. Fixed:
- **Words.** "Cases" everywhere in the console (the page, breadcrumb, back link); "request" stays for the driver's
  side. "Provider" is the company, "tow" what goes: "Mark the tow as on its way", "Tow on its way" in the timeline,
  "Assign a provider". Never "help" for the service.
- **The overdue step is named**, with the same words in the inbox and the case: "Review 9 min overdue",
  "Assignment 3 min overdue", "Set-off 43 min overdue" (`STEP_NAME` in `src/domain/sla.ts`).
- **The provider list says what each sends for this case** ("North Madrid Towing · Flatbed tow truck · about
  25 min"), and the crew fits the need: no mobile repair van for a car that needs towing, a flatbed for a
  motorbike or a van (`crewFor`).
- **Said once:** "Ask … a question" only in Messages; the next case only at the top; no photo counts in Problem; no
  "With the driver" in Attention (Status says it); the red Messages counter only counts the driver's unread
  messages, never the agent's own question; "No photos." on a closed case.
- **Rail:** "Phone" for everyone, with "Relay line" under the masked numbers.
- **Phones:** the driver's name and phone sit under the case title (the rail falls to the end of the page there).
- **Keyboard:** status tooltips also show on focus.

### 16j. Empty states with an illustration
Three spot illustrations, one family drawn in the style of the SRC prototype: one navy line weight with round ends,
a soft grey blob behind (`#E6E8F0`), white and light red (`#FFCCCC`) fills, one coral accent (`#FF4848`), and a
badge top left that names the state. They live in `public/illustrations/` and are shown by `EmptyState`.
- **No results** (search or filters match nothing): a tow truck, its bed light red, with a magnifier and an X.
- **All clear** (no open cases at all): an empty road and a traffic cone, with a check. Calm, not "nothing found".
- **Not found** (a case or request that doesn't exist, in the console and in the driver's app): a case card whose
  key can't be read, with a question mark.
Sizes: the three share one tight canvas (viewBox 28 18 192 134, the badge in the same place), so they weigh the
same; 176 px wide in a page (about ten title heights), 120 px in the narrow queue pane, 20 px above the title.
- **Service done**, in the driver's app: the "All clear" picture over "Completed". The one picture in her flow, at
  the one calm moment; asking for help and tracking the tow stay free of pictures (she is on the hard shoulder, in a
  hurry, maybe on a poor connection). There the whole head is centred (picture, request, title, sentence) like a
  closing screen; the cards under it stay left-aligned. Tried first: the picture left-aligned, then centred alone
  over a left-aligned title (two axes).
Small inline states ("No photos", "No messages yet", "Not assigned yet", upload errors, the offline bar) stay text:
a picture inside a card would be noise. Tried first: a grey-only truck (too faint), navy and coral blobs (coral read
as an error), a long truck and a strong coral bed (it pulled the eye away from the message).

### 16k. "Your assistance", and sentences that name what comes
The driver's card was titled "Your tow", wrong when a mobile repair van comes to fix the car on the spot. The heading
is now generic, "Your assistance" (the insurer's own word, and true before and after anyone arrives); "Who came"
was considered and dropped (false until they arrive). The sentences name the thing: "Your tow is on its way" or
"Your repair van is on its way", in the page, the notifications and "Your … is 5 min away" (`helpNoun` in
`src/domain/labels.ts`: from the crew's vehicle, or before a crew from what she said it needs). On arrival the
workshop line only shows for a tow; a repair van says the mechanic will tell her when the car is ready.

## Identity and accessibility

### 17. One system for both apps, from the brand's Color System
**Context.** Colours had been added one at a time (an orange for alerts, a red for errors, a status palette)
and the two apps had drifted: coral primary buttons in the driver app, navy in the console.
**Decision.** Every colour comes from the brand's Color System and both apps share the same tokens and
components (`src/styles/index.css`, `src/ui/primitives.tsx`).
- **Navy `#222749`**: base, text, dark surfaces and the **primary button in both apps**. A coral button next to
  a red "Cancel" read as two warnings, and the same action must look the same on both sides.
- **Coral `#FF4848`**: brand accent only (logo, map pin, "New" mark). It is never text: it does not reach 4.5:1.
- **Functional colours**, each a fill and a text from the guide's scales: Yellow for warnings (no signal, tow
  close, due soon), red `#B42318` for errors and danger, Blue for information, Teal for success. The orange
  that was not in the guide is gone.
- **Status lozenges, like Jira's**: uppercase, bold, 3 px corners, a soft brand fill and a dark text of the same
  hue. Received = Graphite, In review = Violet, Awaiting reply = Yellow, Assigned = Blue, On the way = Cyan,
  Completed = Teal, Cancelled = Coral. Several rounds were needed: earlier versions had pairs that looked the
  same (checked with a colour-blindness simulation), a grey "Cancelled" that read as disabled, and icons that
  added noise. The driver sees the same lozenge with her own words.
- **Contrast tested on every pair**: all text ≥ 4.5:1, field borders and focus ≥ 3:1. Decorative borders are exempt.
- The 112 emergency option is the one place red is used outside errors: it is the most important choice in the app.
- Headings in **DM Sans** 700 (see 17b), interface in Inter 400/500/600. Icons from Lucide (1.75 stroke).
- 8 px radius in both apps (square corners were considered and dropped) and 4/8/12/16/24/32 spacing.
- The tagline "Right there with you." is no longer on any screen: on the front door and the driver home it took space
  from what the person came to do. It belongs to marketing, not to the product.

### 17b. Headings in DM Sans instead of Space Grotesk
**Context.** The guide specifies Space Grotesk for headings. On screen, its more distinctive shapes ("y",
"g", "a") felt odd and reduced clarity, precisely in an app used under stress.
**Decision.** DM Sans 700: geometric, simple and neutral, consistent with "geometric, clear and sober".
The interface stays in Inter. Plus Jakarta Sans, Manrope, Inter Tight and Sora were also compared.
**Cost.** It departs from the 01/2026 guide; the guide would need updating if adopted.

### 17c. "Solana Mutual" instead of "Demo Mutual"
The first brief named the fictional insurer "Demo Mutual". The name gave the demo away on every screen, so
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
detail?" hang from the heading in a single column. The deadline is a secondary line; if overdue, red text with
a clock, "Overdue". The primary action and "Cancel the service" (red outline) sit side by side: the destructive
action is the red one, never the button that completes the service. Every dropdown uses the same component as the fields (height, border, focus, chevron) and
takes the full width, including the inbox filter.

### 17g. Notices: four tones, each its own fill and icon, never outlined
- **Neutral** (grey, ⓘ): context or advice, the most used ("In the meantime…").
- **Success** (teal, ✓ in a circle): an action finished well. Every icon is circled except warning's triangle.
- **Warning** (yellow, ⚠): something to watch before acting (no signal, a tow that is close).
- **Error** (red, !): something failed or blocks (a send error, an expired policy).
There used to be an "info" tone with the same ⓘ as neutral and only one use; it was folded into warning, where
that use belonged. No notice has a border: an outline was left on the warning block and it read as a different
component. The text stays dark on every fill for contrast; the icon carries the tone's colour. Toasts (navy bar,
5 s) are for short confirmations after an action.

### 17h. Status and attention are separate
**Context.** Status says where the case stands; attention says something is wrong with it. Mixing both in tags
made the list noisy. Several options were tried and audited: tags, coloured dots, circles, grouping the list
by urgency.
**Decision.** Each row has one status lozenge and, in a separate "Attention" column, every alert it has, one per
line, the most important first (someone hurt, an urgent notice, a late tow, an overdue step, an expired policy, a
missing arrival time). **Two levels**, so a list doesn't read as alarm and the worst stands out:
- Critical, red text with its icon, no fill (only statuses carry a fill): what affects a person on the road right
  now ("Hurt or in danger · 112 called", "Tow 6 min late"). Lateness reads "over 2 h" beyond two hours (16p).
- Warning, amber text (#725500), no fill: our own deadlines and checks ("Overdue", "No arrival time", "Policy
  expired").
The icon is not the only cue: the words are always there. On phone cards the alert sits next to the lozenge, top
right; if it doesn't fit, it wraps under it, still in that corner. Inbox metadata is text ("3 people, 1 child in
a child seat", "2 photos").
**Open.** "Overdue" counts time since the step's deadline, and the targets are assumptions (12b), so the
minutes measure our delay, not the driver's real wait. The wording could say so more honestly.

### 17i. One rule for text actions
Secondary actions ("Cancel the service", "I no longer need help", "Change arrival time", "No provider available
right now", "Edit") and back navigation ("‹ Home", "‹ Requests") share one component (`TextAction` /
`textActionCls`): navy text, semibold, no border and no underline. They are subtle buttons: hover fills their own
padding (`hover`), pressing darkens it, keyboard focus keeps the 2 px outline; "Cancel the service" fills light red
(see 16m, which replaced the first rule of underlining on hover). Back links sit flush with the page edge. Disabled actions turn light grey, so an available action never looks disabled. Links inside
sentences (112, the insurer's phone, Privacy, Terms) stay underlined, and large clickable surfaces (inbox rows,
choice cards) keep their hover fill. Buttons now show the pointer everywhere (Tailwind v4 had dropped it).

In the console's "Next step", the primary action comes first and the secondary ones sit in a single row under a
thin divider, with the same spacing in every status. "Change arrival time" opens its field in that row with
"Don't change" to close it; when the tow is actually late it becomes the highlighted block instead.

"Correct" became "Edit" (with a pencil): the information is not wrong, it is editable. The location note reads
"Edited by the agent".

### 17i-0. Bottom sheets on phones
On a phone, every dialog rises from the bottom as a sheet (handle, dimmed page above, buttons full width within
thumb reach); from 640 px it is a centred dialog. One component does both, so the rule is the same everywhere:
- **Driver:** "Tell the agent what's changed", "I no longer need help" (reasons and the tow-close warning),
  "Remove this photo?", and "Your roadside cover" on the home (reference read once; it no longer pushes the page).
- **Console on a phone:** Filter, "Cancel the service" (reasons), "Edit details", "Complete …?" and the photo viewer.
- **Not a sheet:** the main task of a screen (answering the agent's question, the request form) stays in the page;
  a sheet is for something that interrupts it.

### 17i-a. No outlined highlight cards
A card that needs attention (the agent's question, the request in progress) is never marked with a thick border.
It gets a fill instead: neutral grey (`#F0F1F6`) for something to do, navy for the request in progress.

### 17i-b. Inside "Next step": one primary, a neutral fill, never warning colours
- A block that needs doing inside the step (the tow is late, the question sent, still looking for a provider)
  sits on a neutral grey fill (`#F0F1F6`) with dark text. The words say what is wrong; yellow and red stay for the
  inbox's attention column and for errors.
- One primary button per card. While the tow is late, "Send" (the new arrival time, on one row with its field) is the primary and "Complete" steps back
  to an outline button.
- The main action and "Cancel" always share one row. On a phone each takes half the width with short labels
  ("Complete", "Cancel"); from 640 px they read in full.

### 17i-c0. The tow and the taxi call her, not the other way round
The driver app no longer has "Call" buttons for the tow driver or the taxi. Someone at the wheel shouldn't be
taking calls from customers, and every other question goes better through the insurer, who is coordinating it.
The tow card says who is coming and "Rocío and the taxi will call you on 600 000 000 if they need to find you".
The insurer's number stays on the screen. The agent still has every number (masked relay lines) in the console.
In the console, "Cancel the service" is red text next to the main button, never a second button.

### 17i-c. The rail says who is who
The right rail is read while on the phone with one of three people, so every value has a label: **Driver**
(name, phone), **Tow** (company, tow driver, phone, truck and plate, arrival) and, when one was sent, **Taxi**
(company, passengers, phone). The company matters: it is who the insurer contracts and who dispatch calls; the
tow driver is who is at the wheel. Tow and taxi numbers are the insurer's masked relay lines (900 000 111 and
900 000 222), as in the driver app. Taxi companies are fictional.

### 17j. Hover, pressed and selected, worked as a set
- Hover `#E8EAF1`, pressed `#DDE0EA`: neutral and slightly cool, so they never read as selection (strengthened in
  the contrast pass, 21c, so every hover step is at least 1.1:1 against its rest state).
- Selected `#E9ECF8` with a 3 px navy bar on the left; hovering a selected row darkens it (`#D9DEF3`), so the
  pointer is still felt.
- Rows have no buttons: the whole row opens the case.
- The same states apply to options, menus, filters and the front-door cards.

### 17k. Radix tried and dropped
A proposal (from a review with another assistant) was to move every component to Radix Themes. It was built and
reviewed on both apps. The components did not fit the brand without many overrides (accent, placeholder
contrast, button colours inside callouts) and the result looked more generic, so the native components came
back. What was kept from that round: Lucide icons and the Jira-style status lozenges.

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

### 16l. The step's actions on one row
Each step card has one row: the primary action, then what is sometimes needed ("Change arrival time", a quiet text
action), and "Cancel the service" at the far right, away from the primary (where Jira and Atlassian put destructive
actions). It replaced two rows with a divider, where Cancel sat right next to the primary. The primary labels are short
("Mark as on its way", "Mark as arrived"): the sentence above names the provider and what is coming. Opening "Change
arrival time" drops its field to a line of its own under the row. Phones: the primary takes the full width and the two
quiet actions share the line under it. With a form (review) or a wait, Cancel keeps its quiet row under it.

### 16m. Links and text actions, by WCAG
- **Links inside a sentence** (phone numbers, 112, Privacy): always underlined, never colour alone (WCAG 1.4.1; a cue
  that only appears on hover still fails, F73). On hover the underline thickens (GOV.UK), so the text doesn't move.
- **Text actions** («Change arrival time», «Ask María a question», «Cancel the service»): subtle buttons, as in Jira.
  No box at rest; on hover a soft fill (red tint for Cancel), darker when pressed; no underline. The fill keeps the
  button's own padding and stays inside the component: «Cancel the service» ends at the card's content edge, never
  past it (the earlier box overflowed). Colour-only hovers were tried and were too subtle.
- **Back links** at the top of a screen sit flush with the heading; their fill reaches into the page margin, which is
  wider.

### 16n. Our own select
The provider, taxi company and people selects no longer open the OS menu: the field is drawn like the other fields and
the list like the filter dropdowns (white panel, soft shadow, hover tint, a check on the chosen one). The placeholder
isn't listed as a choice. Keyboard: arrows, Home/End, Enter, Escape, type-ahead (ARIA combobox + listbox). The taxi
company sits under the checkbox at the same left edge as everything else (no indent).

### 21b. The driver app inside a drawn phone on wide screens
On a laptop the driver app was a tall column on grey and read as a narrow website. Now, from 768 px wide (and 600 px
tall), driver.html draws a phone on the brand navy, as the SRC demo does, with the real app inside at phone width (an
iframe, so sheets, toasts and the action bar behave exactly as on a phone). Outside the phone: "Demo start" and "Agent
console". On a phone, and inside the side-by-side view, there is no frame. The landing marks side by side as
"Advanced": two screens at once only make sense once you know what each one is (no instructions inside it).

**Inside the phone it behaves like a phone.** No hover (touch has none; the `hover` variant skips `html.no-hover`),
taps keep their pressed state, no desktop scrollbar, and Scenarios opens as a full-screen panel under the status bar
(on larger screens it stays a dashed dropdown, a demo tool apart from the product).

### 21c. Contrast pass on every colour, the same in both apps
Every token pair measured (docs/CONTRAST.md, `scripts/contrast.py`) and axe run on 40 screens of both apps. Fixed at the
token level, so the driver app and the console change together:
- `ink-2` (all secondary text) #626982 → **#5b627c**: it fell to 4.4:1 on the tints (notice grey, selected rows, hover
  cards). Now ≥ 4.9:1 on every light surface. `attn-neutral` (#667085) is now an alias of it: one secondary grey.
- New `control` token **#7e8598** for the edge of everything you type in or pick: fields, selects, option cards, safety
  cards, rating buttons, photo boxes, outline buttons, filter dropdowns and chips, the off switch. ≥ 3:1 on white, canvas
  and soft (WCAG 1.4.11). It replaces `line-strong` (#b9bdcc, 1.9:1) in the driver app and #8590a2 / #868b9e in the
  console, which didn't match. Hover edge: `control-hover` (#5b627c).
- «New» tag: white on coral was 3.4:1; now white on the unread red (`counter`, 4.8:1), the same colour as the unread
  counters. Coral stays for graphics only (logo, map pin, progress, the new-row bar).
- Hard-coded colours turned into tokens (`indigo-soft`, `highlight`, `danger-bg-pressed`, `danger` edge).
- `line-strong` stays only for decorative marks (kbd, sheet grabber, pending dots).

### 22. Tests that check behaviour
- **Vitest (57):** valid and invalid transitions, role, single assignment, clarification, photos and status,
  seed data, idempotency, races between requests, notices, corrections, rating, cancellation (including on the
  driver's behalf and reopening) and late tows; the message thread, attention, the taxi's position, arrival, and lateness capped at 2 h.
- **Playwright (26):** the full acceptance journey with two synced tabs (including a double click on assign),
  plus help without photos; send error and retry without duplicates; location without geolocation; data kept
  when going back and switching views; the emergency branch; photo failure without a status change; the three dropdowns and the one Filter with chips (by width), J/K and the
  message thread; the phone frame; and axe.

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
- The console opens signed in; there are no accounts or permissions.
- The example photos are AI-generated, not real photographs.
- Brand: allígo is the platform an insurer buys. In production the driver's app would carry the insurer's brand (the driver knows Solana Mutual, not allígo; an unknown brand in an SMS link reads as a scam) with a discreet «Powered by allígo». The demo keeps the allígo brand on both apps so the product reads as one; the landing says what allígo is.

---

## Proposals not built yet

- Nothing pending from the last round: the message thread, the queues and views and the key column are built
  (16b to 16e).

### 16o. Fixed-width filter buttons, the table from 1024 px, our own radios

- **Filter buttons never change width.** Status 200 px, Attention 224 px, order 176 px, Filter 124 px (112 in the
  queue pane, with room for its count). A long choice is cut with «…» («Attention: Hurt or in dan…»); the full text is
  in the tooltip and read out by screen readers. María: "el ancho del componente no debe cambiar".
- **Three dropdowns and the table from 1024 px; below, one Filter, chips and the cards.** At 820 px the table's fixed
  columns left Problem 36 px and it ran into Vehicle. The columns are narrower up to 1280 px and get their room back
  above it, so Problem always keeps at least 150 px. The same width rule as before (16c): width, not device.
- **Radios drawn by us**, like the checkboxes: Chrome painted a native radio with a dark accent colour as a filled
  grey disc when unchecked. Now white with the control edge; checked is a navy ring with a navy dot.

### 16p. No impossible times: the demo starts over, and lateness stops counting at 2 h

- **The demo starts over after 3 hours.** Its cases are dated from when it started and saved in the browser, so their
  clocks kept running between visits: the next day a tow read «Tow 23 h 53 min late». Now, when a page loads and the
  demo is older than 3 h, the cases and the driver's own requests start fresh (Scenarios settings and the signed-in
  agent are kept). Scenarios › reset also restarts the count.
- **Lateness is exact up to 2 h, then «over 2 h»**: «Tow over 2 h late», «Review over 2 h overdue», in the list and in
  the case. Past that the minutes don't change what the agent does, and a real case would have been escalated long
  before. The colour stays red for a late tow: someone is still waiting on the roadside (amber is for our own steps).
