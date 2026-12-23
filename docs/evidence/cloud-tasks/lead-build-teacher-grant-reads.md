# b86 cloud build: a grant-only teacher reads their own classes

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev`, NOT the base the rules file names. `git rev-parse HEAD` must print `42b87d950b63996f3e555e53801a1246eb385067`; otherwise stop and
> report. Deliver ONE new branch `feature/cloud-teacher-grant-reads-20261222` cut from that head; push only that branch; open no pull request; merge
> nothing. Commit `docs/evidence/cloud-teacher-grant-reads-report.json` on it. Nothing is admitted, enabled or activated.

## The defect

On staging, a teacher who holds only a grant (no `user_roles` label) cannot mark attendance:
`GET /api/v1/attendance/markable-classes` answers 403 because it is gated by `@Roles`
(`backend/src/attendance/attendance-markable-classes.controller.ts:36`). The same teacher is refused
`GET /api/v1/assessments/{id}` and `GET /api/v1/events`. The journey record:
`git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/inputs/build-teacher-grant-reads/journey-p1-56-20261222.md`.

## Task (spec first)

1. SPEC: write or extend the clause in the owning feature file(s): these three reads are admitted by the teacher's grant,
   for their own classes only.
2. For each read, failing tests first: the grant-only teacher is admitted for their own classes; refused for another class,
   another school, another tenant; a person with no grant is refused; the labelled teacher behaves as before.
3. Code: admit by the grant, the way the other grant-admitted reads in the repository do (cite the one you follow). Keep
   EVERY tenant, school and relationship predicate; a role name grants nothing new.
4. Catalogue the operations DISABLED (fragment plus literal copy, held equal by a test). Nothing is admitted.

## Lane

- `backend/src/attendance/**`
- `backend/src/assessments/**`
- `backend/src/events/**`
- `backend/src/release-catalogue/**`
- `features/`

`backend/src/attendance/**`, `backend/src/assessments/**`, `backend/src/events/**` (only what these three reads need),
`backend/src/release-catalogue/**`, the owning file(s) under `features/`, your report. Generated files, pins and censuses
are the joiner's.

## Report

Commit `docs/evidence/cloud-teacher-grant-reads-report.json`: verdict DONE or PARTIAL, `spec_map` (criterion, clause, test, red line, green line, code), `commits`,
`changed_assertions`, `owner_must_add`, `not_done`.
