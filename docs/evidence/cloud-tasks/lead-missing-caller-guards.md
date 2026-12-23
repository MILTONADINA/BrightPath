# b86 cloud: Backend: four methods look up a missing caller id, and backup restore has no tenant guard of its own

> CHANGE 2026-12-22 19:20 CST (CTO): the backup part of this brief is WITHDRAWN. A job on the Mac owns `backend/src/backup/**`:
> do not read-modify or create anything under `backend/src/backup/`. Do only the academic services. Before you start, check
> what the base already refuses (commit ad0f20b679 added tenant refusals to the terms and courses services): build only what is
> still open, and never edit `backend/src/academic/courses.service.spec.ts` or `backend/src/academic/terms.service.spec.ts`
> (their hashes are pinned): new tests go in new spec files.


Base branch: chore/b85-cloud-base-20261222
Deliver by pushing ONE new branch named feature/cloud-missing-caller-guards-20261222 cut from the base branch; never push to dev, main or the base branch; open no pull request; merge nothing.

Read docs/evidence/cloud-tasks/b86-cloud-RULES.md first (on branch chore/b86-cloud-briefs-20261222).

Earlier work: sibling methods on the base already refuse first (`findAll` in the same service files); these five were left.

## What exists today (at 584e3b74ee)

- `CoursesService.create` (`backend/src/academic/courses.service.ts:20`), `ProgramsService.create` and `ProgramsService.getEnrollmentCounts` (`backend/src/academic/programs.service.ts:23,79`), `TermsService.findAll` (`backend/src/academic/terms.service.ts:29`) run `profiles.findUnique` with an undefined id when no caller id is passed. Their controllers refuse first, so nothing is exposed.
- `restoreData` in `backend/src/backup/backup-restore.service.ts:50` has no tenant guard of its own; `backend/src/common/require-tenant-id.ts` is what the controller uses.

## Spec

SPEC: docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md | existing: INV-TENANCY-001 (every tenant-scoped backend operation predicates its scope explicitly)

## Acceptance criteria

AC1. Each of the four methods, called with no caller id, refuses with the same exception class and message its sibling uses, and makes no database call. The test fails before the code.

AC2. `restoreData` called with no tenant id refuses before any delete or insert. The test fails before the code.

AC3. A caller with a valid id behaves exactly as before: every existing test of these services passes unchanged, and `programs.service.ts` stays at or under 200 lines (it is at 199: extract a helper file if you need room).

## Lane (the only files you may change)

- `backend/src/academic/courses.service.ts`
- `backend/src/academic/programs.service.ts`
- `backend/src/academic/terms.service.ts`
- `backend/src/backup/backup-restore.service.ts`
- `backend/src/academic/*missing-caller*.ts`
- `backend/src/academic/*-caller*.helper.ts`
- `backend/src/backup/*missing-tenant*.ts`
- `docs/evidence/cloud-missing-caller-guards-report.json`

New spec files only (for example `backend/src/academic/courses.service.missing-caller.spec.ts`). Do NOT edit `courses.service.spec.ts`, `terms.service.spec.ts`, `programs.service.spec.ts` or any other existing spec file: two of them are hash-pinned regression tests. No controller changes. New helper files go beside the service they serve.

## Commands

```
CI=true pnpm install --frozen-lockfile --prefer-offline
pnpm --filter backend exec jest <your new spec file, or an existing spec of these four services> --maxWorkers=2
pnpm --filter backend exec tsc --noEmit --incremental false
```

One file per command; the type check once, at the end, with `NODE_OPTIONS=--max-old-space-size=16384` if it runs out of memory.

## Must not

- No `.env` files, secrets or Docker; no `as any`, `as unknown as`, `eslint-disable`, `@ts-ignore`.
- No script, workflow, baseline, pin, generated file (`openapi.json`, `operation-catalogue.json`, `packages/**`) or inventory change.
- No operation enabled or admitted; no amend or force-push.

## Report

Commit `docs/evidence/cloud-missing-caller-guards-report.json` on your branch: verdict (DONE or PARTIAL); spec_map with criterion, clause, test, red, green, code; changed_assertions; commits; owner_must_add (anything an owner of shared files must do); not_done.

## RAG hits (repository references, filled in by hand from the code at 584e3b74ee)

- backend/src/academic/programs.service.ts:79
- backend/src/backup/backup-restore.service.ts:50
