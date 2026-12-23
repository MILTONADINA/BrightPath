# b86 cloud verifier: course enrolments, forward-only (J086)

Base branch: chore/cloud-base-verify-course-enrolments-forward-20261222. `git rev-parse HEAD` must print `7554073b5f9e5e5b24d69c9f4e0e7f5ba0328c56`; otherwise stop and report.
Deliver by pushing ONE new branch named feature/cloud-verify-course-enrolments-forward-20261222 cut from the base branch; never push to dev, main or the base branch; open no pull request; merge nothing.

Read `docs/evidence/cloud-tasks/b86-cloud-RULES.md` first (on branch `chore/b86-cloud-briefs-20261222`). This brief decides base, branch and delivery.

## Your role

You are an independent verifier of authorization and tenant-scope code. You wrote none of it. Judge this frozen commit only and try to prove the work wrong. The builder's claims are claims until you have tested them. Your verdict decides whether it merges, so an unproven point is not an ACCEPT.
The change under review is `git diff 7a0113f30a..7554073b5f`.

You change no existing file. A file mutated in place for a proof is restored exactly, one mutant at a time. You may add NEW test files whose names contain `.verifier.` (for example `x.verifier.spec.ts`) when a finding needs a failing test; commit them with the report.

## What to read

- Builder report: `docs/evidence/course-enrolments-forward-report.json` (read `not_done`, behaviour changes and open items first).
- Builder brief (its Lane is the allowed set of files): `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/inputs/verify-course-enrolments-forward/bld-course-enrolments-forward-1222.md`.

## Spec

SPEC: features/feature-89-tertiary-timetable.md (the clause the builder wrote); docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md INV-TENANCY-001

## Acceptance criteria (each gets PASS or FAIL with evidence: a command and its last line, or a file and line)

AC1. The two new tables are append-only: UPDATE, DELETE and TRUNCATE are refused for every role the application uses, `service_role` included; row security is enabled and `anon` and `authenticated` are granted nothing. Probe each with direct SQL on the replayed chain.

AC2. They are written by triggers in the same transaction as the registration: exactly one row per new course-offering registration, none for a replay, a failed or rolled-back registration, or a section registration. Try status changes, re-registration after a drop, concurrent writes and a registration inserted by a path other than the service.

AC3. The trigger functions and every reader carry tenant and school (or institution) predicates; a row can never name an offering, learner or registration of another tenant. Remove each predicate once against two institutions and see a test fail.

AC4. No existing row is inserted, updated, deleted or copied by the migration or by any code path of the branch; `course_enrollments` is untouched.

AC5. Delete rules: state for every foreign key what a delete of the parent does (tenant deletion, erasure, offering or learner removal) and whether an append-only guard with a restrictive or cascading key makes a legitimate delete impossible or silently removes history.

AC6. The timetable projection shows a learner registered through a course offering, not one whose registration has ended or been dropped, and shows existing section registrations exactly as before.

AC7. Refusals are real: remove or invert each guard you rely on, one at a time, see a named collected test fail, restore exactly. A guard with no failing test is a finding. A mutant that does not compile or load is invalid, not killed.

AC8. List every changed file. A file outside the builder's lane, a weakened or removed assertion, a cast (`as any`, `as unknown as`, `as never` in product code), a suppression or a moved pin, baseline or floor is a finding with file and line.

AC9. At least six further things that could still be wrong, each tested by a mutation or a probe on an in-process PostgreSQL, with the result of each.

The builder listed: joiner moves the G3.4 table census pin 316 to 318 (not yours to edit), and seats reserved before this ships do not appear on a personal timetable (say whether that is safe).

## Commands

```
CI=true pnpm install --frozen-lockfile --prefer-offline
pnpm --filter backend exec jest <one spec path under src/> --maxWorkers=2
pnpm --filter backend exec jest -c jest.repo-contract.config.js <one repo-contract path> --maxWorkers=2
```

One file per command. A red in a file the change does not touch that is also red at the scope base is listed as inherited, with both proofs.

## Must not

- No Docker, no hosted service, no `.env` file, no secret printed. A real-PostgreSQL regression or staging proof is "not done in the cloud", listed under `could_not_check`.
- No product, pin, baseline, generated, script, workflow or inventory file is changed; nothing is admitted or enabled.

## Report

Commit `docs/evidence/cloud-verify-course-enrolments-forward-report.json`: `{"verdict": "ACCEPT" | "FIX" | "REJECT", "commit": "7554073b5f9e5e5b24d69c9f4e0e7f5ba0328c56", "findings": [{"file", "line", "clause", "severity", "scenario", "command", "last_line", "repair"}], "criteria": [], "refusal_mutants": [], "doubts": [], "commands": [], "could_not_check": []}`.
ACCEPT: nothing found that must change before merge. FIX: named repairs make it mergeable. REJECT: the design is wrong. Your final message starts with that one word.
