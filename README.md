# LabPal

A tablet-first web app for the laboratory bench, built with React, Vite, TypeScript and Tailwind CSS.

## Requirements

- Node.js 24 (see `.nvmrc`)

## Getting started

```sh
npm ci
npm run dev
```

Then open the local address printed in the terminal.

## Checks

| Command                | What it does                              |
| ---------------------- | ----------------------------------------- |
| `npm run lint`         | Lints the code with ESLint                |
| `npm run format:check` | Checks formatting with Prettier           |
| `npm run typecheck`    | Type-checks the app, config and tests     |
| `npm test`             | Runs the unit tests with Vitest           |
| `npm run build`        | Creates the production build in `dist/`   |
| `npm run test:e2e`     | Runs the Playwright tests against a build |

`npm run format` fixes formatting problems.

The end-to-end tests need a browser, installed once per machine:

```sh
npx playwright install chromium
```

Every push runs all of these checks in GitHub Actions.
