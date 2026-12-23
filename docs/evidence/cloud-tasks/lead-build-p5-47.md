> CLOUD FORM (CTO, supervisor order 2026-12-23 01:50). (1) Your rules are `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief's Lane and acceptance criteria are binding.
> (2) Base branch: `dev`, NOT the base the rules file names. `git rev-parse HEAD` must print `44978dfb4c4b83b59349aa9ee7ee3e0e8043f573` (if dev has moved,
> run `git switch --detach 44978dfb4c4b83b59349aa9ee7ee3e0e8043f573` first and cut your branch there). Your piece stands alone against dev.
> (3) Deliver ONE new branch `feature/cloud-build-p5-47-20261222`; push only that branch; open no pull request; merge nothing.
> (4) Register your own module if you add one (entries DISABLED). Call no MCP tool. Nothing is admitted or enabled.
> (5) Whenever you add or change a file under `backend/src`, run sections [36], [43] and [44] of `scripts/ci-local-gates.sh`
> and put their last lines in your report. If an item needs a piece that is not on dev, do not build around it: name the
> prerequisite in your report.

# Task: p5-47: finish P5#47

Class: build.
LIST-C-AUTHORIZED: none. Every route stays refused in a release runtime.

## The items this job closes

- P5#47: Platform contracts: API authority/DTO/files/sync/replay, durable process, workflows, canonical controls. Missing: spec 31 FR-027, FR-029, FR-038 unproven

Roadmap notes on these rows (measurements of their date; check each against your base):

> P5#47: 23:08 CST 12-17: SCORE AUDIT (roadmap/score-audit-20261217.md): p 100 -> 98: spec 31 FR-027, FR-029, FR-038: NOT_PROVEN tests inside crediting describes. | 12-12 23:34 CST CLOSED: #909 (batch 75) merged, dev c8d7abbdaa. SEC-102 fix + real-PG proof: gate PASS src/attendance/attendance-audit-chain.postgres.integration.spec.ts (full run 82e667cc47; file unchanged to c2d559b36c); gate-verify-b75-r3c ACCEPT 724bc0bf35; canonical CURRENT c2d559b36c 6919/6919 suites. | 12-12 20:41 CST: #909 gates run on 82e667cc47 at section 48 (one red, gate [8], fixed be59ca16d3); SEC-107 High in batch 75 fixed in #909 (119c607a5a, c2d559b36c), re-verifier running; push + R16 reruns after the run ends. | b75 (#909): SEC-102 fix + real-PG test; full run on da1a4e4af1 since 17:42;

Anything left is named per item with file and line; nothing is rounded up.

## Spec to read first

Read `features/feature-14-domain-persistence.md`, `features/feature-15-durable-process.md`, `features/feature-31-record-boundaries.md`, `features/feature-37-tenant-isolation.md`, `features/feature-40-ux-accessibility.md`, `features/feature-41-ux-journeys.md`, `features/feature-51-api-authority.md`, `features/feature-53-api-dto-errors.md`, `features/feature-54-api-file-issuance.md`, `features/feature-56-api-replay.md`, `features/feature-93-workflow-account-release-recovery.md`, `features/feature-94-workflow-contract.md`, `features/feature-95-workflow-files-offline-jobs.md`, `features/feature-96-workflow-identity-enrolment.md`, `features/feature-97-canonical-controls.md`.
Where no clause in those files covers a behaviour you build, write the clause first in the owning feature file above (it is in your lane), in that file's own format, before any code.

## Acceptance criteria

Order: spec, then criteria and tests, then code, then test.

AC1. P5#47: row 31 FR-027, FR-029 is proven by a test whose title carries the row label; today: NOT_PROVEN 08a15cd1a7 (12-12, "disabled in V1") is newer than the credit dd8c0cf0b6 (11-20). A test fails before the code and passes after.
AC2. P5#47: row 31 FR-038 is proven by a test whose title carries the row label; today: the crediting describe and its NOT_PROVEN `it` are in the same file and commit (dd8c0cf0b6). A test fails before the code and passes after.
AC3. P5#47: closes "spec 31 FR-027, FR-029, FR-038 unproven": list every row of the spec files above that has no test title holding its label and a requirement id, or only a NOT_PROVEN one; then one test per listed row. A row that waits for an owner or product decision is reported, not built. A test fails before the code and passes after.

A requirement row counts only when one test title holds its row label and one of its requirement ids and no NOT_PROVEN; a NOT_PROVEN title you make false is retired, never left beside the proof.

Criteria-to-test map `docs/evidence/cloud-build-p5-47-criteria-map.json`: per item `item`, `clause`, `criterion`, `test` (file and name), `code`, and `missing`.

Move no pin, baseline, floor or count; regenerate no OpenAPI, operation catalogue or generated client. List every check that stays red for that reason under `owner_must_add`, with command and last line.

## Lane (the only files you may change)

- `backend/src/files/**`
- `backend/src/sync/**`
- `features/feature-14-domain-persistence.md`
- `features/feature-15-durable-process.md`
- `features/feature-31-record-boundaries.md`
- `features/feature-37-tenant-isolation.md`
- `features/feature-40-ux-accessibility.md`
- `features/feature-41-ux-journeys.md`
- `features/feature-51-api-authority.md`
- `features/feature-53-api-dto-errors.md`
- `features/feature-54-api-file-issuance.md`
- `features/feature-56-api-replay.md`
- `features/feature-93-workflow-account-release-recovery.md`
- `features/feature-94-workflow-contract.md`
- `features/feature-95-workflow-files-offline-jobs.md`
- `features/feature-96-workflow-identity-enrolment.md`
- `features/feature-97-canonical-controls.md`
- `docs/evidence/cloud-build-p5-47-*`

## Report

Final message: one verdict line (DONE or PARTIAL), then JSON with `verdict`, `items` (each id: CONNECTED, or what is missing with file and line), `spec_map` (`criterion`, `clause`, `test`, `red`, `green`, `code`), `changed_assertions`, `commits`, `owner_must_add`, `picks_for_the_owner`, `not_done`. Commit the same JSON as `docs/evidence/cloud-build-p5-47-report.json`. Run only the tests for what you changed, one file per command, `--maxWorkers=2`; the backend type check once at the end.

## Held by other running work: do not edit

- backend/src/communication/email/**
- backend/src/communication/audiences/**
- backend/prisma/schema.prisma
