# b86 cloud: Portal risk analytics: stop calling unpublished routes and showing zeros on failure

HELD, DO NOT LAUNCH: a Mac lane has changed files in this lane today (portal bindings 1 and wiring wave E). Re-check against its branch once it has joined the batch.

Base branch: chore/b85-cloud-base-20261222
Deliver by pushing ONE new branch named feature/cloud-risk-analytics-20261222 cut from the base branch; never push to dev, main or the base branch; open no pull request; merge nothing.

Read docs/evidence/cloud-tasks/b86-cloud-RULES.md first (on branch chore/b86-cloud-briefs-20261222).

Earlier work: none found: the risk-score routes have no backend controller on the base; this is new work.

## What exists today (at 584e3b74ee)

- `apps/portal/src/lib/api/analytics/risk-and-advanced.ts:74` calls GET `/analytics/risk/scores` and `:85` GET `/analytics/risk/scores/{studentId}`; `:200` calls GET `/analytics/risk/dashboard-stats`. None is published; `backend/src/analytics/analytics-risk.controller.ts:51,75,94` offers only `alerts`, `calculate/:studentId` and `calculate-bulk`.
- All three hide the failure: an empty list, `null`, or a zeroed statistics object (`:200-211`). `fetchAttendancePatterns` (`:179-189`) turns any failure into `null`.
- Their only consumers are `apps/portal/src/hooks/usePredictiveAnalytics.ts` and `apps/portal/src/hooks/useRiskAnalytics.ts`; no screen imports `useRiskAnalytics`. `apps/portal/src/pages/analytics/PredictiveAnalytics.tsx:22` uses only `useRiskAlerts`.

## Spec

SPEC: features/feature-41-ux-journeys.md | existing: FR-009, FR-010 (only admitted, published operations are offered; unadmitted prototype screens stay unavailable), FR-006 (distinct unavailable state); and INV-TRUTH-001 in docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md

## Acceptance criteria

AC1. A new test `apps/portal/src/tests/cloud-risk-analytics/published-operations.test.ts` calls every exported request function of `lib/api/analytics/risk-and-advanced.ts` with the API client mocked, records each method and path, and asserts that each one is published in `backend/openapi.json` (drop the `/api/v1` prefix; a `{param}` segment matches one segment). It also fails when a module exports a request function the test does not call. The test fails before the code.

AC2. The three unpublished functions and the hooks that only serve them are removed. A test asserts the hooks module exports no score or dashboard-statistics query. The test fails before the code.

AC3. `fetchAttendancePatterns` rejects when the request fails, and still returns the pattern on success. The rejection test fails before the code.

## Lane (the only files you may change)

- `apps/portal/src/lib/api/analytics/risk-and-advanced.ts`
- `apps/portal/src/hooks/usePredictiveAnalytics.ts`
- `apps/portal/src/hooks/useRiskAnalytics.ts`
- `apps/portal/src/hooks/useAdvancedAnalytics.ts`
- `apps/portal/src/tests/hooks/useRiskAnalytics.test.ts`
- `apps/portal/src/tests/lib/analytics-api.test.ts`
- `apps/portal/src/tests/cloud-risk-analytics/**`
- `docs/evidence/cloud-risk-analytics-report.json`

Put new tests in `apps/portal/src/tests/cloud-risk-analytics/`.

A screen that would need a removed hook is not in your lane: if the type check shows one, stop and report it.

## Commands

```
CI=true pnpm install --frozen-lockfile --prefer-offline
pnpm --filter @brightpath/portal exec vitest run src/tests/hooks/useRiskAnalytics.test.ts --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/lib/analytics-api.test.ts --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/cloud-risk-analytics --no-coverage --maxWorkers=2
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

Commit `docs/evidence/cloud-risk-analytics-report.json` on your branch: verdict (DONE or PARTIAL); spec_map with criterion, clause, test, red, green, code; changed_assertions; commits; owner_must_add (anything an owner of shared files must do); not_done.

## RAG hits (repository references, filled in by hand from the code at 584e3b74ee)

- apps/portal/src/lib/api/analytics/risk-and-advanced.ts:200
- backend/src/analytics/analytics-risk.controller.ts:46
