# Backend lint step 3: split over-long files (academic-versions, learner-membership, security-ops, sync)

Date: 2026-11-27. Branch: `feature/split2-e-versions-membership-20261127`, base `origin/dev` at `586fbe8da6`.
Local evidence only: this does not prove gate [15a] green, code convergence, or release readiness.

## Why

These 16 files were skipped by the PR #804 prettier sweep because formatting them would push them past
the god-file caps (`*.service.ts` 200 lines; files with `@Controller(` 150 lines;
`scripts/code-quality-subgates.py god-files`). The target was at least 10 lines of headroom after
`npx prettier --write`.

## Commits (two per module, split first, then format)

| Module | Split (no formatting) | Format only |
|---|---|---|
| academic-versions | `5df68a71b4` | `a6228849fe` |
| learner-membership | `747e7fc8af` | `a4c9571971` |
| security-ops | `62acf26bee` | `d32b3eff25` |
| sync | `03b8247fa5` | `2c59bae8cc` |

## Per-file line counts (`wc -l`)

"Before" is `origin/dev`; "after split" is the module's split commit; "after format" is the format commit.

| File (backend/src/...) | Cap | Before | After split | After format | New sibling files |
|---|---|---|---|---|---|
| academic-versions/academic-assignment-version.controller.ts | 150 | 120 | 117 | 141 (headroom 9, see note 1) | academic-assignment-version.controller.swagger.ts |
| academic-versions/academic-assignment-version.service.ts | 200 | 198 | 85 | 159 | academic-assignment-version-write.helper.ts |
| academic-versions/academic-calendar-version.service.ts | 200 | 188 | 103 | 146 | academic-calendar-draft.helper.ts |
| academic-versions/academic-cohort-version.service.ts | 200 | 185 | 112 | 148 | academic-cohort-version-write.helper.ts |
| academic-versions/academic-resource-version.service.ts | 200 | 157 | 122 | 178 | academic-resource-version-scope.helper.ts |
| learner-membership/progression-batch.service.ts | 200 | 192 | 109 | 154 | progression-batch-store.helper.ts |
| learner-membership/progression-decisions.controller.ts | 150 | 110 | 97 | 135 | progression-decisions.controller.swagger.ts |
| learner-membership/progression-reentry.service.ts | 200 | 196 | 49 | 56 | progression-reentry-tx.helper.ts |
| learner-membership/transfer-saga.service.ts | 200 | 193 | 98 | 149 | transfer-saga-stages.helper.ts |
| learner-membership/transfers.controller.ts | 150 | 131 | untouched | untouched (note 2) | none |
| security-ops/facility-work-orders.service.ts | 200 | 176 | 85 | 134 | facility-work-orders-write.helper.ts |
| security-ops/security-incident-evidence.service.ts | 200 | 147 | 115 | 183 | security-incident-evidence-append.helper.ts |
| security-ops/security-operations-incidents.controller.ts | 150 | 149 | untouched | untouched (note 2) | none |
| security-ops/security-visitor-entries.service.ts | 200 | 192 | 96 | 148 | security-visitor-entries-write.helper.ts |
| sync/sync-dataset-preload.service.ts | 200 | 194 | 76 | 94 | sync-dataset-preload-page.helper.ts |
| sync/typed-operation-intake.service.ts | 200 | 171 | 109 | 156 | typed-operation-intake-steps.helper.ts |

New helper line counts after format: assignment-write 187, calendar-draft 153, cohort-write 116,
resource-scope 91, progression-batch-store 120, progression-reentry-tx 175, transfer-saga-stages 228,
facility-work-orders-write 208, security-incident-evidence-append 87, security-visitor-entries-write 182,
sync-dataset-preload-page 244, typed-operation-intake-steps 105. Swagger files: assignment 69, progression-decisions 61.
Helper and `.swagger.ts` files are not capped.

### Notes

1. `academic-assignment-version.controller.ts` ends at 141 lines: under the 150 cap, but 1 line short
   of the 10-line headroom target. Its route bodies are already one-line delegations, so under the CTO rule
   the only allowed change is moving the Swagger decorator argument objects. Every one (`@ApiOperation`,
   `@ApiResponse`, `@ApiOkResponse`) already moved to the `.swagger.ts` file, together with the `CONFLICTS`
   string they use. What is left is route, guard and pipe decorators, method parameter lists and the class
   doc comment, and none of those may change.
2. `transfers.controller.ts` (formats to 236 lines) and `security-operations-incidents.controller.ts`
   (formats to 166) are left untouched. They are thin delegating controllers. Moving every Swagger argument
   into a `.swagger.ts` file still formats them to about 190 and 159 lines, measured by a scratch
   simulation through `prettier --stdin-filepath`. Both are over 150 because of their route/guard decorators
   and multi-line parameter lists. Getting them under the cap would mean composing decorators or splitting
   routes across controllers, and the CTO rule forbids both. They still carry their prettier findings.

## Extraction pattern

- Services: private methods and public-method bodies move into `-helper.ts` siblings. The moved text is
  unchanged except for indentation and the `this.` receiver, which becomes a parameter (`prisma`, `tx`,
  `registry`, `cursors`, `leases`). Each public method keeps its signature and becomes a one-line delegation.
  `where` clauses, awaits, transaction boundaries, audit writes and error codes moved unchanged.
- Kept in place on purpose:
  - `TypedOperationIntakeService.resolveScope` stays on the service, because
    `common/validation/authority-field-denylist.ts` names it there.
  - `sync-dataset-preload` dataset admission (`assertPreloadDatasetAdmitted`) still runs in the service
    before the page helper.
  - `emptyCollections` (it contains an existing `as unknown as`) stays in the service and is passed to the helper.
  - In `academic-resource-version.service.ts`, the transaction body that contains the existing `as unknown as`
    casts stays in the service.
  - `REENTRY_PRIOR_REASONS` is still exported from `progression-reentry.service.ts` (re-export), so its import
    path did not change.
  - `SecurityVisitorEntriesService.view` stays a private method, and the write helpers receive it as a typed
    callback. `security-visitor-entries.cov.spec.ts` spies on it, and the spy still intercepts.
- Controllers: the Swagger decorator argument objects move into typed `const`s (`ApiOperationOptions`,
  `ApiResponseOptions`, `ApiResponseNoStatusOptions`, `ApiParamOptions`) in `<controller>.swagger.ts`. Every
  decorator stays on its method, under the same name and in the same order. Route, role, capability, guard
  and pipe decorators keep their literal arguments.
- No spec file was changed. No test reads the moved text by path; `FR-009` and the `FR-006` proof scan the
  directory and still pass with the new files present.

## Verification (run in this session from `backend/` unless noted)

| Check | Result |
|---|---|
| `npx jest src/academic-versions --maxWorkers=3` | before: 29 suites, 217 tests passed; after split and after format: 217 passed |
| `npx jest src/learner-membership --maxWorkers=3` | before 342 passed; after 342 passed (56 suites) |
| `npx jest src/security-ops --maxWorkers=3` | before 249 passed; after 249 passed (31 suites) |
| `npx jest src/sync --maxWorkers=3` | before 728 passed; after 728 passed (76 suites) |
| `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit` | exit 0, no output |
| `node scripts/check-openapi-freshness.mjs` (repo root, no regeneration) | `PASS: backend/openapi.json exactly matches a fresh deterministic export` |
| `npx jest src/common/validation --maxWorkers=3` | 15 suites, 346 tests passed |
| `npx prettier --check` on all 30 touched/created files | `All matched files use Prettier code style!` |
| `python3 scripts/code-quality-subgates.py god-files` | `PASS: 7953 source files scanned with four per-tree floors` (none of these files reported) |
| `python3 scripts/code-quality-subgates.py unbounded-queries` | `PASS: 7542 backend files, 1640 findMany calls, zero unbounded` |
| `node scripts/check-behavioural-proofs.mjs` | `PASS` |
| `node scripts/check-cross-surface-source-proofs.mjs` | FAIL on both HEAD and an `origin/dev` export, with byte-identical output (4 pre-existing debt rows in `common/guards` and Flutter tests); no new debt |

### Remaining ESLint findings on the touched files

`npx eslint --max-warnings=0` on the 30 touched files: 5 findings, none of them prettier:

- 4 `@typescript-eslint/no-unnecessary-type-assertion`: `academic-resource-version.service.ts:143`,
  `security-incident-evidence.service.ts:46` and `:118`, and `facility-work-orders-write.helper.ts:83`.
  The last one is the existing `row as WorkOrderRow`, which moved verbatim from the service.
- 1 `@typescript-eslint/require-await`: `academic-resource-version.service.ts:51`.

All 5 existed before this change and are out of scope.
