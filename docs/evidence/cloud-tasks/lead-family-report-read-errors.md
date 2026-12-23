# b86 cloud: Parent, fee and report cards show "no records" when the read failed

Base branch: chore/b85-cloud-base-20261222
Deliver by pushing ONE new branch named feature/cloud-family-report-read-errors-20261222 cut from the base branch; never push to dev, main or the base branch; open no pull request; merge nothing.

Read docs/evidence/cloud-tasks/b86-cloud-RULES.md first (on branch chore/b86-cloud-briefs-20261222).

Earlier work: none found; new work.

## What exists today (at 584e3b74ee)

- `apps/portal/src/components/parents/StudentProgress.tsx:29-33,207` and `StudentGradesCard.tsx:25-27,66` ignore query errors and print "No recent assessments found" or "No grades recorded yet".
- `apps/portal/src/components/fees/StudentFeesView.tsx:25-43,127` does the same for the learner, invoices and payments ("No invoices found").
- `apps/portal/src/components/reports/GradeScaleSnapshot.tsx:23-44` catches every failure of GET `/grading/scale` and shows an empty scale.

## Spec

SPEC: docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md | existing: INV-TRUTH-001 (a failed read is never presented as an empty result, a zero or another legitimate value)

## Acceptance criteria

AC1. Each of the two parent cards shows "Could not load. Try again." with a retry when any of its reads fails, with no zero, average or "no records" line. The tests fail before the code.

AC2. The fees view does the same for each of its three reads; a failed invoice read never shows "No invoices found" or a zero balance. The tests fail before the code.

AC3. The grade scale card shows the error with a retry on failure, and its empty wording only after a successful empty answer. The failure test fails before the code; the empty case passes before and after.

## Lane (the only files you may change)

- `apps/portal/src/components/parents/StudentProgress*.tsx`
- `apps/portal/src/components/parents/StudentGradesCard.tsx`
- `apps/portal/src/components/fees/StudentFeesView*.tsx`
- `apps/portal/src/components/reports/GradeScaleSnapshot.tsx`
- `apps/portal/src/tests/components/parents/StudentProgress.test.tsx`
- `apps/portal/src/tests/components/parents/StudentGradesCard.test.tsx`
- `apps/portal/src/tests/components/fees/StudentFeesView.test.tsx`
- `apps/portal/src/tests/components/reports/GradeScaleSnapshot.test.tsx`
- `apps/portal/src/tests/cloud-family-report-read-errors/**`
- `docs/evidence/cloud-family-report-read-errors-report.json`

Put new tests in `apps/portal/src/tests/cloud-family-report-read-errors/`.

Screens only: do not edit anything under `lib/api/` or `hooks/`. `components/common/RetryError.tsx` is the existing error-with-retry component.

## Commands

```
CI=true pnpm install --frozen-lockfile --prefer-offline
pnpm --filter @brightpath/portal exec vitest run src/tests/components/parents/StudentProgress.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/components/parents/StudentGradesCard.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/components/fees/StudentFeesView.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/components/reports/GradeScaleSnapshot.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/cloud-family-report-read-errors --no-coverage --maxWorkers=2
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

Commit `docs/evidence/cloud-family-report-read-errors-report.json` on your branch: verdict (DONE or PARTIAL); spec_map with criterion, clause, test, red, green, code; changed_assertions; commits; owner_must_add (anything an owner of shared files must do); not_done.

## RAG hits (repository references, filled in by hand from the code at 584e3b74ee)

- apps/portal/src/components/fees/StudentFeesView.tsx:127
- apps/portal/src/components/reports/GradeScaleSnapshot.tsx:39
