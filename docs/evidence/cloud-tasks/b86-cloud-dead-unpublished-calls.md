# b86 cloud: Remove two unused portal calls to unpublished routes (storage list, teacher forum activity)

HELD, DO NOT LAUNCH: a Mac lane has changed files in this lane today (portal bindings 2 and wiring wave E). Re-check against its branch once it has joined the batch.

Base branch: chore/b85-cloud-base-20261222
Deliver by pushing ONE new branch named feature/cloud-dead-unpublished-calls-20261222 cut from the base branch; never push to dev, main or the base branch; open no pull request; merge nothing.

Read docs/evidence/cloud-tasks/b86-cloud-RULES.md first (on branch chore/b86-cloud-briefs-20261222).

Earlier work: none found; new work.

## What exists today (at 584e3b74ee)

- `apps/portal/src/lib/api/storage.ts:49-60` `listFiles` reads GET `/storage/list`; only `upload`, `download` and `signed-url` are published under `/storage`. No consumer.
- `apps/portal/src/lib/api/teacher/classes-and-materials.ts:158-165` `fetchLMSForumActivity` reads GET `/teacher/lms/forum/recent` (not published) and turns failure into `[]`.
- `apps/portal/src/hooks/useTeacher/classes-pages.ts:93` `useLMSForumActivity` wraps it; `apps/portal/src/hooks/useTeacher/index.ts:46` re-exports it; no screen uses it.

## Spec

SPEC: features/feature-41-ux-journeys.md | existing: FR-009, FR-010 (only admitted, published operations are offered; unadmitted prototype screens stay unavailable), FR-006 (distinct unavailable state)

## Acceptance criteria

AC1. A new test `apps/portal/src/tests/cloud-dead-unpublished-calls/published-operations.test.ts` calls every exported request function of `lib/api/storage.ts` and `lib/api/teacher/classes-and-materials.ts` with the API client mocked, records each method and path, and asserts that each one is published in `backend/openapi.json` (drop the `/api/v1` prefix; a `{param}` segment matches one segment). It also fails when a module exports a request function the test does not call. The test fails before the code.

AC2. `useLMSForumActivity` is no longer exported by the teacher hooks index. The test that asserts this fails before the code.

## Lane (the only files you may change)

- `apps/portal/src/lib/api/storage.ts`
- `apps/portal/src/lib/api/teacher/**`
- `apps/portal/src/hooks/useTeacher/**`
- `apps/portal/src/tests/lib/api/storage.test.ts`
- `apps/portal/src/tests/lib/api/teacher.test.ts`
- `apps/portal/src/tests/hooks/useTeacher.test.ts`
- `apps/portal/src/tests/hooks/useTeacher-mutations.test.ts`
- `apps/portal/src/tests/cloud-dead-unpublished-calls/**`
- `docs/evidence/cloud-dead-unpublished-calls-report.json`

Put new tests in `apps/portal/src/tests/cloud-dead-unpublished-calls/`.

`pages/teacher/**` is not in your lane: keep every other export of the hooks index unchanged.

## Commands

```
CI=true pnpm install --frozen-lockfile --prefer-offline
pnpm --filter @brightpath/portal exec vitest run src/tests/lib/api/storage.test.ts --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/lib/api/teacher.test.ts --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/hooks/useTeacher.test.ts --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/hooks/useTeacher-mutations.test.ts --no-coverage --maxWorkers=2
pnpm --filter @brightpath/portal exec vitest run src/tests/cloud-dead-unpublished-calls --no-coverage --maxWorkers=2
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

Commit `docs/evidence/cloud-dead-unpublished-calls-report.json` on your branch: verdict (DONE or PARTIAL); spec_map with criterion, clause, test, red, green, code; changed_assertions; commits; owner_must_add (anything an owner of shared files must do); not_done.

## RAG hits (repository references, filled in by hand from the code at 584e3b74ee)

- apps/portal/src/lib/api/storage.ts:49
- apps/portal/src/lib/api/teacher/classes-and-materials.ts:158
