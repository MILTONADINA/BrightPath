> CLOUD FORM (CTO, supervisor order 2026-12-23 01:50). (1) Your rules are `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief's Lane and acceptance criteria are binding.
> (2) Base branch: `dev`, NOT the base the rules file names. `git rev-parse HEAD` must print `44978dfb4c4b83b59349aa9ee7ee3e0e8043f573` (if dev has moved,
> run `git switch --detach 44978dfb4c4b83b59349aa9ee7ee3e0e8043f573` first and cut your branch there). Your piece stands alone against dev.
> (3) Deliver ONE new branch `feature/cloud-build-p5-38-20261222`; push only that branch; open no pull request; merge nothing.
> (4) Register your own module if you add one (entries DISABLED). Call no MCP tool. Nothing is admitted or enabled.
> (5) Whenever you add or change a file under `backend/src`, run sections [36], [43] and [44] of `scripts/ci-local-gates.sh`
> and put their last lines in your report. If an item needs a piece that is not on dev, do not build around it: name the
> prerequisite in your report.

# Task: p5-38: finish P5#38

Class: build.
LIST-C-AUTHORIZED: none. Every route stays refused in a release runtime.

## The items this job closes

- P5#38: Admissions, timetable, report cards, exports, transcripts. Missing: one row unproven (score audit 12-17)

Roadmap notes on these rows (measurements of their date; check each against your base):

> P5#38: 23:08 CST 12-17: SCORE AUDIT (roadmap/score-audit-20261217.md): p 100 -> 99: the row-update tool's own dry run. | 02:04 CST 12-12: CLOSED. Batch 73 (PR #907) MERGED to dev a764672677 at 02:04 CST: #885 whole-row proofs (admissions FR-017/FR-019, timetable FR-019) on dev; full run on c65e01d9b2 GATES: ALL PASS + canonical receipt CURRENT; independent verdict ACCEPT (gate-verify-b73: 2917/2917 module tests, mutations fail as expected); 5/5 required checks; 0 threads. | 13:58 CST 11-30: no p change. PR #841 MERGED e2cfad369d (batch 42) pages academic-years/programs/option-groups/course-enrollments at 100 with keyset cursors and throttles bulk report-card enqueue; row counter on e2cfad369d unchanged (1,551/1,568). Grading-scale school scope (CTO-GRADE-SCALE-SCOPE-001/002: letter grades, report cards, transcripts, analytics read only the record's own school scale) VERIFIED 13:52 on fix/grade-

Anything left is named per item with file and line; nothing is rounded up.

## Spec to read first

Read `features/feature-04-admissions.md`, `features/feature-52-api-cohort-export.md`, `features/feature-90-transcript-gpa.md`.
Where no clause in those files covers a behaviour you build, write the clause first in the owning feature file above (it is in your lane), in that file's own format, before any code.

## Acceptance criteria

Order: spec, then criteria and tests, then code, then test.

AC1. P5#38: row 52 FR-004 counts: the title or file of its test (`graph-provider-data-exchange-fr-004-legacy-export.spec.ts`) names feature 52, so the row counter can scope it. A test fails before the code and passes after.
AC2. P5#38: closes "one row unproven (score audit 12-17)": list every row of the spec files above that has no test title holding its label and a requirement id, or only a NOT_PROVEN one; then one test per listed row. A row that waits for an owner or product decision is reported, not built. A test fails before the code and passes after.

A requirement row counts only when one test title holds its row label and one of its requirement ids and no NOT_PROVEN; a NOT_PROVEN title you make false is retired, never left beside the proof.

Criteria-to-test map `docs/evidence/cloud-build-p5-38-criteria-map.json`: per item `item`, `clause`, `criterion`, `test` (file and name), `code`, and `missing`.

Move no pin, baseline, floor or count; regenerate no OpenAPI, operation catalogue or generated client. List every check that stays red for that reason under `owner_must_add`, with command and last line.

## Lane (the only files you may change)

- `backend/src/common/graph-provider-data-exchange-fr-004-legacy-export.spec.ts`
- `apps/portal/src/pages/admissions/**`
- `apps/portal/src/pages/exports/**`
- `apps/portal/src/pages/reports/**`
- `backend/src/admissions/**`
- `backend/src/export/**`
- `backend/src/reports/**`
- `backend/src/timetable/**`
- `features/feature-04-admissions.md`
- `features/feature-52-api-cohort-export.md`
- `features/feature-90-transcript-gpa.md`
- `docs/evidence/cloud-build-p5-38-*`

## Report

Final message: one verdict line (DONE or PARTIAL), then JSON with `verdict`, `items` (each id: CONNECTED, or what is missing with file and line), `spec_map` (`criterion`, `clause`, `test`, `red`, `green`, `code`), `changed_assertions`, `commits`, `owner_must_add`, `picks_for_the_owner`, `not_done`. Commit the same JSON as `docs/evidence/cloud-build-p5-38-report.json`. Run only the tests for what you changed, one file per command, `--maxWorkers=2`; the backend type check once at the end.

## Held by other running work: do not edit

- backend/src/export/**
