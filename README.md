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

## Supabase

The database structure lives in `supabase/migrations/`. The app does not connect to it yet.

### Setup

1. Create a Supabase project in a European Union region.
2. Sign in and link this folder to the project:

   ```sh
   npx --yes supabase@3.8.0 login
   npx --yes supabase@3.8.0 link --project-ref <project-ref>
   ```

3. Apply the migrations with `npm run db:push`.

A migration that has been applied is never edited: add a new one instead.

### Database tests

They run against the cloud project, create their own users and delete them afterwards. They are not
part of `npm test` or of GitHub Actions. They need these variables in `.env`, which git ignores:

```sh
SUPABASE_URL=
SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=
```

The secret key skips every access rule. Never commit it, and never give it the `VITE_` prefix, which
would publish it with the app.

| Command                 | What it does                                  |
| ----------------------- | --------------------------------------------- |
| `npm run db:push`       | Applies the pending migrations to the project |
| `npm run db:status`     | Compares local and applied migrations         |
| `npm run test:supabase` | Runs the database tests                       |
