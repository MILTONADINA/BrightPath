# E2E Test Setup Guide

## Current Status
E2E tests run with `continue-on-error` in CI. Tests require a live Supabase instance with seeded demo data to fully pass.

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
