# E2E Test Setup Guide

## Current Status

- The full Chromium suite (`apps/portal/e2e`) runs as the `e2e` job in
  `.github/workflows/ci-comprehensive.yml` on pushes to `main`, where it is blocking
  (there is no `continue-on-error`). Pull requests skip that job and run the
  blocking `pwa-offline` job instead, which proves the production build works
  offline. The local gate `[32]` in `scripts/ci-local-gates.sh` runs the same suite.
- No job points the suite at a live service. With no environment set it targets the
  loopback defaults below: the unauthenticated specs run for real, and every spec
  that needs an account, a seeded project or a reachable API reports
  **NOT VERIFIED** (an explicit, annotated skip) instead of passing.
- Full coverage needs a local stack or a throwaway Supabase project with dedicated
  test accounts, and a backend that serves `API_URL`. Neither exists in CI today;
  see "Running the authenticated journeys".

## Which targets E2E talks to (INV-SEC-045)

Playwright chooses its Supabase project in exactly one place,
`apps/portal/e2e/supabase-target.ts`, and the same file refuses a live `APP_URL` or
`API_URL` when `playwright.config.ts` loads. The Supabase project target never
accepts the production project, there is no override, and the refusal happens
before any spec starts. This guarantee covers Playwright only: see "What this does
not cover".

| You set | E2E uses |
|---|---|
| nothing, or blank values | `http://127.0.0.1:54321` with a placeholder key. Unauthenticated specs need no service; authenticated specs report NOT VERIFIED. |
| `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (optionally `VITE_SUPABASE_PROJECT_ID`) at a loopback address | That local stack. `supabase start` prints the values. |
| the same at an HTTPS, non-production host, plus `BRIGHTPATH_E2E_REMOTE_APPROVED=true` | That throwaway project (see "Running the authenticated journeys"). |
| anything naming the production project, by host, project id, publishable key or a key's `ref` claim | Refused when the config loads, with a message naming the variable. |
| `APP_URL` or `API_URL` unset or blank | `http://localhost:8080` and `http://localhost:3000/api/v1`. |
| `APP_URL` or `API_URL` naming a registered live application or project host, however it is spelled | Refused when the config loads, with a message naming the variable. The approval variable does not admit it. |

Set the Supabase URL and the key together or not at all. Credentials for the
authenticated journeys stay in `E2E_USER_EMAIL`/`E2E_USER_PASSWORD` and the
per-role variants (`E2E_ADMIN_*`, `E2E_TEACHER_*`, `E2E_PARENT_*`,
`E2E_STUDENT_*`, `E2E_FINANCE_*`; the exact names are in
`apps/portal/e2e/auth-principals.ts`); use dedicated accounts on the project you
chose, never the platform owner or a demonstration account that exists in
production. The registry of protected production identifiers is
`apps/portal/scripts/production-targets.mjs`; add a new production project, domain,
host or publishable key there in the same change that creates it (see the
maintenance note in that file).

Check the guard and the repository scan with
`pnpm --filter @brightpath/portal test:e2e:target-guard`. The scan
(`e2e/production-identifier-scan.ts`) fails when any test or tooling file names
the live project or a live host without a reviewed reason in its register, and
the count of known bad defaults there may only fall.

## What this does not cover

The refusal above is enforced for what a Playwright run reads. It is not yet
enforced for these, which default to loopback, a placeholder, or stop, but accept
an explicit live host:

- the k6 scenarios (`BASE_URL`, `SUPABASE_URL`) and the Bruno environments;
- `scripts/check-e2e-prerequisites.ts` (`pnpm test:e2e:check`), which refuses a
  live Supabase URL or a live-issued service-role key but does not require HTTPS or
  an approval for other remote hosts.

`APP_URL` and `API_URL` are refused when they name a live host but do not yet need
HTTPS or the approval variable, because that also needs the CI workflows to
forward the approval. Treat all of these as loopback-only until a follow-up
extends the refusal; INV-SEC-045 states the same limits.

## Running the authenticated journeys

1. Choose a project that is not production: a local stack (`supabase start`) or a
   throwaway hosted project created for testing.
2. Apply the repository migrations to that project only. `supabase/migrations` is
   the sanctioned path for database changes. The Supabase CLI link file is no
   longer tracked, so confirm which project you linked before you push.
3. Create dedicated, low-privilege test accounts there, one per principal you need,
   with passwords you generate yourself. For a local database,
   `scripts/dev-seed/test-users.local.sql` creates role accounts; read its header
   first (it needs a password supplied at invocation and is for local databases only).
4. Export `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` and, for a hosted
   project, `BRIGHTPATH_E2E_REMOTE_APPROVED=true`, plus the `E2E_*` credentials.
5. For the API-probing specs (auth bypass, IDOR, tenant isolation) run a backend
   against that project and set `API_URL` to it. Set `E2E_REQUIRE_API=true` once
   something serves it, so an unreachable API fails those specs instead of
   reporting NOT VERIFIED (`apps/portal/e2e/require-api.ts`).
6. `pnpm --filter @brightpath/portal test:e2e` (or `pnpm --filter @brightpath/portal
   test:e2e:full`, which runs the prerequisites check first).

To run them in CI, add the test project's URL, key and the test accounts as
repository secrets and pass them, with `BRIGHTPATH_E2E_REMOTE_APPROVED`, in the
`env` of the `e2e` job. Workflow files are a protected path: the change goes through
the signed maintenance route in `docs/ops/BRANCHING_STRATEGY.md`. The job sets none
of these today, so on main pushes it runs on the loopback default and reports the
authenticated journeys as NOT VERIFIED.

## Existing E2E Tests

One spec per journey under `apps/portal/e2e/*.spec.ts` (authentication, dashboards,
navigation, accessibility, security headers and XSS, role boundaries, tenant
isolation, onboarding, attendance, academic, communications, notifications, fees,
enrolment, session expiry, offline). `pnpm --filter @brightpath/portal exec
playwright test --list` prints every case.

## Test data for a full run

- 1 admin, 1 teacher, 1 parent and 1 student account, each dedicated to testing
- 15 students across 3 classes
- 1 academic year with 3 terms
- A fee structure defined
