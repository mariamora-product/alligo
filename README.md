# allígo — Roadside assistance

[![CI](https://github.com/mariamora-product/alligo/actions/workflows/ci.yml/badge.svg)](https://github.com/mariamora-product/alligo/actions/workflows/ci.yml)
[![Netlify Status](https://api.netlify.com/api/v1/badges/f070c4c7-8141-44e4-a308-59cc9bf6642b/deploy-status)](https://alligo.netlify.app)
[![WCAG 2.1 AA: axe in every test run](https://img.shields.io/badge/WCAG_2.1_AA-axe_in_every_test_run-204e47)](e2e/acceptance.spec.ts)
[![Colour contrast: 130 pairs, 0 failing](https://img.shields.io/badge/contrast-130_pairs%2C_0_failing-204e47)](docs/CONTRAST.md)
[![Tests: 57 unit, 26 end-to-end](https://img.shields.io/badge/tests-57_unit_%C2%B7_26_end--to--end-222749)](https://github.com/mariamora-product/alligo/actions/workflows/ci.yml)
![React 19](https://img.shields.io/badge/React-19-222749) ![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-222749) ![Tailwind v4](https://img.shields.io/badge/Tailwind-v4-222749)

A working prototype of a roadside-assistance service that insurers offer their policyholders: a **driver app**
and an **insurer's agent console** that share one case, from the request for help to the tow arriving.

Designed by **María Mora**, Lead Product Designer, and built with Claude.
**The case study, with the problem, the decisions and the usability testing, is on
[mariamoragarcia.com/lab/alligo](https://mariamoragarcia.com/lab/alligo).**

## Try it

- Start here: https://alligo.netlify.app
- Driver app (phone): https://alligo.netlify.app/driver.html
- Agent console (desktop): https://alligo.netlify.app/#/console

"See both side by side" on the start page opens both at once, and "Scenarios" jumps to specific situations
(a late tow, an urgent notice, no tow available…).

## Quality

- Accessibility: WCAG 2.1 AA, checked with axe on 10 screens in every test run.
- Colour contrast checked token by token: [docs/CONTRAST.md](docs/CONTRAST.md).
- 57 unit tests and 26 end-to-end tests, run on every pull request ([CI](.github/workflows/ci.yml)), each with
  its own Netlify preview.

## Run it locally

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # unit tests (Vitest)
npm run test:e2e   # end-to-end and accessibility (Playwright + axe)
```

React 19, TypeScript (strict), Tailwind v4 and Vite. No backend: data lives in the browser, and everything in it
is fictional ([DATA_SOURCES.md](DATA_SOURCES.md)).
