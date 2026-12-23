# b86 cloud: Shared pickers: a failed read gives an empty drop-down

Base branch: chore/b85-cloud-base-20261222
Deliver by pushing ONE new branch named feature/cloud-selector-read-errors-20261222 cut from the base branch; never push to dev, main or the base branch; open no pull request; merge nothing.

Read docs/evidence/cloud-tasks/b86-cloud-RULES.md first (on branch chore/b86-cloud-briefs-20261222).

Earlier work: none found on the base or among the lanes open today; new work.

## What exists today (at 584e3b74ee)

- `apps/portal/src/components/shared/Selectors.tsx:37,74,117,164,215,260` (staff, subject, class, house, year and term pickers), `apps/portal/src/components/shared/GradeLevelSelector.tsx:20-29` and `apps/portal/src/components/parents/StudentSelector.tsx:50` ignore query errors, so an outage reads as "there is nothing to pick".

## Spec

SPEC: docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md | existing: INV-TRUTH-001 (a failed read is never presented as an empty result, a zero or another legitimate value)

## Acceptance criteria

AC1. Each of the six pickers in `Selectors.tsx` shows an announced "Could not load. Try again." with a retry when its read fails, and cannot be opened as an empty list. One test per picker; each fails before the code.

AC2. The grade level picker does the same. The test fails before the code.

AC3. The parent student picker does the same and never renders as if the parent had no children. The test fails before the code.

AC4. Each error state keeps the accessible name of its picker, so a screen reader hears which list failed. The tests fail before the code.

## Lane (the only files you may change)

- `apps/portal/src/components/shared/Selectors*.tsx`
- `apps/portal/src/components/shared/GradeLevelSelector.tsx`
- `apps/portal/src/components/parents/StudentSelector.tsx`
- `apps/portal/src/tests/components/shared/Selectors.test.tsx`
- `apps/portal/src/tests/components/shared/GradeLevelSelector.test.tsx`
- `apps/portal/src/tests/components/parents/StudentSelector.test.tsx`
- `apps/portal/src/tests/cloud-selector-read-errors/**`
- `docs/evidence/cloud-selector-read-errors-report.json`

Put new tests in `apps/portal/src/tests/cloud-selector-read-errors/`.

`Selectors.tsx` is at 290 lines: put shared error view code in a new `components/shared/Selectors*.tsx` file. Keep every exported component name and prop unchanged.

## Commands

```
CI=true pnpm install --frozen-lockfile --prefer-offline
pnpm --filter @brightpath/portal exec vitest run src/tests/components/shared/Selectors.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/components/shared/GradeLevelSelector.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/components/parents/StudentSelector.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/cloud-selector-read-errors --no-coverage --maxWorkers=2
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

Commit `docs/evidence/cloud-selector-read-errors-report.json` on your branch: verdict (DONE or PARTIAL); spec_map with criterion, clause, test, red, green, code; changed_assertions; commits; owner_must_add (anything an owner of shared files must do); not_done.

## RAG hits (repository references, filled in by hand from the code at 584e3b74ee)

- apps/portal/src/components/shared/Selectors.tsx:37
- apps/portal/src/components/shared/GradeLevelSelector.tsx:20
