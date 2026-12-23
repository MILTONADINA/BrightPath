# b86 cloud: Profile lookups: failed reads become "no head of department", "no organisation" and "no user"

Base branch: chore/b85-cloud-base-20261222
Deliver by pushing ONE new branch named feature/cloud-profile-lookup-read-errors-20261222 cut from the base branch; never push to dev, main or the base branch; open no pull request; merge nothing.

Read docs/evidence/cloud-tasks/b86-cloud-RULES.md first (on branch chore/b86-cloud-briefs-20261222).

Earlier work: none found; new work.

## What exists today (at 584e3b74ee)

- `apps/portal/src/lib/api/profile.ts:100-107` `fetchProfileById` and `:112-119` `fetchMyOrganizationId` return `null` on any failure; `apps/portal/src/lib/api/consent.ts:30-37` `getCurrentUserForConsent` does the same.
- `apps/portal/src/components/staff/AssignHODDialog.tsx:66-70` silently omits the current head.
- `apps/portal/src/pages/transport/TransportManagement.tsx:44-56` falls back to using the tenant id as the organisation id when the lookup fails, and creates a route under it.
- `apps/portal/src/components/privacy/ConsentManager.tsx:38-43` reports "no user" for an outage.

## Spec

SPEC: docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md | existing: INV-TRUTH-001 (a failed read is never presented as an empty result, a zero or another legitimate value)

## Acceptance criteria

AC1. The three reads reject when the request fails; `null` means the server answered with nothing (for `fetchProfileById`, a 404 for that id stays `null`). One test per function; each fails before the code.

AC2. The assign-head dialog shows that the current head could not be loaded, with a retry. The test fails before the code.

AC3. Adding a transport route when the organisation lookup fails creates nothing, keeps the typed form values and shows the error. The test fails before the code.

AC4. The consent screen shows its existing load-error state, not the "no user" state, when the profile read fails. The test fails before the code.

## Lane (the only files you may change)

- `apps/portal/src/lib/api/profile.ts`
- `apps/portal/src/lib/api/consent.ts`
- `apps/portal/src/components/staff/AssignHODDialog.tsx`
- `apps/portal/src/pages/transport/TransportManagement.tsx`
- `apps/portal/src/components/privacy/ConsentManager.tsx`
- `apps/portal/src/tests/lib/api/profile.test.ts`
- `apps/portal/src/tests/lib/api/consent.test.ts`
- `apps/portal/src/tests/cloud-profile-lookup-read-errors/**`
- `docs/evidence/cloud-profile-lookup-read-errors-report.json`

Put new tests in `apps/portal/src/tests/cloud-profile-lookup-read-errors/`.

## Commands

```
CI=true pnpm install --frozen-lockfile --prefer-offline
pnpm --filter @brightpath/portal exec vitest run src/tests/lib/api/profile.test.ts --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/lib/api/consent.test.ts --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/cloud-profile-lookup-read-errors --no-coverage --maxWorkers=2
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

Commit `docs/evidence/cloud-profile-lookup-read-errors-report.json` on your branch: verdict (DONE or PARTIAL); spec_map with criterion, clause, test, red, green, code; changed_assertions; commits; owner_must_add (anything an owner of shared files must do); not_done.

## RAG hits (repository references, filled in by hand from the code at 584e3b74ee)

- apps/portal/src/lib/api/profile.ts:100
- apps/portal/src/pages/transport/TransportManagement.tsx:48
