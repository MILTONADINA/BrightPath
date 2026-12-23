> CLOUD FORM (CTO, supervisor order 2026-12-23 01:50). (1) Your rules are `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief's Lane and acceptance criteria are binding.
> (2) Base branch: `dev`, NOT the base the rules file names. `git rev-parse HEAD` must print `44978dfb4c4b83b59349aa9ee7ee3e0e8043f573` (if dev has moved,
> run `git switch --detach 44978dfb4c4b83b59349aa9ee7ee3e0e8043f573` first and cut your branch there). Your piece stands alone against dev.
> (3) Deliver ONE new branch `feature/cloud-build-p3-34-20261222`; push only that branch; open no pull request; merge nothing.
> (4) Register your own module if you add one (entries DISABLED). Call no MCP tool. Nothing is admitted or enabled.
> (5) Whenever you add or change a file under `backend/src`, run sections [36], [43] and [44] of `scripts/ci-local-gates.sh`
> and put their last lines in your report. If an item needs a piece that is not on dev, do not build around it: name the
> prerequisite in your report.

# Task: p3-34: finish P3#34

Class: build.
LIST-C-AUTHORIZED: none. Every route stays refused in a release runtime.

## The items this job closes

- P3#34: Parent, guardian, student, payer access (LB-08 identity/custody/consent). Missing: rows marked NOT_PROVEN (spec 21)

Roadmap notes on these rows (measurements of their date; check each against your base):

> P3#34: 23:08 CST 12-17: SCORE AUDIT (roadmap/score-audit-20261217.md): p 100 -> 93: spec 21 US-21.5, US-21.7, FR-013, FR-016: crediting describes contain NOT_PROVEN tests. | 23:28 CST 11-30: p 94->100. Guardian, student and payer journeys re-recorded on staging stack A built from dev 62479e1f99, which holds the 55/55 row proofs of specs 21 and 30: list-p3-guardian.spec.ts 8 passed, 0 failed (run-231539.log; record REBUILD-20261130.md section 'P3 flag on and re-run'; job staging-p3-flag-rerun; CTO read the run log). The 21:20 run failed 4 of 8 only because the rebuild had dropped BP_FLAG_IDENTITY_RELATIONSHIPS; decision CTO-STAGING-P3-FLAG-001 put it back per the P3 matrix step 1. | 12:05 CST 11-30: no p change (94). Row counter on efb3c157d0: specs 21+30 = 55/55 rows with own proofs (was 52/55 on 11-27). The journey half was recorded on d069a2e2a2, before these proofs; p moves when the guardian

Anything left is named per item with file and line; nothing is rounded up.

## Spec to read first

Read `features/feature-21-identity-relationships.md`, `features/feature-30-principal-capabilities.md`.
Where no clause in those files covers a behaviour you build, write the clause first in the owning feature file above (it is in your lane), in that file's own format, before any code.

## Acceptance criteria

Order: spec, then criteria and tests, then code, then test.

AC1. P3#34: row 21 US-21.5, US-21.7, FR-013, FR-016 is proven by a test whose title carries the row label; today: the crediting `describe` (`identity.row-proof-w15-feature-21.spec.ts:87/265/323/160`, 11-20) holds `it`s titled NOT_PROVEN (DECISION:: transition table undecided). A test fails before the code and passes after.
AC2. P3#34: closes "rows marked NOT_PROVEN (spec 21)": list every row of the spec files above that has no test title holding its label and a requirement id, or only a NOT_PROVEN one; then one test per listed row. A row that waits for an owner or product decision is reported, not built. A test fails before the code and passes after.

A requirement row counts only when one test title holds its row label and one of its requirement ids and no NOT_PROVEN; a NOT_PROVEN title you make false is retired, never left beside the proof.

Criteria-to-test map `docs/evidence/cloud-build-p3-34-criteria-map.json`: per item `item`, `clause`, `criterion`, `test` (file and name), `code`, and `missing`.

Move no pin, baseline, floor or count; regenerate no OpenAPI, operation catalogue or generated client. List every check that stays red for that reason under `owner_must_add`, with command and last line.

## Lane (the only files you may change)

- `apps/portal/src/pages/identity/**`
- `apps/portal/src/pages/parent/**`
- `apps/portal/src/pages/student/**`
- `apps/portal/src/pages/students/**`
- `backend/src/consents/**`
- `backend/src/guardians/**`
- `backend/src/identity/**`
- `backend/src/parents/**`
- `backend/src/students/**`
- `features/feature-21-identity-relationships.md`
- `features/feature-30-principal-capabilities.md`
- `docs/evidence/cloud-build-p3-34-*`

## Report

Final message: one verdict line (DONE or PARTIAL), then JSON with `verdict`, `items` (each id: CONNECTED, or what is missing with file and line), `spec_map` (`criterion`, `clause`, `test`, `red`, `green`, `code`), `changed_assertions`, `commits`, `owner_must_add`, `picks_for_the_owner`, `not_done`. Commit the same JSON as `docs/evidence/cloud-build-p3-34-report.json`. Run only the tests for what you changed, one file per command, `--maxWorkers=2`; the backend type check once at the end.

## Held by other running work: do not edit

- backend/src/students/students-list-select.ts
- backend/src/identity/identity-account.service.ts
