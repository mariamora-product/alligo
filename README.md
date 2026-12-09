# allígo — Roadside assistance (MVP)

[![CI](https://github.com/mariamora-product/alligo/actions/workflows/ci.yml/badge.svg)](https://github.com/mariamora-product/alligo/actions/workflows/ci.yml)
[![Netlify Status](https://api.netlify.com/api/v1/badges/f070c4c7-8141-44e4-a308-59cc9bf6642b/deploy-status)](https://alligo.netlify.app)
[![WCAG 2.1 AA: axe in every test run](https://img.shields.io/badge/WCAG_2.1_AA-axe_in_every_test_run-204e47)](e2e/acceptance.spec.ts)
[![Colour contrast: 130 pairs, 0 failing](https://img.shields.io/badge/contrast-130_pairs%2C_0_failing-204e47)](docs/CONTRAST.md)
[![Tests: 57 unit, 26 end-to-end](https://img.shields.io/badge/tests-57_unit_%C2%B7_26_end--to--end-222749)](https://github.com/mariamora-product/alligo/actions/workflows/ci.yml)
![React 19](https://img.shields.io/badge/React-19-222749) ![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-222749) ![Tailwind v4](https://img.shields.io/badge/Tailwind-v4-222749)

A working prototype of a B2B2C roadside-assistance platform that insurers offer to their policyholders.
It connects the insured driver's mobile experience with an operations console for the insurer's agent,
through **one shared case**.

Designed by **María Mora**, Lead Product Designer, and built with Claude. Every product and UX decision, with
what was tried before and why it changed, is in the case study: [`DESIGN_DECISIONS.md`](DESIGN_DECISIONS.md).

This is a portfolio project: it uses a fictional insurer ("Solana Mutual"), sends no real requests and
dispatches no real help. Providers, crews, cover and times are invented.

## Live

- Front door ("What would you like to see?"): https://alligo.netlify.app
- Driver app (mobile): https://alligo.netlify.app/driver.html
- Insurer console (desktop): https://alligo.netlify.app/#/console

Deployed on Netlify from `main` (configuration in `netlify.toml`). Every pull request runs the build, the unit
tests, the contrast check and the end-to-end tests with an axe audit (`.github/workflows/ci.yml`), and gets
its own Netlify preview.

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
provider's estimate and, if needed, a taxi with child seats) → driver watches the tow approach → the tow
arrives ("Your tow is here") → driver sends a notice and the agent corrects the details → assistance completed → rating.

To see it: on the front door, "See both side by side" opens the app and the console next to each other. You
can also open `driver.html` and `#/console` in two tabs of the same browser: they stay in sync.

**Two products.** The driver app and the insurer console are separate products: neither has a role
switcher. The driver gets in without a password (the link from her insurer identifies her). The console opens
already signed in as the agent. Presentation tools live behind a discreet
"Scenarios" button, and each product only shows its own.

## What works today

**Driver (mobile, from 360 px; installable as an app)**
- Home with her car, the policy's validity and what the roadside cover includes (collapsed), the insurer's
  phone always at hand and "I need help" in a fixed bottom bar.
- "Is anyone hurt or in immediate danger?": "Yes" calls 112 in one tap (the phone asks to confirm).
- A 4-step request: location by real GPS (with permission) or typed; problem, what they think it needs,
  people and children who need a child seat; optional photos (2 suggested, camera or gallery); review and send.
- Sending with no signal: queued and sent automatically when the signal returns. Retries never duplicate.
- Tracking: six steps with the usual time for each; who is coming (tow vehicle and plate, taxi and when, no names);
  map with the tow (and the taxi) approaching and a countdown, then "Your tow is here"; how to wait safely (the DGT's
  V-16 guidance) and a plate check against unrequested tows; one message thread with the agent (read ticks);
  "Add or correct something"; a rating at the end.
- When things go wrong: tow running late, still looking for a tow, cancelling, expired policy (warned, never blocked).
- Browser notifications for changes made by the agent.

**Agent (desktop and mobile)**
- Inbox with a broad search (key, plate, name, phone, address, tow, policy); Status, Attention and order as three
  dropdowns on wide screens, one Filter with a chip per applied value on narrow ones; every alert of a case in the
  Attention column, most important first; the case key as the first column; and J / K to move between cases.
- Detail: next step with its deadline; assignment with each provider's estimate and a taxi suggestion;
  clarifications with frequent questions; one message thread with the driver (questions, answers, notices) in the rail and in her app; driver notices with "Mark as read", "Edit details" and "Call";
  location with a map; policy cover; late-tow and no-provider actions; cancellation; rating; timeline with role and time.

**Underneath**
- A single state machine (`src/domain/machine.ts`) validates every status change. Notices, corrections,
  photos and ratings never change the status.
- Persistence in localStorage (cases) and IndexedDB (photos), synced across tabs.
- Tests: 57 unit tests (Vitest) and 26 end-to-end tests with a WCAG 2.1 AA audit (Playwright + axe). Colour
  contrast checked token by token (`docs/CONTRAST.md`) and every hover state measured (`scripts/hover-audit.mjs`).

**Scenarios**
- Console: a new request arrives, case in progress, urgent notice from the driver, tow running late, no tow available.
- App: the same cases plus the tow almost there, no arrival time yet, the driver cancelling, a request without
  photos, and triggered failures (no signal, expired policy).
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
  features/    driver, manager (agent), demo (front door, phone frame, split view)
e2e/           acceptance journey, error cases and axe audit
public/brand/  SVG logo and symbol, used following the brand styleguide
```

More:
- `DESIGN_DECISIONS.md`: product, UX and engineering decisions, assumptions and a measurement proposal.
- `DATA_SOURCES.md`: fictional data, how photos are stored and what happens on reload.
