> CLOUD FORM (CTO, supervisor order 2026-12-23 01:50). (1) Your rules are `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief's Lane and acceptance criteria are binding.
> (2) Base branch: `dev`, NOT the base the rules file names. `git rev-parse HEAD` must print `44978dfb4c4b83b59349aa9ee7ee3e0e8043f573` (if dev has moved,
> run `git switch --detach 44978dfb4c4b83b59349aa9ee7ee3e0e8043f573` first and cut your branch there). Your piece stands alone against dev.
> (3) Deliver ONE new branch `feature/cloud-build-p5-39-20261222`; push only that branch; open no pull request; merge nothing.
> (4) Register your own module if you add one (entries DISABLED). Call no MCP tool. Nothing is admitted or enabled.
> (5) Whenever you add or change a file under `backend/src`, run sections [36], [43] and [44] of `scripts/ci-local-gates.sh`
> and put their last lines in your report. If an item needs a piece that is not on dev, do not build around it: name the
> prerequisite in your report.

# Task: p5-39: finish P5#39

Class: build.
LIST-C-AUTHORIZED: none. Every route stays refused in a release runtime.

## The items this job closes

- P5#39: School operations: boarding, clinic, counselling, conduct, library, transport, assets/stock, ICT support. Missing: one row unproven (score audit 12-17)

Roadmap notes on these rows (measurements of their date; check each against your base):

> P5#39: 23:08 CST 12-17: SCORE AUDIT (roadmap/score-audit-20261217.md): p 100 -> 99: the row-update tool's own dry run. | 02:10 CST 12-13: CLOSED 141/141. The last row, feature 10 FR-009 (counselling routes absent until a release profile enables them), was already proven on dev by backend/src/counseling/FR-009.release-artifact-absence.spec.ts and apps/portal/src/tests/release/counseling-artifact.FR-009.test.ts; the credit census row lacked the spec's own requirement ids (features/feature-10-counseling.md:84). Census corrected (p0/b1.json, backup .bak-20261213-0207-fr009); p5-credit-rows on dev c8d7abbdaa: feature 10 9/9. Job fb-item39-close measured 140/141 before the correction. | 20:02 CST 11-27: no p change (99). #814 merged the counselling authorization fix: six legacy routes (/disciplinary/counseling*, /disciplinary/students/:id/summary, /students/counseling/sessions) now require the counse

Anything left is named per item with file and line; nothing is rounded up.

## Spec to read first

Read `features/feature-03-activities.md`, `features/feature-06-boarding.md`, `features/feature-07-clinical.md`, `features/feature-10-counseling.md`, `features/feature-20-ict-support.md`, `features/feature-23-library.md`, `features/feature-38-transport.md`, `features/feature-58-asset-stock-journeys.md`, `features/feature-59-asset-stock-model.md`, `features/feature-60-conduct-due-process.md`.
Where no clause in those files covers a behaviour you build, write the clause first in the owning feature file above (it is in your lane), in that file's own format, before any code.

## Acceptance criteria

Order: spec, then criteria and tests, then code, then test.

AC1. P5#39: row 07 FR-009 counts: the title or file of its test (`clinical-release.FR-009.spec.ts`) names feature 07, so the row counter can scope it. A test fails before the code and passes after.
AC2. P5#39: closes "one row unproven (score audit 12-17)": list every row of the spec files above that has no test title holding its label and a requirement id, or only a NOT_PROVEN one; then one test per listed row. A row that waits for an owner or product decision is reported, not built. A test fails before the code and passes after.

A requirement row counts only when one test title holds its row label and one of its requirement ids and no NOT_PROVEN; a NOT_PROVEN title you make false is retired, never left beside the proof.

Criteria-to-test map `docs/evidence/cloud-build-p5-39-criteria-map.json`: per item `item`, `clause`, `criterion`, `test` (file and name), `code`, and `missing`.

Move no pin, baseline, floor or count; regenerate no OpenAPI, operation catalogue or generated client. List every check that stays red for that reason under `owner_must_add`, with command and last line.

## Lane (the only files you may change)

- `backend/src/clinic-visits/**`
- `apps/portal/src/pages/boarding/**`
- `apps/portal/src/pages/conduct/**`
- `apps/portal/src/pages/library/**`
- `apps/portal/src/pages/support/**`
- `apps/portal/src/pages/transport/**`
- `backend/src/assets/**`
- `backend/src/boarding/**`
- `backend/src/library/**`
- `backend/src/transport/**`
- `features/feature-03-activities.md`
- `features/feature-06-boarding.md`
- `features/feature-07-clinical.md`
- `features/feature-10-counseling.md`
- `features/feature-20-ict-support.md`
- `features/feature-23-library.md`
- `features/feature-38-transport.md`
- `features/feature-58-asset-stock-journeys.md`
- `features/feature-59-asset-stock-model.md`
- `features/feature-60-conduct-due-process.md`
- `docs/evidence/cloud-build-p5-39-*`

## Report

Final message: one verdict line (DONE or PARTIAL), then JSON with `verdict`, `items` (each id: CONNECTED, or what is missing with file and line), `spec_map` (`criterion`, `clause`, `test`, `red`, `green`, `code`), `changed_assertions`, `commits`, `owner_must_add`, `picks_for_the_owner`, `not_done`. Commit the same JSON as `docs/evidence/cloud-build-p5-39-report.json`. Run only the tests for what you changed, one file per command, `--maxWorkers=2`; the backend type check once at the end.

## Held by other running work: do not edit

- backend/src/boarding/**

## Done means registered (CTO 12-23, binding; supersedes any line leaving generated files to the joiner)

This piece is NOT done until `node scripts/generate-operation-catalogue.mjs --check` passes on it: every controller is
registered in a module, and where routes changed the operation catalogue is regenerated with that script (the OpenAPI file
with `pnpm --filter backend swagger:export`), in their own commit. Put the last line of the check in your report.
