# b86 cloud: Timetable tabs have no error state: a failed read shows an empty timetable

Base branch: chore/b85-cloud-base-20261222
Deliver by pushing ONE new branch named feature/cloud-timetable-tab-errors-20261222 cut from the base branch; never push to dev, main or the base branch; open no pull request; merge nothing.

Read docs/evidence/cloud-tasks/b86-cloud-RULES.md first (on branch chore/b86-cloud-briefs-20261222).

Earlier work: none found; new work.

## What exists today (at 584e3b74ee)

- `apps/portal/src/components/timetable/ClassTimetableTab.tsx:35-36`, `TeacherTimetableTab.tsx:28` and `ManageSlotsTab.tsx:36-37` take only `data` and `isLoading` from their queries.
- `TeacherTimetableTab.tsx:35-42` turns a failed teacher list into an empty selector.

## Spec

SPEC: docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md | existing: INV-TRUTH-001 (a failed read is never presented as an empty result, a zero or another legitimate value); features/feature-41-ux-journeys.md FR-005 (loading, empty and error are distinct states)

## Acceptance criteria

AC1. Class timetable tab: a failed timetable read or class list read shows "Could not load. Try again." with a retry and no grid, empty message, print or export control. The test fails before the code.

AC2. Teacher timetable tab: the same for the timetable read and for the teacher list. The test fails before the code.

AC3. Manage slots tab: a failed slot read or class list read shows the error with a retry, not an empty table. The test fails before the code.

AC4. Each tab shows a labelled loading indicator (`role="status"` with an accessible name) while reading. The test fails before the code wherever the indicator or its name is missing today; if a tab already passes, say so in the report.

## Lane (the only files you may change)

- `apps/portal/src/components/timetable/ClassTimetable*.tsx`
- `apps/portal/src/components/timetable/TeacherTimetable*.tsx`
- `apps/portal/src/components/timetable/ManageSlots*.tsx`
- `apps/portal/src/tests/components/timetable/ClassTimetableTab.test.tsx`
- `apps/portal/src/tests/components/timetable/TeacherTimetableTab.test.tsx`
- `apps/portal/src/tests/components/timetable/ManageSlotsTab.test.tsx`
- `apps/portal/src/tests/cloud-timetable-tab-errors/**`
- `docs/evidence/cloud-timetable-tab-errors-report.json`

Put new tests in `apps/portal/src/tests/cloud-timetable-tab-errors/`.

`ClassTimetableTab.tsx` is at 300 lines: move view code into a new `ClassTimetable*.tsx` file. `components/common/RetryError.tsx` is the existing error-with-retry component: use it, do not edit it. Do not edit hooks or `lib/api/timetable/**`.

## Commands

```
CI=true pnpm install --frozen-lockfile --prefer-offline
pnpm --filter @brightpath/portal exec vitest run src/tests/components/timetable/ClassTimetableTab.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/components/timetable/TeacherTimetableTab.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/components/timetable/ManageSlotsTab.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/cloud-timetable-tab-errors --no-coverage --maxWorkers=2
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

Commit `docs/evidence/cloud-timetable-tab-errors-report.json` on your branch: verdict (DONE or PARTIAL); spec_map with criterion, clause, test, red, green, code; changed_assertions; commits; owner_must_add (anything an owner of shared files must do); not_done.

## RAG hits (repository references, filled in by hand from the code at 584e3b74ee)

- apps/portal/src/components/timetable/ClassTimetableTab.tsx:36
- apps/portal/src/components/timetable/TeacherTimetableTab.tsx:28
