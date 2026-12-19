# Alligo

[![CI](https://github.com/mariamora-product/alligo/actions/workflows/ci.yml/badge.svg)](https://github.com/mariamora-product/alligo/actions/workflows/ci.yml)
[![Netlify Status](https://api.netlify.com/api/v1/badges/f070c4c7-8141-44e4-a308-59cc9bf6642b/deploy-status)](https://alligo.netlify.app)
[![WCAG 2.1 AA: axe in every test run](https://img.shields.io/badge/WCAG_2.1_AA-axe_in_every_test_run-204e47)](e2e/acceptance.spec.ts)
[![Colour contrast: 130 pairs, 0 failing](https://img.shields.io/badge/contrast-130_pairs%2C_0_failing-204e47)](docs/CONTRAST.md)
[![Tests: 57 unit, 26 end-to-end](https://img.shields.io/badge/tests-57_unit_%C2%B7_26_end--to--end-222749)](https://github.com/mariamora-product/alligo/actions/workflows/ci.yml)
![React 19](https://img.shields.io/badge/React-19-222749) ![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-222749) ![Tailwind v4](https://img.shields.io/badge/Tailwind-v4-222749)

> Independent AI Lab project by María Mora, Lead Product Designer. [Read the case study](https://mariamoragarcia.com/lab/alligo).

A working prototype of a B2B2C roadside-assistance platform that insurers offer to their policyholders. It connects the insured driver's mobile experience with an operations console for the insurer's agent, through **one shared case**. It uses a fictional insurer, Solana Mutual.

![Alligo's front door, where you choose between the driver app on a phone and the insurer's agent console on a computer](docs/alligo-front-door.jpg)

## Live

- Front door ("What would you like to see?"): https://alligo.netlify.app
- Driver app (mobile): https://alligo.netlify.app/driver.html
- Insurer console (desktop): https://alligo.netlify.app/#/console

## Run it locally

```bash
npm install
npm run dev        # http://localhost:5173
```

## How it was built

I designed Alligo and directed its build with Claude (Anthropic) as an AI development tool. I defined the requirements, the business rules and the acceptance criteria. Claude wrote the code.
