# b86 cloud: Portal tertiary registration, grading and transcript calls that no backend route serves

HELD, DO NOT LAUNCH: a Mac lane has changed files in this lane today (portal bindings 1 and wiring wave E). Re-check against its branch once it has joined the batch.

Base branch: chore/b85-cloud-base-20261222
Deliver by pushing ONE new branch named feature/cloud-tertiary-unpublished-20261222 cut from the base branch; never push to dev, main or the base branch; open no pull request; merge nothing.

Read docs/evidence/cloud-tasks/b86-cloud-RULES.md first (on branch chore/b86-cloud-briefs-20261222).

Earlier work: the course registration screen already refuses self-registration with a "Coming soon" note; the wrappers and hooks behind it remain.

## What exists today (at 584e3b74ee)

- `apps/portal/src/lib/api/tertiary.ts:200` posts to `/university/course-registrations`, `:227` patches `/university/course-registrations/{id}/grade`, `:241` reads `/university/transcripts/{enrollmentId}`. None is published (only the registrations GET is). The transcript read turns failure into an empty transcript.
- Hooks: `apps/portal/src/hooks/queries/useTertiaryTVET.ts:26` (`useTranscript`), `:49` (`useRegisterForCourse`), `:64` (`useUpdateCourseGrade`); `apps/portal/src/hooks/useCourseCredits.ts:55` (`useEnrollInCourse`). No screen uses any of the four.
- `apps/portal/src/pages/tertiary/CourseRegistration.tsx:239-244` says the function is "being finalised".

## Spec

SPEC: features/feature-41-ux-journeys.md | existing: FR-009, FR-010 (only admitted, published operations are offered; unadmitted prototype screens stay unavailable), FR-006 (distinct unavailable state)

## Acceptance criteria

AC1. A new test `apps/portal/src/tests/cloud-tertiary-unpublished/published-operations.test.ts` calls every exported request function of `lib/api/tertiary.ts` with the API client mocked, records each method and path, and asserts that each one is published in `backend/openapi.json` (drop the `/api/v1` prefix; a `{param}` segment matches one segment). It also fails when a module exports a request function the test does not call. The test fails before the code.

AC2. The three unpublished functions and the four unused hooks are removed; a test asserts neither hooks module exports them. The test fails before the code.

AC3. The register dialog shows "This is not available in your school's release." (no "Coming soon" promise), and its Register control stays disabled with no request on any interaction. The test fails before the code.

## Lane (the only files you may change)

- `apps/portal/src/lib/api/tertiary.ts`
- `apps/portal/src/hooks/queries/useTertiaryTVET.ts`
- `apps/portal/src/hooks/useCourseCredits.ts`
- `apps/portal/src/pages/tertiary/CourseRegistration.tsx`
- `apps/portal/src/tests/hooks/useCourseCredits.test.ts`
- `apps/portal/src/tests/hooks/queries/useTertiaryTVET.test.ts`
- `apps/portal/src/tests/lib/api/tertiary.test.ts`
- `apps/portal/src/tests/pages/tertiary/CourseRegistration.test.tsx`
- `apps/portal/src/tests/cloud-tertiary-unpublished/**`
- `docs/evidence/cloud-tertiary-unpublished-report.json`

Put new tests in `apps/portal/src/tests/cloud-tertiary-unpublished/`.

`lib/pdf/pdf-generator` has its own `generateTranscript`: it is a different function, leave it. `pages/academic/**` imports other exports of `useCourseCredits.ts`: keep every other export and its signature. Do not edit `lib/api/grades/**`.

## Commands

```
CI=true pnpm install --frozen-lockfile --prefer-offline
pnpm --filter @brightpath/portal exec vitest run src/tests/lib/api/tertiary.test.ts --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/hooks/useCourseCredits.test.ts --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/hooks/queries/useTertiaryTVET.test.ts --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/pages/tertiary/CourseRegistration.test.tsx --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/cloud-tertiary-unpublished --no-coverage --maxWorkers=2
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

Commit `docs/evidence/cloud-tertiary-unpublished-report.json` on your branch: verdict (DONE or PARTIAL); spec_map with criterion, clause, test, red, green, code; changed_assertions; commits; owner_must_add (anything an owner of shared files must do); not_done.

## RAG hits (repository references, filled in by hand from the code at 584e3b74ee)

- apps/portal/src/lib/api/tertiary.ts:200
- apps/portal/src/pages/tertiary/CourseRegistration.tsx:239
