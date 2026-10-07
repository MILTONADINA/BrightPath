# E2E Test Setup Guide

## Current Status
E2E tests run with `continue-on-error` in CI. Tests require a live Supabase instance with seeded demo data to fully pass.

## Which Supabase project E2E talks to (INV-SEC-029)

Playwright chooses its Supabase project in exactly one place,
`apps/portal/e2e/supabase-target.ts`. E2E never targets production, and there is
no override for that.

| You set | E2E uses |
|---|---|
| nothing, or blank values | `http://127.0.0.1:54321` with a placeholder key. Unauthenticated specs need no service; authenticated specs report NOT VERIFIED. |
| `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (optionally `VITE_SUPABASE_PROJECT_ID`) at a loopback address | That local stack. `supabase start` prints the values. |
| the same at an HTTPS, non-production host, plus `BRIGHTPATH_E2E_REMOTE_APPROVED=true` | That project, for example the throwaway `brightpath-test` project below. |
| anything naming the production project, by host, project id, publishable key or a key's `ref` claim | Refused when the config loads, with a message naming the variable. |

Set the URL and the key together or not at all. Credentials for the authenticated
journeys stay in `E2E_USER_EMAIL`/`E2E_USER_PASSWORD` and the per-role variants;
use dedicated accounts on the project you chose. The registry of protected
production identifiers is `apps/portal/scripts/production-targets.mjs`; add a new
production project or domain there in the same change that creates it.

Check the guard and the repository scan with
`pnpm --filter @brightpath/portal test:e2e:target-guard`. The scan
(`e2e/production-identifier-scan.ts`) fails when any test or tooling file names
the live project or a live host without a reviewed reason in its register, and
the count of known bad defaults there may only fall.

## Existing E2E Tests
- `e2e/auth.spec.ts` — Login page rendering, validation, auth redirect
- `e2e/dashboard.spec.ts` — Dashboard loads after login
- `e2e/navigation.spec.ts` — Route navigation, breadcrumbs
- `e2e/accessibility.spec.ts` — WCAG compliance checks
- `e2e/security.spec.ts` — XSS prevention, CSP headers

## To Enable Full E2E in CI

1. Create Supabase test project:
   - Project name: `brightpath-test`
   - Apply migrations: `npx prisma migrate deploy`
   - Seed demo data: `node backend/scripts/seed-demo.js`

2. Add GitHub secrets:
   - `TEST_SUPABASE_URL` — test project URL
   - `TEST_SUPABASE_ANON_KEY` — test project anon key
   - `TEST_ADMIN_EMAIL` — `admin@brightpathdemo.school`
   - `TEST_ADMIN_PASSWORD` — password for test admin

3. Update E2E workflow: remove `continue-on-error: true` from e2e jobs

4. Test data requirements:
   - 1 admin: admin@brightpathdemo.school
   - 1 teacher: teacher@brightpathdemo.school
   - 1 parent: parent@brightpathdemo.school
   - 15 students across 3 classes
   - 1 academic year with 3 terms
   - Fee structure defined
