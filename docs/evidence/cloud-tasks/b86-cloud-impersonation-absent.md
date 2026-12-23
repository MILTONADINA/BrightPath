# b86 cloud: Portal impersonation audit and login-attempt calls: the routes are not in the release

HELD, DO NOT LAUNCH: a Mac lane has changed files in this lane today (portal bindings 1 and wiring wave E). Re-check against its branch once it has joined the batch.

Base branch: chore/b85-cloud-base-20261222
Deliver by pushing ONE new branch named feature/cloud-impersonation-absent-20261222 cut from the base branch; never push to dev, main or the base branch; open no pull request; merge nothing.

Read docs/evidence/cloud-tasks/b86-cloud-RULES.md first (on branch chore/b86-cloud-briefs-20261222).

Earlier work: the portal auth module already treats impersonation as absent (`apps/portal/src/lib/auth/impersonation.ts:1-14`); the audit screens and API wrappers were not brought into line.

## What exists today (at 584e3b74ee)

- `apps/portal/src/lib/api/sessions/extended.ts:55-105` calls GET `/auth/impersonation/logs`, GET `/auth/impersonation/stats`, POST `.../end` and POST `.../log-action`. None is published: the controller is deliberately not registered (`backend/src/auth/auth.module.ts:126`).
- `apps/portal/src/pages/admin/ImpersonationAudit.tsx:37-38` and `apps/portal/src/pages/security/ImpersonationAuditDashboard.tsx` run those reads through `apps/portal/src/hooks/useImpersonationAudit.ts`, so they can only fail.
- `apps/portal/src/lib/api/sessions/mfa-and-devices.ts:163-170` `logLoginAttempt` posts to `/security/login-attempts`, which is not published, and has no consumer.

## Spec

SPEC: features/feature-41-ux-journeys.md | existing: FR-009, FR-010 (only admitted, published operations are offered; unadmitted prototype screens stay unavailable), FR-006 (distinct unavailable state); features/feature-05-auth-ceremonies.md O-05-2 (impersonation is absent in release 1)

## Acceptance criteria

AC1. A new test `apps/portal/src/tests/cloud-impersonation-absent/published-operations.test.ts` calls every exported request function of `lib/api/sessions/extended.ts` and `lib/api/sessions/mfa-and-devices.ts` with the API client mocked, records each method and path, and asserts that each one is published in `backend/openapi.json` (drop the `/api/v1` prefix; a `{param}` segment matches one segment). It also fails when a module exports a request function the test does not call. The test fails before the code.

AC2. Both audit pages render a heading and "This is not available in your school's release." and make no request. The test fails before the code.

AC3. Neither page shows a count, a table, an empty "no sessions" line or an end-session control. The test fails before the code.

AC4. The four impersonation functions, `useImpersonationAudit.ts` and `logLoginAttempt` are removed with their re-exports. A test asserts the sessions index exports none of them. The test fails before the code.

## Lane (the only files you may change)

- `apps/portal/src/lib/api/sessions/**`
- `apps/portal/src/hooks/useImpersonationAudit.ts`
- `apps/portal/src/pages/admin/ImpersonationAudit.tsx`
- `apps/portal/src/pages/security/ImpersonationAuditDashboard.tsx`
- `apps/portal/src/tests/hooks/useImpersonationAudit.test.ts`
- `apps/portal/src/tests/lib/api/sessions.test.ts`
- `apps/portal/src/tests/w002/ImpersonationAudit.w002.test.tsx`
- `apps/portal/src/tests/pages/security/ImpersonationAuditDashboard.test.tsx`
- `apps/portal/src/tests/pages/admin/ImpersonationAudit.test.tsx`
- `apps/portal/src/tests/cloud-impersonation-absent/**`
- `docs/evidence/cloud-impersonation-absent-report.json`

Put new tests in `apps/portal/src/tests/cloud-impersonation-absent/`.

Do not edit `lib/auth/**`, the route files or navigation. The other functions in the sessions folder that the sweep test calls must keep passing unchanged.

## Commands

```
CI=true pnpm install --frozen-lockfile --prefer-offline
pnpm --filter @brightpath/portal exec vitest run src/tests/lib/api/sessions.test.ts --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/pages/admin/ImpersonationAudit.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/pages/security/ImpersonationAuditDashboard.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/w002/ImpersonationAudit.w002.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/cloud-impersonation-absent --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal typecheck
```

Run one at a time; the type check once, at the end. If another existing test covers a file you changed, run it too.

## Must not

- No secrets, no `.env` files, no Docker.
- No pin, baseline, generated file, script, workflow or inventory change.
- No cast or suppression (`as any`, `as unknown as`, `eslint-disable`, `@ts-ignore`, `skip`, `only`).
- No enabling or admitting of any operation; no backend change.
- MUI only; every portal file under 300 lines.

## Report

Commit `docs/evidence/cloud-impersonation-absent-report.json` on your branch: verdict (DONE or PARTIAL); spec_map with criterion, clause, test, red, green, code; changed_assertions; commits; owner_must_add (anything an owner of shared files must do); not_done.

## RAG hits (repository references, filled in by hand from the code at 584e3b74ee)

- apps/portal/src/lib/api/sessions/extended.ts:68
- backend/src/auth/auth.module.ts:126
- features/feature-05-auth-ceremonies.md:414
