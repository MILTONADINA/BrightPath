# b86 cloud: Contract overrides, stream combinations, asset form and principal transfer hide failed reads

Base branch: chore/b85-cloud-base-20261222
Deliver by pushing ONE new branch named feature/cloud-admin-form-read-errors-20261222 cut from the base branch; never push to dev, main or the base branch; open no pull request; merge nothing.

Read docs/evidence/cloud-tasks/b86-cloud-RULES.md first (on branch chore/b86-cloud-briefs-20261222).

Earlier work: none found on the base or among the lanes open today; new work.

## What exists today (at 584e3b74ee)

- `apps/portal/src/pages/settings/ContractOverrides.tsx:30-31`, `apps/portal/src/pages/secondary/FormStreamingCombinationsTab.tsx:19` and `apps/portal/src/components/admin/assets/AssetForm.tsx:29` take only `data`.
- `apps/portal/src/lib/api/tenant/transfer-requests.ts:16-33` `fetchCurrentTransferRequest` returns `null` on any failure; `apps/portal/src/components/settings/PrincipalTransferSection.tsx:27` then behaves as if no request were open.

## Spec

SPEC: docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md | existing: INV-TRUTH-001 (a failed read is never presented as an empty result, a zero or another legitimate value)

## Acceptance criteria

AC1. Contract overrides: a failed tenant or override read shows "Could not load. Try again." with a retry, and no add or save control is offered. The test fails before the code.

AC2. Stream combinations and the asset form: a failed subject or category read shows the error with a retry and blocks submit. One test each; each fails before the code.

AC3. `fetchCurrentTransferRequest` rejects when the request fails, and returns `null` only for a successful empty list. The rejection test fails before the code.

AC4. The principal transfer section shows the error with a retry and offers no new request while the current state is unknown. The test fails before the code.

## Lane (the only files you may change)

- `apps/portal/src/pages/settings/ContractOverrides*.tsx`
- `apps/portal/src/pages/secondary/FormStreamingCombinationsTab.tsx`
- `apps/portal/src/components/admin/assets/AssetForm*.tsx`
- `apps/portal/src/components/settings/PrincipalTransferSection.tsx`
- `apps/portal/src/lib/api/tenant/transfer-requests.ts`
- `apps/portal/src/hooks/usePrincipalTransfer.ts`
- `apps/portal/src/tests/pages/settings/ContractOverrides.test.tsx`
- `apps/portal/src/tests/pages/secondary/FormStreamingCombinationsTab.test.tsx`
- `apps/portal/src/tests/pages/secondary/FormStreaming.test.tsx`
- `apps/portal/src/tests/components/admin/assets/AssetForm.test.tsx`
- `apps/portal/src/tests/components/settings/PrincipalTransferSection.test.tsx`
- `apps/portal/src/tests/cloud-admin-form-read-errors/**`
- `docs/evidence/cloud-admin-form-read-errors-report.json`

Put new tests in `apps/portal/src/tests/cloud-admin-form-read-errors/`.

`components/common/RetryError.tsx` is the existing error-with-retry component: use it, do not edit it. `AssetForm.tsx` is at 295 lines: move view code to a new `components/admin/assets/AssetForm*.tsx` file.

## Commands

```
CI=true pnpm install --frozen-lockfile --prefer-offline
pnpm --filter @brightpath/portal exec vitest run src/tests/pages/settings/ContractOverrides.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/pages/secondary/FormStreamingCombinationsTab.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/pages/secondary/FormStreaming.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/components/admin/assets/AssetForm.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/components/settings/PrincipalTransferSection.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/cloud-admin-form-read-errors --no-coverage --maxWorkers=2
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

Commit `docs/evidence/cloud-admin-form-read-errors-report.json` on your branch: verdict (DONE or PARTIAL); spec_map with criterion, clause, test, red, green, code; changed_assertions; commits; owner_must_add (anything an owner of shared files must do); not_done.

## RAG hits (repository references, filled in by hand from the code at 584e3b74ee)

- apps/portal/src/lib/api/tenant/transfer-requests.ts:16
- apps/portal/src/components/settings/PrincipalTransferSection.tsx:27
