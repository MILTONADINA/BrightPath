> CLOUD FORM (CTO, supervisor order 2026-12-23 01:50). (1) Your rules are `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief's Lane and acceptance criteria are binding.
> (2) Base branch: `dev`, NOT the base the rules file names. `git rev-parse HEAD` must print `44978dfb4c4b83b59349aa9ee7ee3e0e8043f573` (if dev has moved,
> run `git switch --detach 44978dfb4c4b83b59349aa9ee7ee3e0e8043f573` first and cut your branch there). Your piece stands alone against dev.
> (3) Deliver ONE new branch `feature/cloud-build-p1-16-20261222`; push only that branch; open no pull request; merge nothing.
> (4) Register your own module if you add one (entries DISABLED). Call no MCP tool. Nothing is admitted or enabled.
> (5) Whenever you add or change a file under `backend/src`, run sections [36], [43] and [44] of `scripts/ci-local-gates.sh`
> and put their last lines in your report. If an item needs a piece that is not on dev, do not build around it: name the
> prerequisite in your report.

# Task: p1-16: finish P1#16

Class: build.
LIST-C-AUTHORIZED: none. Every route stays refused in a release runtime.

## The items this job closes

- P1#16: PREFLIGHT_CHECKLIST.md completed for V1. Missing: PREFLIGHT checklist rows

Roadmap notes on these rows (measurements of their date; check each against your base):

> P1#16: 2026-12-15 14:01 CST: CORRECTION: trial path withdrawn (list C in FIRST_SCHOOL_PORTAL_V1); first-school entitlement = BP-SAAS-ACTIVATE-001 activation (G1 catalogue, G2 owner-signed agreement offer, G3 snapshot column), storage migration f915743738 for bound step-ups. | 13:48 CST 12-15: first-school path walls being built on the integration branch: academic-year create route, trial entitlement (WITHDRAWN 12-15 ~14:00), SEC-127 portal enrolment, operator step-up as a bound v4 prerequisite (Amendment 7 owner signature). Counted rehearsal on stack P follows the freeze. | 16:20 CST 12-13: counted rehearsal on 42cb040e3c: steps 1-10 PASS, step 11 FAIL (elevate 503 NOT_ENABLED; A4 s6-7 build running), 12-14 dependent, 15 now authorized. Rerun after the prerequisite fix lands on top of the frozen commit (SUP-1213-PREREQ-LAND). | prev: LOCAL REHEARSAL (LAUNCH-READY-DEF 12-12 17:38): closes on the

Anything left is named per item with file and line; nothing is rounded up.

## Spec to read first

No feature file is named by the item or its earlier work. Write the clause first: find the feature file under `features/` that owns this module, name it in your report, and add the clause there. That one file is in your lane.

## Acceptance criteria

Order: spec, then criteria and tests, then code, then test.

AC1. P1#16: closes "PREFLIGHT checklist rows": list every row of the spec files above that has no test title holding its label and a requirement id, or only a NOT_PROVEN one; then one test per listed row. A row that waits for an owner or product decision is reported, not built. A test fails before the code and passes after.

A requirement row counts only when one test title holds its row label and one of its requirement ids and no NOT_PROVEN; a NOT_PROVEN title you make false is retired, never left beside the proof.

Criteria-to-test map `docs/evidence/cloud-build-p1-16-criteria-map.json`: per item `item`, `clause`, `criterion`, `test` (file and name), `code`, and `missing`.

Move no pin, baseline, floor or count; regenerate no OpenAPI, operation catalogue or generated client. List every check that stays red for that reason under `owner_must_add`, with command and last line.

## Lane (the only files you may change)

- `docs/architecture/PREFLIGHT_CHECKLIST.md`
- `docs/evidence/**`
- `docs/evidence/cloud-build-p1-16-*`

## Report

Final message: one verdict line (DONE or PARTIAL), then JSON with `verdict`, `items` (each id: CONNECTED, or what is missing with file and line), `spec_map` (`criterion`, `clause`, `test`, `red`, `green`, `code`), `changed_assertions`, `commits`, `owner_must_add`, `picks_for_the_owner`, `not_done`. Commit the same JSON as `docs/evidence/cloud-build-p1-16-report.json`. Run only the tests for what you changed, one file per command, `--maxWorkers=2`; the backend type check once at the end.
