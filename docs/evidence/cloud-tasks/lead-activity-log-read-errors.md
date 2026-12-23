# b86 cloud: Audit log, platform activity feed and subscription plans: failed reads look empty

Base branch: chore/b85-cloud-base-20261222
Deliver by pushing ONE new branch named feature/cloud-activity-log-read-errors-20261222 cut from the base branch; never push to dev, main or the base branch; open no pull request; merge nothing.

Read docs/evidence/cloud-tasks/b86-cloud-RULES.md first (on branch chore/b86-cloud-briefs-20261222).

Earlier work: none found; new work.

## What exists today (at 584e3b74ee)

- `apps/portal/src/components/settings/AuditLogViewer.tsx:30-41,147` shows "No audit logs found" when the read fails.
- `apps/portal/src/components/owner/PlatformActivityFeed.tsx:25-40,98` shows "No recent activity".
- `apps/portal/src/pages/VendorSubscriptionManagement.tsx:82-168` shows "No subscription plans yet. Create your first plan!" or "No add-ons yet" from `apps/portal/src/hooks/useVendorSubscriptions.ts:43`, which drops the query error.

## Spec

SPEC: docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md | existing: INV-TRUTH-001 (a failed read is never presented as an empty result, a zero or another legitimate value)

## Acceptance criteria

AC1. The audit log viewer shows "Could not load. Try again." with a retry on a failed read, with no "no logs" line and no export of an empty file. The test fails before the code.

AC2. The activity feed does the same. The test fails before the code.

AC3. The vendor subscription page shows the error with a retry for a failed plans read and for a failed add-ons read, and never invites creating a "first" item then. The tests fail before the code.

## Lane (the only files you may change)

- `apps/portal/src/components/settings/AuditLogViewer.tsx`
- `apps/portal/src/components/owner/PlatformActivityFeed.tsx`
- `apps/portal/src/pages/VendorSubscriptionManagement.tsx`
- `apps/portal/src/hooks/useVendorSubscriptions.ts`
- `apps/portal/src/tests/components/settings/AuditLogViewer.test.tsx`
- `apps/portal/src/tests/components/owner/PlatformActivityFeed.test.tsx`
- `apps/portal/src/tests/cloud-activity-log-read-errors/**`
- `docs/evidence/cloud-activity-log-read-errors-report.json`

Put new tests in `apps/portal/src/tests/cloud-activity-log-read-errors/`.

`hooks/usePlatform.ts` is shared and not in your lane: read the error it already returns.

## Commands

```
CI=true pnpm install --frozen-lockfile --prefer-offline
pnpm --filter @brightpath/portal exec vitest run src/tests/components/settings/AuditLogViewer.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/components/owner/PlatformActivityFeed.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/cloud-activity-log-read-errors --no-coverage --maxWorkers=2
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

Commit `docs/evidence/cloud-activity-log-read-errors-report.json` on your branch: verdict (DONE or PARTIAL); spec_map with criterion, clause, test, red, green, code; changed_assertions; commits; owner_must_add (anything an owner of shared files must do); not_done.

## RAG hits (repository references, filled in by hand from the code at 584e3b74ee)

- apps/portal/src/components/settings/AuditLogViewer.tsx:147
- apps/portal/src/pages/VendorSubscriptionManagement.tsx:128
