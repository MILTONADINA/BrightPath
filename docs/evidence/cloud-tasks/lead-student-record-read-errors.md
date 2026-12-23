# b86 cloud: Student record: failed activity and transcript-header reads look empty

Base branch: chore/b85-cloud-base-20261222
Deliver by pushing ONE new branch named feature/cloud-student-record-read-errors-20261222 cut from the base branch; never push to dev, main or the base branch; open no pull request; merge nothing.

Read docs/evidence/cloud-tasks/b86-cloud-RULES.md first (on branch chore/b86-cloud-briefs-20261222).

Earlier work: none found; new work.

## What exists today (at 584e3b74ee)

- `apps/portal/src/lib/api/students/pages-extended.ts:94-102` `fetchStudentActivities` returns `[]` on failure; `:138-149` `fetchStudentTranscriptInfo` returns `null`.
- `apps/portal/src/components/students/StudentActivityLog.tsx:21,69` then says "No recent activity found."
- `apps/portal/src/components/students/StudentTranscript.tsx:53-57,99-133,146-148` shows a blank header and can export a PDF naming the learner "Student".

## Spec

SPEC: docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md | existing: INV-TRUTH-001 (a failed read is never presented as an empty result, a zero or another legitimate value)

## Acceptance criteria

AC1. Both reads reject when the request fails. One test per function; each fails before the code.

AC2. The activity log shows "Could not load. Try again." with a retry on failure, and "No recent activity found." only after a successful empty answer. The failure test fails before the code; the empty case passes before and after.

AC3. When the header read or the history read fails, the transcript shows an error with a retry and its export and print controls are disabled, so no document with a missing name or missing history can be produced. The test fails before the code.

## Lane (the only files you may change)

- `apps/portal/src/lib/api/students/pages-extended.ts`
- `apps/portal/src/components/students/StudentActivityLog.tsx`
- `apps/portal/src/components/students/StudentTranscript*.tsx`
- `apps/portal/src/tests/lib/api/students.test.ts`
- `apps/portal/src/tests/lib/students-api.test.ts`
- `apps/portal/src/tests/components/students/StudentTranscript.test.tsx`
- `apps/portal/src/tests/cloud-student-record-read-errors/**`
- `docs/evidence/cloud-student-record-read-errors-report.json`

Put new tests in `apps/portal/src/tests/cloud-student-record-read-errors/`.

Do not edit `lib/api/grades/**`.

## Commands

```
CI=true pnpm install --frozen-lockfile --prefer-offline
pnpm --filter @brightpath/portal exec vitest run src/tests/lib/api/students.test.ts --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/lib/students-api.test.ts --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/components/students/StudentTranscript.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/cloud-student-record-read-errors --no-coverage --maxWorkers=2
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

Commit `docs/evidence/cloud-student-record-read-errors-report.json` on your branch: verdict (DONE or PARTIAL); spec_map with criterion, clause, test, red, green, code; changed_assertions; commits; owner_must_add (anything an owner of shared files must do); not_done.

## RAG hits (repository references, filled in by hand from the code at 584e3b74ee)

- apps/portal/src/lib/api/students/pages-extended.ts:94
- apps/portal/src/components/students/StudentTranscript.tsx:53
