# b86 cloud: Institution management: an outage says "You must be part of an organization"

Base branch: chore/b85-cloud-base-20261222
Deliver by pushing ONE new branch named feature/cloud-organization-lookup-error-20261222 cut from the base branch; never push to dev, main or the base branch; open no pull request; merge nothing.

Read docs/evidence/cloud-tasks/b86-cloud-RULES.md first (on branch chore/b86-cloud-briefs-20261222).

Earlier work: the page already handles a failed organisation read (INV-TRUTH-001 comment at `apps/portal/src/pages/InstitutionManagement.tsx:76`), but the wrapper never lets it fail.

## What exists today (at 584e3b74ee)

- `apps/portal/src/lib/api/financial/subscription-management.ts:170-181` `fetchUserOrganization` returns `null` on any failure.
- `apps/portal/src/hooks/useSubscriptionManagement.ts:279-288` queries it; `apps/portal/src/pages/InstitutionManagement.tsx:33,87` then renders "You must be part of an organization to manage institutions."

## Spec

SPEC: docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md | existing: INV-TRUTH-001 (a failed read is never presented as an empty result, a zero or another legitimate value)

## Acceptance criteria

AC1. `fetchUserOrganization` rejects when the request fails, and returns `null` only when the server answered that there is none (check the backend handler for how it says so). The rejection test fails before the code.

AC2. On a failed read the page shows its error state with a working retry and not the membership sentence; on a successful "none" answer it still shows the sentence. The failure test fails before the code; the "none" case passes before and after.

## Lane (the only files you may change)

- `apps/portal/src/lib/api/financial/subscription-management.ts`
- `apps/portal/src/hooks/useSubscriptionManagement.ts`
- `apps/portal/src/pages/InstitutionManagement.tsx`
- `apps/portal/src/tests/lib/api/financial-extended.test.ts`
- `apps/portal/src/tests/cloud-organization-lookup-error/**`
- `docs/evidence/cloud-organization-lookup-error-report.json`

Put new tests in `apps/portal/src/tests/cloud-organization-lookup-error/`.

`useSubscriptionManagement.ts` is at 290 lines: do not grow it past 299.

## Commands

```
CI=true pnpm install --frozen-lockfile --prefer-offline
pnpm --filter @brightpath/portal exec vitest run src/tests/lib/api/financial-extended.test.ts --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/cloud-organization-lookup-error --no-coverage --maxWorkers=2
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

Commit `docs/evidence/cloud-organization-lookup-error-report.json` on your branch: verdict (DONE or PARTIAL); spec_map with criterion, clause, test, red, green, code; changed_assertions; commits; owner_must_add (anything an owner of shared files must do); not_done.

## RAG hits (repository references, filled in by hand from the code at 584e3b74ee)

- apps/portal/src/lib/api/financial/subscription-management.ts:170
- apps/portal/src/pages/InstitutionManagement.tsx:87
