# b86 cloud: Role reference, usage history and notification centre show nothing when the read fails

Base branch: chore/b85-cloud-base-20261222
Deliver by pushing ONE new branch named feature/cloud-roles-usage-notification-errors-20261222 cut from the base branch; never push to dev, main or the base branch; open no pull request; merge nothing.

Read docs/evidence/cloud-tasks/b86-cloud-RULES.md first (on branch chore/b86-cloud-briefs-20261222).

Earlier work: none found on the base or among the lanes open today; new work.

## What exists today (at 584e3b74ee)

- `apps/portal/src/components/roles/RolePermissionsReference.tsx:19-25`, `apps/portal/src/components/owner/usage/UsageHistoryChart.tsx:10-20` and `apps/portal/src/components/notifications/NotificationCenter.tsx:40-41` take no error from their queries.

## Spec

SPEC: docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md | existing: INV-TRUTH-001 (a failed read is never presented as an empty result, a zero or another legitimate value)

## Acceptance criteria

AC1. Role reference: a failed read shows "Could not load. Try again." with a retry, not an empty table. The test fails before the code.

AC2. Usage history chart: a failed read shows the error with a retry, with no flat or empty chart. The test fails before the code.

AC3. Notification centre: a failed list read shows the error with a retry and no "mark all read" control; a failed unread-count read shows no number rather than zero. The tests fail before the code.

## Lane (the only files you may change)

- `apps/portal/src/components/roles/RolePermissionsReference.tsx`
- `apps/portal/src/components/owner/usage/UsageHistoryChart.tsx`
- `apps/portal/src/components/notifications/NotificationCenter*.tsx`
- `apps/portal/src/tests/components/roles/RolePermissionsReference.test.tsx`
- `apps/portal/src/tests/components/owner/usage/UsageHistoryChart.test.tsx`
- `apps/portal/src/tests/cloud-roles-usage-notification-errors/**`
- `docs/evidence/cloud-roles-usage-notification-errors-report.json`

Put new tests in `apps/portal/src/tests/cloud-roles-usage-notification-errors/`.

`components/common/RetryError.tsx` is the existing error-with-retry component: use it, do not edit it. If a query in one of these components already swallows the failure inside its `queryFn`, fix that too. Do not edit `lib/api/notifications.ts` or `hooks/useNotifications.ts`.

## Commands

```
CI=true pnpm install --frozen-lockfile --prefer-offline
pnpm --filter @brightpath/portal exec vitest run src/tests/components/roles/RolePermissionsReference.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/components/owner/usage/UsageHistoryChart.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/cloud-roles-usage-notification-errors --no-coverage --maxWorkers=2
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

Commit `docs/evidence/cloud-roles-usage-notification-errors-report.json` on your branch: verdict (DONE or PARTIAL); spec_map with criterion, clause, test, red, green, code; changed_assertions; commits; owner_must_add (anything an owner of shared files must do); not_done.

## RAG hits (repository references, filled in by hand from the code at 584e3b74ee)

- apps/portal/src/components/roles/RolePermissionsReference.tsx:19
- apps/portal/src/components/notifications/NotificationCenter.tsx:40
