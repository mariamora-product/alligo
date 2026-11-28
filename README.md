# allígo — Roadside assistance (MVP)

A working prototype of a B2B2C roadside-assistance platform that insurers offer to their policyholders.
It connects the insured driver's mobile experience with an operations console for the insurer's agent,
through **one shared case**.

This is a portfolio project: it uses a fictional insurer ("Solana Mutual"), sends no real requests and
dispatches no real help. Providers, crews, cover and times are invented.

## Live

- Front door ("What would you like to see?"): https://alligo-demo.netlify.app
- Driver app (mobile): https://alligo-demo.netlify.app/driver.html
- Insurer console (desktop, with sign-in): https://alligo-demo.netlify.app/#/console

Deployed on Netlify from `main` (configuration in `netlify.toml`).

## Getting started

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # state machine, rules and repository (Vitest)
npm run test:e2e   # acceptance journey + accessibility (Playwright + axe)
npm run build      # production build → dist/
```

No keys or real data needed.

## Acceptance journey

Driver sends → agent receives → agent asks for a detail → driver answers → agent assigns (with the
provider's estimate and, if needed, a taxi with child seats) → driver watches the tow approach → driver
sends a notice and the agent corrects the details → assistance completed → rating.

To see it: on the front door, "See both side by side" opens the app and the console next to each other. You
can also open `driver.html` and `#/console` in two tabs of the same browser: they stay in sync.

**Two products.** The driver app and the insurer console are separate products: neither has a role
switcher. The driver gets in without a password (the link from her insurer identifies her). The agent signs
in with a work account (simulated sign-in, pre-filled). Presentation tools live behind a discreet
"Scenarios" button, and each product only shows its own.

## What works today

**Driver (mobile, from 360 px; installable as an app)**
- Home with her car, the policy's validity and what the roadside cover includes (collapsed), the insurer's
  phone always at hand and "I need help" in a fixed bottom bar.
- "Is anyone hurt or in immediate danger?": "Yes" calls 112 in one tap (the phone asks to confirm).
- A 4-step request: location by real GPS (with permission) or typed; problem, whether the car can be driven,
  people and children who need a child seat; optional photos (2 suggested, camera or gallery); review and send.
- Sending with no signal: queued and sent automatically when the signal returns. Retries never duplicate.
- Tracking: status with the usual time for each step; assigned tow with driver, plate and call; map with the
  tow (and the taxi, when one goes) approaching and a countdown; taxi with child seats; questions from the agent; notices ("Add or correct
  something") with their read status; a rating at the end.
- When things go wrong: tow running late, still looking for a tow, cancelling, expired policy (warned, never blocked).
- Browser notifications for changes made by the agent.

**Agent (desktop and mobile)**
- Inbox in the shape of Jira: queues with counts (All open, Needs attention, Not reviewed, Waiting on the
  driver, Closed today, All requests), search and one Filter panel, List / Board / Map views, the case key as
  the first column, "Most urgent" (default), "Oldest" or "Newest" order, and J / K to move between cases.
- Detail: next step with its deadline; assignment with each provider's estimate and a taxi suggestion;
  clarifications with frequent questions; one message thread with the driver (questions, answers, notices) in the rail and in her app; driver notices with "Mark as read", "Edit details" and "Call";
  location with a map; policy cover; late-tow and no-provider actions; cancellation; rating; timeline with role and time.

**Underneath**
- A single state machine (`src/domain/machine.ts`) validates every status change. Notices, corrections,
  photos and ratings never change the status.
- Persistence in localStorage (cases) and IndexedDB (photos), synced across tabs.
- Tests: 44 unit tests (Vitest) and 24 end-to-end tests with a WCAG 2.1 AA audit (Playwright + axe).

**Scenarios**
- Console: a new request arrives, case in progress, urgent notice from the driver, tow running late, no tow available.
- App: the same cases plus the driver cancelling, a request without photos and triggered failures (send,
  photo, no signal, expired policy).
- Shared: split view (desktop), back to the front door and reset data.

## Structure

Same organisation as Smart Rodent Control:

```
src/
  domain/      types, state machine, validation, status copy, seed data (pure, tested)
  state/       repository (local adapter → API), driver state, demo controls, reset
  lib/         store with cross-tab sync, hash router, photos (IndexedDB), analytics, time
  ui/          design-system primitives, icons, notices, photo thumbnails
  app/         console header, scenarios
  features/    driver, manager (agent, sign-in), demo (front door, split view)
e2e/           acceptance journey, error cases and axe audit
public/brand/  SVG logo and symbol, used following the brand styleguide
```

More:
- `DESIGN_DECISIONS.md`: product, UX and engineering decisions, assumptions and a measurement proposal.
- `DATA_SOURCES.md`: fictional data, how photos are stored and what happens on reload.
