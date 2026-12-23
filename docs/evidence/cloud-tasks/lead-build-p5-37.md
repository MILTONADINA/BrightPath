> CLOUD FORM (CTO, supervisor order 2026-12-23 01:50). (1) Your rules are `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief's Lane and acceptance criteria are binding.
> (2) Base branch: `dev`, NOT the base the rules file names. `git rev-parse HEAD` must print `44978dfb4c4b83b59349aa9ee7ee3e0e8043f573` (if dev has moved,
> run `git switch --detach 44978dfb4c4b83b59349aa9ee7ee3e0e8043f573` first and cut your branch there). Your piece stands alone against dev.
> (3) Deliver ONE new branch `feature/cloud-build-p5-37-20261222`; push only that branch; open no pull request; merge nothing.
> (4) Register your own module if you add one (entries DISABLED). Call no MCP tool. Nothing is admitted or enabled.
> (5) Whenever you add or change a file under `backend/src`, run sections [36], [43] and [44] of `scripts/ci-local-gates.sh`
> and put their last lines in your report. If an item needs a piece that is not on dev, do not build around it: name the
> prerequisite in your report.

# Task: p5-37: finish P5#37

Class: build.
LIST-C-AUTHORIZED: none. Every route stays refused in a release runtime.

## The items this job closes

- P5#37: Communication: messaging, announcements, moderation. Missing: uncredited communication rows

Roadmap notes on these rows (measurements of their date; check each against your base):

> P5#37: 12:05 CST 11-30: p 86->88. Measured by tools/workers/p5-credit-rows.py on merged dev efb3c157d0 (PR #840, batch 40; required 5/5; full bar 21 sections PASS, backend 68,439 + portal 27,926 tests; Codex P2 answered by 121b6d11e4): specs 13/14 communication 23/26 rows row-proven (out /tmp/p5rows-efb3.json). Same 23/26 on e510f3bea3, so this is earlier merged work credited now, not batch 40. | 20:08 CST 11-28: p 85->86. PR #833 MERGED 9424757ddf (batch 35, which contains batch 34 / PR #832; required 5/5; the automatic reviewer's thumbs-up is newer than the last push; full bar on the batch, and the full backend suite 6,429/6,429 re-run after each of the two later fixes). Feature 09 FR-016 credited on dev (the version an upheld appeal restores; three mutation proofs): spec 09 now has 3 uncredited rows (FR-022 and FR-024 have no requirement id; FR-023 waits for a product definition of the dispa

Anything left is named per item with file and line; nothing is rounded up.

## Spec to read first

Read `features/feature-09-communication-moderation.md`.
Where no clause in those files covers a behaviour you build, write the clause first in the owning feature file above (it is in your lane), in that file's own format, before any code.

## Acceptance criteria

Order: spec, then criteria and tests, then code, then test.

AC1. P5#37: row 09 FR-023 is proven by a test whose title carries the row label; today: the credit `comm-dispatch-reference.fr-023.spec.ts:39` and the NOT_PROVEN `fr-023-gate-recheck.spec.ts:166` ("real PostgreSQL ... not run") are in the same commit, 575f491d12 (12-09). A test fails before the code and passes after.
AC2. P5#37: closes "uncredited communication rows": list every row of the spec files above that has no test title holding its label and a requirement id, or only a NOT_PROVEN one; then one test per listed row. A row that waits for an owner or product decision is reported, not built. A test fails before the code and passes after.

A requirement row counts only when one test title holds its row label and one of its requirement ids and no NOT_PROVEN; a NOT_PROVEN title you make false is retired, never left beside the proof.

Criteria-to-test map `docs/evidence/cloud-build-p5-37-criteria-map.json`: per item `item`, `clause`, `criterion`, `test` (file and name), `code`, and `missing`.

Move no pin, baseline, floor or count; regenerate no OpenAPI, operation catalogue or generated client. List every check that stays red for that reason under `owner_must_add`, with command and last line.

## Lane (the only files you may change)

- `apps/portal/src/pages/communication/**`
- `apps/portal/src/pages/messaging/**`
- `backend/src/communication/**`
- `features/feature-09-communication-moderation.md`
- `docs/evidence/cloud-build-p5-37-*`

## Report

Final message: one verdict line (DONE or PARTIAL), then JSON with `verdict`, `items` (each id: CONNECTED, or what is missing with file and line), `spec_map` (`criterion`, `clause`, `test`, `red`, `green`, `code`), `changed_assertions`, `commits`, `owner_must_add`, `picks_for_the_owner`, `not_done`. Commit the same JSON as `docs/evidence/cloud-build-p5-37-report.json`. Run only the tests for what you changed, one file per command, `--maxWorkers=2`; the backend type check once at the end.

## Held by other running work: do not edit

- backend/src/communication/email/**
- backend/src/communication/audiences/**
